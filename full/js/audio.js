/* 菇菇远征 —— 合成音效 + 程序化 BGM（WebAudio，无外部音频文件） */
(function (root) {
  'use strict';
  var GG = root.GG = root.GG || {};
  var ctx = null, enabled = true, musicOn = true;
  var lastHit = 0, lastHurt = 0, lastSfx = {};

  function ac() {
    if (!ctx) {
      try {
        var C = root.AudioContext || root.webkitAudioContext;
        ctx = C ? new C() : null;
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    return ctx;
  }

  function tone(freq, dur, o) {
    if (!enabled) return;
    var c = ctx;
    if (!c) return;
    o = o || {};
    try {
      var t0 = c.currentTime + (o.delay || 0);
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(o.vol || 0.06, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(c.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.03);
    } catch (e) { /* ignore */ }
  }

  function sfx(name) {
    if (!enabled) return;
    var now = (root.performance ? performance.now() : Date.now());
    if (lastSfx[name] && now - lastSfx[name] < 45) return;
    lastSfx[name] = now;
    switch (name) {
      case 'lamp': tone(660, 0.12, { vol: 0.07 }); tone(990, 0.16, { vol: 0.055, delay: 0.06 }); break;
      case 'equip': tone(523, 0.09, { type: 'triangle', vol: 0.07 }); tone(659, 0.09, { type: 'triangle', vol: 0.07, delay: 0.07 }); tone(784, 0.15, { type: 'triangle', vol: 0.07, delay: 0.14 }); break;
      case 'rare': tone(659, 0.1, { type: 'triangle', vol: 0.08 }); tone(880, 0.1, { type: 'triangle', vol: 0.08, delay: 0.08 }); tone(1319, 0.28, { type: 'triangle', vol: 0.08, delay: 0.16 }); tone(1760, 0.3, { vol: 0.04, delay: 0.24 }); break;
      case 'gold': tone(880, 0.05, { type: 'square', vol: 0.026 }); tone(1175, 0.06, { type: 'square', vol: 0.022, delay: 0.05 }); break;
      case 'enh': tone(440, 0.08, { type: 'triangle', vol: 0.07 }); tone(587, 0.13, { type: 'triangle', vol: 0.07, delay: 0.07 }); break;
      case 'uplane': tone(660, 0.08, { vol: 0.07 }); tone(880, 0.1, { vol: 0.07, delay: 0.07 }); tone(1109, 0.18, { vol: 0.07, delay: 0.14 }); break;
      case 'evolve': tone(523, 0.12, { type: 'triangle', vol: 0.08 }); tone(784, 0.12, { type: 'triangle', vol: 0.08, delay: 0.1 }); tone(1047, 0.2, { type: 'triangle', vol: 0.08, delay: 0.2 }); tone(1319, 0.28, { type: 'triangle', vol: 0.07, delay: 0.3 }); break;
      case 'unlock': tone(659, 0.1, { vol: 0.07 }); tone(880, 0.1, { vol: 0.07, delay: 0.09 }); tone(1319, 0.22, { vol: 0.07, delay: 0.18 }); break;
      case 'hit': if (now - lastHit < 70) return; lastHit = now; tone(190 + Math.random() * 50, 0.05, { type: 'triangle', vol: 0.026, to: 110 }); break;
      case 'crit': if (now - lastHit < 60) return; lastHit = now; tone(780, 0.07, { type: 'square', vol: 0.03, to: 420 }); break;
      case 'skill': tone(420, 0.12, { type: 'sawtooth', vol: 0.035, to: 820 }); break;
      case 'burst': tone(120, 0.34, { type: 'sawtooth', vol: 0.075, to: 55 }); tone(520, 0.16, { type: 'triangle', vol: 0.06, to: 1040, delay: 0.03 }); tone(1040, 0.24, { type: 'triangle', vol: 0.045, delay: 0.12 }); break;
      case 'shield': tone(520, 0.14, { type: 'sine', vol: 0.05, to: 780 }); tone(1040, 0.22, { type: 'sine', vol: 0.035, delay: 0.05 }); break;
      case 'shieldHit': tone(300, 0.06, { type: 'sine', vol: 0.035, to: 220 }); break;
      case 'buff': tone(392, 0.12, { type: 'triangle', vol: 0.045, to: 587 }); tone(587, 0.14, { type: 'triangle', vol: 0.04, delay: 0.06 }); break;
      case 'burn': tone(220, 0.16, { type: 'sawtooth', vol: 0.022, to: 130 }); break;
      case 'enrage': tone(180, 0.22, { type: 'sawtooth', vol: 0.05, to: 90 }); tone(140, 0.26, { type: 'square', vol: 0.032, delay: 0.08, to: 70 }); break;
      case 'harvest': tone(587, 0.08, { type: 'triangle', vol: 0.06 }); tone(784, 0.12, { type: 'triangle', vol: 0.06, delay: 0.07 }); break;
      case 'dig': tone(140, 0.07, { type: 'square', vol: 0.035, to: 80 }); tone(200, 0.05, { type: 'triangle', vol: 0.03, delay: 0.05 }); break;
      case 'lock': tone(760, 0.05, { type: 'square', vol: 0.035 }); tone(520, 0.07, { type: 'square', vol: 0.03, delay: 0.05 }); break;
      case 'dungeon': tone(330, 0.1, { type: 'triangle', vol: 0.06 }); tone(392, 0.1, { type: 'triangle', vol: 0.06, delay: 0.09 }); tone(523, 0.16, { type: 'triangle', vol: 0.06, delay: 0.18 }); break;
      case 'hurt': if (now - lastHurt < 130) return; lastHurt = now; tone(150, 0.1, { type: 'sawtooth', vol: 0.03, to: 80 }); break;
      case 'die': tone(280, 0.36, { type: 'sawtooth', vol: 0.04, to: 70 }); break;
      case 'level': tone(523, 0.1, { type: 'triangle', vol: 0.07 }); tone(659, 0.1, { type: 'triangle', vol: 0.07, delay: 0.08 }); tone(784, 0.1, { type: 'triangle', vol: 0.07, delay: 0.16 }); tone(1047, 0.22, { type: 'triangle', vol: 0.07, delay: 0.24 }); break;
      case 'clear': [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.15, { type: 'triangle', vol: 0.07, delay: i * 0.075 }); }); break;
      case 'error': tone(180, 0.09, { type: 'square', vol: 0.03 }); tone(140, 0.1, { type: 'square', vol: 0.03, delay: 0.08 }); break;
    }
  }

  /* ================= 程序化 BGM（5 首循环曲） ================= */
  function mhz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var TRACKS = {
    /* 主界面 / 普通：C 大调 92 BPM，轻快 */
    title: { bpm: 92, base: 72, scale: [0, 2, 4, 5, 7, 9, 11, 12],
      chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
      lead: [4, -1, 7, -1, 9, 7, 4, -1, 5, -1, 7, 9, -1, 7, 4, -1, 6, -1, 9, -1, 11, 9, 6, -1, 7, 6, 4, -1, 2, -1, 0, -1],
      leadType: 'triangle', leadVol: 0.036, chordVol: 0.02, bassVol: 0.034,
      perc: ['k', null, null, null, 't', null, 't', null, 'k', null, null, null, 't', null, null, 't'] },
    /* 普通战斗：A 小调 128 BPM */
    battle: { bpm: 128, base: 69, scale: [0, 2, 3, 5, 7, 8, 10, 12],
      chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]],
      lead: [0, -1, 2, 4, -1, 4, 2, -1, 5, -1, 4, 2, 0, -1, -1, -1, 2, -1, 4, 5, -1, 5, 4, -1, 7, -1, 5, 4, 2, -1, 0, -1],
      leadType: 'square', leadVol: 0.02, chordVol: 0.014, bassVol: 0.04,
      perc: ['k', null, 't', null, 'k', null, 't', null, 'k', null, 't', 't', 'k', null, 't', null] },
    /* BOSS 战：D 小调 138 BPM，更紧张 */
    boss: { bpm: 138, base: 74, scale: [0, 2, 3, 5, 7, 8, 10, 12],
      chords: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 48, 52]],
      lead: [0, 0, -1, 2, 3, -1, 2, 0, 4, -1, 3, 2, 0, -1, -1, -1, 5, 5, -1, 4, 3, -1, 2, 0, 3, -1, 2, 0, -1, -1, 0, -1],
      leadType: 'sawtooth', leadVol: 0.022, chordVol: 0.016, bassVol: 0.045,
      perc: ['k', 't', 't', null, 'k', 't', 't', 't', 'k', 't', 't', null, 'k', 't', 'k', 't'] },
    /* 庄园 / 矿山：G 大调 84 BPM，舒缓 */
    manor: { bpm: 84, base: 79, scale: [0, 2, 4, 5, 7, 9, 11, 12],
      chords: [[55, 59, 62], [52, 55, 59], [48, 52, 55], [50, 54, 57]],
      lead: [-1, -1, 4, -1, 2, -1, 0, -1, -1, 2, -1, 4, 5, -1, 4, -1, -1, -1, 2, -1, 0, -1, -1, -1, 4, 2, 0, -1, -1, -1, -1, -1],
      leadType: 'sine', leadVol: 0.034, chordVol: 0.02, bassVol: 0.028,
      perc: [null, null, 't', null, null, null, 't', null, null, null, 't', null, null, 't', null, null] },
    /* 无尽塔：E 小调 104 BPM，推进感 */
    tower: { bpm: 104, base: 76, scale: [0, 2, 3, 5, 7, 8, 10, 12],
      chords: [[52, 55, 59], [48, 52, 55], [50, 53, 57], [47, 50, 54]],
      lead: [0, -1, 2, 3, -1, 5, 3, -1, 2, -1, 0, -1, 7, -1, 5, -1, 4, -1, 5, 7, -1, 4, 2, -1, 0, 2, -1, 3, 2, -1, 0, -1],
      leadType: 'triangle', leadVol: 0.032, chordVol: 0.016, bassVol: 0.038,
      perc: ['k', null, 't', null, null, null, 't', null, 'k', null, 't', null, null, 't', null, 't'] }
  };

  var music = { want: null, mode: null, timer: null, gain: null, step: 0, nextTime: 0, cfg: null };

  function mNote(when, midi, dur, type, vol, outGain) {
    if (!ctx) return;
    try {
      var c = ctx, osc = c.createOscillator(), g = c.createGain();
      osc.type = type; osc.frequency.setValueAtTime(mhz(midi), when);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.06, dur));
      osc.connect(g); g.connect(outGain);
      osc.start(when); osc.stop(when + Math.max(0.06, dur) + 0.05);
    } catch (e) { /* ignore */ }
  }
  function mPerc(when, kind, outGain) {
    if (!ctx) return;
    try {
      var c = ctx, osc = c.createOscillator(), g = c.createGain();
      if (kind === 'k') {
        osc.type = 'sine'; osc.frequency.setValueAtTime(130, when);
        osc.frequency.exponentialRampToValueAtTime(46, when + 0.12);
        g.gain.setValueAtTime(0.05, when); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.13);
      } else {
        osc.type = 'triangle'; osc.frequency.setValueAtTime(1900, when);
        g.gain.setValueAtTime(0.012, when); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.035);
      }
      osc.connect(g); g.connect(outGain); osc.start(when); osc.stop(when + 0.16);
    } catch (e) { /* ignore */ }
  }
  function scheduleMusic() {
    if (!ctx || !musicOn || !music.cfg || !music.gain) return;
    var cfg = music.cfg, stepDur = 60 / cfg.bpm / 2; /* 八分音符一步 */
    if (music.nextTime < ctx.currentTime - 0.5) music.nextTime = ctx.currentTime + 0.06;
    var guard = 0;
    while (music.nextTime < ctx.currentTime + 0.28 && guard++ < 12) {
      var step = music.step, when = music.nextTime, out = music.gain;
      var bar = Math.floor(step / 8) % cfg.chords.length, bs = step % 8;
      var chord = cfg.chords[bar];
      if (bs === 0) {
        for (var ci = 0; ci < chord.length; ci++) mNote(when, chord[ci], stepDur * 7.6, 'sine', cfg.chordVol, out);
        mNote(when, chord[0] - 12, stepDur * 3.4, 'triangle', cfg.bassVol, out);
      } else if (bs === 4) {
        mNote(when, chord[0] - 12, stepDur * 3.0, 'triangle', cfg.bassVol * 0.85, out);
      }
      var deg = cfg.lead[step % cfg.lead.length];
      if (deg >= 0) {
        var oct = Math.floor(deg / 8), d = deg % 8;
        mNote(when, cfg.base + cfg.scale[d] + 12 * oct, stepDur * 1.7, cfg.leadType, cfg.leadVol, out);
      }
      var p = cfg.perc[step % cfg.perc.length];
      if (p) mPerc(when, p, out);
      music.nextTime += stepDur;
      music.step++;
    }
  }
  function fadeOutGain(g, c) {
    if (!g || !c) return;
    try {
      g.gain.cancelScheduledValues(c.currentTime);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.35);
      setTimeout(function () { try { g.disconnect(); } catch (e) {} }, 600);
    } catch (e) { /* ignore */ }
  }
  function stopMusic() {
    if (music.timer) { clearInterval(music.timer); music.timer = null; }
    if (music.gain && ctx) fadeOutGain(music.gain, ctx);
    music.gain = null; music.mode = null; music.cfg = null;
  }
  function startTrack(mode) {
    var c = ctx, cfg = TRACKS[mode] || TRACKS.title;
    if (music.timer) { clearInterval(music.timer); music.timer = null; }
    if (music.gain) fadeOutGain(music.gain, c);
    music.mode = mode; music.cfg = cfg; music.step = 0;
    music.nextTime = c.currentTime + 0.08;
    try {
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.62, c.currentTime + 0.35);
      g.connect(c.destination);
      music.gain = g;
    } catch (e) { music.gain = null; return; }
    music.timer = setInterval(scheduleMusic, 80);
    scheduleMusic();
  }
  function musicMode(mode) {
    if (!TRACKS[mode]) mode = 'title';
    music.want = mode;
    if (!ctx || !musicOn) return;
    if (music.mode === mode && music.timer) return;
    startTrack(mode);
  }
  function setMusicEnabled(v) {
    musicOn = !!v;
    if (!musicOn) { stopMusic(); return; }
    if (music.want) {
      if (!ctx) ac();
      if (ctx) startTrack(music.want);
    }
  }
  function unlock() {
    ac();
    if (ctx && musicOn && music.want && !music.timer) startTrack(music.want);
  }

  GG.Audio = {
    sfx: sfx,
    setEnabled: function (v) { enabled = !!v; },
    isEnabled: function () { return enabled; },
    unlock: unlock,
    music: musicMode,
    setMusicEnabled: setMusicEnabled,
    isMusicEnabled: function () { return musicOn; },
    musicMode: function () { return music.want; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
