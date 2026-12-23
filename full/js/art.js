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

  Art.paths = {};
  HEROES.forEach(function (k) { Art.paths['hero_' + k] = BASE + 'hero/hero_' + k + '.webp'; });
  ENEMIES.forEach(function (k) { Art.paths['enemy_' + k] = BASE + 'enemy/' + k + '.webp'; });
  BOSSES.forEach(function (k) { Art.paths['boss_' + k] = BASE + 'boss/boss_' + k + '.webp'; });
  PETS.forEach(function (k) { Art.paths['pet_' + k] = BASE + 'pet/pet_' + k + '.webp'; });
  SCENES.forEach(function (k) { Art.paths['scene_' + k] = BASE + 'bg/' + k + '.webp'; });
  Art.heroes = HEROES; Art.enemies = ENEMIES; Art.bosses = BOSSES; Art.pets = PETS; Art.scenes = SCENES;

  Art.avatarUrl = function (cls) { return BASE + 'avatar/avatar_' + (HEROES.indexOf(cls) >= 0 ? cls : 'novice') + '.webp'; };
  Art.skillUrl = function (key) { return BASE + 'skill/skill_' + key + '.webp'; };
  Art.runeUrl = function (key) { return BASE + 'rune/rune_' + key + '.webp'; };
  Art.logoUrl = BASE + 'brand/logo.webp';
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

  var CORE = [];
  HEROES.forEach(function (k) { CORE.push('hero_' + k); });
  ENEMIES.forEach(function (k) { CORE.push('enemy_' + k); });
  BOSSES.forEach(function (k) { CORE.push('boss_' + k); });
  PETS.forEach(function (k) { CORE.push('pet_' + k); });
  SCENES.forEach(function (k) { CORE.push('scene_' + k); });
  Art.preload = function (cb) {
    if (!Art.enabled) { Art.ready = true; if (cb) cb(); return; }
    if (Art.started) { if (cb) Art._cbs.push(cb); return; }
    Art.started = true; Art._cbs = cb ? [cb] : [];
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      Art.ready = true;
      var cbs = Art._cbs || []; Art._cbs = [];
      for (var i = 0; i < cbs.length; i++) { try { cbs[i](); } catch (e) { /* ignore */ } }
    }
    CORE.forEach(load);
    var t = setInterval(function () {
      if (Art.done + Art.failed >= Art.total) { clearInterval(t); finish(); }
    }, 40);
    setTimeout(function () { clearInterval(t); finish(); }, 1800);
  };

  GG.Art = Art;
  /* 脚本位于页面底部，直接开始预加载（不阻塞首帧；未就绪时回退矢量绘制） */
  if (typeof Image !== 'undefined') {
    try { Art.preload(); } catch (e) { /* ignore */ }
  }
})(typeof window !== 'undefined' ? window : globalThis);
