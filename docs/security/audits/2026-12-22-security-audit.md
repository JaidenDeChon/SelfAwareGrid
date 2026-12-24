# Security audit: self-aware-grid, 2026-12-22

Scope: the package source (`src/`), the committed build (`dist/`), the published npm tarballs (1.0.8 and
1.0.9-rc.0), `package.json` and lockfile, repository configuration and the GitHub repository settings readable
through the API. Judged against [the security standard](../security-standard.md). The demo site was audited in its
own repository.

## Verdict

The library code has no exploitable surface: it takes an `Element` and two primitives, uses them only in arithmetic,
and touches nothing but `classList`. Every finding is about the supply chain around it: what gets published, from
where, and how it is checked. Fixes for the in-repo findings are in this PR; the rest are account and settings
steps for the owner.

| # | Level | Finding | Status |
|---|---|---|---|
| F1 | Should fix | No `files` allow-list: the tarball ships tests and configs, and a local `.env` would be published (`.gitignore` didn't cover it) | Fixed in this PR |
| F2 | Should fix | No CI: tests never run on PRs and nothing checks `dist/` is the build of `src/` | Fixed in this PR (`ci.yml`) |
| F3 | Should fix | npm `latest` points at the pre-release `1.0.9-rc.0`, published from commit `3b2b694`, which is not on GitHub | Owner (npm) |
| F4 | Should fix | No provenance: releases are published by hand, so consumers can't tie a tarball to a commit | Owner (npm trusted publishing) |
| F5 | Should fix | 40 advisories in dev dependencies (jest 27, jsdom 17, Babel 7.15 trees; 4 critical, 19 high). None ship to consumers | Fixed in this PR: in-range upgrades, then Jest 30 and jsdom 31 (owner's yes, Dec 22) with `overrides` for glob, minimatch and parse5 advisories in Jest 30's own tree. `npm audit`: 0 |
| F6 | Should fix | `main` has no ruleset; private vulnerability reporting is off | Owner (GitHub settings) |
| F7 | Consider | No `SECURITY.md`, no Dependabot config | Fixed in this PR |
| F8 | Consider | `package.json` has no `repository` field (npm provenance requires it to match the repo) | Fixed in this PR |

## What was tried

**Code (attack surface review and tests).**
- Searched `src/` for HTML and code-evaluation sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`,
  `document.write`, `eval`, `new Function`, `javascript:`): none. Added `tests/security.spec.ts`, which fails the
  build if one appears.
- Classname injection: names are built from constants and the child's integer index only. Test: children holding
  hostile markup keep their markup and attributes byte-for-byte, and only `self-aware-grid__child*` classes are
  added.
- Prototype pollution and ReDoS: there is no option object and no regular expression in `src/`.
- Denial of service: a `MutationObserver` + `ResizeObserver` pair could loop or leak. 1.0.8 on `main` already
  disconnects both in `destroy()` and refuses a second `ResizeObserver`. Tests now prove both; the destroy test was
  checked by removing the `disconnect()` call, which makes it fail.
- Numeric edge cases (`minChildWidth` of 0, negative, `NaN`) give odd counts (for example `Infinity` columns) but
  allocate nothing and run no loop over the count, so they are a correctness issue, not a security one.

**Supply chain.**
- Downloaded the 1.0.8 and 1.0.9-rc.0 tarballs from the registry and diffed them against `main`: neither contains
  code that is not in the repository's history. 1.0.9-rc.0 equals `main` before the observer fixes; only line
  endings differ.
- Rebuilt `dist/` from `src/` with the pinned TypeScript: identical to the committed `dist/` apart from line endings.
- No install scripts in `package.json`, no runtime dependencies.
- `npm audit` on the lockfile: 40 advisories, all in dev tooling; about half clear within the current ranges and
  the rest need jest 30 / jsdom 26+ / Babel 8.

**Repository settings** (read through the GitHub API): no rulesets on `main`; private vulnerability reporting
disabled; secret scanning and Dependabot status not readable with this token; no Actions workflows before this PR.

## Owner steps

1. **npm dist-tags (F3):** `npm dist-tag add self-aware-grid@1.0.8 latest`, and from now on publish pre-releases with
   `--tag next`. Before the next release, push the commit it is built from and tag it.
2. **Trusted publishing (F4):** on npmjs.com, add this repository as a trusted publisher for `self-aware-grid`, then
   publish from a release workflow with provenance. I can add that workflow once the publisher is set up.
3. **npm account:** confirm two-factor authentication is on and required for publishing.
4. **GitHub settings (F6):** ruleset on `main` (require a pull request and the `test` check from the CI workflow, block
   force-pushes and deletion); secret scanning with push protection; Dependabot alerts and security updates;
   private vulnerability reporting.
