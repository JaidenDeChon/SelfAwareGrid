# Security standard: self-aware-grid

This is the standard the package is held to, and the one the PR security audit (`/pr-audits:security-audit`) reads
first. It records what the code already does well and the practices around it that keep it that way. The demo site
lives in [SelfAwareGrid-Demo](https://github.com/JaidenDeChon/SelfAwareGrid-Demo) and has its own standard.

## 1. What this package is, and what it trusts

`self-aware-grid` is a dependency-free browser library. It is handed one `Element` (the grid container) and two
optional primitives (`minChildWidth`, `allowZeroColumns`), measures the container with `getComputedStyle`, and adds
classnames of its own to the container's children. It makes no network requests, stores nothing, reads no URL,
cookie or storage, and has no server side.

| Input | Trust | Rule |
|---|---|---|
| `rootGridElement` | The calling app's own DOM | Read-only use: measure it, observe it, add classnames. Never read or write its markup. |
| `minChildWidth`, `allowZeroColumns`, method indexes | The calling app | Used only in arithmetic. Never turned into markup, selectors, property names or regular expressions. |
| The grid's children | The calling app's DOM, which may hold user content | Only `classList` is touched. Never read `innerHTML`/`textContent`, never copy attributes. |

## 2. Code rules

1. **No HTML sinks.** No `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`,
   string `setTimeout`/`setInterval`, or `javascript:` URLs anywhere in `src/`. Build DOM changes with `classList`,
   `setAttribute` on fixed attribute names, or `createElement` + `textContent`.
2. **Classnames are built from constants and integers only.** Every name the library adds starts with
   `self-aware-grid`; the only variable part is a child's numeric index. A future option that lets callers choose a
   prefix must be validated against `^[A-Za-z_-][A-Za-z0-9_-]*$` before use.
3. **No option merging into objects.** If options ever become an object, copy known keys explicitly; never deep-merge
   caller objects (prototype pollution) or use caller strings as property keys.
4. **No regular expressions over caller or DOM text.** If one is ever needed, it must be linear-time (no nested
   quantifiers) and run on bounded input.
5. **Observers are always released.** Every `ResizeObserver`, `MutationObserver` and timer created by an instance is
   stopped by `destroy()`, and setup code must not re-enter itself (a feedback loop between observers and class
   changes is a denial of service for the host page). Tests cover `destroy()`.
6. **No globals.** The library does not patch prototypes, define globals or listen on `window`/`document`.

## 3. Package and release rules (supply chain)

1. **Zero runtime dependencies.** `dependencies` stays empty. Adding one needs a reason in the PR and goes through
   the dependency checks in section 5.
2. **Publish an allow-list.** `package.json` `files` lists exactly what ships: `dist`, `src` (for the source maps)
   and `README.md`. Tests, configs, lockfiles, `.env*` files and anything else stay out of the tarball. Check with
   `npm pack --dry-run` before publishing.
3. **`dist/` is the build of `src/`.** The committed `dist/` must equal `npm run build` output; CI fails when it
   doesn't. Never hand-edit `dist/`.
4. **No install-time code.** No `preinstall`, `install`, `postinstall` or `prepare` script in `package.json`, since
   those run on every consumer's machine.
5. **Release from a commit that is on GitHub.** Releases are published by `.github/workflows/publish.yml`, which runs
   when a GitHub release is published, never on a merge. It refuses a tag that isn't `v` plus the version in
   `package.json`, or a commit that isn't on `main`, and it uses npm trusted publishing, which adds a provenance
   attestation. Don't run `npm publish` by hand. The steps are in [Releasing](../releasing.md).
6. **Dist-tags.** `latest` points at the newest stable release. Pre-releases go out as `next`, never as `latest`;
   `publish.yml` picks the tag from the version number.
7. **npm account.** Two-factor authentication is on for the account and required for publishing; no long-lived npm
   automation tokens are stored in GitHub secrets once trusted publishing is in place.

## 4. Repository and CI rules

1. **CI on every PR and push to `main`:** install with `npm ci --ignore-scripts`, run the tests, build, and check
   `dist/` is unchanged (`.github/workflows/ci.yml`). This check is the required status check on `main`.
2. **Workflow permissions:** every workflow declares `permissions:` at the top level and grants the least it needs
   (`contents: read` for CI). `actions/checkout` runs with `persist-credentials: false` unless a later step must
   push.
3. **Untrusted event data** (`github.event.*.title`, `body`, `head_ref`, comment text) is never interpolated into
   `run:`; pass it through `env:`. `pull_request_target` and `workflow_run` are not used.
4. **Actions:** first-party `actions/*` may use a major tag; third-party actions are pinned to a full commit SHA with
   the version in a comment. Dependabot keeps both current (`.github/dependabot.yml`).
5. **Secrets:** none are needed today. Nothing secret is committed; `.env*` is ignored.
6. **GitHub settings (owner turns these on):** a ruleset on `main` requiring a pull request and the CI check,
   blocking force-pushes and deletion; secret scanning with push protection; Dependabot alerts and security updates;
   private vulnerability reporting (see `SECURITY.md`).

## 5. Dependencies

- Dev dependencies run only on maintainers' machines and in CI, never in consumers' apps, so advisories in them are
  triaged as **Should fix** (not Blocker) unless they reach CI secrets or the published tarball.
- New packages: check the name for typos of popular packages, maintenance and adoption, and whether it adds an
  install script. Ranges are not loosened on security-relevant tooling; no git-URL or tarball dependencies.
- The lockfile is committed and CI installs from it with `npm ci`.
- `overrides` in `package.json` force patched versions of glob, minimatch and parse5 inside Jest's tree. Drop each
  one once Jest's own ranges include a fixed release; check with `npm ls <name>` and `npm audit`.
- In-range (non-major) upgrades are applied without asking; major upgrades are proposed first.

## 6. Reporting

Vulnerabilities are reported privately through GitHub's "Report a vulnerability" button (see `SECURITY.md`), not in
public issues.

## Severity mapping for audits

- **Blocker:** an HTML/script sink fed from the DOM or caller input; an install script; a committed secret; a CI
  change that lets PR code reach a write token or secret; a published tarball that differs from `src`.
- **Should fix:** a missing `files` entry or allow-list drift; an unpinned third-party action; a workflow without
  `permissions:`; dev-dependency advisories; observers not released by `destroy()`.
- **Consider:** hardening with no current path to harm.
