/* Raven Advance Talking Receptionist Widget (assets/raven-chat.js)
   Vanilla JS, zero dependencies.
   - Slides up after ~3s once per session (skipped on legal/terms/privacy pages)
   - Never autoplays audio before a user gesture
   - Web Speech API voice input + speechSynthesis replies with typed fallback
   - Guided commercial financing intake + fixed compliant FAQ + stop/opt-out
   - Submits via existing https://app.omniphone.app/funding/contact-lead with Turnstile,
     or hands off pre-filled to /contact if Turnstile is unavailable. */
(function () {
  'use strict';
  if (window.__ravenReceptionistLoaded) return;
  window.__ravenReceptionistLoaded = true;

  var LEAD_ENDPOINT = 'https://app.omniphone.app/funding/contact-lead';
  var TURNSTILE_SITEKEY = '0x4AAAAAAHCiGUukl1nM3Vae';
  var APPLY_URL = 'https://app.omniphone.app/apply-now';
  var CHECKLIST_URL = 'https://ravenadv.biz/assets/ravenadv-funding-readiness-checklist.pdf';
  var PHONE_DISPLAY = '(202) 517-8731';
  var PHONE_TEL = 'tel:+12025178731';
  var EMAIL = 'sales@ravenadv.org';
  var SESSION_DISMISSED_KEY = 'rcReceptionistDismissed';
  var SESSION_SHOWN_KEY = 'rcReceptionistShown';

  var GREETING = "Hi, I'm Raven Advance's virtual assistant — I'm an AI, not a person. How much funding are you looking for today?";

  var BIRD_SVG =
    '<svg viewBox="0 0 200 150" aria-hidden="true" focusable="false">' +
      '<g class="rc-p-tail">' +
        '<path class="rc-bird-tail" d="M57 81 L11 57 C7 55 4 58 5 62 L17 83 Z"/>' +
        '<path class="rc-bird-tail rc-bird-tail2" d="M57 85 L5 75 C2 75 0 78 1 81 L15 92 Z"/>' +
        '<path class="rc-bird-tail" d="M57 89 L3 91 C1 92 0 95 2 97 L17 98 Z"/>' +
      '</g>' +
      '<g class="rc-p-core">' +
        '<path class="rc-bird-wing rc-bird-wingfar" d="M106 64 C94 38 72 20 42 12 C62 32 80 54 94 74 C99 79 105 72 106 64 Z"/>' +
        '<path class="rc-bird-body" d="M50 86 C56 66 86 55 116 57 C140 58 158 67 163 79 C168 91 161 103 145 109 C118 118 76 113 57 100 C50 95 48 91 50 86 Z"/>' +
        '<path class="rc-bird-belly" d="M62 99 C84 110 118 113 140 106 C118 112 84 109 66 103 Z"/>' +
        '<path class="rc-bird-wing" d="M98 68 C82 32 52 8 12 2 C40 26 64 52 80 80 C86 88 96 80 98 68 Z"/>' +
        '<path class="rc-bird-goldedge" d="M98 68 C82 32 52 8 12 2"/>' +
        '<circle class="rc-bird-head" cx="157" cy="58" r="15.5"/>' +
        '<path class="rc-bird-beak" d="M169 50 C180 52 190 58 197 66 C189 69 178 68 170 63 C167 59 166 54 169 50 Z"/>' +
        '<circle class="rc-bird-eye" cx="161" cy="55" r="2.7"/>' +
        '<circle class="rc-bird-eyeshine" cx="162" cy="54" r="0.9"/>' +
      '</g>' +
    '</svg>';

  var MIC_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor" stroke="none"/>' +
      '<path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3"/>' +
    '</svg>';

  var SEND_SVG =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4l17.8-7.5c.8-.35.8-1.45 0-1.8L3.4 3.6c-.66-.29-1.39.2-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .72.73 1.2 1.39.91z"/></svg>';

  var SPEAKER_ON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none"/>' +
      '<path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9.4 9.4 0 0 1 0 13"/>' +
    '</svg>';

  var SPEAKER_OFF_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none"/>' +
      '<line x1="16" y1="9" x2="22" y2="15"/><line x1="22" y1="9" x2="16" y2="15"/>' +
    '</svg>';

  var STEPS = [
    {
      key: 'amount',
      prompt: GREETING,
      chips: ['Under $25k', '$25k–$50k', '$50k–$150k', '$150k–$500k', '$500k+', 'Not sure yet']
    },
    {
      key: 'biz',
      prompt: 'Got it. What type of business do you run?',
      chips: ['Restaurant / food', 'Construction / trades', 'Trucking / logistics', 'Retail / e-commerce', 'Medical / wellness', 'Professional services', 'Other']
    },
    {
      key: 'time',
      prompt: 'How long has your business been operating?',
      chips: ['Under 6 months', '6–12 months', '1–2 years', '2–5 years', '5+ years']
    },
    {
      key: 'rev',
      prompt: 'What is your average monthly revenue? A ballpark is fine.',
      chips: ['Under $10k', '$10k–$25k', '$25k–$50k', '$50k–$100k', '$100k+']
    },
    {
      key: 'use',
      prompt: 'What will you use the funding for?',
      chips: ['Working capital', 'Equipment', 'Payroll / inventory', 'Expansion', 'Commercial real estate', 'Other']
    },
    {
      key: 'name',
      prompt: "Great — what's your full name?",
      chips: null
    },
    {
      key: 'phone',
      prompt: "Thanks, {firstName}. What's the best phone number to reach you?",
      chips: null
    },
    {
      key: 'email',
      prompt: "And what's your best email address?",
      chips: null
    },
    {
      key: 'consent',
      prompt: 'OK to have a Raven Advance funding specialist contact you by phone, text or email about your request?',
      chips: null
    }
  ];

  var STOP_RE = /^(stop|unsubscribe|opt[\s-]*out|cancel|never\s*mind|no\s*thanks?|not\s+interested|don'?t\s+contact(\s+me)?|do\s+not\s+contact(\s+me)?|leave\s+me\s+alone)\b|\b(don'?t\s+contact\s+me|do\s+not\s+contact\s+me|not\s+interested|leave\s+me\s+alone)\b/i;

  /* ---------------- State ---------------- */
  var data = {};
  var stepIndex = 0;
  var started = false;
  var ended = false;
  var speakOn = false;
  var voiceMode = false;
  var recognition = null;
  var listening = false;
  var tsWidgetId = null;
  var tsToken = '';
  var tsFailed = false;
  var greetTimer = null;

  var launcher, greetCard, panel, msgs, chips, input, micBtn, speakerBtn, listenBar, listenText;

  function gaEvent(name, params) {
    try {
      if (typeof window.gtag === 'function') {
        var payload = Object.assign({ page_path: location.pathname }, params || {});
        window.gtag('event', name, payload);
      }
    } catch (e) {}
  }

  function isExcludedPath() {
    var p = (location.pathname || '/').toLowerCase();
    return /^\/(terms|privacy|legal|sms-terms|404)(\.html|\/|$)/.test(p);
  }

  function getSR() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function scrollDown() {
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }

  /* ---------------- Speech Synthesis (never before gesture) ---------------- */
  function stopSpeaking() {
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (e) {}
  }

  function speak(text, onDone) {
    if (!speakOn || !window.speechSynthesis || !text) {
      if (onDone) onDone();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 1.02;
      var doneCalled = false;
      function finish() {
        if (doneCalled) return;
        doneCalled = true;
        if (onDone) onDone();
      }
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
    } catch (e) {
      if (onDone) onDone();
    }
  }

  function setSpeaker(on) {
    speakOn = !!on;
    if (!speakOn) stopSpeaking();
    if (speakerBtn) {
      speakerBtn.setAttribute('aria-pressed', speakOn ? 'true' : 'false');
      speakerBtn.innerHTML = speakOn ? SPEAKER_ON_SVG : SPEAKER_OFF_SVG;
      speakerBtn.title = speakOn ? 'Mute spoken replies' : 'Turn on spoken replies';
    }
  }

  /* ---------------- Speech Recognition ---------------- */
  function stopListening() {
    listening = false;
    if (recognition) {
      try { recognition.stop(); } catch (e) {}
      recognition = null;
    }
    if (micBtn) {
      micBtn.classList.remove('rc-listening');
      micBtn.setAttribute('aria-pressed', 'false');
      micBtn.title = 'Turn microphone on';
    }
    if (listenBar) listenBar.classList.remove('rc-active');
  }

  function addNotice(text) {
    var row = el('div', 'rc-row rc-bot');
    row.appendChild(el('div', 'rc-notice', esc(text)));
    msgs.appendChild(row);
    scrollDown();
  }

  function startListening() {
    if (listening) {
      stopListening();
      return;
    }
    var SR = getSR();
    if (!SR) {
      addNotice("Microphone voice input isn't supported in this browser — you can type or tap an option below.");
      if (input) input.focus();
      return;
    }
    stopSpeaking();
    try {
      recognition = new SR();
    } catch (e) {
      addNotice("Microphone couldn't start here — you can type or tap an option below.");
      if (input) input.focus();
      return;
    }
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    listening = true;
    if (micBtn) {
      micBtn.classList.add('rc-listening');
      micBtn.setAttribute('aria-pressed', 'true');
      micBtn.title = 'Turn microphone off';
    }
    if (listenBar) {
      listenText.textContent = 'Listening… speak your answer';
      listenBar.classList.add('rc-active');
    }

    recognition.onresult = function (ev) {
      var transcript = '';
      for (var i = 0; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) transcript += ev.results[i][0].transcript;
      }
      transcript = transcript.trim();
      stopListening();
      if (transcript) {
        handleUserInput(transcript);
      }
    };
    recognition.onerror = function (ev) {
      var err = ev && ev.error;
      stopListening();
      if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') {
        voiceMode = false;
        addNotice("Microphone permission wasn't granted — no problem, you can type or tap an option below.");
        if (input) input.focus();
      } else if (err === 'no-speech') {
        addNotice("I didn't catch that. Tap the mic to try again, or type below.");
      }
    };
    recognition.onend = function () {
      if (listening) stopListening();
    };
    try {
      recognition.start();
    } catch (e) {
      stopListening();
      addNotice("Microphone isn't available right now — you can type or tap an option below.");
    }
  }

  /* ---------------- Fixed Compliant FAQ ---------------- */
  function matchFaq(text) {
    var t = text.toLowerCase();
    var looksLikeQuestion = /\?/.test(t) || /^(what|who|how|when|where|are you|do you|can you|is raven|tell me)\b/.test(t);
    if (!looksLikeQuestion && !/\b(hours|email|phone|call|broker|lender|rate|apr|interest|guarantee|approved|approval|products|services|offer)\b/.test(t)) {
      return null;
    }
    if (/\b(rate|rates|apr|interest|factor|percent|%|guarantee|guaranteed|odds|chance|approve|approved|approval)\b/.test(t)) {
      return "Terms and eligibility depend on your business profile and underwriting with our funding partners, so I can't quote rates or estimate approval. A Raven Advance funding specialist can walk through options with you once we have a few details.";
    }
    if (/\b(who are you|what is raven|broker|direct lender|lender|about raven|boca raton)\b/.test(t)) {
      return "Raven Advance is a commercial financing broker based in Boca Raton, FL serving businesses nationwide. We work with a network of third-party funding partners — we are not a direct lender — to help business owners compare options.";
    }
    if (/\b(product|products|service|services|offer|options|types of funding|what do you do)\b/.test(t)) {
      return "We help businesses compare working capital, operating capital, equipment financing, commercial real estate and land financing, business credit funding options, and advisor reviews.";
    }
    if (/\b(hour|hours|open|when are you|schedule|available)\b/.test(t)) {
      return "Our team is available Monday through Friday, 9 AM to 6 PM Eastern Time.";
    }
    if (/\b(contact|email|phone|number|call|reach)\b/.test(t)) {
      return "You can email us at " + EMAIL + " or call " + PHONE_DISPLAY + " (Mon–Fri, 9 AM–6 PM ET).";
    }
    if (looksLikeQuestion) {
      return "A Raven Advance funding specialist will be glad to answer that directly. Let's finish a couple quick details so they can follow up.";
    }
    return null;
  }

  /* ---------------- UI Helpers ---------------- */
  function addBotMessage(text, autoListenAfter) {
    var row = el('div', 'rc-row rc-bot');
    row.appendChild(el('div', 'rc-mini', BIRD_SVG));
    row.appendChild(el('div', 'rc-bubble', esc(text)));
    msgs.appendChild(row);
    scrollDown();
    speak(text, function () {
      if (autoListenAfter && voiceMode && !ended && stepIndex < STEPS.length - 1) {
        startListening();
      }
    });
  }

  function addUserMessage(text) {
    var row = el('div', 'rc-row rc-user');
    row.appendChild(el('div', 'rc-bubble', esc(text)));
    msgs.appendChild(row);
    scrollDown();
  }

  function renderChips(list) {
    chips.innerHTML = '';
    if (!list || !list.length || ended) return;
    list.forEach(function (label) {
      var b = el('button', 'rc-chip', esc(label));
      b.type = 'button';
      b.addEventListener('click', function () {
        handleUserInput(label);
      });
      chips.appendChild(b);
    });
  }

  function currentPrompt() {
    var st = STEPS[stepIndex];
    if (!st) return '';
    var firstName = (data.name || '').trim().split(/\s+/)[0] || 'there';
    return st.prompt.replace('{firstName}', firstName);
  }

  function mapMonthlyRevenue(raw) {
    var s = String(raw || '').toLowerCase();
    if (/under.*10|less.*10|\b[0-9]k\b/.test(s)) return 'under_10k';
    if (/10k.*25|15k|20k/.test(s)) return '10k_25k';
    if (/25k.*50|30k|40k/.test(s)) return '25k_50k';
    if (/50k.*100|60k|75k|80k/.test(s)) return '50k_100k';
    if (/100k|200k|500k|million/.test(s)) return '100k_plus';
    return '10k_25k';
  }

  function mapTimeInBusiness(raw) {
    var s = String(raw || '').toLowerCase();
    if (/under.*6|less.*6|new|startup|start-up/.test(s)) return 'under_6_months';
    if (/6.*12|6 to 12|half/.test(s)) return '6_12_months';
    if (/1.*2|1 to 2|one/.test(s)) return '1_2_years';
    if (/2.*5|2 to 5|3|4/.test(s)) return '2_5_years';
    if (/5\+|over 5|more than 5|6|7|8|9|10/.test(s)) return '5_plus_years';
    return '1_2_years';
  }

  function mapNeed(raw) {
    var s = String(raw || '').toLowerCase();
    if (/equip/.test(s)) return 'Equipment financing';
    if (/real estate|property|cre/.test(s)) return 'Commercial real estate';
    if (/land/.test(s)) return 'Land';
    if (/credit/.test(s)) return 'Credit Burst (0% credit funding)';
    return 'Working capital';
  }

  function buildMessageSummary() {
    return [
      'Funding amount: ' + (data.amount || 'Not provided'),
      'Business type: ' + (data.biz || 'Not provided'),
      'Time in business: ' + (data.time || 'Not provided'),
      'Avg monthly revenue: ' + (data.rev || 'Not provided'),
      'Use of funds: ' + (data.use || 'Not provided')
    ].join(' | ');
  }

  function buildContactHandoffUrl() {
    var qs = new URLSearchParams({
      name: data.name || '',
      business: data.biz || '',
      phone: data.phone || '',
      email: data.email || '',
      need: mapNeed(data.use),
      message: buildMessageSummary()
    });
    return '/contact?' + qs.toString();
  }

  function buildMailtoHref() {
    var subj = 'Funding Inquiry from ' + (data.name || 'Website Visitor');
    var body = 'Name: ' + (data.name || '') + '\n' +
      'Phone: ' + (data.phone || '') + '\n' +
      'Email: ' + (data.email || '') + '\n' +
      buildMessageSummary().replace(/ \| /g, '\n');
    return 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
  }

  /* ---------------- Turnstile loader (for consent step) ---------------- */
  function loadTurnstile(container, onStatus) {
    tsToken = '';
    tsFailed = false;
    function renderWidget() {
      try {
        if (!window.turnstile || !container) {
          tsFailed = true;
          if (onStatus) onStatus('failed');
          return;
        }
        container.innerHTML = '';
        tsWidgetId = window.turnstile.render(container, {
          sitekey: TURNSTILE_SITEKEY,
          action: 'contact-lead',
          theme: 'light',
          size: 'compact',
          callback: function (token) {
            tsToken = token || '';
            if (onStatus) onStatus('ready');
          },
          'expired-callback': function () {
            tsToken = '';
          },
          'error-callback': function () {
            tsFailed = true;
            if (onStatus) onStatus('failed');
          }
        });
      } catch (e) {
        tsFailed = true;
        if (onStatus) onStatus('failed');
      }
    }
    if (window.turnstile && typeof window.turnstile.render === 'function') {
      renderWidget();
      return;
    }
    var existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
    if (!existing) {
      var sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.async = true;
      sc.defer = true;
      sc.onload = renderWidget;
      sc.onerror = function () {
        tsFailed = true;
        if (onStatus) onStatus('failed');
      };
      document.head.appendChild(sc);
    } else {
      var tries = 0;
      var poll = setInterval(function () {
        tries++;
        if (window.turnstile && typeof window.turnstile.render === 'function') {
          clearInterval(poll);
          renderWidget();
        } else if (tries > 25) {
          clearInterval(poll);
          tsFailed = true;
          if (onStatus) onStatus('failed');
        }
      }, 200);
    }
  }

  /* ---------------- Consent & Submission ---------------- */
  var consentCheckbox = null;
  var consentSubmitBtn = null;
  var consentErr = null;

  function renderConsentStep() {
    renderChips(null);
    addBotMessage(STEPS[stepIndex].prompt, false);

    var row = el('div', 'rc-row rc-bot');
    row.appendChild(el('div', 'rc-mini', BIRD_SVG));

    var card = el('div', 'rc-consent-card');
    var sum = el('div', '',
      '<b>Review:</b> ' + esc(data.amount) + ' &middot; ' + esc(data.biz) +
      ' &middot; ' + esc(data.time) + ' &middot; ' + esc(data.rev) + '/mo<br>' +
      '<b>Contact:</b> ' + esc(data.name) + ' &middot; ' + esc(data.phone) + ' &middot; ' + esc(data.email));
    card.appendChild(sum);

    var lbl = el('label', 'rc-consent-label');
    consentCheckbox = document.createElement('input');
    consentCheckbox.type = 'checkbox';
    consentCheckbox.checked = false; /* NEVER pre-checked */
    consentCheckbox.id = 'rc-consent-chk';
    lbl.appendChild(consentCheckbox);
    lbl.appendChild(document.createTextNode('Yes, it is OK for a Raven Advance funding specialist to contact me by phone, text, or email about my request.'));
    card.appendChild(lbl);

    var fine = el('p', 'rc-consent-fine',
      'Raven Advance is a commercial financing broker, not a lender. Consent is not a condition of funding; all funding is subject to underwriting. See <a href="/privacy">Privacy Policy</a> &amp; <a href="/sms-terms">SMS Terms</a>.');
    card.appendChild(fine);

    var tsSlot = el('div', 'rc-ts-slot');
    card.appendChild(tsSlot);

    consentErr = el('div', 'rc-consent-err');
    card.appendChild(consentErr);

    var btns = el('div', 'rc-consent-btns');
    consentSubmitBtn = el('button', 'rc-cta rc-cta-primary', 'Yes, submit my request');
    consentSubmitBtn.type = 'button';
    consentSubmitBtn.style.flex = '1 1 160px';
    consentSubmitBtn.addEventListener('click', function () {
      attemptSubmit();
    });

    var noBtn = el('button', 'rc-cta rc-cta-outline', 'No thanks');
    noBtn.type = 'button';
    noBtn.addEventListener('click', function () {
      handleOptOut();
    });

    btns.appendChild(consentSubmitBtn);
    btns.appendChild(noBtn);
    card.appendChild(btns);

    row.appendChild(card);
    msgs.appendChild(row);
    scrollDown();

    loadTurnstile(tsSlot, function (st) {
      if (st === 'ready' && consentErr) {
        consentErr.classList.remove('rc-show');
      }
    });
  }

  function showSuccessActions(method) {
    ended = true;
    renderChips(null);
    gaEvent('receptionist_lead_submitted', { method: method });
    var firstName = (data.name || '').trim().split(/\s+/)[0] || 'there';
    var msg = method === 'api'
      ? "Thank you, " + firstName + "! Your request is in. A Raven Advance funding specialist will reach out during business hours (Mon–Fri, 9 AM–6 PM ET). Meanwhile, here's our free funding readiness checklist and application link."
      : "Thanks, " + firstName + "! Please tap below to finish sending your pre-filled request on our contact page, or use our free checklist and application link.";
    addBotMessage(msg, false);

    var row = el('div', 'rc-row rc-bot');
    row.appendChild(el('div', 'rc-mini', BIRD_SVG));
    var actions = el('div', 'rc-actions');

    if (method === 'handoff') {
      var handoff = el('a', 'rc-cta rc-cta-primary', 'Complete pre-filled contact form');
      handoff.href = buildContactHandoffUrl();
      actions.appendChild(handoff);
    }

    var apply = el('a', 'rc-cta ' + (method === 'api' ? 'rc-cta-primary' : 'rc-cta-secondary'), 'Start the online application');
    apply.href = APPLY_URL;
    apply.target = '_blank';
    apply.rel = 'noopener';
    actions.appendChild(apply);

    var pdf = el('a', 'rc-cta rc-cta-secondary', 'Free Funding Readiness Checklist (PDF)');
    pdf.href = CHECKLIST_URL;
    pdf.target = '_blank';
    pdf.rel = 'noopener';
    actions.appendChild(pdf);

    var call = el('a', 'rc-cta rc-cta-outline', 'Call ' + PHONE_DISPLAY);
    call.href = PHONE_TEL;
    actions.appendChild(call);

    if (method === 'handoff') {
      var mail = el('a', 'rc-cta rc-cta-outline', 'Email ' + EMAIL);
      mail.href = buildMailtoHref();
      actions.appendChild(mail);
    }

    row.appendChild(actions);
    msgs.appendChild(row);
    scrollDown();
  }

  function attemptSubmit() {
    if (ended) return;
    if (!consentCheckbox || !consentCheckbox.checked) {
      if (consentErr) {
        consentErr.textContent = 'Please check the consent box above before submitting.';
        consentErr.classList.add('rc-show');
      }
      return;
    }
    if (consentErr) consentErr.classList.remove('rc-show');

    /* Check Turnstile token; if Turnstile failed or unavailable, hand off pre-filled to /contact */
    var tokenInput = panel.querySelector('input[name="cf-turnstile-response"]');
    var token = tsToken || (tokenInput && tokenInput.value) || '';
    if (!token) {
      if (tsFailed) {
        showSuccessActions('handoff');
        return;
      }
      if (consentErr) {
        consentErr.innerHTML = 'Please complete the quick security check above, or <a href="' + esc(buildContactHandoffUrl()) + '">continue on our contact form</a>.';
        consentErr.classList.add('rc-show');
      }
      return;
    }

    if (consentSubmitBtn) {
      consentSubmitBtn.disabled = true;
      consentSubmitBtn.textContent = 'Sending…';
    }

    var payload = {
      name: data.name || '',
      business: data.biz || '',
      phone: data.phone || '',
      email: data.email || '',
      need: mapNeed(data.use),
      message: buildMessageSummary(),
      monthlyRevenue: mapMonthlyRevenue(data.rev),
      timeInBusiness: mapTimeInBusiness(data.time),
      consent: true,
      sms_opt_in: true,
      sms_consent_version: 'ravenadv-receptionist-2026-12-26',
      page_path: location.pathname,
      source: 'ravenadv.biz talking receptionist',
      turnstile_token: token
    };

    fetch(LEAD_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (!res.ok) throw new Error('status ' + res.status);
      showSuccessActions('api');
    }).catch(function () {
      if (consentSubmitBtn) {
        consentSubmitBtn.disabled = false;
        consentSubmitBtn.textContent = 'Yes, submit my request';
      }
      showSuccessActions('handoff');
    });
  }

  function handleOptOut() {
    stopListening();
    ended = true;
    data = {};
    renderChips(null);
    addBotMessage("No problem at all — I won't submit anything or have anyone contact you. Have a great day!", false);
    try { sessionStorage.setItem(SESSION_DISMISSED_KEY, '1'); } catch (e) {}
    setTimeout(function () {
      if (ended) closePanel();
    }, 2400);
  }

  /* ---------------- Guided Flow Engine ---------------- */
  function handleUserInput(raw) {
    var text = String(raw || '').trim();
    if (!text) return;
    if (input) input.value = '';
    addUserMessage(text);

    if (STOP_RE.test(text)) {
      handleOptOut();
      return;
    }

    if (ended) {
      var faqAfter = matchFaq(text);
      if (faqAfter) {
        addBotMessage(faqAfter, false);
      } else {
        addBotMessage("You can reach a funding specialist at " + EMAIL + " or " + PHONE_DISPLAY + ", or tap the restart button above to start fresh.", false);
      }
      return;
    }

    /* Consent step voice/typed handling */
    if (STEPS[stepIndex] && STEPS[stepIndex].key === 'consent') {
      if (/^(yes|yeah|yep|sure|ok|okay|i agree|submit)\b/i.test(text)) {
        if (consentCheckbox) consentCheckbox.checked = true;
        attemptSubmit();
      } else if (/^(no|nope|nah|decline|don'?t)\b/i.test(text)) {
        handleOptOut();
      } else {
        addBotMessage('Please check the consent box above and tap "Yes, submit my request", or say "No thanks" to stop.', false);
      }
      return;
    }

    /* Check FAQ before consuming as step answer */
    var faq = matchFaq(text);
    if (faq) {
      addBotMessage(faq + ' ' + currentPrompt(), true);
      renderChips(STEPS[stepIndex].chips);
      return;
    }

    var st = STEPS[stepIndex];
    if (st.key === 'phone') {
      var digits = text.replace(/\D/g, '');
      if (digits.length < 7) {
        addBotMessage("Could you share a phone number with at least 7 digits so a specialist can reach you?", true);
        return;
      }
    }
    if (st.key === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
        addBotMessage("That doesn't look like an email address — could you enter your email (like name@company.com)?", true);
        return;
      }
    }

    data[st.key] = text;
    stepIndex++;

    if (stepIndex >= STEPS.length - 1) {
      renderConsentStep();
      return;
    }

    var nextPrompt = currentPrompt();
    renderChips(STEPS[stepIndex].chips);
    addBotMessage(nextPrompt, true);
  }

  /* ---------------- Open / Close / Greeting ---------------- */
  function hideGreeting(markDismissed) {
    if (greetTimer) { clearTimeout(greetTimer); greetTimer = null; }
    if (greetCard) greetCard.classList.remove('rc-open');
    if (markDismissed) {
      try { sessionStorage.setItem(SESSION_DISMISSED_KEY, '1'); } catch (e) {}
    }
    if (launcher && (!panel || !panel.classList.contains('rc-open'))) {
      launcher.classList.remove('rc-hidden');
    }
  }

  function openPanel(mode) {
    /* mode: 'talk' | 'type' | 'launcher' */
    hideGreeting(true);
    if (launcher) launcher.classList.add('rc-hidden');
    panel.classList.add('rc-open');
    gaEvent('receptionist_open', { trigger: mode || 'launcher' });

    if (mode === 'talk') {
      voiceMode = true;
      setSpeaker(true);
      gaEvent('receptionist_start_voice', {});
    }

    if (!started) {
      started = true;
      stepIndex = 0;
      ended = false;
      data = {};
      msgs.innerHTML = '';
      renderChips(STEPS[0].chips);
      addBotMessage(GREETING, mode === 'talk');
    } else if (mode === 'talk') {
      startListening();
    }

    if (mode !== 'talk' && input) {
      setTimeout(function () { input.focus(); }, 60);
    }
  }

  function closePanel() {
    stopListening();
    stopSpeaking();
    panel.classList.remove('rc-open');
    try { sessionStorage.setItem(SESSION_DISMISSED_KEY, '1'); } catch (e) {}
    if (launcher) launcher.classList.remove('rc-hidden');
  }

  function restart() {
    stopListening();
    stopSpeaking();
    started = false;
    ended = false;
    stepIndex = 0;
    data = {};
    tsToken = '';
    tsFailed = false;
    msgs.innerHTML = '';
    chips.innerHTML = '';
    started = true;
    renderChips(STEPS[0].chips);
    addBotMessage(GREETING, false);
    if (input) input.focus();
  }

  function build() {
    /* Small launcher button */
    launcher = el('button', 'rc-launcher');
    launcher.type = 'button';
    launcher.setAttribute('aria-label', 'Open Raven Advance virtual assistant');
    launcher.innerHTML =
      '<span class="rc-launcher-icon">' + BIRD_SVG + '</span>' +
      '<span>Talk to Raven</span>' +
      '<span class="rc-launcher-dot" aria-hidden="true"></span>';
    launcher.addEventListener('click', function () { openPanel('launcher'); });
    document.body.appendChild(launcher);

    /* Slide-up greeting card */
    greetCard = el('aside', 'rc-greet');
    greetCard.setAttribute('role', 'dialog');
    greetCard.setAttribute('aria-label', 'Raven Advance virtual assistant greeting');

    var gHead = el('div', 'rc-greet-head');
    gHead.appendChild(el('div', 'rc-avatar', BIRD_SVG));
    gHead.appendChild(el('div', 'rc-greet-title',
      '<div class="rc-greet-name">Raven &middot; AI Receptionist</div>' +
      '<div class="rc-greet-sub">Raven Advance &middot; Online now</div>'));
    var gClose = el('button', 'rc-head-btn', '&times;');
    gClose.type = 'button';
    gClose.setAttribute('aria-label', 'Dismiss greeting');
    gClose.addEventListener('click', function () { hideGreeting(true); });
    gHead.appendChild(gClose);
    greetCard.appendChild(gHead);

    var gBody = el('div', 'rc-greet-body');
    gBody.appendChild(el('p', 'rc-greet-msg', esc(GREETING)));
    var gActs = el('div', 'rc-greet-actions');

    var talkBtn = el('button', 'rc-greet-btn rc-greet-talk', MIC_SVG + '<span>Talk to me</span>');
    talkBtn.type = 'button';
    talkBtn.addEventListener('click', function () { openPanel('talk'); });

    var typeBtn = el('button', 'rc-greet-btn rc-greet-type', '<span>Type instead</span>');
    typeBtn.type = 'button';
    typeBtn.addEventListener('click', function () { openPanel('type'); });

    gActs.appendChild(talkBtn);
    gActs.appendChild(typeBtn);
    gBody.appendChild(gActs);
    greetCard.appendChild(gBody);
    document.body.appendChild(greetCard);

    /* Main dialog panel */
    panel = el('section', 'rc-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Raven Advance AI Receptionist');

    var head = el('div', 'rc-head');
    head.appendChild(el('div', 'rc-avatar', BIRD_SVG));
    head.appendChild(el('div', 'rc-head-text',
      '<div class="rc-head-name">Raven</div>' +
      '<div class="rc-head-sub">AI Virtual Assistant &middot; Raven Advance</div>'));

    speakerBtn = el('button', 'rc-head-btn');
    speakerBtn.type = 'button';
    speakerBtn.setAttribute('aria-label', 'Toggle spoken replies');
    speakerBtn.setAttribute('aria-pressed', 'false');
    speakerBtn.title = 'Turn on spoken replies';
    speakerBtn.innerHTML = SPEAKER_OFF_SVG;
    speakerBtn.addEventListener('click', function () { setSpeaker(!speakOn); });

    var restartBtn = el('button', 'rc-head-btn', '&#8635;');
    restartBtn.type = 'button';
    restartBtn.title = 'Restart conversation';
    restartBtn.setAttribute('aria-label', 'Restart conversation');
    restartBtn.addEventListener('click', restart);

    var closeBtn = el('button', 'rc-head-btn', '&times;');
    closeBtn.type = 'button';
    closeBtn.title = 'Close assistant';
    closeBtn.setAttribute('aria-label', 'Close assistant');
    closeBtn.addEventListener('click', closePanel);

    head.appendChild(speakerBtn);
    head.appendChild(restartBtn);
    head.appendChild(closeBtn);
    panel.appendChild(head);

    listenBar = el('div', 'rc-listenbar');
    listenBar.setAttribute('role', 'status');
    listenBar.setAttribute('aria-live', 'polite');
    var lLeft = el('span', 'rc-listen-left');
    lLeft.appendChild(el('span', 'rc-pulse-dot'));
    listenText = el('span', '', 'Listening… speak your answer');
    lLeft.appendChild(listenText);
    var lStop = el('button', 'rc-listen-stop', 'Mic off');
    lStop.type = 'button';
    lStop.addEventListener('click', stopListening);
    listenBar.appendChild(lLeft);
    listenBar.appendChild(lStop);
    panel.appendChild(listenBar);

    msgs = el('div', 'rc-msgs');
    msgs.setAttribute('aria-live', 'polite');
    panel.appendChild(msgs);

    chips = el('div', 'rc-chips');
    panel.appendChild(chips);

    var inputRow = el('form', 'rc-inputrow');
    inputRow.addEventListener('submit', function (e) {
      e.preventDefault();
      handleUserInput(input.value);
    });

    micBtn = el('button', 'rc-iconbtn');
    micBtn.type = 'button';
    micBtn.setAttribute('aria-label', 'Toggle microphone');
    micBtn.setAttribute('aria-pressed', 'false');
    micBtn.title = 'Turn microphone on';
    micBtn.innerHTML = MIC_SVG;
    micBtn.addEventListener('click', function () {
      if (!listening) {
        voiceMode = true;
        if (!speakOn) setSpeaker(true);
        gaEvent('receptionist_start_voice', {});
      }
      startListening();
    });

    input = el('input', 'rc-input');
    input.type = 'text';
    input.placeholder = 'Type or tap mic to speak…';
    input.setAttribute('aria-label', 'Message Raven');

    var sendBtn = el('button', 'rc-iconbtn rc-send');
    sendBtn.type = 'submit';
    sendBtn.setAttribute('aria-label', 'Send message');
    sendBtn.innerHTML = SEND_SVG;

    inputRow.appendChild(micBtn);
    inputRow.appendChild(input);
    inputRow.appendChild(sendBtn);
    panel.appendChild(inputRow);
    document.body.appendChild(panel);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (panel.classList.contains('rc-open')) closePanel();
        else if (greetCard.classList.contains('rc-open')) hideGreeting(true);
      }
    });

    /* Auto-popup after ~3s once per session, skipped on legal/terms/privacy pages */
    var alreadyDismissed = false;
    var alreadyShown = false;
    try {
      alreadyDismissed = sessionStorage.getItem(SESSION_DISMISSED_KEY) === '1';
      alreadyShown = sessionStorage.getItem(SESSION_SHOWN_KEY) === '1';
    } catch (e) {}

    if (!isExcludedPath() && !alreadyDismissed && !alreadyShown) {
      greetTimer = setTimeout(function () {
        if (panel.classList.contains('rc-open')) return;
        try { sessionStorage.setItem(SESSION_SHOWN_KEY, '1'); } catch (e) {}
        launcher.classList.add('rc-hidden');
        greetCard.classList.add('rc-open');
      }, 3000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();
