---
name: vivapilot-install
description: Install or update the VivaPilot browser extension from an official release ZIP on Windows, preparing files and guiding Edge or Chrome through Load unpacked. Use when a user asks to set up VivaPilot, not to complete a learning course.
license: Apache-2.0
metadata:
  compatibility: Windows PowerShell 5.1 or PowerShell 7 with local filesystem access. Browser interaction uses the agent's existing UI tools or a short user handoff.
---

# Install VivaPilot

Help the user get VivaPilot enabled in their existing Edge or Chrome profile. Default to Edge if they have not chosen. Do not create a separate testing profile for their real course login.

## Obtain and inspect a release

- If the user supplies a ZIP, use that file. Extract a temporary inspection copy using the host's archive tools and read its `INSTALL.md`. The ZIP has `manifest.json` at its root, plus `vivapilot-package.json` and this skill. GitHub's auto-generated source archive is not the ready-to-load release.
- Otherwise use the releases of `wukong121/VivaPilot` on GitHub. Resolve an actual published release and asset name; do not guess a latest version. Download its `vivapilot-<version>.zip` and `SHA256SUMS`. Existing authenticated `gh release view` / `gh release download`, browser tools, or the user's downloaded file are sufficient. GitHub CLI is optional.
- Compare the ZIP SHA-256 with SHA256SUMS when supplied. A matching hash detects corruption; it is not a publisher signature. Only run the helper from a source the user intended to install.

## Prepare the stable directory

Use `scripts/install.ps1` relative to this skill. Run the saved script, not a remotely fetched command piped into a shell. No Node, npm, build tools or admin rights are needed on the user's machine.

```powershell
powershell.exe -NoProfile -NonInteractive -File "<skill-folder>\scripts\install.ps1" -PackagePath "<downloaded-release.zip>" -Browser Edge -CheckOnly
powershell.exe -NoProfile -NonInteractive -File "<skill-folder>\scripts\install.ps1" -PackagePath "<downloaded-release.zip>" -Browser Edge
```

PowerShell 7 (`pwsh`) is also supported. Follow the installed host's quoting rules. Do not change execution policies or enterprise browser policies. If the environment blocks the saved script, report the concrete block; use the manual INSTALL.md steps or the organization's approved route.

The default load path is `%LOCALAPPDATA%\VivaPilot\extension`. `-InstallRoot` changes its parent. Updates keep that path, back up the owned old directory and reject downgrades. Never replace an unrelated directory. If this user already loaded an unpacked copy elsewhere, stop their active task and preserve the original path/profile; explain that loading at a new path can create a separate extension/data store. The helper's managed update path only applies to its own installations.

Read the JSON output and exit code. `validated` means only that the package passed checks; `prepared` / `unchanged` mean files are ready. `browserInstalled` remains false because the helper cannot verify browser registration.

## Complete in the browser

1. Open `extensionsUrl` from the result in the chosen browser. Use available browser/desktop UI tools; if they cannot operate browser settings, ask the user to do only these steps.
2. Enable Developer mode if available. Choose **Load unpacked**, then the returned `loadPath`. For an existing extension at that exact path, click **Reload** instead. Never remove an existing extension to update it; removal can erase its data.
3. Verify the extension list shows **VivaPilot**, enabled, at the expected version, with no load error. Pin/open its side panel and settings. If enterprise policy prevents installation, explain the restriction and hand over; do not weaken the policy or edit browser databases/registry.
4. In **Models**, choose the user's provider and enter their own endpoint, full model name and key. For a Responses-compatible gateway choose OpenAI / Responses and use its base URL, not the `/responses` request URL. Use the existing **Test models** action. Ask for missing non-secret settings; let the user enter secrets directly into the settings UI. Do not paste secrets into chat, logs, release files or skill files, and do not claim an environment variable is automatically visible to the extension.
5. On a course the user can access, open the side panel and perform a read-only check, such as listing the visible course title. Login/MFA and personal attestations remain the user's steps.

Report the actual achieved stage: files prepared, browser enabled, model test passed, and page readable. Do not claim all stages passed without evidence. A failed optional model test should leave the installed extension available for correction.
