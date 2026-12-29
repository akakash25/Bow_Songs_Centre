/**
 * Bow's Song Centre — Main Studio Application
 * Zero-dependency Vanilla JS (HTML5 Audio + Web Audio API + LRCLIB + Tanglish)
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'bows_song_centre_v1';
  const THEME_VERSION = 2;
  const DEFAULT_THEME = 'blossom';

  const THEME_COLORS = {
    blossom: '#fff0f6',
    rosegold: '#fff5f5',
    lavender: '#f5f3ff',
    azure: '#070a12',
    aurora: '#041210',
    midnight: '#1a0718'
  };

  const EQ_FREQS = [60, 230, 910, 3600, 14000];
  const EQ_PRESETS = {
    flat: [0, 0, 0, 0, 0],
    bass: [6, 4, 0, -1, 1],
    vocal: [-2, 1, 4, 3, 1],
    chill: [3, 2, -1, -2, 2],
    edm: [5, 3, -1, 3, 5],
    night: [2, 1, 0, -2, -3]
  };

  // =========================================================================
  // Tamil Unicode -> Tanglish Transliteration
  // =========================================================================
  function tamilToTanglish(input) {
    if (!input || !/[\u0B80-\u0BFF]/.test(input)) return input;

    const vowels = {
      'அ': 'a', 'ஆ': 'aa', 'இ': 'i', 'ஈ': 'ee', 'உ': 'u', 'ஊ': 'oo',
      'எ': 'e', 'ஏ': 'ae', 'ஐ': 'ai', 'ஒ': 'o', 'ஓ': 'oa', 'ஔ': 'au'
    };
    const vowelSigns = {
      'ா': 'aa', 'ி': 'i', 'ீ': 'ee', 'ு': 'u', 'ூ': 'oo',
      'ெ': 'e', 'ே': 'ae', 'ை': 'ai', 'ொ': 'o', 'ோ': 'oa', 'ௌ': 'au'
    };
    const consonants = {
      'க': 'k', 'ங': 'ng', 'ச': 'ch', 'ஜ': 'j', 'ஞ': 'nj', 'ட': 't',
      'ண': 'n', 'த': 'th', 'ந': 'n', 'ன': 'n', 'ப': 'p', 'ம': 'm',
      'ய': 'y', 'ர': 'r', 'ற': 'r', 'ல': 'l', 'ள': 'l', 'ழ': 'zh',
      'வ': 'v', 'ஷ': 'sh', 'ஸ': 's', 'ஹ': 'h'
    };
    const pulli = '்';
    const aytham = 'ஃ';

    let out = '';
    const chars = Array.from(input);
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const next = chars[i + 1] || '';

      if (ch === 'க' && next === pulli && chars[i + 2] === 'ஷ') {
        const after = chars[i + 3] || '';
        if (after === pulli) {
          out += 'ksh';
          i += 3;
        } else if (vowelSigns[after]) {
          out += 'ksh' + vowelSigns[after];
          i += 3;
        } else {
          out += 'ksha';
          i += 2;
        }
        continue;
      }

      if (vowels[ch]) {
        out += vowels[ch];
      } else if (ch === aytham) {
        out += 'h';
      } else if (consonants[ch]) {
        let base = consonants[ch];
        // Soften stop consonants after homorganic nasals
        if (out.endsWith('ng') && ch === 'க') base = 'g';
        else if (out.endsWith('nj') && ch === 'ச') base = 'j';
        else if (out.endsWith('n') && ch === 'ட') base = 'd';
        else if (out.endsWith('n') && ch === 'த') base = 'dh';
        else if (out.endsWith('m') && ch === 'ப') base = 'b';
        else if (out.endsWith('n') && ch === 'ற') base = 'dr';

        if (next === pulli) {
          out += base;
          i++;
        } else if (vowelSigns[next]) {
          out += base + vowelSigns[next];
          i++;
        } else {
          out += base + 'a';
        }
      } else if (ch !== pulli && !vowelSigns[ch]) {
        out += ch;
      }
    }
    return out;
  }

  // =========================================================================
  // Persistent State
  // =========================================================================
  const defaultState = {
    theme: DEFAULT_THEME,
    themeVersion: THEME_VERSION,
    favorites: [],
    recent: [],
    playCounts: {},
    listenSeconds: 0,
    playlists: [],
    customLyrics: {},
    eq: [0, 0, 0, 0, 0],
    volume: 0.8,
    speed: 1,
    shuffle: false,
    repeat: 'off', // off | all | one
    vizMode: 'bars',
    layout: 'grid',
    lyricsSize: 0.94,
    tanglish: true
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      const merged = { ...defaultState, ...parsed };
      if (merged.themeVersion !== THEME_VERSION) {
        merged.theme = DEFAULT_THEME;
        merged.themeVersion = THEME_VERSION;
      }
      return merged;
    } catch {
      return { ...defaultState };
    }
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  // =========================================================================
  // Runtime Playback & Studio State
  // =========================================================================
  const audio = document.getElementById('audio-engine');
  let preloaderAudio = null;
  let currentTrackIndex = -1;
  let currentQueue = [];
  let activeView = 'library';
  let activeCollection = { type: 'favorites', id: null };
  let activeGenre = 'All';
  let searchQuery = '';
  let sortMode = 'default';
  let retryCount = 0;

  // Web Audio
  let audioCtx = null;
  let analyser = null;
  let eqFilters = [];
  let sourceNode = null;
  let webAudioBlockedByCors = false;
  let dataArray = null;
  let vizAnimId = null;

  // Ambient Sound Nodes
  const ambientVoices = {};

  // Lyrics
  let parsedLyrics = []; // [{ time: number|null, text: string }]
  let lyricsOffset = 0;
  let activeLyricIdx = -1;
  let editingLyricsTrackId = null;
  let lyricsAbortCtrl = null;
  let preloadTimer = null;

  // A-B Loop & Timers
  let abA = null;
  let abB = null;
  let sleepTimeout = null;
  let sleepEndTime = 0;
  let sleepInterval = null;
  let pomoMode = 'focus'; // focus | break
  let pomoSeconds = 25 * 60;
  let pomoInterval = null;
  let listenTick = 0;

  // Playlist Dialog State
  let editingPlaylistId = null;
  let atpTrackId = null;

  // =========================================================================
  // DOM Helpers
  // =========================================================================
  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const container = $('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // =========================================================================
  // Intro Gate & Confetti (Persistent on every page load)
  // =========================================================================
  function launchConfetti() {
    const canvas = $('intro-confetti');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#ec4899', '#f43f5e', '#f472b6', '#fbbf24', '#c084fc', '#ffffff'];
    const particles = Array.from({ length: 95 }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 120,
      y: canvas.height / 2 + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.85) * 14,
      size: 5 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      alpha: 1
    }));

    let frames = 0;
    function step() {
      frames++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        p.rot += p.vrot;
        p.alpha = Math.max(0, 1 - frames / 75);
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      });
      if (frames < 75) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(step);
  }

  function initIntroGate() {
    const gate = $('intro-gate');
    const enterBtn = $('intro-enter-btn');
    const replayBtn = $('replay-intro-btn');
    if (enterBtn && gate) {
      enterBtn.addEventListener('click', () => {
        launchConfetti();
        setTimeout(() => {
          gate.classList.add('is-hidden');
          const sp = $('special-dialog');
          if (sp && !sp.open) sp.showModal();
        }, 420);
      });
    }
    if (replayBtn && gate) {
      replayBtn.addEventListener('click', () => {
        gate.classList.remove('is-hidden');
        closeMobileSidebar();
      });
    }
  }

  // =========================================================================
  // Theme & Adaptive Device Layout
  // =========================================================================
  function applyTheme(themeName) {
    const valid = THEME_COLORS[themeName] ? themeName : DEFAULT_THEME;
    state.theme = valid;
    document.documentElement.dataset.theme = valid;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[valid]);
    document.querySelectorAll('.theme-swatch').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.themePick === valid ? 'true' : 'false');
    });
    saveState();
  }

  function updateDeviceMode() {
    const w = window.innerWidth;
    let mode = 'desktop';
    let icon = 'laptop';
    let label = 'Desktop';
    if (w <= 820) {
      mode = 'mobile';
      icon = 'smartphone';
      label = 'Mobile';
    } else if (w <= 1120) {
      mode = 'tablet';
      icon = 'tablet_mac';
      label = 'Tablet';
    }
    document.documentElement.dataset.device = mode;
    if ($('device-indicator-icon')) $('device-indicator-icon').textContent = icon;
    if ($('device-indicator-label')) $('device-indicator-label').textContent = label;
  }

  function setPanelOpen(open) {
    const shell = $('app-shell');
    const backdrop = $('panel-backdrop');
    const toggleBtn = $('toggle-panel-btn');
    shell.classList.toggle('panel-open', open);
    if (toggleBtn) toggleBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
    if (backdrop) backdrop.classList.toggle('is-open', open && window.innerWidth <= 1120);
  }

  function closeMobileSidebar() {
    const sb = $('sidebar');
    if (sb) sb.classList.remove('is-open');
    if ($('close-sidebar-btn')) $('close-sidebar-btn').style.display = 'none';
  }

  function updateGreeting() {
    const hr = new Date().getHours();
    let part = 'Good evening';
    if (hr < 12) part = 'Good morning';
    else if (hr < 17) part = 'Good afternoon';
    const el = $('main-heading');
    if (el) el.textContent = `${part}, Bow`;
  }

  // =========================================================================
  // Web Audio Engine (CORS/file: Safe for APK WebViews) & Ambient Mixer
  // =========================================================================
  function isCrossOriginOrFile(urlStr) {
    if (location.protocol === 'file:') return true;
    try {
      const u = new URL(urlStr, location.href);
      return u.origin !== location.origin;
    } catch {
      return false;
    }
  }

  function ensureAudioContext(forceConnect = false) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      dataArray = new Uint8Array(analyser.frequencyBinCount);
      eqFilters = EQ_FREQS.map((freq, idx) => {
        const f = audioCtx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1;
        f.gain.value = state.eq[idx] || 0;
        return f;
      });
      for (let i = 0; i < eqFilters.length - 1; i++) {
        eqFilters[i].connect(eqFilters[i + 1]);
      }
      eqFilters[eqFilters.length - 1].connect(analyser);
      analyser.connect(audioCtx.destination);
    }

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    // Keep native OS hardware decoder active when EQ is flat for fastest streaming;
    // only attach WebAudio graph when EQ is non-flat and same-origin HTTP/HTTPS.
    const hasCustomEq = forceConnect || state.eq.some((g) => g !== 0);
    if (hasCustomEq && !sourceNode && !webAudioBlockedByCors && audio.src) {
      if (isCrossOriginOrFile(audio.src)) {
        webAudioBlockedByCors = true;
      } else {
        try {
          sourceNode = audioCtx.createMediaElementSource(audio);
          sourceNode.connect(eqFilters[0]);
        } catch {
          webAudioBlockedByCors = true;
        }
      }
    }
    return audioCtx;
  }

  function startVisualizerLoop() {
    const canvas = $('visualizer-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (vizAnimId) cancelAnimationFrame(vizAnimId);

    function draw() {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const isPlaying = !audio.paused && !audio.ended;
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ec4899';

      let bins = 36;
      const vals = new Float32Array(bins);
      if (analyser && sourceNode && !webAudioBlockedByCors && isPlaying) {
        analyser.getByteFrequencyData(dataArray);
        for (let i = 0; i < bins; i++) vals[i] = dataArray[i] / 255;
      } else if (isPlaying) {
        const t = performance.now() * 0.004;
        for (let i = 0; i < bins; i++) {
          vals[i] = 0.25 + 0.45 * Math.abs(Math.sin(t + i * 0.42)) * Math.abs(Math.cos(t * 0.6 + i * 0.2));
        }
      } else {
        for (let i = 0; i < bins; i++) vals[i] = 0.06;
      }

      ctx.fillStyle = accent;
      ctx.strokeStyle = accent;

      if (state.vizMode === 'bars') {
        const barW = (w - (bins - 1) * 3) / bins;
        for (let i = 0; i < bins; i++) {
          const bh = Math.max(4, vals[i] * (h - 10));
          const x = i * (barW + 3);
          const y = h - bh;
          ctx.globalAlpha = 0.45 + vals[i] * 0.55;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, bh, 3);
          ctx.fill();
        }
      } else if (state.vizMode === 'wave') {
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        for (let i = 0; i < bins; i++) {
          const x = (i / (bins - 1)) * w;
          const y = h / 2 + (vals[i] - 0.35) * (h * 0.75) * (i % 2 === 0 ? 1 : -1);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        const avg = vals.reduce((a, b) => a + b, 0) / bins;
        const r = 14 + avg * 24;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r + 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      vizAnimId = requestAnimationFrame(draw);
    }
    vizAnimId = requestAnimationFrame(draw);
  }

  // Procedural Ambient Noise Generator
  function setAmbientLevel(type, level0to100) {
    const gainVal = (level0to100 / 100) * 0.35;
    if (gainVal <= 0.001) {
      if (ambientVoices[type]) {
        ambientVoices[type].gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
      }
      return;
    }
    const ctx = ensureAudioContext();
    if (!ctx) return;

    if (!ambientVoices[type]) {
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'brown' || type === 'waves') {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.5;
        } else if (type === 'vinyl') {
          data[i] = (Math.random() < 0.002 ? (Math.random() * 2 - 1) * 0.8 : white * 0.08);
        } else {
          data[i] = white * 0.45;
        }
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      if (type === 'rain') { filter.type = 'bandpass'; filter.frequency.value = 1200; }
      else if (type === 'waves') { filter.type = 'lowpass'; filter.frequency.value = 420; }
      else if (type === 'vinyl') { filter.type = 'highpass'; filter.frequency.value = 600; }
      else { filter.type = 'lowpass'; filter.frequency.value = 320; }

      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      ambientVoices[type] = { src, gain };
    }
    ambientVoices[type].gain.gain.setTargetAtTime(gainVal, ctx.currentTime, 0.08);
  }

  // =========================================================================
  // Playback & Preloading
  // =========================================================================
  function cancelPreload() {
    if (preloadTimer) {
      clearTimeout(preloadTimer);
      preloadTimer = null;
    }
    if (preloaderAudio && preloaderAudio.src) {
      preloaderAudio.removeAttribute('src');
      preloaderAudio.load();
    }
  }

  function preloadNextSong() {
    if (!SONGS.length || currentTrackIndex < 0) return;
    const nextIdx = getNextTrackIndex();
    if (nextIdx < 0 || !SONGS[nextIdx]) return;
    if (!preloaderAudio) {
      preloaderAudio = new Audio();
      preloaderAudio.preload = 'metadata';
    }
    if (preloaderAudio.src !== SONGS[nextIdx].src) {
      preloaderAudio.src = SONGS[nextIdx].src;
    }
  }

  function getNextTrackIndex() {
    if (currentQueue.length > 0) {
      const qId = currentQueue[0];
      return SONGS.findIndex((s) => s.id === qId);
    }
    if (state.shuffle) {
      return Math.floor(Math.random() * SONGS.length);
    }
    if (currentTrackIndex < 0) return 0;
    return (currentTrackIndex + 1) % SONGS.length;
  }

  function playTrackById(id) {
    const idx = SONGS.findIndex((s) => s.id === id);
    if (idx === -1) return;
    playTrackAtIndex(idx);
  }

  function playTrackAtIndex(idx) {
    const track = SONGS[idx];
    if (!track) return;
    currentTrackIndex = idx;
    retryCount = 0;
    abA = null;
    abB = null;

    // Free all network bandwidth for the newly selected track immediately
    cancelPreload();

    audio.src = track.src;
    audio.playbackRate = state.speed || 1;
    audio.volume = state.volume ?? 0.8;

    // Fire audio.play() immediately before WebAudio/UI work for fastest start
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (err && err.name === 'AbortError') return;
      });
    }

    // Update UI & stats after starting audio request
    updateABUI();
    state.playCounts[track.id] = (state.playCounts[track.id] || 0) + 1;
    state.recent = [track.id, ...state.recent.filter((x) => x !== track.id)].slice(0, 30);
    saveState();

    updateNowPlayingUI(track);
    updateMediaSession(track);
    fetchLyricsForTrack(track);
    updatePlayingCardHighlight(track.id);
    renderCounts();

    // Only warm metadata of next track after active track buffers smoothly
    preloadTimer = setTimeout(() => {
      if (audio.readyState >= 3) preloadNextSong();
    }, 6000);
  }

  function togglePlayPause() {
    if (currentTrackIndex < 0) {
      playTrackAtIndex(0);
      return;
    }
    ensureAudioContext();
    if (audio.paused) {
      const p = audio.play();
      if (p) p.catch((e) => { if (e.name !== 'AbortError') showToast('Tap again to start audio'); });
    } else {
      audio.pause();
    }
  }

  function playNext() {
    if (currentQueue.length > 0) {
      const nextId = currentQueue.shift();
      renderQueue();
      playTrackById(nextId);
      return;
    }
    if (state.shuffle) {
      const idx = Math.floor(Math.random() * SONGS.length);
      playTrackAtIndex(idx);
      return;
    }
    const nextIdx = (currentTrackIndex + 1) % SONGS.length;
    playTrackAtIndex(nextIdx);
  }

  function playPrev() {
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const prevIdx = currentTrackIndex <= 0 ? SONGS.length - 1 : currentTrackIndex - 1;
    playTrackAtIndex(prevIdx);
  }

  function updatePlayStateIcons() {
    const playing = !audio.paused && !audio.ended;
    const icon = playing ? 'pause' : 'play_arrow';
    if ($('play-icon')) $('play-icon').textContent = icon;
    if ($('zen-play-icon')) $('zen-play-icon').textContent = icon;
    if ($('play-btn')) $('play-btn').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }

  function updateNowPlayingUI(track) {
    if (!track) return;
    $('footer-title').textContent = track.title;
    $('footer-artist').textContent = `${track.artist} • ${track.movie}`;
    $('footer-art').style.background = track.gradient;

    $('mini-title').textContent = track.title;
    $('mini-artist').textContent = track.artist;
    $('mini-art').style.background = track.gradient;

    $('zen-title').textContent = track.title;
    $('zen-artist').textContent = `${track.artist} • ${track.movie}`;
    $('zen-art').style.background = track.gradient;

    const isFav = state.favorites.includes(track.id);
    const favIcon = isFav ? 'favorite' : 'favorite_border';
    $('footer-fav-icon').textContent = favIcon;
    $('zen-fav-icon').textContent = favIcon;
    $('footer-fav-btn').classList.toggle('is-active', isFav);
    $('zen-fav-btn').classList.toggle('is-active', isFav);
  }

  function updateMediaSession(track) {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.movie
    });
    navigator.mediaSession.setActionHandler('play', () => audio.play().catch(() => {}));
    navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    navigator.mediaSession.setActionHandler('previoustrack', playPrev);
    navigator.mediaSession.setActionHandler('nexttrack', playNext);
  }

  // =========================================================================
  // Lyrics (LRCLIB + Custom LRC + Tamil -> Tanglish Toggle)
  // =========================================================================
  function parseLRC(lrcText) {
    const lines = lrcText.split(/\r?\n/);
    const out = [];
    const timeRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
    for (const raw of lines) {
      const matches = [...raw.matchAll(timeRe)];
      const cleanText = raw.replace(timeRe, '').trim();
      if (matches.length > 0) {
        for (const m of matches) {
          const min = parseInt(m[1], 10);
          const sec = parseInt(m[2], 10);
          const ms = m[3] ? parseInt(m[3].padEnd(3, '0'), 10) : 0;
          out.push({ time: min * 60 + sec + ms / 1000, text: cleanText || '♪' });
        }
      } else if (cleanText) {
        out.push({ time: null, text: cleanText });
      }
    }
    return out.sort((a, b) => (a.time ?? 99999) - (b.time ?? 99999));
  }

  function updatePlayingCardHighlight(activeId) {
    document.querySelectorAll('.song-card').forEach((card) => {
      const id = Number(card.dataset.songId);
      const isNow = id === activeId;
      card.classList.toggle('is-playing', isNow);
      const icon = card.querySelector('.track-art .material-icons-round');
      if (icon) icon.textContent = isNow && !audio.paused ? 'graphic_eq' : 'play_arrow';
    });
  }

  const LYRICS_CACHE_KEY = 'bows_lyrics_cache_v2';
  function getLyricsCache() {
    try { return JSON.parse(localStorage.getItem(LYRICS_CACHE_KEY) || '{}'); } catch { return {}; }
  }
  function setLyricsCache(id, entry) {
    try {
      const cache = getLyricsCache();
      cache[id] = entry;
      localStorage.setItem(LYRICS_CACHE_KEY, JSON.stringify(cache));
    } catch { /* ignore */ }
  }

  function normStr(s) {
    return (s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function normalizeTamilTitle(t) {
    return normStr(t)
      .replace(/aa/g, 'a')
      .replace(/ee/g, 'i')
      .replace(/oo/g, 'u')
      .replace(/ae/g, 'e')
      .replace(/dh/g, 'd')
      .replace(/th/g, 't')
      .replace(/zh/g, 'l')
      .replace(/(.)\1+/g, '$1');
  }

  function scoreLrcItem(item, song) {
    const it = normStr(item.trackName);
    const ia = normStr(item.artistName);
    const ial = normStr(item.albumName);
    const st = normStr(song.title);
    const stTa = normalizeTamilTitle(song.title);
    const sm = normStr(song.movie);
    const artists = song.artist.split(',').map((a) => normStr(a)).filter((a) => a && a !== 'need verification');
    let sc = 0;
    if (it === st || normalizeTamilTitle(it) === stTa) sc += 50;
    else if (it.includes(st) || st.includes(it) || normalizeTamilTitle(it).includes(stTa)) sc += 25;
    else return -100;
    if (sm && sm !== 'independent single' && (ial.includes(sm) || sm.includes(ial))) sc += 40;
    if (artists.some((a) => ia.includes(a) || a.split(' ').some((w) => w.length > 3 && ia.includes(w)))) sc += 35;
    if (item.syncedLyrics) sc += 10;
    return sc;
  }

  async function queryLrcLib(url, song, signal) {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const items = await res.json();
    if (!Array.isArray(items) || !items.length) return null;
    let best = null;
    let bestSc = -1;
    for (const it of items) {
      if (!it.syncedLyrics && !it.plainLyrics) continue;
      const sc = scoreLrcItem(it, song);
      if (sc > bestSc) {
        bestSc = sc;
        best = it;
      }
    }
    return bestSc >= 50 ? best : null;
  }

  async function fetchLyricsForTrack(track) {
    activeLyricIdx = -1;
    lyricsOffset = 0;
    updateOffsetLabel();
    const status = $('lyrics-status');

    if (state.customLyrics[track.id]) {
      parsedLyrics = parseLRC(state.customLyrics[track.id]);
      if (status) status.textContent = 'Custom Lyrics';
      renderLyrics();
      return;
    }

    if (typeof BUNDLED_LYRICS !== 'undefined' && BUNDLED_LYRICS[track.id]) {
      const b = BUNDLED_LYRICS[track.id];
      parsedLyrics = parseLRC(b.text);
      if (status) status.textContent = b.label || 'Synced Lyrics';
      renderLyrics();
      return;
    }

    const cached = getLyricsCache()[track.id];
    if (cached && cached.text) {
      parsedLyrics = parseLRC(cached.text);
      if (status) status.textContent = cached.label || 'Cached Lyrics';
      renderLyrics();
      return;
    }

    if (lyricsAbortCtrl) lyricsAbortCtrl.abort();
    lyricsAbortCtrl = new AbortController();
    const signal = lyricsAbortCtrl.signal;

    if (status) status.textContent = 'Searching lyrics...';
    parsedLyrics = [];
    renderLyrics('Loading lyrics...');

    try {
      const firstArtist = track.artist.split(',')[0].trim();
      const queries = [
        `https://lrclib.net/api/search?q=${encodeURIComponent(`${track.title} ${track.movie}`)}`,
        firstArtist && firstArtist !== 'Need verification'
          ? `https://lrclib.net/api/search?q=${encodeURIComponent(`${track.title} ${firstArtist}`)}`
          : null,
        `https://lrclib.net/api/search?track_name=${encodeURIComponent(track.title)}`,
        `https://lrclib.net/api/search?q=${encodeURIComponent(normalizeTamilTitle(track.title))}`
      ].filter(Boolean);

      let best = null;
      for (const url of queries) {
        if (signal.aborted) return;
        best = await queryLrcLib(url, track, signal);
        if (best) break;
      }

      if (currentTrackIndex < 0 || SONGS[currentTrackIndex].id !== track.id) return;

      if (best && best.syncedLyrics) {
        setLyricsCache(track.id, { text: best.syncedLyrics, label: 'Synced via LRCLIB' });
        parsedLyrics = parseLRC(best.syncedLyrics);
        if (status) status.textContent = 'Synced via LRCLIB';
        renderLyrics();
        return;
      }
      if (best && best.plainLyrics) {
        setLyricsCache(track.id, { text: best.plainLyrics, label: 'Plain Lyrics' });
        parsedLyrics = parseLRC(best.plainLyrics);
        if (status) status.textContent = 'Plain Lyrics';
        renderLyrics();
        return;
      }

      // Fallback: lyrics.ovh
      if (firstArtist && firstArtist !== 'Need verification') {
        const ovhRes = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(firstArtist)}/${encodeURIComponent(track.title)}`, { signal });
        if (ovhRes.ok) {
          const ovhData = await ovhRes.json();
          if (ovhData && ovhData.lyrics) {
            setLyricsCache(track.id, { text: ovhData.lyrics, label: 'Plain Lyrics' });
            parsedLyrics = parseLRC(ovhData.lyrics);
            if (status) status.textContent = 'Plain Lyrics';
            renderLyrics();
            return;
          }
        }
      }

      if (status) status.textContent = 'No lyrics found';
      renderLyrics(`No auto-lyrics found for "${track.title}". Tap the edit icon above to paste or import a .lrc file.`);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (status) status.textContent = 'Offline / Unavailable';
      renderLyrics('Could not reach lyrics server. You can paste or import custom .lrc lyrics.');
    }
  }

  function displayLyricText(text) {
    return state.tanglish ? tamilToTanglish(text) : text;
  }

  function renderLyrics(fallbackMsg) {
    const containers = [$('lyrics-content'), $('zen-lyrics')];
    containers.forEach((box) => {
      if (!box) return;
      box.style.setProperty('--lyrics-size', `${state.lyricsSize}rem`);
      if (!parsedLyrics.length) {
        box.innerHTML = `<p style="color: var(--text-muted); font-size: 0.88rem; padding: 1rem 0;">${escapeHtml(fallbackMsg || 'Play any song to enjoy live synced lyrics.')}</p>`;
        return;
      }
      box.innerHTML = parsedLyrics
        .map((line, i) => `<div class="lyric-line${i === activeLyricIdx ? ' is-active' : ''}" data-lidx="${i}">${escapeHtml(displayLyricText(line.text))}</div>`)
        .join('');
    });
  }

  function syncLyricsToTime(currentTime) {
    if (!parsedLyrics.length || parsedLyrics[0].time === null) return;
    const t = currentTime + lyricsOffset;
    let idx = -1;
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (parsedLyrics[i].time !== null && parsedLyrics[i].time <= t) idx = i;
      else break;
    }
    if (idx !== activeLyricIdx) {
      activeLyricIdx = idx;
      [$('lyrics-content'), $('zen-lyrics')].forEach((box) => {
        if (!box) return;
        box.querySelectorAll('.lyric-line').forEach((el, i) => {
          el.classList.toggle('is-active', i === activeLyricIdx);
        });
        const activeEl = box.querySelector('.lyric-line.is-active');
        if (activeEl) activeEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
    }
  }

  function updateOffsetLabel() {
    const lbl = $('lyrics-offset-label');
    if (!lbl) return;
    if (lyricsOffset === 0) {
      lbl.hidden = true;
    } else {
      lbl.hidden = false;
      lbl.textContent = `Sync offset: ${lyricsOffset > 0 ? '+' : ''}${lyricsOffset.toFixed(1)}s`;
    }
  }

  function syncTanglishButtons() {
    const pressed = state.tanglish ? 'true' : 'false';
    const label = state.tanglish ? 'Tanglish' : 'தமிழ்';
    [$('tanglish-toggle-btn'), $('zen-tanglish-btn')].forEach((btn) => {
      if (!btn) return;
      btn.setAttribute('aria-pressed', pressed);
      btn.textContent = label;
    });
  }

  // =========================================================================
  // Library, Quick Picks, Smart Mixes, Collections, Stats
  // =========================================================================
  function getFilteredSongs() {
    const q = searchQuery.trim().toLowerCase();
    let list = SONGS.filter((s) => {
      if (activeGenre !== 'All' && s.genre !== activeGenre) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.movie.toLowerCase().includes(q) ||
        s.genre.toLowerCase().includes(q)
      );
    });

    if (sortMode === 'title') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    else if (sortMode === 'artist') list = [...list].sort((a, b) => a.artist.localeCompare(b.artist));
    else if (sortMode === 'movie') list = [...list].sort((a, b) => a.movie.localeCompare(b.movie));
    else if (sortMode === 'plays') list = [...list].sort((a, b) => (state.playCounts[b.id] || 0) - (state.playCounts[a.id] || 0));

    return list;
  }

  function createSongCardHTML(track, options = {}) {
    const isPlaying = currentTrackIndex >= 0 && SONGS[currentTrackIndex].id === track.id;
    const isFav = state.favorites.includes(track.id);
    return `
      <article class="song-card${isPlaying ? ' is-playing' : ''}" data-song-id="${track.id}">
        <div class="song-card-top">
          <div class="track-art" style="background: ${track.gradient};" data-action="play" title="Play ${escapeHtml(track.title)}">
            <span class="material-icons-round">${isPlaying && !audio.paused ? 'graphic_eq' : 'play_arrow'}</span>
          </div>
          <div class="track-meta">
            <p class="track-title" title="${escapeHtml(track.title)}">${escapeHtml(track.title)}</p>
            <p class="track-artist" title="${escapeHtml(track.artist)}">${escapeHtml(track.artist)}</p>
            <p class="track-movie" title="${escapeHtml(track.movie)}">${escapeHtml(track.movie)}</p>
          </div>
        </div>
        <div class="song-card-actions">
          <span class="genre-pill">${escapeHtml(track.genre)}</span>
          <div style="display: flex; align-items: center; gap: 0.15rem;">
            <button type="button" class="action-icon-btn${isFav ? ' is-active' : ''}" data-action="fav" aria-label="Favorite ${escapeHtml(track.title)}" title="Like">
              <span class="material-icons-round" style="font-size: 1.05rem;">${isFav ? 'favorite' : 'favorite_border'}</span>
            </button>
            <button type="button" class="action-icon-btn" data-action="queue" aria-label="Add ${escapeHtml(track.title)} to queue" title="Add to Queue">
              <span class="material-icons-round" style="font-size: 1.05rem;">playlist_add</span>
            </button>
            <button type="button" class="action-icon-btn" data-action="playlist" aria-label="Add ${escapeHtml(track.title)} to playlist" title="Add to Playlist">
              <span class="material-icons-round" style="font-size: 1.05rem;">library_add</span>
            </button>
            ${options.playlistId ? `<button type="button" class="action-icon-btn" data-action="remove-pl" aria-label="Remove from playlist" title="Remove"><span class="material-icons-round" style="font-size: 1.05rem; color: var(--danger);">remove_circle_outline</span></button>` : ''}
          </div>
        </div>
      </article>
    `;
  }

  function renderSongs() {
    const container = $('songs-container');
    if (!container) return;
    const list = getFilteredSongs();
    container.className = state.layout === 'list' ? 'songs-list' : 'songs-grid';
    if ($('tracks-summary')) $('tracks-summary').textContent = `Showing ${list.length} of ${SONGS.length} tracks`;
    if (!list.length) {
      container.innerHTML = `<div class="empty-state"><p>No matching songs found for "${escapeHtml(searchQuery)}".</p></div>`;
      return;
    }
    container.innerHTML = list.map((t) => createSongCardHTML(t)).join('');
  }

  function renderQuickPicks() {
    const grid = $('quick-picks-grid');
    if (!grid) return;
    const picks = [SONGS[0], SONGS[9], SONGS[15], SONGS[20], SONGS[32], SONGS[51]].filter(Boolean);
    grid.innerHTML = picks.map((t) => `
      <button type="button" class="quick-pick-card" data-quick-id="${t.id}">
        <div class="track-art" style="width: 44px; height: 44px; background: ${t.gradient};">
          <span class="material-icons-round">music_note</span>
        </div>
        <div class="track-meta">
          <p class="track-title" style="font-size: 0.82rem;">${escapeHtml(t.title)}</p>
          <p class="track-artist" style="font-size: 0.7rem;">${escapeHtml(t.movie)}</p>
        </div>
      </button>
    `).join('');
  }

  const SMART_MIXES = [
    { id: 'specials', title: 'AK AKASH Specials 💖', sub: 'Sung by creator AK AKASH', icon: 'mic', grad: 'linear-gradient(135deg, #f43f5e, #ec4899)', filter: (s) => s.special },
    { id: 'anirudh', title: 'Anirudh Hits', sub: 'High-energy & romantic', icon: 'bolt', grad: 'linear-gradient(135deg, #ec4899, #f43f5e)', filter: (s) => s.artist.toLowerCase().includes('anirudh') },
    { id: 'sidsriram', title: 'Sid Sriram Soul', sub: 'Deep soulful melodies', icon: 'spa', grad: 'linear-gradient(135deg, #c084fc, #ec4899)', filter: (s) => s.artist.toLowerCase().includes('sid sriram') },
    { id: 'romantic', title: 'Bow’s Romantics', sub: 'Sweet love anthems', icon: 'favorite', grad: 'linear-gradient(135deg, #fb7185, #f59e0b)', filter: (s) => s.genre === 'Romantic' || s.genre === 'Melody' },
    { id: 'folk', title: 'Folk & Vibe', sub: 'Upbeat Tamil grooves', icon: 'celebration', grad: 'linear-gradient(135deg, #db2777, #a855f7)', filter: (s) => s.genre === 'Folk' || s.genre === 'Vibe' }
  ];

  function renderSmartMixes() {
    const box = $('smart-mixes-carousel');
    if (!box) return;
    box.innerHTML = SMART_MIXES.map((m) => `
      <button type="button" class="mix-card" data-mix-id="${m.id}">
        <div class="mix-art" style="background: ${m.grad};"><span class="material-icons-round">${m.icon}</span></div>
        <p class="track-title">${escapeHtml(m.title)}</p>
        <p class="track-artist">${escapeHtml(m.sub)}</p>
      </button>
    `).join('');
  }

  function renderGenreChips() {
    const box = $('genre-chips');
    if (!box) return;
    const genres = ['All', ...new Set(SONGS.map((s) => s.genre))];
    box.innerHTML = genres.map((g) => `<button type="button" class="genre-chip" data-genre="${escapeHtml(g)}" aria-pressed="${activeGenre === g}">${escapeHtml(g)}</button>`).join('');
  }

  function renderCounts() {
    if ($('count-library')) $('count-library').textContent = SONGS.length;
    if ($('count-favorites')) $('count-favorites').textContent = state.favorites.length;
    if ($('count-recent')) $('count-recent').textContent = state.recent.length;
    renderSidebarPlaylists();
  }

  function renderSidebarPlaylists() {
    const box = $('sidebar-playlists');
    if (!box) return;
    if (!state.playlists.length) {
      box.innerHTML = `<p style="font-size: 0.74rem; color: var(--text-muted); margin: 0.25rem 0.5rem;">No playlists yet</p>`;
      return;
    }
    box.innerHTML = state.playlists.map((pl) => `
      <button type="button" class="nav-btn" data-playlist-id="${pl.id}">
        <span class="material-icons-round">queue_music</span>
        <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(pl.name)}</span>
        <span class="nav-count">${pl.tracks.length}</span>
      </button>
    `).join('');
  }

  function switchView(viewName, collectionMeta = null) {
    activeView = viewName;
    $('view-library').hidden = viewName !== 'library';
    $('view-collection').hidden = viewName !== 'collection';
    $('view-stats').hidden = viewName !== 'stats';
    $('view-about').hidden = viewName !== 'about';

    document.querySelectorAll('.sidebar .nav-btn').forEach((btn) => {
      const v = btn.dataset.view;
      const isCurrent = (v && v === viewName && viewName !== 'collection') ||
        (viewName === 'collection' && v === collectionMeta?.type);
      if (isCurrent) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (viewName === 'collection' && collectionMeta) {
      activeCollection = collectionMeta;
      renderCollection();
    } else if (viewName === 'stats') {
      renderStats();
    }
    closeMobileSidebar();
  }

  function getCollectionTracks() {
    if (activeCollection.type === 'favorites') {
      return state.favorites.map((id) => SONGS.find((s) => s.id === id)).filter(Boolean);
    }
    if (activeCollection.type === 'recent') {
      return state.recent.map((id) => SONGS.find((s) => s.id === id)).filter(Boolean);
    }
    if (activeCollection.type === 'mix') {
      const mix = SMART_MIXES.find((m) => m.id === activeCollection.id);
      return mix ? SONGS.filter(mix.filter) : [];
    }
    if (activeCollection.type === 'playlist') {
      const pl = state.playlists.find((p) => p.id === activeCollection.id);
      return pl ? pl.tracks.map((id) => SONGS.find((s) => s.id === id)).filter(Boolean) : [];
    }
    return [];
  }

  function renderCollection() {
    const tracks = getCollectionTracks();
    const isPlaylist = activeCollection.type === 'playlist';
    $('collection-rename-btn').hidden = !isPlaylist;
    $('collection-delete-btn').hidden = !isPlaylist;

    if (activeCollection.type === 'favorites') {
      $('collection-eyebrow').textContent = 'Collection';
      $('collection-title').textContent = 'Liked Songs';
      $('collection-desc').textContent = `${tracks.length} favorite Tamil tracks`;
    } else if (activeCollection.type === 'recent') {
      $('collection-eyebrow').textContent = 'History';
      $('collection-title').textContent = 'Recently Played';
      $('collection-desc').textContent = `${tracks.length} recently played tracks`;
    } else if (activeCollection.type === 'mix') {
      const mix = SMART_MIXES.find((m) => m.id === activeCollection.id);
      $('collection-eyebrow').textContent = 'Made For Bow';
      $('collection-title').textContent = mix ? mix.title : 'Smart Mix';
      $('collection-desc').textContent = mix ? `${mix.sub} • ${tracks.length} tracks` : '';
    } else if (isPlaylist) {
      const pl = state.playlists.find((p) => p.id === activeCollection.id);
      $('collection-eyebrow').textContent = 'Playlist';
      $('collection-title').textContent = pl ? pl.name : 'Playlist';
      $('collection-desc').textContent = `${tracks.length} tracks`;
    }

    const box = $('collection-container');
    if (!tracks.length) {
      box.innerHTML = `<div class="empty-state"><p>Nothing here yet. Tap the heart or + icon on any song to add it!</p></div>`;
      return;
    }
    box.innerHTML = tracks.map((t) => createSongCardHTML(t, { playlistId: isPlaylist ? activeCollection.id : null })).join('');
  }

  function renderStats() {
    $('stat-total-tracks').textContent = SONGS.length;
    const totalPlays = Object.values(state.playCounts).reduce((a, b) => a + b, 0);
    $('stat-total-plays').textContent = totalPlays;
    $('stat-listen-time').textContent = `${Math.floor((state.listenSeconds || 0) / 60)}m`;
    $('stat-favorites').textContent = state.favorites.length;
    $('stat-playlists').textContent = state.playlists.length;

    const top = [...SONGS]
      .filter((s) => (state.playCounts[s.id] || 0) > 0)
      .sort((a, b) => (state.playCounts[b.id] || 0) - (state.playCounts[a.id] || 0))
      .slice(0, 10);

    const box = $('top-tracks-container');
    box.innerHTML = top.length
      ? top.map((t) => createSongCardHTML(t)).join('')
      : `<div class="empty-state"><p>Play some songs to see Bow's top tracks here!</p></div>`;
  }

  function renderQueue() {
    const list = $('queue-list');
    if ($('queue-count')) $('queue-count').textContent = currentQueue.length;
    if (!list) return;
    if (!currentQueue.length) {
      list.innerHTML = `<div class="empty-state" style="padding: 1.5rem 0.5rem;"><p>Queue is empty. Tap + on any song to add it to Up Next.</p></div>`;
      return;
    }
    list.innerHTML = currentQueue.map((id, idx) => {
      const t = SONGS.find((s) => s.id === id);
      if (!t) return '';
      return `
        <div class="queue-item">
          <div class="track-art" style="width: 36px; height: 36px; background: ${t.gradient};"><span class="material-icons-round" style="font-size: 1rem;">music_note</span></div>
          <div class="track-meta">
            <p class="track-title" style="font-size: 0.8rem;">${escapeHtml(t.title)}</p>
            <p class="track-artist" style="font-size: 0.68rem;">${escapeHtml(t.artist)}</p>
          </div>
          <button type="button" class="icon-btn-sm" data-q-remove="${idx}" aria-label="Remove from queue"><span class="material-icons-round" style="font-size: 1rem;">close</span></button>
        </div>
      `;
    }).join('');
  }

  // =========================================================================
  // Actions: Favorites, Playlists, Quote Card, A-B Loop, Timers
  // =========================================================================
  function toggleFavorite(id) {
    if (state.favorites.includes(id)) {
      state.favorites = state.favorites.filter((x) => x !== id);
      showToast('Removed from Liked Songs');
    } else {
      state.favorites.unshift(id);
      showToast('Added to Liked Songs 💖');
    }
    saveState();
    renderCounts();
    renderSongs();
    if (activeView === 'collection') renderCollection();
    if (currentTrackIndex >= 0 && SONGS[currentTrackIndex].id === id) {
      updateNowPlayingUI(SONGS[currentTrackIndex]);
    }
  }

  function updateABUI() {
    const lbl = $('ab-status');
    if (!lbl) return;
    if (abA !== null && abB !== null) lbl.textContent = `${formatTime(abA)} – ${formatTime(abB)}`;
    else if (abA !== null) lbl.textContent = `A: ${formatTime(abA)}`;
    else lbl.textContent = 'Off';
  }

  function drawQuoteCard() {
    const canvas = $('quote-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const track = currentTrackIndex >= 0 ? SONGS[currentTrackIndex] : SONGS[0];
    const quoteText = $('quote-custom-input').value.trim() ||
      (activeLyricIdx >= 0 && parsedLyrics[activeLyricIdx] ? displayLyricText(parsedLyrics[activeLyricIdx].text) : `${track.title} — ${track.movie}`);

    const grad = ctx.createLinearGradient(0, 0, 800, 1000);
    grad.addColorStop(0, '#fbcfe8');
    grad.addColorStop(0.5, '#f472b6');
    grad.addColorStop(1, '#db2777');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 800, 1000);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.roundRect(64, 140, 672, 720, 36);
    ctx.fill();

    ctx.fillStyle = '#db2777';
    ctx.font = 'bold 28px Inter, sans-serif';
    ctx.fillText("BOW'S SONG CENTRE 💖", 112, 220);

    ctx.fillStyle = '#4a154b';
    ctx.font = 'bold 42px Inter, sans-serif';
    const words = quoteText.split(/\s+/);
    let line = '';
    let y = 340;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 560) {
        ctx.fillText(line, 112, y);
        line = w;
        y += 58;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 112, y);

    ctx.fillStyle = '#831843';
    ctx.font = 'bold 30px Inter, sans-serif';
    ctx.fillText(track.title, 112, 730);
    ctx.font = '24px Inter, sans-serif';
    ctx.fillText(`${track.artist} • ${track.movie}`, 112, 772);
    ctx.fillStyle = '#9d4e76';
    ctx.font = '20px Inter, sans-serif';
    ctx.fillText('Created with love by AK AKASH ❤️', 112, 822);
  }

  function openQuoteDialog() {
    const track = currentTrackIndex >= 0 ? SONGS[currentTrackIndex] : SONGS[0];
    const defaultLine = activeLyricIdx >= 0 && parsedLyrics[activeLyricIdx]
      ? displayLyricText(parsedLyrics[activeLyricIdx].text)
      : `Listening to ${track.title} (${track.movie})`;
    $('quote-custom-input').value = defaultLine;
    drawQuoteCard();
    $('quote-dialog').showModal();
  }

  function openAddToPlaylist(trackId) {
    atpTrackId = trackId;
    const list = $('atp-list');
    if (!state.playlists.length) {
      list.innerHTML = `<p style="color: var(--text-muted); font-size: 0.85rem;">No playlists yet. Click "New Playlist" below!</p>`;
    } else {
      list.innerHTML = state.playlists.map((pl) => {
        const has = pl.tracks.includes(trackId);
        return `
          <button type="button" class="popover-item" data-atp-pl="${pl.id}" style="display: flex; justify-content: space-between; align-items: center;">
            <span>${escapeHtml(pl.name)}</span>
            <span class="material-icons-round" style="font-size: 1.1rem; color: var(--accent);">${has ? 'check_circle' : 'add_circle_outline'}</span>
          </button>
        `;
      }).join('');
    }
    $('add-to-playlist-dialog').showModal();
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================
  function wireEvents() {
    // Theme swatches
    document.querySelectorAll('.theme-swatch').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themePick));
    });

    // Sidebar nav
    document.querySelector('.sidebar').addEventListener('click', (e) => {
      const navBtn = e.target.closest('.nav-btn');
      if (!navBtn) return;
      if (navBtn.dataset.playlistId) {
        switchView('collection', { type: 'playlist', id: navBtn.dataset.playlistId });
        return;
      }
      const v = navBtn.dataset.view;
      if (v === 'favorites' || v === 'recent') switchView('collection', { type: v });
      else if (v) switchView(v);
    });

    // Mobile sidebar drawer
    $('open-sidebar-btn').addEventListener('click', () => {
      $('sidebar').classList.add('is-open');
      $('close-sidebar-btn').style.display = 'inline-grid';
    });
    $('close-sidebar-btn').addEventListener('click', closeMobileSidebar);

    // Right studio panel
    $('toggle-panel-btn').addEventListener('click', () => {
      setPanelOpen(!$('app-shell').classList.contains('panel-open'));
    });
    $('close-panel-btn').addEventListener('click', () => setPanelOpen(false));
    $('panel-backdrop').addEventListener('click', () => setPanelOpen(false));

    // Studio panel tabs
    document.querySelectorAll('.panel-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.panel;
        document.querySelectorAll('.panel-tab').forEach((t) => t.setAttribute('aria-selected', t === tab ? 'true' : 'false'));
        ['lyrics', 'queue', 'eq', 'focus'].forEach((p) => {
          $(`panel-${p}`).hidden = p !== target;
        });
      });
    });

    // Mobile Bottom Nav (Home, Search, Liked, Studio)
    document.querySelectorAll('.mbn-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mbn-btn').forEach((b) => b.removeAttribute('aria-current'));
        btn.setAttribute('aria-current', 'page');
        const tab = btn.dataset.mbn;
        if (tab === 'home') {
          setPanelOpen(false);
          switchView('library');
        } else if (tab === 'search') {
          setPanelOpen(false);
          switchView('library');
          $('search-input').focus();
        } else if (tab === 'liked') {
          setPanelOpen(false);
          switchView('collection', { type: 'favorites' });
        } else if (tab === 'studio') {
          setPanelOpen(true);
        }
      });
    });

    // Search, Genre, Sort, Layout (debounced search for smooth mobile typing)
    let searchDebounce = null;
    $('search-input').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        if (activeView !== 'library') switchView('library');
        renderSongs();
      }, 80);
    });
    $('genre-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.genre-chip');
      if (!chip) return;
      activeGenre = chip.dataset.genre;
      renderGenreChips();
      renderSongs();
    });
    $('sort-select').addEventListener('change', (e) => {
      sortMode = e.target.value;
      renderSongs();
    });
    $('layout-toggle-btn').addEventListener('click', () => {
      state.layout = state.layout === 'grid' ? 'list' : 'grid';
      $('layout-toggle-icon').textContent = state.layout === 'grid' ? 'view_list' : 'grid_view';
      saveState();
      renderSongs();
    });

    // Hero buttons
    $('hero-play-btn').addEventListener('click', () => playTrackAtIndex(0));
    $('hero-shuffle-btn').addEventListener('click', () => {
      state.shuffle = true;
      $('shuffle-btn').setAttribute('aria-pressed', 'true');
      $('zen-shuffle-btn').setAttribute('aria-pressed', 'true');
      saveState();
      playTrackAtIndex(Math.floor(Math.random() * SONGS.length));
    });
    $('hero-surprise-btn').addEventListener('click', () => {
      const idx = Math.floor(Math.random() * SONGS.length);
      showToast(`Surprise for Bow: ${SONGS[idx].title} 💖`);
      playTrackAtIndex(idx);
    });
    $('hero-lyrics-btn').addEventListener('click', () => {
      setPanelOpen(true);
      $('tab-lyrics').click();
    });
    $('hero-quote-btn').addEventListener('click', openQuoteDialog);

    // Special Feature Dialog buttons
    document.querySelectorAll('[data-special-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.specialPlay);
        $('special-dialog')?.close();
        playTrackById(id);
      });
    });

    // Quick Picks & Smart Mixes
    $('quick-picks-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-quick-id]');
      if (card) playTrackById(Number(card.dataset.quickId));
    });
    $('smart-mixes-carousel').addEventListener('click', (e) => {
      const card = e.target.closest('[data-mix-id]');
      if (card) switchView('collection', { type: 'mix', id: card.dataset.mixId });
    });

    // Song Card Delegated Actions (Library + Collection + Stats)
    ['songs-container', 'collection-container', 'top-tracks-container'].forEach((cid) => {
      const el = $(cid);
      if (!el) return;
      el.addEventListener('click', (e) => {
        const card = e.target.closest('.song-card');
        if (!card) return;
        const id = Number(card.dataset.songId);
        const actionBtn = e.target.closest('[data-action]');
        const action = actionBtn ? actionBtn.dataset.action : 'play';
        if (action === 'play') playTrackById(id);
        else if (action === 'fav') toggleFavorite(id);
        else if (action === 'queue') {
          currentQueue.push(id);
          renderQueue();
          showToast('Added to Up Next queue');
        } else if (action === 'playlist') openAddToPlaylist(id);
        else if (action === 'remove-pl') {
          const pl = state.playlists.find((p) => p.id === activeCollection.id);
          if (pl) {
            pl.tracks = pl.tracks.filter((x) => x !== id);
            saveState();
            renderCounts();
            renderCollection();
          }
        }
      });
    });

    // Player Bar & Zen Transport
    $('play-btn').addEventListener('click', togglePlayPause);
    $('zen-play-btn').addEventListener('click', togglePlayPause);
    $('next-btn').addEventListener('click', playNext);
    $('zen-next-btn').addEventListener('click', playNext);
    $('prev-btn').addEventListener('click', playPrev);
    $('zen-prev-btn').addEventListener('click', playPrev);

    // Tap floating mini-player info on mobile to open Zen Mode
    document.querySelector('.player-now').addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      $('zen-dialog').showModal();
    });
    $('open-zen-btn').addEventListener('click', () => $('zen-dialog').showModal());

    // Shuffle & Repeat
    const toggleShuffle = () => {
      state.shuffle = !state.shuffle;
      $('shuffle-btn').setAttribute('aria-pressed', state.shuffle);
      $('zen-shuffle-btn').setAttribute('aria-pressed', state.shuffle);
      saveState();
      showToast(state.shuffle ? 'Shuffle On' : 'Shuffle Off');
    };
    $('shuffle-btn').addEventListener('click', toggleShuffle);
    $('zen-shuffle-btn').addEventListener('click', toggleShuffle);

    const cycleRepeat = () => {
      const order = ['off', 'all', 'one'];
      state.repeat = order[(order.indexOf(state.repeat) + 1) % 3];
      const icon = state.repeat === 'one' ? 'repeat_one' : 'repeat';
      $('repeat-icon').textContent = icon;
      $('zen-repeat-icon').textContent = icon;
      $('repeat-btn').setAttribute('aria-pressed', state.repeat !== 'off');
      $('zen-repeat-btn').setAttribute('aria-pressed', state.repeat !== 'off');
      saveState();
      showToast(`Repeat: ${state.repeat}`);
    };
    $('repeat-btn').addEventListener('click', cycleRepeat);
    $('zen-repeat-btn').addEventListener('click', cycleRepeat);

    // Favorite current
    const favCurrent = () => {
      if (currentTrackIndex >= 0) toggleFavorite(SONGS[currentTrackIndex].id);
    };
    $('footer-fav-btn').addEventListener('click', favCurrent);
    $('zen-fav-btn').addEventListener('click', favCurrent);

    // Seek & Volume
    const handleSeek = (e) => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      audio.currentTime = (Number(e.target.value) / 100) * audio.duration;
    };
    $('seek-slider').addEventListener('input', handleSeek);
    $('zen-seek-slider').addEventListener('input', handleSeek);

    $('volume-slider').addEventListener('input', (e) => {
      state.volume = Number(e.target.value) / 100;
      audio.volume = state.volume;
      $('mute-icon').textContent = state.volume === 0 ? 'volume_off' : 'volume_up';
      saveState();
    });
    $('mute-btn').addEventListener('click', () => {
      audio.muted = !audio.muted;
      $('mute-icon').textContent = audio.muted ? 'volume_off' : 'volume_up';
    });

    // Quick Lyrics / Queue / Info
    $('quick-lyrics-btn').addEventListener('click', () => { setPanelOpen(true); $('tab-lyrics').click(); });
    $('quick-queue-btn').addEventListener('click', () => { setPanelOpen(true); $('tab-queue').click(); });
    $('zen-open-queue').addEventListener('click', () => { $('zen-dialog').close(); setPanelOpen(true); $('tab-queue').click(); });
    $('zen-open-eq').addEventListener('click', () => { $('zen-dialog').close(); setPanelOpen(true); $('tab-eq').click(); });
    $('zen-open-focus').addEventListener('click', () => { $('zen-dialog').close(); setPanelOpen(true); $('tab-focus').click(); });
    $('zen-open-quote').addEventListener('click', () => { $('zen-dialog').close(); openQuoteDialog(); });
    $('zen-quote-chip').addEventListener('click', () => { $('zen-dialog').close(); openQuoteDialog(); });

    const openTrackInfo = () => {
      const t = currentTrackIndex >= 0 ? SONGS[currentTrackIndex] : SONGS[0];
      $('info-dialog-body').innerHTML = `
        <p><strong>Title:</strong> ${escapeHtml(t.title)}</p>
        <p><strong>Singer(s):</strong> ${escapeHtml(t.artist)}</p>
        <p><strong>Movie / Album:</strong> ${escapeHtml(t.movie)}</p>
        <p><strong>Genre:</strong> ${escapeHtml(t.genre)}</p>
        <p><strong>File:</strong> <code>${escapeHtml(t.file)}</code></p>
      `;
      $('info-dialog').showModal();
    };
    $('footer-info-btn').addEventListener('click', openTrackInfo);
    $('zen-info-btn').addEventListener('click', openTrackInfo);
    $('info-copy-btn').addEventListener('click', () => {
      navigator.clipboard?.writeText($('info-dialog-body').innerText).then(() => showToast('Track info copied'));
    });

    // Visualizer Mode
    document.querySelectorAll('[data-viz]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.vizMode = btn.dataset.viz;
        document.querySelectorAll('[data-viz]').forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
        saveState();
      });
    });

    // Tanglish Toggle
    const toggleTanglish = () => {
      state.tanglish = !state.tanglish;
      saveState();
      syncTanglishButtons();
      renderLyrics();
      showToast(state.tanglish ? 'Lyrics: Tanglish' : 'Lyrics: Original Tamil');
    };
    $('tanglish-toggle-btn').addEventListener('click', toggleTanglish);
    $('zen-tanglish-btn').addEventListener('click', toggleTanglish);

    // Lyrics Controls
    $('lyrics-smaller-btn').addEventListener('click', () => {
      state.lyricsSize = Math.max(0.75, state.lyricsSize - 0.08);
      saveState();
      renderLyrics();
    });
    $('lyrics-larger-btn').addEventListener('click', () => {
      state.lyricsSize = Math.min(1.45, state.lyricsSize + 0.08);
      saveState();
      renderLyrics();
    });
    $('lyrics-offset-minus').addEventListener('click', () => { lyricsOffset -= 1; updateOffsetLabel(); });
    $('lyrics-offset-plus').addEventListener('click', () => { lyricsOffset += 1; updateOffsetLabel(); });
    $('lyrics-quote-btn').addEventListener('click', openQuoteDialog);
    $('lyrics-copy-btn').addEventListener('click', () => {
      const txt = parsedLyrics.map((l) => displayLyricText(l.text)).join('\n');
      if (txt) navigator.clipboard?.writeText(txt).then(() => showToast('Lyrics copied'));
    });

    // Click lyric line to seek
    [$('lyrics-content'), $('zen-lyrics')].forEach((box) => {
      box.addEventListener('click', (e) => {
        const line = e.target.closest('.lyric-line');
        if (!line) return;
        const item = parsedLyrics[Number(line.dataset.lidx)];
        if (item && item.time !== null && Number.isFinite(audio.duration)) {
          audio.currentTime = Math.max(0, item.time - lyricsOffset);
        }
      });
    });

    // Custom Lyrics Dialog & .lrc File Import
    $('lyrics-edit-btn').addEventListener('click', () => {
      if (currentTrackIndex < 0) return showToast('Play a song first');
      editingLyricsTrackId = SONGS[currentTrackIndex].id;
      $('lyrics-textarea').value = state.customLyrics[editingLyricsTrackId] || '';
      $('lyrics-dialog').showModal();
    });
    $('lyrics-file-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { $('lyrics-textarea').value = String(reader.result || ''); };
      reader.readAsText(file);
    });
    $('lyrics-save-custom-btn').addEventListener('click', () => {
      if (!editingLyricsTrackId) return;
      const val = $('lyrics-textarea').value.trim();
      if (val) state.customLyrics[editingLyricsTrackId] = val;
      else delete state.customLyrics[editingLyricsTrackId];
      saveState();
      $('lyrics-dialog').close();
      fetchLyricsForTrack(SONGS[currentTrackIndex]);
      showToast('Custom lyrics saved');
    });
    $('lyrics-clear-custom-btn').addEventListener('click', () => {
      if (!editingLyricsTrackId) return;
      delete state.customLyrics[editingLyricsTrackId];
      saveState();
      $('lyrics-dialog').close();
      fetchLyricsForTrack(SONGS[currentTrackIndex]);
      showToast('Custom lyrics removed');
    });

    // Quote Card
    $('quote-custom-input').addEventListener('input', drawQuoteCard);
    $('quote-copy-btn').addEventListener('click', () => {
      navigator.clipboard?.writeText($('quote-custom-input').value).then(() => showToast('Quote copied'));
    });
    $('quote-download-btn').addEventListener('click', () => {
      const a = document.createElement('a');
      a.download = 'bows-song-quote.png';
      a.href = $('quote-canvas').toDataURL('image/png');
      a.click();
    });

    // Queue
    $('clear-queue-btn').addEventListener('click', () => { currentQueue = []; renderQueue(); });
    $('queue-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-q-remove]');
      if (btn) {
        currentQueue.splice(Number(btn.dataset.qRemove), 1);
        renderQueue();
      }
    });

    // EQ & Speed & A-B Loop
    document.querySelectorAll('.eq-slider-vertical').forEach((sl) => {
      sl.addEventListener('input', (e) => {
        const idx = Number(e.target.dataset.band);
        const val = Number(e.target.value);
        state.eq[idx] = val;
        $(`eq-val-${idx}`).textContent = `${val > 0 ? '+' : ''}${val}dB`;
        if (val !== 0) ensureAudioContext(true);
        if (eqFilters[idx]) eqFilters[idx].gain.value = val;
        saveState();
      });
    });
    document.querySelectorAll('[data-eq-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vals = EQ_PRESETS[btn.dataset.eqPreset] || EQ_PRESETS.flat;
        state.eq = [...vals];
        if (vals.some((v) => v !== 0)) ensureAudioContext(true);
        vals.forEach((v, i) => {
          const sl = document.querySelector(`.eq-slider-vertical[data-band="${i}"]`);
          if (sl) sl.value = v;
          if ($(`eq-val-${i}`)) $(`eq-val-${i}`).textContent = `${v > 0 ? '+' : ''}${v}dB`;
          if (eqFilters[i]) eqFilters[i].gain.value = v;
        });
        saveState();
        showToast(`EQ: ${btn.textContent}`);
      });
    });
    $('eq-reset-btn').addEventListener('click', () => {
      document.querySelector('[data-eq-preset="flat"]').click();
    });

    $('speed-slider').addEventListener('input', (e) => {
      state.speed = Number(e.target.value);
      audio.playbackRate = state.speed;
      $('speed-label').textContent = `${state.speed.toFixed(2)}x`;
      saveState();
    });
    document.querySelectorAll('[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.speed = Number(btn.dataset.speed);
        audio.playbackRate = state.speed;
        $('speed-slider').value = state.speed;
        $('speed-label').textContent = `${state.speed.toFixed(2)}x`;
        saveState();
      });
    });

    $('ab-set-a').addEventListener('click', () => { abA = audio.currentTime; updateABUI(); });
    $('ab-set-b').addEventListener('click', () => {
      if (abA === null) abA = 0;
      abB = audio.currentTime;
      if (abB <= abA) abB = abA + 2;
      updateABUI();
    });
    $('ab-clear').addEventListener('click', () => { abA = null; abB = null; updateABUI(); });

    // Ambient Mixer
    document.querySelectorAll('[data-ambient]').forEach((sl) => {
      sl.addEventListener('input', (e) => {
        const type = e.target.dataset.ambient;
        const val = Number(e.target.value);
        $(`amb-${type}-val`).textContent = `${val}%`;
        setAmbientLevel(type, val);
      });
    });

    // Pomodoro
    const updatePomoUI = () => {
      $('pomo-time').textContent = formatTime(pomoSeconds);
      $('pomo-phase').textContent = pomoMode === 'focus' ? 'Deep Work Pomodoro' : 'Relaxing Break';
    };
    $('pomo-start-btn').addEventListener('click', () => {
      if (pomoInterval) {
        clearInterval(pomoInterval);
        pomoInterval = null;
        $('pomo-start-btn').textContent = 'Start';
      } else {
        $('pomo-start-btn').textContent = 'Pause';
        pomoInterval = setInterval(() => {
          pomoSeconds--;
          if (pomoSeconds <= 0) {
            clearInterval(pomoInterval);
            pomoInterval = null;
            $('pomo-start-btn').textContent = 'Start';
            showToast(pomoMode === 'focus' ? 'Focus session complete! 💖' : 'Break finished!');
            pomoSeconds = (pomoMode === 'focus' ? 25 : 5) * 60;
          }
          updatePomoUI();
        }, 1000);
      }
    });
    $('pomo-reset-btn').addEventListener('click', () => {
      clearInterval(pomoInterval);
      pomoInterval = null;
      $('pomo-start-btn').textContent = 'Start';
      pomoSeconds = (pomoMode === 'focus' ? 25 : 5) * 60;
      updatePomoUI();
    });
    $('pomo-mode-btn').addEventListener('click', () => {
      pomoMode = pomoMode === 'focus' ? 'break' : 'focus';
      $('pomo-mode-btn').textContent = pomoMode === 'focus' ? 'Break' : 'Focus';
      $('pomo-reset-btn').click();
    });

    // Sleep Timer
    document.querySelectorAll('[data-sleep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mins = Number(btn.dataset.sleep);
        clearTimeout(sleepTimeout);
        clearInterval(sleepInterval);
        $('sleep-popover').hidePopover?.();
        if (mins <= 0) {
          $('sleep-label').textContent = 'Off';
          showToast('Sleep timer off');
          return;
        }
        sleepEndTime = Date.now() + mins * 60000;
        $('sleep-label').textContent = `${mins}m`;
        sleepInterval = setInterval(() => {
          const rem = Math.max(0, Math.ceil((sleepEndTime - Date.now()) / 60000));
          $('sleep-label').textContent = rem > 0 ? `${rem}m` : 'Off';
        }, 15000);
        sleepTimeout = setTimeout(() => {
          audio.pause();
          clearInterval(sleepInterval);
          $('sleep-label').textContent = 'Off';
          showToast('Sleep timer paused playback 🌙');
        }, mins * 60000);
        showToast(`Sleep timer set for ${mins} min`);
      });
    });

    // Playlists
    $('new-playlist-btn').addEventListener('click', () => {
      editingPlaylistId = null;
      $('playlist-dialog-title').textContent = 'Create Playlist';
      $('playlist-name-input').value = '';
      $('playlist-dialog').showModal();
    });
    $('atp-create-new').addEventListener('click', () => {
      $('add-to-playlist-dialog').close();
      $('new-playlist-btn').click();
    });
    $('playlist-form').addEventListener('submit', (e) => {
      const submitter = e.submitter;
      if (submitter && submitter.value === 'cancel') return;
      const name = $('playlist-name-input').value.trim();
      if (!name) return;
      if (editingPlaylistId) {
        const pl = state.playlists.find((p) => p.id === editingPlaylistId);
        if (pl) pl.name = name;
      } else {
        state.playlists.push({ id: `pl_${Date.now()}`, name, tracks: [] });
      }
      saveState();
      renderCounts();
      if (activeView === 'collection') renderCollection();
    });
    $('atp-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-atp-pl]');
      if (!btn || !atpTrackId) return;
      const pl = state.playlists.find((p) => p.id === btn.dataset.atpPl);
      if (!pl) return;
      if (pl.tracks.includes(atpTrackId)) pl.tracks = pl.tracks.filter((x) => x !== atpTrackId);
      else pl.tracks.push(atpTrackId);
      saveState();
      renderCounts();
      openAddToPlaylist(atpTrackId);
    });
    $('collection-play-btn').addEventListener('click', () => {
      const tracks = getCollectionTracks();
      if (tracks.length) playTrackById(tracks[0].id);
    });
    $('collection-rename-btn').addEventListener('click', () => {
      const pl = state.playlists.find((p) => p.id === activeCollection.id);
      if (!pl) return;
      editingPlaylistId = pl.id;
      $('playlist-dialog-title').textContent = 'Rename Playlist';
      $('playlist-name-input').value = pl.name;
      $('playlist-dialog').showModal();
    });
    $('collection-delete-btn').addEventListener('click', () => {
      state.playlists = state.playlists.filter((p) => p.id !== activeCollection.id);
      saveState();
      renderCounts();
      switchView('library');
      showToast('Playlist deleted');
    });

    // Stats Backup & On-Demand Track Check
    $('export-data-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'bows-song-centre-backup.json';
      a.click();
    });
    $('import-data-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(String(reader.result));
          state = { ...defaultState, ...imported, themeVersion: THEME_VERSION };
          saveState();
          applyTheme(state.theme);
          renderCounts();
          renderStats();
          showToast('Backup imported!');
        } catch {
          showToast('Invalid JSON backup file');
        }
      };
      reader.readAsText(file);
    });
    $('verify-all-btn').addEventListener('click', async () => {
      const report = $('verify-report');
      report.hidden = false;
      report.textContent = `Checking ${SONGS.length} tracks...`;
      let ok = 0;
      const missing = [];
      for (const s of SONGS) {
        try {
          const r = await fetch(s.src, { method: 'HEAD' });
          if (r.ok) ok++;
          else missing.push(s.file);
        } catch {
          missing.push(s.file);
        }
      }
      report.innerHTML = missing.length
        ? `<p style="color: var(--danger);">Verified ${ok}/${SONGS.length}. Missing: ${escapeHtml(missing.join(', '))}</p>`
        : `<p style="color: var(--success); font-weight: 700;">All ${ok}/${SONGS.length} tracks verified and ready! 💖</p>`;
    });

    // Shortcuts Dialog
    $('open-shortcuts-btn').addEventListener('click', () => $('shortcuts-dialog').showModal());

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea, select')) return;
      if (e.key === ' ') { e.preventDefault(); togglePlayPause(); }
      else if (e.key === 'ArrowRight' && e.shiftKey) playNext();
      else if (e.key === 'ArrowLeft' && e.shiftKey) playPrev();
      else if (e.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 5);
      else if (e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
      else if (e.key === 'm' || e.key === 'M') $('mute-btn').click();
      else if (e.key === 's' || e.key === 'S') $('shuffle-btn').click();
      else if (e.key === 'r' || e.key === 'R') $('repeat-btn').click();
      else if (e.key === 'h' || e.key === 'H') favCurrent();
      else if (e.key === 'l' || e.key === 'L') $('quick-lyrics-btn').click();
      else if (e.key === 'q' || e.key === 'Q') $('quick-queue-btn').click();
      else if (e.key === 'f' || e.key === 'F') $('zen-dialog').showModal();
      else if (e.key === '/') { e.preventDefault(); $('search-input').focus(); }
      else if (e.key === '?') $('shortcuts-dialog').showModal();
    });

    // Audio Element Events (fast start, buffering indicator, silent recovery)
    const setBuffering = (isBuffering) => {
      const icon = isBuffering ? 'hourglass_top' : (!audio.paused && !audio.ended ? 'pause' : 'play_arrow');
      if ($('play-icon')) $('play-icon').textContent = icon;
      if ($('zen-play-icon')) $('zen-play-icon').textContent = icon;
    };
    audio.addEventListener('loadstart', () => setBuffering(true));
    audio.addEventListener('waiting', () => setBuffering(true));
    audio.addEventListener('canplay', () => setBuffering(false));
    audio.addEventListener('play', updatePlayStateIcons);
    audio.addEventListener('playing', () => {
      setBuffering(false);
      updatePlayStateIcons();
      if (state.eq.some((g) => g !== 0)) ensureAudioContext(true);
    });
    audio.addEventListener('pause', updatePlayStateIcons);
    audio.addEventListener('canplaythrough', () => {
      if (preloadTimer) {
        clearTimeout(preloadTimer);
        preloadTimer = null;
      }
      preloadNextSong();
    });
    audio.addEventListener('ended', () => {
      if (state.repeat === 'one') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else {
        playNext();
      }
    });
    audio.addEventListener('timeupdate', () => {
      const dur = audio.duration || 0;
      const cur = audio.currentTime || 0;
      const pct = dur > 0 ? (cur / dur) * 100 : 0;
      $('seek-slider').value = pct;
      $('zen-seek-slider').value = pct;
      $('time-current').textContent = formatTime(cur);
      $('zen-time-current').textContent = formatTime(cur);
      $('time-duration').textContent = formatTime(dur);
      $('zen-time-duration').textContent = formatTime(dur);
      if ($('mini-progress-fill')) $('mini-progress-fill').style.width = `${pct}%`;

      if (abA !== null && abB !== null && cur >= abB) {
        audio.currentTime = abA;
      }
      syncLyricsToTime(cur);

      if (!audio.paused) {
        listenTick++;
        if (listenTick >= 4) {
          listenTick = 0;
          state.listenSeconds = (state.listenSeconds || 0) + 1;
          saveState();
        }
      }
    });

    const handleTransientError = () => {
      if (currentTrackIndex < 0) return;
      if (retryCount < 2) {
        retryCount++;
        const src = SONGS[currentTrackIndex].src;
        setTimeout(() => {
          if (currentTrackIndex < 0 || SONGS[currentTrackIndex].src !== src) return;
          audio.src = src;
          audio.play().catch(() => {});
        }, 600);
      }
    };
    audio.addEventListener('error', handleTransientError);

    // Safari fallback for <dialog closedby="any">
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
        dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
      }
    }

    window.addEventListener('resize', updateDeviceMode);
  }

  // =========================================================================
  // Init
  // =========================================================================
  function init() {
    applyTheme(state.theme);
    updateDeviceMode();
    updateGreeting();
    initIntroGate();

    // Desktop starts with Studio panel open; Tablet/Mobile starts closed
    setPanelOpen(window.innerWidth > 1120);

    // Sync initial control states
    $('volume-slider').value = Math.round((state.volume ?? 0.8) * 100);
    audio.volume = state.volume ?? 0.8;
    $('speed-slider').value = state.speed || 1;
    $('speed-label').textContent = `${(state.speed || 1).toFixed(2)}x`;
    $('shuffle-btn').setAttribute('aria-pressed', state.shuffle);
    $('zen-shuffle-btn').setAttribute('aria-pressed', state.shuffle);
    $('layout-toggle-icon').textContent = state.layout === 'grid' ? 'view_list' : 'grid_view';
    syncTanglishButtons();

    state.eq.forEach((v, i) => {
      const sl = document.querySelector(`.eq-slider-vertical[data-band="${i}"]`);
      if (sl) sl.value = v;
      if ($(`eq-val-${i}`)) $(`eq-val-${i}`).textContent = `${v > 0 ? '+' : ''}${v}dB`;
    });

    renderQuickPicks();
    renderSmartMixes();
    renderGenreChips();
    renderSongs();
    renderCounts();
    renderQueue();
    wireEvents();
    startVisualizerLoop();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
