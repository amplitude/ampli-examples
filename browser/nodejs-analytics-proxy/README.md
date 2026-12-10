# Amplitude event collection proxy

This example serves a browser demo and streams its analytics uploads through a fixed Node.js collection route. It preserves gzip request bytes and upstream error responses. It does not proxy replay, flags or engagement endpoints.

## Run

Use Node.js 22.12+ and the pnpm version pinned in package.json.

1. Run `pnpm install --frozen-lockfile`.
2. Copy `.env.example` to `.env` and add your test project's public ingestion API key. Select its US or EU region.
3. Run `pnpm test`, `pnpm build`, then `pnpm start`.
4. Open `http://localhost:3000`. Enable demo tracking and click Complete demo.
5. Check the upload result, then find `Proxy Demo Completed` in your Amplitude project's processed user activity using the displayed device and run IDs.

The 3,000-character synthetic property exercises gzip in supporting browsers. Remove it from real instrumentation.

## Hosting

Build with `pnpm install --frozen-lockfile` and `pnpm build`. Start with `node server.mjs`; the host supplies `AMPLITUDE_API_KEY`, `AMPLITUDE_REGION`, the exact HTTPS `PUBLIC_ORIGIN` (without a trailing slash), and `PORT`. Keep raw request bytes, disable caching and automatic ingress POST retries, and apply platform rate/size controls.

The app does not forward visitor IPs, browser cookies or authorization headers. Origin checks are browser controls, not authentication. Preserve existing consent and identity behavior when merging the route and SDK serverUrl into an existing app. Do not add a second initializer or turn off existing products by copying the demo configuration.

## Validation scope

The contract suite uses local fake upstreams for US/EU routing, gzip, status/body preservation, rejected routes, origins, headers and timeout behavior. Fake upstream success does not establish live ingestion. Hosted HTTPS deployment and your application's integration need their own verification.
