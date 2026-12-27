/* Raven Advance On-Site Co-Browsed Hands-Free Application (assets/raven-apply.js)
   - Strict Quiet-by-Default: NEVER auto-plays or auto-enables voice unless sessionStorage.raven_voice_active === '1'
   - Email-first save-and-resume via https://voice.ravenadv.biz/api/application/save & /resume/:token
   - Live formState tracking + stuck-field voice rescue + help ticket to maxim@ravenadv.org
   - Hands-free voice auto-fill with gold spotlight + 1-tap Undo + voice e-signature & submit */
(function () {
  'use strict';

  var SIDECAR = 'https://voice.ravenadv.biz';
  var FIELD_ORDER = [
    'email', 'fullName', 'phone', 'businessName', 'businessType',
    'capitalNeed', 'monthlyRevenue', 'timeInBusiness', 'useOfFunds', 'signature'
  ];

  var form = document.getElementById('apForm');
  if (!form) return;

  var inputs = {
    email: document.getElementById('f-email'),
    fullName: document.getElementById('f-fullName'),
    phone: document.getElementById('f-phone'),
    businessName: document.getElementById('f-businessName'),
    businessType: document.getElementById('f-businessType'),
    capitalNeed: document.getElementById('f-capitalNeed'),
    monthlyRevenue: document.getElementById('f-monthlyRevenue'),
    timeInBusiness: document.getElementById('f-timeInBusiness'),
    useOfFunds: document.getElementById('f-useOfFunds'),
    signatureName: document.getElementById('f-signatureName'),
    consent: document.getElementById('f-consent')
  };

  var progFill = document.getElementById('apProgFill');
  var progLabel = document.getElementById('apProgLabel');
  var saveStatus = document.getElementById('apSaveStatus');
  var saveText = document.getElementById('apSaveText');
  var voiceToggle = document.getElementById('apVoiceToggle');
  var voiceToggleLabel = document.getElementById('apVoiceToggleLabel');
  var quietBtn = document.getElementById('apQuietBtn');
  var sideVoiceBtn = document.getElementById('apSideVoiceBtn');
  var sideVoiceBtnLabel = document.getElementById('apSideVoiceBtnLabel');
  var voiceLiveBar = document.getElementById('apVoiceLiveBar');
  var voiceStateBadge = document.getElementById('apVoiceStateBadge');
  var voiceLiveCaption = document.getElementById('apVoiceLiveCaption');
  var voiceBarQuiet = document.getElementById('apVoiceBarQuiet');
  var rescueBar = document.getElementById('apRescueBar');
  var rescueMsg = document.getElementById('apRescueMsg');
  var rescueTalkBtn = document.getElementById('apRescueTalkBtn');
  var rescueTicketBtn = document.getElementById('apRescueTicketBtn');
  var footerTicketBtn = document.getElementById('apFooterTicketBtn');
  var submitBtn = document.getElementById('apSubmitBtn');
  var confirmEl = document.getElementById('apConfirm');
  var refCodeEl = document.getElementById('apRefCode');

  var ticketModal = document.getElementById('apTicketModal');
  var tEmail = document.getElementById('t-email');
  var tPhone = document.getElementById('t-phone');
  var tNote = document.getElementById('t-note');
  var tStatus = document.getElementById('apTicketStatus');
  var tCancel = document.getElementById('apTicketCancel');
  var tSend = document.getElementById('apTicketSend');

  var state = {
    resumeToken: '',
    refCode: '',
    activeStep: '1',
    activeField: 'email',
    hasDrawnSignature: false,
    errors: [],
    isStuck: false,
    stuckCount: 0,
    lastSubmitError: '',
    submitted: false,
    saving: false,
    saveTimer: null
  };

  function getPersonaName() {
    var p = (document.documentElement.getAttribute('data-omni-persona') || 'max').toLowerCase();
    return p === 'alex' ? 'Alex' : 'Max';
  }
  function getPersonaId() {
    return getPersonaName().toLowerCase();
  }
  function getSessionId() {
    try {
      var sid = sessionStorage.getItem('raven_live_sid');
      if (!sid) {
        sid = 'rvn-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        sessionStorage.setItem('raven_live_sid', sid);
      }
      return sid;
    } catch (e) { return 'rvn-' + Date.now(); }
  }
  function beacon(eventName, meta) {
    try {
      if (window.__ravenLive && typeof window.__ravenLive.sendVisitBeacon === 'function') {
        window.__ravenLive.sendVisitBeacon(eventName, meta || {});
        return;
      }
      fetch(SIDECAR + '/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          sessionId: getSessionId(),
          visitorId: getSessionId(),
          pagePath: location.pathname,
          referrer: document.referrer || '',
          event: eventName,
          meta: meta || {}
        })
      }).catch(function () {});
    } catch (e) {}
  }

  /* ---------- Signature Pad (Mouse + Touch + Voice Render) ---------- */
  var sigCanvas = document.getElementById('apSigCanvas');
  var sigClear = document.getElementById('apSigClear');
  var sigCtx = sigCanvas ? sigCanvas.getContext('2d') : null;
  var drawing = false;

  function setupSigCanvas() {
    if (!sigCanvas || !sigCtx) return;
    sigCtx.lineWidth = 2.4;
    sigCtx.lineCap = 'round';
    sigCtx.lineJoin = 'round';
    sigCtx.strokeStyle = '#0f172a';
  }
  setupSigCanvas();

  function getSigPos(e) {
    var r = sigCanvas.getBoundingClientRect();
    var pt = e.touches && e.touches[0] ? e.touches[0] : e;
    var sx = sigCanvas.width / (r.width || 1);
    var sy = sigCanvas.height / (r.height || 1);
    return { x: (pt.clientX - r.left) * sx, y: (pt.clientY - r.top) * sy };
  }
  if (sigCanvas && sigCtx) {
    var startDraw = function (e) {
      drawing = true;
      var p = getSigPos(e);
      sigCtx.beginPath();
      sigCtx.moveTo(p.x, p.y);
      state.hasDrawnSignature = true;
      clearFieldError('signature');
      updateProgress();
      if (e.cancelable) e.preventDefault();
    };
    var moveDraw = function (e) {
      if (!drawing) return;
      var p = getSigPos(e);
      sigCtx.lineTo(p.x, p.y);
      sigCtx.stroke();
      if (e.cancelable) e.preventDefault();
    };
    var endDraw = function () {
      if (!drawing) return;
      drawing = false;
      scheduleAutoSave();
    };
    sigCanvas.addEventListener('mousedown', startDraw);
    window.addEventListener('mousemove', moveDraw);
    window.addEventListener('mouseup', endDraw);
    sigCanvas.addEventListener('touchstart', startDraw, { passive: false });
    sigCanvas.addEventListener('touchmove', moveDraw, { passive: false });
    sigCanvas.addEventListener('touchend', endDraw);
  }
  function renderTypedSignatureOnCanvas(name) {
    if (!sigCanvas || !sigCtx || !name) return;
    sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
    sigCtx.save();
    sigCtx.fillStyle = '#0f172a';
    sigCtx.font = 'italic 600 44px "Cormorant Garamond", Georgia, serif';
    sigCtx.textBaseline = 'middle';
    sigCtx.fillText(String(name).trim().slice(0, 36), 28, sigCanvas.height / 2 + 4);
    sigCtx.restore();
    state.hasDrawnSignature = true;
  }
  if (sigClear && sigCtx) {
    sigClear.addEventListener('click', function () {
      sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
      state.hasDrawnSignature = false;
      if (inputs.signatureName) inputs.signatureName.value = '';
      updateProgress();
    });
  }

  function hasSignature() {
    return state.hasDrawnSignature || Boolean(inputs.signatureName && inputs.signatureName.value.trim().length >= 2);
  }

  /* ---------- Form Data & Live State ---------- */
  function collectFields() {
    return {
      email: (inputs.email.value || '').trim().toLowerCase(),
      fullName: (inputs.fullName.value || '').trim(),
      phone: (inputs.phone.value || '').trim(),
      businessName: (inputs.businessName.value || '').trim(),
      businessType: (inputs.businessType.value || '').trim(),
      capitalNeed: (inputs.capitalNeed.value || '').trim(),
      monthlyRevenue: (inputs.monthlyRevenue.value || '').trim(),
      timeInBusiness: (inputs.timeInBusiness.value || '').trim(),
      useOfFunds: (inputs.useOfFunds.value || '').trim(),
      signatureName: (inputs.signatureName.value || '').trim(),
      hasDrawnSignature: state.hasDrawnSignature
    };
  }

  function computeMissing() {
    var f = collectFields();
    var missing = [];
    FIELD_ORDER.forEach(function (k) {
      if (k === 'signature') {
        if (!hasSignature()) missing.push('signature');
      } else if (!f[k]) {
        missing.push(k);
      }
    });
    return missing;
  }

  function getFormState() {
    var f = collectFields();
    var missing = computeMissing();
    return {
      pagePath: '/apply',
      activeStep: state.activeStep,
      activeField: state.activeField,
      nextField: missing[0] || 'signature',
      fields: f,
      missingFields: missing,
      errors: state.errors.slice(0, 6),
      hasSignature: hasSignature(),
      consentChecked: Boolean(inputs.consent && inputs.consent.checked),
      isStuck: state.isStuck,
      stuckCount: state.stuckCount,
      lastSubmitError: state.lastSubmitError,
      refCode: state.refCode
    };
  }

  function updateProgress() {
    var missing = computeMissing();
    var done = FIELD_ORDER.length - missing.length;
    var pct = Math.round((done / FIELD_ORDER.length) * 100);
    if (progFill) progFill.style.width = pct + '%';
    if (progLabel) progLabel.textContent = done + ' of ' + FIELD_ORDER.length + ' completed';
  }

  /* ---------- Spotlight + Voice Co-Fill with 1-Tap Undo ---------- */
  function clearSpotlights() {
    form.querySelectorAll('.ap-field.is-spotlight').forEach(function (el) {
      el.classList.remove('is-spotlight');
    });
  }

  function spotlightField(fieldKey, noteText) {
    if (!fieldKey) return;
    clearSpotlights();
    var wrap = form.querySelector('[data-field="' + fieldKey + '"]');
    if (!wrap && fieldKey === 'signature') wrap = document.getElementById('field-signature');
    if (!wrap) return;
    wrap.classList.add('is-spotlight');
    state.activeField = fieldKey;
    try { wrap.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { wrap.scrollIntoView(); }
    var inp = wrap.querySelector('input, select, textarea');
    if (inp && fieldKey !== 'signature') {
      try { inp.focus({ preventScroll: true }); } catch (e) {}
    }
    /* v6: luminous inline gold-and-emerald glow only — zero murky backdrop or modal */
  }

  function setFieldValueWithUndo(fieldKey, newValue) {
    if (newValue == null || String(newValue).trim() === '') return false;
    var el = inputs[fieldKey];
    if (!el) return false;
    var prevVal = el.value;
    var strVal = String(newValue).trim();

    if (el.tagName === 'SELECT') {
      var matched = false;
      for (var i = 0; i < el.options.length; i++) {
        var opt = el.options[i];
        if (opt.value.toLowerCase() === strVal.toLowerCase() || opt.text.toLowerCase().indexOf(strVal.toLowerCase()) >= 0) {
          el.value = opt.value;
          matched = true;
          break;
        }
      }
      if (!matched) return false;
    } else {
      el.value = strVal;
    }

    clearFieldError(fieldKey);
    var wrap = form.querySelector('[data-field="' + fieldKey + '"]');
    if (wrap) {
      var oldTag = wrap.querySelector('.ap-voice-tag');
      if (oldTag) oldTag.remove();
      var tag = document.createElement('span');
      tag.className = 'ap-voice-tag';
      tag.innerHTML = '<span>Filled by Live Assistant</span>';
      var undo = document.createElement('button');
      undo.type = 'button';
      undo.className = 'ap-undo-btn';
      undo.textContent = 'Undo';
      undo.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        el.value = prevVal;
        tag.remove();
        updateProgress();
        scheduleAutoSave();
      });
      tag.appendChild(undo);
      var lbl = wrap.querySelector('label');
      if (lbl) {
        if (!lbl.querySelector('.ap-label-txt')) {
          var ltxt = document.createElement('span');
          ltxt.className = 'ap-label-txt';
          while (lbl.firstChild) ltxt.appendChild(lbl.firstChild);
          lbl.appendChild(ltxt);
        }
        lbl.appendChild(tag);
      } else {
        wrap.appendChild(tag);
      }
    }
    updateProgress();
    return true;
  }

  /* ---------- Validation & Stuck-Field Rescue ---------- */
  function setFieldError(fieldKey, msg) {
    var wrap = form.querySelector('[data-field="' + fieldKey + '"]');
    if (wrap) wrap.classList.add('is-error');
    var errEl = form.querySelector('[data-err="' + fieldKey + '"]');
    if (errEl) errEl.textContent = msg;
  }
  function clearFieldError(fieldKey) {
    var wrap = form.querySelector('[data-field="' + fieldKey + '"]');
    if (wrap) wrap.classList.remove('is-error');
    var errEl = form.querySelector('[data-err="' + fieldKey + '"]');
    if (errEl) errEl.textContent = '';
    state.errors = state.errors.filter(function (e) { return e.field !== fieldKey; });
  }

  function validateAll() {
    state.errors = [];
    var f = collectFields();
    if (!f.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) {
      state.errors.push({ field: 'email', message: 'Enter a valid email address so we can save your progress.' });
    }
    if (!f.fullName) state.errors.push({ field: 'fullName', message: 'Enter your full name.' });
    if (!f.phone || f.phone.replace(/\D/g, '').length < 10) state.errors.push({ field: 'phone', message: 'Enter a 10-digit phone number.' });
    if (!f.businessName) state.errors.push({ field: 'businessName', message: 'Enter your business legal name.' });
    if (!f.businessType) state.errors.push({ field: 'businessType', message: 'Select your industry.' });
    if (!f.timeInBusiness) state.errors.push({ field: 'timeInBusiness', message: 'Select how long your business has operated.' });
    if (!f.capitalNeed) state.errors.push({ field: 'capitalNeed', message: 'Enter your target funding amount.' });
    if (!f.monthlyRevenue) state.errors.push({ field: 'monthlyRevenue', message: 'Enter your average monthly revenue.' });
    if (!f.useOfFunds) state.errors.push({ field: 'useOfFunds', message: 'Briefly describe how you plan to use the funds.' });
    if (!hasSignature()) state.errors.push({ field: 'signature', message: 'Draw your signature or type your full name to sign.' });
    if (!inputs.consent.checked) state.errors.push({ field: 'consent', message: 'Please confirm the broker authorization box to submit.' });

    var errs = state.errors.slice();
    FIELD_ORDER.concat(['consent']).forEach(clearFieldError);
    state.errors = errs;
    state.errors.forEach(function (err) { setFieldError(err.field, err.message); });
    return state.errors;
  }

  function showRescuePrompt(firstErr) {
    state.isStuck = true;
    state.stuckCount += 1;
    if (rescueBar) {
      rescueBar.hidden = false;
      if (rescueMsg && firstErr) {
        rescueMsg.textContent = 'Stuck on ' + firstErr.field + '? ' + firstErr.message;
      }
    }
    if (firstErr && firstErr.field) {
      spotlightField(firstErr.field, firstErr.message);
    }
    beacon('rescue_open', { field: firstErr ? firstErr.field : 'unknown', stuckCount: state.stuckCount });
  }

  /* ---------- Email-First Auto-Save & Resume ---------- */
  function setSaveUi(mode, text) {
    if (!saveStatus || !saveText) return;
    saveStatus.classList.remove('is-saved', 'is-saving');
    if (mode === 'saved') saveStatus.classList.add('is-saved');
    if (mode === 'saving') saveStatus.classList.add('is-saving');
    saveText.textContent = text;
  }

  function saveApplication(isSubmit) {
    var f = collectFields();
    if (!f.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) {
      return Promise.resolve(null);
    }
    state.saving = true;
    setSaveUi('saving', isSubmit ? 'Submitting application...' : 'Saving progress...');

    var payload = {
      email: f.email,
      resumeToken: state.resumeToken || undefined,
      refCode: state.refCode || undefined,
      persona: getPersonaId(),
      language: 'en',
      activeStep: state.activeStep,
      activeField: state.activeField,
      sessionId: getSessionId(),
      visitorId: getSessionId(),
      submitted: Boolean(isSubmit),
      fields: f
    };

    return fetch(SIDECAR + '/api/application/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      state.saving = false;
      if (data && data.resumeToken) {
        state.resumeToken = data.resumeToken;
        try { sessionStorage.setItem('raven_apply_resume_token', data.resumeToken); } catch (e) {}
      }
      if (data && data.refCode) state.refCode = data.refCode;
      if (isSubmit) {
        state.submitted = true;
        setSaveUi('saved', 'Submitted — Reference ' + (state.refCode || 'RVN-SAVED'));
      } else {
        setSaveUi('saved', 'Progress saved — we can email your resume link if you step away' + (state.refCode ? ' (' + state.refCode + ')' : ''));
      }
      return data;
    }).catch(function (err) {
      state.saving = false;
      state.lastSubmitError = String(err && err.message || 'Save failed');
      setSaveUi('idle', 'Could not reach save service — your entries stay on screen');
      if (isSubmit) throw err;
      return null;
    });
  }

  function scheduleAutoSave() {
    if (state.saveTimer) clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(function () { saveApplication(false); }, 450);
  }

  function restoreFromResumeToken(token) {
    if (!token) return;
    setSaveUi('saving', 'Restoring your saved application...');
    fetch(SIDECAR + '/api/application/resume/' + encodeURIComponent(token))
      .then(function (r) { if (!r.ok) throw new Error('not_found'); return r.json(); })
      .then(function (data) {
        if (!data || !data.ok) return;
        state.resumeToken = data.resumeToken || token;
        state.refCode = data.refCode || '';
        var f = data.fields || {};
        if (data.email && !f.email) f.email = data.email;
        Object.keys(f).forEach(function (k) {
          if (inputs[k] && f[k] != null && f[k] !== '') inputs[k].value = String(f[k]);
        });
        if (f.signatureName) renderTypedSignatureOnCanvas(f.signatureName);
        updateProgress();
        setSaveUi('saved', 'Saved progress restored (' + (state.refCode || 'Resume') + ')');
      })
      .catch(function () {
        setSaveUi('idle', 'Enter your email first to auto-save & resume anytime');
      });
  }

  /* ---------- Submit Handler ---------- */
  function finishSubmission(resData) {
    state.submitted = true;
    var ref = (resData && resData.refCode) || state.refCode || ('RVN-' + Math.random().toString(36).slice(2, 6).toUpperCase());
    state.refCode = ref;
    form.hidden = true;
    if (confirmEl) confirmEl.hidden = false;
    if (refCodeEl) refCodeEl.textContent = ref;
    beacon('apply_submit', { refCode: ref });
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var errs = validateAll();
    if (errs.length > 0) {
      showRescuePrompt(errs[0]);
      return;
    }
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting...'; }
    saveApplication(true).then(function (data) {
      finishSubmission(data);
    }).catch(function () {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Submit Financing Request'; }
      showRescuePrompt({ field: 'signature', message: 'Submission hit a connection issue. You can retry or send a help ticket to Max.' });
    });
  });

  /* ---------- Bind Field Listeners ---------- */
  Object.keys(inputs).forEach(function (k) {
    var el = inputs[k];
    if (!el) return;
    var onChange = function () {
      state.activeField = k;
      var sec = el.closest('[data-step]');
      if (sec) state.activeStep = sec.getAttribute('data-step') || '1';
      clearFieldError(k === 'signatureName' ? 'signature' : k);
      if (k === 'signatureName' && el.value.trim().length >= 2) {
        renderTypedSignatureOnCanvas(el.value.trim());
      }
      updateProgress();
      if (k === 'email') saveApplication(false);
      else scheduleAutoSave();
    };
    el.addEventListener('blur', onChange);
    el.addEventListener('change', onChange);
    if (k === 'signatureName' || k === 'email') {
      el.addEventListener('input', updateProgress);
    }
  });

  /* ---------- Voice & Sidecar Co-Browse Integration ---------- */
  function syncVoiceUi(active, statusText, captionText) {
    var name = getPersonaName();
    if (voiceToggle) {
      voiceToggle.classList.toggle('is-live', Boolean(active));
      voiceToggle.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (voiceToggleLabel) {
      voiceToggleLabel.textContent = active ? 'Live Assistant · Active' : 'Talk to Live Assistant';
    }
    if (sideVoiceBtnLabel) {
      sideVoiceBtnLabel.textContent = active ? 'Live Assistant Active' : 'Talk to Live Assistant';
    }
    if (quietBtn) quietBtn.hidden = !active;
    if (voiceLiveBar) voiceLiveBar.hidden = !active;
    if (statusText && voiceStateBadge) voiceStateBadge.textContent = statusText;
    if (captionText && voiceLiveCaption) voiceLiveCaption.textContent = captionText;
  }

  function activateVoice(contextPrompt) {
    try { sessionStorage.setItem('raven_voice_active', '1'); } catch (e) {}
    syncVoiceUi(true, 'Listening', 'Listening — speak naturally and fields fill automatically.');
    if (window.__ravenLive && typeof window.__ravenLive.startHandsFree === 'function') {
      window.__ravenLive.startHandsFree(contextPrompt || '');
    }
  }

  function deactivateVoice() {
    try { sessionStorage.removeItem('raven_voice_active'); } catch (e) {}
    syncVoiceUi(false);
    if (window.__ravenLive && typeof window.__ravenLive.goQuiet === 'function') {
      window.__ravenLive.goQuiet();
    }
  }

  if (voiceToggle) {
    voiceToggle.addEventListener('click', function () {
      var isLive = voiceToggle.classList.contains('is-live');
      if (isLive) deactivateVoice();
      else activateVoice(state.isStuck ? 'I need help with the highlighted field on my application.' : '');
    });
  }
  if (sideVoiceBtn) sideVoiceBtn.addEventListener('click', function () { activateVoice(); });
  if (quietBtn) quietBtn.addEventListener('click', deactivateVoice);
  if (voiceBarQuiet) voiceBarQuiet.addEventListener('click', deactivateVoice);

  if (rescueTalkBtn) {
    rescueTalkBtn.addEventListener('click', function () {
      var firstErr = state.errors[0];
      var prompt = firstErr
        ? ('I am stuck on the ' + firstErr.field + ' field on the application: ' + firstErr.message)
        : 'I am stuck on the application and need help finishing.';
      activateVoice(prompt);
    });
  }

  /* ---------- Rescue Ticket Modal -> POST /api/rescue-ticket ---------- */
  function openTicketModal() {
    if (!ticketModal) return;
    if (tEmail && !tEmail.value) tEmail.value = inputs.email.value || '';
    if (tPhone && !tPhone.value) tPhone.value = inputs.phone.value || '';
    if (tNote && !tNote.value && state.errors[0]) {
      tNote.value = 'Stuck on ' + state.errors[0].field + ': ' + state.errors[0].message;
    }
    if (tStatus) tStatus.textContent = '';
    ticketModal.hidden = false;
    beacon('rescue_open', { modal: true });
  }
  function closeTicketModal() {
    if (ticketModal) ticketModal.hidden = true;
  }
  if (rescueTicketBtn) rescueTicketBtn.addEventListener('click', openTicketModal);
  if (footerTicketBtn) footerTicketBtn.addEventListener('click', openTicketModal);
  if (tCancel) tCancel.addEventListener('click', closeTicketModal);
  if (tSend) {
    tSend.addEventListener('click', function () {
      tSend.disabled = true;
      tStatus.style.color = '#475569';
      tStatus.textContent = 'Sending ticket to maxim@ravenadv.org...';
      fetch(SIDECAR + '/api/rescue-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refCode: state.refCode || '',
          name: inputs.fullName.value || '',
          email: (tEmail.value || inputs.email.value || '').trim(),
          phone: (tPhone.value || inputs.phone.value || '').trim(),
          pageUrl: location.href,
          stuckField: (state.errors[0] && state.errors[0].field) || state.activeField || '',
          errorMessage: (state.errors[0] && state.errors[0].message) || state.lastSubmitError || '',
          note: (tNote.value || '').trim()
        })
      }).then(function (r) { return r.json(); }).then(function (d) {
        tSend.disabled = false;
        if (d && d.ok) {
          tStatus.style.color = '#0f7a54';
          tStatus.textContent = 'Help ticket sent to Max (' + (d.ticketId || 'Received') + '). We will follow up shortly.';
        } else {
          tStatus.style.color = '#c53030';
          tStatus.textContent = 'Could not send ticket right now. Email maxim@ravenadv.org directly.';
        }
      }).catch(function () {
        tSend.disabled = false;
        tStatus.style.color = '#c53030';
        tStatus.textContent = 'Connection error. Please email maxim@ravenadv.org directly.';
      });
    });
  }

  /* ---------- Handle Live Sidecar Actions (Hands-Free Co-Fill + Voice Sign & Submit) ---------- */
  function handleSidecarAction(payload) {
    if (!payload) return;
    var prefill = payload.prefill || {};
    var filledAny = false;

    Object.keys(prefill).forEach(function (k) {
      if (k === 'name' && prefill.name && !prefill.fullName) {
        if (setFieldValueWithUndo('fullName', prefill.name)) filledAny = true;
      } else if (inputs[k]) {
        if (setFieldValueWithUndo(k, prefill[k])) filledAny = true;
      }
    });

    if (filledAny) {
      syncVoiceUi(true, 'Filling Application', payload.replyText || 'Updated your application live.');
      scheduleAutoSave();
    }

    if (payload.action === 'sign_and_submit') {
      var sigName = payload.signatureName || prefill.signatureName || inputs.fullName.value || 'Authorized Applicant';
      if (inputs.signatureName) inputs.signatureName.value = sigName;
      renderTypedSignatureOnCanvas(sigName);
      if (inputs.consent) inputs.consent.checked = true;
      updateProgress();
      var errs = validateAll();
      if (errs.length === 0) {
        saveApplication(true).then(function (data) {
          finishSubmission(data);
        }).catch(function () {
          showRescuePrompt({ field: 'signature', message: 'Submission hit a temporary error.' });
        });
      } else {
        showRescuePrompt(errs[0]);
      }
      return;
    }

    if (payload.action === 'offer_rescue_ticket') {
      showRescuePrompt({ field: payload.targetField || state.activeField, message: 'We can send a quick help ticket straight to Max.' });
      return;
    }

    if (payload.targetField) {
      spotlightField(payload.targetField, payload.replyText || '');
    }
  }

  /* ---------- Apply Prefill from Voice Handoff (sessionStorage) ---------- */
  function applyStoredPrefill() {
    var raw = null;
    try { raw = sessionStorage.getItem('raven_apply_prefill'); } catch (e) {}
    if (!raw) return;
    try {
      var parsed = JSON.parse(raw);
      var pre = (parsed && parsed.prefill) || parsed || {};
      var filledFirst = '';
      Object.keys(pre).forEach(function (k) {
        var targetKey = k === 'name' ? 'fullName' : k;
        if (inputs[targetKey] && pre[k]) {
          if (setFieldValueWithUndo(targetKey, pre[k]) && !filledFirst) filledFirst = targetKey;
        }
      });
      if (filledFirst) {
        spotlightField(filledFirst, 'Pre-filled by Live Assistant.');
        scheduleAutoSave();
      }
    } catch (e) {}
  }

  /* ---------- Public Bridge for raven-chat.js ---------- */
  window.RavenApply = {
    getFormState: getFormState,
    handleSidecarAction: handleSidecarAction,
    spotlightField: spotlightField,
    syncVoiceUi: syncVoiceUi
  };

  /* ---------- Boot (Strict Quiet-by-Default!) ---------- */
  updateProgress();
  applyStoredPrefill();

  var qs = new URLSearchParams(location.search);
  var resumeTok = qs.get('resume');
  if (resumeTok) restoreFromResumeToken(resumeTok);

  // Strict Quiet-by-Default: ONLY attach voice automatically if sessionStorage.raven_voice_active === '1'
  var voiceWasActive = false;
  try { voiceWasActive = sessionStorage.getItem('raven_voice_active') === '1'; } catch (e) {}
  if (voiceWasActive) {
    syncVoiceUi(true, 'Listening', 'Live Assistant connected — speak naturally to continue.');
    setTimeout(function () {
      if (window.__ravenLive && typeof window.__ravenLive.startHandsFree === 'function') {
        window.__ravenLive.startHandsFree('');
      }
    }, 400);
  } else {
    // Completely quiet by default!
    syncVoiceUi(false);
  }
})();
