/* Raven Advance Zero-GPU Voice Wave AI Assistant Widget (assets/raven-chat.js)
   - Branded 2D Canvas animated voice wave (~60fps when open, zero GPU/WebGL, respects prefers-reduced-motion)
   - Web Audio AnalyserNode pulses live from AI playback audio AND from visitor microphone while listening
   - Never autoplays audio or opens microphone before a user gesture
   - Guided commercial financing broker intake + fixed broker-safe FAQ + opt-out + consent + Turnstile lead POST
   - Swappable engine hook: window.RAVEN_ASSISTANT_MODE = 'guided' | 'live' (default 'guided')
     with window.RAVEN_ASSISTANT_ENDPOINT for Phase 2 live OmniBrain streaming */
(function () {
  'use strict';
  if (window.__ravenReceptionistLoaded) return;
  window.__ravenReceptionistLoaded = true;

  var LEAD_ENDPOINT = 'https://app.omniphone.app/funding/contact-lead';
  var TURNSTILE_SITEKEY = '0x4AAAAAAHCiGUukl1nM3Vae';
  var APPLY_URL = '/apply';
  var CHECKLIST_URL = 'https://ravenadv.biz/assets/ravenadv-funding-readiness-checklist.pdf';
  var PHONE_DISPLAY = '(202) 517-8731';
  var PHONE_TEL = 'tel:+12025178731';
  var EMAIL = 'sales@ravenadv.org';
  var SESSION_DISMISSED_KEY = 'rcReceptionistDismissed_20261226e';
  var SESSION_SHOWN_KEY = 'rcReceptionistShown_20261226e';

  var ASSET_V = '?v=20261227o';

  /* Dedicated rep (20261227o): randomly assign Max or Alex once, then lock that
     exact rep for the visitor's entire journey (localStorage). Never rotate mid-conversation
     or on a later visit from the same browser. ?persona=max|alex forces one (for checks). */
  var SS_PERSONA = 'rcOmniPersona_v4h';
  var LS_PERSONA_LOCK = 'rcOmniPersonaLock_v1';
  var LS_PERSONA_ROT = 'rcOmniPersonaRot_v4h';
  var PERSONAS = {
    max: { id: 'max', name: 'Max', greeting: 'Hey, this is Max with Raven Advance. How much capital do you need?' },
    alex: { id: 'alex', name: 'Alex', greeting: 'Alex with Raven Advance here. How much could you use?' }
  };
  function pickPersona() {
    var forced = null;
    try { forced = (new URLSearchParams(location.search).get('persona') || '').toLowerCase(); } catch (e) {}
    if (forced === 'max' || forced === 'alex') {
      try { sessionStorage.setItem(SS_PERSONA, forced); } catch (e) {}
      return forced;
    }
    try {
      var locked = localStorage.getItem(LS_PERSONA_LOCK);
      if (locked === 'max' || locked === 'alex') {
        try { sessionStorage.setItem(SS_PERSONA, locked); } catch (e) {}
        return locked;
      }
    } catch (e) {}
    try {
      var saved = sessionStorage.getItem(SS_PERSONA);
      if (saved === 'max' || saved === 'alex') {
        try { localStorage.setItem(LS_PERSONA_LOCK, saved); } catch (e) {}
        return saved;
      }
    } catch (e) {}
    var next = 'max';
    try {
      var buf = new Uint32Array(1);
      if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
      else buf[0] = Math.floor(Math.random() * 2);
      next = (buf[0] % 2 === 0) ? 'max' : 'alex';
    } catch (e) {
      next = Math.random() < 0.5 ? 'max' : 'alex';
    }
    try { localStorage.setItem(LS_PERSONA_LOCK, next); } catch (e) {}
    try { sessionStorage.setItem(SS_PERSONA, next); } catch (e) {}
    return next;
  }
  var PERSONA = PERSONAS[pickPersona()];
  var PERSONA_NAME = PERSONA.name;
  var VOICE_BASE = '/assets/voice/' + PERSONA.id + '/';
  try { document.documentElement.setAttribute('data-omni-persona', PERSONA.id); } catch (e) {}

  /* Phase 2 swappable engine configuration (default: 'guided') */
  if (typeof window.RAVEN_ASSISTANT_MODE === 'undefined') {
    window.RAVEN_ASSISTANT_MODE = 'live';
  }
  if (typeof window.RAVEN_ASSISTANT_ENDPOINT === 'undefined') {
    window.RAVEN_ASSISTANT_ENDPOINT = 'https://voice.ravenadv.biz/api/chat';
  }

  var GREETING = {
    clip: 'greeting',
    text: 'Hi, I’m ' + PERSONA_NAME + ', Raven’s AI assistant. How much working capital are you looking to put to use for your business today?'
  };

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

  /* Guided intake steps — every prompt is pre-recorded (never echoes user input) */
  var STEPS = [
    {
      key: 'amount',
      variants: [GREETING],
      chips: ['Under $25k', '$25k–$50k', '$50k–$150k', '$150k–$500k', '$500k+', 'Not sure yet']
    },
    {
      key: 'biz',
      variants: [
        { clip: 'step-biz-1', text: 'Got it. What kind of business do you run?' },
        { clip: 'step-biz-2', text: 'Got it. What industry are you in?' },
        { clip: 'step-biz-3', text: 'Sounds good. What type of business is it?' }
      ],
      chips: ['Restaurant / food', 'Construction / trades', 'Trucking / logistics', 'Retail / e-commerce', 'Medical / wellness', 'Professional services', 'Other']
    },
    {
      key: 'time',
      variants: [
        { clip: 'step-time-1', text: 'How long have you been in business?' },
        { clip: 'step-time-2', text: 'Roughly how long has the business been open?' },
        { clip: 'step-time-3', text: 'How many years or months have you been operating?' }
      ],
      chips: ['Under 6 months', '6–12 months', '1–2 years', '2–5 years', '5+ years']
    },
    {
      key: 'rev',
      variants: [
        { clip: 'step-rev-1', text: "What's your average monthly revenue? A ballpark is fine." },
        { clip: 'step-rev-2', text: 'About how much does the business bring in per month?' },
        { clip: 'step-rev-3', text: "Roughly what's your monthly revenue?" }
      ],
      chips: ['Under $10k', '$10k–$25k', '$25k–$50k', '$50k–$100k', '$100k+']
    },
    {
      key: 'use',
      variants: [
        { clip: 'step-use-1', text: 'What are you using the capital for?' },
        { clip: 'step-use-2', text: 'How do you plan to put the funds to work?' },
        { clip: 'step-use-3', text: 'Is this for working capital, equipment, expansion, or something else?' }
      ],
      chips: ['Working capital', 'Equipment', 'Payroll / inventory', 'Expansion', 'Commercial real estate', 'Other']
    },
    {
      key: 'name',
      variants: [
        { clip: 'step-name-1', text: "Almost done. What's your full name?" },
        { clip: 'step-name-2', text: "Just a few contact details left. What's your name?" }
      ],
      chips: null
    },
    {
      key: 'phone',
      variants: [
        { clip: 'step-phone-1', text: "What's the best phone number to reach you?" },
        { clip: 'step-phone-2', text: "What phone number should a specialist call you on?" }
      ],
      chips: null
    },
    {
      key: 'email',
      variants: [
        { clip: 'step-email-1', text: "And what's your best email address?" },
        { clip: 'step-email-2', text: "Last detail. What's the best email for you?" }
      ],
      chips: null
    },
    {
      key: 'consent',
      variants: [
        { clip: 'step-consent', text: "Last step. Is it okay for a Raven Advance specialist to contact you by phone, text, or email about this request?" }
      ],
      chips: null
    }
  ];

  var STOP_RE = /^(?:stop|unsubscribe|opt[\s-]*out|cancel|never\s*mind|no\s*thanks?|not\s+interested|don'?t\s+contact(?:\s+me)?|do\s+not\s+contact(?:\s+me)?|leave\s+me\s+alone)\b|\b(?:don'?t\s+contact\s+me|do\s+not\s+contact\s+me|not\s+interested|leave\s+me\s+alone)\b/i;

  function applyPersonaToPage() {
    try {
      var spans = document.querySelectorAll('.omni-help-talk span:not(.omni-eq)');
      for (var i = 0; i < spans.length; i++) {
        if (/Talk to (Omni|Max|Alex|Me)/i.test(spans[i].textContent)) spans[i].textContent = 'Talk to Live Assistant';
      }
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyPersonaToPage);
  else applyPersonaToPage();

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
  var capEyebrow = null, capText = null, capSub = null, capOrb = null, capMicBtn = null, capTypeBtn = null, capLangBtn = null, drawerEl = null;
  var micPermNoticed = false;
  function showMicHintOnce() {
    if (micPermNoticed) return;
    micPermNoticed = true;
    if (capSub) {
      capSub.textContent = lang === 'es' ? 'Micrófono no disponible — toca Escribir para continuar' : 'Mic unavailable — tap Type to message';
      capSub.hidden = false;
    }
  }

  /* Live mode conversation history & session id */
  var liveHistory = [];
  var liveSessionId = 'rw_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
  var liveAbort = null;

  /* Web Audio + Voice Wave state */
  var audioCtx = null;
  var playbackEl = null;
  var playbackSource = null;
  var playbackAnalyser = null;
  var playbackFreqData = null;
  var activeBufferSources = [];
  var streamPlayhead = 0;

  var micStream = null;
  var micSource = null;
  var micAnalyser = null;
  var micFreqData = null;

  var speakSeq = 0;
  var isSpeakingNow = false;
  var lastClipId = null;
  var stageMode = 'idle'; /* 'idle' | 'speaking' | 'listening' | 'thinking' */

  var waveRafId = null;
  var wavePhase = 0;
  var waveEnergy = 0;
  var peakWaveEnergy = 0;
  var framesRendered = 0;
  var reducedMotion = false;
  try {
    reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {}

  var launcher, greetCard, panel, msgs, chips, input, micBtn, speakerBtn, listenBar, listenText;
  var offerCue = null, offerCueTimer = null, offerVisualTimer = null, offerTapSeen = false;
  var omniWasOpened = false, offerGreetPlayedAt = 0, offerGreetPlaying = false;
  var hideOfferCue = function () {}, offerGreetingActive = function () { return false; };
  var waveStage, waveCanvas, waveCtx, stageStatusText, greetStageSlot, panelStageSlot;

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

  function isLiveMode() {
    return window.RAVEN_ASSISTANT_MODE !== 'guided' && typeof window.RAVEN_ASSISTANT_ENDPOINT === 'string' && window.RAVEN_ASSISTANT_ENDPOINT.trim().length > 0;
  }

  /* Strict validators so greetings/small-talk can never pollute Goal or Business */
  var GREETING_NOISE_RE = /^(?:hi|hey|hello|yo|sup|hola|buenas|good (?:morning|afternoon|evening)|test(?:ing)?|can you hear me|hello there|are you there|yes|no|yeah|yep|nope|ok|okay|what|huh|how are you|who are you|talk to|live assistant)\b/i;
  function isValidFundingAmount(v) {
    var s = String(v || '').trim();
    if (!s || s.length > 40) return false;
    if (GREETING_NOISE_RE.test(s) || /\?|hear me/i.test(s)) return false;
    return /\d/.test(s) || /\b(?:thousand|million|grand)\b/i.test(s);
  }
  function isValidBusinessType(v) {
    var s = String(v || '').trim();
    if (s.length < 2 || s.length > 60) return false;
    if (GREETING_NOISE_RE.test(s) || /\?|hear me|talk to|can you|are you/i.test(s)) return false;
    return /[a-zA-Z\u00C0-\u024F]{2}/.test(s);
  }
  function sanitizeFundingFields(obj, isProf) {
    if (!obj || typeof obj !== 'object') return false;
    var changed = false;
    if (obj.amount && !isValidFundingAmount(obj.amount)) { obj.amount = ''; changed = true; }
    if (isProf) {
      if (obj.businessType && !isValidBusinessType(obj.businessType)) { obj.businessType = ''; changed = true; }
      if (changed && !obj.amount && !obj.businessType && obj.situation) { obj.situation = ''; }
    } else {
      if (obj.biz && !isValidBusinessType(obj.biz)) { obj.biz = ''; changed = true; }
      if (changed && !obj.amount && !obj.biz && obj.situation) { obj.situation = ''; }
    }
    return changed;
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

  function pickVariant(step) {
    if (!step || !step.variants || !step.variants.length) return { clip: null, text: '' };
    var idx = Math.floor(Math.random() * step.variants.length);
    return step.variants[idx];
  }

  function setStageStatus(mode) {
    stageMode = mode || 'idle';
    if (callVisible && !callMicMuted) {
      if (stageMode === 'speaking' || stageMode === 'listening' || stageMode === 'thinking') setCallState(stageMode);
    }
    if (!waveStage) return;
    waveStage.classList.toggle('rc-speaking', stageMode === 'speaking');
    waveStage.classList.toggle('rc-listening', stageMode === 'listening');
    waveStage.classList.toggle('rc-thinking', stageMode === 'thinking');
    if (stageStatusText) {
      var tt = (typeof t === 'function') ? t : function (k) { return { speaking: 'Speaking…', listening: 'Listening…', thinking: 'Thinking…', ready: 'Ready' }[k]; };
      if (stageMode === 'speaking') stageStatusText.textContent = tt('speaking');
      else if (stageMode === 'listening') stageStatusText.textContent = tt('listening');
      else if (stageMode === 'thinking') stageStatusText.textContent = tt('thinking');
      else stageStatusText.textContent = tt('ready');
    }
    if (capOrb) {
      capOrb.classList.toggle('rc-speaking', stageMode === 'speaking');
      capOrb.classList.toggle('rc-listening', stageMode === 'listening');
      capOrb.classList.toggle('rc-thinking', stageMode === 'thinking');
    }
    if (capEyebrow) {
      var stLbl = stageMode === 'speaking' ? (lang === 'es' ? 'Hablando' : 'Speaking')
        : stageMode === 'listening' ? (lang === 'es' ? 'Escuchando' : 'Listening')
        : stageMode === 'thinking' ? (lang === 'es' ? 'Pensando' : 'Thinking')
        : (lang === 'es' ? 'Listo' : 'Ready');
      capEyebrow.textContent = (lang === 'es' ? 'Asistente en Vivo · ' : 'Live Assistant · ') + stLbl;
    }
    if (capMicBtn) {
      capMicBtn.classList.toggle('is-live', stageMode === 'listening' || handsFreeActive);
      capMicBtn.setAttribute('aria-pressed', (stageMode === 'listening' || handsFreeActive) ? 'true' : 'false');
    }
    if (reducedMotion) drawWaveFrame(0);
  }

  /* ---------------- Web Audio Graph (Playback + Mic Analyser) ---------------- */
  var liveAudioEl = null;
  var iosAudioUnlocked = false;
  var SILENT_WAV_URI = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

  function ensureLiveAudioEl() {
    if (liveAudioEl) return liveAudioEl;
    liveAudioEl = new Audio();
    liveAudioEl.preload = 'auto';
    liveAudioEl.playsInline = true;
    try { liveAudioEl.setAttribute('playsinline', ''); liveAudioEl.setAttribute('webkit-playsinline', ''); } catch (e) {}
    return liveAudioEl;
  }

  function unlockIosAudio() {
    var ctx = ensureAudioContext();
    if (ctx) {
      try {
        if (ctx.state === 'suspended') ctx.resume().catch(function () {});
        var sb = ctx.createBuffer(1, 1, 22050);
        var ss = ctx.createBufferSource();
        ss.buffer = sb;
        ss.connect(ctx.destination);
        ss.start(0);
      } catch (e) {}
    }
    if (!iosAudioUnlocked) {
      try {
        var elA = ensureLiveAudioEl();
        if (elA.paused) {
          elA.muted = true;
          elA.src = SILENT_WAV_URI;
          var pr = elA.play();
          if (pr && pr.then) {
            pr.then(function () {
              try { elA.pause(); elA.currentTime = 0; elA.muted = false; } catch (e) {}
              iosAudioUnlocked = true;
            }).catch(function () { elA.muted = false; });
          } else {
            elA.muted = false;
            iosAudioUnlocked = true;
          }
        }
      } catch (e) {}
    }
  }

  function ensureAudioContext() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AC();
        playbackAnalyser = audioCtx.createAnalyser();
        playbackAnalyser.fftSize = 128;
        playbackAnalyser.smoothingTimeConstant = 0.76;
        playbackFreqData = new Uint8Array(playbackAnalyser.frequencyBinCount);
        playbackAnalyser.connect(audioCtx.destination);
      } catch (e) {
        audioCtx = null;
        playbackAnalyser = null;
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (e) {}
    }
    return audioCtx;
  }

  function ensurePlaybackElement() {
    if (playbackEl) return playbackEl;
    playbackEl = new Audio();
    playbackEl.preload = 'auto';
    playbackEl.playsInline = true;
    try { playbackEl.setAttribute('playsinline', ''); playbackEl.setAttribute('webkit-playsinline', ''); } catch (e) {}
    /* Plays straight to the speaker. Never routed through createMediaElementSource,
       which goes silent on iOS Safari whenever the AudioContext is suspended. */
    ensureAudioContext();
    return playbackEl;
  }

  function startMicMeter() {
    if (micStream || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (!listening) {
        stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
        return;
      }
      micStream = stream;
      var ctx = ensureAudioContext();
      if (!ctx) return;
      try {
        micAnalyser = ctx.createAnalyser();
        micAnalyser.fftSize = 128;
        micAnalyser.smoothingTimeConstant = 0.72;
        micFreqData = new Uint8Array(micAnalyser.frequencyBinCount);
        micSource = ctx.createMediaStreamSource(stream);
        micSource.connect(micAnalyser);
      } catch (e) {
        micAnalyser = null;
      }
    }).catch(function () {
      /* Permission denied or unavailable; SpeechRecognition handles its own UX */
    });
  }

  function stopMicMeter() {
    if (micSource) {
      try { micSource.disconnect(); } catch (e) {}
      micSource = null;
    }
    micAnalyser = null;
    micFreqData = null;
    if (micStream) {
      micStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      micStream = null;
    }
  }

  /* ---------------- Branded 2D Canvas Voice Wave (~60fps, Zero GPU) ---------------- */
  function resizeWaveCanvas() {
    if (!waveCanvas || !waveStage) return;
    var rect = waveStage.getBoundingClientRect();
    var w = Math.max(180, Math.round(rect.width || 320));
    var h = Math.max(96, Math.round(rect.height || 132));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (waveCanvas.width !== Math.round(w * dpr) || waveCanvas.height !== Math.round(h * dpr)) {
      waveCanvas.width = Math.round(w * dpr);
      waveCanvas.height = Math.round(h * dpr);
    }
  }

  function sampleSpectrum() {
    var activeAnalyser = null;
    var buf = null;
    if (stageMode === 'listening' && micAnalyser && micFreqData) {
      activeAnalyser = micAnalyser;
      buf = micFreqData;
    } else if (stageMode === 'speaking' && playbackAnalyser && playbackFreqData) {
      activeAnalyser = playbackAnalyser;
      buf = playbackFreqData;
    }

    var bins = new Array(33);
    var sum = 0;
    if (activeAnalyser && buf) {
      activeAnalyser.getByteFrequencyData(buf);
      for (var i = 0; i < 33; i++) {
        var distFromCenter = Math.abs(i - 16);
        var freqIdx = Math.min(buf.length - 1, Math.floor(distFromCenter * 1.45) + 1);
        var v = buf[freqIdx] / 255;
        bins[i] = v;
        sum += v;
      }
      var avg = sum / 33;
      /* If audio is playing but Web Audio analyser yields zeros (e.g. muted codec or Safari restriction),
         blend a subtle synthetic speaking envelope so the wave stays alive while audio plays. */
      if (stageMode === 'speaking' && avg < 0.015) {
        for (var k = 0; k < 33; k++) {
          var cEnv = 1 - Math.abs(k - 16) / 18;
          var syn = (0.28 + 0.35 * Math.abs(Math.sin(wavePhase * 3.1 + k * 0.42)) * Math.abs(Math.cos(wavePhase * 1.7 - k * 0.2))) * cEnv;
          bins[k] = syn;
          sum += syn;
        }
        avg = sum / 33;
      }
      return { bins: bins, energy: avg };
    }

    /* Idle / Thinking / Fallback gentle breathing wave */
    var baseAmp = stageMode === 'thinking' ? 0.24 : (stageMode === 'speaking' ? 0.34 : (stageMode === 'listening' ? 0.2 : 0.08));
    var speed = stageMode === 'speaking' ? 3.2 : (stageMode === 'thinking' ? 2.4 : 1.15);
    for (var j = 0; j < 33; j++) {
      var env = Math.max(0.15, 1 - Math.abs(j - 16) / 17.5);
      var val = baseAmp * env * (0.55 + 0.45 * Math.sin(wavePhase * speed + j * 0.38));
      bins[j] = val;
      sum += val;
    }
    return { bins: bins, energy: sum / 33 };
  }

  function drawWaveFrame(dt) {
    if (!waveCanvas || !waveCtx) return;
    resizeWaveCanvas();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = waveCanvas.width / dpr;
    var h = waveCanvas.height / dpr;
    if (w <= 0 || h <= 0) return;

    wavePhase += dt * (stageMode === 'speaking' ? 2.2 : (stageMode === 'listening' ? 1.9 : 1.0));
    var spec = sampleSpectrum();
    waveEnergy = waveEnergy * 0.65 + spec.energy * 0.35;
    if (waveEnergy > peakWaveEnergy) peakWaveEnergy = waveEnergy;
    framesRendered++;

    var ctx = waveCtx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    var cy = h * 0.52;
    var isListen = stageMode === 'listening';
    var primaryRgb = isListen ? '46, 204, 113' : '201, 164, 92';
    var highlightHex = isListen ? '#6ee7b7' : '#f2d99b';
    var accentHex = isListen ? '#2ecc71' : '#c9a45c';

    /* Soft reactive center halo */
    var haloR = Math.min(w, h) * (0.42 + waveEnergy * 0.38);
    var grad = ctx.createRadialGradient(w * 0.5, cy, 4, w * 0.5, cy, haloR);
    grad.addColorStop(0, 'rgba(' + primaryRgb + ', ' + (0.14 + waveEnergy * 0.28).toFixed(3) + ')');
    grad.addColorStop(1, 'rgba(' + primaryRgb + ', 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    /* Subtle center horizon line */
    ctx.strokeStyle = 'rgba(' + primaryRgb + ', 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(w - 16, cy);
    ctx.stroke();

    /* Two layered smooth harmonic sine ribbons */
    for (var layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      var amp = (layer === 0 ? 1 : 0.55) * (6 + waveEnergy * (h * 0.34));
      var freq = layer === 0 ? 0.032 : 0.052;
      var phaseOff = layer === 0 ? wavePhase * 2.2 : -wavePhase * 1.6 + 1.4;
      for (var x = 16; x <= w - 16; x += 4) {
        var nx = (x - 16) / Math.max(1, w - 32);
        var taper = Math.sin(nx * Math.PI);
        var y = cy + Math.sin(x * freq + phaseOff) * amp * taper * taper;
        if (x === 16) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = layer === 0
        ? 'rgba(' + primaryRgb + ', ' + (0.34 + waveEnergy * 0.45).toFixed(3) + ')'
        : 'rgba(250, 246, 238, ' + (0.14 + waveEnergy * 0.25).toFixed(3) + ')';
      ctx.lineWidth = layer === 0 ? 2 : 1.2;
      ctx.stroke();
    }

    /* 33 symmetric studio voice bars */
    var barCount = 33;
    var padX = 24;
    var usableW = Math.max(80, w - padX * 2);
    var stepX = usableW / barCount;
    var barW = Math.max(2.5, Math.min(5, stepX * 0.56));
    var maxBarH = h * 0.56;

    var barGrad = ctx.createLinearGradient(0, cy - maxBarH * 0.5, 0, cy + maxBarH * 0.5);
    barGrad.addColorStop(0, highlightHex);
    barGrad.addColorStop(0.5, accentHex);
    barGrad.addColorStop(1, highlightHex);
    ctx.fillStyle = barGrad;

    for (var b = 0; b < barCount; b++) {
      var centerTaper = 0.28 + 0.72 * Math.sin(((b + 0.5) / barCount) * Math.PI);
      var mag = spec.bins[b] * centerTaper;
      var bh = Math.max(4, Math.min(maxBarH, 4 + mag * maxBarH * 1.15));
      var bx = padX + b * stepX + (stepX - barW) * 0.5;
      var by = cy - bh * 0.5;
      var rad = barW * 0.5;
      ctx.beginPath();
      ctx.moveTo(bx + rad, by);
      ctx.lineTo(bx + barW - rad, by);
      ctx.quadraticCurveTo(bx + barW, by, bx + barW, by + rad);
      ctx.lineTo(bx + barW, by + bh - rad);
      ctx.quadraticCurveTo(bx + barW, by + bh, bx + barW - rad, by + bh);
      ctx.lineTo(bx + rad, by + bh);
      ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - rad);
      ctx.lineTo(bx, by + rad);
      ctx.quadraticCurveTo(bx, by, bx + rad, by);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  var lastFrameTs = 0;
  function startWaveLoop() {
    if (reducedMotion) {
      drawWaveFrame(0);
      return;
    }
    if (waveRafId !== null) return;
    lastFrameTs = performance.now();
    function tick(now) {
      var visible = (panel && panel.classList.contains('rc-open')) || (greetCard && greetCard.classList.contains('rc-open'));
      if (!visible) {
        waveRafId = null;
        return;
      }
      var dt = Math.min(0.05, Math.max(0.004, (now - lastFrameTs) / 1000));
      lastFrameTs = now;
      drawWaveFrame(dt);
      waveRafId = window.requestAnimationFrame(tick);
    }
    waveRafId = window.requestAnimationFrame(tick);
  }

  function stopWaveLoop() {
    if (waveRafId !== null) {
      window.cancelAnimationFrame(waveRafId);
      waveRafId = null;
    }
  }

  function mountStageIn(slot) {
    if (!slot || !waveStage) return;
    if (waveStage.parentNode !== slot) {
      slot.appendChild(waveStage);
    }
    resizeWaveCanvas();
    startWaveLoop();
  }

  /* ---------------- Voice Playback (Guided MP3 + Live Streamed PCM/MP3) ---------------- */
  function stopSpeaking() {
    offerGreetPlaying = false;
    if (typeof stopWavPlayback === 'function') stopWavPlayback();
    speakSeq++;
    isSpeakingNow = false;
    if (liveAbort) {
      try { liveAbort.abort(); } catch (e) {}
      liveAbort = null;
    }
    if (playbackEl) {
      try {
        playbackEl.pause();
        playbackEl.currentTime = 0;
        playbackEl.onended = null;
        playbackEl.onerror = null;
      } catch (e) {}
    }
    if (activeBufferSources.length) {
      activeBufferSources.forEach(function (src) {
        try { src.stop(); } catch (e) {}
      });
      activeBufferSources = [];
    }
    streamPlayhead = 0;
    setStageStatus(listening ? 'listening' : 'idle');
  }

  function speakClip(clipId, onDone) {
    stopSpeaking();
    if (!speakOn || !clipId) {
      if (onDone) onDone();
      return;
    }
    var mySeq = ++speakSeq;
    var url = VOICE_BASE + clipId + '.mp3' + ASSET_V;
    lastClipId = clipId;
    var doneCalled = false;

    function finish() {
      if (doneCalled) return;
      doneCalled = true;
      if (mySeq === speakSeq) {
        isSpeakingNow = false;
        setStageStatus(listening ? 'listening' : 'idle');
      }
      if (mySeq === speakSeq && onDone) onDone();
    }

    isSpeakingNow = true;
    setStageStatus('speaking');
    startWaveLoop();

    try {
      var a = ensurePlaybackElement();
      ensureAudioContext();
      a.onended = finish;
      a.onerror = finish;
      a.src = url;
      try { a.playbackRate = speed; } catch (e) {}
      if (clipId === 'greeting') { try { window.__omniGreetPlayAt = performance.now(); } catch (e) {} }
      var p = a.play();
      if (clipId === 'greeting' && p && typeof p.then === 'function') {
        p.then(function () {
          try {
            window.__omniGreetStartedMs = Math.round(performance.now() - (window.__omniOpenAt || window.__omniGreetPlayAt));
          } catch (e) {}
        }).catch(function () {});
      }
      if (p && typeof p.catch === 'function') {
        p.catch(finish);
      }
    } catch (e) {
      finish();
    }
  }

  /* Queue base64 PCM16 (little-endian mono) into Web Audio AnalyserNode for Phase 2 live mode */
  function enqueuePcm16Base64(b64, sampleRate, mySeq) {
    var ctx = ensureAudioContext();
    if (!ctx || !playbackAnalyser || !b64) return 0;
    try {
      var bin = atob(b64);
      var sampleCount = Math.floor(bin.length / 2);
      if (sampleCount <= 0) return 0;
      var sr = sampleRate || 24000;
      var audioBuf = ctx.createBuffer(1, sampleCount, sr);
      var ch = audioBuf.getChannelData(0);
      for (var i = 0; i < sampleCount; i++) {
        var lo = bin.charCodeAt(i * 2);
        var hi = bin.charCodeAt(i * 2 + 1);
        var s = (hi << 8) | lo;
        if (s >= 0x8000) s -= 0x10000;
        ch[i] = s / 32768;
      }
      var src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(playbackAnalyser);
      var now = ctx.currentTime;
      var startAt = Math.max(now + 0.02, streamPlayhead);
      streamPlayhead = startAt + audioBuf.duration;
      activeBufferSources.push(src);
      src.onended = function () {
        var idx = activeBufferSources.indexOf(src);
        if (idx >= 0) activeBufferSources.splice(idx, 1);
        if (mySeq === speakSeq && activeBufferSources.length === 0) {
          isSpeakingNow = false;
          setStageStatus(listening ? 'listening' : 'idle');
        }
      };
      isSpeakingNow = true;
      setStageStatus('speaking');
      startWaveLoop();
      src.start(startAt);
      return audioBuf.duration;
    } catch (e) {
      return 0;
    }
  }

  function setSpeaker(on) {
    speakOn = !!on;
    if (!speakOn) { if (handsFreeActive) goQuietMode(); else stopSpeaking(); }
    if (speakerBtn) {
      speakerBtn.setAttribute('aria-pressed', speakOn ? 'true' : 'false');
      speakerBtn.innerHTML = speakOn ? SPEAKER_ON_SVG : SPEAKER_OFF_SVG;
      speakerBtn.title = speakOn ? 'Mute voice' : 'Unmute voice';
    }
  }

  /* ---------------- Speech Recognition + Mic Level ---------------- */
  function stopListening() {
    listening = false;
    stopMicMeter();
    if (recognition) {
      recognition.onend = recognition.onerror = recognition.onresult = null;
      try { recognition.stop(); } catch (e) {}
      recognition = null;
    }
    if (micBtn) {
      micBtn.classList.remove('rc-listening');
      micBtn.setAttribute('aria-pressed', 'false');
      micBtn.title = 'Turn microphone on';
    }
    if (listenBar) listenBar.classList.remove('rc-active');
    if (!isSpeakingNow) setStageStatus('idle');
  }

  function addNotice(text) {
    text = complianceGuard(text, lastUserAskedIdentity);
    record('note', text);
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
      showMicHintOnce();
      if (input) input.focus();
      return;
    }
    stopSpeaking();
    try {
      recognition = new SR();
    } catch (e) {
      showMicHintOnce();
      if (input) input.focus();
      return;
    }
    recognition.lang = lang === 'es' ? 'es-US' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    listening = true;
    setStageStatus('listening');
    startWaveLoop();
    startMicMeter();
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
        if (handsFreeActive) goQuietMode();
        voiceMode = false;
        showMicHintOnce();
        if (input) input.focus();
      } else if (err === 'no-speech' && handsFreeActive) {
        setTimeout(function(){if(handsFreeActive && !listening) startVadCapture();},300);
      } else if (err === 'no-speech') {
        addNotice("I didn't catch that. Tap the mic to try again, or type below.");
      }
    };
    recognition.onend = function () {
      if (listening) { stopListening(); if (handsFreeActive) startVadCapture(); }
    };
    try {
      recognition.start();
    } catch (e) {
      stopListening();
      showMicHintOnce();
    }
  }

  /* ---------------- Fixed Broker-Safe FAQ ---------------- */
  function matchFaq(text) {
    var t = text.toLowerCase();
    var looksLikeQuestion = /\?/.test(t) || /^(what|who|how|when|where|are you|do you|can you|is raven|tell me)\b/.test(t);
    if (!looksLikeQuestion && !/\b(hours|email|phone|call|broker|lender|rate|apr|interest|guarantee|approved|approval|products|services|offer)\b/.test(t)) {
      return null;
    }
    if (/\b(rate|rates|apr|interest|factor|percent|%|guarantee|guaranteed|odds|chance|approve|approved|approval)\b/.test(t)) {
      return {
        clip: 'faq-rates',
        text: "Terms and eligibility depend on your profile and underwriting with our funding partners, so I can't quote rates or estimate approval. Share a few details and a specialist can walk you through real options."
      };
    }
    if (/\b(who are you|what is raven|broker|direct lender|lender|about raven|boca raton)\b/.test(t)) {
      return {
        clip: 'faq-about',
        text: "Raven Advance is a business funding advisor in Boca Raton, FL, serving businesses nationwide. We're not a direct lender. We connect business owners with third-party funding partners."
      };
    }
    if (/\b(product|products|service|services|offer|options|types of funding|what do you do)\b/.test(t)) {
      return {
        clip: 'faq-products',
        text: 'We help business owners compare working capital, operating capital, equipment financing, commercial real estate, land financing, and business credit options.'
      };
    }
    if (/\b(hour|hours|open|when are you|schedule|available)\b/.test(t)) {
      return {
        clip: 'faq-hours',
        text: 'Our funding specialists are available Monday through Friday, 9 AM to 6 PM ET.'
      };
    }
    if (/\b(contact|email|phone|number|call|reach)\b/.test(t)) {
      return {
        clip: 'faq-contact',
        text: 'Reach our team at ' + EMAIL + ' or call ' + PHONE_DISPLAY + ' (Mon–Fri, 9 AM–6 PM ET).'
      };
    }
    if (looksLikeQuestion) {
      return {
        clip: 'faq-general',
        text: "A Raven Advance specialist can answer that directly. Let's grab a few quick details so they can follow up."
      };
    }
    return null;
  }

  /* ---------------- UI Helpers ---------------- */
  function addBotMessage(text, clipId, autoListenAfter) {
    text = complianceGuard(text, lastUserAskedIdentity);
    record('bot', text);
    setCaption(text);
    var row = el('div', 'rc-row rc-bot');
    row.appendChild(el('div', 'rc-mini', BIRD_SVG));
    var bubble = el('div', 'rc-bubble', esc(text));
    row.appendChild(bubble);
    msgs.appendChild(row);
    scrollDown();
    if (!clipId && text !== ES_GREETING && text !== GREETING.text && handsFreeActive && !vadBusy && text && text !== '…' && !isSpeakingNow && !ended) sayMissing(text,speakSeq);
    if (clipId) {
      speakClip(clipId, function () {
        if (autoListenAfter && voiceMode && !ended && stepIndex < STEPS.length - 1) {
          if (isLiveMode()) startHandsFreeMode(); else startListening();
        }
      });
    }
    return bubble;
  }

  function addUserMessage(text) {
    record('user', text);
    if (capSub && text) {
      capSub.textContent = text === 'Listening to your voice...' ? 'Listening to your voice…' : ('You: ' + text);
      capSub.hidden = false;
    }
    var row = el('div', 'rc-row rc-user');
    var b = el('div', 'rc-bubble', esc(text));
    row.appendChild(b);
    msgs.appendChild(row);
    scrollDown();
    return b;
  }

  function renderChips(list) {
    chips.innerHTML = '';
    if (lang === 'en' && !flow && !ended && stepIndex < 5 && list === STEPS[stepIndex].chips) return;
    if (!list || !list.length || ended) return;
    list.forEach(function (label) {
      var b = el('button', 'rc-chip', esc(label));
      b.type = 'button';
      b.addEventListener('click', function () {
        stopSpeaking();
        handleUserInput(label);
      });
      chips.appendChild(b);
    });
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
    if (typeof buildLeadSummary === 'function' && transcript.length) return buildLeadSummary();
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
    var v = stepPrompt(STEPS[stepIndex]);
    var nm = firstName();
    var lead = nm ? (lang === 'es' ? 'Gracias, ' + nm + '. ' : 'Thanks, ' + nm + '. ') : '';
    addBotMessage(lead + v.text, v.clip, false);
    leadKind = 'intake';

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
      'Raven Advance is a business funding advisor, not a direct lender. We connect businesses with third-party funding partners. Consent is not a condition of funding; all funding is subject to underwriting. See <a href="/privacy">Privacy Policy</a> &amp; <a href="/sms-terms">SMS Terms</a>.');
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
    var msg = method === 'api'
      ? "You're all set. A Raven Advance specialist will reach out Mon–Fri, 9 AM–6 PM ET. Grab our free readiness checklist below."
      : "Tap the button below to finish sending your pre-filled request on our contact page, or grab the readiness checklist below.";
    addBotMessage(msg, method === 'api' ? 'success-api' : 'success-handoff', false);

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

    var mail = el('a', 'rc-cta rc-cta-outline', 'Email ' + EMAIL);
    mail.href = buildMailtoHref();
    actions.appendChild(mail);

    row.appendChild(actions);
    msgs.appendChild(row);
    scrollDown();
  }

  function attemptSubmit() {
    if (!consentCheckbox || !consentCheckbox.checked) {
      if (consentErr) {
        consentErr.textContent = 'Please check the permission box above before submitting.';
        consentErr.classList.add('rc-show');
      }
      return;
    }
    if (consentErr) consentErr.classList.remove('rc-show');

    var token = tsToken;
    if (!token && window.turnstile && tsWidgetId !== null) {
      try { token = window.turnstile.getResponse(tsWidgetId) || ''; } catch (e) {}
    }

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
      ref_code: getRefCode(),
      readiness_score: data.readinessScore || null,
      rescue_lane: data.rescueLane || '',
      urgency: data.urgency || profile.urgency || '',
      source: 'ravenadv.biz voice wave assistant v4',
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
    if (handsFreeActive) goQuietMode();
    stopListening();
    ended = true;
    data = {};
    renderChips(null);
    addBotMessage("No problem. I won't submit anything or have anyone contact you. Have a great day.", 'opt-out', false);
    try { sessionStorage.setItem(SESSION_DISMISSED_KEY, '1'); } catch (e) {}
    setTimeout(function () {
      if (ended) closePanel();
    }, 3400);
  }

  /* ---------------- Swappable Conversation Engines (Guided vs Live) ---------------- */
  function handleGuidedInput(text) {
    if (ended) {
      var faqAfter = matchFaq(text);
      if (faqAfter) {
        addBotMessage(faqAfter.text, faqAfter.clip, false);
      } else {
        addBotMessage("You can reach a specialist at " + EMAIL + " (Mon–Fri, 9 AM–6 PM ET), or tap restart anytime.", 'faq-after', false);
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
        addBotMessage("Check the permission box above and tap submit, or tell me to stop.", 'val-consent', false);
      }
      return;
    }

    /* Check FAQ before consuming as step answer */
    var faq = matchFaq(text);
    if (faq) {
      addBotMessage(faq.text, faq.clip, true);
      renderChips(stepChips(STEPS[stepIndex]));
      return;
    }

    var st = STEPS[stepIndex];
    if (st.key === 'phone') {
      var digits = text.replace(/\D/g, '');
      if (digits.length < 7) {
        addBotMessage("Drop a phone number with at least 7 digits so a specialist can reach you.", 'val-phone', true);
        return;
      }
    }
    if (st.key === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
        addBotMessage("That doesn't look like an email. Enter one like name@company.com.", 'val-email', true);
        return;
      }
    }

    data[st.key] = text;
    stepIndex++;
    while (stepIndex < 5 && data[STEPS[stepIndex].key]) stepIndex++;
    syncProfile();
    var ack = warmAck(st.key, text);
    if (st.key === 'amount' && !data.urgency && !triageStage) {
      triageStage = 'urgency';
      addBotMessage((ack ? ack + ' ' : '') + (lang === 'es' ? '¿Para cuándo lo necesitas?' : 'When do you need it?'), null, false);
      renderChips(urgencyChips());
      if (isHighAmount(text)) addConsultantOffer('amount');
      return;
    }
    if (st.key === 'biz' && triageStage === 'industry') {
      triageStage = 'done';
      showTailoredPath(ack);
      return;
    }

    if (stepIndex >= STEPS.length - 1) {
      renderConsentStep();
      return;
    }

    var nextV = stepPrompt(STEPS[stepIndex]);
    renderChips(stepChips(STEPS[stepIndex]));
    addBotMessage((ack ? ack + ' ' : '') + nextV.text, nextV.clip, true);
  }

  /* ======================================================================
     Phase B Live Sidecar Engine (https://voice.ravenadv.biz)
     - Real SSE streaming (transcript, meta, sentence, audio WAV, done)
     - Continuous Hands-Free Voice Loop with Web Audio VAD (~1.25s silence)
     - Instant Voice Barge-In (speaking or tapping cancels playback & SSE)
     - Autonomous Co-Browse Actions (open_apply, fill_fields, spotlight_field,
       ready_to_sign, sign_and_submit, offer_rescue_ticket)
     - Fire-and-forget Visit & Funnel Beacons (/api/visit)
     ====================================================================== */
  var SIDECAR_BASE = 'https://voice.ravenadv.biz';
  var wavQueue = [];
  var wavPlaying = false;
  var wavSource = null;
  var handsFreeActive = false;
  var vadStream = null;
  var vadRecorder = null;
  var micAcquirePromise = null;
  var pcmNode = null;
  var pcmSource = null;
  var pcmMute = null;
  var pcmGateOpen = false;
  var preRoll = [];
  var preRollSamples = 0;
  var utterChunks = [];
  var utterSamples = 0;
  var voicedMs = 0;
  var vadRaf = 0;
  var vadCtx = null;
  var vadAnalyser = null;
  var vadData = null;
  var vadSpeechStarted = false;
  var vadSilenceStart = 0;
  var vadBargeFrames = 0;
  var vadBusy = false;

  function getVisitorUid() {
    try {
      var id = localStorage.getItem('raven_visitor_uid');
      if (!id) {
        id = 'v-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem('raven_visitor_uid', id);
      }
      return id;
    } catch (e) { return liveSessionId; }
  }

  function sendVisitBeacon(eventName, meta) {
    try {
      fetch(SIDECAR_BASE + '/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          sessionId: liveSessionId,
          visitorId: getVisitorUid(),
          pagePath: location.pathname || '/',
          referrer: document.referrer || '',
          event: eventName || 'page_view',
          meta: meta || {}
        })
      }).catch(function () {});
    } catch (e) {}
  }

  // Fire page_view beacon once on load
  setTimeout(function () { sendVisitBeacon('page_view', { persona: PERSONA.id }); }, 250);

  function setHandsFreeStatus(label, caption) {
    if (window.RavenApply && typeof window.RavenApply.syncVoiceUi === 'function') {
      window.RavenApply.syncVoiceUi(handsFreeActive, label, caption);
    }
    var pill = document.getElementById('rcLiveStatePill');
    if (pill) pill.textContent = label;
    if (capEyebrow && label) {
      capEyebrow.textContent = (lang === 'es' ? 'Asistente en Vivo · ' : 'Live Assistant · ') + label;
    }
    if (caption) setCaption(caption);
  }

  var voiceEpoch = 0, micPending = false, localSpeech = null, alternateAudio = null, audioWatch, afterVoice = null;
  function continueVoice(seq) {
    if (seq !== speakSeq || vadBusy || wavPlaying || wavQueue.length || isSpeakingNow) return;
    if (afterVoice) { var next = afterVoice; afterVoice = null; next(); return; }
    if (handsFreeActive && speakOn && !ended && !document.hidden) {
      setStageStatus('listening');
      startVadCapture();
    } else setStageStatus('idle');
  }
  function stopWavPlayback() {
    clearTimeout(audioWatch);
    afterVoice = null;
    if (alternateAudio) { alternateAudio.onended = alternateAudio.onerror = null; alternateAudio.pause(); alternateAudio = null; }
    if (localSpeech) { localSpeech.onend = localSpeech.onerror = null; localSpeech = null; try { window.speechSynthesis.cancel(); } catch(e){} }
    wavQueue = [];
    wavPlaying = false;
    wavDecoded = {};
    wavNextIdx = 0;
    wavSeenIdx = {};
    wavStreamOpen = false;
    wavPlayhead = 0;
    wavActiveCount = 0;
    wavSerial = false;
    clearTimeout(wavEndTimer);
    wavSources.forEach(function (s) {
      try { s.onended = null; s.stop(0); } catch (e) {}
      try { s.disconnect(); } catch (e) {}
    });
    wavSources = [];
    if (wavSource) {
      try { wavSource.onended = null; wavSource.stop(0); } catch (e) {}
      try { wavSource.disconnect(); } catch (e) {}
      wavSource = null;
    }
    isSpeakingNow = false;
  }

  function base64ToArrayBuffer(b64) {
    var bin = atob(b64);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  /* Gapless cloned-voice queue.
     Streamed WAV sentences are decoded as soon as they arrive and scheduled back-to-back
     on the ONE shared AudioContext (created/resumed inside the visitor's tap), in sentence
     order, via AudioBufferSourceNode. No <audio> element and no createMediaElementSource,
     so iOS Safari can never route playback into a silenced graph. */
  var wavDecoded = {};
  var wavNextIdx = 0;
  var wavSeenIdx = {};
  var wavStreamOpen = false;
  var wavPlayhead = 0;
  var wavSources = [];
  var wavActiveCount = 0;
  var wavSerial = false;
  var wavEndTimer = null;

  function markStreamOpen() { wavStreamOpen = true; }
  function markStreamClosed(seq) {
    wavStreamOpen = false;
    if (seq === speakSeq) scheduleDecoded(seq);
  }
  function playbackBusy() {
    return wavPlaying || wavActiveCount > 0 || wavQueue.length > 0 || Object.keys(wavDecoded).length > 0;
  }
  function noteSpeaking(text) {
    wavPlaying = isSpeakingNow = true;
    setStageStatus('speaking');
    if (text) setHandsFreeStatus(PERSONA_NAME + ' Speaking', text);
    else setHandsFreeStatus(PERSONA_NAME + ' Speaking', '');
    startWaveLoop();
  }
  function maybeFinishPlayback(mySeq) {
    if (mySeq !== speakSeq) return;
    if (wavActiveCount > 0 || wavQueue.length || Object.keys(wavDecoded).length) return;
    if (wavStreamOpen) return; /* more sentences/audio may still arrive */
    wavPlaying = false;
    isSpeakingNow = false;
    wavPlayhead = 0;
    continueVoice(mySeq);
  }
  function armEndWatch(mySeq) {
    clearTimeout(wavEndTimer);
    var ctx = audioCtx;
    var remainMs = ctx ? Math.max(0, (wavPlayhead - ctx.currentTime) * 1000) : 0;
    wavEndTimer = setTimeout(function () {
      if (mySeq !== speakSeq) return;
      if (wavActiveCount > 0) { armEndWatch(mySeq); return; }
      maybeFinishPlayback(mySeq);
    }, remainMs + 400);
  }

  function decodeWavB64(b64) {
    return new Promise(function (resolve, reject) {
      var ctx = ensureAudioContext();
      if (!ctx) return reject(new Error('no AudioContext'));
      var buf = base64ToArrayBuffer(b64);
      var done = false;
      try {
        var p = ctx.decodeAudioData(buf, function (decoded) { if (!done) { done = true; resolve(decoded); } }, function (err) { if (!done) { done = true; reject(err || new Error('decode failed')); } });
        if (p && typeof p.then === 'function') p.then(function (d) { if (!done) { done = true; resolve(d); } }, function (e) { if (!done) { done = true; reject(e); } });
      } catch (e) { reject(e); }
    });
  }

  /* Voice polish. Pieces arrive separately, sometimes split mid-sentence, a little sharp and at different levels. */
  var voiceBus = null, lastPieceText = '';
  function polishInput(ctx, dest, personaId) {
    var warm = ctx.createBiquadFilter(), soft = ctx.createBiquadFilter(), air = ctx.createBiquadFilter(), even = ctx.createDynamicsCompressor();
    warm.type = 'lowshelf'; warm.frequency.value = 220; warm.gain.value = 1.5;
    soft.type = 'peaking'; soft.frequency.value = 2600; soft.Q.value = 0.6; soft.gain.value = personaId === 'alex' ? -6 : -4;
    air.type = 'highshelf'; air.frequency.value = 7000; air.gain.value = -3;
    even.threshold.value = -22; even.knee.value = 12; even.ratio.value = 2; even.attack.value = 0.01; even.release.value = 0.2;
    warm.connect(soft); soft.connect(air); air.connect(even); even.connect(dest);
    return warm;
  }
  /* A little quicker at the same pitch: overlapping 30 ms windows, each lined up with the one before it */
  var PACE = 1.08;
  function quicken(ctx, buffer, rate) {
    try {
      var x = buffer.getChannelData(0), sr = buffer.sampleRate, hop = Math.round(sr * 0.015), win = hop * 2, seek = Math.round(sr * 0.008);
      if (!(rate > 1) || x.length < win * 4) return buffer;
      var y = new Float32Array(Math.ceil(x.length / rate) + win), out = 0, pos = 0, i;
      for (i = 0; i < hop; i++) y[i] = x[i];
      for (var k = 0; ; k++) {
        /* x[pos + hop ...] is what would naturally come next */
        var want = pos + hop, near = Math.round((k + 1) * hop * rate), best = near, score = -Infinity;
        if (near + seek + win >= x.length || want + hop >= x.length) break;
        for (var c = Math.max(0, near - seek); c <= near + seek; c += 2) {
          var dot = 0, pow = 1e-9;
          for (i = 0; i < hop; i += 3) { dot += x[want + i] * x[c + i]; pow += x[c + i] * x[c + i]; }
          dot /= Math.sqrt(pow);
          if (dot > score) { score = dot; best = c; }
        }
        out += hop;
        for (i = 0; i < hop; i++) { var w = 0.5 - 0.5 * Math.cos(Math.PI * i / hop); y[out + i] = x[want + i] * (1 - w) + x[best + i] * w; }
        pos = best;
      }
      out += hop;
      for (i = pos + hop; i < x.length && out < y.length; i++) y[out++] = x[i];
      var b = ctx.createBuffer(1, out, sr);
      b.getChannelData(0).set(y.subarray(0, out));
      return b;
    } catch (e) { return buffer; }
  }
  /* Where the speech starts and ends, and the gain that brings it to one level */
  function measurePiece(buffer) {
    var d = buffer.getChannelData(0), rate = buffer.sampleRate, n = d.length, a = 0, b = n - 1, sum = 0, count = 0;
    while (a < n && Math.abs(d[a]) < 0.012) a++;
    while (b > a && Math.abs(d[b]) < 0.012) b--;
    for (var i = a; i <= b; i++) { if (Math.abs(d[i]) > 0.01) { sum += d[i] * d[i]; count++; } }
    a = Math.max(0, a - Math.round(rate * 0.025)); b = Math.min(n, b + Math.round(rate * 0.045));
    if (!count || b - a < rate * 0.05) return { from: 0, length: buffer.duration, gain: 1 };
    return { from: a / rate, length: (b - a) / rate, gain: Math.min(2, Math.max(0.35, 0.1 / Math.sqrt(sum / count))) };
  }
  /* A breath between sentences, a beat at a comma, nothing when one sentence was cut in two */
  function pauseAfter(text) {
    text = String(text || '').trim();
    if (!text) return 0.1;
    if (/[.!?]["'\u2019\u201d)]*$/.test(text)) return 0.24;
    if (/[,;:\u2013\u2014-]$/.test(text)) return 0.1;
    return 0;
  }

  function scheduleDecoded(mySeq) {
    if (mySeq !== speakSeq || wavSerial) return;
    var ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    if (!ctx || ctx.state !== 'running') {
      /* Context not running (e.g. not yet unlocked): use the serial <audio>/device fallback */
      Object.keys(wavDecoded).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) {
        if (wavDecoded[k].ready) { wavQueue.push(wavDecoded[k]); delete wavDecoded[k]; }
      });
      if (wavQueue.length && !wavPlaying) pumpWavQueue(mySeq);
      return;
    }
    for (;;) {
      /* Skip sentence indexes that never produced audio once the stream is closed */
      if (!wavDecoded[wavNextIdx] && !wavStreamOpen) {
        var pendingIdx = Object.keys(wavDecoded).map(Number).filter(function (n) { return n >= wavNextIdx; });
        if (!pendingIdx.length) break;
        wavNextIdx = Math.min.apply(null, pendingIdx);
      }
      var item = wavDecoded[wavNextIdx];
      if (!item) break;
      if (!item.ready) break; /* still decoding: keep sentence order */
      delete wavDecoded[wavNextIdx];
      wavNextIdx++;
      if (item.buffer) {
        try {
          var src = ctx.createBufferSource();
          item.buffer = quicken(ctx, item.buffer, PACE);
          src.buffer = item.buffer;
          try { src.playbackRate.value = speed || 1; } catch (e) {}
          if (!voiceBus) voiceBus = polishInput(ctx, playbackAnalyser || ctx.destination, PERSONA.id);
          var piece = measurePiece(item.buffer), level = ctx.createGain();
          src.connect(level); level.connect(voiceBus);
          var startAt = Math.max(ctx.currentTime + 0.03, wavPlayhead ? wavPlayhead + pauseAfter(lastPieceText) : 0);
          var dur = piece.length / (speed || 1);
          lastPieceText = item.text;
          level.gain.setValueAtTime(0, startAt);
          level.gain.linearRampToValueAtTime(piece.gain, startAt + 0.012);
          level.gain.setValueAtTime(piece.gain, Math.max(startAt + 0.012, startAt + dur - 0.025));
          level.gain.linearRampToValueAtTime(0, startAt + dur);
          wavPlayhead = startAt + dur;
          wavActiveCount++;
          wavSources.push(src);
          noteSpeaking(item.text);
          src.onended = function () {
            var ix = wavSources.indexOf(src);
            if (ix >= 0) wavSources.splice(ix, 1);
            if (mySeq !== speakSeq) return;
            wavActiveCount = Math.max(0, wavActiveCount - 1);
            if (wavActiveCount === 0) {
              if (wavQueue.length) { wavPlaying = false; pumpWavQueue(mySeq); return; }
              scheduleDecoded(mySeq); maybeFinishPlayback(mySeq);
            }
          };
          src.start(startAt, piece.from, piece.length);
          armEndWatch(mySeq);
          continue;
        } catch (e) { /* fall through to serial fallback */ }
      }
      /* Could not schedule: play this item through the serial fallback path */
      wavQueue.push(item);
      wavSerial = true;
      break;
    }
    if (wavSerial && wavActiveCount === 0) { wavSerial = false; wavPlaying = false; pumpWavQueue(mySeq); return; }
    if (wavActiveCount === 0 && !wavQueue.length) maybeFinishPlayback(mySeq);
  }

  /* Serial fallback (HTML audio element, then device voice) for chunks Web Audio cannot play */
  function pumpWavQueue(mySeq) {
    if (mySeq !== speakSeq || wavPlaying || wavActiveCount > 0) return;
    wavQueue.sort(function(a,b){ return a.index-b.index; });
    var next = wavQueue.shift();
    if (!next) {
      if (Object.keys(wavDecoded).length) { scheduleDecoded(mySeq); return; }
      wavPlaying = false;
      maybeFinishPlayback(mySeq);
      return;
    }
    wavPlaying = isSpeakingNow = true;
    setStageStatus('speaking');
    setHandsFreeStatus(PERSONA_NAME + ' Speaking', next.text || '');
    var done = false, usingBackup = false;
    function finish() {
      if (done || mySeq !== speakSeq) return;
      done = true;
      clearTimeout(audioWatch);
      localSpeech = alternateAudio = wavSource = null;
      wavPlaying = false;
      if (wavQueue.length) { pumpWavQueue(mySeq); return; }
      if (Object.keys(wavDecoded).length) { scheduleDecoded(mySeq); return; }
      maybeFinishPlayback(mySeq);
    }
    function deviceVoice() {
      if (done || usingBackup || mySeq !== speakSeq) return;
      usingBackup = true;
      clearTimeout(audioWatch);
      if (alternateAudio) { alternateAudio.onerror = null; alternateAudio.pause(); alternateAudio = null; }
      try {
        if (!next.text || !window.speechSynthesis) throw Error();
        var u = localSpeech = new SpeechSynthesisUtterance(next.text);
        u.lang = lang === 'es' ? 'es-US' : 'en-US';
        var voices = speechSynthesis.getVoices().filter(function(v){return v.localService && v.lang.slice(0,2) === u.lang.slice(0,2);});
        /* The first installed voice is often the most robotic one. Prefer a natural one when the device has it. */
        if (voices.length) u.voice = voices.filter(function(v){ return /natural|neural|premium|enhanced|siri|google/i.test(v.name); })[0]
          || voices.filter(function(v){ return /samantha|aaron|mark|daniel/i.test(v.name); })[0] || voices[0];
        u.rate = speed || 1;
        u.onend = finish;
        u.onerror = function(){ if(mySeq === speakSeq) addNotice('Audio unavailable. Tap Type to view the conversation.'); finish(); };
        setHandsFreeStatus('Device voice',next.text);
        audioWatch = setTimeout(function(){ if (localSpeech === u) { u.onerror = u.onend = null; speechSynthesis.cancel(); finish(); } },Math.max(8000,next.text.length*130));
        speechSynthesis.speak(u);
      } catch(e) { finish(); }
    }
    if (!next.audioBase64 && !next.buffer) { deviceVoice(); return; }
    function htmlAudio() {
      if (done || usingBackup || mySeq !== speakSeq || alternateAudio) return;
      if (!next.audioBase64) { deviceVoice(); return; }
      try {
        var a = alternateAudio = ensureLiveAudioEl();
        a.muted = false;
        a.onended = finish; a.onerror = deviceVoice;
        a.onplaying = function(){ clearTimeout(audioWatch); };
        a.src = 'data:' + (next.mimeType || 'audio/wav') + ';base64,' + next.audioBase64;
        clearTimeout(audioWatch);
        audioWatch = setTimeout(deviceVoice, 4500);
        var pr = a.play();
        if (pr && pr.catch) pr.catch(deviceVoice);
      } catch(e){ deviceVoice(); }
    }
    try {
      var ctx = ensureAudioContext();
      if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      if (!ctx) return htmlAudio();
      var playBuf = function (buf) {
        if (done || usingBackup || alternateAudio || mySeq !== speakSeq) return;
        try {
          clearTimeout(audioWatch);
          var src = wavSource = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(playbackAnalyser || ctx.destination);
          src.onended = finish;
          src.start(0);
          audioWatch = setTimeout(function(){ if (wavSource === src) { src.onended=null; try{src.stop();}catch(e){} finish(); } },buf.duration*1000+2000);
        } catch(e){ htmlAudio(); }
      };
      if (next.buffer) { playBuf(next.buffer); return; }
      audioWatch = setTimeout(htmlAudio,3000);
      decodeWavB64(next.audioBase64).then(playBuf, htmlAudio);
    } catch(e){ htmlAudio(); }
  }
  function sayMissing(text,seq) {
    if (!text || !handsFreeActive || !speakOn || seq !== speakSeq) return;
    /* Last resort only: the sidecar returned no cloned-voice audio for this text */
    wavQueue.push({index:100000 + wavQueue.length, text:text});
    if (wavActiveCount > 0) return;
    pumpWavQueue(seq);
  }
  function enqueueWavBase64(b64, index, mimeType, mySeq, text) {
    if (!b64 || !speakOn || mySeq !== speakSeq) return;
    var idx = typeof index === 'number' ? index : wavNextIdx + Object.keys(wavDecoded).length;
    wavSeenIdx[idx] = true;
    var item = { audioBase64: b64, index: idx, mimeType: mimeType || 'audio/wav', text: text || '', buffer: null };
    wavDecoded[idx] = item;
    decodeWavB64(b64).then(function (buf) {
      if (mySeq !== speakSeq) return;
      item.buffer = buf;
      item.ready = true;
      scheduleDecoded(mySeq);
    }, function () {
      if (mySeq !== speakSeq) return;
      item.ready = true;
      item.failed = true;
      /* Let the serial path try the HTML audio element / device voice for this chunk */
      delete wavDecoded[idx];
      wavQueue.push(item);
      if (wavActiveCount === 0 && !wavPlaying) pumpWavQueue(mySeq);
    });
  }

  document.addEventListener('visibilitychange',function(){
    if (document.hidden && handsFreeActive) goQuietMode();
  });
  window.addEventListener('pagehide',function(){ if(handsFreeActive) goQuietMode(); });
  function micStreamLive() {
    return !!(vadStream && vadStream.getTracks && vadStream.getTracks().some(function (t) { return t.readyState === 'live'; }));
  }

  /* Ask for the mic. Called synchronously from the visitor's tap so iOS Safari
     treats it as user-initiated. The stream is kept open across turns. */
  function acquirePersistentMic() {
    if (micStreamLive()) return Promise.resolve(vadStream);
    if (micAcquirePromise) return micAcquirePromise;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('no getUserMedia'));
    var epoch = voiceEpoch;
    micPending = true;
    var gum = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    gum = Promise.race([gum, new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error('mic timeout')); }, 12000);
    })]);
    micAcquirePromise = gum
      .then(function (stream) {
        micAcquirePromise = null;
        micPending = false;
        if (!handsFreeActive || epoch !== voiceEpoch) {
          stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
          return null;
        }
        vadStream = stream;
        if (callMicMuted) stream.getAudioTracks().forEach(function (t) { t.enabled = false; });
        stream.getAudioTracks().forEach(function (t) {
          t.onended = function () {
            if (vadStream === stream) vadStream = null;
            if (handsFreeActive) setHandsFreeStatus('Mic off', 'Microphone turned off. Tap Tap to speak to turn it back on.');
            sendVisitBeacon('mic_ended', {});
          };
        });
        sendVisitBeacon('mic_ok', {});
        return stream;
      }, function (err) {
        micAcquirePromise = null;
        micPending = false;
        sendVisitBeacon('mic_error', { name: (err && err.name) || 'error' });
        throw err;
      });
    return micAcquirePromise;
  }

  function stopHandsFreeVad() {
    pcmGateOpen = false;
    resetUtterance();
    if (vadRaf) { cancelAnimationFrame(vadRaf); vadRaf = 0; }
    vadSpeechStarted = false;
    vadSilenceStart = 0;
    vadBargeFrames = 0;
    if (vadRecorder && vadRecorder.state !== 'inactive') {
      try { vadRecorder.onstop = null; vadRecorder.stop(); } catch (e) {}
    }
    vadRecorder = null;
    if (pcmNode) {
      try { pcmNode.onaudioprocess = null; pcmNode.disconnect(); } catch (e) {}
      pcmNode = null;
    }
    if (pcmMute) { try { pcmMute.disconnect(); } catch (e) {} pcmMute = null; }
    if (pcmSource) { try { pcmSource.disconnect(); } catch (e) {} pcmSource = null; }
    if (vadStream) {
      try { vadStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      vadStream = null;
    }
    /* vadCtx is the shared playback AudioContext: never close it here */
    vadAnalyser = null;
    vadData = null;
  }

  function resetUtterance() {
    utterChunks = [];
    utterSamples = 0;
    voicedMs = 0;
    vadSpeechStarted = false;
    vadSilenceStart = 0;
  }

  function pushPreRoll(chunk) {
    preRoll.push(chunk);
    preRollSamples += chunk.length;
    var maxSamples = Math.floor((audioCtx ? audioCtx.sampleRate : 48000) * 0.3);
    while (preRoll.length > 1 && preRollSamples - preRoll[0].length >= maxSamples) {
      preRollSamples -= preRoll.shift().length;
    }
  }

  function encodeWavBlob(chunks, sampleRate) {
    var total = 0, i, j;
    for (i = 0; i < chunks.length; i++) total += chunks[i].length;
    var buf = new ArrayBuffer(44 + total * 2);
    var view = new DataView(buf);
    function str(off, s) { for (var k = 0; k < s.length; k++) view.setUint8(off + k, s.charCodeAt(k)); }
    str(0, 'RIFF'); view.setUint32(4, 36 + total * 2, true); str(8, 'WAVE');
    str(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    str(36, 'data'); view.setUint32(40, total * 2, true);
    var off = 44;
    for (i = 0; i < chunks.length; i++) {
      var c = chunks[i];
      for (j = 0; j < c.length; j++, off += 2) {
        var s = Math.max(-1, Math.min(1, c[j]));
        view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      }
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  function finishUtterance() {
    var chunks = utterChunks;
    var voiced = voicedMs;
    var rate = audioCtx ? audioCtx.sampleRate : 48000;
    resetUtterance();
    preRoll = [];
    preRollSamples = 0;
    if (!handsFreeActive || voiced < 200) return; /* too short: cough/click, keep listening */
    pcmGateOpen = false; /* pause capture while the assistant thinks and answers */
    try {
      var blob = encodeWavBlob(chunks, rate);
      if (blob.size > 400) handleLiveInput('', blob, 'audio/wav');
      else pcmGateOpen = true;
    } catch (e) { pcmGateOpen = true; }
  }

  /* The quietest frame of the last ~8 s is the room. Steady noise (truck, kitchen, fan) raises the level a
     visitor has to beat, so a turn can still end. */
  var roomFrames = [];
  function speechLevel(rms) {
    roomFrames.push(rms);
    if (roomFrames.length > 100) roomFrames.shift();
    if (roomFrames.length < 6) return 0.02;
    return Math.min(0.05, Math.max(0.011, Math.min.apply(null, roomFrames) * 1.8));
  }

  /* PCM capture callback: ~85ms frames. Gates (does not tear down) while the assistant speaks. */
  function onPcmFrame(input) {
    if (!handsFreeActive || !pcmNode) return;
    var chunk = new Float32Array(input.length);
    chunk.set(input);
    var sum = 0;
    for (var i = 0; i < chunk.length; i++) sum += chunk[i] * chunk[i];
    var rms = Math.sqrt(sum / chunk.length);
    var frameMs = chunk.length / (audioCtx ? audioCtx.sampleRate : 48000) * 1000;
    var now = performance.now();

    if (callMicMuted) { resetUtterance(); preRoll = []; preRollSamples = 0; vadBargeFrames = 0; return; }
    var startLevel = speechLevel(rms);

    var assistantBusy = isSpeakingNow || wavPlaying || wavActiveCount > 0 || playbackBusy() || vadBusy;
    if (assistantBusy) {
      /* Barge-in: sustained visitor speech while the assistant talks */
      if ((isSpeakingNow || wavPlaying || wavActiveCount > 0) && !vadBusy && rms > Math.max(0.036, startLevel * 1.5)) {
        vadBargeFrames += 1;
        if (vadBargeFrames >= 4) {
          vadBargeFrames = 0;
          stopSpeaking();
          stopWavPlayback();
          if (liveAbort) { try { liveAbort.abort(); } catch (e) {} liveAbort = null; }
          vadBusy = false;
          pcmGateOpen = true;
          resetUtterance();
          vadSpeechStarted = true;
          utterChunks = preRoll.slice();
          utterChunks.push(chunk);
          voicedMs = frameMs;
          setStageStatus('listening');
          setHandsFreeStatus('Listening', 'Listening — go ahead.');
          preRoll = [];
          preRollSamples = 0;
          return;
        }
      } else {
        vadBargeFrames = 0;
      }
      pushPreRoll(chunk);
      return;
    }

    if (!pcmGateOpen) { pushPreRoll(chunk); return; }

    if (!vadSpeechStarted) {
      pushPreRoll(chunk);
      if (rms > startLevel) {
        vadSpeechStarted = true;
        utterChunks = preRoll.slice();
        utterSamples = preRollSamples;
        preRoll = [];
        preRollSamples = 0;
        voicedMs = frameMs;
        vadSilenceStart = 0;
      }
      return;
    }

    utterChunks.push(chunk);
    utterSamples += chunk.length;
    if (rms > startLevel) {
      voicedMs += frameMs;
      vadSilenceStart = 0;
    } else {
      if (!vadSilenceStart) vadSilenceStart = now;
      else if (now - vadSilenceStart > 850) { finishUtterance(); return; }
    }
    var maxSamples = (audioCtx ? audioCtx.sampleRate : 48000) * 20;
    if (utterSamples > maxSamples) finishUtterance();
  }

  function setupPcmCapture(stream) {
    var ctx = ensureAudioContext();
    if (!ctx) return false;
    if (pcmNode && pcmSource && micStreamLive()) return true;
    if (pcmNode) { try { pcmNode.onaudioprocess = null; pcmNode.disconnect(); } catch (e) {} pcmNode = null; }
    if (pcmSource) { try { pcmSource.disconnect(); } catch (e) {} pcmSource = null; }
    if (pcmMute) { try { pcmMute.disconnect(); } catch (e) {} pcmMute = null; }
    try {
      pcmSource = ctx.createMediaStreamSource(stream);
      vadAnalyser = ctx.createAnalyser();
      vadAnalyser.fftSize = 1024;
      pcmSource.connect(vadAnalyser);
      vadData = new Uint8Array(vadAnalyser.fftSize);
      if (!ctx.createScriptProcessor) return false;
      pcmNode = ctx.createScriptProcessor(4096, 1, 1);
      pcmNode.onaudioprocess = function (ev) {
        try { onPcmFrame(ev.inputBuffer.getChannelData(0)); } catch (e) {}
      };
      pcmMute = ctx.createGain();
      pcmMute.gain.value = 0; /* never play the mic back through the speaker */
      pcmSource.connect(pcmNode);
      pcmNode.connect(pcmMute);
      pcmMute.connect(ctx.destination);
      return true;
    } catch (e) {
      pcmNode = null;
      return false;
    }
  }

  function startVadCapture() {
    if (!handsFreeActive) return;
    if (vadBusy || isSpeakingNow || wavPlaying || wavActiveCount > 0) {
      setHandsFreeStatus('One moment', 'Tap Tap to speak again in a second.');
      return;
    }
    if (document.hidden || ended) return;
    listening = false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      /* Never fall back to browser speech-to-text: that turns the call into a text chat. */
      setCallState('listening');
      setHandsFreeStatus('Mic unavailable', 'Microphone unavailable. Tap to try again, or use Show transcript.');
      return;
    }
    var beginWithStream = function (stream) {
      if (!stream || !handsFreeActive) return;
      var ctx = ensureAudioContext();
      if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      var ok = setupPcmCapture(stream);
      if (!ok) {
        /* PCM capture failed. Stay in the live call and ask for another tap.
           Do not start webkitSpeechRecognition, which only writes text into the chat. */
        setCallState('listening');
        setHandsFreeStatus('Tap to retry', 'Tap the microphone to start the live call.');
        return;
      }
      resetUtterance();
      vadBargeFrames = 0;
      pcmGateOpen = true;
      setStageStatus(isSpeakingNow ? 'speaking' : 'listening');
      setHandsFreeStatus('Listening', 'Mic is on — go ahead, I can hear you.');
    };
    if (micStreamLive()) {
      beginWithStream(vadStream);
    } else {
      setHandsFreeStatus('Requesting mic', 'Allow microphone access so I can hear you.');
      if (micPending && micAcquirePromise) {
        setHandsFreeStatus('Requesting mic', 'Allow microphone access so I can hear you.');
        micAcquirePromise.then(beginWithStream).catch(function () {
          if (!handsFreeActive) return;
          setCallState('connecting');
          setHandsFreeStatus('Mic unavailable', 'Microphone is blocked. Allow mic access for this site, then tap Tap to speak.');
        });
        return;
      }
      acquirePersistentMic().then(beginWithStream).catch(function () {
        if (!handsFreeActive) return;
        setCallState('connecting');
        setHandsFreeStatus('Mic unavailable','Microphone is blocked. Allow mic access for this site, then tap Tap to speak. You can also switch to text.');
      });
    }
  }

  function primeCapture() {
    /* One shared AudioContext for playback + mic capture, unlocked inside the tap */
    ensureAudioContext();
  }
  /* Dedicated live voice-call screen. Phone-call layout, transcript hidden by default. */
  var callEl = null, callOrb = null, callStateEl = null, callNameEl = null, callCaptionEl = null;
  var callMuteBtn = null, callInterruptBtn = null, callTranscript = null, callTranscriptOpen = false;
  var callMicMuted = false, callState = 'connecting', callVisible = false;

  function setCallState(state) {
    callState = state || 'connecting';
    if (!callEl) return;
    callEl.setAttribute('data-state', callState);
    var labels = {
      connecting: lang === 'es' ? 'Conectando' : 'Connecting',
      listening: lang === 'es' ? 'Escuchando' : 'Listening',
      thinking: lang === 'es' ? 'Pensando' : 'Thinking',
      speaking: lang === 'es' ? 'Hablando' : 'Speaking',
      muted: lang === 'es' ? 'Silenciado' : 'Muted'
    };
    if (callStateEl) callStateEl.textContent = labels[callState] || labels.connecting;
    if (callOrb) {
      ['connecting', 'listening', 'thinking', 'speaking', 'muted'].forEach(function (k) {
        callOrb.classList.toggle('is-' + k, k === callState);
      });
    }
  }

  function syncCallTranscript() {
    if (!callTranscript || !msgs) return;
    callTranscript.innerHTML = '';
    var bubbles = msgs.querySelectorAll('.rc-bubble, .rc-notice');
    for (var i = 0; i < bubbles.length; i++) {
      var line = document.createElement('p');
      line.textContent = bubbles[i].textContent || '';
      callTranscript.appendChild(line);
    }
  }

  function ensureCallScreen() {
    if (callEl) return callEl;
    callEl = el('div', 'rc-call');
    callEl.setAttribute('role', 'dialog');
    callEl.setAttribute('aria-modal', 'true');
    callEl.setAttribute('aria-label', 'Live voice call');
    callEl.hidden = true;

    var top = el('div', 'rc-call-top');
    callNameEl = el('div', 'rc-call-name', PERSONA_NAME);
    var sub = el('div', 'rc-call-sub', 'Raven Advance');
    top.appendChild(callNameEl);
    top.appendChild(sub);

    var stage = el('div', 'rc-call-stage');
    callOrb = el('div', 'rc-call-orb');
    callOrb.setAttribute('aria-hidden', 'true');
    callOrb.innerHTML = '<span class="rc-call-ring"></span><span class="rc-call-core"></span>';
    callStateEl = el('div', 'rc-call-state', 'Connecting');
    callCaptionEl = el('div', 'rc-call-caption', '');
    stage.appendChild(callOrb);
    stage.appendChild(callStateEl);
    stage.appendChild(callCaptionEl);

    var controls = el('div', 'rc-call-controls');
    callMuteBtn = el('button', 'rc-call-btn rc-call-mute', 'Mute');
    callMuteBtn.type = 'button';
    callMuteBtn.setAttribute('aria-pressed', 'false');
    callInterruptBtn = el('button', 'rc-call-btn rc-call-interrupt', 'Tap to speak');
    callInterruptBtn.type = 'button';
    var endBtn = el('button', 'rc-call-btn rc-call-end', 'End Call');
    endBtn.type = 'button';
    controls.appendChild(callMuteBtn);
    controls.appendChild(callInterruptBtn);
    controls.appendChild(endBtn);

    var foot = el('div', 'rc-call-foot');
    var transcriptBtn = el('button', 'rc-call-link', 'Show transcript');
    transcriptBtn.type = 'button';
    var textBtn = el('button', 'rc-call-link', 'Switch to text');
    textBtn.type = 'button';
    foot.appendChild(transcriptBtn);
    foot.appendChild(textBtn);

    callTranscript = el('div', 'rc-call-transcript');
    callTranscript.hidden = true;

    callEl.appendChild(top);
    callEl.appendChild(stage);
    callEl.appendChild(controls);
    callEl.appendChild(foot);
    callEl.appendChild(callTranscript);
    document.body.appendChild(callEl);

    callMuteBtn.addEventListener('click', function () {
      callMicMuted = !callMicMuted;
      if (vadStream && vadStream.getAudioTracks) {
        vadStream.getAudioTracks().forEach(function (t) { t.enabled = !callMicMuted; });
      }
      callMuteBtn.textContent = callMicMuted ? 'Unmute' : 'Mute';
      callMuteBtn.setAttribute('aria-pressed', callMicMuted ? 'true' : 'false');
      if (callMicMuted) setCallState('muted');
      else setCallState(handsFreeActive ? 'listening' : 'connecting');
    });

    callInterruptBtn.addEventListener('click', function () {
      ensureAudioContext();
      unlockIosAudio();
      sendVisitBeacon('tap_to_speak', {});
      callMicMuted = false;
      if (callMuteBtn) { callMuteBtn.textContent = 'Mute'; callMuteBtn.setAttribute('aria-pressed', 'false'); }
      if (vadStream && vadStream.getAudioTracks) vadStream.getAudioTracks().forEach(function (t) { t.enabled = true; });
      listening = false;
      setCallState('connecting');
      setHandsFreeStatus('Requesting mic', 'Turning your microphone on…');
      if (isSpeakingNow || wavPlaying || wavActiveCount > 0 || vadBusy) {
        stopSpeaking();
        stopWavPlayback();
        if (liveAbort) { try { liveAbort.abort(); } catch (e) {} liveAbort = null; }
        vadBusy = false;
      }
      if (vadSpeechStarted && utterChunks.length) {
        finishUtterance();
        return;
      }
      pcmGateOpen = true;
      if (!handsFreeActive) startHandsFreeMode();
      else startVadCapture();
    });

    endBtn.addEventListener('click', function () {
      hideCallScreen();
      closePanel();
    });

    transcriptBtn.addEventListener('click', function () {
      callTranscriptOpen = !callTranscriptOpen;
      callTranscript.hidden = !callTranscriptOpen;
      transcriptBtn.textContent = callTranscriptOpen ? 'Hide transcript' : 'Show transcript';
      if (callTranscriptOpen) syncCallTranscript();
    });

    textBtn.addEventListener('click', function () {
      hideCallScreen();
      if (handsFreeActive) goQuietMode();
      if (panel) {
        panel.classList.add('rc-open');
        panel.classList.add('rc-drawer-open');
        panel.classList.remove('rc-call-hidden');
      }
      if (launcher) launcher.classList.add('rc-hidden');
      if (input) {
        setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }, 60);
      }
    });
    return callEl;
  }

  function showCallScreen() {
    ensureCallScreen();
    callVisible = true;
    callEl.hidden = false;
    callEl.classList.add('rc-call-open');
    if (callNameEl) callNameEl.textContent = PERSONA_NAME;
    if (panel) panel.classList.add('rc-call-hidden');
    document.documentElement.classList.add('rc-in-call');
    setCallState('connecting');
  }

  function hideCallScreen() {
    callVisible = false;
    if (callEl) {
      callEl.hidden = true;
      callEl.classList.remove('rc-call-open');
    }
    if (panel) panel.classList.remove('rc-call-hidden');
    document.documentElement.classList.remove('rc-in-call');
    callTranscriptOpen = false;
    if (callTranscript) callTranscript.hidden = true;
  }

  function startHandsFreeMode(initialPrompt) {
    primeCapture();
    unlockIosAudio();
    /* A new call starts unmuted, and the button says so. */
    callMicMuted = false;
    if (callMuteBtn) { callMuteBtn.textContent = 'Mute'; callMuteBtn.setAttribute('aria-pressed', 'false'); }
    handsFreeActive = true;
    showCallScreen();
    try { acquirePersistentMic().catch(function () {}); } catch (e) {}
    voiceMode = true;
    speakOn = true;
    try { sessionStorage.setItem('raven_voice_active', '1'); } catch (e) {}
    sendVisitBeacon('voice_start', { persona: PERSONA.id, pagePath: location.pathname });
    if (!panel || !panel.classList.contains('rc-open')) {
      try { openPanel('launcher'); } catch (e) {}
    }
    setHandsFreeStatus('Listening', 'Live Assistant connected — speak naturally.');
    setCallState('listening');
    if (initialPrompt) {
      handleLiveInput(initialPrompt);
    } else {
      /* Open the microphone right away; the assigned rep introduces itself without
         making the call screen or microphone depend on the greeting finishing. */
      startVadCapture();
      playCallIntroduction();
    }
  }

  var callIntroPlayed = false;
  function playCallIntroduction() {
    if (callIntroPlayed || lang !== 'en' || !handsFreeActive || isSpeakingNow) return;
    if ((transcript || []).some(function (m) { return m && m.r === 'user'; })) return;
    callIntroPlayed = true;
    if (callCaptionEl) callCaptionEl.textContent = GREETING.text;
    if (window.__omniOfferGreetStarted) return;
    var timer = null;
    function resumeListening() {
      clearTimeout(timer);
      if (!handsFreeActive) return;
      resetUtterance();
      preRoll = [];
      preRollSamples = 0;
      startVadCapture();
      setCallState(callMicMuted ? 'muted' : 'listening');
    }
    /* No pre-recorded greeting clip: clone voice only, straight to listening. */
    resumeListening(); return;
    var seq = speakSeq;
    /* A stalled greeting must never leave the call unable to listen. */
    timer = setTimeout(function () {
      if (seq !== speakSeq || !isSpeakingNow) return;
      stopSpeaking();
      resumeListening();
    }, 8000);
  }

  function goQuietMode() {
    voiceEpoch++; micPending = false; vadBusy = false; voiceMode = false;
    handsFreeActive = false;
    try { sessionStorage.removeItem('raven_voice_active'); } catch (e) {}
    stopHandsFreeVad();
    stopListening();
    stopSpeaking();
    stopWavPlayback();
    if (liveAbort) { try { liveAbort.abort(); } catch (e) {} liveAbort = null; }
    setStageStatus('idle');
    setHandsFreeStatus('Quiet', '');
    if (callVisible && !handsFreeActive) hideCallScreen();
  }

  // Keep the conversation moving without asking twice or starting an application for someone.
  function isApplyPath() { return /^\/apply(\.html|\/|$)/.test((location.pathname || '').toLowerCase()); }
  var salesFacts = {}, salesTimer, salesPrompted = false, salesLink;
  function rememberNeed(value) {
    clearTimeout(salesTimer);
    if (salesLink) { salesLink.remove(); salesLink = null; }
    if (!value || lang !== 'en' || isApplyPath() || ended) return;
    if (/\b(?:no thanks|not interested|just browsing|leave me alone|stop|not ready|don't need|do not need)\b/i.test(value)) {
      salesPrompted = true;
      salesFacts = {};
      return;
    }
    if (/\b(?:hypothetical|for example|what if|suppose|instead of)\b/i.test(value)) return;
    var facts = fundingFacts(value, salesFacts.askedTime ? 'time' : 'amount');
    if (salesFacts.askedWhen && /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|days?|weeks?)\b/i.test(value)) salesFacts.urgent = true;
    if (facts.amount && /(?:[–-]|\bto\b)\s*\$?\d|%/.test(value)) delete facts.amount;
    Object.keys(facts).forEach(function(k){ salesFacts[k] = facts[k]; });
    if (detectUrgencyInText(value)) salesFacts.urgent = true;
  }
  function suggestNext(reply, meta) {
    if (lang !== 'en' || isApplyPath() || ended || flow || !reply || salesPrompted) return;
    var f = salesFacts;
    if (f.amount && (f.use || f.biz || f.urgent) && !salesLink && !/\b(?:declined|unable to|not eligible|not qualify)\b/i.test(reply)) {
      var link = el('a','rc-cta rc-cta-primary','Review an application');
      link.href = APPLY_URL;
      link.addEventListener('click',function(){
        clearTimeout(salesTimer);
        var pre = {businessType:f.biz, useOfFunds:f.use, timeInBusiness:f.time};
        var amount = /^\$?([\d,]+(?:\.\d+)?)\s*(k|thousand|million)?$/i.exec(f.amount);
        if (amount) {
          var dollars = Number(amount[1].replace(/,/g,'')) * (!amount[2] ? 1 : /^million$/i.test(amount[2]) ? 1000000 : 1000);
          if (Number.isSafeInteger(dollars) && dollars >= 1000) pre.capitalNeed = String(dollars);
        }
        try { sessionStorage.setItem('raven_apply_prefill',JSON.stringify({prefill:pre,ts:Date.now()})); } catch(e){}
      });
      salesLink = link;
      msgs.appendChild(link);
      scrollDown();
    }
    if (!f.amount || /[?]|call|contact|apply|application|specialist/i.test(reply) || handsFreeActive || voiceMode) return;
    var question = !f.use ? 'What would you put that money toward first?' :
      !f.urgent && !liveHistory.some(function(m){return /\b(?:when|how soon|timeline|by |next |today|tomorrow|urgent|week|days?)\b/i.test(m.content);}) ?
      'When would you need the money for ' + f.use + '?' : '';
    if (!question) return;
    salesTimer = setTimeout(function(){
      if (document.hidden || ended || flow || vadBusy || isSpeakingNow || listening || handsFreeActive ||
          !panel.classList.contains('rc-open') || input.value.trim() || salesPrompted) return;
      salesPrompted = true;
      addBotMessage(question,null,false);
      liveHistory.push({role:'assistant',content:question});
    }, 16000);
  }

  /* After the cloned voice fails once, skip it for two minutes: no dead air and one voice per reply. Then try it again. */
  var cloneDownUntil = 0;
  function handleLiveInput(text, audioBlob, audioMimeType) {
    stopSpeaking();
    stopWavPlayback();
    if (liveAbort) { try { liveAbort.abort(); } catch (e) {} liveAbort = null; }
    renderChips(null);
    var mySeq = ++speakSeq, receivedAudio = false, audioIndexes = {};
    /* Words arrive in about a second. If their voice does not follow, finish the turn without it. */
    var VOICE_WAIT_MS = 6000, recovered = false, finishTurn = null;
    var useClone = Boolean(speakOn) && Date.now() >= cloneDownUntil;
    function recoverTurn() {
      if (mySeq !== speakSeq || recovered) return;
      recovered = true;
      clearTimeout(deadline);
      if (liveAbort) { try { liveAbort.abort(); } catch (e) {} liveAbort = null; }
      if (fullReply && finishTurn) {
        if (useClone && Object.keys(sentencesByIdx).some(function (k) { return !audioIndexes[k]; })) cloneDownUntil = Date.now() + 120000;
        setCaption(fullReply); finishTurn(); return;
      }
      wavStreamOpen = false;
      vadBusy = false;
      stopSpeaking();
      setStageStatus('idle');
      if (bubble && bubble.parentNode) bubble.parentNode.remove();
      var answer = lang === 'es'
        ? 'No alcancé a escucharte bien — repítelo una vez más o toca Escribir para enviarme un mensaje.'
        : "I didn't quite catch that—say that one more time or tap Type to message me.";
      addBotMessage(answer,null,false);

      liveHistory.push({role:'assistant',content:answer});
      if (salesFacts.amount && salesFacts.use) suggestNext(answer,{});
    }
    var deadline = setTimeout(recoverTurn, audioBlob ? 18000 : 9500);
    try {
    vadBusy = true;
    pcmGateOpen = false;
    markStreamOpen();
    setStageStatus('thinking');
    setHandsFreeStatus('Thinking', 'Thinking...');
    startWaveLoop();

    var userBubble = null;
    if (text) {
      rememberNeed(text);
      liveHistory.push({ role: 'user', content: text });
      if (liveHistory.length > 18) liveHistory = liveHistory.slice(-18);
    } else if (audioBlob) {
      userBubble = addUserMessage('Listening to your voice...');
    }

    var bubble = addBotMessage('…', null, false);
    var fullReply = '';
    var lastMeta = {};
    var sentencesByIdx = {};
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    liveAbort = controller;

    var formState = (window.RavenApply && typeof window.RavenApply.getFormState === 'function')
      ? window.RavenApply.getFormState()
      : null;

    var payloadObj = {
      sessionId: liveSessionId,
      persona: PERSONA.id,
      message: text || '',
      wantAudio: useClone,
      stream: true,
      history: text ? liveHistory.slice(0, -1) : liveHistory,
      visitor: {
        visitorId: getVisitorUid(),
        pagePath: location.pathname || '/',
        name: firstName() || undefined,
        email: data.email || undefined,
        businessType: salesFacts.biz || data.biz || profile.businessType || undefined,
        capitalNeed: salesFacts.amount || data.amount || profile.amount || undefined,
        monthlyRevenue: salesFacts.rev || data.rev || undefined,
        useOfFunds: salesFacts.use, timeInBusiness: salesFacts.time,
        refCode: getRefCode()
      },
      formState: formState
    };

    var fetchOpts = {
      method: 'POST',
      headers: { 'Accept': 'text/event-stream' },
      signal: controller ? controller.signal : undefined
    };

    if (audioBlob) {
      var fd = new FormData();
      fd.append('audio', audioBlob, /wav/i.test(audioMimeType) ? 'speech.wav' : /mp4|aac|m4a/i.test(audioMimeType) ? 'voice.m4a' : /ogg/i.test(audioMimeType) ? 'voice.ogg' : 'voice.webm');
      fd.append('payload', JSON.stringify(payloadObj));
      fetchOpts.body = fd;
    } else {
      fetchOpts.headers['Content-Type'] = 'application/json';
      fetchOpts.body = JSON.stringify(payloadObj);
    }

    fetch(window.RAVEN_ASSISTANT_ENDPOINT || (SIDECAR_BASE + '/api/chat'), fetchOpts).then(function (res) {
      if (!res.ok) throw new Error('sidecar HTTP ' + res.status);
      var ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.indexOf('text/event-stream') >= 0 && res.body && res.body.getReader) {
        var reader = res.body.getReader();
        var dec = new TextDecoder();
        var buf = '';
        function pump() {
          return reader.read().then(function (chunk) {
            if (mySeq !== speakSeq) return;
            buf += chunk.done ? dec.decode() + '\n\n' : dec.decode(chunk.value, { stream:true });
            buf = buf.replace(/\r\n/g,'\n');
            var parts = buf.split('\n\n');
            buf = parts.pop() || '';
            parts.forEach(function (block) {
              if (mySeq !== speakSeq) return;
              var evType = 'message';
              var dataLines = [];
              block.split('\n').forEach(function (line) {
                if (line.indexOf('event:') === 0) evType = line.slice(6).trim();
                else if (line.indexOf('data:') === 0) dataLines.push(line.slice(5).trim());
              });
              if (!dataLines.length) return;
              try {
                var p = JSON.parse(dataLines.join('\n'));
                if (evType === 'message' && p.type) evType = p.type;
                /* A keep-alive ping is not progress. Counting it kept the call on hold for minutes. */
                if (evType !== 'ping') {
                  clearTimeout(deadline);
                  deadline = setTimeout(recoverTurn, fullReply || evType === 'sentence' ? VOICE_WAIT_MS : 15000);
                }
                if (evType === 'transcript' && p.text) {
                  if (STOP_RE.test(p.text) || STOP_ES_RE.test(p.text)) {
                    if (userBubble) userBubble.textContent = p.text;
                    if (bubble.parentNode) bubble.parentNode.remove();
                    handleOptOut();
                    return;
                  }
                  if (userBubble) userBubble.textContent = p.text;
                  rememberNeed(p.text);
                  liveHistory.push({ role: 'user', content: p.text });
                  if (liveHistory.length > 18) liveHistory = liveHistory.slice(-18);
                } else if (evType === 'meta') {
                  lastMeta = p || {};
                  if (p.prefill) {
                    var cleanPrefill = Object.assign({}, p.prefill);
                    if (cleanPrefill.businessType && !isValidBusinessType(cleanPrefill.businessType)) delete cleanPrefill.businessType;
                    if (cleanPrefill.capitalNeed && !isValidFundingAmount(cleanPrefill.capitalNeed)) delete cleanPrefill.capitalNeed;
                    Object.assign(data, cleanPrefill);
                    if (cleanPrefill.businessType) data.biz = cleanPrefill.businessType;
                    if (cleanPrefill.capitalNeed) data.amount = cleanPrefill.capitalNeed;
                    saveState();
                  }
                  if (p.action === 'fill_fields' || p.action === 'ready_to_sign') {
                    setHandsFreeStatus('Filling Application', 'Updating application live...');
                  }
                } else if (evType === 'sentence' && p.text) {
                  sentencesByIdx[p.index] = p.text;
                  fullReply = fullReply ? (fullReply + ' ' + p.text) : p.text;
                  bubble.textContent = fullReply;
                  setCaption(p.text);
                  scrollDown();
                } else if (evType === 'audio' && speakOn && p.audioBase64) {
                  receivedAudio = true;
                  audioIndexes[p.index] = true;
                  enqueueWavBase64(p.audioBase64, p.index, p.mimeType || 'audio/wav', mySeq, sentencesByIdx[p.index] || '');
                } else if (evType === 'done') {
                  if (p.fullText && !fullReply) {
                    fullReply = p.fullText;
                    bubble.textContent = fullReply;
                  }
                  if (fullReply) setCaption(fullReply);
                  lastMeta = Object.assign({}, lastMeta, p || {});
                }
              } catch (e) {}
            });
            if (!chunk.done) return pump();
          });
        }
        return pump();
      }
      return res.json().then(function (j) {
        if (mySeq !== speakSeq) return;
        fullReply = j.reply || j.fullText || j.text || '';
        bubble.textContent = fullReply || "I'm here to help with your business funding options.";
        setCaption(bubble.textContent);
        lastMeta = j || {};
        if (speakOn && j.audioBase64) {
          receivedAudio = true;
          enqueueWavBase64(j.audioBase64,0,j.mimeType || 'audio/wav',mySeq,fullReply);
        }
        scrollDown();
      });
    }).then(finishTurn = function () {
      if (mySeq !== speakSeq || (recovered && !fullReply)) return;
      recovered = true;
      clearTimeout(deadline);
      markStreamClosed(mySeq);
      if (!fullReply && !receivedAudio && (!lastMeta.action || lastMeta.action === 'none')) { recovered = false; recoverTurn(); return; }
      vadBusy = false;
      if (fullReply && !receivedAudio) sayMissing(fullReply,mySeq);
      else if (receivedAudio && Object.keys(audioIndexes).some(function(k){return k !== 'undefined';})) {
        Object.keys(sentencesByIdx).forEach(function(k){ if(!audioIndexes[k]) sayMissing(sentencesByIdx[k],mySeq); });
      }
      if (fullReply) {
        liveHistory.push({ role: 'assistant', content: fullReply });
        if (liveHistory.length > 18) liveHistory = liveHistory.slice(-18);
      }

      // Execute sidecar co-browsing / autonomous application actions
      var action = lastMeta.action || 'none';
      if (action === 'none') suggestNext(fullReply,lastMeta);
      if (action === 'open_apply' && !isApplyPath()) {
        try {
          sessionStorage.setItem('raven_apply_prefill', JSON.stringify({
            prefill: lastMeta.prefill || {},
            persona: PERSONA.id,
            history: liveHistory.slice(-10),
            ts: Date.now()
          }));
          if (handsFreeActive) sessionStorage.setItem('raven_voice_active', '1');
        } catch (e) {}
        afterVoice = function(){ if (mySeq === speakSeq) location.href = '/apply'; };
        continueVoice(mySeq);
        return;
      }

      if (window.RavenApply && typeof window.RavenApply.handleSidecarAction === 'function') {
        if (action !== 'none' || (lastMeta.prefill && Object.keys(lastMeta.prefill).length > 0)) {
          window.RavenApply.handleSidecarAction({
            action: action,
            targetField: lastMeta.targetField || '',
            prefill: lastMeta.prefill || {},
            signatureName: lastMeta.signatureName || '',
            replyText: fullReply
          });
        }
      }

      continueVoice(mySeq);
    }).catch(recoverTurn);
    } catch (err) { recoverTurn(); }
  }

  window.__ravenLive = {
    getPersona: function () { return PERSONA.id; },
    startHandsFree: startHandsFreeMode,
    goQuiet: goQuietMode,
    sendVisitBeacon: sendVisitBeacon,
    sendText: handleLiveInput,
    isHandsFree: function () { return handsFreeActive; }
  };

  var STOP_ES_RE = /^(para|alto|cancelar|no me contacten|d[eé]jenme en paz|baja)\b/i;

  function handleUserInput(raw) {
    clearTimeout(salesTimer);
    var text = String(raw || '').trim();
    if (!text) return;
    if (input) input.value = '';
    /* Typed or dictated text during a live call must not drop the call into quiet text chat. */
    stopSpeaking(); /* barge-in: any new visitor turn stops playback */
    if (/\b\d{3}[- ]?\d{2}[- ]?\d{4}\b|\b\d{2}-\d{7}\b|\b(?:routing|account|tax id|ssn|ein)\s*(?:number|#|is|:)?\s*\d/i.test(text)) {
      showApplication();
      return;
    }
    if (/app\.omniphone\.app\/apply\//i.test(text)) {
      showStatementPortal();
      return;
    }
    addUserMessage(text);
    lastUserAskedIdentity = askedIdentity(text);

    if (STOP_RE.test(text) || STOP_ES_RE.test(text)) {
      handleOptOut();
      saveState();
      return;
    }

    if (/\b(?:upload|attach|send|share|provide|submit|add|where|how)\b.*\b(?:statements?|documents?|bank PDFs?)\b|\b(?:statements?|documents?)\b.*\b(?:upload|attach|send|ready)\b/i.test(text)) {
      showStatementPortal();
      saveState();
      return;
    }
    if (flow === 'callback') { handleCallback(text); return; }
    if (!flow && /^(?:please |can you |could you |i want (?:a )?)?(?:call me(?: back)?|request a callback|a callback|callback|talk to a person|speak to a human)[.!? ]*$/i.test(text)) {
      startCallback('chat'); return;
    }
    if (detectSpanish(text) && lang !== 'es') setLang('es', 'auto');

    handleLiveInput(text);
  }

  // Keep facts volunteered together. Only advance through business questions.
  function spokenNumbers(text) {
    var units = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
    var tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
    return text.replace(/\b([a-z]+)(?:[- ]([a-z]+))?(?=\s+(?:grand|thousand|million|years?|months?)\b)/gi, function (raw, first, second) {
      var i = tens.indexOf(first.toLowerCase());
      var last = units.indexOf((second || first).toLowerCase());
      if (i >= 0 && (!second || (last > 0 && last < 10))) return String((i + 2) * 10 + (second ? last : 0));
      if (last < 0 && second) {
        var j = tens.indexOf(second.toLowerCase());
        if (j >= 0) return first + ' ' + (j + 2) * 10;
      }
      return last < 0 ? raw : (second ? first + ' ' : '') + last;
    }).replace(/(\d)\s+grand\b/gi, '$1k');
  }

  function fundingFacts(raw, key) {
    var text = spokenNumbers(raw);
    var facts = {};
    var revenue = /(\$?\d[\d,]*(?:\.\d+)?\s*(?:k|thousand|million)?)\s*(?:per month|a month|monthly|\/mo\b)/i.exec(text);
    if (revenue) {
      facts.rev = revenue[1].trim();
      text = text.replace(revenue[0], ' ');
    }
    var amount = /(?:\b(?:need|want|seeking|looking for|borrow|use|actually|make that|looking to get)\s+|^)(?:probably |about |around |roughly )?(\$?\d[\d,]*(?:\.\d+)?\s*(?:k|thousand|million)?)(?=\s|[.!?,]|$)/i.exec(text.trim());
    if (amount && !/^\s*(years?|months?|weeks?|days?|trucks?|employees?|percent)\b/i.test(text.trim().slice(amount.index + amount[0].length))) {
      var value = amount[1].trim().replace(/,$/, '');
      if (key === 'amount' || /need|want|borrow|seeking|looking|actually|make that/i.test(amount[0])) facts.amount = value;
      else if (key === 'rev' && !revenue) facts.rev = value;
    }
    var industry = /\b(roofing|trucking|construction|landscaping|restaurant|dental practice|medical practice|HVAC|plumbing|retail|law firm|auto repair|transportation|salon|cleaning service|chiropractic|physical therapy)\b/i.exec(text);
    var use = /\b(payroll|inventory|materials|equipment|expansion|truck repairs?|supplies|rent|working capital|commercial real estate)\b/i.exec(text);
    var age = /\b(\d+(?:\.\d+)?\s*(?:years?|months?))\b/i.exec(text);
    if (industry) facts.biz = industry[1];
    if (use) facts.use = use[1];
    if (age && (key === 'time' || /in business|operating|in operation|been open|running for/i.test(text))) facts.time = age[1];
    return facts;
  }

  function conversationalTurn(text) {
    if (lang !== 'en' || ended || flow || isConsultantAsk(text)) return false;
    if (/\b(?:upload|send|attach|provide)\b.*\bstatements?\b|^(?:i want to |let me |how do i )?(?:apply|start (?:the |my )?application)(?: now)?[?.!]?$/i.test(text)) {
      showApplication();
      return true;
    }
    if (/^(?:stop|cancel|restart|reset|help|start over|no thanks|unsubscribe|book|calculator|quiz|checklist|call me)\b/i.test(text) || stepIndex >= 5 || isActionLabel(text) || /@|[\d-]{9,}/.test(text)) return false;
    var key = STEPS[stepIndex].key;
    var facts = fundingFacts(text, key);
    if (/[?¿]/.test(text) || /^(what|how|why|when|where|who|which|can|could|do|does|is|are|will|would|should|tell me|explain)\b/i.test(text)) return false;
    if (!Object.keys(facts).length) {
      if (isQuestionLike(text) || matchFaq(text)) return false;
      if (key === 'amount' && !isChipAnswer(text) && !/not sure|unsure|don.t know/i.test(text)) {
        addBotMessage('A rough estimate is fine. How much would help right now?', null, false);
        return true;
      }
      facts[key] = text;
    }
    Object.keys(facts).forEach(function (field) { data[field] = facts[field]; });
    var urgency = detectUrgencyInText(text);
    if (urgency) setUrgency(urgency);
    triageStage = 'done';
    syncProfile();
    while (stepIndex < 5 && data[STEPS[stepIndex].key]) stepIndex++;
    renderChips(null);
    var summary = facts.amount || '';
    if (facts.use) summary += (summary ? ' for ' : 'For ') + facts.use;
    if (stepIndex === 5) {
      showApplication();
      addBotMessage('If you’d prefer a callback, what’s your name?', null, false);
    } else {
      var prompt = stepIndex === 0 ? { text: 'How much are you looking for?', clip: 'greeting' } : stepPrompt(STEPS[stepIndex]);
      addBotMessage((summary ? summary + '. ' : '') + prompt.text, prompt.clip, true);
    }
    updateFundingPath();
    triggerLiveCofill();
    return true;
  }

  function showStatementPortal() {
    addBotMessage('Already have a Raven portal link? Open that link so your files go to the right application. Otherwise, start below. Choose “Upload bank statements” on step one, then “Choose files” to add a PDF or clear photos. Keep statements and private links out of chat.', null, false);
    var link = el('a', 'rc-cta rc-cta-primary', 'Start secure document portal');
    link.href = 'https://app.omniphone.app/apply-now';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    msgs.appendChild(link);
    scrollDown();
  }

  function showApplication() {
    addBotMessage('Start with your legal business name and address. Keep this chat open if you have questions. For bank statements, ask me how to upload. Keep account numbers and tax IDs out of chat.', null, false);
    var link = el('a', 'rc-cta rc-cta-primary', 'Open secure application');
    link.href = APPLY_URL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    msgs.appendChild(link);
    scrollDown();
  }

  function handleGuidedInputV2(text) {
    if (conversationalTurn(text)) { saveState(); return; }
    if (flow === 'callback') { handleCallback(text); saveState(); return; }
    if (flow === 'score') { handleReadinessScore(text); saveState(); return; }
    if (flow === 'rescue_bank') { handleRescueBank(text); saveState(); return; }
    if (flow === 'rescue_mca') { handleRescueMca(text); saveState(); return; }
    if (flow === 'brief_email') { handleBriefEmail(text); saveState(); return; }
    if (handleV4Trigger(text)) { saveState(); return; }
    noteHighIntent(text);
    if (handleTriageInput(text)) { saveState(); return; }
    var action = isActionLabel(text);
    if (action === 'quiz') { startQuiz(); return; }
    if (action === 'calc') { startCalc(); return; }
    if (action === 'book') { startBook(); return; }
    if (action === 'checklist') { startChecklist(); return; }
    if (action === 'cont') { continueIntake(); saveState(); return; }

    if (flow === 'quiz') { handleQuiz(text); return; }
    if (flow === 'calc') { handleCalc(text); return; }
    if (flow === 'book') { handleBook(text); saveState(); return; }
    if (flow === 'checklist') {
      var notEmail = handleChecklist(text);
      if (!notEmail) { saveState(); return; }
      flow = null;
    }

    var st = STEPS[stepIndex];
    var contactStep = st && /^(name|phone|email|consent)$/.test(st.key);
    if (!isChipAnswer(text) && isQuestionLike(text) && !(contactStep && st.key === 'consent' && /^(yes|no|s[ií])\b/i.test(text))) {
      answerFromKnowledge(text);
      return;
    }
    handleGuidedInput(text);
    updateFundingPath();
    triggerLiveCofill();
    saveState();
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
      stopWaveLoop();
    }
  }

  function showGreetingCard() {
    if (panel.classList.contains('rc-open')) return;
    try { sessionStorage.setItem(SESSION_SHOWN_KEY, '1'); } catch (e) {}
    launcher.classList.add('rc-hidden');
    greetCard.classList.add('rc-open');
    mountStageIn(greetStageSlot);
  }

  function preferredSpeak() {
    try { return localStorage.getItem(LS_MUTE) !== '1'; } catch (e) { return true; }
  }

  function restoreState(snap) {
    started = true;
    ended = !!snap.ended;
    stepIndex = snap.stepIndex || 0;
    data = snap.data || {};
    quiz = snap.quiz || {};
    questionsAsked = snap.questions || [];
    if (snap.lang === 'es' && lang !== 'es') { lang = 'es'; }
    transcript = [];
    msgs.innerHTML = '';
    (snap.transcript || []).forEach(function (m) {
      if (m.r === 'user') addUserMessage(m.t);
      else if (m.r === 'note') addNotice(m.t);
      else addBotMessage(m.t, null, false);
    });
    resumed = true;
    syncProfile();
    var rg = returningGreeting();
    addNotice(rg || t('resumeNote'));
    var st = STEPS[stepIndex];
    if (!ended && st && st.key === 'consent' && data.email) renderConsentStep();
    else if (!ended && st && st.key === 'amount') renderChips(openingChips());
    else if (!ended) renderChips((stepChips(st) || []).concat([t('book')]));
    else renderChips([t('book'), t('checklist')]);
    refreshLangUi();
    gaOmni('omni_resume', {});
  }

  function openPanel(mode) {
    /* mode: 'talk' | 'type' | 'launcher' | 'exit' */
    try { window.__omniOpenAt = performance.now(); } catch (e) {}
    lastFocus = document.activeElement;
    hideGreeting(true);
    hideExitNudge();
    omniWasOpened = true;
    hideOfferCue();
    if (launcher) launcher.classList.add('rc-hidden');
    panel.classList.add('rc-open');
    if (mode === 'type') panel.classList.add('rc-drawer-open');
    else panel.classList.remove('rc-drawer-open');
    if (capTypeBtn) capTypeBtn.setAttribute('aria-expanded', panel.classList.contains('rc-drawer-open') ? 'true' : 'false');
    mountStageIn(panelStageSlot);
    loadKnowledge();
    gaEvent('receptionist_open', { trigger: mode || 'launcher' });
    gaOmni('omni_open', { trigger: mode || 'launcher' });

    if (mode === 'talk') {
      unlockIosAudio();
      if (isLiveMode()) {
        handsFreeActive = true;
        primeCapture();
        /* Grab the mic now, inside the tap, and keep it open across turns */
        try { acquirePersistentMic().catch(function () {}); } catch (e) {}
      }
    }
    if (mode === 'type' && handsFreeActive) goQuietMode();
    var wantSpeak = preferredSpeak();
    if (mode === 'talk') {
      voiceMode = true;
      setSpeaker(true);
      gaEvent('receptionist_start_voice', {});
    } else if (!started) {
      setSpeaker(wantSpeak);
    }

    if (!started) {
      var snap = loadState();
      if (snap && snap.started && (snap.transcript || []).length) {
        restoreState(snap);
        if (mode === 'talk') { if (isLiveMode()) startHandsFreeMode(); else startListening(); }
      } else {
        started = true;
        stepIndex = 0;
        ended = false;
        data = {};
        liveHistory = [];
        transcript = [];
        msgs.innerHTML = '';
        if (lang === 'es') {
          renderChips(openingChips());
          addBotMessage(ES_GREETING, null, false);
          if (mode === 'talk') { if(isLiveMode()) startHandsFreeMode(); else startListening(); }
        } else {
          renderChips(null);
          var alreadyGreeted = offerGreetingActive() || window.__omniOfferGreetStarted;
          /* Live call starts immediately. startHandsFreeMode plays the assigned rep's
             introduction alongside microphone capture, with a watchdog if audio stalls. */
          addBotMessage(GREETING.text, (mode === 'talk' || alreadyGreeted) ? null : GREETING.clip, false);
          if (mode === 'talk') { stopSpeaking(); if (isLiveMode()) startHandsFreeMode(); else startListening(); }
        }
        var rg0 = returningGreeting();
        if (rg0) addNotice(rg0);
        var pc = pageContext();
        if (!pc.home && pc.sub) addNotice(pc.sub);
        updatePageChip();
        saveState();
      }
    } else if (mode === 'talk') {
      if (isLiveMode()) startHandsFreeMode(); else startListening();
    }

    if (mode !== 'talk' && input) {
      setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }, 60);
    }
  }

  function closePanel() {
    clearTimeout(salesTimer);
    if (handsFreeActive) goQuietMode();
    stopListening();
    stopSpeaking();
    stopWaveLoop();
    panel.classList.remove('rc-open');
    try { sessionStorage.setItem(SESSION_DISMISSED_KEY, '1'); } catch (e) {}
    if (launcher) launcher.classList.remove('rc-hidden');
    saveState();
    if (lastFocus && typeof lastFocus.focus === 'function') { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    else if (launcher) launcher.focus();
  }

  function restart() {
    if (handsFreeActive) goQuietMode();
    clearTimeout(salesTimer); salesFacts = {}; salesPrompted = false; salesLink = null;
    stopListening();
    stopSpeaking();
    clearState();
    profile = { firstName: '', businessType: '', amount: '', city: '', topics: [], visits: 0 };
    try { localStorage.removeItem(LS_PROFILE); } catch (e) {}
    flow = null; quiz = {}; calc = {}; questionsAsked = []; transcript = []; resumed = false; leadKind = 'intake';
    started = false;
    ended = false;
    stepIndex = 0;
    data = {};
    liveHistory = [];
    tsToken = '';
    tsFailed = false;
    msgs.innerHTML = '';
    chips.innerHTML = '';
    started = true;
    triageStage = null;
    if (lang === 'es') { renderChips(openingChips()); addBotMessage(ES_GREETING, null, false); }
    else { renderChips(openingChips()); addBotMessage(GREETING.text, GREETING.clip, false); }
    refreshConsultBar();
    gaOmni('omni_start_fresh', {});
    if (input) input.focus();
  }

  var lastUserAskedIdentity = false;

  /* ======================================================================
     Omni v2 (20261226e): 430-entry knowledge library + 20 approved upgrades
     Guided mode only renders captions/bubbles for dynamic answers — the only
     audio is Max's cloned pre-rendered clips (greeting.mp3 etc). No browser TTS.
     ====================================================================== */
  var V2 = '20261226e';
  var LS_STATE = 'rcOmniState_v2';
  var LS_MUTE = 'rcOmniMuted_v2';
  var LS_SPEED = 'rcOmniSpeed_v2';
  var LS_LANG = 'rcOmniLang_v2';
  var SS_EXIT = 'rcOmniExitNudge_v2';
  var SPEEDS = [0.9, 1, 1.15];

  var lang = 'en';
  var speed = 1;
  var transcript = [];      /* [{r:'bot'|'user'|'note', t:text}] */
  var questionsAsked = [];
  var kbRetriever = null;
  var kbLoading = null;
  var flow = null;          /* null | 'quiz' | 'calc' | 'book' | 'checklist' */
  var flowData = {};
  var quiz = {};
  var calc = {};
  var leadKind = 'intake';
  var resumed = false;
  var lastFocus = null;
  var captionEl = null, toolbar = null, langBtns = {}, speedBtn = null, pageChipEl = null, exitNudge = null;
  var greetingPreloaded = false;
  var pendingLead = null;

  var T = {
    en: {
      placeholder: 'Type or tap mic to speak…', ready: 'Ready', speaking: 'Speaking…', listening: 'Listening…', thinking: 'Thinking…',
      listenHint: 'Listening… speak your answer', micOff: 'Mic off',
      quiz: 'Find my funding fit', score: 'Readiness Score', rescue_bank: 'Bank Said No', rescue_mca: 'MCA Relief', cobrowse: 'Guide Me', brief: 'Funding Brief', calc: 'Calculator', book: 'Book a call', checklist: 'Checklist', cont: 'Continue my request', fresh: 'Start fresh',
      resumeNote: 'Welcome back. We picked up where you left off.',
      followups: ['What documents do I need?', 'How does the process work?', 'Book a call'],
      quizIntro: 'Quick fit check: 4 short questions. I’ll summarize what to discuss with a specialist. No promises, just a starting point.',
      qAmount: 'About how much capital are you looking for?', qRev: 'About how much does the business bring in per month?',
      qTime: 'How long have you been in business?', qUse: 'What would you use the funds for?',
      quizDone: 'Here’s your fit summary to discuss with a specialist:',
      calcIntro: 'Let’s size your need. About how much do you want to cover?',
      calcMonths: 'How many months should the capital help cover?',
      calcDone: 'Here’s a simple planning estimate:',
      bookIntro: 'Happy to set up a call with a specialist. What’s your name?',
      bookPhone: 'What’s the best phone number to reach you?', bookWhen: 'When should a specialist call you?',
      checkIntro: 'Here’s our free Funding Readiness Checklist. Want it emailed too? Enter your email, or just download it.',
      consentBook: 'Yes, it is OK for a Raven Advance funding specialist to contact me by phone, text, or email about my request.',
      consentCheck: 'Yes, email me the checklist and allow a Raven Advance specialist to follow up by email about funding.',
      submit: 'Submit', download: 'Download the checklist (PDF)', callNow: 'Call ',
      sentLive: 'Thanks! A specialist will reach out during business hours (Mon–Fri, 9 AM–6 PM ET).',
      sentAfter: 'Thanks! We’re closed right now, so a specialist will follow up the next business morning (Mon–Fri, 9 AM–6 PM ET).',
      handoff: 'Tap below to finish sending your pre-filled request on our contact page.',
      needConsent: 'Please check the permission box before submitting.',
      badPhone: 'Please enter a phone number with at least 7 digits.', badEmail: 'That doesn’t look like an email. Try name@company.com.',
      exit: 'Before you go, want the free funding checklist?', exitYes: 'Get the checklist',
      aiLabel: PERSONA_NAME + ' · AI assistant', speedLabel: 'Playback speed', mute: 'Mute or unmute voice',
      times: ['As soon as possible', 'Morning', 'Afternoon', 'Next business morning'],
      months: ['1 month', '3 months', '6 months', '12 months'],
      discuss: 'Options to discuss', planning: 'Planning amount', runway: 'Roughly covers monthly costs of',
      disclaimer: 'This is general guidance from a business funding advisor. Raven Advance is not a direct lender, and this is not an offer or approval. Terms depend on third-party funding partners and your business profile.'
    },
    es: {
      placeholder: 'Escribe o toca el micrófono…', ready: 'Listo', speaking: 'Hablando…', listening: 'Escuchando…', thinking: 'Pensando…',
      listenHint: 'Escuchando… di tu respuesta', micOff: 'Apagar mic',
      quiz: 'Encontrar mi opción', score: 'Puntaje de Archivo', rescue_bank: 'Banco Dijo No', rescue_mca: 'Alivio MCA', cobrowse: 'Guíame', brief: 'Resumen 1-Pág', calc: 'Calculadora', book: 'Agendar llamada', checklist: 'Lista gratis', cont: 'Continuar mi solicitud', fresh: 'Empezar de nuevo',
      resumeNote: 'Bienvenido de nuevo. Continuamos donde lo dejaste.',
      followups: ['¿Qué documentos necesito?', '¿Cómo funciona el proceso?', 'Agendar llamada'],
      quizIntro: 'Revisión rápida: 4 preguntas cortas. Te resumo qué conversar con un especialista. Sin promesas, solo un punto de partida.',
      qAmount: '¿Cuánto capital buscas aproximadamente?', qRev: '¿Cuánto ingresa el negocio al mes, aproximadamente?',
      qTime: '¿Cuánto tiempo lleva operando el negocio?', qUse: '¿Para qué usarías los fondos?',
      quizDone: 'Este es tu resumen para conversar con un especialista:',
      calcIntro: 'Calculemos tu necesidad. ¿Cuánto quieres cubrir aproximadamente?',
      calcMonths: '¿Cuántos meses debería ayudar a cubrir el capital?',
      calcDone: 'Esta es una estimación simple de planificación:',
      bookIntro: 'Con gusto agendo una llamada con un especialista. ¿Cómo te llamas?',
      bookPhone: '¿Cuál es el mejor número para llamarte?', bookWhen: '¿Cuándo debería llamarte un especialista?',
      checkIntro: 'Aquí está nuestra Lista de Preparación gratis. ¿Quieres recibirla por correo? Escribe tu email o descárgala.',
      consentBook: 'Sí, autorizo a un especialista de financiamiento de Raven Advance a contactarme por teléfono, texto o email sobre mi solicitud.',
      consentCheck: 'Sí, envíenme la lista por email y permito que un especialista de Raven Advance me contacte por email sobre financiamiento.',
      submit: 'Enviar', download: 'Descargar la lista (PDF)', callNow: 'Llamar ',
      sentLive: '¡Gracias! Un especialista te contactará en horario laboral (lun–vie, 9 AM–6 PM ET).',
      sentAfter: '¡Gracias! Ahora estamos cerrados; un especialista te contactará la próxima mañana hábil (lun–vie, 9 AM–6 PM ET).',
      handoff: 'Toca abajo para terminar de enviar tu solicitud prellenada en nuestra página de contacto.',
      needConsent: 'Por favor marca la casilla de permiso antes de enviar.',
      badPhone: 'Escribe un número de teléfono con al menos 7 dígitos.', badEmail: 'Ese email no parece válido. Prueba nombre@empresa.com.',
      exit: 'Antes de irte, ¿quieres la lista de preparación gratis?', exitYes: 'Ver la lista',
      aiLabel: PERSONA_NAME + ' · Asistente de IA', speedLabel: 'Velocidad de reproducción', mute: 'Silenciar o activar la voz',
      times: ['Lo antes posible', 'En la mañana', 'En la tarde', 'Próxima mañana hábil'],
      months: ['1 mes', '3 meses', '6 meses', '12 meses'],
      discuss: 'Opciones para conversar', planning: 'Monto de planificación', runway: 'Cubre aproximadamente costos mensuales de',
      disclaimer: 'Es orientación general de un corredor de financiamiento comercial, no una oferta ni aprobación. Los términos dependen de los socios financieros externos y del perfil de tu negocio.'
    }
  };
  function t(k) { return (T[lang] && T[lang][k]) || T.en[k]; }

  var ES_STEPS = {
    amount: 'Hola, soy Omni, el asistente aquí. ¿Cuánto capital necesitas?',
    biz: 'Entendido. ¿Qué tipo de negocio tienes?',
    time: '¿Cuánto tiempo lleva operando el negocio?',
    rev: '¿Cuál es tu ingreso mensual promedio? Un aproximado está bien.',
    use: '¿Para qué usarías el capital?',
    name: 'Casi listo. ¿Cuál es tu nombre completo?',
    phone: '¿Cuál es el mejor número para contactarte?',
    email: '¿Y cuál es tu mejor email?',
    consent: 'Último paso. ¿Está bien que un especialista de Raven Advance te contacte por teléfono, texto o email sobre esta solicitud?'
  };
  var ES_CHIPS = {
    amount: ['Menos de $25k', '$25k–$50k', '$50k–$150k', '$150k–$500k', '$500k+', 'No estoy seguro'],
    biz: ['Restaurante / comida', 'Construcción / oficios', 'Camiones / logística', 'Tienda / comercio en línea', 'Médico / bienestar', 'Servicios profesionales', 'Otro'],
    time: ['Menos de 6 meses', '6–12 meses', '1–2 años', '2–5 años', '5+ años'],
    rev: ['Menos de $10k', '$10k–$25k', '$25k–$50k', '$50k–$100k', '$100k+'],
    use: ['Capital de trabajo', 'Equipo', 'Nómina / inventario', 'Expansión', 'Bienes raíces comerciales', 'Otro']
  };
  var ES_GREETING = 'Hola, soy Omni, el asistente aquí. ¿Cuánto capital necesitas?';

  function stepChips(step) {
    if (!step) return null;
    if (lang === 'es' && ES_CHIPS[step.key]) return ES_CHIPS[step.key];
    return step.chips;
  }
  function stepPrompt(step) {
    if (lang === 'es' && step && ES_STEPS[step.key]) return { clip: null, text: ES_STEPS[step.key] };
    return pickVariant(step);
  }

  /* ---------- Page-aware context ---------- */
  function pageContext() {
    var p = (location.pathname || '/').toLowerCase();
    var esPage = /^\/es(\/|$)/.test(p) || (document.documentElement.lang || '').toLowerCase().indexOf('es') === 0;
    var rules = [
      [/truck|freight|logistic/, 'Trucking or freight funding? Ask me anything.', '¿Financiamiento para camiones? Pregúntame.', 'How does trucking funding work?', '¿Cómo funciona el financiamiento para camiones?'],
      [/restaurant|food/, 'Restaurant funding questions? Ask me.', '¿Fondos para tu restaurante? Pregúntame.', 'Do you fund restaurants?', '¿Financian restaurantes?'],
      [/construct|contractor/, 'Contractor funding questions? Ask me.', '¿Fondos para contratistas? Pregúntame.', 'Do you work with contractors?', '¿Trabajan con contratistas?'],
      [/equipment/, 'Equipment funding questions? Ask me.', '¿Fondos para equipo? Pregúntame.', 'How does equipment financing work?', '¿Cómo funciona el financiamiento de equipo?'],
      [/payroll/, 'Payroll funding questions? Ask me.', '¿Fondos para nómina? Pregúntame.', 'Can funding help with payroll?', '¿El financiamiento ayuda con la nómina?'],
      [/invoice/, 'Waiting on unpaid invoices? Ask me.', '¿Esperando facturas sin pagar? Pregúntame.', 'How does invoice factoring work?', '¿Cómo funciona el factoraje de facturas?'],
      [/bank-decline|declin/, 'Declined by a bank? Ask me about options.', '¿Tu banco te rechazó? Pregúntame.', 'My bank declined me, what now?', 'Tengo mal crédito y mi banco me rechazó'],
      [/credit-burst|credit/, 'Business credit questions? Ask me.', '¿Preguntas sobre crédito comercial? Pregúntame.', 'How does business credit work?', '¿Cómo funciona el crédito comercial?'],
      [/cre|real-estate|commercial-real/, 'Commercial property funding? Ask me.', '¿Fondos para propiedad comercial? Pregúntame.', 'How does commercial real estate funding work?', '¿Cómo funciona el financiamiento de bienes raíces comerciales?'],
      [/seasonal|inventory/, 'Seasonal inventory funding? Ask me.', '¿Fondos para inventario de temporada? Pregúntame.', 'Can I fund seasonal inventory?', '¿Puedo financiar inventario de temporada?'],
      [/tools|calculator|qualify/, 'Want help with the calculator? Ask me.', '¿Ayuda con la calculadora? Pregúntame.', 'Calculator walkthrough', 'Calculadora'],
      [/boca-raton/, 'Boca Raton business funding? Ask me.', '¿Fondos para negocios en Boca Raton? Pregúntame.', 'Where is Raven Advance located?', '¿Dónde está Raven Advance?'],
      [/locations\//, 'Local business funding questions? Ask me.', '¿Fondos para tu negocio local? Pregúntame.', 'Do you serve my state?', '¿Atienden mi estado?']
    ];
    for (var i = 0; i < rules.length; i++) {
      if (rules[i][0].test(p)) return { esPage: esPage, sub: lang === 'es' ? rules[i][2] : rules[i][1], chip: lang === 'es' ? rules[i][4] : rules[i][3], home: false };
    }
    var home = p === '/' || p === '/index.html';
    return { esPage: esPage, sub: home ? '' : (lang === 'es' ? 'Pregúntame sobre financiamiento comercial.' : 'Ask me about business funding.'), chip: '', home: home };
  }

  /* ---------- Business hours (America/New_York) ---------- */
  function isBusinessHoursET(d) {
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(d || new Date());
      var wd = '', hr = 0;
      parts.forEach(function (x) { if (x.type === 'weekday') wd = x.value; if (x.type === 'hour') hr = parseInt(x.value, 10) % 24; });
      if (/Sat|Sun/.test(wd)) return false;
      return hr >= 9 && hr < 18;
    } catch (e) { return true; }
  }

  /* ---------- Compliance guard (runs on every outgoing reply) ---------- */
  var SAFE_BROKER = {
    en: 'Raven Advance is a business funding advisor, not a direct lender. We connect businesses with third-party funding partners.',
    es: 'Raven Advance es un corredor de financiamiento comercial, no un prestamista. Conectamos negocios con socios financieros externos.'
  };
  function complianceGuard(text, userAskedIdentity) {
    var s = String(text || '');
    var flags = [];
    if (/foundation\s+funding/i.test(s)) { s = s.replace(/foundation\s+funding/ig, 'Raven Advance'); flags.push('ff'); }
    /* Self-lender claims (allow "not a lender" / "no somos prestamistas") */
    var lenderClaim = /\b(we(?:'re| are)|raven advance is|somos|raven advance es)\s+(?:a\s+|un\s+)?(?:direct\s+)?(?:lender|prestamistas?)\b/i;
    var m = s.match(lenderClaim);
    if (m && !/\b(not|never|no)\b[^.]{0,20}$/i.test(s.slice(Math.max(0, m.index - 24), m.index))) {
      s = SAFE_BROKER[lang] || SAFE_BROKER.en; flags.push('lender');
    }
    if (/\b(guarantee[sd]?\s+(?:approval|funding)|(?:approval|funding)\s+(?:is\s+)?guaranteed|you(?:'ll| will)\s+(?:be\s+)?(?:approved|get approved)|pre-?approved|aprobaci[oó]n garantizada|garantiza(?:mos|do) la aprobaci[oó]n)\b/i.test(s)) {
      s = s.replace(/[^.!?]*\b(guarantee[sd]?\s+(?:approval|funding)|(?:approval|funding)\s+(?:is\s+)?guaranteed|you(?:'ll| will)\s+(?:be\s+)?(?:approved|get approved)|pre-?approved|aprobaci[oó]n garantizada|garantiza(?:mos|do) la aprobaci[oó]n)[^.!?]*[.!?]?/ig, lang === 'es' ? 'La aprobación depende de la evaluación de los socios financieros externos. ' : 'Approval depends on underwriting by third-party funding partners. ');
      flags.push('guarantee');
    }
    /* Invented numeric rates / APRs / factor rates (0% intro business credit is allowed conceptually) */
    var rateRe = /\b(?!0\s*%)\d+(?:\.\d+)?\s*%|\bAPR\s*(?:of|from|starting)?\s*\d|\bfactor(?:\s+rate)?\s*(?:of|from|starting at)\s*1\.\d+/i;
    if (rateRe.test(s)) {
      s = s.replace(/[^.!?]*(\b(?!0\s*%)\d+(?:\.\d+)?\s*%|\bAPR\s*(?:of|from|starting)?\s*\d|\bfactor(?:\s+rate)?\s*(?:of|from|starting at)\s*1\.\d+)[^.!?]*[.!?]?/ig, lang === 'es' ? 'Los términos y costos varían según el socio financiero externo y tu perfil. ' : 'Terms and costs vary by third-party funding partner and your business profile. ');
      flags.push('rate');
    }
    if (!userAskedIdentity) {
      var before = s;
      s = s.replace(/\b(?:hi,?\s*|hey,?\s*)?(?:i'?m|i am)\s+(?:an?\s+)?(?:ai|artificial intelligence|bot|robot|virtual assistant)\b[^.!?]*[.!?]?/ig, '');
      s = s.replace(/\b(?:soy|somos)\s+(?:un\s+|una\s+)?(?:asistente de\s+)?(?:inteligencia artificial|ia|bot|robot)\b[^.!?]*[.!?]?/ig, '');
      s = s.replace(/\bas an ai\b[^.!?]*[,.!?]?\s*/ig, '');
      if (s !== before) flags.push('ai');
      s = s.replace(/\s{2,}/g, ' ').trim();
      if (!s) s = before;
    }
    if (flags.length) gaEvent('omni_compliance_block', { flags: flags.join(',') });
    return s;
  }
  function askedIdentity(q) {
    return /\b(real person|human|a bot|are you (?:an? )?(?:ai|robot)|artificial intelligence|talking to max|persona real|eres (?:un )?(?:bot|robot)|inteligencia artificial|un humano)\b/i.test(String(q || ''));
  }

  /* ---------- Analytics (PII-free) ---------- */
  function gaOmni(name, params) {
    var safe = {};
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k];
      if (typeof v === 'number' || typeof v === 'boolean') safe[k] = v;
      else if (typeof v === 'string') safe[k] = v.slice(0, 60);
    });
    safe.lang = lang;
    gaEvent(name, safe);
  }

  /* ---------- Persistence ---------- */
  function saveState() {
    var snap = {
      v: V2, started: started, ended: ended, stepIndex: stepIndex, data: data, lang: lang,
      transcript: transcript.slice(-60), questions: questionsAsked.slice(-30), quiz: quiz, ts: Date.now()
    };
    try { sessionStorage.setItem(LS_STATE, JSON.stringify(snap)); } catch (e) {}
    try { localStorage.setItem(LS_STATE, JSON.stringify(snap)); } catch (e) {}
  }
  function loadState() {
    var raw = null;
    try { raw = sessionStorage.getItem(LS_STATE) || localStorage.getItem(LS_STATE); } catch (e) {}
    if (!raw) return null;
    try {
      var s = JSON.parse(raw);
      if (!s || s.v !== V2) return null;
      if (Date.now() - (s.ts || 0) > 7 * 86400000) return null;
      if (s.data && sanitizeFundingFields(s.data, false)) {
        try { sessionStorage.setItem(LS_STATE, JSON.stringify(s)); localStorage.setItem(LS_STATE, JSON.stringify(s)); } catch (e) {}
      }
      return s;
    } catch (e) { return null; }
  }
  function clearState() {
    try { sessionStorage.removeItem(LS_STATE); } catch (e) {}
    try { localStorage.removeItem(LS_STATE); } catch (e) {}
  }

  /* ---------- Knowledge library (lazy) ---------- */
  function loadKnowledge() {
    if (kbRetriever) return Promise.resolve(kbRetriever);
    if (kbLoading) return kbLoading;
    kbLoading = new Promise(function (resolve) {
      function build() {
        fetch('/assets/library.json' + ASSET_V).then(function (r) { return r.json(); }).then(function (lib) {
          if (window.RavenKnowledge && window.RavenKnowledge.createRetriever) {
            kbRetriever = window.RavenKnowledge.createRetriever(lib);
            kbRetriever.total = (lib.entries || []).length;
          }
          resolve(kbRetriever);
        }).catch(function () { resolve(null); });
      }
      if (window.RavenKnowledge) { build(); return; }
      var sc = document.createElement('script');
      sc.src = '/assets/retrieval.js?v=' + V2;
      sc.async = true;
      sc.onload = build;
      sc.onerror = function () { resolve(null); };
      document.head.appendChild(sc);
    });
    return kbLoading;
  }

  function detectSpanish(text) {
    var s = String(text || '');
    if (/[¿¡áéíóúñ]/i.test(s)) return true;
    return /\b(hola|gracias|necesito|negocio|financiamiento|documentos|prestamistas?|cr[eé]dito|cu[aá]nto|c[oó]mo|qu[eé]|quiero|tengo|hablan|espa[nñ]ol|buenos d[ií]as|buenas)\b/i.test(s);
  }
  function isSpanishEntry(e) { return !!e && (e.topic === 'spanish_core' || /^es-/.test(e.id || '') || e.id === 'meta-spanish-greeting'); }

  function queryKnowledge(text) {
    return loadKnowledge().then(function (r) {
      if (!r) return null;
      var res = r.match(text, 8);
      var entry = res.entry;
      if (lang === 'es' && (!entry || !isSpanishEntry(entry))) {
        var top = res.topMatches || [];
        for (var i = 0; i < top.length; i++) {
          if (isSpanishEntry(top[i].entry) && top[i].score >= Math.max(0.24, (res.score || 0) * 0.6)) { entry = top[i].entry; break; }
        }
      }
      if (lang === 'en' && entry && isSpanishEntry(entry)) {
        var tops = res.topMatches || [];
        for (var j = 0; j < tops.length; j++) {
          if (!isSpanishEntry(tops[j].entry) && tops[j].score >= 0.5) { entry = tops[j].entry; break; }
        }
      }
      return { matched: !!entry && res.matched, entry: res.matched ? entry : null, score: res.score, fallback: res.fallbackAnswer };
    });
  }

  /* ---------- Language ---------- */
  function setLang(next, source) {
    next = next === 'es' ? 'es' : 'en';
    if (next === lang) { refreshLangUi(); return; }
    lang = next;
    try { localStorage.setItem(LS_LANG, lang); } catch (e) {}
    refreshLangUi();
    gaOmni('omni_language_switch', { source: source || 'toggle' });
    if (started && !ended && !flow && stepIndex < STEPS.length) {
      var st = STEPS[stepIndex];
      if (st && st.key !== 'consent') {
        var pr = stepPrompt(st);
        addBotMessage(pr.text, pr.clip, false);
        renderChips(stepChips(st));
      }
    }
    saveState();
  }
  function refreshLangUi() {
    Object.keys(langBtns).forEach(function (k) {
      langBtns[k].setAttribute('aria-pressed', k === lang ? 'true' : 'false');
      langBtns[k].classList.toggle('rc-on', k === lang);
    });
    if (input) input.placeholder = t('placeholder');
    if (toolbar) {
      toolbar.querySelectorAll('[data-k]').forEach(function (b) { b.textContent = t(b.getAttribute('data-k')); });
    }
    var lab = waveStage && waveStage.querySelector('.rc-wave-ai-label');
    if (lab) lab.textContent = t('aiLabel');
    if (speedBtn) speedBtn.setAttribute('aria-label', t('speedLabel'));
    refreshConsultBar();
    setStageStatus(stageMode);
    updatePageChip();
  }

  function updatePageChip() {
    if (!pageChipEl) return;
    var pc = pageContext();
    pageChipEl.innerHTML = '';
    if (pc.sub) pageChipEl.appendChild(el('span', 'rc-page-sub', esc(pc.sub)));
    if (pc.chip && !pc.home) {
      var b = el('button', 'rc-chip rc-page-chip', esc(pc.chip));
      b.type = 'button';
      b.addEventListener('click', function () {
        if (pc.chip === 'Calculator walkthrough' || pc.chip === 'Calculadora') startCalc();
        else handleUserInput(pc.chip);
      });
      pageChipEl.appendChild(b);
    }
    pageChipEl.style.display = (pc.sub || pc.chip) ? '' : 'none';
  }

  /* ---------- Transcript helpers ---------- */
  function record(role, text) {
    transcript.push({ r: role, t: String(text || '') });
    if (transcript.length > 80) transcript = transcript.slice(-80);
  }
  function setCaption(text) {
    if (callCaptionEl && text) callCaptionEl.textContent = text;
    if (captionEl) captionEl.textContent = text || '';
    if (capText && text && text !== '…') capText.textContent = text;
  }

  /* ---------- Flows: quiz, calculator, book, checklist ---------- */
  function actionChips(extra) {
    var list = [];
    (extra || []).forEach(function (x) { list.push(x); });
    return list;
  }

  function renderActionRow() { /* toolbar is static */ }

  function startQuiz() {
    flow = 'quiz'; flowData = { qi: 0 }; quiz = {};
    gaOmni('omni_quiz_start', {});
    addBotMessage(t('quizIntro'), null, false);
    askQuiz();
  }
  function askQuiz() {
    var i = flowData.qi;
    var keys = ['amount', 'rev', 'time', 'use'];
    var prompts = [t('qAmount'), t('qRev'), t('qTime'), t('qUse')];
    var k = keys[i];
    var chips;
    if (k === 'amount') chips = lang === 'es' ? ['$25k–$50k', '$50k–$150k', '$150k+'] : ['$25k–$50k', '$50k–$150k', '$150k+'];
    else chips = stepChips(STEPS.filter(function (s) { return s.key === (k === 'rev' ? 'rev' : k === 'time' ? 'time' : 'use'); })[0]);
    addBotMessage(prompts[i], null, false);
    renderChips(chips);
  }
  function handleQuiz(text) {
    var keys = ['amount', 'rev', 'time', 'use'];
    var k = keys[flowData.qi];
    quiz[k] = text;
    if (!data[k]) data[k] = text;
    flowData.qi++;
    if (flowData.qi < 4) { askQuiz(); saveState(); return; }
    flow = null;
    gaOmni('omni_quiz_complete', {});
    var opts = suggestOptions(quiz);
    addSummaryCard(t('quizDone'), [
      (lang === 'es' ? 'Capital: ' : 'Capital: ') + quiz.amount,
      (lang === 'es' ? 'Ingreso mensual: ' : 'Monthly revenue: ') + quiz.rev,
      (lang === 'es' ? 'Tiempo en negocio: ' : 'Time in business: ') + quiz.time,
      (lang === 'es' ? 'Uso de fondos: ' : 'Use of funds: ') + quiz.use,
      t('discuss') + ': ' + opts.join(', ')
    ], t('disclaimer'));
    addConsultantOffer('quiz');
    renderChips([t('cont'), t('checklist')]);
    saveState();
  }
  function suggestOptions(q) {
    var use = String(q.use || '').toLowerCase();
    var time = String(q.time || '').toLowerCase();
    var es = lang === 'es';
    var out = [];
    if (/equip/.test(use)) out.push(es ? 'financiamiento de equipo' : 'equipment financing');
    if (/real estate|bienes|property/.test(use)) out.push(es ? 'bienes raíces comerciales' : 'commercial real estate options');
    if (/payroll|n[oó]mina|invent/.test(use)) out.push(es ? 'capital de trabajo o factoraje' : 'working capital or invoice-based options');
    if (/expansion|expansi/.test(use)) out.push(es ? 'capital de trabajo o línea de crédito' : 'working capital or a business line of credit');
    if (!out.length) out.push(es ? 'capital de trabajo' : 'working capital');
    if (/under 6|menos de 6|6–12|6-12/.test(time)) out.push(es ? 'opciones para negocios nuevos (según perfil)' : 'newer-business options (depending on profile)');
    else out.push(es ? 'línea de crédito comercial' : 'a business line of credit');
    return out;
  }

  function startCalc() {
    flow = 'calc'; calc = {};
    gaOmni('omni_calc_start', {});
    addBotMessage(t('calcIntro'), null, false);
    renderChips(['$25k–$50k', '$50k–$150k', '$150k+']);
  }
  function parseMoney(s) {
    var m = String(s || '').toLowerCase().replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(k|mil|m)?/);
    if (!m) return null;
    var n = parseFloat(m[1]);
    if (m[2] === 'k' || m[2] === 'mil') n *= 1000;
    if (m[2] === 'm') n *= 1000000;
    return n;
  }
  function handleCalc(text) {
    if (!calc.amountText) {
      calc.amountText = text;
      var nums = String(text).match(/\d[\d,.]*\s*(?:k|mil|m)?/gi) || [];
      var vals = nums.map(parseMoney).filter(function (x) { return x; });
      calc.low = vals.length ? Math.min.apply(null, vals) : null;
      calc.high = vals.length > 1 ? Math.max.apply(null, vals) : calc.low;
      if (/\+/.test(text) && calc.low) calc.high = null;
      if (!data.amount && isValidFundingAmount(text)) data.amount = text;
      addBotMessage(t('calcMonths'), null, false);
      renderChips(t('months'));
      return;
    }
    var mm = String(text).match(/\d+/);
    calc.months = mm ? parseInt(mm[0], 10) : null;
    flow = null;
    var lines = [(lang === 'es' ? 'Monto indicado: ' : 'Amount you mentioned: ') + calc.amountText, (lang === 'es' ? 'Periodo: ' : 'Period: ') + text];
    if (calc.low && calc.months) {
      var perLo = Math.round(calc.low / calc.months), perHi = calc.high ? Math.round(calc.high / calc.months) : null;
      var fmt = function (n) { return '$' + n.toLocaleString('en-US'); };
      lines.push(t('runway') + ' ' + fmt(perLo) + (perHi && perHi !== perLo ? '–' + fmt(perHi) : '') + (lang === 'es' ? ' por mes.' : ' per month.'));
    }
    lines.push(t('discuss') + ': ' + (lang === 'es' ? 'capital de trabajo, línea de crédito o financiamiento de equipo, según el uso.' : 'working capital, a line of credit, or equipment financing, depending on use.'));
    addSummaryCard(t('calcDone'), lines, t('disclaimer'));
    gaOmni('omni_calc_complete', {});
    renderChips([t('book'), t('cont'), t('quiz')]);
    saveState();
  }

  function addSummaryCard(title, lines, fine) {
    var safeTitle = complianceGuard(title, false);
    record('bot', safeTitle + ' ' + lines.join(' | '));
    var row = el('div', 'rc-row rc-bot');
    row.appendChild(el('div', 'rc-mini', BIRD_SVG));
    var card = el('div', 'rc-summary rc-v2-card');
    card.appendChild(el('b', '', esc(safeTitle)));
    var ul = el('ul', 'rc-v2-list');
    lines.forEach(function (l) { ul.appendChild(el('li', '', esc(complianceGuard(l, false)))); });
    card.appendChild(ul);
    if (fine) card.appendChild(el('p', 'rc-consent-fine', esc(fine)));
    row.appendChild(card);
    msgs.appendChild(row);
    setCaption(safeTitle);
    scrollDown();
  }

  function startBook() {
    flow = 'book'; flowData = { step: data.name ? (data.phone ? 'when' : 'phone') : 'name' };
    leadKind = 'book';
    gaOmni('omni_book_call', { hours: isBusinessHoursET() ? 'live' : 'after' });
    var hrs = isBusinessHoursET();
    addNotice(hrs
      ? (lang === 'es' ? 'Estamos disponibles ahora (lun–vie, 9 AM–6 PM ET). También puedes llamar al ' : 'We’re available now (Mon–Fri, 9 AM–6 PM ET). You can also call ') + PHONE_DISPLAY + '.'
      : (lang === 'es' ? 'Ahora estamos fuera de horario. Deja tus datos y un especialista te contactará la próxima mañana hábil.' : 'We’re after hours right now. Leave your details and a specialist will follow up the next business morning.'));
    addCallLink();
    bookAsk();
  }
  function addCallLink() {
    var row = el('div', 'rc-row rc-bot');
    var a = el('a', 'rc-cta rc-cta-outline rc-v2-call', esc(t('callNow') + PHONE_DISPLAY));
    a.href = PHONE_TEL;
    row.appendChild(a);
    msgs.appendChild(row);
    scrollDown();
  }
  function bookAsk() {
    var s = flowData.step;
    if (s === 'name') { addBotMessage(t('bookIntro'), null, false); renderChips(null); }
    else if (s === 'phone') { addBotMessage(t('bookPhone'), null, false); renderChips(null); }
    else if (s === 'when') { addBotMessage(t('bookWhen'), null, false); renderChips(t('times')); }
    else if (s === 'consent') { renderLeadConsent('book'); }
  }
  function handleBook(text) {
    var s = flowData.step;
    if (s === 'name') { data.name = text; flowData.step = 'phone'; }
    else if (s === 'phone') {
      if (text.replace(/\D/g, '').length < 7) { addBotMessage(t('badPhone'), null, false); return; }
      data.phone = text; flowData.step = 'when';
    } else if (s === 'when') { data.callback = text; flowData.step = 'consent'; }
    else if (s === 'consent') {
      if (/^(yes|s[ií]|yeah|ok|okay|claro)\b/i.test(text)) { if (consentCheckbox) consentCheckbox.checked = true; submitLeadForm('book'); }
      return;
    }
    bookAsk();
  }

  function startChecklist() {
    flow = 'checklist'; leadKind = 'checklist';
    gaOmni('omni_checklist_offer', {});
    addBotMessage(t('checkIntro'), null, false);
    var row = el('div', 'rc-row rc-bot');
    var a = el('a', 'rc-cta rc-cta-secondary', esc(t('download')));
    a.href = CHECKLIST_URL; a.target = '_blank'; a.rel = 'noopener';
    row.appendChild(a);
    msgs.appendChild(row);
    scrollDown();
    renderChips([t('cont'), t('book')]);
  }
  function handleChecklist(text) {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
      data.email = text;
      flow = null;
      renderLeadConsent('checklist');
      return false;
    }
    return true; /* not an email: let normal handling continue */
  }

  /* Lead consent card for book/checklist (separate from intake consent) */
  function renderLeadConsent(kind) {
    renderChips(null);
    var row = el('div', 'rc-row rc-bot');
    row.appendChild(el('div', 'rc-mini', BIRD_SVG));
    var card = el('div', 'rc-consent-card');
    var lbl = el('label', 'rc-consent-label');
    consentCheckbox = document.createElement('input');
    consentCheckbox.type = 'checkbox';
    consentCheckbox.checked = false;
    consentCheckbox.id = 'rc-consent-chk';
    lbl.appendChild(consentCheckbox);
    lbl.appendChild(document.createTextNode(kind === 'checklist' ? t('consentCheck') : t('consentBook')));
    card.appendChild(lbl);
    card.appendChild(el('p', 'rc-consent-fine', lang === 'es'
      ? 'Raven Advance es un corredor de financiamiento comercial, no un prestamista. El consentimiento no es condición para financiamiento. Ver <a href="/privacy">Privacidad</a>.'
      : 'Raven Advance is a business funding advisor, not a direct lender. We connect businesses with third-party funding partners. Consent is not a condition of funding. See <a href="/privacy">Privacy Policy</a>.'));
    var tsSlot = el('div', 'rc-ts-slot');
    card.appendChild(tsSlot);
    consentErr = el('div', 'rc-consent-err');
    card.appendChild(consentErr);
    var btns = el('div', 'rc-consent-btns');
    consentSubmitBtn = el('button', 'rc-cta rc-cta-primary', t('submit'));
    consentSubmitBtn.type = 'button';
    consentSubmitBtn.addEventListener('click', function () { submitLeadForm(kind); });
    btns.appendChild(consentSubmitBtn);
    card.appendChild(btns);
    row.appendChild(card);
    msgs.appendChild(row);
    scrollDown();
    loadTurnstile(tsSlot, function () {});
  }

  function buildLeadSummary() {
    var lines = [
      'Omni website assistant summary',
      'Reference code: ' + getRefCode(),
      'Request type: ' + leadKind,
      'Funding amount: ' + (data.amount || 'Not provided'),
      'Business type: ' + (data.biz || 'Not provided'),
      'Time in business: ' + (data.time || 'Not provided'),
      'Avg monthly revenue: ' + (data.rev || 'Not provided'),
      'Use of funds: ' + (data.use || 'Not provided')
    ];
    if (data.callback) lines.push('Callback preference: ' + data.callback);
    if (data.readinessScore != null) lines.push('File Readiness Score: ' + data.readinessScore + '/100');
    if (data.rescueLane) lines.push('Rescue lane: ' + data.rescueLane);
    if (data.mcaPositions) lines.push('Active MCA positions: ' + data.mcaPositions + (data.mcaWeekly ? ' (~' + data.mcaWeekly + '/wk)' : ''));
    lines.push('Consultant brief: urgency=' + (urgencyLabel(data.urgency || profile.urgency) || 'not stated') + '; situation=' + (situationLabel(data.situation || profile.situation || pageSituation()) || 'not stated') + '; industry=' + (data.biz || profile.businessType || 'not stated') + '; amount=' + (data.amount || profile.amount || 'not stated'));
    if (quiz && quiz.amount) lines.push('Quiz: ' + [quiz.amount, quiz.rev, quiz.time, quiz.use].join(' / '));
    if (questionsAsked.length) lines.push('Questions asked: ' + questionsAsked.slice(-8).join(' | '));
    lines.push('Page: ' + location.href.split('#')[0]);
    lines.push('Language: ' + lang);
    lines.push('Submitted: ' + (isBusinessHoursET() ? 'during business hours' : 'after hours'));
    return lines.join(' | ');
  }

  function contactFallbackUrl() {
    var qs = new URLSearchParams({
      name: data.name || '', business: data.biz || '', phone: data.phone || '', email: data.email || '',
      need: mapNeed(data.use), message: buildLeadSummary()
    });
    return '/contact?' + qs.toString();
  }

  function leadDone(method, kind) {
    gaOmni('omni_lead_submit', { method: method, kind: kind || leadKind });
    var live = isBusinessHoursET();
    if (method === 'api') addBotMessage(live ? t('sentLive') : t('sentAfter'), null, false);
    else {
      addBotMessage(t('handoff'), null, false);
      var row = el('div', 'rc-row rc-bot');
      var a = el('a', 'rc-cta rc-cta-primary', lang === 'es' ? 'Completar formulario prellenado' : 'Complete pre-filled contact form');
      a.href = contactFallbackUrl();
      row.appendChild(a);
      msgs.appendChild(row);
    }
    if (kind === 'checklist') {
      var r2 = el('div', 'rc-row rc-bot');
      var d = el('a', 'rc-cta rc-cta-secondary', esc(t('download')));
      d.href = CHECKLIST_URL; d.target = '_blank'; d.rel = 'noopener';
      r2.appendChild(d); msgs.appendChild(r2);
    }
    flow = null;
    renderChips([t('cont')]);
    scrollDown();
    saveState();
  }

  function submitLeadForm(kind) {
    if (!consentCheckbox || !consentCheckbox.checked) {
      if (consentErr) { consentErr.textContent = t('needConsent'); consentErr.classList.add('rc-show'); }
      return;
    }
    if (consentErr) consentErr.classList.remove('rc-show');
    var token = tsToken;
    if (!token && window.turnstile && tsWidgetId !== null) { try { token = window.turnstile.getResponse(tsWidgetId) || ''; } catch (e) {} }
    if (!token) { leadDone('handoff', kind); return; }
    if (consentSubmitBtn) { consentSubmitBtn.disabled = true; consentSubmitBtn.textContent = '…'; }
    var payload = {
      name: data.name || (kind === 'checklist' ? 'Checklist request' : kind === 'callback' ? 'Callback request' : ''),
      business: data.biz || '', phone: data.phone || '', email: data.email || '',
      need: mapNeed(data.use), message: buildLeadSummary(),
      monthlyRevenue: mapMonthlyRevenue(data.rev), timeInBusiness: mapTimeInBusiness(data.time),
      consent: true, sms_opt_in: kind !== 'checklist', sms_consent_version: 'ravenadv-receptionist-2026-12-26',
      ref_code: getRefCode(), readiness_score: data.readinessScore || null, rescue_lane: data.rescueLane || '', urgency: data.urgency || profile.urgency || '',
      page_path: location.pathname, source: 'ravenadv.biz Omni v4 (' + kind + ')', turnstile_token: token
    };
    fetch(LEAD_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (res) { if (!res.ok) throw new Error('status'); leadDone('api', kind); })
      .catch(function () { leadDone('handoff', kind); });
  }

  /* ---------- Knowledge answer rendering ---------- */
  function answerFromKnowledge(text) {
    var asked = askedIdentity(text);
    questionsAsked.push(text.slice(0, 120));
    setStageStatus('thinking');
    return queryKnowledge(text).then(function (res) {
      var ans, follow = '', id = null;
      if (res && res.matched && res.entry) {
        ans = res.entry.answer; follow = res.entry.followUp || ''; id = res.entry.id;
        gaOmni('omni_kb_match', { entry: id, score: res.score });
      } else {
        ans = lang === 'es'
          ? 'No estoy seguro de ese detalle, así que te conecto con un especialista: llama al (202) 517-8731 o escribe a sales@ravenadv.org.'
          : 'I’m not sure on that exact detail, so a specialist can give you a straight answer: call (202) 517-8731 or email sales@ravenadv.org.';
        gaOmni('omni_kb_miss', {});
      }
      ans = complianceGuard(ans, asked);
      addBotMessage(ans, null, false);
      if (lang === 'en' && !flow && !ended && stepIndex < 5) {
        renderChips(null);
        if (!isSpeakingNow) setStageStatus(listening ? 'listening' : 'idle');
        saveState();
        return true;
      }
      if (follow) {
        follow = complianceGuard(follow, false);
        addNotice(follow);
        record('bot', follow);
      }
      var chips = [];
      if (follow && follow.length <= 70) chips.push(follow);
      t('followups').forEach(function (f) { if (chips.indexOf(f) < 0) chips.push(f); });
      if (!ended && stepIndex < STEPS.length) chips.push(t('cont'));
      renderChips(chips.slice(0, 5));
      offerCobrowseForQuery(text);
      if (!isSpeakingNow) setStageStatus(listening ? 'listening' : 'idle');
      saveState();
      return true;
    });
  }

  function isQuestionLike(text) {
    var s = String(text || '').trim();
    if (/[?¿]/.test(s)) return true;
    if (/^(what|how|why|when|where|who|which|can|could|do|does|did|is|are|will|would|should|tell me|explain|qué|que|cómo|como|cuánto|cuanto|cuál|cual|dónde|donde|quién|quien|puedo|pueden|tienen|son|es)\b/i.test(s)) return true;
    if (s.split(/\s+/).length >= 5 && /\b(funding|fund|loan|capital|credit|document|qualify|lender|broker|financiamiento|documentos|requisitos)\b/i.test(s)) return true;
    return false;
  }
  function isChipAnswer(text) {
    var st = STEPS[stepIndex];
    if (!st) return false;
    var all = (st.chips || []).concat(ES_CHIPS[st.key] || []);
    return all.some(function (c) { return c.toLowerCase() === String(text).toLowerCase(); });
  }
  function isActionLabel(text) {
    var s = String(text).toLowerCase();
    var all = [T.en, T.es];
    for (var i = 0; i < all.length; i++) {
      var o = all[i];
      if (s === o.quiz.toLowerCase()) return 'quiz';
      if (s === o.calc.toLowerCase()) return 'calc';
      if (s === o.book.toLowerCase()) return 'book';
      if (s === o.checklist.toLowerCase()) return 'checklist';
      if (s === o.cont.toLowerCase()) return 'cont';
    }
    if (/^(book a call|schedule a call|talk to a specialist|agendar llamada|hablar con un especialista)$/i.test(s)) return 'book';
    return null;
  }

  function continueIntake() {
    flow = null;
    if (ended) { renderChips([t('book'), t('checklist')]); return; }
    var st = STEPS[stepIndex];
    if (!st) return;
    if (st.key === 'consent') { renderConsentStep(); return; }
    var pr = stepPrompt(st);
    addBotMessage(pr.text, pr.clip, false);
    renderChips(stepChips(st));
  }

  /* ---------- Exit intent ---------- */
  function setupExitIntent() {
    if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;
    document.addEventListener('mouseout', function (e) {
      if (e.relatedTarget || e.clientY > 4) return;
      try { if (sessionStorage.getItem(SS_EXIT) === '1' || sessionStorage.getItem(SESSION_DISMISSED_KEY) === '1') return; } catch (x) {}
      if (panel.classList.contains('rc-open') || started) return;
      if (isExcludedPath()) return;
      try { sessionStorage.setItem(SS_EXIT, '1'); } catch (x) {}
      showExitNudge();
    });
  }
  function showExitNudge() {
    if (exitNudge) return;
    exitNudge = el('div', 'rc-exit');
    exitNudge.setAttribute('role', 'dialog');
    exitNudge.setAttribute('aria-label', t('exit'));
    exitNudge.appendChild(el('p', '', esc(t('exit'))));
    var yes = el('button', 'rc-cta rc-cta-primary', esc(t('exitYes')));
    yes.type = 'button';
    yes.addEventListener('click', function () {
      hideExitNudge();
      openPanel('exit');
      startChecklist();
    });
    var no = el('button', 'rc-head-btn rc-exit-close', '&times;');
    no.type = 'button';
    no.setAttribute('aria-label', 'Dismiss');
    no.addEventListener('click', hideExitNudge);
    exitNudge.appendChild(yes);
    exitNudge.appendChild(no);
    document.body.appendChild(exitNudge);
    gaOmni('omni_exit_nudge', {});
  }
  function hideExitNudge() { if (exitNudge) { exitNudge.remove(); exitNudge = null; } }

  /* ---------- Preload greeting ---------- */
  function preloadGreeting() {
    if (greetingPreloaded) return;
    greetingPreloaded = true;
    try {
      var l = document.createElement('link');
      l.rel = 'preload'; l.as = 'audio'; l.href = VOICE_BASE + 'greeting.mp3' + ASSET_V;
      document.head.appendChild(l);
    } catch (e) {}
    loadKnowledge();
  }


  /* ---------- Warm companion + per-person memory (Max, Dec 26 5:08 PM ET) ---------- */
  var LS_PROFILE = 'rcOmniProfile_v2';
  var profile = { firstName: '', businessType: '', amount: '', city: '', topics: [], visits: 0, urgency: '', situation: '' };

  function loadProfile() {
    try {
      var raw = localStorage.getItem(LS_PROFILE);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          profile = Object.assign(profile, p);
          if (sanitizeFundingFields(profile, true)) saveProfile();
        }
      }
    } catch (e) {}
  }
  function saveProfile() {
    try { localStorage.setItem(LS_PROFILE, JSON.stringify(profile)); } catch (e) {}
  }
  function pageCity() {
    var m = (location.pathname || '').toLowerCase().match(/\/locations\/([a-z-]+)-business-funding/);
    if (!m) return '';
    var STATES = ['alabama','alaska','arizona','arkansas','california','colorado','connecticut','delaware','florida','georgia','hawaii','idaho','illinois','indiana','iowa','kansas','kentucky','louisiana','maine','maryland','massachusetts','michigan','minnesota','mississippi','missouri','montana','nebraska','nevada','ohio','oklahoma','oregon','pennsylvania','tennessee','texas','utah','vermont','virginia','washington','wisconsin','wyoming'];
    var parts = m[1].split('-');
    if (parts.length > 1 && STATES.indexOf(parts[parts.length - 1]) >= 0) parts = parts.slice(0, -1);
    return parts.map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
  }
  function cleanFirstName(full) {
    var s = String(full || '').trim().split(/\s+/)[0] || '';
    s = s.replace(/[^\p{L}'-]/gu, '');
    if (!s || s.length > 20 || /^(test|checklist)$/i.test(s)) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function syncProfile() {
    if (data.name) { var fn = cleanFirstName(data.name); if (fn) profile.firstName = fn; }
    if (data.biz && isValidBusinessType(data.biz)) profile.businessType = String(data.biz).slice(0, 60);
    if (data.amount && isValidFundingAmount(data.amount)) profile.amount = String(data.amount).slice(0, 40);
    var c = pageCity(); if (c) profile.city = c;
    profile.topics = questionsAsked.slice(-6);
    if (data.urgency) profile.urgency = data.urgency;
    if (data.situation) profile.situation = data.situation;
    saveProfile();
  }
  function firstName() { return profile.firstName || cleanFirstName(data.name); }

  function warmAck(stepKey, answer) {
    var n = firstName();
    var es = lang === 'es';
    var a = String(answer || '').trim();
    var short = a.length <= 40 ? a : '';
    var name = n ? ', ' + n : '';
    switch (stepKey) {
      case 'amount':
        return es ? ('Perfecto' + name + (short ? ', ' + amountPhrase(short, true) : '') + '. Gracias por contarme.') : ('Got it' + name + (short ? ', ' + amountPhrase(short, false) : '') + '. Thanks for telling me.');
      case 'biz':
        return es ? ('Me encanta' + name + '. Gracias por compartirlo.') : ('Love it' + name + '. Thanks for sharing that.');
      case 'time':
        return es ? ('Entendido' + name + ', gracias.') : ('Makes sense' + name + ', thanks.');
      case 'rev':
        return es ? ('Gracias' + name + ', eso ayuda mucho.') : ('Thanks' + name + ', that helps a lot.');
      case 'use':
        return es ? ('Perfecto' + name + '.') : ('Perfect' + name + '.');
      case 'name':
        return n ? (es ? ('Mucho gusto, ' + n + '.') : ('Nice to meet you, ' + n + '.')) : '';
      case 'phone':
        return es ? ('Gracias' + name + '.') : ('Thanks' + name + '.');
      case 'email':
        return es ? ('Perfecto' + name + '.') : ('Great' + name + '.');
      default:
        return '';
    }
  }

  function amountPhrase(a, es) {
    var s = String(a || '').trim();
    if (/^(under|menos de|below|less than|up to|hasta)\b/i.test(s)) return es ? (/^menos de/i.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : 'menos de ' + s) : (/^under/i.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : 'under ' + s);
    if (/^(not sure|no estoy)/i.test(s)) return es ? 'un monto aún por definir' : 'an amount you’re still deciding on';
    if (/\+$/.test(s) || /\d\s*[kK]?\s*[–-]\s*\$?\d/.test(s)) return s;
    return (es ? 'unos ' : 'around ') + s;
  }

  function returningGreeting() {
    var n = profile.firstName;
    if (!n) return '';
    var es = lang === 'es';
    var bits = [];
    if (profile.amount) bits.push(amountPhrase(profile.amount, es));
    if (profile.businessType) bits.push((es ? 'para tu negocio de ' : 'for your ') + profile.businessType + (es ? '' : ' business'));
    var s = es ? ('¡Hola de nuevo, ' + n + '!') : ('Welcome back, ' + n + '!');
    if (bits.length) s += es ? (' La última vez hablamos de ' + bits.join(' ') + '.') : (' Last time we talked about ' + bits.join(' ') + '.');
    if (profile.urgency === 'week') s += es ? ' Me dijiste que lo necesitabas esta semana.' : ' You mentioned needing it this week.';
    s += es ? ' Sigamos donde lo dejamos.' : ' Let’s pick up where we left off.';
    return s;
  }


  /* ======================================================================
     Omni v3 (20261226e): consultant on the line in one tap, 3-tap urgency
     triage, sharper copy, faster first answer (library preloaded on idle).
     ====================================================================== */
  var triageStage = null; /* null | 'urgency' | 'industry' | 'done' */
  var consultBar = null, consultCall = null, consultCb = null, consultStatus = null;

  var URGENCY = {
    week: { en: 'Need it this week', es: 'Lo necesito esta semana' },
    plan: { en: 'Planning ahead', es: 'Estoy planificando' },
    compare: { en: 'Comparing options', es: 'Estoy comparando' }
  };
  var SITUATIONS = {
    payroll: { en: 'Payroll crunch', es: 'Nómina urgente', kw: /payroll|n[oó]mina|pay (my )?(staff|employees|crew)/i },
    equipment: { en: 'Equipment broke down', es: 'Equipo dañado', kw: /equipment (broke|break|down|repair)|broke down|repair|breakdown|equipo (dañado|roto|descompuesto)|reparaci/i },
    inventory: { en: 'Inventory / supplies', es: 'Inventario / insumos', kw: /inventor|supplies|stock|insumos/i },
    decline: { en: 'Bank turned me down', es: 'El banco me rechazó', kw: /bank (turned|declin|said no|reject)|declined|turned down|rejected|banco (me )?(rechaz|neg)|rechazad/i },
    mca: { en: 'MCA payment relief', es: 'Alivio de pagos MCA', kw: /\bmca|merchant cash|stacked|daily payment|weekly payment|adelanto|pagos diarios/i },
    cash: { en: 'Cash flow gap', es: 'Hueco de flujo de caja', kw: /cash ?flow|cash crunch|short on cash|gap|flujo de caja|falta de efectivo/i },
    expansion: { en: 'Growth / expansion', es: 'Crecimiento / expansión', kw: /expan|grow|growth|new location|hire|crec|nueva ubicaci/i }
  };

  function L(o) { return lang === 'es' ? o.es : o.en; }
  function urgencyLabel(k) { return k && URGENCY[k] ? URGENCY[k].en : ''; }
  function situationLabel(k) { return k && SITUATIONS[k] ? SITUATIONS[k].en : ''; }
  function urgencyChips() { return ['week', 'plan', 'compare'].map(function (k) { return L(URGENCY[k]); }); }
  function pageSituation() {
    var p = (location.pathname || '').toLowerCase();
    if (/payroll/.test(p)) return 'payroll';
    if (/equipment/.test(p)) return 'equipment';
    if (/inventory|seasonal/.test(p)) return 'inventory';
    if (/bank-decline|declin/.test(p)) return 'decline';
    if (/invoice/.test(p)) return 'cash';
    if (/emergency/.test(p)) return 'cash';
    return '';
  }
  function openingChips() {
    var es = lang === 'es';
    var base = (stepChips(STEPS[0]) || []).slice(0, 4);
    var extra = [
      es ? 'Banco Dijo No' : 'Bank Said No',
      es ? 'Alivio MCA' : 'MCA Relief',
      es ? 'Puntaje de Archivo (30s)' : '30s Readiness Score',
      es ? 'Guíame en esta página' : 'Guide me on this page',
      es ? 'Hablar con un consultor' : 'Talk to a consultant'
    ];
    return base.concat(extra);
  }
  function matchUrgency(text) {
    var s = String(text || '').toLowerCase();
    for (var k in URGENCY) { if (s === URGENCY[k].en.toLowerCase() || s === URGENCY[k].es.toLowerCase()) return k; }
    return '';
  }
  function matchSituation(text) {
    var s = String(text || '').trim().toLowerCase();
    for (var k in SITUATIONS) {
      if (s === SITUATIONS[k].en.toLowerCase() || s === SITUATIONS[k].es.toLowerCase()) return k;
    }
    if (s.split(/\s+/).length <= 7) {
      for (var k2 in SITUATIONS) { if (SITUATIONS[k2].kw.test(s)) return k2; }
    }
    return '';
  }
  function isConsultantAsk(text) {
    return /^(talk to a consultant|speak (to|with) a consultant|consultant|call a consultant|hablar con un consultor|consultor)$/i.test(String(text || '').trim());
  }
  function isHighAmount(a) {
    var s = String(a || '').toLowerCase();
    if (/\$?\s*(150|200|250|300|400|500)\s*k|\$500k\+|\$150k/.test(s)) return true;
    var n = parseMoney(s);
    return !!(n && n >= 100000);
  }
  function detectUrgencyInText(text) {
    var s = String(text || '').toLowerCase();
    if (/\b(this week|today|tomorrow|asap|urgent|urgently|right away|immediately|emergency|esta semana|hoy|mañana|urgente|ya mismo|emergencia)\b/.test(s)) return 'week';
    return '';
  }

  function noteHighIntent(text) {
    var s = String(text || '');
    var sit = '';
    for (var k in SITUATIONS) { if (SITUATIONS[k].kw.test(s)) { sit = k; break; } }
    if (sit && !data.situation) { data.situation = sit; profile.situation = sit; saveProfile(); }
    var du = detectUrgencyInText(s);
    if (du && !data.urgency) { data.urgency = du; profile.urgency = du; saveProfile(); }
    if (sit === 'decline' || sit === 'mca' || sit === 'payroll' || du === 'week') {
      setTimeout(function () { addConsultantOffer(sit || 'urgent'); }, 60);
    }
  }

  function handleTriageInput(text) {
    var st = STEPS[stepIndex];
    if (ended || flow) return false;
    if (isConsultantAsk(text)) { showConsultantChoice(); return true; }
    var u = matchUrgency(text);
    var sit = matchSituation(text);

    if (triageStage === 'urgency') {
      if (u) { setUrgency(u); askIndustryAfterUrgency(); return true; }
      if (sit) { setSituation(sit); askIndustryAfterUrgency(); return true; }
      if (isChipAnswer(text) || isQuestionLike(text)) { triageStage = null; return false; }
      /* free text: treat as urgency note, move on */
      if (detectUrgencyInText(text)) setUrgency('week');
      triageStage = null;
      return false;
    }

    if (st && st.key === 'amount' && !data.amount) {
      var du = detectUrgencyInText(text);
      if (u || sit || du) {
        if (u || du) setUrgency(u || du);
        if (sit) setSituation(sit);
        triageStage = 'industry';
        var n = firstName();
        var lead = (u || du) === 'week'
          ? (lang === 'es' ? 'Entendido' + (n ? ', ' + n : '') + ', vamos rápido.' : 'Understood' + (n ? ', ' + n : '') + ', let’s move fast.')
          : (lang === 'es' ? 'Entendido' + (n ? ', ' + n : '') + '.' : 'Got it' + (n ? ', ' + n : '') + '.');
        addBotMessage(lead + ' ' + (lang === 'es' ? '¿Qué tipo de negocio tienes?' : 'What kind of business do you run?'), null, false);
        renderChips(stepChips(STEPS[1]));
        if ((u || du) === 'week' || sit === 'decline' || sit === 'mca' || sit === 'payroll') addConsultantOffer('urgent');
        return true;
      }
      return false;
    }

    if (triageStage === 'industry' && !data.biz && st && st.key === 'amount') {
      if (isQuestionLike(text)) return false;
      if (isValidBusinessType(text)) data.biz = text;
      stepIndex = Math.max(stepIndex, 2); /* biz answered; next intake step is time */
      syncProfile();
      triageStage = 'done';
      showTailoredPath(warmAck('biz', text));
      return true;
    }
    if (sit && st && !/^(name|phone|email|consent)$/.test(st.key) && String(text).trim().split(/\s+/).length <= 4) {
      setSituation(sit);
      showTailoredPath('');
      return true;
    }
    return false;
  }

  function setUrgency(k) { data.urgency = k; profile.urgency = k; saveProfile(); gaOmni('omni_urgency', { urgency: k }); }
  function setSituation(k) { data.situation = k; profile.situation = k; if (!data.use) data.use = SITUATIONS[k].en; saveProfile(); gaOmni('omni_situation', { situation: k }); }

  function askIndustryAfterUrgency() {
    triageStage = 'industry';
    var n = firstName();
    var u = data.urgency;
    var lead;
    if (u === 'week') lead = lang === 'es' ? 'Entendido' + (n ? ', ' + n : '') + ', vamos rápido.' : 'Understood' + (n ? ', ' + n : '') + ', let’s move fast.';
    else if (u === 'plan') lead = lang === 'es' ? 'Bien' + (n ? ', ' + n : '') + ', planificar con tiempo ayuda.' : 'Good' + (n ? ', ' + n : '') + ', planning ahead helps.';
    else if (u === 'compare') lead = lang === 'es' ? 'Perfecto' + (n ? ', ' + n : '') + ', comparar es inteligente.' : 'Smart' + (n ? ', ' + n : '') + ', comparing options is the right move.';
    else lead = lang === 'es' ? 'Gracias' + (n ? ', ' + n : '') + '.' : 'Thanks' + (n ? ', ' + n : '') + '.';
    addBotMessage(lead + ' ' + (lang === 'es' ? '¿Qué tipo de negocio tienes?' : 'What kind of business do you run?'), null, false);
    renderChips(stepChips(STEPS[1]));
  }

  function pathFor(sit, biz) {
    var es = lang === 'es';
    var b = String(biz || '').toLowerCase();
    switch (sit) {
      case 'payroll': return es ? 'Para nómina, normalmente revisamos capital de trabajo a corto plazo según tus depósitos.' : 'For payroll, we usually review short-term working capital based on your deposits.';
      case 'equipment': return es ? 'Para un equipo dañado, revisamos financiamiento de equipo y capital de trabajo para la reparación.' : 'For a breakdown, we review equipment financing and working capital for the repair.';
      case 'inventory': return es ? 'Para inventario, revisamos capital de trabajo y opciones basadas en ventas o facturas.' : 'For inventory, we review working capital and sales- or invoice-based options.';
      case 'decline': return es ? 'Un rechazo del banco no cierra todas las puertas: comparamos socios externos que evalúan depósitos y flujo de caja.' : 'A bank decline doesn’t close every door. We compare third-party partners that weigh deposits and cash flow.';
      case 'mca': return es ? 'Para pagos diarios o semanales pesados, revisamos opciones de consolidación o refinanciamiento con un especialista.' : 'For heavy daily or weekly payments, a specialist can review consolidation or refinance options with you.';
      case 'expansion': return es ? 'Para crecer, revisamos líneas de crédito y capital de trabajo según tu perfil.' : 'For growth, we review lines of credit and working capital based on your profile.';
      case 'cash': return es ? 'Para un hueco de flujo de caja, revisamos capital de trabajo y opciones basadas en facturas.' : 'For a cash-flow gap, we review working capital and invoice-based options.';
    }
    if (/truck|freight|cami/.test(b)) return es ? 'Para camiones, revisamos capital de trabajo, equipo y opciones para cubrir combustible y reparaciones mientras esperas pagos.' : 'For trucking, we review working capital, equipment, and options to cover fuel and repairs while you wait on payments.';
    if (/restaurant|comida/.test(b)) return es ? 'Para restaurantes, revisamos capital de trabajo para nómina, inventario y equipo.' : 'For restaurants, we review working capital for payroll, inventory, and equipment.';
    if (/construct|oficio/.test(b)) return es ? 'Para contratistas, revisamos capital de trabajo para materiales y nómina entre pagos del proyecto.' : 'For contractors, we review working capital for materials and payroll between project payments.';
    return es ? 'Revisamos capital de trabajo, líneas de crédito y financiamiento de equipo según tu negocio.' : 'We review working capital, lines of credit, and equipment financing based on your business.';
  }

  function showTailoredPath(ack) {
    var es = lang === 'es';
    var n = firstName();
    var sit = data.situation || pageSituation();
    var amt = data.amount ? amountPhrase(data.amount, es) : '';
    var biz = data.biz || '';
    var head = es ? 'Tu ruta' + (n ? ', ' + n : '') + ':' : 'Your path' + (n ? ', ' + n : '') + ':';
    var bits = [];
    if (amt) bits.push(amt);
    if (biz) bits.push(biz);
    if (data.urgency) bits.push(L(URGENCY[data.urgency]).toLowerCase());
    var lines = [];
    if (bits.length) lines.push(bits.join(' · '));
    lines.push(pathFor(sit, biz));
    lines.push(es ? 'Un consultor puede revisar tu caso contigo, sin compromiso.' : 'A consultant can review your situation with you, no obligation.');
    if (ack) addNotice(ack);
    addSummaryCard(head, lines, es ? 'Raven Advance es un corredor de financiamiento comercial, no un prestamista. La aprobación depende de los socios financieros externos.' : 'Raven Advance is a business funding advisor, not a direct lender. We connect businesses with third-party funding partners. Approval depends on third-party funding partners.');
    if (!msgs.querySelector('.rc-offer')) addConsultantOffer('path'); /* v3: don't stack a second identical offer */
    renderChips([es ? 'Continuar mi solicitud' : 'Continue my request', t('quiz'), t('checklist')]);
    syncProfile();
    saveState();
  }

  function showConsultantChoice() {
    var es = lang === 'es';
    var live = isBusinessHoursET();
    addBotMessage(live
      ? (es ? 'Claro. Llama ahora al ' + PHONE_DISPLAY + ' o pide que un consultor te llame en unos 10 minutos.' : 'Sure. Call now at ' + PHONE_DISPLAY + ', or ask a consultant to call you back in about 10 minutes.')
      : (es ? 'Ahora estamos fuera de horario (lun–vie, 9 AM–6 PM ET). Pide una llamada y un consultor te contactará la próxima mañana hábil.' : 'We’re after hours right now (Mon–Fri, 9 AM–6 PM ET). Request a callback and a consultant will reach out the next business morning.'), null, false);
    addConsultantOffer('ask');
  }

  function phoneIcon() {
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="16" height="16"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>';
  }

  function addConsultantOffer(reason) {
    var es = lang === 'es';
    var live = isBusinessHoursET();
    var row = el('div', 'rc-row rc-bot rc-offer-row');
    var box = el('div', 'rc-offer');
    box.setAttribute('data-reason', reason || '');
    var call = el('a', 'rc-offer-call', phoneIcon() + '<span>' + (es ? 'Llamar a un consultor' : 'Call Consultant Now') + '</span>');
    call.href = PHONE_TEL;
    call.addEventListener('click', function () { gaOmni('omni_call_consultant', { where: 'offer', reason: reason || '' }); });
    var cb = el('button', 'rc-offer-cb', es ? 'Llamada en 10 min' : 'Request 10-Min Callback');
    cb.type = 'button';
    cb.addEventListener('click', function () { stopSpeaking(); startCallback('offer'); });
    if (live) { box.appendChild(call); box.appendChild(cb); }
    else { box.appendChild(cb); box.appendChild(call); }
    box.appendChild(el('span', 'rc-offer-note', live
      ? (es ? 'Consultores disponibles ahora · lun–vie, 9 AM–6 PM ET' : 'Consultants available now · Mon–Fri, 9 AM–6 PM ET')
      : (es ? 'Fuera de horario · respuesta la próxima mañana hábil' : 'After hours · reply next business morning')));
    row.appendChild(box);
    msgs.appendChild(row);
    scrollDown();
    gaOmni('omni_consultant_offer', { reason: reason || '' });
  }

  /* Quick callback: phone + unchecked consent only (no multi-step gate) */
  function startCallback(where) {
    flow = 'callback';
    leadKind = 'callback';
    gaOmni('omni_callback_start', { where: where || '' });
    var es = lang === 'es';
    if (data.phone) { flowData = { step: 'consent' }; renderLeadConsent('callback'); return; }
    flowData = { step: 'phone' };
    addBotMessage(es ? '¿A qué número te llama el consultor? Solo tu teléfono y listo.' : 'What number should the consultant call? Just your phone and you’re done.', null, false);
    renderChips(null);
    if (input) { try { input.focus({ preventScroll: true }); } catch (e) {} }
  }
  function handleCallback(text) {
    var es = lang === 'es';
    if (flowData.step === 'phone') {
      var digits = text.replace(/\D/g, '');
      if (digits.length < 7) {
        var nm = cleanFirstName(text);
        if (nm && !/\d/.test(text)) { data.name = text; addBotMessage((es ? 'Mucho gusto, ' : 'Nice to meet you, ') + nm + '. ' + (es ? '¿Cuál es tu número?' : 'What’s your number?'), null, false); return; }
        addBotMessage(t('badPhone'), null, false); return;
      }
      data.phone = text;
      flowData.step = 'consent';
      renderLeadConsent('callback');
      return;
    }
    if (/^(yes|s[ií]|yeah|ok|okay|claro)\b/i.test(text)) { if (consentCheckbox) consentCheckbox.checked = true; submitLeadForm('callback'); }
  }

  function refreshConsultBar() {
    if (!consultBar) return;
    var es = lang === 'es';
    var live = isBusinessHoursET();
    consultBar.classList.toggle('rc-after', !live);
    consultCall.querySelector('span').textContent = es ? 'Llamar a un consultor' : 'Call Consultant Now';
    consultCall.setAttribute('aria-label', (es ? 'Llamar a un consultor al ' : 'Call a consultant at ') + PHONE_DISPLAY);
    consultCb.textContent = es ? 'Llamada en 10 min' : 'Request 10-Min Callback';
    consultStatus.textContent = live ? (es ? 'Disponibles ahora' : 'Available now') : (es ? 'Fuera de horario' : 'After hours');
  }

  function buildConsultBar() {
    consultBar = el('div', 'rc-consult');
    consultBar.setAttribute('role', 'group');
    consultBar.setAttribute('aria-label', 'Talk to a consultant');
    consultCall = el('a', 'rc-consult-call', phoneIcon() + '<span>Call Consultant Now</span>');
    consultCall.href = PHONE_TEL;
    consultCall.addEventListener('click', function () { gaOmni('omni_call_consultant', { where: 'bar', ref: getRefCode() }); showRefHandoffNotice('call'); });
    consultCb = el('button', 'rc-consult-cb', 'Request 10-Min Callback');
    consultCb.type = 'button';
    consultCb.addEventListener('click', function () {
      stopSpeaking();
      if (!started) { started = true; }
      startCallback('bar');
    });
    consultStatus = el('span', 'rc-consult-status', '');
    consultBar.appendChild(consultCall);
    consultBar.appendChild(consultCb);
    consultBar.appendChild(consultStatus);
    var refStrip = el('div', 'rc-ref-strip');
    refStrip.innerHTML = '<span class="rc-ref-label">Zero-repeat handoff</span><strong class="rc-ref-pill" id="rc-ref-code">' + esc(getRefCode()) + '</strong>';
    var wrap = el('div', 'rc-consult-wrap');
    wrap.appendChild(consultBar);
    wrap.appendChild(refStrip);
    refreshConsultBar();
    return wrap;
  }
  function build() {
    /* Shared zero-GPU Voice Wave stage (moves seamlessly between greeting card and panel) */
    waveStage = el('div', 'rc-wave-stage');
    waveCanvas = document.createElement('canvas');
    waveCanvas.className = 'rc-wave-canvas';
    waveCanvas.setAttribute('aria-hidden', 'true');
    waveCtx = waveCanvas.getContext('2d');
    waveStage.appendChild(waveCanvas);

    var topBar = el('div', 'rc-wave-bar');
    var statusPill = el('div', 'rc-wave-status');
    statusPill.appendChild(el('span', 'rc-wave-dot'));
    stageStatusText = el('span', '', 'Ready');
    statusPill.appendChild(stageStatusText);
    topBar.appendChild(statusPill);
    waveStage.appendChild(topBar);

    var bottomBar = el('div', 'rc-wave-bar rc-wave-bar-bottom');
    bottomBar.appendChild(el('span', 'rc-wave-ai-label', PERSONA_NAME + " · AI assistant"));
    waveStage.appendChild(bottomBar);

    /* Small launcher button */
    launcher = el('button', 'rc-launcher');
    launcher.type = 'button';
    launcher.setAttribute('aria-label', "Talk to Live Assistant — Raven Advance");
    launcher.classList.add('rc-pulse');
    launcher.innerHTML =
      '<span class="rc-launcher-icon">' + BIRD_SVG + '</span>' +
      '<span class="rc-launcher-label">Talk to Live Assistant</span>' +
      '<span class="rc-launcher-dot" aria-hidden="true"></span>';
    launcher.addEventListener('click', function () { openPanel('talk'); });
    document.body.appendChild(launcher);

    /* Slide-up greeting card */
    greetCard = el('aside', 'rc-greet');
    greetCard.setAttribute('role', 'dialog');
    greetCard.setAttribute('aria-label', "Omni, Raven Advance assistant greeting");

    var gHead = el('div', 'rc-greet-head');
    gHead.appendChild(el('div', 'rc-avatar', BIRD_SVG));
    gHead.appendChild(el('div', 'rc-greet-title',
      '<div class="rc-greet-name">Live Assistant</div>' +
      '<div class="rc-greet-sub">Raven Advance &middot; Voice Concierge</div>'));
    var gClose = el('button', 'rc-head-btn', '&times;');
    gClose.type = 'button';
    gClose.setAttribute('aria-label', 'Dismiss greeting');
    gClose.addEventListener('click', function () { hideGreeting(true); });
    gHead.appendChild(gClose);
    greetCard.appendChild(gHead);

    greetStageSlot = el('div', 'rc-stage-slot');
    greetCard.appendChild(greetStageSlot);

    var gBody = el('div', 'rc-greet-body');
    gBody.appendChild(el('p', 'rc-greet-msg', esc(GREETING.text)));
    var gActs = el('div', 'rc-greet-actions');

    var talkBtn = el('button', 'rc-greet-btn rc-greet-talk', MIC_SVG + '<span>Talk to Live Assistant</span>');
    talkBtn.type = 'button';
    talkBtn.addEventListener('click', function () { openPanel('talk'); });

    var typeBtn = el('button', 'rc-greet-btn rc-greet-type', '<span>Type instead</span>');
    typeBtn.type = 'button';
    typeBtn.addEventListener('click', function () { openPanel('type'); });

    gActs.appendChild(talkBtn);
    gActs.appendChild(typeBtn);
    gBody.appendChild(gActs);
    var gCall = el('a', 'rc-greet-call', phoneIcon() + '<span>Call Consultant Now · (202) 517-8731</span>');
    gCall.href = PHONE_TEL;
    gCall.addEventListener('click', function () { gaOmni('omni_call_consultant', { where: 'greeting' }); });
    gBody.appendChild(gCall);
    greetCard.appendChild(gBody);
    document.body.appendChild(greetCard);
    ['pointerenter', 'focus', 'touchstart'].forEach(function (ev) {
      launcher.addEventListener(ev, preloadGreeting, { passive: true });
      greetCard.addEventListener(ev, preloadGreeting, { passive: true });
    });

    /* Main dialog panel */
    panel = el('section', 'rc-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', "Omni, Raven Advance assistant");

    panel.appendChild(el('div', 'rc-sheet-handle'));
    splitBarEl = el('div', 'rc-split-bar');
    splitBarEl.hidden = true;
    panel.appendChild(splitBarEl);
    var head = el('div', 'rc-head');
    head.appendChild(el('div', 'rc-avatar', BIRD_SVG));
    head.appendChild(el('div', 'rc-head-text',
      '<div class="rc-head-name">' + PERSONA_NAME + '</div>' +
      '<div class="rc-head-sub">AI assistant &middot; Raven Advance</div>'));

    speakerBtn = el('button', 'rc-head-btn');
    speakerBtn.type = 'button';
    speakerBtn.setAttribute('aria-label', 'Mute or unmute voice');
    speakerBtn.setAttribute('aria-pressed', 'false');    speakerBtn.title = 'Unmute voice';
    speakerBtn.innerHTML = SPEAKER_OFF_SVG;
    speakerBtn.addEventListener('click', function () {
      setSpeaker(!speakOn);
      try { localStorage.setItem(LS_MUTE, speakOn ? '0' : '1'); } catch (e) {}
      gaOmni('omni_mute_toggle', { muted: !speakOn });
    });

    var langWrap = el('div', 'rc-lang');
    langWrap.setAttribute('role', 'group');
    langWrap.setAttribute('aria-label', 'Language / Idioma');
    ['en', 'es'].forEach(function (k) {
      var b = el('button', 'rc-lang-btn', k.toUpperCase());
      b.type = 'button';
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', k === 'en' ? 'English' : 'Español');
      b.addEventListener('click', function () { stopSpeaking(); setLang(k, 'toggle'); });
      langBtns[k] = b;
      langWrap.appendChild(b);
    });

    speedBtn = el('button', 'rc-head-btn rc-speed', '1x');
    speedBtn.type = 'button';
    speedBtn.title = 'Playback speed';
    speedBtn.addEventListener('click', function () {
      var i = SPEEDS.indexOf(speed);
      speed = SPEEDS[(i + 1) % SPEEDS.length];
      speedBtn.textContent = speed + 'x';
      if (playbackEl) { try { playbackEl.playbackRate = speed; } catch (e) {} }
      try { localStorage.setItem(LS_SPEED, String(speed)); } catch (e) {}
      gaOmni('omni_speed_change', { speed: speed });
    });

    var restartBtn = el('button', 'rc-head-btn', '&#8635;');
    restartBtn.type = 'button';
    restartBtn.title = 'Start fresh';
    restartBtn.setAttribute('aria-label', 'Start fresh');
    restartBtn.addEventListener('click', restart);

    var closeBtn = el('button', 'rc-head-btn', '&times;');
    closeBtn.type = 'button';
    closeBtn.title = 'Close assistant';
    closeBtn.setAttribute('aria-label', 'Close assistant');
    closeBtn.addEventListener('click', closePanel);

    head.appendChild(langWrap);
    head.appendChild(speedBtn);
    head.appendChild(speakerBtn);
    head.appendChild(restartBtn);
    head.appendChild(closeBtn);
    panel.appendChild(head);
    panel.appendChild(buildConsultBar());

    panelStageSlot = el('div', 'rc-stage-slot');
    panel.appendChild(panelStageSlot);

    captionEl = el('div', 'rc-caption');
    captionEl.setAttribute('aria-hidden', 'true');
    panel.appendChild(captionEl);

    pageChipEl = el('div', 'rc-pagechip');
    panel.appendChild(pageChipEl);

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

    toolbar = el('div', 'rc-toolbar');
    toolbar.setAttribute('role', 'toolbar');
    toolbar.setAttribute('aria-label', 'Omni tools');
    [['score', startReadinessScore], ['rescue_bank', startRescueBank], ['rescue_mca', startRescueMca], ['cobrowse', startCobrowseTour], ['brief', openFundingBrief], ['calc', startCalc], ['book', startBook]].forEach(function (pair) {
      var b = el('button', 'rc-tool', esc(t(pair[0])));
      b.type = 'button';
      b.setAttribute('data-k', pair[0]);
      b.addEventListener('click', function () {
        stopSpeaking();
        if (!started) { started = true; }
        leadKind = pair[0] === 'book' ? 'book' : pair[0] === 'checklist' ? 'checklist' : leadKind;
        pair[1]();
      });
      toolbar.appendChild(b);
    });
    var toolsMenu = el('details', 'rc-tools-menu');
    toolsMenu.style.cssText = 'padding:6px 14px;font-size:14px;cursor:pointer';
    toolsMenu.appendChild(el('summary', '', lang === 'es' ? 'Herramientas' : 'Tools'));
    toolsMenu.appendChild(toolbar);
    panel.appendChild(toolsMenu);

    var inputRow = el('form', 'rc-inputrow');
    inputRow.addEventListener('submit', function (e) {
      e.preventDefault();
      stopSpeaking();
      handleUserInput(input.value);
    });

    micBtn = el('button', 'rc-iconbtn rc-mic');
    micBtn.type = 'button';
    micBtn.setAttribute('aria-label', 'Toggle microphone');
    micBtn.setAttribute('aria-pressed', 'false');
    micBtn.title = 'Turn microphone on';
    micBtn.innerHTML = MIC_SVG;
    micBtn.addEventListener('click', function () {
      if (isLiveMode()) { if (handsFreeActive) goQuietMode(); else { stopSpeaking(); startHandsFreeMode(); } return; }
      stopSpeaking(); /* barge-in */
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
    input.setAttribute('aria-label', 'Message Omni');
    input.addEventListener('keydown', function () { if (isSpeakingNow) stopSpeaking(); });
    input.addEventListener('input', function () { if (isSpeakingNow) stopSpeaking(); });

    var sendBtn = el('button', 'rc-iconbtn rc-send');
    sendBtn.type = 'submit';
    sendBtn.setAttribute('aria-label', 'Send message');
    sendBtn.innerHTML = SEND_SVG;

    inputRow.appendChild(micBtn);
    inputRow.appendChild(input);
    inputRow.appendChild(sendBtn);

    /* v6 Flagship Live Voice Capsule + Expandable Drawer */
    panel.classList.add('rc-capsule-mode');
    drawerEl = el('div', 'rc-drawer');
    drawerEl.appendChild(msgs);
    drawerEl.appendChild(chips);
    drawerEl.appendChild(inputRow);

    var drawerFoot = el('div', 'rc-drawer-foot');
    var footCall = el('a', 'rc-foot-link', 'Call ' + PHONE_DISPLAY);
    footCall.href = PHONE_TEL;
    footCall.addEventListener('click', function () { gaOmni('omni_call_consultant', { where: 'capsule_drawer' }); });
    var footCb = el('button', 'rc-foot-btn', 'Request 10-Min Callback');
    footCb.type = 'button';
    footCb.addEventListener('click', function () { stopSpeaking(); startCallback('capsule_drawer'); });
    var footRef = el('span', 'rc-foot-ref', getRefCode());
    var footReset = el('button', 'rc-foot-btn', 'Reset');
    footReset.type = 'button';
    footReset.addEventListener('click', restart);
    drawerFoot.appendChild(footCall);
    drawerFoot.appendChild(footCb);
    drawerFoot.appendChild(footRef);
    drawerFoot.appendChild(footReset);
    drawerEl.appendChild(drawerFoot);
    panel.appendChild(drawerEl);

    var capsule = el('div', 'rc-capsule');
    capOrb = el('div', 'rc-orb');
    capOrb.setAttribute('aria-hidden', 'true');
    capOrb.innerHTML = '<span class="rc-orb-ring"></span><span class="rc-orb-bars"><i></i><i></i><i></i><i></i></span>';

    var capCopy = el('div', 'rc-cap-copy');
    capEyebrow = el('div', 'rc-cap-eyebrow', 'Live Assistant · Ready');
    capText = el('div', 'rc-cap-text', esc(GREETING.text));
    capSub = el('div', 'rc-cap-sub', '');
    capSub.hidden = true;
    capCopy.appendChild(capEyebrow);
    capCopy.appendChild(capText);
    capCopy.appendChild(capSub);

    var capCtrls = el('div', 'rc-cap-controls');

    capMicBtn = el('button', 'rc-cap-btn rc-cap-mic');
    capMicBtn.type = 'button';
    capMicBtn.setAttribute('aria-label', 'Toggle microphone');
    capMicBtn.setAttribute('aria-pressed', 'false');
    capMicBtn.title = 'Mic / Mute';
    capMicBtn.innerHTML = MIC_SVG;
    capMicBtn.addEventListener('click', function () {
      stopSpeaking();
      if (handsFreeActive || listening) {
        goQuietMode();
        stopListening();
        setStageStatus('idle');
      } else {
        voiceMode = true;
        if (!speakOn) setSpeaker(true);
        if (isLiveMode()) startHandsFreeMode();
        else startListening();
      }
    });

    capTypeBtn = el('button', 'rc-cap-btn rc-cap-type', 'Type');
    capTypeBtn.type = 'button';
    capTypeBtn.setAttribute('aria-expanded', 'false');
    capTypeBtn.title = 'Type or view transcript';
    capTypeBtn.addEventListener('click', function () {
      var open = panel.classList.toggle('rc-drawer-open');
      capTypeBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open && input) {
        setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }, 60);
      }
    });

    capLangBtn = el('button', 'rc-cap-btn rc-cap-lang', lang === 'es' ? 'ES' : 'EN');
    capLangBtn.type = 'button';
    capLangBtn.title = 'Switch English / Español';
    capLangBtn.addEventListener('click', function () {
      lang = lang === 'es' ? 'en' : 'es';
      capLangBtn.textContent = lang === 'es' ? 'ES' : 'EN';
      try { localStorage.setItem(LS_LANG, lang); } catch (e) {}
      refreshLangUi();
    });

    var capCloseBtn = el('button', 'rc-cap-btn rc-cap-close', '&times;');
    capCloseBtn.type = 'button';
    capCloseBtn.setAttribute('aria-label', 'End Live Assistant');
    capCloseBtn.title = 'End';
    capCloseBtn.addEventListener('click', closePanel);

    capCtrls.appendChild(capMicBtn);
    capCtrls.appendChild(capTypeBtn);
    capCtrls.appendChild(capLangBtn);
    capCtrls.appendChild(capCloseBtn);

    capsule.appendChild(capOrb);
    capsule.appendChild(capCopy);
    capsule.appendChild(capCtrls);
    panel.appendChild(capsule);

    document.body.appendChild(panel);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (panel.classList.contains('rc-open')) closePanel();
        else if (greetCard.classList.contains('rc-open')) hideGreeting(true);
      }
    });

    window.addEventListener('resize', resizeWaveCanvas);

    /* Read-only diagnostic helper for automated testing */
    window.__ravenWaveDebug = function () {
      return {
        firstName: profile.firstName,
        lang: lang,
        speed: speed,
        flow: flow,
        stepIndex: stepIndex,
        kbLoaded: !!kbRetriever,
        kbEntries: kbRetriever ? kbRetriever.total : 0,
        resumed: resumed,
        businessHours: isBusinessHoursET(),
        transcriptLen: transcript.length,
        greetStartedMs: window.__omniGreetStartedMs == null ? null : window.__omniGreetStartedMs,
        playbackRate: playbackEl ? playbackEl.playbackRate : null,
        audioPaused: playbackEl ? playbackEl.paused : null,
        mode: isLiveMode() ? 'live' : 'guided',
        state: stageMode,
        speaking: isSpeakingNow,
        listening: listening,
        speakOn: speakOn,
        lastClip: lastClipId,
        audioState: audioCtx ? audioCtx.state : null,
        waveEnergy: Number(waveEnergy.toFixed(4)),
        peakWaveEnergy: Number(peakWaveEnergy.toFixed(4)),
        framesRendered: framesRendered,
        reducedMotion: reducedMotion,
        avatarLoaded: false
      };
    };

    /* ---------- v3 final (20261226f): Talk to Me launcher + guided offer cue ----------
     Before the first tap: after 2s a quiet visual cue points to the bottom-right
     "Talk to Me" button. 1s after the visitor's first tap/click anywhere (audio is
     then unlocked), the offer cue appears and Max's cloned greeting.mp3 plays.
     Never on /contact, legal pages, after Omni was opened, or after a dismissal. */
  offerCue = null; offerCueTimer = null; offerVisualTimer = null; offerTapSeen = false;
  var SS_OFFER_DONE = 'rcOmniOfferDone_v3f';

  function isContactPath() { return /^\/contact(\.html|\/|$)/.test((location.pathname || '').toLowerCase()); }

  function offerSuppressedPage() { return isExcludedPath() || isContactPath() || isApplyPath(); }
  function offerDone() {
    if (omniWasOpened) return true;
    if (panel && panel.classList.contains('rc-open')) return true;
    try {
      if (sessionStorage.getItem(SS_OFFER_DONE) === '1') return true;
      if (sessionStorage.getItem(SESSION_DISMISSED_KEY) === '1') return true;
    } catch (e) {}
    return false;
  }
  offerGreetingActive = function () {
    if (!offerGreetPlayedAt) return false;
    if (offerGreetPlaying && playbackEl && !playbackEl.paused) return true;
    return (performance.now() - offerGreetPlayedAt) < 1500;
  }
  hideOfferCue = function () {
    if (offerCueTimer) { clearTimeout(offerCueTimer); offerCueTimer = null; }
    if (offerVisualTimer) { clearTimeout(offerVisualTimer); offerVisualTimer = null; }
    if (offerCue) { offerCue.classList.remove('rc-open'); offerCue.inert = true; }
  }
  function buildOfferCue() {
    if (offerCue) return offerCue;
    offerCue = el('div', 'rc-offer-cue');
    offerCue.setAttribute('role', 'status');
    offerCue.setAttribute('aria-live', 'polite');
    offerCue.appendChild(el('p', 'rc-offer-cue-text'));
    var go = el('button', 'rc-offer-cue-btn', 'Talk to Live Assistant');
    go.type = 'button';
    go.addEventListener('click', function () { openPanel('talk'); });
    var reply = el('form', 'rc-quick-reply');
    reply.style.cssText = 'display:flex;width:100%;gap:6px';
    var field = el('input');
    field.placeholder = 'Type your answer…';
    field.setAttribute('aria-label', 'Reply to ' + PERSONA_NAME);
    field.style.cssText = 'min-width:0;flex:1;font-size:16px;padding:8px';
    var send = el('button', 'rc-chip', 'Send');
    send.type = 'submit';
    reply.appendChild(field);
    reply.appendChild(send);
    reply.addEventListener('submit', function (e) {
      e.preventDefault();
      var answer = field.value.trim();
      if (!answer) return;
      field.value = '';
      openPanel('type');
      handleUserInput(answer);
    });
    if (lang === 'en') offerCue.appendChild(reply);
    offerCue.appendChild(go);
    if (lang === 'en') {
      var listen = el('button', 'rc-chip', 'Hear ' + PERSONA_NAME);
      listen.type = 'button';
      listen.addEventListener('click', function () {
        if (offerGreetPlaying) { offerTapSeen = true; stopSpeaking(); listen.textContent = 'Hear ' + PERSONA_NAME; return; }
        ensureAudioContext();
        playOfferGreeting(listen);
      });
      offerCue.appendChild(listen);
    }
    var x = el('button', 'rc-offer-cue-x', '&times;');
    x.type = 'button';
    x.setAttribute('aria-label', 'Dismiss');
    x.addEventListener('click', function () {
      stopSpeaking();
      hideOfferCue();
      try { sessionStorage.setItem(SS_OFFER_DONE, '1'); } catch (e) {}
    });
    offerCue.appendChild(x);
    document.body.appendChild(offerCue);
    return offerCue;
  }
  function showOfferCue(kind) {
    if (offerSuppressedPage() || offerDone() || !launcher) return;
    var c = buildOfferCue();
    c.inert = false;
    var es = lang === 'es';
    var txt = c.querySelector('.rc-offer-cue-text');
    var go = c.querySelector('.rc-offer-cue-btn');
    if (kind === 'offer') {
      txt.textContent = es
        ? 'Hola, puedo ayudarte a encontrar lo que buscas. \u00bfCu\u00e1nto capital de trabajo necesitas? Toca H\u00e1blame y conversemos.'
        : 'Hey, I can help you find what you\u2019re looking for. How much working capital are you looking for? Tap Talk to Live Assistant and let\u2019s talk.';
      go.hidden = false;
      c.classList.add('rc-offer-cue-spoken');
    } else {
      txt.textContent = es
        ? 'Bienvenido a Raven Advance. \u00bfNecesitas ayuda? Toca H\u00e1blame abajo a la derecha.'
        : 'Welcome to Raven Advance. Need help? Tap Talk to Live Assistant at the bottom right.';
      go.hidden = true;
      c.classList.remove('rc-offer-cue-spoken');
    }
    if (!es) {
      txt.textContent = GREETING.text;
      go.hidden = false;
    }
    go.textContent = es ? 'Hablar con Asistente' : 'Talk to Live Assistant';
    c.classList.add('rc-open');
  }
  function playOfferGreeting(control) {
    if (!control && !preferredSpeak()) return;
    ensureAudioContext();
    var label = control || (offerCue && offerCue.querySelector('button.rc-chip[type="button"]'));
    function resetLabel() { if (label) label.textContent = 'Hear ' + PERSONA_NAME; }
    try {
      var a = ensurePlaybackElement();
      stopSpeaking();
      a.onended = function () { offerGreetPlaying = false; resetLabel(); };
      a.onerror = function () { offerGreetPlaying = false; resetLabel(); };
      a.src = VOICE_BASE + (lang === 'en' ? 'greeting.mp3' : 'offer.mp3') + ASSET_V;
      try { a.playbackRate = speed; } catch (e) {}
      lastClipId = 'greeting';
      offerGreetPlayedAt = 0;
      offerGreetPlaying = true;
      var p = a.play();
      if (p && typeof p.then === 'function') {
        p.then(function () {
          if (!offerGreetPlaying || a.paused || (playbackSource && audioCtx && audioCtx.state !== 'running')) {
            offerGreetPlaying = false;
            return;
          }
          offerGreetPlayedAt = performance.now();
          if (label) label.textContent = "Pause " + PERSONA_NAME;
          offerTapSeen = true; try { sessionStorage.setItem(SS_OFFER_DONE, '1'); window.__omniOfferGreetStarted = true; } catch (e) {} })
         .catch(function () { offerGreetPlaying = false; });
      }
    } catch (e) { offerGreetPlaying = false; }
  }
  function isExcludedTapTarget(t) {
    if (!t || !t.closest) return false;
    if (t.closest('.rc-launcher, .rc-offer-cue, .rc-greet, .rc-panel, .rc-exit, [data-omni-open]')) return true;
    if (t.closest('a[href^="tel:"], a[href^="mailto:"], a[href^="sms:"]')) return true;
    if (t.closest('input, textarea, select, label, form, [contenteditable="true"]')) return true;
    return false;
  }
  function onFirstTap(e) {
    if (offerTapSeen || offerGreetPlaying) return;
    if (offerSuppressedPage() || offerDone()) { offerTapSeen = true; return; }
    if (isExcludedTapTarget(e.target)) return;
    offerTapSeen = true;
    if (offerVisualTimer) { clearTimeout(offerVisualTimer); offerVisualTimer = null; }
    offerCueTimer = setTimeout(function () {
      offerCueTimer = null;
      if (offerDone()) return;
      if (document.hidden || offerGreetPlaying || document.activeElement.matches('input,textarea,select,[contenteditable]')) return;
      showOfferCue('offer');
      playOfferGreeting();
      try { sessionStorage.setItem(SS_OFFER_DONE, '1'); } catch (x) {}
      gaOmni('omni_offer_cue', {});
    }, 1000);
  }
  function setupOfferCue() {
    if (!launcher) return;
    var es0 = false;
    try { es0 = localStorage.getItem(LS_LANG) === 'es'; } catch (e) {}
    if (es0 || /^\/es(\/|$)/.test((location.pathname || '').toLowerCase())) {
      var lab = launcher.querySelector('.rc-launcher-label');
      if (lab) lab.textContent = 'H\u00e1blame';
    }
    document.querySelectorAll('[data-omni-open]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        openPanel('talk');
      });
    });
    if (offerSuppressedPage() || loadState()) return;
    document.addEventListener('pointerdown', onFirstTap, { capture: true, passive: true });
    document.addEventListener('click', onFirstTap, { capture: true, passive: true });
    if (!offerDone()) {
      offerVisualTimer = setTimeout(function () {
        offerVisualTimer = null;
        if (offerTapSeen || offerDone()) return;
        if (document.hidden || document.activeElement.matches('input,textarea,select,[contenteditable]')) return;
        showOfferCue('visual');
        if (lang === 'en' && !loadState()) playOfferGreeting();
      }, 2000);
    }
  }

  /* Auto-popup greeting card replaced by the guided Talk to Me offer cue (v3 final) */
    var alreadyDismissed = false;
    var alreadyShown = false;
    try {
      alreadyDismissed = sessionStorage.getItem(SESSION_DISMISSED_KEY) === '1';
      alreadyShown = sessionStorage.getItem(SESSION_SHOWN_KEY) === '1';
    } catch (e) {}

    setupOfferCue();

    loadProfile();
    /* Restore preferences */
    try {
      var savedLang = localStorage.getItem(LS_LANG);
      var pc0 = pageContext();
      if (savedLang === 'es' || savedLang === 'en') lang = savedLang;
      else if (pc0.esPage) lang = 'es';
      var sp = parseFloat(localStorage.getItem(LS_SPEED) || '1');
      if (SPEEDS.indexOf(sp) >= 0) speed = sp;
    } catch (e) {}
    speedBtn.textContent = speed + 'x';
    refreshLangUi();

    /* Greeting card page-aware subtitle */
    var gmsg = greetCard.querySelector('.rc-greet-msg');
    if (gmsg && lang === 'es') gmsg.textContent = ES_GREETING;
    var pcg = pageContext();
    if (gmsg && pcg.sub && !pcg.home) {
      var gsub = el('p', 'rc-greet-pagesub', esc(pcg.sub));
      gmsg.parentNode.insertBefore(gsub, gmsg.nextSibling);
    }

    /* Preload greeting audio when the browser is idle */
    if (!isExcludedPath()) {
      if (window.requestIdleCallback) window.requestIdleCallback(preloadGreeting, { timeout: 1200 });
      else setTimeout(preloadGreeting, 800);
      setTimeout(preloadGreeting, 1500);
    }
    setupExitIntent();

    /* Keyboard: Escape closes, basic focus containment */
    panel.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = panel.querySelectorAll('button, a[href], input, [tabindex]:not([tabindex="-1"])');
      f = Array.prototype.filter.call(f, function (n) { return n.offsetParent !== null && !n.disabled; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    panel.setAttribute('aria-modal', 'false');
    msgs.setAttribute('role', 'log');
    msgs.setAttribute('aria-label', 'Conversation');
  }


  /* ========================================================================
     OMNI v4 (20261226g):
     - 4-Digit Zero-Repeat Reference Code (RVN-XXXX)
     - Live Personalized Funding Path (in-panel + homepage #omni-live-path-mount)
     - 30-Second Funding Readiness Score (animated SVG File Readiness gauge)
     - Urgency Rescue Lanes ("Bank Said No" & "MCA Relief")
     - Instant Personalized 1-Page Funding Brief (Blob download + Print + Email opt-in)
     - 30x Live Co-Browsing bridge (spotlight, cross-page handoff, live co-fill, mobile split-dock)
     ======================================================================== */
  var REF_STORAGE_KEY = 'rcOmniRefCode_v4';
  var splitBarEl = null;
  var pathCardEl = null;
  var scoreState = { step: 0, tib: '', rev: '', stmts: '', pos: '', pts: 0 };

  function getRefCode() {
    if (data && data.refCode) return data.refCode;
    var code = '';
    try { code = sessionStorage.getItem(REF_STORAGE_KEY) || ''; } catch (e) {}
    if (!/^RVN-\d{4}$/.test(code)) {
      var n = Math.floor(1000 + Math.random() * 9000);
      code = 'RVN-' + String(n);
      try { sessionStorage.setItem(REF_STORAGE_KEY, code); } catch (e) {}
    }
    if (data) data.refCode = code;
    if (profile) profile.refCode = code;
    return code;
  }

  function showRefHandoffNotice(kind) {
    var code = getRefCode();
    var es = lang === 'es';
    var msg = es
      ? 'Menciona tu código ' + code + ' al llamar al ' + PHONE_DISPLAY + ' — el especialista ya tendrá tu resumen.'
      : 'Mention ref ' + code + ' when calling ' + PHONE_DISPLAY + ' — your specialist will already have your brief.';
    addNotice(msg);
  }

  function triggerLiveCofill() {
    if (window.RavenCobrowse && typeof window.RavenCobrowse.applyCofill === 'function') {
      try { window.RavenCobrowse.applyCofill(data, profile); } catch (e) {}
    }
  }

  /* ---------- 2. Live Personalized Funding Path ---------- */
  function computeFundingPath() {
    var amt = isValidFundingAmount(data.amount) ? data.amount : (isValidFundingAmount(profile.amount) ? profile.amount : '');
    var biz = isValidBusinessType(data.biz) ? data.biz : (isValidBusinessType(profile.businessType) ? profile.businessType : '');
    var urg = data.urgency || profile.urgency || '';
    var sit = data.rescueLane || data.situation || profile.situation || '';
    var score = data.readinessScore != null ? data.readinessScore : null;
    if (!amt || !biz) return null;

    var structures = [];
    var bizLow = String(biz).toLowerCase();
    if (sit === 'mca' || sit === 'rescue_mca') {
      structures.push('MCA Consolidation / Refinance Review (third-party options)');
      structures.push('Term-Stretch Working Capital Review');
    } else if (sit === 'decline' || sit === 'rescue_bank') {
      structures.push('Revenue-Based Working Capital (cash-flow focused)');
      structures.push('Non-Bank Business Line of Credit');
    } else {
      structures.push('Working Capital / Operating Cash Flow');
      structures.push('Business Line of Credit');
    }
    if (/truck|fleet|construct|equip|medical|auto|manufactur/i.test(bizLow) || /equip/i.test(String(data.use || ''))) {
      structures.push('Equipment Financing');
    }

    var docs = [
      '3 most recent full months of PDF business bank statements (all pages)',
      'Government-issued photo ID',
      'Voided business check'
    ];
    if (isHighAmount(amt)) docs.push('6 months business bank statements + YTD P&L (for larger requests)');
    if (/truck|fleet|construct|equip|medical/i.test(bizLow) || /equip/i.test(String(data.use || ''))) {
      docs.push('Equipment invoice or dealer quote');
    }
    if (sit === 'mca' || sit === 'rescue_mca') {
      docs.push('Summary of current financing positions & payoff letters');
    }

    return {
      refCode: getRefCode(),
      amount: amt || 'To be confirmed',
      business: biz || 'Your business',
      urgency: urgencyLabel(urg) || 'Flexible timeline',
      lane: sit === 'rescue_bank' || sit === 'decline' ? 'Bank Said No Rescue' : (sit === 'rescue_mca' || sit === 'mca' ? 'MCA Relief Review' : 'Standard Funding Match'),
      score: score,
      structures: structures.slice(0, 3),
      docs: docs
    };
  }

  function buildFundingPathHtml(fp, compact) {
    return (
      '<div class="rc-path-head">' +
        '<span class="rc-path-eyebrow">Your Live Funding Path</span>' +
        '<span class="rc-ref-pill">' + esc(fp.refCode) + '</span>' +
      '</div>' +
      '<div class="rc-path-meta">' +
        '<span><b>Goal:</b> ' + esc(fp.amount) + '</span>' +
        '<span><b>Business:</b> ' + esc(fp.business) + '</span>' +
        (fp.score !== null ? '<span><b>File Readiness:</b> ' + fp.score + '/100</span>' : '') +
      '</div>' +
      '<div class="rc-path-sub"><b>Funding structures to compare:</b> ' + esc(fp.structures.join(' · ')) + '</div>' +
      '<ul class="rc-path-docs">' + fp.docs.slice(0, compact ? 3 : 5).map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' +
      '<div class="rc-path-actions">' +
        '<a class="rc-cta rc-cta-primary" href="' + PHONE_TEL + '">Call Consultant (' + esc(fp.refCode) + ')</a>' +
        '<button type="button" class="rc-cta rc-cta-secondary" data-rc-open-brief>Download 1-Page Brief</button>' +
        '<button type="button" class="rc-cta rc-cta-outline" data-omni-cobrowse="start">Guide Me</button>' +
      '</div>' +
      '<p class="rc-path-disc">Raven Advance is a business funding advisor, not a direct lender. We connect businesses with third-party funding partners. Third-party providers set all terms and underwriting decisions.</p>'
    );
  }

  function updateFundingPath() {
    var fp = computeFundingPath();
    if (!fp) {
      var emptyMount = document.getElementById('omni-live-path-mount');
      if (emptyMount) { emptyMount.hidden = true; emptyMount.innerHTML = ''; }
      if (pathCardEl && pathCardEl.parentNode) { pathCardEl.parentNode.remove(); pathCardEl = null; }
      return;
    }

    var mount = document.getElementById('omni-live-path-mount');
    if (mount) {
      mount.hidden = false;
      mount.innerHTML = '<div class="rc-path-card rc-path-home">' + buildFundingPathHtml(fp, false) + '</div>';
      var hb = mount.querySelector('[data-rc-open-brief]');
      if (hb) hb.addEventListener('click', function () { openPanel('brief'); openFundingBrief(); });
    }

    if (!msgs) return;
    if (!pathCardEl || !pathCardEl.parentNode) {
      var row = el('div', 'rc-row rc-bot');
      pathCardEl = el('div', 'rc-path-card');
      row.appendChild(pathCardEl);
      msgs.appendChild(row);
    }
    pathCardEl.innerHTML = buildFundingPathHtml(fp, true);
    var pb = pathCardEl.querySelector('[data-rc-open-brief]');
    if (pb) pb.addEventListener('click', function () { openFundingBrief(); });
    scrollDown();
  }

  /* ---------- 3. 30-Second Funding Readiness Score ---------- */
  function startReadinessScore() {
    flow = 'score';
    scoreState = { step: 0, tib: '', rev: '', stmts: '', pos: '', pts: 0 };
    gaOmni('omni_readiness_start', {});
    var es = lang === 'es';
    addBotMessage(es
      ? 'Hagamos tu Puntaje de Preparación de Archivo en 30 segundos (4 toques). Esto mide qué tan listo está tu paquete de documentos — no es una promesa ni probabilidad de aprobación. Paso 1/4: ¿Cuánto tiempo lleva tu negocio operando?'
      : 'Let’s run your 30-second File Readiness Score (4 quick taps). This measures how ready your file is — never an approval probability or guarantee. Step 1/4: How long have you been in business?', null, false);
    renderChips(['Under 6 mo', '6–12 mo', '1–2 yrs', '2+ yrs']);
  }

  function handleReadinessScore(text) {
    var s = String(text || '').toLowerCase();
    if (scoreState.step === 0) {
      scoreState.tib = text;
      data.time = data.time || text;
      scoreState.pts += /2\+|5\+|3|4/.test(s) ? 30 : /1–2|1-2/.test(s) ? 24 : /6–12|6-12/.test(s) ? 18 : 10;
      scoreState.step = 1;
      addBotMessage('Step 2/4: Roughly what is your average monthly business revenue?', null, false);
      renderChips(['Under $10k', '$10k–$25k', '$25k–$75k', '$75k+']);
      return;
    }
    if (scoreState.step === 1) {
      scoreState.rev = text;
      data.rev = data.rev || text;
      scoreState.pts += /75k|100k/.test(s) ? 30 : /25k/.test(s) ? 25 : /10k/.test(s) ? 18 : 10;
      scoreState.step = 2;
      addBotMessage('Step 3/4: Do you have your last 3 months of full PDF business bank statements ready?', null, false);
      renderChips(['Yes, ready now', 'Can pull today', 'Need to gather']);
      return;
    }
    if (scoreState.step === 2) {
      scoreState.stmts = text;
      scoreState.pts += /yes|ready|sí|listo/.test(s) ? 25 : /today|hoy/.test(s) ? 18 : 8;
      scoreState.step = 3;
      addBotMessage('Step 4/4: How many active business financing positions do you currently have?', null, false);
      renderChips(['None (0)', '1 position', '2–3 positions', '4+ stacked']);
      return;
    }
    scoreState.pos = text;
    scoreState.pts += /none|0/.test(s) ? 15 : /^1\b|1 pos/.test(s) ? 12 : /2|3/.test(s) ? 7 : 4;
    var finalScore = Math.max(15, Math.min(100, scoreState.pts));
    data.readinessScore = finalScore;
    if (/2|3|4/.test(s)) { data.mcaPositions = text; }

    var tips = [];
    if (!/yes|ready|sí|listo/i.test(scoreState.stmts)) {
      tips.push('Download full-page PDF business bank statements for the last 3 months (all pages, no screenshots).');
    } else {
      tips.push('Keep your 3 months of PDF bank statements handy so a specialist can review your file right away.');
    }
    if (/2|3|4/.test(s)) {
      tips.push('List your current position balances and daily/weekly drafts so a specialist can evaluate refinance or relief options.');
    } else {
      tips.push('Keep your average daily balance steady and avoid NSFs or overdrafts before submitting.');
    }
    data.readinessTips = tips;
    flow = null;
    gaOmni('omni_readiness_complete', { score: finalScore });

    renderReadinessGaugeCard(finalScore, tips);
    updateFundingPath();
    triggerLiveCofill();
  }

  function renderReadinessGaugeCard(score, tips) {
    var radius = 52;
    var halfCirc = Math.PI * radius;
    var dashOffset = halfCirc * (1 - score / 100);
    var tier = score >= 80 ? 'Strong File Readiness' : score >= 55 ? 'Good Starting File' : 'Needs Quick Prep';
    var color = score >= 80 ? '#00a465' : score >= 55 ? '#c9a45c' : '#d97706';

    var row = el('div', 'rc-row rc-bot');
    var card = el('div', 'rc-score-card');
    card.innerHTML =
      '<div class="rc-score-head">' +
        '<span>File Readiness Indicator</span>' +
        '<span class="rc-ref-pill">' + esc(getRefCode()) + '</span>' +
      '</div>' +
      '<div class="rc-gauge-wrap">' +
        '<svg class="rc-gauge-svg" viewBox="0 0 140 82" role="img" aria-label="File Readiness score ' + score + ' out of 100">' +
          '<path class="rc-gauge-bg" d="M 18 70 A 52 52 0 0 1 122 70" fill="none" stroke="#e4e9e6" stroke-width="11" stroke-linecap="round"/>' +
          '<path class="rc-gauge-arc" d="M 18 70 A 52 52 0 0 1 122 70" fill="none" stroke="' + color + '" stroke-width="11" stroke-linecap="round" stroke-dasharray="' + halfCirc.toFixed(1) + '" stroke-dashoffset="' + dashOffset.toFixed(1) + '"/>' +
          '<text x="70" y="56" text-anchor="middle" class="rc-gauge-num">' + score + '</text>' +
          '<text x="70" y="72" text-anchor="middle" class="rc-gauge-sub">/ 100 FILE READINESS</text>' +
        '</svg>' +
        '<div class="rc-score-tier">' + esc(tier) + '</div>' +
      '</div>' +
      '<div class="rc-score-tips"><b>Strengthen your package:</b><ul>' +
        tips.map(function (tp) { return '<li>' + esc(tp) + '</li>'; }).join('') +
      '</ul></div>' +
      '<p class="rc-path-disc">File Readiness reflects document &amp; profile preparedness only — not an approval probability or guarantee. Raven Advance is not a direct lender; we connect businesses with third-party funding partners, and those providers make all underwriting decisions.</p>' +
      '<div class="rc-path-actions">' +
        '<button type="button" class="rc-cta rc-cta-secondary" data-rc-brief>Download 1-Page Brief</button>' +
        '<a class="rc-cta rc-cta-primary" href="' + PHONE_TEL + '">Call Consultant (' + esc(getRefCode()) + ')</a>' +
      '</div>';

    var bBtn = card.querySelector('[data-rc-brief]');
    if (bBtn) bBtn.addEventListener('click', function () { openFundingBrief(); });
    row.appendChild(card);
    msgs.appendChild(row);
    renderChips(['Download Funding Brief', 'Request 10-Min Callback', 'Guide me on this page']);
    scrollDown();
  }

  /* ---------- 4. Urgency Rescue Lanes ("Bank Said No" & "MCA Relief") ---------- */
  function startRescueBank() {
    flow = 'rescue_bank';
    flowData = { step: 0 };
    data.rescueLane = 'rescue_bank';
    data.situation = 'decline';
    profile.situation = 'decline';
    saveProfile();
    gaOmni('omni_rescue_bank_start', {});
    addBotMessage('Getting turned down by a traditional bank is frustrating — especially when your business is bringing in real sales. Banks often say no over strict collateral or ratio rules even when non-bank third-party options may still fit. Two quick taps so a specialist can compare realistic options from third-party funding partners: What are your rough monthly business sales?', null, false);
    renderChips(['Under $15k/mo', '$15k–$40k/mo', '$40k–$100k/mo', '$100k+/mo']);
  }

  function handleRescueBank(text) {
    if (flowData.step === 0) {
      data.rev = text;
      flowData.step = 1;
      addBotMessage('Got it. And how long has the business been operating?', null, false);
      renderChips(['Under 6 mo', '6–12 mo', '1–2 yrs', '2+ yrs']);
      return;
    }
    data.time = text;
    flow = null;
    addBotMessage('Thanks — with ' + data.rev + ' in monthly sales and ' + data.time + ' in business, a Raven Advance specialist can compare non-bank third-party options (like revenue-based working capital, lines of credit, or equipment financing) that weigh cash flow more heavily than traditional bank collateral. No guarantees, just straight options. Your handoff code is ' + getRefCode() + '.', null, false);
    appendRescueActions('bank');
    updateFundingPath();
    triggerLiveCofill();
  }

  function startRescueMca() {
    flow = 'rescue_mca';
    flowData = { step: 0 };
    data.rescueLane = 'rescue_mca';
    data.situation = 'mca';
    profile.situation = 'mca';
    saveProfile();
    gaOmni('omni_rescue_mca_start', {});
    addBotMessage('Stacked daily or weekly payments can choke cash flow fast — you’re not alone, and it’s worth having a specialist look at the numbers cleanly. Two quick taps: How many active business financing positions do you currently have?', null, false);
    renderChips(['1 position', '2 positions', '3 positions', '4+ positions']);
  }

  function handleRescueMca(text) {
    if (flowData.step === 0) {
      data.mcaPositions = text;
      flowData.step = 1;
      addBotMessage('Understood (' + text + '). Roughly how much is being pulled per week across those positions?', null, false);
      renderChips(['Under $1,500/wk', '$1,500–$3,500/wk', '$3,500–$7,500/wk', '$7,500+/wk']);
      return;
    }
    data.mcaWeekly = text;
    flow = null;
    addBotMessage('Got it — ' + data.mcaPositions + ' pulling around ' + data.mcaWeekly + '. A Raven Advance specialist can review your current payoff balances and bank statements to see if third-party restructuring, consolidation, or longer-term options realistically fit. No promises until underwriting reviews the file. Your handoff code is ' + getRefCode() + '.', null, false);
    appendRescueActions('mca');
    updateFundingPath();
    triggerLiveCofill();
  }

  function appendRescueActions(lane) {
    var row = el('div', 'rc-row rc-bot');
    var box = el('div', 'rc-actions');
    var callA = el('a', 'rc-cta rc-cta-primary', 'Call Consultant Now · Ref ' + esc(getRefCode()));
    callA.href = PHONE_TEL;
    var cbBtn = el('button', 'rc-cta rc-cta-secondary', 'Request 10-Min Callback');
    cbBtn.type = 'button';
    cbBtn.addEventListener('click', function () { startCallback('rescue_' + lane); });
    var briefBtn = el('button', 'rc-cta rc-cta-outline', 'Download 1-Page Funding Brief');
    briefBtn.type = 'button';
    briefBtn.addEventListener('click', function () { openFundingBrief(); });
    var guideBtn = el('button', 'rc-cta rc-cta-outline', lane === 'bank' ? 'Take me to Bank-Decline Guide &rarr;' : 'Spotlight Refinance Section &rarr;');
    guideBtn.type = 'button';
    guideBtn.addEventListener('click', function () {
      if (!window.RavenCobrowse) return;
      if (lane === 'bank') {
        window.RavenCobrowse.navigateWithContext({
          targetUrl: '/funding-after-bank-decline/',
          targetSelector: 'main h1, section[id]',
          title: 'Funding After a Bank Decline',
          text: 'Here are the non-bank funding paths from third-party funding partners that our specialists compare after a bank turn-down.'
        });
      } else {
        var cur = (location.pathname || '/').replace(/\/index\.html$/i, '/');
        if (cur === '/') {
          window.RavenCobrowse.spotlight('#compare', 'Refinance & MCA Relief Review', 'See how a specialist reviews stacked daily or weekly payments for realistic third-party options.', 0, 1);
        } else {
          window.RavenCobrowse.navigateWithContext({
            targetUrl: '/#compare',
            targetSelector: '#compare',
            title: 'Refinance & MCA Relief Review',
            text: 'See how a specialist reviews stacked daily or weekly payments for realistic third-party options.'
          });
        }
      }
    });
    box.appendChild(callA);
    box.appendChild(cbBtn);
    box.appendChild(briefBtn);
    box.appendChild(guideBtn);
    row.appendChild(box);
    msgs.appendChild(row);
    scrollDown();
  }

  /* ---------- 5. Instant Personalized 1-Page Funding Brief ---------- */
  function buildFundingBriefHtml() {
    var fp = computeFundingPath() || {
      refCode: getRefCode(),
      amount: data.amount || 'To be confirmed',
      business: data.biz || 'Business Owner',
      urgency: urgencyLabel(data.urgency) || 'Standard',
      lane: 'Business Funding Advisor Consultation',
      score: data.readinessScore != null ? data.readinessScore : null,
      structures: ['Working Capital', 'Business Line of Credit', 'Equipment Financing'],
      docs: [
        '3 most recent full months of PDF business bank statements (all pages)',
        'Government-issued photo ID',
        'Voided business check'
      ]
    };
    var today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    var tips = (data.readinessTips && data.readinessTips.length) ? data.readinessTips : [
      'Gather full-page PDF business bank statements (avoid mobile screenshots).',
      'Have your target capital amount and timing ready for your specialist call.'
    ];
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Raven Advance — 1-Page Funding Brief (' + esc(fp.refCode) + ')</title>' +
      '<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0e1a2b;background:#fff;margin:0;padding:28px;line-height:1.5}' +
      '.wrap{max-width:760px;margin:0 auto;border:2px solid #092c23;border-radius:14px;overflow:hidden}' +
      '.hdr{background:#092c23;color:#faf6ee;padding:20px 24px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px}' +
      '.hdr h1{margin:0;font-size:20px;color:#faf6ee}.ref{background:#c9a45c;color:#0e1a2b;font-weight:800;padding:6px 12px;border-radius:999px;font-size:14px}' +
      '.sec{padding:18px 24px;border-bottom:1px solid #e2e8e4}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}' +
      '.kv{background:#f5faf7;border:1px solid #dceee6;border-radius:10px;padding:10px 12px}.kv span{display:block;font-size:11px;text-transform:uppercase;color:#476056;font-weight:700}.kv b{font-size:15px}' +
      'h2{margin:0 0 8px;font-size:15px;color:#092c23}ul{margin:6px 0 0 18px;padding:0}li{margin:4px 0}' +
      '.ftr{background:#f7f4ec;padding:16px 24px;font-size:12px;color:#3d4d47}@media print{body{padding:0}.wrap{border:0}}</style></head>' +
      '<body><div class="wrap"><div class="hdr"><div><h1>Raven Advance — Personalized Funding Brief</h1><div style="font-size:12.5px;opacity:.9">Prepared ' + esc(today) + ' &middot; Nationwide Business Funding Advisors</div></div><div class="ref">Ref: ' + esc(fp.refCode) + '</div></div>' +
      '<div class="sec"><div class="grid">' +
        '<div class="kv"><span>Capital Goal</span><b>' + esc(fp.amount) + '</b></div>' +
        '<div class="kv"><span>Business / Industry</span><b>' + esc(fp.business) + '</b></div>' +
        '<div class="kv"><span>Timing / Lane</span><b>' + esc(fp.urgency) + ' · ' + esc(fp.lane) + '</b></div>' +
        '<div class="kv"><span>File Readiness</span><b>' + (fp.score !== null ? (fp.score + ' / 100') : 'Run 30s Score in Omni') + '</b></div>' +
      '</div></div>' +
      '<div class="sec"><h2>Structures to Discuss with Your Specialist</h2><ul>' + fp.structures.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="sec"><h2>Exact Document Checklist</h2><ul>' + fp.docs.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="sec"><h2>Package Strengtheners</h2><ul>' + tips.map(function (tp) { return '<li>' + esc(tp) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="ftr"><b>Direct Consultant Line:</b> (202) 517-8731 &middot; <b>Email:</b> sales@ravenadv.org &middot; Mention reference code <b>' + esc(fp.refCode) + '</b> so you never repeat yourself.<br><br>' +
      '<b>Funding Disclosure:</b> Raven Advance LLC is a business funding advisor, not a direct lender, and connects businesses with third-party funding partners. This 1-page brief is for planning purposes only and is not a commitment, offer, or guarantee of approval. All financing options, rates, and terms are determined by independent third-party funding providers after underwriting.</div></div></body></html>';
  }

  function downloadFundingBrief() {
    var code = getRefCode();
    var html = buildFundingBriefHtml();
    try {
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'Raven-Advance-Funding-Brief-' + code + '.html';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 1000);
      gaOmni('omni_brief_download', { ref: code });
      return true;
    } catch (e) {
      return false;
    }
  }

  function openFundingBrief() {
    var code = getRefCode();
    var row = el('div', 'rc-row rc-bot');
    var card = el('div', 'rc-brief-card');
    card.innerHTML =
      '<div class="rc-path-head"><span class="rc-path-eyebrow">1-Page Funding Brief</span><span class="rc-ref-pill">' + esc(code) + '</span></div>' +
      '<p class="rc-brief-desc">Your personalized summary (capital goal, timing, structures to discuss, exact doc checklist, and ref ' + esc(code) + ') is ready.</p>' +
      '<div class="rc-path-actions">' +
        '<button type="button" class="rc-cta rc-cta-primary" data-rc-dl-brief>Download 1-Page Brief</button>' +
        '<button type="button" class="rc-cta rc-cta-outline" data-rc-print-brief>Print / Save PDF</button>' +
      '</div>' +
      '<div class="rc-brief-email-box">' +
        '<label class="rc-brief-email-lbl">Optional: email me this brief &amp; share with sales@ravenadv.org</label>' +
        '<input type="email" class="rc-input rc-brief-email-in" placeholder="you@company.com" value="' + esc(data.email || '') + '">' +
        '<label class="rc-consent-label"><input type="checkbox" id="rc-brief-consent-chk"><span>Yes, email me this brief and allow a Raven Advance specialist to contact me about business financing.</span></label>' +
        '<div class="rc-consent-err rc-brief-err"></div>' +
        '<button type="button" class="rc-cta rc-cta-secondary" data-rc-send-brief>Email My Brief</button>' +
      '</div>';

    card.querySelector('[data-rc-dl-brief]').addEventListener('click', function () {
      downloadFundingBrief();
      addNotice('Downloaded Raven-Advance-Funding-Brief-' + code + '.html');
    });
    card.querySelector('[data-rc-print-brief]').addEventListener('click', function () {
      var w = window.open('', '_blank');
      if (w) { w.document.write(buildFundingBriefHtml()); w.document.close(); w.focus(); setTimeout(function () { try { w.print(); } catch (e) {} }, 250); }
      else downloadFundingBrief();
    });
    card.querySelector('[data-rc-send-brief]').addEventListener('click', function () {
      var emailIn = card.querySelector('.rc-brief-email-in');
      var chk = card.querySelector('#rc-brief-consent-chk');
      var err = card.querySelector('.rc-brief-err');
      var em = String(emailIn.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        err.textContent = t('badEmail'); err.classList.add('rc-show'); return;
      }
      if (!chk.checked) {
        err.textContent = t('needConsent'); err.classList.add('rc-show'); return;
      }
      err.classList.remove('rc-show');
      data.email = em;
      leadKind = 'brief';
      renderLeadConsent('brief');
    });

    row.appendChild(card);
    msgs.appendChild(row);
    scrollDown();
  }

  function handleBriefEmail(text) {
    flow = null;
    handleLiveInput(text);
  }

  /* ---------- 6. 30x Live Co-Browsing Integration ---------- */
  function startCobrowseTour() {
    if (window.RavenCobrowse) {
      window.RavenCobrowse.startTour(0);
    } else {
      loadCobrowseScript(function () {
        if (window.RavenCobrowse) window.RavenCobrowse.startTour(0);
      });
    }
  }

  function offerCobrowseForQuery(text) {
    if (!window.RavenCobrowse || typeof window.RavenCobrowse.suggestForQuery !== 'function') return;
    var sug = window.RavenCobrowse.suggestForQuery(text);
    if (!sug) return;
    var row = el('div', 'rc-row rc-bot');
    var card = el('div', 'rc-cb-card');
    card.innerHTML =
      '<div class="rc-cb-card-eyebrow">Live Co-Browse</div>' +
      '<div class="rc-cb-card-title">' + esc(sug.title) + '</div>' +
      '<p class="rc-cb-card-text">' + esc(sug.text) + '</p>' +
      '<button type="button" class="rc-cta rc-cta-primary">' +
        (sug.type === 'same-page' ? 'Spotlight on this page &rarr;' : 'Take me there &rarr;') +
      '</button>';
    card.querySelector('button').addEventListener('click', function () {
      if (sug.type === 'same-page') {
        window.RavenCobrowse.spotlight(sug.selector, sug.title, sug.text, 0, 1);
      } else {
        window.RavenCobrowse.navigateWithContext(sug);
      }
    });
    row.appendChild(card);
    msgs.appendChild(row);
    scrollDown();
  }

  function setSplitDock(active, info) {
    if (!panel || !splitBarEl) return;
    if (!active) {
      panel.classList.remove('rc-split-dock');
      splitBarEl.hidden = true;
      return;
    }
    if (!panel.classList.contains('rc-open')) openPanel('cobrowse');
    panel.classList.add('rc-split-dock');
    splitBarEl.hidden = false;
    var d = info || {};
    splitBarEl.innerHTML =
      '<div class="rc-split-info">' +
        '<span class="rc-wave-dot"></span>' +
        '<span class="rc-split-title">' + esc((d.stepText ? d.stepText + ' · ' : '') + (d.title || 'Omni Guide')) + '</span>' +
      '</div>' +
      '<div class="rc-split-btns">' +
        (d.hasNext ? '<button type="button" class="rc-split-btn rc-split-next">Next</button>' : '') +
        '<button type="button" class="rc-split-btn rc-split-expand">Expand</button>' +
        '<a class="rc-split-btn rc-split-call" href="' + PHONE_TEL + '">Call</a>' +
        '<button type="button" class="rc-split-btn rc-split-exit">Exit</button>' +
      '</div>';
    var nBtn = splitBarEl.querySelector('.rc-split-next');
    var eBtn = splitBarEl.querySelector('.rc-split-expand');
    var xBtn = splitBarEl.querySelector('.rc-split-exit');
    if (nBtn && d.onNext) nBtn.addEventListener('click', d.onNext);
    if (eBtn) eBtn.addEventListener('click', function () {
      panel.classList.remove('rc-split-dock');
      splitBarEl.hidden = true;
    });
    if (xBtn && d.onExit) xBtn.addEventListener('click', d.onExit);
  }

  function handleV4Trigger(text) {
    var s = String(text || '').trim().toLowerCase();
    if (/^(bank said no|banco dijo no|bank turned me down|el banco me rechaz[oó])$/.test(s)) {
      startRescueBank(); return true;
    }
    if (/^(mca relief|alivio mca|stacked mca|daily payment relief)$/.test(s)) {
      startRescueMca(); return true;
    }
    if (/^(30s readiness score|readiness score|puntaje de archivo|puntaje de archivo \(30s\)|file readiness)$/.test(s)) {
      startReadinessScore(); return true;
    }
    if (/^(guide me|guide me on this page|gu[ií]ame|gu[ií]ame en esta p[aá]gina|co-?browse)$/.test(s)) {
      startCobrowseTour(); return true;
    }
    if (/^(download funding brief|funding brief|1-page brief|download 1-page brief|resumen 1-p[aá]g)$/.test(s)) {
      openFundingBrief(); return true;
    }
    if (/^(request 10-min callback|10-min callback|llamada en 10 min)$/.test(s)) {
      startCallback('chip'); return true;
    }
    return false;
  }

  function loadCobrowseScript(onLoad) {
    if (window.RavenCobrowse) { if (onLoad) onLoad(); return; }
    if (document.querySelector('script[data-rc-cobrowse]')) {
      if (onLoad) setTimeout(onLoad, 250);
      return;
    }
    var sc = document.createElement('script');
    sc.src = '/assets/raven-cobrowse.js' + ASSET_V;
    sc.async = true;
    sc.setAttribute('data-rc-cobrowse', '1');
    sc.onload = function () {
      if (window.RavenCobrowse && window.__ravenOmni) window.RavenCobrowse.registerOmni(window.__ravenOmni);
      if (onLoad) onLoad();
    };
    document.head.appendChild(sc);
  }

  window.__ravenOmni = {
    version: '20261226m',
    persona: PERSONA.id,
    personaName: PERSONA_NAME,
    getRefCode: getRefCode,
    getVisitorData: function () {
      var snap = (!data || !Object.keys(data).length) ? loadState() : null;
      var d = (snap && snap.data && Object.keys(snap.data).length) ? Object.assign({}, snap.data, data) : data;
      return { data: d, profile: profile };
    },
    getSummaryText: function () { return buildLeadSummary(); },
    saveState: saveState,
    setSplitDock: setSplitDock,
    openForCobrowse: function (title, text) {
      openPanel('cobrowse');
      addNotice('Co-Browse continued: ' + (title || 'Guide'));
      if (text) addBotMessage(text, null, false);
    },
    startTour: startCobrowseTour,
    startReadinessScore: startReadinessScore,
    startRescueBank: startRescueBank,
    startRescueMca: startRescueMca,
    openFundingBrief: openFundingBrief
  };

  function bootV4() {
    build();
    loadCobrowseScript();
    var m = document.getElementById('omni-live-path-mount');
    if (m) { m.hidden = true; m.innerHTML = ''; }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootV4);
  } else {
    bootV4();
  }
})();

