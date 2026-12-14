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

## Pull requests

Pull request titles must be [conventional commits](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`). Pull requests are squash-merged, so the title becomes the commit message, and release-please uses it to pick the next version and write the changelog.

`feat:` bumps the minor version, `fix:` the patch, and `feat!:` or a `BREAKING CHANGE` footer the major (the minor while the version is `0.x`).

## CI and releases

| Workflow | Runs on | What it does |
| --- | --- | --- |
| Lint | Pull requests and pushes to `main` | Lint, typecheck and build. |
| PR title | Pull requests, including title edits | Checks the title is a conventional commit. It is a separate workflow so that editing a title doesn't cancel the lint run. |
| Test | Pull requests and pushes to `main` | `pnpm test` |
| Publish | Manual runs for now; pushes to `main` once publishing is switched on | [release-please](https://github.com/googleapis/release-please) keeps a release PR open with the next version and changelog. Merging it tags the release, then the package is linted, typechecked, tested, built and published to npm with trusted publishing. |
