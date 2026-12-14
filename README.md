# @paddle/usage-billing-js

Framework-free browser SDK for Paddle usage-based billing. It reads a customer's usage balances from your own backend and gives you helpers to summarize them, warn as the customer nears their allowance, and format the numbers.

It has no framework dependency, and nothing in it touches `window` until you call it, so the helpers are also safe to import from server code. It ships as an ES module only.

## Install

```sh
npm install @paddle/usage-billing-js
```

## Quick start

```ts
import {
  createPaddleUBBClient,
  getUsageNotification,
  summarizeBalance,
  formatUsageCount,
  PaddleUBBError,
} from "@paddle/usage-billing-js";

const client = createPaddleUBBClient();

try {
  const wallet = await client.getWallet();

  for (const balance of wallet.balances) {
    const { used, allowance, unitName } = summarizeBalance(balance);
    console.log(`${formatUsageCount(used)} of ${formatUsageCount(allowance)} ${unitName} used`);
  }

  const notification = getUsageNotification(wallet.balances);
  if (notification) {
    // notification.level is "warning" or "critical"; notification.id changes each time a new threshold is crossed.
  }
} catch (err) {
  if (err instanceof PaddleUBBError) {
    console.error(err.status, err.code, err.message);
  } else {
    throw err; // network error or aborted request
  }
}
```

## Your wallet route

The client never calls Paddle directly: your Paddle API key must stay on your server. Instead, `getWallet()` sends a GET to a route you host, by default `/api/paddle-ubb/wallet`. That route must answer with:

- `{ data: Wallet }` for the signed-in customer, where `Wallet` is a type exported from this package
- or an error status with `{ error: { code, detail } }`, which `getWallet()` throws as a `PaddleUBBError`

Take the customer from your session, never from the request, or anyone can read any customer's balances. Read their balances with `@paddle/paddle-node-sdk`: `paddle.usageBalances.list(customerId)` for the balances, then `paddle.usageBalanceUnits.list({ id, status: ["active", "archived"] })` for their units, joined onto each balance as `unit`.

## API

### `createPaddleUBBClient(options?)`

| Option | Default | |
| --- | --- | --- |
| `walletEndpoint` | `/api/paddle-ubb/wallet` | URL of [your wallet route](#your-wallet-route). |
| `headers` | none | Extra request headers. `Accept` defaults to `application/json`. |
| `credentials` | `same-origin` | Set to `include` if your wallet route is on another origin. |
| `fetch` | global `fetch` | A custom `fetch` implementation. |

`client.getWallet({ signal })` resolves to a `Wallet`. It throws a `PaddleUBBError` when the route answers with an error status or with a body that isn't `{ data: ... }`. The error has `status`, the HTTP status, and `code`, from your route's error body. Network errors and aborted requests are thrown as they are.

### Usage helpers

| Export | What it does |
| --- | --- |
| `summarizeBalance(balance)` | Turns a balance's string amounts into numbers: `used`, `remaining`, `overage`, `allowance` (`used + remaining`), `usedPercent` (capped at 100) and `unitName`. |
| `getUsageNotification(balances, thresholds?)` | The most-used balance that has crossed a threshold, or `null`. `level` is `critical` once the allowance is gone or overage is billed, otherwise `warning`. `id` combines the balance and the highest threshold crossed, so a dismissal you store against it lasts until the next threshold. |
| `DEFAULT_NOTIFICATION_THRESHOLDS` | `[80, 95, 100]`, as percentages used. |
| `usageTone(used, allowance, overage?)` | `default`, `warning` from 80% used, or `critical` once the allowance is gone or overage is billed. Useful for coloring a meter. |
| `formatUsageCount(n)` | Formats a whole number, such as `12,346`. |
| `formatUsageDate(iso)` | Formats an ISO date, such as `Nov 3, 2026`. Returns the input unchanged if it isn't a valid date. |

The formatters use a fixed `en-US` locale and UTC, so server-rendered and hydrated markup always match.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a vulnerability, follow [SECURITY.md](SECURITY.md) rather than opening an issue.

## License

[Apache-2.0](LICENSE)
