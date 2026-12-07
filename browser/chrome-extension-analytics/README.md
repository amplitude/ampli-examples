# Chrome extension completion analytics

A complete Manifest V3 extension with a local task counter. **Mark task done** simulates a successful task; it does not complete work in another app. Optional completion analytics goes to Amplitude HTTP V2 from the extension service worker.

## Run

Use Chrome 120 or later. No dependencies or build step are needed.

1. Open `chrome://extensions`, enable Developer mode, and choose Load unpacked.
2. Select this folder, then open Task counter from the Extensions menu.
3. Enter your Amplitude project's public API key, select US or EU, enable Send completion analytics, and save.
4. Press Mark task done once. The count increases. A successful HTTP V2 ingestion response clears Pending events and shows an acceptance message.
5. Search the displayed anonymous device ID in Amplitude under Users > User Profiles. Open Extension Task Completed and Raw to verify its properties. Events generally appear in ten seconds to one minute.

Use a test project. Never enter a secret key or server credential. The public project API key is stored locally through the popup rather than committed. This extension requests only storage and the two ingestion host permissions; it has no content scripts and reads no page content or history. Direct requests also expose connection metadata to the receiving service.

## Behavior and limits

The worker stores one installation UUID, the local completion count, and at most ten pending events in `chrome.storage.local`. Messages are serialized. Each event keeps its original timestamp and insert ID on retry. Each request times out after ten seconds. HTTP 429 defers requests for one minute; the next completion or Retry pending analytics attempts delivery. Other transient failures defer the next attempt with exponential backoff and jitter capped at one minute. HTTP 400 or 403 pauses sending; fix the cause, disable analytics and save to clear the rejected queue, then re-enable. There is no scheduled background retry.

The counter still increases with analytics off, network errors, or a full buffer. New events are dropped when the ten-event buffer is full. Disabling analytics clears the queue; changing the API key or region clears it and replaces the device ID. No retention deadline is implemented for pending data. Set a suitable retention and retry policy before production use. Amplitude's duplicate protection uses the same device ID and insert ID within seven days. This example does not promise lossless or exactly-once delivery. Events use `session_id: -1`, with no browser SDK sessions or autocapture.

When merging into an existing extension, preserve its current manifest fields, permissions, listeners, and product behavior. Integrate the named messages into the existing service worker rather than replacing it.

## Checks

With Node 20 or later, run:

```sh
node --test test.mjs
```

The 16 local tests use mocked Chrome storage, messaging, and HTTP responses. They cover event shape, identity persistence across controller recreation, serialization, rejection and retry, rate limiting, queue overflow, opt-out, region changes, sender validation, and permissions. They do **not** prove real Chrome worker shutdown/restart behavior or processed Amplitude events.

Development verification on 2026-12-07: the actual controller sent one synthetic event to an Amplitude test project; HTTP 200, response code 200, and `events_ingested: 1` confirmed ingestion. That run used mocked Chrome storage, so it was not an installed-extension runtime check. Real unpacked-extension loading, popup messaging, inactive-worker revival, and processed user-profile confirmation remain to be verified before tutorial publication.

## References

- [HTTP V2 API](https://amplitude.com/docs/apis/analytics/http-v2)
- [Batching and retries](https://amplitude.com/docs/apis/analytics/http-api-batching-retries)
- [Chrome worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)
- [Chrome messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging)
- [Chrome host permissions](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests)
