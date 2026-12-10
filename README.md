# @paddle/usage-billing-js

Framework-free browser SDK for Paddle usage-based billing. It has no React dependency, and nothing in it touches `window` until you call it, so it's safe to import from server code for the helpers.

| Export | What it does |
| --- | --- |
| `createPaddleUBBClient` | `getWallet()` reads balances from [your own wallet route](#your-wallet-route). Never calls Paddle directly. |
| `summarizeBalance`, `getUsageNotification`, `formatUsageCount`, types | Usage helpers shared with the React package and the server. |

## Your wallet route

`createPaddleUBBClient({ walletEndpoint })`, by default `/api/paddle-ubb/wallet`, must answer a GET, sent with the page's cookies, with:
- `{ data: Wallet }` for the signed-in customer, where `Wallet` is exported from this package
- or an error status with `{ error: { code, detail } }`, which `getWallet()` throws as a `PaddleUBBError`

Take the customer from your session, never from the request, or anyone can read any customer's balances. Read them with your Paddle API key through `@paddle/paddle-node-sdk`: `paddle.usageBalances.list(customerId)` for the balances, then `paddle.usageBalanceUnits.list({ id, status: ["active", "archived"] })` for their units, joined onto each balance as `unit`.

## Development

```sh
pnpm install
pnpm build       # or pnpm watch
pnpm test        # Vitest; pnpm test:watch while developing
pnpm lint
pnpm typecheck
```

Tests sit next to the code as `src/*.test.ts` and are left out of `dist`.

## CI and releases

| Workflow | Runs on | What it does |
| --- | --- | --- |
| Lint | Pull requests and pushes to `main` | Lint, typecheck and build. On pull requests, also checks the title is a [conventional commit](https://www.conventionalcommits.org/), since squash merges use it as the commit message. |
| Test | Pull requests and pushes to `main` | `pnpm test` |
| Publish | Pushes to `main` | [release-please](https://github.com/googleapis/release-please) keeps a release PR open with the next version and changelog. Merging it tags the release, then the package is linted, tested, built and published to npm with trusted publishing. |

`feat:` bumps the minor version, `fix:` the patch, and `feat!:` or a `BREAKING CHANGE` footer the major (the minor while the version is `0.x`).

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a vulnerability, follow [SECURITY.md](SECURITY.md) rather than opening an issue.

## License

[Apache-2.0](LICENSE)
