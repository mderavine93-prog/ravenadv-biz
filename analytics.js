/* Raven Advance - GA4 conversion events (apply_click, phone_click, calculator_interact). Zero dependencies. */
(function () {
  'use strict';
  if (window.__ravenAnalytics) return;
  window.__ravenAnalytics = true;

  function track(name, params) {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name, params);
      else { window.dataLayer = window.dataLayer || []; window.dataLayer.push(Object.assign({ event: name }, params)); }
    } catch (e) { /* never break the page */ }
  }

  function linkText(a) {
    var t = (a.getAttribute('aria-label') || a.textContent || a.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
    if (!t) { var img = a.querySelector('img'); if (img) t = img.getAttribute('alt') || ''; }
    return t.slice(0, 100);
  }

  function isApply(a) {
    var href = a.getAttribute('href') || '';
    var abs = '';
    try { abs = a.href || ''; } catch (e) {}
    if (/app\.omniphone\.app\/funding/i.test(href) || /app\.omniphone\.app\/funding/i.test(abs)) return true;
    if (/^(?:https?:\/\/[^/]+)?\/apply(?:[\/?#]|$)/i.test(href)) return true;
    return false;
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var a = t.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/^tel:/i.test(href.trim())) {
      track('phone_click', {
        page_path: location.pathname,
        link_text: linkText(a),
        phone_number: href.trim().replace(/^tel:/i, '')
      });
      return;
    }
    if (isApply(a)) {
      track('apply_click', {
        page_path: location.pathname,
        link_text: linkText(a),
        link_url: a.href || href
      });
    }
  }, true);

  /* /tools: Factor-Rate Decoder, Working Capital Estimator, DSCR Calculator, and Funding Option Comparison Tool */
  var calcIds = { 'calc-amount': 1, 'calc-factor': 1, 'calc-term': 1, 'calc-unit': 1, 'calc-freq': 1 };
  var wcIds = { 'wc-rev': 1, 'wc-exp': 1, 'wc-debt': 1, 'wc-amount': 1, 'wc-term': 1 };
  var dscrIds = { 'dscr-noi': 1, 'dscr-existing': 1, 'dscr-new': 1 };
  var cmpIds = { 'cmp-tib': 1, 'cmp-rev': 1, 'cmp-goal': 1 };
  var seen = {};
  function onTool(e) {
    var el = e.target;
    if (!el || !el.id) return;
    var tool = calcIds[el.id] ? 'factor_rate_calculator'
      : wcIds[el.id] ? 'working_capital_estimator'
      : dscrIds[el.id] ? 'dscr_calculator'
      : cmpIds[el.id] ? 'funding_comparison'
      : null;
    if (!tool || seen[el.id]) return;
    seen[el.id] = true; /* once per field per page view, so typing doesn't flood GA4 */
    track('calculator_interact', {
      page_path: location.pathname,
      tool_name: tool,
      field_id: el.id
    });
  }
  document.addEventListener('input', onTool, true);
  document.addEventListener('change', onTool, true);
})();
