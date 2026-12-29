# Releasing

Publishing a GitHub release publishes the package to npm and to GitHub Packages. Merging to `main` never does.

1. In a pull request, set the new version: `npm version 1.0.9 --no-git-tag-version`. A pre-release has a suffix,
   like `1.0.10-rc.0`. Merge it.
2. On GitHub, draft a new release on `main` with a new tag that is `v` plus that version, like `v1.0.9`.
3. Publish the release. The **Publish** workflow checks the tag, runs the CI checks and publishes.

Stable versions go out as `latest` and pre-releases as `next`, picked from the version number.

If a run fails because of a setting on npm or GitHub, or only GitHub Packages failed, fix that and use **Re-run failed
jobs** on the workflow run. If the code or the version is wrong and nothing was published, delete the release and its
tag, fix it on `main` and start again. A version that reached npm can't be reused, so fix it in a new one.

On GitHub Packages the package is `@jaidendechon/self-aware-grid`, because names there must carry the owner's scope.
