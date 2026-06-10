let startTime = null;
let tickInterval = null;
let countInterval = null;

const views = {
  setup:     document.getElementById('view-setup'),
  recording: document.getElementById('view-recording'),
  done:      document.getElementById('view-done'),
};

function show(name) {
  Object.entries(views).forEach(([k, el]) => el.classList.toggle('hidden', k !== name));
}

function showError(msg) {
  const el = document.getElementById('setup-error');
  el.textContent = msg;
  el.classList.remove('hidden');
}

function clearError() {
  document.getElementById('setup-error').classList.add('hidden');
}

function startTick(fromMs = 0) {
  startTime = Date.now() - fromMs;
  tickInterval = setInterval(() => {
    const d = Date.now() - startTime;
    const m = String(Math.floor(d / 60000)).padStart(2, '0');
    const s = String(Math.floor((d % 60000) / 1000)).padStart(2, '0');
    document.getElementById('elapsed-time').textContent = `${m}:${s}`;
  }, 1000);
}

function stopTick() { clearInterval(tickInterval); tickInterval = null; }

function startCountPoll() {
  countInterval = setInterval(async () => {
    try {
      const res = await chrome.runtime.sendMessage({ type: 'GET_SESSION_STATE' });
      const n = res?.session?.events?.length ?? 0;
      const el = document.getElementById('event-count');
      if (el) el.textContent = `${n} event${n !== 1 ? 's' : ''}`;
    } catch (_) {}
  }, 2000);
}

function stopCountPoll() { clearInterval(countInterval); countInterval = null; }

async function init() {
  try {
    const res = await chrome.runtime.sendMessage({ type: 'GET_SESSION_STATE' });
    const session = res?.session;

    if (session?.status === 'recording') {
      document.getElementById('recording-task').textContent = session.taskDescription;
      const elapsed = session.startedAt ? Date.now() - new Date(session.startedAt).getTime() : 0;
      show('recording');
      startTick(elapsed);
      startCountPoll();
      return;
    }
  } catch (e) {
    // Service worker not ready — setup form is already visible, continue normally
    console.warn('QA Pilot: could not reach service worker on init:', e.message);
  }

  // Pre-fill URL from current tab
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.url && !tab.url.startsWith('chrome://') && !tab.url.startsWith('chrome-extension://')) {
      document.getElementById('staging-url').value = tab.url;
    }
  } catch (_) {}

  show('setup');
}

document.getElementById('btn-start').addEventListener('click', async () => {
  clearError();

  const taskDescription = document.getElementById('task-description').value.trim();
  const stagingUrl      = document.getElementById('staging-url').value.trim();
  const project         = document.getElementById('project').value.trim();
  const figmaUrl        = document.getElementById('figma-url').value.trim();

  if (!taskDescription) { showError('Task description is required.'); return; }
  if (!stagingUrl)       { showError('Staging URL is required.'); return; }

  let res;
  try {
    res = await chrome.runtime.sendMessage({
      type: 'START_SESSION',
      data: { taskDescription, stagingUrl, project, figmaUrl },
    });
  } catch (e) {
    showError(`Failed to start session: ${e.message}`);
    return;
  }

  if (!res?.success) {
    showError(res?.error || 'Failed to start session.');
    return;
  }

  // Tell the content script to start recording (might not be injected yet — that's OK)
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      chrome.tabs.sendMessage(tab.id, { type: 'START_RECORDING' }).catch(() => {});
      if (tab.url !== stagingUrl) {
        chrome.tabs.update(tab.id, { url: stagingUrl });
      }
    }
  } catch (_) {}

  document.getElementById('recording-task').textContent = taskDescription;
  show('recording');
  startTick();
  startCountPoll();
});

document.getElementById('btn-stop').addEventListener('click', async () => {
  stopTick();
  stopCountPoll();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) chrome.tabs.sendMessage(tab.id, { type: 'STOP_RECORDING' }).catch(() => {});
  } catch (_) {}

  let res;
  try {
    res = await chrome.runtime.sendMessage({ type: 'STOP_SESSION' });
  } catch (e) {
    console.error('QA Pilot: stop session failed', e);
    show('done'); // Still show done — session is saved locally
    return;
  }

  if (res?.success) {
    // Best-effort push to dashboard
    fetch('http://localhost:3000/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(res.session),
    }).catch(() => {});
  }

  show('done');
});

document.getElementById('btn-new').addEventListener('click', () => {
  document.getElementById('task-description').value = '';
  document.getElementById('project').value = '';
  document.getElementById('figma-url').value = '';
  clearError();
  show('setup');
});

init();
