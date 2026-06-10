let isRecording = false;
let activeListeners = [];
let pageInjected = false;

// Restore recording state on page load (e.g. after navigation)
chrome.runtime.sendMessage({ type: 'GET_SESSION_STATE' }, (response) => {
  if (response?.session?.status === 'recording') {
    startRecording();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'START_RECORDING') {
    startRecording();
    sendResponse({ success: true });
  } else if (message.type === 'STOP_RECORDING') {
    stopRecording();
    sendResponse({ success: true });
  } else if (message.type === 'IS_RECORDING') {
    sendResponse({ isRecording });
  }
});

function startRecording() {
  if (isRecording) return;
  isRecording = true;

  injectPageScript();
  attachListeners();

  sendEvent({ type: 'navigation', url: window.location.href, title: document.title });
  scheduleDomSnapshot();
}

function stopRecording() {
  if (!isRecording) return;
  isRecording = false;
  detachListeners();
}

function attachListeners() {
  const onClick = (e) => handleClick(e);
  const onInput = (e) => handleInput(e);
  const onChange = (e) => handleChange(e);
  const onPageMsg = (e) => handlePageMessage(e);

  document.addEventListener('click', onClick, true);
  document.addEventListener('input', onInput, true);
  document.addEventListener('change', onChange, true);
  window.addEventListener('message', onPageMsg);

  activeListeners = [
    { el: document, type: 'click', fn: onClick, capture: true },
    { el: document, type: 'input', fn: onInput, capture: true },
    { el: document, type: 'change', fn: onChange, capture: true },
    { el: window, type: 'message', fn: onPageMsg, capture: false },
  ];
}

function detachListeners() {
  activeListeners.forEach(({ el, type, fn, capture }) => {
    el.removeEventListener(type, fn, capture);
  });
  activeListeners = [];
}

function handleClick(e) {
  if (!isRecording) return;
  const el = e.target;
  sendEvent({
    type: 'click',
    element: extractElement(el),
    coordinates: { x: Math.round(e.clientX), y: Math.round(e.clientY) },
  });
  setTimeout(() => isRecording && scheduleDomSnapshot(), 300);
}

function handleInput(e) {
  if (!isRecording) return;
  const el = e.target;
  if (!['INPUT', 'TEXTAREA'].includes(el.tagName)) return;

  clearTimeout(el._qaPilotDebounce);
  el._qaPilotDebounce = setTimeout(() => {
    if (!isRecording) return;
    sendEvent({
      type: 'input',
      element: extractElement(el),
      value: el.type === 'password' ? '[REDACTED]' : el.value,
    });
  }, 600);
}

function handleChange(e) {
  if (!isRecording) return;
  const el = e.target;
  if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio') {
    sendEvent({
      type: 'input',
      element: extractElement(el),
      value: el.type === 'checkbox' ? el.checked : el.value,
    });
  }
}

function handlePageMessage(e) {
  if (!isRecording) return;
  if (e.source !== window) return;
  if (!e.data?.__qaPilot) return;

  const { __qaPilot, ...payload } = e.data;

  if (payload.type === 'network') {
    sendEvent(payload);
  } else if (payload.type === 'console_error') {
    sendEvent(payload);
    scheduleDomSnapshot();
  }
}

function extractElement(el) {
  return {
    tag: el.tagName?.toLowerCase() ?? null,
    id: el.id || null,
    className: el.className || null,
    text: (el.innerText || el.textContent || '').slice(0, 120).trim(),
    placeholder: el.placeholder || null,
    ariaLabel: el.getAttribute?.('aria-label') || null,
    type: el.type || null,
    name: el.name || null,
    selector: buildSelector(el),
  };
}

function buildSelector(el) {
  if (el.id) return `#${el.id}`;
  const parts = [];
  let cur = el;
  while (cur && cur !== document.body && parts.length < 4) {
    let s = cur.tagName.toLowerCase();
    if (cur.className) {
      const cls = cur.className.trim().split(/\s+/).slice(0, 2).join('.');
      if (cls) s += `.${cls}`;
    }
    parts.unshift(s);
    cur = cur.parentElement;
  }
  return parts.join(' > ');
}

function scheduleDomSnapshot() {
  if (!isRecording) return;
  const snapshot = {
    url: window.location.href,
    title: document.title,
    interactive: Array.from(
      document.querySelectorAll('button, input, select, textarea, a[href], [role="button"]')
    )
      .slice(0, 80)
      .map(el => extractElement(el)),
  };
  sendEvent({ type: 'dom_snapshot', snapshot });
}

function sendEvent(eventData) {
  if (!isRecording) return;
  chrome.runtime.sendMessage({
    type: 'ADD_EVENT',
    event: { ...eventData, timestamp: new Date().toISOString(), url: window.location.href },
  });
}

function injectPageScript() {
  if (pageInjected) return;
  pageInjected = true;
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('content/page-injected.js');
  (document.head || document.documentElement).appendChild(script);
  script.remove();
}
