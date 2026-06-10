// Runs in PAGE context (not extension context).
// Patches fetch, XHR, and console to relay events to the content script via postMessage.
(function () {
  function relay(data) {
    window.postMessage({ __qaPilot: true, ...data }, '*');
  }

  // Console errors
  const _error = console.error.bind(console);
  console.error = function (...args) {
    relay({ type: 'console_error', level: 'error', message: args.map(String).join(' ') });
    return _error(...args);
  };

  // Fetch
  const _fetch = window.fetch;
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input?.url ?? String(input);
    const method = (init?.method || (input?.method) || 'GET').toUpperCase();
    let requestBody = null;
    try {
      if (init?.body) requestBody = typeof init.body === 'string' ? init.body.slice(0, 2000) : '[binary]';
    } catch (_) {}

    let response;
    try {
      response = await _fetch(input, init);
    } catch (err) {
      relay({ type: 'network', url, method, status: 0, requestBody, responseBody: null, error: err.message });
      throw err;
    }

    let responseBody = null;
    try {
      const ct = response.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        responseBody = JSON.stringify(await response.clone().json()).slice(0, 2000);
      } else if (ct.includes('text/')) {
        responseBody = (await response.clone().text()).slice(0, 2000);
      }
    } catch (_) {}

    relay({ type: 'network', url, method, status: response.status, requestBody, responseBody });
    return response;
  };

  // XMLHttpRequest
  const _XHR = window.XMLHttpRequest;
  function PatchedXHR() {
    const xhr = new _XHR();
    const meta = { method: 'GET', url: '' };

    const _open = xhr.open.bind(xhr);
    xhr.open = function (method, url, ...rest) {
      meta.method = method;
      meta.url = url;
      return _open(method, url, ...rest);
    };

    const _send = xhr.send.bind(xhr);
    xhr.send = function (body) {
      meta.requestBody = body ? String(body).slice(0, 2000) : null;
      xhr.addEventListener('loadend', () => {
        let responseBody = null;
        try {
          const ct = xhr.getResponseHeader('content-type') || '';
          if (ct.includes('json') || ct.includes('text')) {
            responseBody = xhr.responseText?.slice(0, 2000) ?? null;
          }
        } catch (_) {}
        relay({ type: 'network', url: meta.url, method: meta.method, status: xhr.status, requestBody: meta.requestBody, responseBody });
      });
      return _send(body);
    };

    return xhr;
  }
  PatchedXHR.prototype = _XHR.prototype;
  window.XMLHttpRequest = PatchedXHR;
})();
