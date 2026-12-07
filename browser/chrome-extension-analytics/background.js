const ENDPOINTS = {
  US: "https://api2.amplitude.com/2/httpapi",
  EU: "https://api.eu.amplitude.com/2/httpapi"
};
const LIMIT = 10;

export function createController({storage, fetcher, uuid, now, version}) {
  let serial = Promise.resolve();

  async function read() {
    const {counterState} = await storage.get("counterState");
    if (counterState) return counterState;
    const state = {apiKey: "", zone: "US", enabled: false,
      deviceId: uuid(), completed: 0, pending: [], retryAt: 0, failures: 0, retryBlocked: false, status: "Analytics is off."};
    await write(state);
    return state;
  }

  async function write(state) {
    await storage.set({counterState: state});
  }

  async function flush(state) {
    if (!state.enabled || !state.apiKey || !state.pending.length) return;
    if (state.retryBlocked) return;
    if (now() < state.retryAt) {
      state.status = "Task saved locally. Analytics is waiting before another attempt; try again shortly.";
      await write(state);
      return;
    }
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 10000);
    try {
      const response = await fetcher(ENDPOINTS[state.zone], {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({api_key: state.apiKey, events: state.pending}),
        signal: abort.signal
      });
      if (response.status === 429) state.retryAt = now() + 60000;
      if (response.status === 400 || response.status === 403) state.retryBlocked = true;
      if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
      const body = await response.json();
      if (body.code !== 200 || body.events_ingested !== state.pending.length) {
        throw new Error("Ingestion was not confirmed");
      }
      state.pending = [];
      state.retryAt = 0;
      state.failures = 0;
      state.status = "Completion analytics accepted by Amplitude.";
    } catch (error) {
      state.failures += 1;
      if (!state.retryBlocked && now() >= state.retryAt) {
        const delay = Math.min(60000, 1000 * 2 ** Math.min(state.failures - 1, 6));
        state.retryAt = now() + Math.ceil(delay * (0.5 + Math.random() * 0.5));
      }
      state.status = `Task saved locally. Analytics pending (${error.name === "AbortError" ? "timeout" : error.message}).`;
      if (state.retryBlocked) state.status += " Sending paused. Fix the request or key, then disable analytics and save to clear the queue before re-enabling.";
    } finally {
      clearTimeout(timer);
      await write(state);
    }
  }

  async function handle(message) {
    const state = await read();
    if (message?.type === "GET_STATE") return state;
    if (message?.type === "SAVE_CONFIG") {
      const apiKey = String(message.apiKey || "").trim();
      if (!Object.hasOwn(ENDPOINTS, message.zone)) throw new Error("Choose US or EU.");
      if (message.enabled && !apiKey) throw new Error("Enter your project API key.");
      if (apiKey !== state.apiKey || message.zone !== state.zone) {
        state.pending = [];
        state.retryAt = 0;
        state.failures = 0;
        state.retryBlocked = false;
        state.deviceId = uuid();
      }
      state.apiKey = apiKey;
      state.zone = message.zone;
      state.enabled = message.enabled === true;
      if (!state.enabled) { state.pending = []; state.retryAt = 0; state.failures = 0; state.retryBlocked = false; }
      state.status = state.retryBlocked ? "Analytics paused. Fix the cause, then disable analytics and save to clear rejected events before re-enabling."
        : state.enabled ? "Analytics enabled for future completions." : "Analytics is off; pending events cleared.";
      await write(state);
      return state;
    }
    if (message?.type === "COMPLETE_TASK") {
      state.completed += 1;
      state.status = state.retryBlocked ? "Task saved locally. Analytics paused; fix the cause and clear rejected events before re-enabling." : "Task saved locally. Analytics is off.";
      let full = false;
      if (state.enabled && state.apiKey) {
        full = state.pending.length >= LIMIT;
        if (!full) state.pending.push({
          event_type: "Extension Task Completed",
          device_id: state.deviceId,
          insert_id: uuid(),
          time: now(),
          session_id: -1,
          event_properties: {surface: "popup", completion_number: state.completed,
            extension_version: version}
        });
      }
      // Persist the action and its original event before making a network request.
      await write(state);
      await flush(state);
      if (full) {
        state.status += " This completion exceeded the 10-event buffer and was not tracked.";
        await write(state);
      }
      return state;
    }
    if (message?.type === "RETRY_PENDING") {
      await flush(state);
      return state;
    }
    throw new Error("Unknown action.");
  }

  return message => {
    const result = serial.then(() => handle(message));
    serial = result.catch(() => {});
    return result;
  };
}

if (globalThis.chrome?.runtime?.onMessage) {
  const handle = createController({storage: chrome.storage.local,
    fetcher: (...args) => fetch(...args), uuid: () => crypto.randomUUID(),
    now: () => Date.now(), version: chrome.runtime.getManifest().version});
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL("popup.html")) return;
    handle(message).then(state => sendResponse({ok: true, state}),
      error => sendResponse({ok: false, error: error.message}));
    // Keep the response channel open for this bounded asynchronous operation.
    return true;
  });
}
