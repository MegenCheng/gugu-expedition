/* 菇菇远征 M4-Art —— 美术资源清单与预加载（纯 JS，无 fetch，file:// 可用）
 * 所有贴图加载失败或 URL 带 ?art=0 时，各绘制函数自动回退到原有矢量绘制。
 */
(function (root) {
  'use strict';
  var GG = root.GG = root.GG || {};
  var Art = {
    enabled: true, ready: false, started: false,
    total: 0, done: 0, failed: 0,
    imgs: {}
  };
  try {
    var q = (root.location && root.location.search) || '';
    if (/(?:\?|&)art=0(?:&|$)/.test(q)) Art.enabled = false;
  } catch (e) { /* ignore */ }

  var BASE = 'assets/art/';
  var HEROES = ['novice', 'warrior', 'berserker', 'paladin', 'mage', 'elementalist', 'arcanist', 'archer', 'ranger', 'demonhunter'];
  var ENEMIES = ['slime_green', 'slime_blue', 'slime_purple', 'bat', 'ghost', 'beetle'];
  var BOSSES = ['slimeking', 'sporeshroom', 'scorpion', 'frostyeti', 'nightmushroom', 'towerguard'];
  var PETS = ['miner', 'sprite', 'fox', 'turtle', 'thunderbird', 'star', 'oreling', 'gardener'];
  var SCENES = ['ch1_meadow', 'ch2_forest', 'ch3_dunes', 'ch4_frost', 'ch5_citadel', 'tower_corridor'];
  var FX_DIMS = {
    hit: [192, 6], crit: [224, 8], spin: [224, 8], ring: [256, 8], beam: [256, 6], meteor: [288, 10],
    rain: [192, 8], burst: [224, 8], shield: [256, 10], shieldbreak: [192, 8], burn: [128, 4], level: [256, 10]
  };

  Art.paths = {};
  HEROES.forEach(function (k) {
    Art.paths['hero_' + k] = BASE + 'hero/hero_' + k + '.webp';
    Art.paths['hero_' + k + '_attack'] = BASE + 'hero/hero_' + k + '_attack.webp';
  });
  for (var fi = 0; fi < 6; fi++) Art.paths['frame_' + fi] = BASE + 'equip/frame_' + fi + '.webp';
  ['weapon', 'helmet', 'armor', 'boots', 'necklace', 'ring'].forEach(function (k) { Art.paths['empty_' + k] = BASE + 'equip/empty_' + k + '.webp'; });
  Object.keys(FX_DIMS).forEach(function (k) { Art.paths['fx_' + k] = BASE + 'fx/fx_' + k + '.webp'; });
  ENEMIES.forEach(function (k) { Art.paths['enemy_' + k] = BASE + 'enemy/' + k + '.webp'; });
  BOSSES.forEach(function (k) { Art.paths['boss_' + k] = BASE + 'boss/boss_' + k + '.webp'; });
  PETS.forEach(function (k) { Art.paths['pet_' + k] = BASE + 'pet/pet_' + k + '.webp'; });
  SCENES.forEach(function (k) { Art.paths['scene_' + k] = BASE + 'bg/' + k + '.webp'; });
  Art.heroes = HEROES; Art.enemies = ENEMIES; Art.bosses = BOSSES; Art.pets = PETS; Art.scenes = SCENES;

  Art.avatarUrl = function (cls) { return BASE + 'avatar/avatar_' + (HEROES.indexOf(cls) >= 0 ? cls : 'novice') + '.webp'; };
  Art.skillUrl = function (key) { return BASE + 'skill/skill_' + key + '.webp'; };
  Art.runeUrl = function (key) { return BASE + 'rune/rune_' + key + '.webp'; };
  Art.logoUrl = BASE + 'brand/logo.webp';
  Art.splashUrl = BASE + 'brand/splash.webp';
  Art.frameUrl = function (rar) { return BASE + 'equip/frame_' + Math.max(0, Math.min(5, rar | 0)) + '.webp'; };
  Art.emptyUrl = function (slot) { return BASE + 'equip/empty_' + slot + '.webp'; };
  Art.equipStyle = function (item) {
    if (!item) return 't1';
    if (item.set === 1) return 'gugu';
    if (item.set === 2) return 'fire';
    if (item.set === 3) return 'thorn';
    var lv = item.ilvl || 1;
    return lv <= 15 ? 't1' : lv <= 30 ? 't2' : lv <= 45 ? 't3' : 't4';
  };
  Art.equipUrl = function (item) {
    if (!item) return '';
    return BASE + 'equip/equip_' + Art.equipStyle(item) + '_' + item.slot + '.webp';
  };
  Art.sceneForStage = function (stage) {
    stage = Math.max(1, stage || 1);
    if (stage > 100) return 'tower_corridor';
    var chap = Math.min(5, Math.ceil(stage / 20));
    return SCENES[chap - 1];
  };
  Art.bossForStage = function (stage) {
    stage = Math.max(1, stage || 1);
    if (stage > 100) return 'towerguard';
    var chap = Math.min(5, Math.ceil(stage / 20));
    return BOSSES[chap - 1];
  };

  function load(key) {
    if (!Art.enabled) return;
    if (Art.imgs[key]) return;
    var p = Art.paths[key];
    if (!p || typeof Image === 'undefined') return;
    var img = new Image();
    Art.imgs[key] = img;
    Art.total++;
    img.onload = function () { Art.done++; };
    img.onerror = function () { Art.failed++; Art.imgs[key] = null; };
    img.src = p;
  }
  Art.get = function (key) {
    if (!Art.enabled) return null;
    var img = Art.imgs[key];
    if (!img && Art.paths[key]) { load(key); img = Art.imgs[key]; }
    if (!img || !img.complete || !img.naturalWidth) return null;
    return img;
  };
  /* 以“脚底中心”为锚点绘制贴图（dw/dh 为设计坐标像素，已含 V.scale 时由调用方决定） */
  Art.drawAt = function (ctx, key, cx, groundY, dw, dh, ax, ay) {
    var img = Art.get(key);
    if (!img) return false;
    ax = ax === undefined ? 0.5 : ax; ay = ay === undefined ? 1 : ay;
    ctx.drawImage(img, cx - dw * ax, groundY - dh * ay, dw, dh);
    return true;
  };

  /* ---------- VFX 序列帧绘制（染色缓存 + 白芯叠加） ---------- */
  var fxCache = {};
  function fxTinted(kind, color) {
    var key = kind + '|' + color;
    if (fxCache[key]) return fxCache[key];
    var img = Art.get('fx_' + kind);
    if (!img || !root.document) return null;
    var cv = root.document.createElement('canvas');
    cv.width = img.naturalWidth || img.width; cv.height = img.naturalHeight || img.height;
    var cx = cv.getContext('2d');
    cx.drawImage(img, 0, 0);
    cx.globalCompositeOperation = 'source-in';
    cx.fillStyle = color || '#ffe9a8';
    cx.fillRect(0, 0, cv.width, cv.height);
    fxCache[key] = cv;
    return cv;
  }
  /* 以 (cx,cy) 为中心绘制一帧；返回是否已绘制。w/h 为绘制尺寸，p 为 0..1 进度 */
  Art.fxDraw = function (ctx, kind, color, cx, cy, w, h, p, opts) {
    var def = FX_DIMS[kind]; if (!def) return false;
    var img = Art.get('fx_' + kind); if (!img) return false;
    var tinted = fxTinted(kind, color || '#ffe9a8'); if (!tinted) return false;
    opts = opts || {};
    var sw = def[0], n = def[1];
    var fr = Math.max(0, Math.min(n - 1, Math.floor((p || 0) * n)));
    ctx.save();
    ctx.translate(cx, cy);
    if (opts.rotate) ctx.rotate(opts.rotate);
    ctx.globalAlpha = (opts.alpha === undefined ? 1 : opts.alpha) * (opts.fade === false ? 1 : Math.max(0, 1 - Math.pow(p || 0, 3) * 0.85));
    if (opts.lighter !== false) ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(tinted, fr * sw, 0, sw, sw, -w / 2, -h / 2, w, h);
    ctx.globalAlpha *= 0.62;
    ctx.drawImage(img, fr * sw, 0, sw, sw, -w / 2, -h / 2, w, h);
    ctx.restore();
    return true;
  };
  Art.fxHas = function (kind) { return !!FX_DIMS[kind] && !!Art.get('fx_' + kind); };
  Art.fxDims = FX_DIMS;

  var CORE = [];
  HEROES.forEach(function (k) { CORE.push('hero_' + k); CORE.push('hero_' + k + '_attack'); });
  Object.keys(FX_DIMS).forEach(function (k) { CORE.push('fx_' + k); });
  ENEMIES.forEach(function (k) { CORE.push('enemy_' + k); });
  BOSSES.forEach(function (k) { CORE.push('boss_' + k); });
  PETS.forEach(function (k) { CORE.push('pet_' + k); });
  SCENES.forEach(function (k) { CORE.push('scene_' + k); });
  Art.preload = function (cb) {
    if (!Art.enabled) { Art.ready = true; Art.hideBoot(true); if (cb) cb(); return; }
    if (Art.started) { if (cb) Art._cbs.push(cb); return; }
    Art.started = true; Art._cbs = cb ? [cb] : [];
    var finished = false, bootT0 = Date.now(), hid = false;
    function bootProgress() {
      var bar = root.document && root.document.getElementById('bootBar');
      if (bar) bar.style.width = Math.min(100, Math.round((Art.done + Art.failed) / Math.max(1, Art.total) * 100)) + '%';
    }
    function hideBoot(force) {
      if (hid) return; hid = true;
      var boot = root.document && root.document.getElementById('boot');
      if (!boot) return;
      var wait = force ? 0 : Math.max(0, 240 - (Date.now() - bootT0));
      setTimeout(function () {
        boot.classList.add('boot-done');
        setTimeout(function () { boot.style.display = 'none'; }, 320);
      }, wait);
    }
    Art.hideBoot = hideBoot;
    function finish() {
      if (finished) return;
      finished = true;
      Art.ready = true;
      var bar = root.document && root.document.getElementById('bootBar');
      if (bar) bar.style.width = '100%';
      hideBoot(false);
      var cbs = Art._cbs || []; Art._cbs = [];
      for (var i = 0; i < cbs.length; i++) { try { cbs[i](); } catch (e) { /* ignore */ } }
    }
    CORE.forEach(load);
    var t = setInterval(function () {
      bootProgress();
      if (Art.done + Art.failed >= Art.total) { clearInterval(t); finish(); }
    }, 35);
    /* 0.62s 内未加载完也先放行游戏（后台继续加载，未就绪贴图自动用矢量回退） */
    setTimeout(function () { clearInterval(t); hideBoot(true); }, 620);
    setTimeout(function () { clearInterval(t); finish(); }, 4200);
  };

  GG.Art = Art;
  /* 导航图标回退：美术关闭或加载失败时显示文字底色 */
  function markNavFallback() {
    if (!root.document) return;
    var list = root.document.querySelectorAll('.nav-ico');
    for (var i = 0; i < list.length; i++) list[i].classList.add('no-art');
  }
  if (!Art.enabled && root.document) {
    if (root.document.readyState === 'loading') root.addEventListener('DOMContentLoaded', markNavFallback);
    else markNavFallback();
  }
  if (root.document) {
    root.addEventListener('error', function (e) {
      var t = e && e.target;
      if (t && t.className && String(t.className).indexOf('nav-ico-img') >= 0 && t.parentNode) t.parentNode.classList.add('no-art');
    }, true);
  }
  /* 脚本位于页面底部，直接开始预加载（不阻塞首帧；未就绪时回退矢量绘制） */
  if (typeof Image !== 'undefined') {
    try { Art.preload(); } catch (e) { /* ignore */ }
  }
})(typeof window !== 'undefined' ? window : globalThis);
