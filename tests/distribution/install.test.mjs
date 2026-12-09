import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, rm, access, readdir, symlink, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { prepareDistribution } from '../../scripts/prepare-distribution.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const scratch = await mkdtemp(join(tmpdir(), 'VivaPilot distribution '));
const shell = process.env.VIVAPILOT_TEST_POWERSHELL || 'powershell.exe';
const installer = join(repo, 'skills/vivapilot-install/scripts/install.ps1');
let serial = 0;
after(() => rm(scratch, { recursive: true, force: true }));

async function payload(version = '1.0.0', oldFile = false) {
  const path = join(scratch, `release-${serial++}`);
  await mkdir(path);
  await writeFile(join(path, 'manifest.json'), JSON.stringify({ manifest_version: 3, name: 'VivaPilot', version }));
  await writeFile(join(path, 'background.js'), `// fixture ${version}`);
  if (oldFile) await writeFile(join(path, 'old.js'), '// only in the old release');
  await prepareDistribution(path, repo);
  return path;
}

function ps(code, env = {}) {
  const result = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command', code], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
    timeout: 60_000,
  });
  assert.equal(result.status, 0, result.stderr || result.error?.message || result.stdout);
  return result.stdout.trim();
}

function zip(path, extra = '') {
  const dest = `${path}.zip`;
  ps(
    `Add-Type -AssemblyName System.IO.Compression.FileSystem
    $created=[IO.Compression.ZipFile]::Open($env:VP_TEST_ZIP, 'Create')
    try {
      $sourceRoot=(Get-Item -LiteralPath $env:VP_TEST_SOURCE).FullName.TrimEnd('\\')
      foreach ($file in Get-ChildItem -LiteralPath $sourceRoot -Recurse -File) {
        $relative=$file.FullName.Substring($sourceRoot.Length + 1).Replace('\\', '/')
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($created, $file.FullName, $relative) | Out-Null
      }
    } finally { $created.Dispose() }
    if ($env:VP_TEST_EXTRA) {
      $archive=[IO.Compression.ZipFile]::Open($env:VP_TEST_ZIP, 'Update')
      try { $entry=$archive.CreateEntry($env:VP_TEST_EXTRA); $writer=[IO.StreamWriter]::new($entry.Open()); $writer.Write('extra'); $writer.Dispose() }
      finally { $archive.Dispose() }
    }`,
    { VP_TEST_SOURCE: path, VP_TEST_ZIP: dest, VP_TEST_EXTRA: extra },
  );
  return dest;
}

function install(archive, root, ...args) {
  const result = spawnSync(
    shell,
    ['-NoProfile', '-NonInteractive', '-File', installer, '-PackagePath', archive, '-InstallRoot', root, ...args],
    { encoding: 'utf8', timeout: 60_000 },
  );
  assert.ok(!result.error, result.error?.message);
  let output;
  try {
    output = JSON.parse(result.stdout.replace(/^\uFEFF/, '').trim());
  } catch {
    assert.fail(`Installer did not return JSON: ${result.stdout}\n${result.stderr}`);
  }
  return { exit: result.status, ...output };
}

test('package inventory covers the actual release and portable skill, and is repeatable', async () => {
  const path = await payload();
  const first = await readFile(join(path, 'vivapilot-package.json'), 'utf8');
  const manifest = JSON.parse(first);
  assert.equal(manifest.product, 'VivaPilot');
  assert.equal(manifest.version, '1.0.0');
  for (const name of [
    'manifest.json',
    'background.js',
    'INSTALL.md',
    'skills/vivapilot-install/SKILL.md',
    'skills/vivapilot-install/scripts/install.ps1',
  ]) {
    const file = manifest.files.find(f => f.path === name);
    assert.ok(file, `No inventory entry for ${name}`);
    const bytes = await readFile(join(path, name));
    assert.equal(file.sha256, createHash('sha256').update(bytes).digest('hex'));
    assert.equal(file.size, bytes.length);
  }
  await prepareDistribution(path, repo);
  assert.equal(await readFile(join(path, 'vivapilot-package.json'), 'utf8'), first);
});

describe('Windows installer', { skip: process.platform !== 'win32' }, () => {
  test('rejects a forged inventory length while reading the decompressed stream', async () => {
    const root = join(scratch, 'forged-inventory');
    const archive = zip(await payload());
    const bytes = await readFile(archive);
    let patched = false;
    for (let offset = 0; offset < bytes.length - 46; offset++) {
      if (bytes.readUInt32LE(offset) !== 0x02014b50) continue;
      const nameLength = bytes.readUInt16LE(offset + 28);
      if (bytes.subarray(offset + 46, offset + 46 + nameLength).toString() === 'vivapilot-package.json') {
        assert.ok(bytes.readUInt32LE(offset + 24) > 1);
        bytes.writeUInt32LE(1, offset + 24);
        patched = true;
        break;
      }
    }
    assert.ok(patched, 'fixture must have a forged central-directory length');
    await writeFile(archive, bytes);
    const result = install(archive, root);
    assert.equal(result.exit, 1, JSON.stringify(result));
    assert.match(result.error, /size|length|limit|corrupt|CRC32 checksum/i);
    await assert.rejects(access(root));
  });

  test('first install, repeat and update keep a stable path and an intact backup', async () => {
    const root = join(scratch, 'install with spaces');
    const first = zip(await payload('1.0.0', true));
    const a = install(first, root, '-Browser', 'Chrome');
    assert.equal(a.exit, 0, JSON.stringify(a));
    assert.equal(a.status, 'prepared');
    assert.equal(a.browserInstalled, false);
    assert.equal(a.extensionsUrl, 'chrome://extensions/');
    assert.equal(await realpath(a.loadPath), await realpath(join(root, 'extension')));
    assert.equal(JSON.parse(await readFile(join(a.loadPath, 'manifest.json'))).version, '1.0.0');
    const b = install(first, root);
    assert.equal(b.exit, 0, JSON.stringify(b));
    assert.equal(b.status, 'unchanged');
    await writeFile(join(root, 'unrelated.txt'), 'keep me');
    const c = install(zip(await payload('1.1.0')), root);
    assert.equal(c.exit, 0, JSON.stringify(c));
    assert.equal(c.loadPath, a.loadPath);
    assert.equal(JSON.parse(await readFile(join(c.backupPath, 'manifest.json'))).version, '1.0.0');
    await assert.rejects(access(join(c.loadPath, 'old.js')));
    assert.equal(await readFile(join(root, 'unrelated.txt'), 'utf8'), 'keep me');
    assert.equal(install(first, root).ok, false, 'must reject a downgrade');
    assert.equal(JSON.parse(await readFile(join(c.loadPath, 'manifest.json'))).version, '1.1.0');
  });

  test('CheckOnly validates without creating an installation', async () => {
    const root = join(scratch, 'check-only');
    const result = install(zip(await payload()), root, '-CheckOnly');
    assert.equal(result.exit, 0, JSON.stringify(result));
    assert.equal(result.status, 'validated');
    assert.equal(result.browserInstalled, false);
    await assert.rejects(access(root));
  });

  test('corruption is rejected before touching an existing installation', async () => {
    const root = join(scratch, 'corruption');
    const a = install(zip(await payload()), root);
    assert.equal(a.exit, 0, JSON.stringify(a));
    const bad = await payload('1.1.0');
    await writeFile(join(bad, 'background.js'), '// tampered');
    const result = install(zip(bad), root);
    assert.equal(result.exit, 1);
    assert.match(result.error, /hash|integrity|size/i);
    assert.equal(JSON.parse(await readFile(join(a.loadPath, 'manifest.json'))).version, '1.0.0');
    assert.equal(
      (await readdir(root)).some(n => n.startsWith('.staging-')),
      false,
    );
  });

  for (const name of ['../escape.txt', 'C:/escape.txt', 'dir\\escape.txt', 'BACKGROUND.js', 'unlisted.txt']) {
    test(`rejects unsafe or unaccounted ZIP entry ${name}`, async () => {
      const root = join(scratch, `invalid-${serial++}`);
      const result = install(zip(await payload(), name), root);
      assert.equal(result.exit, 1, JSON.stringify(result));
      assert.match(
        result.error,
        name === 'BACKGROUND.js' ? /duplicate/i : name === 'unlisted.txt' ? /unlisted/i : /unsafe ZIP path/i,
      );
      await assert.rejects(access(root));
      await assert.rejects(access(join(scratch, 'escape.txt')));
    });
  }

  test('an unowned extension directory is never overwritten', async () => {
    const root = join(scratch, 'unowned');
    await mkdir(join(root, 'extension'), { recursive: true });
    await writeFile(join(root, 'extension', 'keep.txt'), 'original');
    const result = install(zip(await payload()), root);
    assert.equal(result.exit, 1);
    assert.match(result.error, /owned|managed/i);
    assert.equal(await readFile(join(root, 'extension', 'keep.txt'), 'utf8'), 'original');
  });

  test('destination junctions are rejected', async () => {
    const real = join(scratch, 'junction-target');
    const link = join(scratch, 'junction-link');
    await mkdir(real);
    await symlink(real, link, 'junction');
    const result = install(zip(await payload()), join(link, 'nested'));
    assert.equal(result.exit, 1);
    assert.match(result.error, /reparse|junction|symbolic/i);
    assert.deepEqual(await readdir(real), []);
  });
});
