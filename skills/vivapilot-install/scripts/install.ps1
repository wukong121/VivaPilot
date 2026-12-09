#requires -Version 5.1
<#
Prepare a trusted VivaPilot release for Load unpacked. This does not register an extension,
change browser/enterprise policies, or read/write model credentials. No administrator needed.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$PackagePath,
    [ValidateSet('Edge', 'Chrome')][string]$Browser = 'Edge',
    [string]$InstallRoot = (Join-Path $env:LOCALAPPDATA 'VivaPilot'),
    [switch]$CheckOnly
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = $null
$lock = $null
$staging = $null
$failure = $null
$response = $null

function Assert-SafeName([string]$Name) {
    if (-not $Name -or $Name.Length -gt 220 -or $Name -match '[\\:<>"|?*\x00-\x1f]') {
        throw "Unsafe ZIP path: $Name"
    }
    foreach ($part in $Name.Split('/')) {
        if (-not $part -or $part -in @('.', '..') -or $part -match '[. ]$' -or
            $part -match '^(?i:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)') {
            throw "Unsafe ZIP path: $Name"
        }
    }
    if ($Name -ieq '.vivapilot-installed.json') { throw 'Reserved installation marker in ZIP' }
}

function Assert-NoReparseAncestors([string]$Path) {
    $current = [IO.Path]::GetFullPath($Path)
    while ($current) {
        if (Test-Path -LiteralPath $current) {
            $item = Get-Item -LiteralPath $current -Force
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
                throw "A destination ancestor is a reparse point or junction: $current"
            }
        }
        $parent = [IO.Directory]::GetParent($current)
        $current = if ($parent) { $parent.FullName } else { $null }
    }
}

function Copy-ZipEntry($Entry, [IO.Stream]$Output, [long]$MaxBytes = 50MB) {
    # ZIP metadata is untrusted: enforce the budget on actual decompressed bytes too.
    if ($Entry.Length -gt $MaxBytes) { throw "ZIP entry exceeds size limit: $($Entry.FullName)" }
    $stream = $Entry.Open()
    $buffer = [byte[]]::new(65536)
    [long]$count = 0
    try {
        while (($read = $stream.Read($buffer, 0, $buffer.Length)) -gt 0) {
            $count += $read
            if ($count -gt $Entry.Length -or $count -gt $MaxBytes) {
                throw "ZIP entry exceeds declared length or size limit: $($Entry.FullName)"
            }
            $Output.Write($buffer, 0, $read)
        }
        if ($count -ne $Entry.Length) { throw "ZIP entry length mismatch: $($Entry.FullName)" }
    } finally { $stream.Dispose() }
}

function Read-ZipText($Entry) {
    $memory = [IO.MemoryStream]::new()
    $reader = $null
    try {
        Copy-ZipEntry $Entry $memory 1MB
        $memory.Position = 0
        $reader = [IO.StreamReader]::new($memory)
        return $reader.ReadToEnd()
    } finally { if ($reader) { $reader.Dispose() }; $memory.Dispose() }
}

function Get-EntryHash($Entry) {
    $sha = [Security.Cryptography.SHA256]::Create()
    $crypto = [Security.Cryptography.CryptoStream]::new([IO.Stream]::Null, $sha, [Security.Cryptography.CryptoStreamMode]::Write)
    try {
        Copy-ZipEntry $Entry $crypto
        $crypto.FlushFinalBlock()
        return ([BitConverter]::ToString($sha.Hash)).Replace('-', '').ToLowerInvariant()
    } finally { $crypto.Dispose(); $sha.Dispose() }
}

function Get-InstalledFileHash([string]$Path, [long]$ExpectedLength) {
    # Use .NET directly, including on PowerShell 5.1 hosts without cmdlet autoloading.
    $stream = [IO.File]::OpenRead($Path)
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        if ($stream.Length -ne $ExpectedLength) { return $null }
        return ([BitConverter]::ToString($sha.ComputeHash($stream))).Replace('-', '').ToLowerInvariant()
    } finally { $stream.Dispose(); $sha.Dispose() }
}

function Get-SafeFileCount([string]$Path) {
    $count = 0
    foreach ($item in Get-ChildItem -LiteralPath $Path -Force) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Reparse point inside installation: $($item.FullName)" }
        if ($item.PSIsContainer) { $count += Get-SafeFileCount $item.FullName } else { $count++ }
    }
    return $count
}

try {
    $package = (Get-Item -LiteralPath $PackagePath).FullName
    $root = [IO.Path]::GetFullPath($InstallRoot).TrimEnd('\', '/')
    if ($root -eq [IO.Path]::GetPathRoot($root).TrimEnd('\') -or $root.StartsWith('\\')) {
        throw 'InstallRoot must be a local directory, not a drive root or network share'
    }
    $destination = Join-Path $root 'extension'
    $markerPath = Join-Path $destination '.vivapilot-installed.json'
    $extensionsUrl = if ($Browser -eq 'Edge') { 'edge://extensions/' } else { 'chrome://extensions/' }
    $archive = [IO.Compression.ZipFile]::OpenRead($package)
    if ($archive.Entries.Count -gt 5000) { throw 'Package exceeds 5000 entries' }
    $entries = [Collections.Generic.Dictionary[string, object]]::new([StringComparer]::OrdinalIgnoreCase)
    [long]$total = 0
    foreach ($entry in $archive.Entries) {
        $name = $entry.FullName
        $directory = $name.EndsWith('/')
        Assert-SafeName $name.TrimEnd('/')
        if ((($entry.ExternalAttributes -shr 16) -band 0xF000) -eq 0xA000 -or
            ($entry.ExternalAttributes -band 0x400)) { throw "Link entry in ZIP: $name" }
        if ($directory) { continue }
        if ($entries.ContainsKey($name)) { throw "Duplicate ZIP path: $name" }
        $entries.Add($name, $entry)
        $total += $entry.Length
        if ($entry.Length -gt 50MB -or $total -gt 100MB) { throw 'Package exceeds release size limits' }
    }
    if (-not $entries.ContainsKey('vivapilot-package.json') -or -not $entries.ContainsKey('manifest.json')) {
        throw 'This is not an agent-ready VivaPilot release ZIP; download a release with vivapilot-package.json'
    }
    if ($entries['vivapilot-package.json'].Length -gt 1MB) { throw 'Package inventory is too large' }
    $inventory = (Read-ZipText $entries['vivapilot-package.json']) | ConvertFrom-Json
    if ($inventory.schemaVersion -ne 1 -or $inventory.product -cne 'VivaPilot') { throw 'Unknown package identity or schema' }
    if ($inventory.version -notmatch '^\d+\.\d+\.\d+(\.\d+)?$') { throw 'Invalid release version' }
    $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($file in $inventory.files) {
        Assert-SafeName $file.path
        if ($file.path -ieq 'vivapilot-package.json' -or -not $seen.Add($file.path)) { throw 'Duplicate or recursive inventory entry' }
        if (-not $entries.ContainsKey($file.path)) { throw "Missing release file: $($file.path)" }
        $entry = $entries[$file.path]
        if ($file.sha256 -notmatch '^[0-9a-f]{64}$' -or $entry.Length -ne $file.size -or
            (Get-EntryHash $entry) -cne $file.sha256) { throw "Package hash or size mismatch: $($file.path)" }
    }
    if ($seen.Count -ne $entries.Count - 1) { throw 'ZIP contains unlisted files' }
    $manifest = (Read-ZipText $entries['manifest.json']) | ConvertFrom-Json
    if ($manifest.manifest_version -ne 3 -or $manifest.version -cne $inventory.version -or
        $manifest.name -notin @('VivaPilot', '__MSG_extName__')) { throw 'Browser manifest does not match VivaPilot release' }
    $digest = Get-EntryHash $entries['vivapilot-package.json']
    Assert-NoReparseAncestors $destination
    $response = [ordered]@{
        ok = $true; status = 'validated'; version = $inventory.version; browser = $Browser
        loadPath = $destination; extensionsUrl = $extensionsUrl; browserInstalled = $false; backupPath = $null
        nextStep = 'Open the browser extensions page, enable Developer mode if allowed, and Load unpacked from loadPath. For an existing installation at that path, click Reload. Verify the browser shows VivaPilot enabled at this version.'
    }
    if (-not $CheckOnly) {
        [IO.Directory]::CreateDirectory($root) | Out-Null
        $lock = [IO.File]::Open((Join-Path $root '.vivapilot-install.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
        $same = $false
        if (Test-Path -LiteralPath $destination) {
            if (-not (Test-Path -LiteralPath $markerPath -PathType Leaf)) { throw 'Existing extension directory is not managed by this installer; choose a different InstallRoot' }
            $installed = [IO.File]::ReadAllText($markerPath) | ConvertFrom-Json
            if ($installed.product -cne 'VivaPilot' -or $installed.schemaVersion -ne 1 -or $installed.loadPath -ine $destination) {
                throw 'Existing extension directory has no matching ownership marker'
            }
            if ([version]$inventory.version -lt [version]$installed.version) { throw 'Downgrades are not supported; the installed version is newer' }
            if ($installed.contentDigest -eq $digest) {
                try {
                    $same = (Get-SafeFileCount $destination) -eq $entries.Count + 1
                    foreach ($name in $entries.Keys) {
                        if (-not $same) { break }
                        $path = Join-Path $destination $name
                        $same = (Test-Path -LiteralPath $path -PathType Leaf) -and
                            ((Get-InstalledFileHash $path $entries[$name].Length) -eq (Get-EntryHash $entries[$name]))
                    }
                } catch { $same = $false }
            }
        }
        if ($same) { $response.status = 'unchanged' }
        else {
            $staging = Join-Path $root ('.staging-' + [guid]::NewGuid().ToString('N'))
            [IO.Directory]::CreateDirectory($staging) | Out-Null
            foreach ($name in $entries.Keys) {
                $target = Join-Path $staging $name
                [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target)) | Out-Null
                $entryOutput = [IO.File]::Open($target, 'CreateNew', 'Write', 'None')
                try { Copy-ZipEntry $entries[$name] $entryOutput } finally { $entryOutput.Dispose() }
            }
            $marker = [ordered]@{ schemaVersion = 1; product = 'VivaPilot'; version = $inventory.version; contentDigest = $digest; loadPath = $destination }
            [IO.File]::WriteAllText((Join-Path $staging '.vivapilot-installed.json'), ($marker | ConvertTo-Json), [Text.UTF8Encoding]::new($false))
            Assert-NoReparseAncestors $destination
            $backup = $null
            if (Test-Path -LiteralPath $destination) {
                $backup = Join-Path $root ('backup-' + $installed.version + '-' + [guid]::NewGuid().ToString('N'))
                [IO.Directory]::Move($destination, $backup)
            }
            try { [IO.Directory]::Move($staging, $destination); $staging = $null }
            catch {
                if ($backup -and -not (Test-Path -LiteralPath $destination)) { [IO.Directory]::Move($backup, $destination) }
                throw
            }
            $response.status = 'prepared'
            $response.backupPath = $backup
        }
    }
} catch {
    $failure = [ordered]@{ ok = $false; status = 'failed'; error = $_.Exception.Message }
} finally {
    if ($archive) { $archive.Dispose() }
    if ($staging -and (Test-Path -LiteralPath $staging)) {
        # Only clean the newly created, verified staging directory on this install volume.
        try {
            $resolvedStage = [IO.Path]::GetFullPath($staging)
            if (-not $resolvedStage.StartsWith($root + '\.staging-', [StringComparison]::OrdinalIgnoreCase)) { throw 'Unexpected staging path' }
            Assert-NoReparseAncestors $resolvedStage
            $null = Get-SafeFileCount $resolvedStage
            Remove-Item -LiteralPath $resolvedStage -Recurse -Force
        } catch { if (-not $failure) { $failure = [ordered]@{ ok = $false; status = 'failed'; error = $_.Exception.Message } } }
    }
    if ($lock) { $lock.Dispose() }
}
if ($failure) { $failure | ConvertTo-Json -Compress; exit 1 }
$response | ConvertTo-Json -Depth 5 -Compress
