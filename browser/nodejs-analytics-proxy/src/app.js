import * as amplitude from '@amplitude/analytics-browser';

const enable = document.querySelector('#enable');
const send = document.querySelector('#send');
const status = document.querySelector('#status');
const runId = crypto.randomUUID();
enable.addEventListener('click', async () => {
  enable.disabled = true;
  try {
    const response = await fetch('/config.json');
    if (!response.ok) throw new Error('Could not load demo configuration');
    const { apiKey, region } = await response.json();
    if (!apiKey.trim()) throw new Error('Set AMPLITUDE_API_KEY in .env and restart the server');
    await amplitude.init(apiKey, {
      serverZone: region,
      serverUrl: new URL('/collect', location.origin).href,
      enableRequestBodyCompression: true,
      remoteConfig: { fetchRemoteConfig: false },
      enableDiagnostics: false,
      autocapture: false,
    }).promise;
    send.disabled = false;
    status.textContent = 'Ready. Device: ' + amplitude.getDeviceId() + '\nRun: ' + runId;
  } catch (error) {
    status.textContent = error.message;
    enable.disabled = false;
  }
});
send.addEventListener('click', async () => {
  send.disabled = true;
  status.textContent = 'Waiting for upload result...';
  try {
    const result = await amplitude.track('Proxy Demo Completed', {
      test_run: runId,
      synthetic: true,
      compression_probe: 'x'.repeat(3000),
    }).promise;
    status.textContent = 'Upload: ' + result.code + '\n' + result.message + '\nDevice: ' + amplitude.getDeviceId() + '\nRun: ' + runId;
  } catch (error) { status.textContent = error.message; }
  finally { send.disabled = false; }
});
