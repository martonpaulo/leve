# Leve Working Agreements

## Project identity and policy

- Display name: `Leve`
- Code name: `Leve`
- Slug: `leve`
- Identifier name: `leve`
- Icon: `site/apple-touch-icon.png`
- Benefit-first description: Today's time and today's events at the edge of your attention, in the macOS menu bar, so deep focus never costs you a meeting.
- Repository: `martonpaulo/leve` (public since 2026-10-05, Decided on [#6](https://github.com/martonpaulo/leve/issues/6))
- Public identifiers: bundle identifier `com.martonpaulo.leve`; executable `Leve`; app `Leve.app`.
- Landing page: <https://leve.martonpaulo.com/> (`site/CNAME`), published from `site/` by `.github/workflows/deploy.yml` after `Validate` passes on `main` ([#28](https://github.com/martonpaulo/leve/issues/28)). `site-source/` holds its content, colors and font, `product.json` its paths and privacy text, `site/styles/site.css` and `site/scripts/demo.js` its own look and demonstration ([#60](https://github.com/martonpaulo/leve/issues/60)); Workbench's `bench-setup/scripts/site.mjs build` writes `site/`, and `scripts/validate-site.sh` checks it. The page links the latest release's disk image and the Homebrew cask; a release moves its version in `site-source/`.
- Asset folders: `site/social-card.jpg`, `Support/LeveInstallerBackground.tiff`: the picture a shared link shows, drawn by `scripts/social-card.sh`, and the disk image's background, drawn by `make icon`.
- README header: Workbench's `bench-setup/scripts/readme_header.py write` draws it, `docs/readme/header/` and the card's last line from `product.json`; never edit them by hand, and run its `check` before a commit that touches one ([#58](https://github.com/martonpaulo/leve/issues/58)).
- License: `MIT`
- Copyright: 2026 Marton Paulo
- Development language: English.
- Product copy: English only (owner, 2026-10-02). Every visible word lives in `Sources/Leve/App/Copy.swift` and goes through `String(localized:)`; the String Catalog `Support/Localizable.xcstrings` holds the English source strings, refreshed with `make strings` after a copy change (owner, 2026-10-05).
- Branch policy: work on `main`; a branch only when the owner asks for one.
- Commit policy: commit each coherent task automatically once it is complete and `make check` passes; commit only task files.
- Gate: `make check`
- Train precheck: `python3 scripts/dry_check.py`
- Gates on CI: `gate` by `.github/workflows/validate.yml`: its `check` job runs `make check` on GitHub's hosted `xcode-27` runner for every Swift-relevant push, its `kit-linux` job runs the layer check and `LeveKit`'s tests on Linux ([#46](https://github.com/martonpaulo/leve/issues/46)), its `mac-26` job opens that run's app and runs the tests on macOS 26, on Apple silicon and Intel ([#47](https://github.com/martonpaulo/leve/issues/47)), its `gnome` job runs the GNOME extension's JavaScript tests in gjs ([#50](https://github.com/martonpaulo/leve/issues/50)), and its `validate` job runs `make validate` for every push, so `land.py finish` leaves the gate to that run and the issue closes only on it green; the Mac keeps signing, notarization and checks in the owner's apps ([#36](https://github.com/martonpaulo/leve/issues/36)).
- Push policy: push completed, validated commits straight to `origin/main`. Never force-push. One exception happened: on 2026-10-05 the owner had the history rewritten and force-pushed once, to drop the author e-mail and a personal detail before the repository went public ([#6](https://github.com/martonpaulo/leve/issues/6)). A cloud session pushes `main` too, only for a `runs: cloud` issue whose gates all ran there, and never for a change under a `mac_paths` entry of `.github/cloud.json`, which needs the Mac's Swift and Xcode toolchain and is handed off (owner, 2026-11-27). Cloud setup command: `bash scripts/cloud-setup.sh`.
- Cloud hand-off: on (owner, 2026-11-28): a cloud session also delivers the `[cloud]` Tasks of a split issue, on `cloud/<issue>` when it cannot push `main`.
- Rule questions: on
- Product versioning: SemVer `X.Y.Z` in `CFBundleShortVersionString` (`Support/Info.plist`), starting at `0.1.0`; `CFBundleVersion` is `MAJOR*10000 + MINOR*100 + PATCH`, checked by `make validate`. Versions change only when the owner asks.
- Merge policy: merge commits only, every commit of the branch preserved. Never squash.
- Commit subject: a commit made for an issue ends with `(#<issue number>)`, never the pull request's.
- Delete branches after merge: enabled.
- Default-branch approving review: not required under the direct-to-`main` policy. Do not add a pull-request-only protection rule without reopening that policy.
- Default-branch required status check: none. `main` has no branch protection and no ruleset, because its one author commits to it directly; `make check` gates each commit in `Validate`, whose result is read after each push (owner, 2026-10-05; `Gates on CI` above).
- Secret protection: GitHub secret scanning and push protection enabled (owner, 2026-10-05), and private vulnerability reporting enabled for `SECURITY.md`. These are backstops, not substitutes for inspecting the exact publication payload.
- Release, signing, and secret-storage policy: direct download, the same pattern as WindowHop (owner, 2026-10-05, [#7](https://github.com/martonpaulo/leve/issues/7)), until the Mac App Store version is public; the owner chose the store, without Sparkle, on 2026-12-23 ([#55](https://github.com/martonpaulo/leve/issues/55)). No field below is secret.
  - Channel and artifacts: GitHub Releases. Each release publishes `Leve-<version>.dmg` (canonical; the README and the cask link it), `Leve-<version>-Installer.zip` (the disk image with its Finder icon kept), and `Leve-<version>.zip` (Sparkle's signed update archive).
  - Signing identity: `Developer ID Application: Marton Paulo (TBN79KU9ML)`, selected in CI by the fingerprint of `Support/ReleaseCertificate.cer`.
  - Signing certificate: the leaf in `Support/ReleaseCertificate.cer`, SHA-1 `1777CD2919E7C9F26D389D24A7F7C8FEFD5E16C7`, issued by the Developer ID G2 Sub-CA, expiring 2028-01-02 ([#41](https://github.com/martonpaulo/leve/issues/41)). It replaced the leaf `860B2EA63CC5069C777D1F549BAEF683DBD1914F`, which signed no published Leve release, so no previous release needs a continuity check.
  - Team ID: `TBN79KU9ML`.
  - Bundle identifier: `com.martonpaulo.leve`; the embedded Sparkle code is verified to be signed by the same team.
  - Build and package command: `make dmg` (`scripts/package-app.sh`, then `scripts/make-dmg.sh`); `scripts/verify-release-identity.sh` and `scripts/verify-dmg-branding.sh` check the result. Every build is signed with the Keychain's Developer ID Application certificate, which `package-app.sh` finds; only a CI test build may be ad hoc. `make install` checks that signature (`package-app.sh --check-signature`) before it replaces the app in `/Applications`.
  - Entitlements and hardened runtime: `Support/Leve.entitlements` (App Sandbox and calendar access) on the app, or `Support/Leve.provisioned.entitlements` when `PROVISIONING_PROFILE` names a profile to embed ([#29](https://github.com/martonpaulo/leve/issues/29)), never on the nested Sparkle code; `scripts/entitlements_check.py` records why each is there and refuses any other ([#54](https://github.com/martonpaulo/leve/issues/54)); hardened runtime on for every Developer ID signature.
  - Keychain profile: `skd-notary`, for local rehearsals only; CI notarizes with the team API key from the `NOTARY_API_KEY*` secrets.
  - Release workflow: `.github/workflows/release.yml`, run by a `vX.Y.Z` tag on the current `main` commit, pushed or dispatched by hand on that tag. It is the only thing that publishes; the local scripts rehearse and diagnose.
  - Update feed: Sparkle, from `https://leve.martonpaulo.com/appcast.xml`, the committed `appcast.xml` that `deploy.yml` serves beside the release-notes pages it renders from `CHANGELOG.md`; `release.yml` writes each entry only after the update ZIP is downloadable, its notes linking `/release-notes/<version>/update/` ([#45](https://github.com/martonpaulo/leve/issues/45)). Builds up to 1.0.0 read the same file on `raw.githubusercontent.com` (`main`), so it stays there. Leve shares WindowHop's EdDSA key pair (`SUPublicEDKey`).
  - Mac App Store: `LEVE_STORE=1` builds without Sparkle (`#if !APP_STORE`). Put any update code or text under that condition, and every update text in `UpdateCopy.swift`; `make store-check` proves the bundle. `.github/workflows/store-upload.yml` signs and validates, and uploads with `upload` on, only on the owner's request (LEVE-10 A); `make store-upload` does the same on a Mac; `Support/LastStoreBuild` holds the last `CFBundleVersion` sent ([`docs/app-store.md`](docs/app-store.md#upload)).
  - Homebrew: the cask `martonpaulo/tap/leve` in the public `martonpaulo/homebrew-tap` (`brew install --cask martonpaulo/tap/leve`). `release.yml` bumps its version and sha256, from the published disk image's digest, when the optional `HOMEBREW_TAP_TOKEN` secret exists; otherwise bump it by hand after the release. The cask is `auto_updates`, so Sparkle updates an install from an older cask.
  - Publishing authority: the owner, by pushing the tag through `project-release`; only artifacts that passed verification in that run are published.
  - Secrets: `DEVELOPER_ID_CERT_P12`, `DEVELOPER_ID_CERT_PASSWORD`, `NOTARY_API_KEY`, `NOTARY_API_KEY_ID`, `NOTARY_API_ISSUER_ID`, `SPARKLE_PRIVATE_KEY`, `DEVELOPER_ID_PROFILE_BASE64` and the optional `HOMEBREW_TAP_TOKEN`, in the GitHub secret store only. No key material, certificate password or signing log enters the repository.
- Skills baseline revision: `52a750a90f2a761592388dba46b50b0238e3964d`
- Skills baseline applied: `2026-11-27`
- Skills baseline divergence `layout` at `ecd0609ec96b53aa6f2110ac4dea987a3f023318`: no `docs/architecture.md` or `docs/design-system.md`. Leve is a small app; "Architecture and patterns" below describes its architecture, and the Feel rule its visual system (owner, 2026-10-05).

Change an identifier or policy recorded above only through an explicit task describing the migration and its effects.

## Route map

Before editing under a path, read the file its row names. A module with rules of its own keeps them in its own `AGENTS.md` of at most 150 lines, beside a `CLAUDE.md` symlink, and has a row here; this file stays at most 200 lines.

| Path | Read first |
| :--- | :--- |
| `Sources/`, `Tests/` | `docs/architecture.md`, then [Build and validate](#build-and-validate) below |
| `gnome/` | `gnome/AGENTS.md` |
| `site/`, `site-source/` | `docs/product.md` |

## Instruction hierarchy and sources of truth

- Follow the direct task, the most specific scoped instructions, this file, then general agreements. Read applicable instructions before editing.
- Code is evidence of current behavior, `AGENTS.md` is normative for process, and an approved specification for desired behavior. Expose divergence among them; never resolve it silently.
- When two sources disagree (issues, comments, this file, the agent's memory, the owner's current instruction), a newer trusted statement is the recommended side, never the decided one. Ask the owner before acting on either side and record the answer in the newer issue; `skd-agent-context-validation` owns the precedence.
- Keep one canonical source per rule; other documents link to it.
- Do not turn analysis, research, or a read-only audit into implementation without authorization.
- The owner calls `issue-*` and `project-*` skills by name; `skd-*` skills are internal: offer one in plain words, never by name.
- Be direct and evidence-based: state assumptions, risks, tradeoffs, blockers. Ask only about a material decision you cannot discover safely; otherwise make explicit, reversible assumptions.
- Give concise progress updates during long-running work.

## Long-running operations

Long-running work follows the `project-setup` skill's `references/long-running-operations.md`. A delegation brief states its concurrency budget; without one, the delegated agent spawns no sub-agents.

## Agent skill paths

- Product definition: `docs/product.md`
- App Store texts, answers and pictures: `docs/app-store.md`; a change to what the store version does changes it too ([#56](https://github.com/martonpaulo/leve/issues/56)).
- Research notes: `docs/research/`; handoffs: `.scratch/handoffs/`; prototypes: `.scratch/prototypes/`.
  A path exists only once a workflow writes a real artifact there.
- Inbox: `https://internal.martonpaulo.com/inbox/leve/`, data in `~/proj/inbox/leve/` (`martonpaulo/inbox`),
  published with `owner-page.mjs publish` ([skill-deck#949](https://github.com/martonpaulo/skill-deck/issues/949)).

## Build and validate

Commands are in [`CONTRIBUTING.md`](CONTRIBUTING.md#commands). `make check` (build, lint, test,
validate) is the gate before every commit and takes about a minute, so it always runs in full. A
change to alerts, the menu or Settings is also checked in the installed app (`make install`):
read the menu bar item and menu through System Events, and capture Settings with
`screencapture -l`. In zsh, call `/usr/bin/log`; the shell's `log` builtin hides it. Each break
decision is logged once per change in the `breaks` category of the decision log (Tests and
validation).

## Before editing

1. Check Git status and the current branch.
2. Search for the behavior, callers, tests, contracts, and nearby patterns; read only the chunks the change needs.
3. Distinguish verified facts, reasonable inferences, and unknowns, and define the source of truth before changing data or state.
4. When the project records an upstream or reference project, consult it before planning. When
   this project solves the problem differently, document the divergence and its reason.
5. Make a short plan only for complex, risky, ambiguous, or multi-file work.

## Scope, reuse, and implementation

- Preserve behavior outside the task and unrelated or uncommitted user changes.
- Follow the patterns this project already repeats. When a change would break a recorded pattern or establish a new one, stop and ask first, naming the existing pattern, the proposed one, and why the existing one does not fit. Deviating is allowed; deviating silently is not.
- Prefer the smallest correct, readable, reversible solution that is cheap to operate.
- Keep one owner and one source of truth for each business rule, state, default, and copy value, outside presentation and adapter layers. Derive values instead of storing synchronized copies; model invalid states explicitly.
- Deliver large changes in reviewable, executable increments. Implement errors, states, accessibility, and tests with the behavior.

## Data, security, and destructive operations

- Distinguish canonical data, reconstructible cache, transient state, and preferences. Persist or synchronize only data that must survive or cross devices; a cache never becomes a source of truth.
- Use stable application-owned identifiers, and validate data at input and persistence boundaries.
- Change a relational schema only through an explicit, tested, versioned migration, never manually in production. Use transactions or atomic writes when partial failure could leave inconsistent state.
- Request only necessary permissions and scopes. Keep credentials, keys, signing material, personal data, and sensitive payloads out of the repository and logs.
- Use structured subprocess arguments and validate destinations, redirects, and untrusted inputs.
- Resolve an exact target before deletion, overwrite, interruption, or another hard-to-recover action. A clear request authorizes its exact resolved operation; ask again when the target is ambiguous, loss is difficult to recover, or effects exceed the named scope.
- Prefer recoverable deletion. Never force-push or perform broad cleanup without explicit authorization.

## Product interface and accessibility

- Prefer native platform components and established patterns; custom UI must provide clear product value.
- Before changing an interface, a style, or a visual asset, name what the product should communicate and how it should feel, from the product definition and brand decisions, and judge visual and copy choices by that intent. When none is recorded, state the one you infer and ask before a consequential visual change.
- Define the layout and the loading, empty, error, disabled, and destructive states that apply. Include keyboard navigation, focus, screen-reader labels, scalable text, contrast, reduced motion, and non-color status cues in the same change.
- Accessibility evidence: the view code, reviewed in each change; `docs/product.md` records the accepted gap under `## Accepted evidence gaps`. Manual screen-reader passes are not run and never block completion, as the `issue-capture` skill defines ([martonpaulo/skill-deck#266](https://github.com/martonpaulo/skill-deck/issues/266)).
- Keep visible copy centralized and localized. Keep expensive work out of render paths and hot loops. Measure before claiming a performance problem.

## Code, comments, and documentation

- Write code, comments, commits, filenames, tests, configuration, and developer documentation in English; product copy follows the localization strategy. Write human-facing English in plain international English that non-native readers understand: precise verbs, no idioms, short sentences.
- Prefer clear types and simple control flow. Comment non-obvious constraints, linking official documentation when a workaround must stay visible.
- Update the smallest canonical documentation section when a durable contract changes; never create empty documentation.
- A divergence answer goes in the newer issue's Clarify. A decision that changes a durable rule rewrites the document that owns it, which keeps only the current rule with a short `#N` link, and adds one row to the `## Decision index` of `docs/decisions.md`, the only home of decision history. An ADR is the owning document only for architecture. No issue, wiki page or long-lived comment serves as a decision register.
- README: the recorded `Display name` is the H1. Links to the live project are allowed. The rest
  follows the `project-setup` skill's `references/public-surface-style.md`.
- Every fenced code block you create or materially edit has an explicit language identifier.
- Preserve third-party licenses and notices in `NOTICE.md`. Maintain `CHANGELOG.md` when the project has public releases.

## Durable project learning

At wrap-up, propose recording a learning only when it is verified, specific to this project, likely
to recur, and not already recorded, as the `project-setup` skill's `references/durable-learning.md`
defines. A command that failed twice for the same cause qualifies: record the cause and working form.
Open an issue on your own, here or in `martonpaulo/skill-deck` for a finding about Skill Deck itself,
as `skd-github-publishing-conventions` section 15 defines.

## Output shape and asking the owner

Shape every message and ask the owner as Skill Deck's global rules define (`global/AGENTS.md`, which `skd sync` links into every agent); the four kinds of request are in the `skd-grilling` skill's `references/attention-cards.md`.

After processing the owner's answers on the owner page, remove the handled cards, then rebuild and republish the page at once.

## Configuration and repository hygiene

- Ignore secrets, local environments, logs, caches, and build output. Keep `.env.example` with every variable and a safe placeholder, and secrets only in the platform's secure store. Nothing new in `~` (`project-layout.md`).
- Add CI, dependency updates, release workflows, and signing only when distribution or risk requires them.
- Workflows: `validate.yml` (`Validate`, `make check` on the `xcode-27` runner, [#7](https://github.com/martonpaulo/leve/issues/7), and `make validate` for every push, [#36](https://github.com/martonpaulo/leve/issues/36)), `release.yml` (`Release`, [#7](https://github.com/martonpaulo/leve/issues/7)), `notary-check.yml` (`Notary credentials check`, run by hand, a recognised exception, [#7](https://github.com/martonpaulo/leve/issues/7)), `store-upload.yml` (`Store upload`, run by hand, [#55](https://github.com/martonpaulo/leve/issues/55)), and `deploy.yml` (`Deploy`, the GitHub Pages site, [#28](https://github.com/martonpaulo/leve/issues/28)). A workflow added outside the `project-setup` skill's `references/ci-pipelines.md` is a recorded exception. A Node repository's `validate` script runs exactly what CI runs. Do not add an image-optimisation bot.
- The agent rules live in `AGENTS.md`, the one real file; `CLAUDE.md` is a symlink to it. Do not create `GEMINI.md`, `.gemini/rules/agents.md`, or any other alias, and never commit `.claude/settings.local.json`.
- Change the repository `homepage` only as the `project-setup` skill's `references/github-settings.md` describes.

## Tests and validation

- Add or update focused tests for changed behavior, regressions, persistence, migrations, security, and critical accessibility, at stable seams.
- Run the smallest relevant check while iterating. Before each commit, run the full suite and repository validation when the full suite takes about 90 seconds or less; otherwise run the suites that cover a change or list its directory, let CI run the full suite, read its result before reporting done, and require zero failures and zero warnings. Use a real integration only when local tests cannot prove the contract.
- When a change alters behavior, run the real application with its native diagnostics and observe the changed behavior. Green tests are not seeing it run.
- macOS app: read its decision log with `/usr/bin/log show --last 1h --predicate 'subsystem == "com.martonpaulo.leve"' --style compact`, as the `skd-macos-app-shell` skill's `references/diagnostics.md` defines.
- Report skips, blockers, residual risk, what was verified manually, and what remains unverified.
- A piped check reports the last command's status: `npm run lint | tail -3` exits 0 when lint fails. Run a gating check unpiped or with `set -o pipefail`. A check whose exit code you did not observe has not run.
- Local browser tests follow the `project-setup` skill's `references/browser-test-harness.md`.

## Artifacts and processes

- Temporary is the default; retention is an explicit exception. Remove only temporary files the current task created, keeping deliverables and failure evidence, never pre-existing artifacts, fixtures, baselines, or logs, and never version caches, logs, coverage, or build output.
- Stop only processes the session started, never the user's pre-existing ones.

## Git and releases

- Follow the recorded branch, commit, push, and version policies; leave unrelated changes untouched.
- Use English Conventional Commits, one per concern: `feat: add the export button (#54)`.
- Before a commit, push, published text or release upload, apply `skd-github-publishing-conventions` section 2.
- If commit or push fails, report the exact failure.
- Close a `completed` issue with the closing comment `skd-github-publishing-conventions` defines.
- Release or change a version only when the task and recorded policy authorize it, through `project-release`.

## Completion report

Lead with the outcome, in the output shape, and include:

- what changed and why, and the files touched;
- validation commands and results, with warnings, skips, and remaining risks;
- what running the application verified, and what remains unverified;
- each issue closed, with the resolving commit its closing comment names;
- each issue opened in the run;
- temporary artifacts kept or removed, commit, branch, push, and worktree status.
