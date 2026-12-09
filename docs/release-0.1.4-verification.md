# VivaPilot 0.1.4 release verification

Verified on December 9, 2026, on a Windows ARM64 host. The build used Node 24 x64; browser fixtures used Chrome for Testing 151 x64. No real model requests or real course actions were needed for this release verification.

## Results

| Check | Result |
| --- | --- |
| Extension unit tests | 818 passed; 6 optional real-model tests skipped |
| Native learning and distribution tests, Windows PowerShell 5.1 | 24 passed |
| Distribution tests, PowerShell 7 | 12 passed |
| Type checking, ESLint and Prettier | Passed |
| Agent Skill format validation | Passed |
| Browser permission warnings | Passed; no additional warning |
| Learning workspace browser fixture | Passed: persistence, deduplication, blocked start, separate verification, narrow layout and missing-model state |
| Production ZIP installation, PowerShell 5.1 and 7 | Both returned `validated`, `prepared`, then `unchanged` on a repeat |
| Package integrity | All 38 payload files match their recorded sizes and SHA-256; 39 files including inventory |
| Production manifest | Required, optional and host permissions unchanged from 0.1.3 |
| Production-only checks | No source maps, autorun startup or panel/options test hooks |
| Public-content checks | No prior private endpoint, resource alias, employee email or current credential in the source tree, reachable upstream history or ZIP |

The release ZIP is `vivapilot-0.1.4.zip` (1,147,684 bytes). Its SHA-256 is:

```text
4860b0e1b536e3dc7a097aa0101c2ec3349bd7f293388d1802ff6b3510cd6b09
```

The release also includes `SHA256SUMS`. Hashes detect corruption; they do not establish publisher authenticity.

## Publication

The public [v0.1.4 release](https://github.com/wukong121/VivaPilot/releases/tag/v0.1.4) points to source commit `17f542e6476cdd5fac4ce6849f1e740ea4509689`. The [release commit's GitHub Actions run](https://github.com/wukong121/VivaPilot/actions/runs/48302213866) passed both the Linux checks and Windows installer job. The published ZIP and SHA256SUMS were downloaded again, and their hash matched the locally verified package. Only these two assets were uploaded; earlier internal ZIPs were excluded.

The standard skills CLI successfully discovered `vivapilot-install` in the public repository using its `--list` mode. This checked discovery without installing the skill into a user's agent profile.

## Review fixes

An independent reviewer identified that Windows PowerShell 5.1 can decompress more bytes than an entry declares in ZIP metadata. A regression with a forged inventory length first reproduced the failure. The installer now bounds actual bytes while reading text, hashing and extracting, and checks exact lengths. Both PowerShell runtimes reject the regression before creating the destination.

Repeated installation originally depended on `Get-FileHash` module autoloading, which was unavailable in one child-process environment. Installed-file hashing now uses .NET directly. Real first/repeat/update tests pass and old versions remain in the backup directory.

The learning browser fixture initially created an inactive tab that this headless browser left unloaded. The fixture now loads its page before opening the panel and checks that a blocked start preserves that exact URL. No product navigation rule was relaxed.

## Remaining environment checks

The file helper does not register or inspect a browser extension. Each coworker's agent must still verify the extension is enabled at the expected version, test that person's model configuration and confirm access to the intended course. Native ARM64 Edge/Chrome interaction and organization-specific browser policies were not automated in this release check. Existing browser settings are retained; installations at another unpacked path do not receive automatic data migration.
