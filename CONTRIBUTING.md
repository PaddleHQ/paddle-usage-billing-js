# Contributing

If you've spotted a problem with this package or have a feature request, please open an issue.

For help with the Paddle API or building your integration, contact our support team at [sellers@paddle.com](mailto:sellers@paddle.com).

To report a security vulnerability, follow [SECURITY.md](SECURITY.md) rather than opening an issue.

## Development

```sh
pnpm install
pnpm build       # or pnpm watch
pnpm test        # Vitest; pnpm test:watch while developing
pnpm lint
pnpm typecheck
```

Tests sit next to the code as `src/*.test.ts`. They are left out of `dist` and out of the published `src`.

## Pull requests and releases

Every pull request needs exactly one label that says how it affects the version: `norelease`, `release:patch`, `release:minor` or `release:major`. The Label Checker workflow fails until it has one. Dependabot pull requests are labelled `norelease` automatically.

To release, in the same pull request:

1. Bump `version` in `package.json` to match the label. Release on Push tags the latest release plus the label's bump, while publishing uses `package.json`, so the Label Checker fails if they disagree. A `norelease` pull request must leave the version alone, except to move to a release candidate.
2. Move the entries under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) into a new section for that version and date.

Once merged, Release on Push tags the commit and creates a GitHub release, and Publish to latest Tag publishes the version to npm if it isn't there yet. A version containing `rc` is published under the `rc` tag rather than `latest`. Run `pnpm release:rc` to bump to the next release candidate.

## CI

| Workflow | Runs on | What it does |
| --- | --- | --- |
| Lint | Pull requests and pushes to `main` | Lint, typecheck and build. |
| Test | Pull requests and pushes to `main` | `pnpm test` |
| Label Checker | Pull requests, including label changes | Checks the pull request has exactly one release label, and that `package.json`'s version matches it. |
| Release on Push | Manual runs for now; pushes to `main` once publishing is switched on | Tags and creates a GitHub release from the pull request's `release:*` label. |
| Publish to latest Tag | Manual runs for now; pushes to `main` once publishing is switched on | Lints, typechecks, tests and builds, then publishes to npm with trusted publishing if the version in `package.json` isn't published yet. |
