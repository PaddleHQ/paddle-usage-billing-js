# @paddle/usage-billing-js

Framework-free browser SDK for Paddle usage-based billing. It has no React dependency, and nothing in it touches `window` until you call it, so it's safe to import from server code for the helpers.

| Export | What it does |
| --- | --- |
| `mountEmbed(container, options)` | Creates the embed iframe in `container`, keeps its height in sync with the embed, and routes its messages: `onReady`, `onClose`, `onUpdated`, `onResize`, `onError`, and `onMessage` for all of them. The iframe is sandboxed like `@paddle/retain-widgets` (scripts, same-origin, forms and popups that escape the sandbox) with `referrerPolicy="strict-origin"`. Only valid `paddle:` messages on protocol version `1.0`, from that iframe on the embed's origin, are handled, and resize heights are capped at 10,000px. Returns `{ iframe, send, destroy }`. |
| `openEmbedDialog(options)` | Opens an embed page in a native modal `<dialog>`, which keeps focus inside it, makes the page behind it inert, stops it scrolling and returns focus when it closes. It sits in a shadow root, so there's no stylesheet to import and your page's CSS can't affect it. It stays hidden until the embed posts `paddle:ready`, so the customer never sees a loading state or a size jump; show your own until `onReady`. Closes on Escape, a backdrop click or the embed's close message, then calls `onClose`. Returns `{ send, destroy }`; `destroy` tears down without calling `onClose`. |
| `MessageType`, `PROTOCOL_VERSION`, `isPaddleMessage`, … | The postMessage protocol, shared with Paddle's other embeds such as `@paddle/retain-widgets`. |
| `encodePayload`, `decodePayload`, `buildEmbedUrl`, `resolveBaseUrl` | The embed URL: its host, and the payload in its hash. The host encodes the payload, and the embed decodes it. |
| `createPaddleUBBClient` | `getWallet()` reads balances from [your own wallet route](#your-wallet-route). Never calls Paddle directly. |
| `summarizeBalance`, `getUsageNotification`, `formatUsageCount`, types | Usage helpers shared with the React package and the server. |

```ts
import { mountEmbed, openEmbedDialog } from "@paddle/usage-billing-js"

// Fetch a fresh token from your own backend when the customer opens billing, not on page load.
const customerAuthToken = await getCustomerAuthTokenFromYourBackend()

const invoices = mountEmbed(document.querySelector("#invoices")!, { environment: "sandbox", page: "invoices", customerAuthToken })
const dialog = openEmbedDialog({
  environment: "sandbox",
  view: "top-up",
  customerAuthToken,
  theme: { mode: "dark" },
  onUpdated: refreshBalances,
  onError: ({ code, message }) => console.error(code, message),
})
```

## Embeds

**Options shared with `@paddle/retain-widgets`:**

| Option | Description |
| --- | --- |
| `environment` | `production` (default), `sandbox`, `staging` or `development`. Picks the embed's host. |
| `_baseUrl` | Overrides the host, such as `/` when your app serves the embed. For local development. |
| `theme` | `{ mode: "light" \| "dark" }`, sent to the embed once it's ready. |
| `readyTimeoutMs` | How long to wait for `paddle:ready` before `onError` gets `ready_timeout`. Defaults to `10000`; `0` waits forever. A dialog that times out is removed. |
| `hideUntilReady` | Inline only. Keeps the iframe invisible, holding its space, until `paddle:ready`, so its loading state never shows; show your own placeholder until `onReady`. Defaults to `true`. |
| `maxWidth`, `closeOnEsc`, `closeOnClickOutside`, `showCloseButton` | Dialog only. Default to `460px`, `true`, `true` and `false`; the billing embed has its own close button. |

To theme the dialog, set `--pubb-backdrop`, `--pubb-surface` and `--pubb-shadow` on your page; they reach into its shadow root.

**Embed URL:** `/embed/billing#<payload>`, with no query string, as in `@paddle/retain-widgets`. The payload is base64 JSON with `customerAuthToken`, `view`, `mode` and `referrer`, the host page's origin. `referrer` is left out when the host page's origin is opaque (a sandboxed or `file:` page), so the embed falls back to `document.referrer`. Browsers never send the hash to the server, so the token stays out of the embed's request logs. Base64 packs the data; it doesn't hide it. The embed reads it with `decodePayload(location.hash)`, then:
- sends the token to the gateway as `Authorization: Bearer …`
- posts its messages only to `referrer`

**Messages:** each is `{ type, version: "1.0", payload }`.

| Type | Direction | Payload |
| --- | --- | --- |
| `paddle:ready` | embed → host | none. Content has loaded. |
| `paddle:resize` | embed → host | `{ height }` |
| `paddle:updated` | embed → host | `{ reason? }`. Billing changed, so refetch balances. Usage billing only. |
| `paddle:close` | embed → host | none |
| `paddle:error` | embed → host | `{ code, message }` |
| `paddle:theme` | host → embed | `{ mode }` |

## Your wallet route

`createPaddleUBBClient({ walletEndpoint })`, by default `/api/paddle-ubb/wallet`, must answer a GET, sent with the page's cookies, with:
- `{ data: Wallet }` for the signed-in customer, where `Wallet` is exported from this package
- or an error status with `{ error: { code, detail } }`, which `getWallet()` throws as a `PaddleUBBError`

Take the customer from your session, never from the request, or anyone can read any customer's balances. Read them with your Paddle API key through `@paddle/paddle-node-sdk`: `paddle.usageBalances.list(customerId)` for the balances, then `paddle.usageBalanceUnits.list({ id, status: ["active", "archived"] })` for their units, joined onto each balance as `unit`.

## Development

```sh
pnpm install
pnpm build       # or pnpm watch
pnpm test        # Vitest with jsdom; pnpm test:watch while developing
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
