/* 菇菇远征 · 单机原型 —— 战斗表现、界面与存档 */
(function () {
  'use strict';

  var L = window.GameLogic;
  var SAVE_KEY = 'gugu_expedition_save_v1';
  var FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif';
  var TAU = Math.PI * 2;

  function $(id) { return document.getElementById(id); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmt(n) {
    n = Math.floor(n);
    if (n < 10000) return String(n);
    if (n < 100000000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '万';
    return (n / 100000000).toFixed(2).replace(/\.?0+$/, '') + '亿';
  }
  function fmtStat(st) { return st.key === 'spd' ? st.value.toFixed(2) : String(st.value); }
  function fmtDuration(sec) {
    sec = Math.floor(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    if (h > 0) return h + ' 小时 ' + m + ' 分钟';
    if (m > 0) return m + ' 分钟';
    return sec + ' 秒';
  }

  /* ========== 存档 ========== */
  function readSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return L.newSave();
      return L.sanitizeSave(JSON.parse(raw));
    } catch (e) { return L.newSave(); }
  }
  var save = readSave();

  function writeSave() {
    save.lastTime = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 存储不可用时静默 */ }
  }

  /* ========== 音效（WebAudio 合成，无外部文件） ========== */
  var actx = null, lastHitSfx = 0, lastHurtSfx = 0;
  function audio() {
    if (!save.sound) return null;
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
    }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, dur, o) {
    var ac = audio(); if (!ac) return;
    o = o || {};
    var t0 = ac.currentTime + (o.delay || 0);
    var osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.06, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ac.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }
  function sfx(name) {
    if (!save.sound) return;
    var now = performance.now();
    switch (name) {
      case 'lamp': tone(660, 0.12, { vol: 0.07 }); tone(990, 0.16, { vol: 0.055, delay: 0.06 }); break;
      case 'equip': tone(523, 0.09, { type: 'triangle', vol: 0.07 }); tone(659, 0.09, { type: 'triangle', vol: 0.07, delay: 0.07 }); tone(784, 0.15, { type: 'triangle', vol: 0.07, delay: 0.14 }); break;
      case 'gold': tone(880, 0.05, { type: 'square', vol: 0.026 }); tone(1175, 0.06, { type: 'square', vol: 0.022, delay: 0.05 }); break;
      case 'enh': tone(440, 0.08, { type: 'triangle', vol: 0.07 }); tone(587, 0.13, { type: 'triangle', vol: 0.07, delay: 0.07 }); break;
      case 'uplane': tone(660, 0.08, { vol: 0.07 }); tone(880, 0.1, { vol: 0.07, delay: 0.07 }); tone(1109, 0.18, { vol: 0.07, delay: 0.14 }); break;
      case 'hit': if (now - lastHitSfx < 70) return; lastHitSfx = now; tone(190 + Math.random() * 50, 0.05, { type: 'triangle', vol: 0.028, to: 110 }); break;
      case 'crit': if (now - lastHitSfx < 60) return; lastHitSfx = now; tone(780, 0.07, { type: 'square', vol: 0.032, to: 420 }); break;
      case 'hurt': if (now - lastHurtSfx < 130) return; lastHurtSfx = now; tone(150, 0.1, { type: 'sawtooth', vol: 0.032, to: 80 }); break;
      case 'die': tone(280, 0.36, { type: 'sawtooth', vol: 0.045, to: 70 }); break;
      case 'clear': [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.15, { type: 'triangle', vol: 0.07, delay: i * 0.075 }); }); break;
    }
  }

  /* ========== 数值与角色状态 ========== */
  var stats = L.computeStats(save.equipped);
  var powerVal = L.power(stats);

  var V = { W: 360, H: 300, dpr: 1, scale: 1, groundY: 260 };
  var canvas = $('canvas');
  var ctx = canvas.getContext('2d');

  var B = {
    enemies: [], shots: [], parts: [], nums: [],
    spawnIdx: 0, spawnTimer: 0.6, phase: 'fight', phaseT: 0,
    shake: 0, banner: null, time: 0, heroDeaths: 0,
    hero: { x: 64, hp: stats.hp, atkTimer: 0.3, skillTimer: 2.5, lunge: 0, spin: 0, hurt: 0, dead: 0 }
  };

  function heroX() { return Math.max(52, 64 * V.scale); }

  /* 重算属性；返回战力变化。keepRatio=false 时，生命上限提升会同步回血 */
  function recalc(keepRatio) {
    var oldStats = stats, oldMax = stats.hp, hero = B.hero;
    stats = L.computeStats(save.equipped);
    var np = L.power(stats);
    var delta = np - powerVal;
    powerVal = np;
    var newMax = stats.hp;
    if (newMax !== oldMax) {
      if (keepRatio) hero.hp = Math.min(newMax, Math.round(hero.hp / oldMax * newMax));
      else hero.hp = Math.min(newMax, hero.hp + Math.max(0, newMax - oldMax));
    }
    hero.hp = Math.max(0, Math.min(newMax, hero.hp));
    return delta;
  }

  /* ========== 界面辅助 ========== */
  var toastTimer = null;
  function showToast(text, ms) {
    var el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 1800);
  }
  function setTicker(html) { $('ticker').innerHTML = html; }

  function floatGain(text, color) {
    var zone = document.querySelector('.lamp-zone');
    var old = zone.querySelectorAll('.float-gain');
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
    var el = document.createElement('div');
    el.className = 'float-gain';
    el.textContent = text;
    if (color) el.style.color = color;
    zone.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1000);
  }
  function popSlot(key) {
    var el = slotEls[key];
    if (!el) return;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    setTimeout(function () { el.classList.remove('pop'); }, 380);
  }

  var modalTimers = [];
  function showModal(title, html, buttons, onClose) {
    $('modalTitle').textContent = title;
    $('modalText').innerHTML = html;
    var box = $('modalActions');
    box.innerHTML = '';
    buttons.forEach(function (b) {
      var el = document.createElement('button');
      el.className = 'btn ' + (b.cls || 'btn-primary');
      el.textContent = b.label;
      el.addEventListener('click', function () {
        $('modal').classList.add('hidden');
        if (b.onClick) b.onClick();
      });
      box.appendChild(el);
    });
    $('modal').classList.remove('hidden');
    if (onClose) modalTimers.push(onClose);
  }

  /* ========== 装备栏 ========== */
  var SHORT = { atk: '攻', hp: '血', def: '防', spd: '速' };
  var SLOT_ICONS = {
    weapon: '<path d="M20.5 3.5l-.8 4.2-8.6 8.6-2.2-2.2 8.6-8.6z" fill="#e6edf5" stroke="#5a4030" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.6 13.7l2.3 2.3" stroke="#5a4030" stroke-width="2.6" stroke-linecap="round"/><path d="M4.2 19.8l4.2-4.2" stroke="#9a6434" stroke-width="3.2" stroke-linecap="round"/><circle cx="19.6" cy="4" r="1.9" fill="#ffd166" stroke="#5a4030" stroke-width="1.2"/>',
    helmet: '<path d="M4.2 16.2c0-5.4 3.4-9.2 7.8-9.2s7.8 3.8 7.8 9.2v1.6h-4.2v-1.6H8.4v1.6H4.2z" fill="#c7d8ea" stroke="#4a382c" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 4.2c1.8 1.4 2.8 3.4 3.1 5.6" fill="none" stroke="#ff8a3d" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="3.6" r="1.5" fill="#ffd166" stroke="#4a382c" stroke-width="1.2"/>',
    armor: '<path d="M12 3.2l7.2 2.5v6.1c0 4.4-3 7.3-7.2 8.8-4.2-1.5-7.2-4.4-7.2-8.8V5.7z" fill="#d5e3f2" stroke="#4a382c" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 7.4v9.6M8.6 10.4h6.8" stroke="#8fa6bd" stroke-width="1.6" stroke-linecap="round"/>',
    boots: '<path d="M7.6 4.4h5.6v8.2l4.9 2.1c1.3.6 1.7 1.9 1.5 3.3H5.6c-1 0-1.6-.7-1.6-1.6v-1.2c0-.9.4-1.6 1.1-2.1l2.5-1.9z" fill="#d9b98f" stroke="#4a382c" stroke-width="1.5" stroke-linejoin="round"/><path d="M7.6 9.4h5.6" stroke="#b38a58" stroke-width="1.8" stroke-linecap="round"/>'
  };

  var slotEls = {};
  function buildSlots() {
    var wrap = $('slots');
    wrap.innerHTML = '';
    L.SLOTS.forEach(function (slot) {
      var el = document.createElement('div');
      el.className = 'slot empty';
      el.setAttribute('role', 'button');
      el.innerHTML = '<span class="s-enh" style="display:none"></span>' +
        '<svg viewBox="0 0 24 24" aria-hidden="true">' + SLOT_ICONS[slot.key] + '</svg>' +
        '<span class="s-name">' + slot.name + '</span>' +
        '<span class="s-stat">空</span>';
      el.addEventListener('click', function () {
        if (save.selected === slot.key) return;
        save.selected = slot.key;
        renderSlots(); renderDetail();
      });
      wrap.appendChild(el);
      slotEls[slot.key] = el;
    });
  }

  function renderSlots() {
    L.SLOTS.forEach(function (slot) {
      var it = save.equipped[slot.key], el = slotEls[slot.key];
      var rar = it ? L.RARITIES[it.rar] : null;
      el.classList.toggle('empty', !it);
      el.classList.toggle('sel', save.selected === slot.key);
      el.style.setProperty('--rar', rar ? rar.color : 'transparent');
      if (it) {
        var st = L.itemStats(it);
        el.querySelector('.s-name').textContent = slot.name;
        el.querySelector('.s-stat').textContent = SHORT[st.key] + ' ' + fmtStat(st);
        var enh = el.querySelector('.s-enh');
        enh.style.display = it.enh > 0 ? '' : 'none';
        enh.textContent = '+' + it.enh;
      } else {
        el.querySelector('.s-name').textContent = slot.name;
        el.querySelector('.s-stat').textContent = '空';
        el.querySelector('.s-enh').style.display = 'none';
      }
    });
  }

  function renderDetail() {
    var slot = L.SLOT_BY_KEY[save.selected], it = save.equipped[slot.key], btn = $('btnEnhance');
    var box = $('detailText');
    if (!it) {
      box.innerHTML = '<b>' + slot.name + '</b>：空槽位，点灯开出更好的装备会自动换上';
      btn.disabled = true;
      btn.innerHTML = '强化';
      return;
    }
    var rar = L.RARITIES[it.rar], st = L.itemStats(it);
    box.innerHTML = '<span style="color:' + rar.color + ';font-weight:800">' + rar.name + '·' + slot.name + '</span> <b>Lv.' + it.ilvl + '</b> ' +
      L.STAT_LABEL[st.key] + '<b>+' + fmtStat(st) + '</b>' + (it.enh > 0 ? ' 强化<b>+' + it.enh + '</b>' : '');
    var cost = L.enhanceCost(it);
    btn.disabled = save.gold < cost;
    btn.innerHTML = '强化 <i class="coin-dot"></i>' + fmt(cost);
  }

  function updateHud() {
    $('powerVal').textContent = fmt(powerVal);
    $('goldVal').textContent = fmt(save.gold);
    $('stageLabel').textContent = '第 ' + save.stage + ' 关' + (L.isBossStage(save.stage) ? ' · BOSS' : '');
    $('stageCount').textContent = save.kills + '/' + L.ENEMIES_PER_STAGE;
    $('stageFill').style.width = Math.round(save.kills / L.ENEMIES_PER_STAGE * 100) + '%';
    $('lampLv').textContent = 'Lv.' + save.lampLv;
    $('lampHint').textContent = '史诗+ ' + (L.epicPlusChance(save.lampLv) * 100).toFixed(1) + '%';
    var up = L.lampUpgradeCost(save.lampLv);
    $('upCost').textContent = fmt(up);
    $('btnUpLamp').disabled = save.gold < up;
  }

  function renderSound() {
    $('btnSound').classList.toggle('off', !save.sound);
    $('icoSoundWave').style.display = save.sound ? '' : 'none';
    $('icoSoundOff').style.display = save.sound ? 'none' : '';
  }

  function renderAll() {
    renderSlots(); renderDetail(); updateHud(); renderSound();
  }

  function itemTag(it) {
    var r = L.RARITIES[it.rar], slot = L.SLOT_BY_KEY[it.slot];
    return '<b style="color:' + r.color + '">' + r.name + '·' + slot.name + '</b>';
  }

  /* ========== 玩家操作 ========== */
  function openLamp(times) {
    var totalGain = 0, replaced = 0, bestRar = -1, salvageTotal = 0;
    var lastReplaced = null, lastDrop = null;
    for (var i = 0; i < times; i++) {
      var it = L.rollItem(save.lampLv);
      var trial = {};
      L.SLOTS.forEach(function (s) { trial[s.key] = save.equipped[s.key]; });
      trial[it.slot] = it;
      var pNew = L.power(L.computeStats(trial));
      if (pNew > powerVal) {
        save.equipped[it.slot] = it;
        var d = recalc(false);
        totalGain += d; replaced++;
        if (it.rar > bestRar) bestRar = it.rar;
        lastReplaced = { it: it, delta: d };
      } else {
        var v = L.salvageValue(it);
        save.gold += v; salvageTotal += v;
        lastDrop = { it: it, gold: v };
      }
      save.totalLamps++;
    }

    if (times === 1) {
      if (lastReplaced) {
        setTicker('开灯：' + itemTag(lastReplaced.it) + ' Lv.' + lastReplaced.it.ilvl + ' → <span class="good">已换上　战力 +' + lastReplaced.delta + '</span>');
      } else if (lastDrop) {
        setTicker('开灯：' + itemTag(lastDrop.it) + ' Lv.' + lastDrop.it.ilvl + '，不如身上的 → 分解 +' + lastDrop.gold + ' 金币');
      }
    } else {
      setTicker('连开 ' + times + ' 次：换上 <b>' + replaced + '</b> 件' +
        (bestRar >= 0 ? '（最高 ' + L.RARITIES[bestRar].name + '）' : '') +
        (totalGain > 0 ? '，<span class="good">战力 +' + totalGain + '</span>' : '') +
        (salvageTotal > 0 ? '，分解 +' + salvageTotal + ' 金币' : ''));
    }

    if (times === 1) sfx('lamp');
    if (replaced > 0) { popSlot(lastReplaced.it.slot); sfx('equip'); }
    else if (salvageTotal > 0) sfx('gold');
    if (totalGain > 0) floatGain('+' + totalGain + ' 战力', '#2fa85a');
    else if (salvageTotal > 0) floatGain('+' + salvageTotal + ' 金币', '#d98a12');

    var btn = $('btnLamp');
    btn.classList.remove('burst');
    void btn.offsetWidth;
    btn.classList.add('burst');

    if (bestRar >= 4) showToast('手气不错！开出了' + L.RARITIES[bestRar].name + '装备', 1900);
    renderAll();
    writeSave();
  }

  function doEnhance() {
    var slot = L.SLOT_BY_KEY[save.selected], it = save.equipped[slot.key];
    if (!it) return;
    var cost = L.enhanceCost(it);
    if (save.gold < cost) return;
    save.gold -= cost;
    it.enh++;
    var d = recalc(false);
    sfx('enh');
    popSlot(slot.key);
    setTicker(itemTag(it) + ' 强化到 <b>+' + it.enh + '</b>，<span class="good">战力 +' + d + '</span>');
    floatGain('+' + d + ' 战力', '#2fa85a');
    renderAll();
    writeSave();
  }

  function doUpLamp() {
    var cost = L.lampUpgradeCost(save.lampLv);
    if (save.gold < cost) return;
    save.gold -= cost;
    save.lampLv++;
    sfx('uplane');
    var btn = $('btnUpLamp');
    btn.classList.remove('pop');
    showToast('神灯升到 Lv.' + save.lampLv + '：装备等级提升，高品质概率更高', 2100);
    setTicker('神灯升到 <b>Lv.' + save.lampLv + '</b>，之后开出的装备等级更高、更容易出高品质');
    renderAll();
    writeSave();
  }

  function doReset() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    save = L.newSave();
    stats = L.computeStats(save.equipped);
    powerVal = L.power(stats);
    var h = B.hero;
    h.hp = stats.hp; h.dead = 0; h.spin = 0; h.lunge = 0; h.hurt = 0; h.atkTimer = 0.3; h.skillTimer = 2.5;
    B.enemies = []; B.shots = []; B.parts = []; B.nums = [];
    B.spawnIdx = 0; B.spawnTimer = 0.6; B.phase = 'fight'; B.banner = null; B.shake = 0; B.heroDeaths = 0;
    renderAll();
    setTicker('新的旅程开始啦，点一下神灯开出第一件装备');
    showToast('存档已重置');
    writeSave();
  }

  /* ========== 战斗：生成与结算 ========== */
  function spawnEnemy(idx) {
    var d = L.enemyFor(save.stage, idx);
    B.enemies.push({
      idx: idx, x: V.W + 30 + Math.random() * 20, yJit: Math.random() * 6 - 3,
      hp: d.maxHp, maxHp: d.maxHp, atk: d.atk, isBoss: d.isBoss, kind: d.kind, speed: d.speed,
      state: 'walk', timer: 0, flash: 0, seed: Math.random() * TAU, dead: false, deadT: 0, lunge: 0
    });
  }
  function enemySize(e) { return V.scale * (e.isBoss ? 1.55 : 1); }
  function enemyCenterY(e) { return V.groundY - 14 * enemySize(e) + e.yJit * 0.3; }
  function enemyColor(kind) { return ['#6fd36a', '#5fb9ff', '#b58bff', '#ffc94a'][kind % 4]; }
  function nearestEnemy(fromX) {
    var best = null, bd = Infinity;
    for (var i = 0; i < B.enemies.length; i++) {
      var e = B.enemies[i];
      if (e.dead) continue;
      var d = e.x - fromX;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function addNum(x, y, text, color, size, crit) {
    B.nums.push({ x: x + rand(-7, 7), y: y, text: text, color: color, size: size, t: 0, life: crit ? 0.85 : 0.68, crit: !!crit });
  }
  function puff(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = rand(30, 130);
      B.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 45, life: rand(0.28, 0.58), max: 0.58, size: rand(2.4, 5), color: color });
    }
  }

  function fireShot(target) {
    var hero = B.hero;
    var crit = Math.random() < stats.crit;
    var dmg = stats.atk * (0.92 + Math.random() * 0.16) * (crit ? stats.critMult : 1);
    B.shots.push({ x: hero.x + 24 * V.scale, y: V.groundY - 34 * V.scale, target: target, speed: 460 * Math.max(0.9, V.scale), dmg: dmg, crit: crit });
  }

  function damageEnemy(e, dmg, crit, fromSkill) {
    if (e.dead) return;
    var final = Math.max(1, Math.round(dmg));
    e.hp -= final;
    e.flash = 0.12;
    addNum(e.x, enemyCenterY(e) - 26 * enemySize(e), String(final), crit ? '#ffcf3f' : (fromSkill ? '#ffe9a8' : '#ffffff'), crit ? 18 : (fromSkill ? 14 : 13), crit);
    if (crit) { sfx('crit'); B.shake = Math.max(B.shake, 4); } else sfx('hit');
    if (e.hp <= 0) killEnemy(e);
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true; e.deadT = 0.28; e.hp = 0;
    save.kills = Math.min(L.ENEMIES_PER_STAGE, save.kills + 1);
    var g = L.killGold(save.stage, e.isBoss);
    save.gold += g;
    addNum(e.x, enemyCenterY(e) - 34 * enemySize(e), '+' + g, '#ffd24a', 12, false);
    puff(e.x, enemyCenterY(e), enemyColor(e.kind), e.isBoss ? 24 : 9);
    var hero = B.hero;
    hero.hp = Math.min(stats.hp, hero.hp + Math.round(stats.hp * (e.isBoss ? 0.3 : 0.04)));
    if (e.isBoss) { B.shake = 10; sfx('crit'); }
    updateHud();
    if (save.kills >= L.ENEMIES_PER_STAGE && !B.enemies.some(function (x) { return !x.dead; })) stageClear();
  }

  function stageClear() {
    if (B.phase !== 'fight') return;
    B.phase = 'clear'; B.phaseT = 1.5;
    var bonus = L.stageClearGold(save.stage);
    save.gold += bonus;
    var cleared = save.stage;
    save.stage += 1; save.kills = 0;
    save.bestStage = Math.max(save.bestStage, save.stage);
    B.shots = [];
    B.hero.hp = Math.min(stats.hp, B.hero.hp + Math.round(stats.hp * 0.15));
    B.banner = { text: '第 ' + cleared + ' 关 通过！', sub: '+' + bonus + ' 金币', dur: 1.5, t: 1.5 };
    sfx('clear');
    writeSave();
    updateHud();
    renderAll();
  }

  function nextStage() {
    B.phase = 'fight';
    B.spawnIdx = save.kills; B.spawnTimer = 0.55;
    B.enemies = [];
    if (L.isBossStage(save.stage)) {
      B.banner = { text: 'BOSS 来袭！', sub: '第 ' + save.stage + ' 关', dur: 1.6, t: 1.6 };
    }
    updateHud();
    renderAll();
  }

  function hurtHero(atk) {
    if (B.phase !== 'fight') return;
    var hero = B.hero;
    var dmg = Math.max(1, Math.round(atk - stats.def * 0.6 + rand(-1, 1)));
    hero.hp -= dmg;
    hero.hurt = 0.22;
    addNum(hero.x, V.groundY - 64 * V.scale, '-' + dmg, '#ff5a4d', 14, false);
    sfx('hurt');
    B.shake = Math.max(B.shake, 3);
    if (hero.hp <= 0) { hero.hp = 0; heroDie(); }
  }

  function heroDie() {
    B.phase = 'dead';
    B.hero.dead = 1.6;
    sfx('die');
    puff(B.hero.x, V.groundY - 20 * V.scale, '#ffffff', 12);
    B.heroDeaths++;
    if (B.heroDeaths >= 2) {
      B.heroDeaths = 0;
      showToast('战力不足？点灯换装备，或强化现有装备', 2300);
    }
  }

  function reviveHero() {
    var hero = B.hero;
    hero.hp = stats.hp; hero.atkTimer = 0.3; hero.skillTimer = Math.max(hero.skillTimer, 1.6); hero.hurt = 0;
    B.phase = 'fight';
    B.shots = [];
    B.enemies.forEach(function (e) {
      if (e.dead) return;
      e.hp = e.maxHp; e.state = 'walk'; e.timer = 0;
      e.x = Math.max(e.x, B.hero.x + (120 + Math.random() * 70) * V.scale);
    });
    puff(hero.x, V.groundY - 20 * V.scale, '#ffd166', 12);
  }

  /* ========== 战斗：每帧更新 ========== */
  function updateFx(dt) {
    var i;
    for (i = B.parts.length - 1; i >= 0; i--) {
      var p = B.parts[i];
      p.life -= dt; if (p.life <= 0) { B.parts.splice(i, 1); continue; }
      p.vy += 240 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = B.nums.length - 1; i >= 0; i--) {
      var n = B.nums[i]; n.t += dt; if (n.t >= n.life) { B.nums.splice(i, 1); continue; }
      n.y -= (n.crit ? 62 : 46) * dt * (1 - n.t / n.life * 0.6);
    }
  }

  var listBuf = [];
  function updateEnemies(dt) {
    var hero = B.hero;
    listBuf.length = 0;
    for (var i = 0; i < B.enemies.length; i++) if (!B.enemies[i].dead) listBuf.push(B.enemies[i]);
    listBuf.sort(function (a, b) { return a.x - b.x; });
    for (var k = 0; k < listBuf.length; k++) {
      var e = listBuf[k];
      if (e.flash > 0) e.flash -= dt;
      if (e.lunge > 0) e.lunge -= dt;
      var gap = (44 + k * 42) * V.scale;
      var standX = hero.x + gap;
      if (e.state === 'walk') {
        var ahead = k > 0 ? listBuf[k - 1] : null;
        var minX = ahead ? ahead.x + 42 * V.scale : 0;
        var nx = e.x - e.speed * V.scale * 0.72 * dt;
        e.x = Math.max(nx, minX);
        if (e.x <= standX + 1) { e.x = Math.max(e.x, standX); e.state = 'windup'; e.timer = e.isBoss ? 0.65 : 0.46; }
      } else if (e.state === 'windup') {
        e.timer -= dt;
        if (e.timer <= 0) {
          e.state = 'cool'; e.timer = e.isBoss ? 1.5 : 1.2; e.lunge = 0.22;
          hurtHero(e.atk);
        }
      } else {
        e.timer -= dt;
        if (e.timer <= 0) {
          if (e.x > hero.x + gap + 14 * V.scale) e.state = 'walk';
          else { e.state = 'windup'; e.timer = e.isBoss ? 0.6 : 0.44; }
        }
      }
    }
  }

  function updateEnemiesIdle(dt) {
    for (var i = 0; i < B.enemies.length; i++) {
      var e = B.enemies[i];
      if (e.flash > 0) e.flash -= dt;
      if (e.lunge > 0) e.lunge -= dt;
      if (e.dead) { e.deadT -= dt; if (e.deadT <= 0) B.enemies.splice(i, 1), i--; }
    }
  }

  function update(dt) {
    B.time += dt;
    var hero = B.hero, i;
    if (hero.lunge > 0) hero.lunge = Math.max(0, hero.lunge - dt);
    if (hero.spin > 0) hero.spin = Math.max(0, hero.spin - dt);
    if (hero.hurt > 0) hero.hurt = Math.max(0, hero.hurt - dt);
    if (B.shake > 0) B.shake = Math.max(0, B.shake - dt * 28);
    if (B.banner) { B.banner.t -= dt; if (B.banner.t <= 0) B.banner = null; }

    updateFx(dt);

    if (B.phase === 'dead') {
      hero.dead -= dt;
      updateEnemiesIdle(dt);
      if (hero.dead <= 0) reviveHero();
      return;
    }
    if (B.phase === 'clear') {
      updateEnemiesIdle(dt);
      B.phaseT -= dt;
      if (B.phaseT <= 0) nextStage();
      return;
    }

    /* 刷怪 */
    B.spawnTimer -= dt;
    if (B.spawnIdx < L.ENEMIES_PER_STAGE && B.spawnTimer <= 0) {
      var last = null;
      for (i = 0; i < B.enemies.length; i++) if (!B.enemies[i].dead) last = B.enemies[i];
      if (!last || last.x < V.W - Math.max(56, V.W * 0.2)) {
        spawnEnemy(B.spawnIdx); B.spawnIdx++; B.spawnTimer = 0.7;
      }
    }

    /* 英雄普通攻击 */
    var target = nearestEnemy(hero.x);
    hero.atkTimer -= dt;
    if (target) {
      if (hero.atkTimer <= 0) {
        hero.atkTimer = 1 / stats.spd;
        hero.lunge = 0.18;
        fireShot(target);
      }
    } else if (hero.atkTimer < 0.12) {
      hero.atkTimer = 0.12;
    }

    /* 旋风斩 */
    hero.skillTimer -= dt;
    if (hero.skillTimer <= 0) {
      var any = false;
      for (i = 0; i < B.enemies.length; i++) if (!B.enemies[i].dead) { any = true; break; }
      if (any) {
        hero.skillTimer = L.SKILL_INTERVAL;
        hero.spin = 0.5;
        var radius = 152 * V.scale;
        var snap = B.enemies.slice();
        for (i = 0; i < snap.length; i++) {
          var se = snap[i];
          if (!se.dead && se.x - hero.x <= radius) damageEnemy(se, stats.atk * L.SKILL_MULT * rand(0.95, 1.08), false, true);
        }
        sfx('crit');
      } else hero.skillTimer = 0.35;
    }

    /* 飞行道具 */
    for (i = B.shots.length - 1; i >= 0; i--) {
      var s = B.shots[i], t = s.target;
      if (!t || t.dead) { t = nearestEnemy(s.x); s.target = t; }
      if (!t) { B.shots.splice(i, 1); continue; }
      var tx = t.x, ty = enemyCenterY(t);
      var dx = tx - s.x, dy = ty - s.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var step = s.speed * dt;
      if (d <= step + 12) {
        hitEnemy(t, s);
        B.shots.splice(i, 1);
      } else {
        s.x += dx / d * step; s.y += dy / d * step;
      }
    }

    updateEnemies(dt);

    for (i = B.enemies.length - 1; i >= 0; i--) {
      var de = B.enemies[i];
      if (de.dead) { de.deadT -= dt; if (de.deadT <= 0) B.enemies.splice(i, 1); }
    }
  }

  function hitEnemy(t, s) {
    var cx = t.x, cy = enemyCenterY(t);
    puff(cx, cy, s.crit ? '#ffd24a' : '#fff4d6', s.crit ? 6 : 3);
    damageEnemy(t, s.dmg, s.crit, false);
  }

  /* ========== 绘制 ========== */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCloud(x, y, s, a) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 15 * s, 0, TAU);
    ctx.arc(x + 17 * s, y - 8 * s, 19 * s, 0, TAU);
    ctx.arc(x + 38 * s, y - 1 * s, 15 * s, 0, TAU);
    ctx.rect(x, y, 38 * s, 15 * s);
    ctx.fill();
    ctx.restore();
  }

  var tufts = [];
  (function () {
    for (var i = 0; i < 16; i++) tufts.push({ fx: (i * 0.061 + 0.035) % 1, fh: 5 + (i * 37) % 5, sway: i * 1.7 });
  })();

  function drawBackground(t) {
    var W = V.W, H = V.H, gy = V.groundY, s = V.scale;
    var sky = ctx.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#86d0ff');
    sky.addColorStop(0.55, '#cdeeff');
    sky.addColorStop(1, '#fff1d8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    /* 太阳 */
    var sx = W - 58, sy = 58;
    ctx.fillStyle = 'rgba(255,238,170,.45)';
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath(); ctx.arc(sx, sy, 20, 0, TAU); ctx.fill();

    /* 云 */
    var c1 = (t * 9) % (W + 160) - 80;
    drawCloud(c1, 54, 1, 0.9);
    drawCloud(W + 60 - ((t * 6 + 140) % (W + 180)), 96, 0.72, 0.72);

    /* 远山与近山 */
    var farBase = gy - 26 * s;
    ctx.fillStyle = '#bfe8cf';
    ctx.fillRect(0, farBase, W, gy - farBase + 4);
    for (var x = -30, i = 0; x < W + 90; x += 96 * s, i++) {
      ctx.beginPath(); ctx.arc(x + 40 * s, farBase, (58 + (i % 3) * 16) * s, Math.PI, 0); ctx.closePath(); ctx.fill();
    }
    var nearBase = gy - 8 * s;
    ctx.fillStyle = '#a3dab2';
    ctx.fillRect(0, nearBase, W, gy - nearBase + 4);
    for (var x2 = -10, j = 0; x2 < W + 80; x2 += 78 * s, j++) {
      ctx.beginPath(); ctx.arc(x2 + 34 * s, nearBase, (40 + (j % 2) * 14) * s, Math.PI, 0); ctx.closePath(); ctx.fill();
    }

    /* 地面 */
    ctx.fillStyle = '#84cd66';
    ctx.fillRect(0, gy, W, H - gy);
    ctx.fillStyle = '#a3df7d';
    ctx.fillRect(0, gy, W, 6);
    /* 小花与草丛 */
    for (var k = 0; k < tufts.length; k++) {
      var tf = tufts[k], tx = tf.fx * W, sw = Math.sin(t * 2 + tf.sway) * 1.3;
      ctx.strokeStyle = '#5eb54d';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, gy + 18 * s + 6);
      ctx.quadraticCurveTo(tx + sw - 2, gy + 12 * s, tx - 3 + sw, gy + 8 * s);
      ctx.moveTo(tx + 3, gy + 18 * s + 6);
      ctx.quadraticCurveTo(tx + 3 + sw, gy + 13 * s, tx + 6 + sw, gy + 9 * s);
      ctx.stroke();
    }
  }

  function drawHpBar(x, y, w, h, pct, color) {
    pct = clamp(pct, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(40,30,25,.5)';
    rr(x - w / 2 - 1.5, y - 1.5, w + 3, h + 3, (h + 3) / 2); ctx.fill();
    if (pct > 0.01) {
      ctx.fillStyle = color;
      rr(x - w / 2, y, Math.max(h, w * pct), h, h / 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawHero(t) {
    var hero = B.hero, s = V.scale, bx = hero.x, by = V.groundY + 2;
    var dead = B.phase === 'dead';
    ctx.save();
    ctx.fillStyle = 'rgba(40,80,50,.2)';
    ctx.beginPath(); ctx.ellipse(bx, V.groundY + 4, 24 * s, 6.5 * s, 0, 0, TAU); ctx.fill();

    ctx.translate(bx, by);
    if (dead) { ctx.translate(0, 10 * s); ctx.rotate(-0.65); }
    var bob = Math.sin(t * 4.2) * 1.6 * s;
    var lunge = hero.lunge > 0 ? Math.sin((hero.lunge / 0.18) * Math.PI) * 5 * s : 0;
    ctx.translate(lunge, bob);
    ctx.scale(s, s);

    if (hero.spin > 0) {
      var p = 1 - hero.spin / 0.5;
      ctx.save();
      ctx.rotate(p * Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,.88)';
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (var i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(0, -30, 46, i * 2.094, i * 2.094 + 1.15); ctx.stroke();
      }
      ctx.restore();
    }

    var outline = '#6e4a35';
    var flash = hero.hurt > 0 && Math.floor(t * 40) % 2 === 0;
    /* 脚 */
    ctx.fillStyle = flash ? '#ffffff' : '#f2d7ac';
    ctx.strokeStyle = outline; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(-9, -2.5, 7.5, 4.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(9, -2.5, 7.5, 4.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    /* 身体 */
    ctx.fillStyle = flash ? '#ffffff' : '#fff1d6';
    rr(-16, -33, 32, 31, 12); ctx.fill(); ctx.stroke();
    /* 菌盖 */
    ctx.fillStyle = flash ? '#ffffff' : '#ff5d52';
    ctx.beginPath();
    ctx.moveTo(-30, -31);
    ctx.bezierCurveTo(-31, -59, -11, -68, 0, -65);
    ctx.bezierCurveTo(12, -68, 31, -59, 30, -31);
    ctx.quadraticCurveTo(0, -23, -30, -31);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    /* 菌盖高光与斑点 */
    if (!flash) {
      ctx.fillStyle = 'rgba(255,255,255,.26)';
      ctx.beginPath(); ctx.ellipse(-14, -52, 9, 4.6, -0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff6e4';
      ctx.beginPath(); ctx.arc(-17, -40, 4.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(1, -52, 5.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(16, -42, 3.8, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(-3, -35, 2.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(13, -56, 2.2, 0, TAU); ctx.fill();
    }
    /* 眼睛 */
    ctx.fillStyle = '#3b2a23';
    ctx.beginPath(); ctx.ellipse(-7.5, -21, 2.7, 3.6, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7.5, -21, 2.7, 3.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-8.2, -22.4, 0.95, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(6.8, -22.4, 0.95, 0, TAU); ctx.fill();
    /* 腮红与小嘴 */
    ctx.fillStyle = 'rgba(255,120,110,.42)';
    ctx.beginPath(); ctx.ellipse(-13, -15.5, 3.8, 2.3, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13, -15.5, 3.8, 2.3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = outline; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -16.5, 2.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    /* 小剑 */
    if (!dead) {
      var swing = hero.lunge > 0 ? Math.sin((1 - hero.lunge / 0.18) * Math.PI) : 0;
      var ang = -1.0 + swing * 1.9;
      ctx.save();
      ctx.translate(18, -16);
      ctx.rotate(ang);
      ctx.fillStyle = '#e9eff7'; ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -2.6); ctx.lineTo(21, -3.2); ctx.lineTo(28, 0); ctx.lineTo(21, 3.2); ctx.lineTo(0, 2.6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffc23d';
      rr(-3.5, -5.5, 4.5, 11, 1.8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#9a6434';
      rr(-10, -2.4, 7, 4.8, 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    if (!dead) {
      drawHpBar(bx, by - 84 * s, 46 * s, 6 * s, hero.hp / stats.hp, hero.hp / stats.hp < 0.3 ? '#ff7a45' : '#4fd36a');
    }
  }

  var SLIME_COLORS = [
    { body: '#6fd36a', dark: '#3fa347', light: '#c4f3b3' },
    { body: '#5fb9ff', dark: '#3486dd', light: '#bde3ff' },
    { body: '#b58bff', dark: '#8055d6', light: '#e0cdff' },
    { body: '#ffc94a', dark: '#d98f14', light: '#fff0b8' }
  ];

  function drawSlime(e, t, sz, bx, by) {
    var c = SLIME_COLORS[e.kind % 4];
    var windup = e.state === 'windup';
    var wob = Math.sin(t * 6 + e.seed);
    var sx = 1 + wob * 0.05, sy = 1 - wob * 0.05;
    if (windup) { sy *= 0.86; sx *= 1.1; }
    if (e.lunge > 0) { sy *= 1.1; sx *= 0.94; }
    var dx = windup ? Math.sin(t * 55 + e.seed) * 1.6 * sz : 0;
    var lx = e.lunge > 0 ? -Math.sin((e.lunge / 0.22) * Math.PI) * 9 * sz : 0;

    ctx.save();
    ctx.translate(bx + dx + lx, by);
    ctx.scale(sz * sx, sz * sy);

    var w = e.isBoss ? 27 : 22, h = e.isBoss ? 24 : 20;
    function blob() {
      ctx.beginPath();
      ctx.moveTo(-w, 0);
      ctx.bezierCurveTo(-w * 1.06, -h * 1.56, w * 1.06, -h * 1.56, w, 0);
      ctx.quadraticCurveTo(0, 6.5, -w, 0);
      ctx.closePath();
    }
    blob();
    ctx.fillStyle = c.body; ctx.fill();
    ctx.strokeStyle = c.dark; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    /* 肚子高光 */
    ctx.fillStyle = c.light; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.ellipse(-5, -5, 9, 5.6, -0.3, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    /* 眼睛 */
    ctx.fillStyle = '#33261f';
    ctx.beginPath(); ctx.ellipse(-7, -11.5, 2.9, 3.8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -11.5, 2.9, 3.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-7.9, -13, 1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(6.1, -13, 1, 0, TAU); ctx.fill();
    /* 嘴 */
    ctx.strokeStyle = '#33261f'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath();
    if (windup) ctx.arc(0, -4.5, 2.6, 1.1 * Math.PI, 1.9 * Math.PI);
    else ctx.arc(0, -7.5, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    /* BOSS 王冠 */
    if (e.isBoss) {
      ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#9c6200'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-13, -25); ctx.lineTo(-15, -38); ctx.lineTo(-7, -31); ctx.lineTo(0, -41);
      ctx.lineTo(7, -31); ctx.lineTo(15, -38); ctx.lineTo(13, -25);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    /* 受击闪白 */
    if (e.flash > 0) {
      blob();
      ctx.fillStyle = 'rgba(255,255,255,.72)';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemies(t) {
    for (var i = 0; i < B.enemies.length; i++) {
      var e = B.enemies[i], sz = enemySize(e);
      var by = V.groundY + 2 - e.yJit * 0.3;
      if (e.dead) {
        var k = 1 - e.deadT / 0.28;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.translate(e.x, by - 14 * sz);
        ctx.scale(1 + k * 0.45, Math.max(0.12, 1 - k * 0.7));
        ctx.translate(-e.x, -(by - 14 * sz));
        drawSlime(e, t, sz, e.x, by);
        ctx.restore();
        continue;
      }
      ctx.fillStyle = 'rgba(40,80,50,.2)';
      ctx.beginPath(); ctx.ellipse(e.x, V.groundY + 4, 22 * sz, 6 * sz, 0, 0, TAU); ctx.fill();
      drawSlime(e, t, sz, e.x, by);
      drawHpBar(e.x, by - (e.isBoss ? 48 : 33) * sz, (e.isBoss ? 62 : 40) * sz, 5 * sz + 1, e.hp / e.maxHp, e.isBoss ? '#ff7a3d' : '#ff5a4e');
    }
  }

  function drawShots() {
    for (var i = 0; i < B.shots.length; i++) {
      var s = B.shots[i], r = (s.crit ? 7.5 : 5.8) * Math.max(0.9, V.scale);
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = s.crit ? '#ffb400' : '#ffcf5c';
      ctx.beginPath(); ctx.arc(s.x, s.y, r + 4.5, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = s.crit ? '#ffb400' : '#ffe08a';
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(s.x - r * 0.28, s.y - r * 0.28, r * 0.42, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (var i = 0; i < B.parts.length; i++) {
      var p = B.parts[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max * 1.4));
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawNums() {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (var i = 0; i < B.nums.length; i++) {
      var n = B.nums[i];
      var p = n.t / n.life;
      var sc = n.crit ? 1 + 0.5 * Math.max(0, 1 - n.t / 0.14) : 1 + 0.25 * Math.max(0, 1 - n.t / 0.1);
      ctx.globalAlpha = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
      ctx.font = '900 ' + Math.round(n.size * sc) + 'px ' + FONT;
      ctx.lineWidth = Math.max(3, n.size * 0.26);
      ctx.strokeStyle = 'rgba(52,36,28,.92)';
      ctx.strokeText(n.text, n.x, n.y);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, n.x, n.y);
    }
    ctx.restore();
  }

  function drawBanner() {
    if (!B.banner) return;
    var b = B.banner, p = 1 - b.t / b.dur;
    var a = p < 0.12 ? p / 0.12 : (p > 0.8 ? (1 - p) / 0.2 : 1);
    var cy = V.groundY * 0.42 - (1 - Math.min(1, p / 0.12)) * 8;
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.font = '900 26px ' + FONT;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(59,42,35,.86)';
    ctx.strokeText(b.text, V.W / 2, cy);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.text, V.W / 2, cy);
    if (b.sub) {
      ctx.font = '800 14px ' + FONT;
      ctx.lineWidth = 4.5;
      ctx.strokeText(b.sub, V.W / 2, cy + 27);
      ctx.fillStyle = '#ffe08a';
      ctx.fillText(b.sub, V.W / 2, cy + 27);
    }
    ctx.restore();
  }

  function render() {
    var t = B.time;
    ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    ctx.clearRect(0, 0, V.W, V.H);
    ctx.save();
    if (B.shake > 0.15) ctx.translate(rand(-1, 1) * B.shake, rand(-1, 1) * B.shake * 0.7);
    drawBackground(t);
    drawEnemies(t);
    drawHero(t);
    drawShots();
    drawParticles();
    drawNums();
    ctx.restore();
    drawBanner();
  }

  /* ========== 尺寸自适应 ========== */
  function resize() {
    var rect = canvas.parentElement.getBoundingClientRect();
    var w = Math.max(200, rect.width), h = Math.max(120, rect.height);
    V.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    V.W = w; V.H = h;
    canvas.width = Math.round(w * V.dpr);
    canvas.height = Math.round(h * V.dpr);
    V.scale = clamp(h / 300, 0.72, 1.3);
    V.groundY = h - Math.max(24, 32 * V.scale);
    B.hero.x = heroX();
  }

  /* ========== 主循环 ========== */
  var lastTs = 0, saveAcc = 0;
  function frame(now) {
    if (!lastTs) lastTs = now;
    var dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    update(dt);
    render();
    saveAcc += dt;
    if (saveAcc >= 2) { saveAcc = 0; writeSave(); }
    requestAnimationFrame(frame);
  }

  /* ========== 初始化 ========== */
  function init() {
    /* 离线收益 */
    var elapsed = (Date.now() - (save.lastTime || Date.now())) / 1000;
    var offGold = L.offlineGold(save.stage, elapsed);
    if (offGold > 0) {
      save.gold += offGold;
      var capped = Math.min(elapsed, L.OFFLINE_CAP_SEC);
      var tip = elapsed > L.OFFLINE_CAP_SEC ? '（离线收益最多累计 4 小时）' : '';
      setTimeout(function () {
        showModal('离线收益', '你离开的 ' + fmtDuration(capped) + '里，菇菇替你推图攒下<br><b>+' + offGold.toLocaleString('en-US') + ' 金币</b><br><span style="font-size:12px">' + tip + '</span>', [{ label: '收下', cls: 'btn-primary' }]);
      }, 350);
    }

    buildSlots();
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas.parentElement);
    window.addEventListener('resize', resize);

    B.hero.hp = stats.hp;
    B.spawnIdx = save.kills;
    B.spawnTimer = 0.6;
    if (save.kills === 0) {
      B.banner = { text: '第 ' + save.stage + ' 关', sub: L.isBossStage(save.stage) ? 'BOSS 在最后等你' : '自动战斗，清光小怪', dur: 2.0, t: 2.0 };
    }
    if (save.totalLamps > 0) setTicker('欢迎回来，继续点灯变强吧');

    renderAll();

    /* 事件 */
    $('btnLamp').addEventListener('click', function () { audio(); openLamp(1); });
    $('btnTen').addEventListener('click', function () { audio(); openLamp(10); });
    $('btnUpLamp').addEventListener('click', doUpLamp);
    $('btnEnhance').addEventListener('click', doEnhance);
    $('btnSound').addEventListener('click', function () {
      save.sound = !save.sound;
      renderSound();
      if (save.sound) { audio(); sfx('lamp'); }
      writeSave();
    });
    $('btnReset').addEventListener('click', function () {
      showModal('重置存档', '将清空关卡进度、金币与全部装备，从头开始。\n此操作不可撤销。', [
        { label: '取消', cls: 'btn-ghost' },
        { label: '确认重置', cls: 'btn-primary', onClick: doReset }
      ]);
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) writeSave(); });
    window.addEventListener('pagehide', writeSave);
    window.addEventListener('beforeunload', writeSave);

    writeSave();
    requestAnimationFrame(frame);
  }

  init();
})();
