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
  var APPLY_URL = 'https://app.omniphone.app/apply-now';
  var CHECKLIST_URL = 'https://ravenadv.biz/assets/ravenadv-funding-readiness-checklist.pdf';
  var PHONE_DISPLAY = '(202) 517-8731';
  var PHONE_TEL = 'tel:+12025178731';
  var EMAIL = 'sales@ravenadv.org';
  var SESSION_DISMISSED_KEY = 'rcReceptionistDismissed_20261226c';
  var SESSION_SHOWN_KEY = 'rcReceptionistShown_20261226c';

  var ASSET_V = '?v=20261226c';
  var VOICE_BASE = '/assets/receptionist-voice/';

  /* Phase 2 swappable engine configuration (default: 'guided') */
  if (typeof window.RAVEN_ASSISTANT_MODE === 'undefined') {
    window.RAVEN_ASSISTANT_MODE = 'guided';
  }
  if (typeof window.RAVEN_ASSISTANT_ENDPOINT === 'undefined') {
    window.RAVEN_ASSISTANT_ENDPOINT = '';
  }

  var GREETING = {
    clip: 'greeting',
    text: "Hey, I'm Omni, the assistant here. How much capital do you need?"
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

  var STOP_RE = /^(stop|unsubscribe|opt[s-]*out|cancel|nevers*mind|nos*thanks?|nots+interested|don'?ts+contact(s+me)?|dos+nots+contact(s+me)?|leaves+mes+alone)|(don'?ts+contacts+me|dos+nots+contacts+me|nots+interested|leaves+mes+alone)/i;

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
    return window.RAVEN_ASSISTANT_MODE === 'live' && typeof window.RAVEN_ASSISTANT_ENDPOINT === 'string' && window.RAVEN_ASSISTANT_ENDPOINT.trim().length > 0;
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
    if (!waveStage) return;
    waveStage.classList.toggle('rc-speaking', stageMode === 'speaking');
    waveStage.classList.toggle('rc-listening', stageMode === 'listening');
    waveStage.classList.toggle('rc-thinking', stageMode === 'thinking');
    if (stageStatusText) {
      if (stageMode === 'speaking') stageStatusText.textContent = 'Speaking…';
      else if (stageMode === 'listening') stageStatusText.textContent = 'Listening…';
      else if (stageMode === 'thinking') stageStatusText.textContent = 'Thinking…';
      else stageStatusText.textContent = 'Ready';
    }
    if (reducedMotion) drawWaveFrame(0);
  }

  /* ---------------- Web Audio Graph (Playback + Mic Analyser) ---------------- */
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
    playbackEl.crossOrigin = 'anonymous';
    var ctx = ensureAudioContext();
    if (ctx && playbackAnalyser && !playbackSource) {
      try {
        playbackSource = ctx.createMediaElementSource(playbackEl);
        playbackSource.connect(playbackAnalyser);
      } catch (e) {
        playbackSource = null;
      }
    }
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
      if (onDone) onDone();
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
      var p = a.play();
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
    if (!speakOn) stopSpeaking();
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
        text: "Raven Advance is a commercial financing broker in Boca Raton, FL, serving businesses nationwide. We're not a direct lender. We connect business owners with third-party funding partners."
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
    var row = el('div', 'rc-row rc-bot');
    row.appendChild(el('div', 'rc-mini', BIRD_SVG));
    var bubble = el('div', 'rc-bubble', esc(text));
    row.appendChild(bubble);
    msgs.appendChild(row);
    scrollDown();
    if (clipId) {
      speakClip(clipId, function () {
        if (autoListenAfter && voiceMode && !ended && stepIndex < STEPS.length - 1) {
          startListening();
        }
      });
    }
    return bubble;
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
    var v = pickVariant(STEPS[stepIndex]);
    addBotMessage(v.text, v.clip, false);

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
      source: 'ravenadv.biz voice wave assistant',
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
      renderChips(STEPS[stepIndex].chips);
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

    if (stepIndex >= STEPS.length - 1) {
      renderConsentStep();
      return;
    }

    var nextV = pickVariant(STEPS[stepIndex]);
    renderChips(STEPS[stepIndex].chips);
    addBotMessage(nextV.text, nextV.clip, true);
  }

  /* Phase 2 live OmniBrain streaming engine (active only when RAVEN_ASSISTANT_MODE === 'live' & endpoint configured) */
  function handleLiveInput(text) {
    stopSpeaking();
    renderChips(null);
    var mySeq = ++speakSeq;
    setStageStatus('thinking');
    startWaveLoop();

    liveHistory.push({ role: 'user', content: text });
    if (liveHistory.length > 16) liveHistory = liveHistory.slice(-16);

    var bubble = addBotMessage('…', null, false);
    var fullReply = '';
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    liveAbort = controller;

    fetch(window.RAVEN_ASSISTANT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream, application/json'
      },
      body: JSON.stringify({
        sessionId: liveSessionId,
        text: text,
        pagePath: location.pathname,
        history: liveHistory.slice(0, -1),
        tts: speakOn,
        turnstileToken: tsToken || undefined
      }),
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error('live status ' + res.status);
      var ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.indexOf('text/event-stream') >= 0 && res.body && res.body.getReader) {
        var reader = res.body.getReader();
        var dec = new TextDecoder();
        var buf = '';
        function pump() {
          return reader.read().then(function (chunk) {
            if (chunk.done) return;
            buf += dec.decode(chunk.value, { stream: true });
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
                var payload = JSON.parse(dataLines.join('\n'));
                if (evType === 'text' && payload.delta) {
                  fullReply += payload.delta;
                  bubble.textContent = fullReply;
                  scrollDown();
                } else if (evType === 'reply' && payload.text) {
                  fullReply = payload.text;
                  bubble.textContent = fullReply;
                  scrollDown();
                } else if (evType === 'audio' && speakOn && payload.pcm16) {
                  enqueuePcm16Base64(payload.pcm16, payload.sampleRate || 24000, mySeq);
                } else if (evType === 'lead' && payload.fields) {
                  Object.assign(data, payload.fields);
                }
              } catch (e) {}
            });
            return pump();
          });
        }
        return pump();
      }
      return res.json().then(function (j) {
        if (mySeq !== speakSeq) return;
        fullReply = j.reply || j.text || '';
        bubble.textContent = fullReply || "I'm here to help with your business funding request.";
        scrollDown();
        if (speakOn && j.audio && j.audio.pcm16) {
          enqueuePcm16Base64(j.audio.pcm16, j.audio.sampleRate || 24000, mySeq);
        }
      });
    }).then(function () {
      if (mySeq !== speakSeq) return;
      if (fullReply) liveHistory.push({ role: 'assistant', content: fullReply });
      if (!isSpeakingNow) setStageStatus(listening ? 'listening' : 'idle');
    }).catch(function () {
      if (mySeq !== speakSeq) return;
      if (bubble && bubble.parentNode) bubble.parentNode.remove();
      setStageStatus('idle');
      handleGuidedInput(text);
    });
  }

  function handleUserInput(raw) {
    var text = String(raw || '').trim();
    if (!text) return;
    if (input) input.value = '';
    addUserMessage(text);

    if (STOP_RE.test(text)) {
      handleOptOut();
      return;
    }

    if (isLiveMode()) {
      handleLiveInput(text);
      return;
    }
    handleGuidedInput(text);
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

  function openPanel(mode) {
    /* mode: 'talk' | 'type' | 'launcher' */
    hideGreeting(true);
    if (launcher) launcher.classList.add('rc-hidden');
    panel.classList.add('rc-open');
    mountStageIn(panelStageSlot);
    gaEvent('receptionist_open', { trigger: mode || 'launcher' });

    if (mode === 'talk') {
      voiceMode = true;
      setSpeaker(true);
      gaEvent('receptionist_start_voice', {});
    } else if (!started) {
      setSpeaker(true);
    }

    if (!started) {
      started = true;
      stepIndex = 0;
      ended = false;
      data = {};
      liveHistory = [];
      msgs.innerHTML = '';
      renderChips(STEPS[0].chips);
      addBotMessage(GREETING.text, GREETING.clip, mode === 'talk');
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
    stopWaveLoop();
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
    liveHistory = [];
    tsToken = '';
    tsFailed = false;
    msgs.innerHTML = '';
    chips.innerHTML = '';
    started = true;
    renderChips(STEPS[0].chips);
    addBotMessage(GREETING.text, GREETING.clip, false);
    if (input) input.focus();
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
    bottomBar.appendChild(el('span', 'rc-wave-ai-label', "Omni · AI assistant"));
    waveStage.appendChild(bottomBar);

    /* Small launcher button */
    launcher = el('button', 'rc-launcher');
    launcher.type = 'button';
    launcher.setAttribute('aria-label', "Open Omni, Raven Advance assistant");
    launcher.innerHTML =
      '<span class="rc-launcher-icon">' + BIRD_SVG + '</span>' +
      '<span>Talk to Omni</span>' +
      '<span class="rc-launcher-dot" aria-hidden="true"></span>';
    launcher.addEventListener('click', function () { openPanel('launcher'); });
    document.body.appendChild(launcher);

    /* Slide-up greeting card */
    greetCard = el('aside', 'rc-greet');
    greetCard.setAttribute('role', 'dialog');
    greetCard.setAttribute('aria-label', "Omni, Raven Advance assistant greeting");

    var gHead = el('div', 'rc-greet-head');
    gHead.appendChild(el('div', 'rc-avatar', BIRD_SVG));
    gHead.appendChild(el('div', 'rc-greet-title',
      '<div class="rc-greet-name">Omni</div>' +
      '<div class="rc-greet-sub">AI assistant &middot; Raven Advance</div>'));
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
    panel.setAttribute('aria-label', "Omni, Raven Advance assistant");

    var head = el('div', 'rc-head');
    head.appendChild(el('div', 'rc-avatar', BIRD_SVG));
    head.appendChild(el('div', 'rc-head-text',
      '<div class="rc-head-name">Omni</div>' +
      '<div class="rc-head-sub">AI assistant &middot; Raven Advance</div>'));

    speakerBtn = el('button', 'rc-head-btn');
    speakerBtn.type = 'button';
    speakerBtn.setAttribute('aria-label', 'Mute or unmute voice');
    speakerBtn.setAttribute('aria-pressed', 'false');    speakerBtn.title = 'Unmute voice';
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

    panelStageSlot = el('div', 'rc-stage-slot');
    panel.appendChild(panelStageSlot);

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

    micBtn = el('button', 'rc-iconbtn rc-mic');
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
    input.setAttribute('aria-label', 'Message Omni');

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

    window.addEventListener('resize', resizeWaveCanvas);

    /* Read-only diagnostic helper for automated testing */
    window.__ravenWaveDebug = function () {
      return {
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

    /* Auto-popup after ~3s once per session, skipped on legal/terms/privacy pages */
    var alreadyDismissed = false;
    var alreadyShown = false;
    try {
      alreadyDismissed = sessionStorage.getItem(SESSION_DISMISSED_KEY) === '1';
      alreadyShown = sessionStorage.getItem(SESSION_SHOWN_KEY) === '1';
    } catch (e) {}

    if (!isExcludedPath() && !alreadyDismissed && !alreadyShown) {
      greetTimer = setTimeout(showGreetingCard, 3000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();

