// Session state — lost on service worker restart, but persisted to storage
let currentSession = null;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'START_SESSION':
      handleStartSession(message.data, sendResponse);
      return true;

    case 'STOP_SESSION':
      handleStopSession(sendResponse);
      return true;

    case 'ADD_EVENT':
      handleAddEvent(message.event, sender.tab, sendResponse);
      return true;

    case 'GET_SESSION_STATE':
      // Restore from storage if sw was restarted
      if (currentSession) {
        sendResponse({ session: currentSession });
      } else {
        chrome.storage.local.get('currentSession', (items) => {
          currentSession = items.currentSession || null;
          sendResponse({ session: currentSession });
        });
        return true;
      }
      break;
  }
});

async function handleStartSession(data, sendResponse) {
  const sessionId = `session_${Date.now()}`;
  currentSession = {
    id: sessionId,
    taskDescription: data.taskDescription,
    figmaUrl: data.figmaUrl || null,
    stagingUrl: data.stagingUrl,
    project: data.project || null,
    startedAt: new Date().toISOString(),
    events: [],
    status: 'recording',
  };

  await chrome.storage.local.set({
    currentSession,
    [sessionId]: currentSession,
  });

  sendResponse({ success: true, sessionId });
}

async function handleStopSession(sendResponse) {
  if (!currentSession) {
    sendResponse({ success: false, error: 'No active session' });
    return;
  }

  currentSession.status = 'completed';
  currentSession.completedAt = new Date().toISOString();

  const completed = { ...currentSession };
  await chrome.storage.local.set({
    [completed.id]: completed,
    currentSession: null,
  });
  currentSession = null;

  sendResponse({ success: true, session: completed });
}

async function handleAddEvent(event, tab, sendResponse) {
  if (!currentSession) return;

  let screenshotData = null;
  if (['click', 'navigation', 'console_error'].includes(event.type) && tab?.id) {
    screenshotData = await captureScreenshot(tab.id).catch(() => null);
  }

  const enriched = {
    ...event,
    screenshotData,
    timestamp: event.timestamp || new Date().toISOString(),
  };

  currentSession.events.push(enriched);

  // Persist every 5 events to avoid excessive writes
  if (currentSession.events.length % 5 === 0) {
    await chrome.storage.local.set({
      currentSession,
      [currentSession.id]: currentSession,
    });
  }

  sendResponse?.({ success: true });
}

async function captureScreenshot(tabId) {
  const tab = await chrome.tabs.get(tabId);
  return chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 55 });
}
