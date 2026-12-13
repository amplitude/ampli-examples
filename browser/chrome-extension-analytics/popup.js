const $ = id => document.getElementById(id);
const buttons = [...document.querySelectorAll("button")];

function render(state) {
  $("api-key").value = state.apiKey;
  $("zone").value = state.zone;
  $("enabled").checked = state.enabled;
  $("completed").textContent = state.completed;
  $("pending").textContent = state.pending.length;
  $("device").textContent = state.deviceId;
  $("status").textContent = state.status;
}

async function send(message) {
  buttons.forEach(button => button.disabled = true);
  try {
    const response = await chrome.runtime.sendMessage(message);
    if (!response?.ok) throw new Error(response?.error || "No worker response. Reopen the popup.");
    render(response.state);
  } catch (error) {
    $("status").textContent = error.message;
  } finally {
    buttons.forEach(button => button.disabled = false);
  }
}

$("settings").addEventListener("submit", event => {
  event.preventDefault();
  send({type: "SAVE_CONFIG", apiKey: $("api-key").value,
    zone: $("zone").value, enabled: $("enabled").checked});
});
$("complete").addEventListener("click", () => send({type: "COMPLETE_TASK"}));
$("retry").addEventListener("click", () => send({type: "RETRY_PENDING"}));
send({type: "GET_STATE"});
