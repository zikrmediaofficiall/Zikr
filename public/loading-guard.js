/*
 * Route fallback guard.
 *
 * A server-rendered route fallback ("جاري التحميل") that never resolves leaves the page
 * looking permanently broken, and it survives exactly the cases React cannot fix: a
 * cached document, a chunk the browser refuses to run, a stalled stream, or a hydration
 * that never completes. This runs as a plain same-origin script, so it works even when
 * hydration does not.
 *
 * If the fallback is still on screen after a full document load, reload once (which
 * clears the stale state); if it is still there after that reload, replace the spinner
 * with a real retry instead of spinning forever.
 */
(function () {
  var STAMP = 'zikr:route-fallback-reload-at';
  var RELOAD_GUARD_MS = 120000;
  var FIRST_CHECK_MS = 12000;
  var RECHECK_MS = 4000;
  var MAX_RECHECKS = 3;

  var LOADING_TEXT = /^(?:جاري التحميل(?:\.\.\.)?|loading(?:\.\.\.)?|جاري تحميل المحتوى القرآني)$/i;

  function fallback() {
    var marked = document.querySelector('[data-route-fallback]');
    if (marked) return marked;
    // Older fallbacks carry no marker: recognise them by the loading text inside <main>.
    var main = document.querySelector('main');
    if (main && LOADING_TEXT.test((main.textContent || '').trim())) return main;
    return null;
  }

  function lastReloadAt() {
    try {
      return Number(window.sessionStorage.getItem(STAMP)) || 0;
    } catch (_error) {
      return 0;
    }
  }

  function markReload() {
    try {
      window.sessionStorage.setItem(STAMP, String(Date.now()));
    } catch (_error) {
      /* storage unavailable: fall through to the retry state */
    }
  }

  function showRetry(node) {
    if (!node || node.getAttribute('data-route-fallback-state') === 'retry') return;
    node.setAttribute('data-route-fallback-state', 'retry');
    var isEnglish = (document.documentElement.lang || 'ar').toLowerCase().indexOf('en') === 0;
    var message = node.querySelector('[data-route-fallback-text]');
    if (message) {
      message.textContent = isEnglish
        ? 'The page did not finish loading.'
        : 'الصفحة لم تكتمل في التحميل.';
    }
    var spinner = node.querySelector('[data-route-fallback-spinner]');
    if (spinner) spinner.style.display = 'none';
    if (node.querySelector('[data-route-fallback-retry]')) return;
    var actions = document.createElement('div');
    actions.setAttribute('data-route-fallback-retry', '');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;margin-top:4px';
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = isEnglish ? 'Reload' : 'إعادة المحاولة';
    button.style.cssText = 'border:0;border-radius:12px;padding:10px 20px;font:inherit;font-weight:600;cursor:pointer;background:#d4af37;color:#061322';
    button.addEventListener('click', function () {
      try {
        window.sessionStorage.removeItem(STAMP);
      } catch (_error) {
        /* ignore */
      }
      window.location.reload();
    });
    var link = document.createElement('a');
    link.href = isEnglish ? '/en/sections' : '/sections';
    link.textContent = isEnglish ? 'All sections' : 'كل الأقسام';
    link.style.cssText = 'border:1px solid rgba(212,175,55,0.35);border-radius:12px;padding:10px 20px;font-weight:600;text-decoration:none;color:rgba(248,241,227,0.85)';
    actions.appendChild(button);
    actions.appendChild(link);
    node.appendChild(actions);
  }

  function check(attempt) {
    var node = fallback();
    if (!node) return;
    if (document.visibilityState === 'hidden') return;
    if (document.readyState !== 'complete' && attempt < MAX_RECHECKS) {
      window.setTimeout(function () {
        check(attempt + 1);
      }, RECHECK_MS);
      return;
    }
    if (navigator.onLine === false || Date.now() - lastReloadAt() < RELOAD_GUARD_MS) {
      showRetry(node);
      return;
    }
    markReload();
    window.location.reload();
  }

  function start() {
    if (!fallback()) return;
    window.setTimeout(function () {
      check(0);
    }, FIRST_CHECK_MS);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
