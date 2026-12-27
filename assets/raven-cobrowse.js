/* Raven Advance 30x Live Co-Browsing Engine (assets/raven-cobrowse.js)
   - Glowing gold spotlight ring + dimmed backdrop (element stays interactive)
   - Multi-step page-aware guided walkthrough with Back / Next / Done
   - Cross-page navigation handoff via sessionStorage with zero lost context
   - Live calculator & /contact form co-fill with "Filled by Omni" badge + 1-tap Undo
     (NEVER auto-submits and NEVER auto-checks consent)
   - Mobile Split-Dock mode (<= 640px) so the visitor sees the highlighted section clearly
   - Zero GPU/WebGL, zero browser TTS */
(function () {
  'use strict';
  if (window.RavenCobrowse) return;

  var HANDOFF_KEY = 'rcOmniCobrowseHandoff_v4';
  var ringEl = null;
  var calloutEl = null;
  var activeTour = null;
  var activeStepIdx = 0;
  var activeTarget = null;
  var rafId = 0;
  var cofillHistory = []; /* [{ el, prevValue, badgeEl }] */
  var omniApi = null;

  function q(sel) {
    try { return document.querySelector(sel); } catch (e) { return null; }
  }
  function isVisible(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    var cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && (r.width > 0 || r.height > 0);
  }
  function isMobile() {
    return window.innerWidth <= 640;
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function normPath() {
    return (location.pathname || '/').replace(/\/index\.html$/i, '/').replace(/\.html$/i, '').toLowerCase();
  }
  function parseMoney(raw) {
    if (raw == null) return 0;
    var s = String(raw).toLowerCase().replace(/,/g, '');
    var m = s.match(/(\d+(?:\.\d+)?)\s*([km])?/);
    if (!m) return 0;
    var n = parseFloat(m[1]);
    if (m[2] === 'k') n *= 1000;
    else if (m[2] === 'm') n *= 1000000;
    return Math.round(n);
  }

  /* ---------- Page-Aware Guided Tours ---------- */
  var PAGE_TOURS = {
    '/': [
      { sel: '#amount, .goal', title: 'Set Your Capital Goal', text: 'Slide to your target working capital amount. Tell Omni your number and I can move this slider and map your options automatically.' },
      { sel: '#options', title: 'Compare Funding Options', text: 'Raven Advance is not a direct lender — we connect businesses with third-party funding partners and compare working capital, equipment financing, and lines of credit across those providers.' },
      { sel: '#compare', title: 'Refinance & MCA Relief Review', text: 'Feeling squeezed by daily or weekly payments? Review how a specialist evaluates restructuring or consolidation options.' },
      { sel: '#process', title: 'Simple 3-Step Process', text: 'Share your goal, upload 3 months of PDF business bank statements, and review third-party offers with a real advisor.' },
      { sel: '#faq', title: 'Straight Answers (FAQ)', text: 'Clear answers on documents, timelines, and how our funding advisor process works — or ask Omni anything directly.' }
    ],
    '/tools': [
      { sel: '#working-capital-estimator', title: 'Working Capital Estimator', text: 'Estimate how much working capital fits your monthly cash flow. Omni can co-fill your revenue and target amount right here.' },
      { sel: '#factor-calculator', title: 'Factor Rate & Payback Calculator', text: 'See illustrative payback totals and daily/weekly payment estimates based strictly on the numbers you enter.' },
      { sel: '#dscr-calculator', title: 'DSCR Cash-Flow Ratio', text: 'Check how third-party providers look at your net operating income versus monthly debt service.' },
      { sel: '#readiness-checklist', title: 'Funding Readiness Checklist', text: 'Make sure your 3 months of PDF bank statements and basic docs are ready before submitting.' },
      { sel: '#option-comparison', title: 'Option Comparison Matcher', text: 'Compare which financing structures typically fit your time in business, revenue, and goal.' }
    ],
    '/contact': [
      { sel: '#contact-form', title: 'Direct Specialist Request Form', text: 'Omni can pre-fill your name, business, phone, email, and brief right into this form (with 1-tap Undo) so you never repeat yourself. You always control the consent checkbox and submit.' },
      { sel: 'a[href^="tel:"]', title: 'Call a Real Advisor Now', text: 'Need help right now? Tap to call (202) 517-8731 and mention your Omni reference code so our team already has your brief.' }
    ],
    '/funding/trucking': [
      { sel: 'main h1, .hero', title: 'Trucking & Fleet Financing Guide', text: 'Explore working capital, repair bridges, and equipment financing options built for carriers and owner-operators.' },
      { sel: 'section[id], main h2', title: 'Key Trucking Funding Details', text: 'Review how freight invoices, DOT history, and monthly deposits are evaluated by third-party providers.' }
    ]
  };

  function discoverFallbackTour() {
    var steps = [];
    var seen = [];
    var nodes = document.querySelectorAll('main section[id], section[id], main h2');
    for (var i = 0; i < nodes.length && steps.length < 5; i++) {
      var n = nodes[i];
      if (!isVisible(n) || n.closest('.rc-panel, .rc-greet, .rc-offer-cue')) continue;
      if (seen.indexOf(n) >= 0) continue;
      seen.push(n);
      var heading = n.matches('h2') ? n.textContent.trim() : ((n.querySelector('h1,h2,h3') || {}).textContent || n.id || 'Section').trim();
      var sel = n.id ? '#' + CSS.escape(n.id) : null;
      if (!sel) {
        n.setAttribute('data-rc-cb-step', String(steps.length));
        sel = '[data-rc-cb-step="' + steps.length + '"]';
      }
      steps.push({
        sel: sel,
        title: heading.slice(0, 64),
        text: 'Omni highlighted this section for you. Tap Next to keep walking through the page, or tap Call to speak with a specialist.'
      });
    }
    return steps;
  }

  function getTourForCurrentPage() {
    var p = normPath();
    var raw = PAGE_TOURS[p] || null;
    if (!raw && p.indexOf('/trucking') >= 0) raw = PAGE_TOURS['/funding/trucking'];
    var resolved = [];
    if (raw) {
      raw.forEach(function (step) {
        var el = q(step.sel);
        if (el && isVisible(el)) resolved.push(step);
      });
    }
    if (!resolved.length) resolved = discoverFallbackTour();
    return resolved;
  }

  /* ---------- Cross-Page & Same-Page Query Routing ---------- */
  var ROUTE_RULES = [
    {
      kw: /\b(calculat|factor rate|dscr|estimator|payback|monthly payment|calculadora)\b/i,
      page: '/tools',
      sameSel: '#factor-calculator, #working-capital-estimator, #amount',
      targetSel: '#factor-calculator',
      title: 'Factor & Working Capital Calculators',
      text: 'Jump straight to our interactive calculators — Omni will come with you, spotlight the calculator, and co-fill your numbers.'
    },
    {
      kw: /\b(truck|trucking|freight|fleet|semi|carrier|owner[- ]operator|camion)\b/i,
      page: '/funding/trucking',
      sameSel: 'main h1, section[id]',
      targetSel: 'main h1, .hero',
      title: 'Trucking & Fleet Funding Guide',
      text: 'Open our Trucking Financing Guide — Omni will stay docked and walk you through fleet & working capital options.'
    },
    {
      kw: /\b(bank (said no|declin|turned me down|reject)|after bank decline|rechaz)\b/i,
      page: '/funding-after-bank-decline/',
      sameSel: '#compare, #options',
      targetSel: 'main h1, section[id]',
      title: 'Funding After a Bank Decline',
      text: 'See realistic options from third-party funding partners after a bank turn-down — Omni will highlight the key steps for you.'
    },
    {
      kw: /\b(refinanc|mca relief|consolidat|stacked|daily payment|weekly payment)\b/i,
      page: '/',
      sameSel: '#compare',
      targetSel: '#compare',
      title: 'Refinance & MCA Relief Section',
      text: 'Review how our specialists evaluate stacked positions and refinancing options.'
    },
    {
      kw: /\b(boca raton|south florida|palm beach|florida)\b/i,
      page: '/locations/boca-raton-business-funding/',
      sameSel: 'main h1, section[id]',
      targetSel: 'main h1, section[id]',
      title: 'Boca Raton & South Florida Guide',
      text: 'Explore our local Boca Raton & South Florida business funding guide with Omni docked beside you.'
    },
    {
      kw: /\b(contact form|fill out|apply form|send message|formulario)\b/i,
      page: '/contact',
      sameSel: '#contact-form',
      targetSel: '#contact-form',
      title: 'Direct Contact Form (Live Co-Fill)',
      text: 'Go to the Contact Form — Omni will pre-fill your details automatically with 1-tap Undo.'
    },
    {
      kw: /\b(document|checklist|bank statement|what do i need|requisitos|documentos)\b/i,
      page: '/tools',
      sameSel: '#readiness-checklist, #process',
      targetSel: '#readiness-checklist',
      title: 'Document Readiness Checklist',
      text: 'Review the exact funding readiness checklist so your file is complete before a specialist submits it.'
    },
    {
      kw: /\b(equipment|machinery|excavator|medical device|equipo)\b/i,
      page: '/',
      sameSel: '#options',
      targetSel: '#options',
      title: 'Equipment & Funding Options',
      text: 'Compare equipment financing and working capital structures side by side.'
    },
    {
      kw: /\b(faq|frequently asked|how (does it|it) work|process|pasos)\b/i,
      page: '/',
      sameSel: '#faq, #process',
      targetSel: '#process',
      title: 'How Raven Advance Works',
      text: 'Walk through the 3-step funding process and FAQs right on the page.'
    }
  ];

  function suggestForQuery(text) {
    var s = String(text || '').trim();
    if (!s) return null;
    var cur = normPath();
    for (var i = 0; i < ROUTE_RULES.length; i++) {
      var r = ROUTE_RULES[i];
      if (!r.kw.test(s)) continue;
      var targetNorm = r.page.replace(/\/$/, '') || '/';
      var curNorm = cur.replace(/\/$/, '') || '/';
      if (curNorm === targetNorm) {
        var el = q(r.sameSel);
        if (el && isVisible(el)) {
          return { type: 'same-page', selector: r.sameSel, title: r.title, text: r.text };
        }
      }
      return {
        type: 'cross-page',
        targetUrl: r.page,
        targetSelector: r.targetSel,
        title: r.title,
        text: r.text
      };
    }
    return null;
  }

  /* ---------- Spotlight Ring & Floating Callout ---------- */
  function ensureOverlay() {
    if (!ringEl) {
      ringEl = document.createElement('div');
      ringEl.className = 'rc-cb-ring';
      ringEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(ringEl);
    }
    if (!calloutEl) {
      calloutEl = document.createElement('aside');
      calloutEl.className = 'rc-cb-callout';
      calloutEl.setAttribute('role', 'dialog');
      calloutEl.setAttribute('aria-label', 'Omni live page guide');
      document.body.appendChild(calloutEl);
    }
  }

  function positionOverlay() {
    if (!activeTarget || !ringEl || !calloutEl) return;
    var r = activeTarget.getBoundingClientRect();
    var pad = 8;
    var top = Math.max(4, r.top - pad);
    var left = Math.max(4, r.left - pad);
    var width = Math.min(window.innerWidth - 8, r.width + pad * 2);
    var height = Math.min(window.innerHeight - 16, Math.max(44, r.height + pad * 2));

    ringEl.style.top = top + 'px';
    ringEl.style.left = left + 'px';
    ringEl.style.width = width + 'px';
    ringEl.style.height = height + 'px';
    ringEl.classList.add('rc-cb-active');

    /* On mobile <=640px, Split-Dock bar handles controls cleanly at bottom,
       so position callout as a sleek compact top banner to avoid covering the highlighted section */
    if (isMobile()) {
      calloutEl.classList.add('rc-cb-mobile-top');
      calloutEl.style.top = '10px';
      calloutEl.style.left = '10px';
      calloutEl.style.right = '10px';
      calloutEl.style.bottom = 'auto';
    } else {
      calloutEl.classList.remove('rc-cb-mobile-top');
      calloutEl.style.right = 'auto';
      calloutEl.style.bottom = 'auto';
      var cw = Math.min(340, window.innerWidth - 24);
      var cx = Math.min(Math.max(12, left), Math.max(12, window.innerWidth - cw - 410));
      var spaceBelow = window.innerHeight - (top + height);
      var cy = spaceBelow > 170 ? (top + height + 12) : Math.max(12, top - 165);
      calloutEl.style.left = cx + 'px';
      calloutEl.style.top = cy + 'px';
    }
    calloutEl.classList.add('rc-cb-active');
  }

  function schedulePosition() {
    if (rafId) return;
    rafId = requestAnimationFrame(function () {
      rafId = 0;
      positionOverlay();
    });
  }

  function renderCallout(title, text, idx, total) {
    ensureOverlay();
    var hasTour = total > 1;
    var stepLabel = hasTour ? ('Step ' + (idx + 1) + ' of ' + total) : 'Omni Spotlight';
    calloutEl.innerHTML =
      '<div class="rc-cb-head">' +
        '<span class="rc-cb-badge">' + esc(stepLabel) + '</span>' +
        '<button type="button" class="rc-cb-x" aria-label="Close spotlight">&times;</button>' +
      '</div>' +
      '<div class="rc-cb-title">' + esc(title) + '</div>' +
      '<p class="rc-cb-text">' + esc(text) + '</p>' +
      '<div class="rc-cb-btns">' +
        (hasTour && idx > 0 ? '<button type="button" class="rc-cb-btn rc-cb-prev">Back</button>' : '') +
        (hasTour && idx < total - 1 ? '<button type="button" class="rc-cb-btn rc-cb-primary rc-cb-next">Next &rarr;</button>' : '') +
        '<button type="button" class="rc-cb-btn ' + (hasTour && idx < total - 1 ? '' : 'rc-cb-primary ') + 'rc-cb-done">Done</button>' +
      '</div>';

    var xBtn = calloutEl.querySelector('.rc-cb-x');
    var doneBtn = calloutEl.querySelector('.rc-cb-done');
    var prevBtn = calloutEl.querySelector('.rc-cb-prev');
    var nextBtn = calloutEl.querySelector('.rc-cb-next');
    if (xBtn) xBtn.addEventListener('click', stop);
    if (doneBtn) doneBtn.addEventListener('click', stop);
    if (prevBtn) prevBtn.addEventListener('click', function () { goStep(activeStepIdx - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { goStep(activeStepIdx + 1); });
  }

  function syncMobileSplitDock(title, idx, total) {
    if (!omniApi || typeof omniApi.setSplitDock !== 'function') return;
    if (isMobile()) {
      omniApi.setSplitDock(true, {
        title: title,
        stepText: total > 1 ? ((idx + 1) + '/' + total) : 'Guide',
        hasNext: total > 1 && idx < total - 1,
        onNext: function () { goStep(activeStepIdx + 1); },
        onExit: stop
      });
    } else {
      omniApi.setSplitDock(false);
    }
  }

  function spotlight(selector, title, text, idx, total) {
    if (location.pathname && location.pathname.indexOf('/apply') === 0) {
      var applyEl = typeof selector === 'string' ? document.querySelector(selector) : selector;
      if (applyEl) {
        try { applyEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
        applyEl.classList.add('is-spotlight');
      }
      return true;
    }
    var target = typeof selector === 'string' ? q(selector) : selector;
    if (!target || !isVisible(target)) {
      var fallback = q('main section[id], main h1, main');
      if (!fallback) return false;
      target = fallback;
    }
    activeTarget = target;
    activeStepIdx = typeof idx === 'number' ? idx : 0;
    var tot = typeof total === 'number' ? total : 1;

    renderCallout(title || 'Omni Spotlight', text || '', activeStepIdx, tot);
    try {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {
      target.scrollIntoView();
    }
    positionOverlay();
    setTimeout(positionOverlay, 220);
    setTimeout(positionOverlay, 520);
    syncMobileSplitDock(title || 'Omni Spotlight', activeStepIdx, tot);

    window.addEventListener('scroll', schedulePosition, { passive: true });
    window.addEventListener('resize', schedulePosition, { passive: true });
    return true;
  }

  function goStep(idx) {
    if (!activeTour || !activeTour.length) return;
    if (idx < 0) idx = 0;
    if (idx >= activeTour.length) { stop(); return; }
    activeStepIdx = idx;
    var st = activeTour[idx];
    spotlight(st.sel, st.title, st.text, idx, activeTour.length);
  }

  function startTour(startIndex) {
    activeTour = getTourForCurrentPage();
    if (!activeTour.length) return false;
    goStep(typeof startIndex === 'number' ? startIndex : 0);
    return true;
  }

  function stop() {
    activeTarget = null;
    activeTour = null;
    if (ringEl) ringEl.classList.remove('rc-cb-active');
    if (calloutEl) calloutEl.classList.remove('rc-cb-active');
    window.removeEventListener('scroll', schedulePosition);
    window.removeEventListener('resize', schedulePosition);
    if (omniApi && typeof omniApi.setSplitDock === 'function') {
      omniApi.setSplitDock(false);
    }
  }

  /* ---------- Cross-Page Navigation Handoff ---------- */
  function navigateWithContext(handoff) {
    if (!handoff || !handoff.targetUrl) return;
    try {
      sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({
        targetUrl: handoff.targetUrl,
        targetSelector: handoff.targetSelector || '',
        title: handoff.title || 'Omni Page Guide',
        text: handoff.text || 'Here is the exact section you asked about.',
        autoCofill: handoff.autoCofill !== false,
        timestamp: Date.now()
      }));
    } catch (e) {}
    if (omniApi && typeof omniApi.saveState === 'function') omniApi.saveState();
    location.href = handoff.targetUrl;
  }

  function checkPendingHandoff(api) {
    omniApi = api || omniApi;
    var raw = null;
    try { raw = sessionStorage.getItem(HANDOFF_KEY); } catch (e) {}
    if (!raw) return false;
    try { sessionStorage.removeItem(HANDOFF_KEY); } catch (e) {}
    var h = null;
    try { h = JSON.parse(raw); } catch (e) { return false; }
    if (!h || (Date.now() - (h.timestamp || 0)) > 300000) return false;

    setTimeout(function () {
      if (omniApi && typeof omniApi.openForCobrowse === 'function') {
        omniApi.openForCobrowse(h.title, h.text);
      }
      if (h.autoCofill && omniApi && typeof omniApi.getVisitorData === 'function') {
        var vd = omniApi.getVisitorData();
        applyCofill(vd.data, vd.profile);
      }
      spotlight(h.targetSelector || 'main section[id], main h1', h.title, h.text, 0, 1);
    }, 350);
    return true;
  }

  /* ---------- Live Calculator & Form Co-Fill (with 1-tap Undo, NEVER auto-consent/submit) ---------- */
  function setFieldWithUndo(el, newVal, label) {
    if (!el || newVal == null || newVal === '') return false;
    /* Hard safety guard: NEVER touch consent checkboxes, honeypots, or hidden fields */
    if (el.type === 'checkbox' || el.type === 'radio' || el.type === 'hidden') return false;
    if (/consent|company_site|honeypot/i.test((el.id || '') + ' ' + (el.name || ''))) return false;

    var prevVal = el.value;
    var strNew = String(newVal);
    if (String(prevVal) === strNew) return false;

    /* For <select>, verify an option matches */
    if (el.tagName === 'SELECT') {
      var matched = false;
      for (var i = 0; i < el.options.length; i++) {
        if (el.options[i].value === strNew || el.options[i].text.toLowerCase().indexOf(strNew.toLowerCase()) >= 0) {
          el.value = el.options[i].value;
          matched = true;
          break;
        }
      }
      if (!matched) return false;
    } else {
      if (el.type === 'range' || el.type === 'number') {
        var num = Number(strNew);
        if (isNaN(num)) return false;
        if (el.min !== '' && num < Number(el.min)) num = Number(el.min);
        if (el.max !== '' && num > Number(el.max)) num = Number(el.max);
        el.value = String(num);
      } else {
        el.value = strNew;
      }
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.classList.add('rc-cofill-highlight');

    /* Remove any existing badge for this element */
    var existing = el.parentNode && el.parentNode.querySelector('.rc-cofill-tag[data-for="' + (el.id || '') + '"]');
    if (existing) existing.remove();

    var tag = document.createElement('span');
    tag.className = 'rc-cofill-tag';
    if (el.id) tag.setAttribute('data-for', el.id);
    var pn = (window.__ravenOmni && window.__ravenOmni.personaName) || 'Omni';
    tag.innerHTML = '<span>Filled by ' + pn + '</span>';
    var undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'rc-cofill-undo';
    undoBtn.textContent = 'Undo';
    undoBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      el.value = prevVal;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.classList.remove('rc-cofill-highlight');
      tag.remove();
    });
    tag.appendChild(undoBtn);
    if (el.parentNode) {
      el.parentNode.insertBefore(tag, el.nextSibling);
    }
    cofillHistory.push({ el: el, prevValue: prevVal, badgeEl: tag, label: label || el.id });
    return true;
  }

  function applyCofill(data, profile) {
    var d = data || {};
    var p = profile || {};
    var filled = [];

    var amtNum = parseMoney(d.amount || p.amount);
    var revNum = parseMoney(d.rev);

    /* Homepage slider (#amount) */
    if (amtNum >= 5000) {
      var homeSlider = q('#amount');
      if (homeSlider && homeSlider.type === 'range') {
        var rounded = Math.round(Math.min(250000, Math.max(5000, amtNum)) / 5000) * 5000;
        if (setFieldWithUndo(homeSlider, rounded, 'Funding goal')) {
          var out = q('#value');
          if (out) out.textContent = '$' + rounded.toLocaleString('en-US');
          filled.push('Homepage funding goal ($' + rounded.toLocaleString('en-US') + ')');
        }
      }
    }

    /* /tools calculators */
    if (amtNum >= 1000) {
      if (setFieldWithUndo(q('#wc-amount'), amtNum, 'Working capital amount')) filled.push('Working capital amount');
      if (setFieldWithUndo(q('#calc-amount'), amtNum, 'Factor calculator amount')) filled.push('Factor calculator amount');
    }
    if (revNum >= 1000) {
      if (setFieldWithUndo(q('#wc-rev'), revNum, 'Monthly revenue')) filled.push('Monthly revenue');
    }

    /* /contact form (strictly NEVER touches #cf-consent or submits) */
    var nameVal = d.name || p.firstName || '';
    var bizVal = d.biz || p.businessType || '';
    if (nameVal && setFieldWithUndo(q('#cf-name'), nameVal, 'Name')) filled.push('Name');
    if (bizVal && setFieldWithUndo(q('#cf-business'), bizVal, 'Business')) filled.push('Business');
    if (d.phone && setFieldWithUndo(q('#cf-phone'), d.phone, 'Phone')) filled.push('Phone');
    if (d.email && setFieldWithUndo(q('#cf-email'), d.email, 'Email')) filled.push('Email');
    if (d.use) {
      var needMap = /equip/i.test(d.use) ? 'Equipment' : /real estate|cre/i.test(d.use) ? 'Commercial' : /credit/i.test(d.use) ? 'Credit' : 'Working';
      if (setFieldWithUndo(q('#cf-need'), needMap, 'Funding need')) filled.push('Funding need');
    }
    if (omniApi && typeof omniApi.getSummaryText === 'function') {
      var msgEl = q('#cf-message');
      if (msgEl && !msgEl.value && (amtNum || bizVal || d.readinessScore || d.situation)) {
        if (setFieldWithUndo(msgEl, omniApi.getSummaryText(), 'Brief summary')) filled.push('Funding brief');
      }
    }

    return filled;
  }

  function undoAllCofill() {
    while (cofillHistory.length) {
      var item = cofillHistory.pop();
      if (item.el) {
        item.el.value = item.prevValue;
        item.el.dispatchEvent(new Event('input', { bubbles: true }));
        item.el.dispatchEvent(new Event('change', { bubbles: true }));
        item.el.classList.remove('rc-cofill-highlight');
      }
      if (item.badgeEl && item.badgeEl.parentNode) item.badgeEl.remove();
    }
  }

  function bindTriggers() {
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-omni-cobrowse]') : null;
      if (!btn) return;
      e.preventDefault();
      var target = btn.getAttribute('data-omni-cobrowse');
      if (target === 'start' || !target) startTour(0);
      else spotlight(target, btn.getAttribute('data-omni-cb-title') || 'Omni Spotlight', btn.getAttribute('data-omni-cb-text') || '', 0, 1);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && activeTarget) stop();
    });
  }

  function registerOmni(api) {
    omniApi = api;
    checkPendingHandoff(api);
    /* Auto-apply co-fill on /contact or /tools if visitor already shared details in Omni */
    if (api && typeof api.getVisitorData === 'function') {
      var p = normPath();
      if (p === '/contact' || p === '/tools') {
        var vd = api.getVisitorData();
        if (vd && (vd.data.amount || vd.data.biz || vd.data.name || vd.profile.amount || vd.profile.businessType)) {
          setTimeout(function () { applyCofill(vd.data, vd.profile); }, 400);
        }
      }
    }
  }

  bindTriggers();

  window.RavenCobrowse = {
    version: '20261226g',
    startTour: startTour,
    spotlight: spotlight,
    stop: stop,
    suggestForQuery: suggestForQuery,
    navigateWithContext: navigateWithContext,
    checkPendingHandoff: checkPendingHandoff,
    applyCofill: applyCofill,
    undoAllCofill: undoAllCofill,
    registerOmni: registerOmni,
    isActive: function () { return !!activeTarget; }
  };

  if (window.__ravenOmni) {
    registerOmni(window.__ravenOmni);
  }
})();
