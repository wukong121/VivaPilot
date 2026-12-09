# Agent-assisted team installation

The user wants coworkers to hand a VivaPilot ZIP or repository to their existing agent and get help installing and updating the extension. Source and releases will go to the public `wukong121/VivaPilot` repository. The user explicitly chose to remove company-specific endpoints and model presets before publication.

## Approaches

1. **Agent Skills + a deterministic installer (selected by the implementer):** a standard `skills/vivapilot-install/SKILL.md`, a PowerShell helper, a short INSTALL.md and the existing WXT release ZIP. Works with local ZIPs without adding a runtime or requiring Node on coworkers' machines. The open-source Vercel skills CLI is an optional discoverability/install path for the skill itself.
2. **Instructions only:** easiest to publish, but every agent would reinvent extraction, stable update paths and validation. Use instructions as the entry point, with shared scripts for these operations.
3. **Store or enterprise-policy deployment:** appropriate for broader managed deployment and automatic updates. Requires a separate publication/admin process, so it is not the delivery mechanism for this group-level ZIP workflow.

References checked: Agent Skills specification (`https://agentskills.io/specification`), Vercel skills README/commands (`https://github.com/vercel-labs/skills`), Microsoft Edge sideloading (`https://learn.microsoft.com/microsoft-edge/extensions/getting-started/extension-sideloading`), Chrome distribution (`https://developer.chrome.com/docs/extensions/how-to/distribute`).

## User experience

The coworker says: “Read INSTALL.md in this VivaPilot ZIP and help me install it in Edge.” The agent reads the bundled skill, validates/prepares the release in `%LOCALAPPDATA%\VivaPilot\extension`, then guides the browser's Load unpacked step. Installation is only reported as complete after the browser shows VivaPilot enabled at the expected version. File preparation alone returns `browserInstalled: false`.

Updates reuse the same directory, preserving the unpacked extension path within that browser profile. Existing installations at a different directory should be updated at their original path or treated as a separate installation; do not promise automatic data migration. The installer keeps an owned previous directory as a backup and never edits browser profiles.

## Package and helper

- Retain one WXT ZIP, containing the browser extension plus INSTALL.md, the self-contained skill and `vivapilot-package.json` with version and per-file SHA-256 hashes.
- Standard skill can also be discovered via `npx skills add wukong121/VivaPilot --skill vivapilot-install`. The helper travels with the skill and accepts a separately downloaded release ZIP.
- Native Windows PowerShell 5.1 or PowerShell 7; no added dependencies or architecture-specific binary. Default Edge, explicit Chrome option.
- Helper parameters: PackagePath, Browser, InstallRoot, CheckOnly. JSON output describes prepared/unchanged/validated, load path, browser URL and next steps. Errors fail with nonzero exit and JSON.
- Validate ZIP names, duplicate/case-colliding paths, size limits, package identity/version, manifest and all hashes before installation. Hashes detect corruption, not publisher authenticity; use trusted releases.
- Reject path traversal, reparse-point destination ancestors, unowned existing destinations and downgrades. Serialize updates with a local file lock. Stage on the destination volume, replace directories with rollback on failure, retain the old owned directory.
- Do not change execution policy, enterprise policy, registry, browser profile, startup tasks or model credentials. Browser interaction stays with the agent/user using normal UI. A blocked managed browser is a concrete handoff, not a reason to weaken policies.

## Public configuration

Remove the hardcoded company profile and its button; reuse the existing Models settings for provider, endpoint, model and key. Do not migrate or clear stored providers. Opt-in live tests take explicit generic environment variables for base URL, model and API key and remain skipped by default. Replace private aliases in synthetic unit tests with neutral examples. Do not publish local reports, configs, credentials or previous internal release ZIPs.

## Acceptance

- ZIP includes a discoverable skill and clear human/agent entry point; packaging uses the existing WXT ZIP machinery.
- Installer tests cover first install, repeat, update in place, backup, disabled side effects in CheckOnly, malformed/corrupt ZIP, unsafe paths, unowned folders, downgrade and destination junctions.
- Public source and current package contain no prior internal endpoint, resource alias, email or credentials. Existing saved providers are untouched.
- Full unit/native tests, lint/types, package integrity, permission comparison and independent final review pass.
- Push the complete VivaPilot source to the specified empty repository, publish a versioned release with ZIP/checksum, and verify remote commit/assets. Retain upstream license and provenance.
- Real-browser installation through each coworker's agent and native ARM64 browser behavior are remaining user-environment checks; do not overstate automation.
