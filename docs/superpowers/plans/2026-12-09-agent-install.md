# Agent-assisted Installation Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement in the existing VivaPilot workspace, preserving its earlier work. Keep a progress record here; the user authorized public source publication after removing company-specific configuration.

**Goal:** Ship one self-describing ZIP and a reusable installation skill for team members' existing agents, then publish the public source and release.

**Architecture:** Standard SKILL.md + native PowerShell file preparation; reuse WXT packaging and existing Models UI. No installer service or browser-profile edits.

**Tech Stack:** Node built-ins, Windows PowerShell 5.1/.NET ZIP, existing TypeScript/React/WXT and tests.

**Spec:** `../specs/2026-12-09-agent-install-design.md`

## Global constraints

- Windows ARM64/x64; no new runtime dependency, browser registry or enterprise-policy changes.
- Preserve prior features, user model settings and browser-control permissions.
- No company-specific endpoints/aliases or secrets in public Git history or published assets.
- Stable install path, explicit browser handoff, no false installed claim from file preparation.

## Review focus

- Adversarial/invalid ZIP paths and destination reparse points cannot escape staging.
- Repeat/update cannot overwrite an unowned installation or lose the previous copy on failure.
- ZIP inventory and hashes match the payload; checksums are not represented as signatures.
- Public configuration removal does not clear existing providers or require personal defaults.
- Skill works from a release ZIP and from skills CLI; neither assumes tools every agent has.

## Task 1: Installer and package

- [x] Add Node built-in tests for package metadata and PowerShell integration tests with synthetic releases; observe failure before implementation.
- [x] Add `scripts/prepare-distribution.mjs`, `skills/vivapilot-install/scripts/install.ps1`, `SKILL.md`, `INSTALL.md` and a WXT zip hook.
- [x] Pass tests for normal and failure paths on installed PowerShell runtimes; add Windows CI coverage.

## Task 2: Public onboarding and docs

- [x] Remove company profile code/button; use existing Models UI and generic opt-in test configuration.
- [x] Replace personal test aliases, revise README/VIVAPILOT/notice, preserve upstream license.
- [x] Bump to 0.1.4 and document agent commands, manual handoff, updates and limits.

## Task 3: Verify and publish

- [x] Full tests/types/lint/format; skill validation and isolated final review.
- [x] Build/inspect public ZIP, test installer with it in a temporary root and compare permissions.
- [x] Scan intended Git tree/history and assets for sensitive configuration; commit complete fork plus new work.
- [x] Push to wukong121/VivaPilot, publish v0.1.4 release ZIP/SHA256SUMS, verify remote commit and assets.

## Progress / decisions

- Work in the existing `vivapilot-mvp` checkout so the currently loaded local extension remains at its known path. Commit the accumulated authorized VivaPilot changes only after public sanitation; do not push the Nanobrowser remote.
- Select the standard Agent Skills pattern rather than a new skill installer. The optional skills CLI is not a plugin runtime dependency.
- The public repository was empty and has no competing remote commits. Keep its visibility public, as explicitly chosen by the user.
- Pre-flight: packaging produces a root-level inventory consumed by the helper; the skill is copied into the same ZIP and can also be installed independently. Both entry points use the same helper. Browser registration is separate from file preparation.
- Task 1: complete. Native tests: 24/24 (learning + distribution) on Windows PowerShell 5.1, 12/12 distribution tests on PowerShell 7. Tests cover real directory updates, backups and rejection paths. Fixed repeat detection to use .NET hashing without depending on PowerShell module autoloading.
- Task 2: complete. Provider setup now uses the existing Models UI without writing or clearing stored providers. Model setup hints in all three languages use neutral wording.
- Final review: one independent read-only reviewer found an Important decompression-budget issue. A forged central-directory inventory length initially installed successfully; the regression failed as expected. Bounded streaming now rejects it before filesystem changes and protects text reads, hashes and extraction. Regression RED → GREEN on PowerShell 5.1; PowerShell 7 also rejects it (the newer runtime can detect the CRC mismatch first). No Critical findings.
- Verification: 818 unit tests passed, 6 optional real-model tests skipped; type checking, lint, formatting and the skill validator passed. Native tests ran on a Windows ARM64 host. Chrome browser checks use the existing x64 Chrome for Testing runtime; coworker-specific browser registration and enterprise policies require verification on their machines.
- Publication preparation: fetched the original upstream history before pushing the fork, preserving its provenance instead of publishing a shallow history. The earlier local internal ZIPs remain excluded from release assets.
- Release verification: production ZIP contains 39 files and passes every payload size/hash check. The bundled helper returned validated/prepared/unchanged in both PowerShell runtimes. Browser permission warnings and learning-workspace checks pass. The latter needed an active fixture tab because headless Chrome left the inactive page unloaded; the test now asserts an initially loaded page and exact URL preservation.
- Public-content scan: 514 intended source files and 4,638 reachable upstream Git objects passed the private-identifier and exact credential-value check. The ZIP also passed. Use the owner's GitHub noreply identity for this public commit without changing global Git configuration.
- Remaining checks: browser registration, model configuration and course login on each coworker's profile are explicit installation acceptance stages. Native ARM64 browser interaction has not been automated; the helper was tested on an ARM64 Windows host. Full verification details are in `docs/release-0.1.4-verification.md`.
- Task 3: complete. Published source commit `17f542e6476cdd5fac4ce6849f1e740ea4509689` to the public repository's `main`, and published tag/release `v0.1.4` at that commit. GitHub Actions run `48302213866` completed successfully for both Linux checks and the Windows installer. Downloaded the two published release assets and verified that the ZIP hash matches the built package and SHA256SUMS. The standard skills CLI discovered exactly one skill, `vivapilot-install`, from the public repository.
