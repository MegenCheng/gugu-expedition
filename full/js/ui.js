/* 菇菇远征 v1.0 —— 界面、弹窗、引导、存档与主循环 */
(function (root) {
  'use strict';
  /* M4.2-UI-A M4.2-UI-B */
  var GG = root.GG, D = GG.data, L = GG.L, A = GG.Audio, Battle = GG.Battle;
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }
  /* M4-ART-UI */
  function artOn() { return GG.Art && GG.Art.enabled ? GG.Art : null; }
  function fmt(n) {
    n = Math.floor(n);
    if (n < 10000) return String(n);
    if (n < 100000000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '万';
    return (n / 100000000).toFixed(2).replace(/\.?0+$/, '') + '亿';
  }
  function fmtDuration(sec) {
    sec = Math.floor(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    if (h > 0) return h + ' 小时 ' + m + ' 分钟';
    if (m > 0) return m + ' 分钟';
    return sec + ' 秒';
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  var S = GG.state = GG.state || { save: null, profile: null, stats: null, power: 0, dirty: true };
  function save() { return S.save; }

  /* ================= 存储：Android 桥优先，其次 localStorage ================= */
  var Store = {
    read: function () {
      try {
        if (root.AndroidBridge && root.AndroidBridge.load) {
          var s = root.AndroidBridge.load();
          if (s) return s;
        }
      } catch (e) { /* ignore */ }
      try { return root.localStorage.getItem(D.SAVE_KEY); } catch (e) { return null; }
    },
    write: function (str) {
      try { root.localStorage.setItem(D.SAVE_KEY, str); } catch (e) { /* ignore */ }
      try { if (root.AndroidBridge && root.AndroidBridge.save) root.AndroidBridge.save(str); } catch (e) { /* ignore */ }
    },
    clear: function () {
      try { root.localStorage.removeItem(D.SAVE_KEY); root.localStorage.removeItem(D.OLD_SAVE_KEY); } catch (e) { /* ignore */ }
      try { if (root.AndroidBridge && root.AndroidBridge.save) root.AndroidBridge.save(''); } catch (e) { /* ignore */ }
    }
  };

  /* v2.0：存储里是一份账号档案 profile（v7：多角色槽 + 设置）；旧单角色存档自动迁移为 slot 0 */
  function loadSave() {
    var raw = Store.read();
    if (raw) {
      try { return L.sanitizeProfile(JSON.parse(raw)); } catch (e) { /* fallthrough */ }
    }
    try {
      var old = root.localStorage.getItem(D.OLD_SAVE_KEY);
      if (old) return L.sanitizeProfile(JSON.parse(old)); /* MVP v1 存档迁移 */
    } catch (e) { /* ignore */ }
    return L.newProfile();
  }
  function writeSave() {
    var now = Date.now();
    if (S.save) {
      S.save.lastTime = now;
      if (S.profile && S.save.guideStep >= D.GUIDE_STEPS) S.profile.guideDone = true;
    }
    var data = S.profile || S.save;
    try { Store.write(JSON.stringify(data)); } catch (e) { /* ignore */ }
  }
  /* 把 S.save 绑定到当前 active 槽位并重算属性（不重置战斗/不写盘，调用方决定） */
  function syncActive() {
    var p = S.profile;
    if (!p) { p = S.profile = L.newProfile(); }
    if (!p.slots[p.active]) {
      var first = -1;
      for (var i = 0; i < p.slots.length; i++) if (p.slots[i]) { first = i; break; }
      if (first < 0) { var r = L.rosterCreate(p, { slot: 0, start: 'novice', name: '冒险者1' }); first = r.slot || 0; }
      p.active = first;
    }
    S.save = p.slots[p.active];
    S.save.sound = p.settings.sound !== false;
    S.save.music = p.settings.music !== false;
    L.autoFillSkills(S.save);
    L.autoFillRunes(S.save);
    if (!L.canFast(S.save)) S.save.fast = false;
    S.stats = L.computeStats(S.save);
    S.power = L.power(S.stats);
    syncSetFlags(S.stats);
    S.dirty = true;
    return S.save;
  }
  function applyAudioSettings() {
    var st = (S.profile && S.profile.settings) || { sound: true, music: true };
    A.setEnabled(st.sound !== false);
    A.setMusicEnabled(st.music !== false);
  }

  /* ================= 灯油 ================= */
  function applyOilRegen(now) {
    now = now || Date.now();
    var sv = S.save, cap = L.oilCap(sv.lampLv);
    var mul = (S.stats && S.stats.oilRegenMul) || 1; /* 符文灯芯：灯油恢复 +15% */
    var dt = Math.max(0, (now - (sv.oilTs || now)) / 1000);
    if (sv.oil < cap) sv.oil = Math.min(cap, sv.oil + dt * mul / D.OIL_REGEN_SEC);
    else sv.oil = Math.min(sv.oil, cap);
    sv.oilTs = now;
  }

  /* ================= 通用 UI 辅助 ================= */
  var toastTimer = null;
  function showToast(text, ms) {
    var el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    root.clearTimeout(toastTimer);
    toastTimer = root.setTimeout(function () { el.classList.remove('show'); }, ms || 1800);
  }
  function setTicker(html) { $('ticker').innerHTML = html; }
  function floatGain(text, color) {
    var zone = doc.querySelector('.lamp-zone');
    var old = zone.querySelectorAll('.float-gain');
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
    var el = doc.createElement('div');
    el.className = 'float-gain';
    el.textContent = text;
    if (color) el.style.color = color;
    zone.appendChild(el);
    root.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1000);
  }
  function popSlot(key) {
    var el = slotEls[key];
    if (!el) return;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    root.setTimeout(function () { el.classList.remove('pop'); }, 380);
  }
  function openModal(title, html, after) {
    modalUpdater = null;
    $('toast').classList.remove('show'); /* 打开弹窗时清掉残留提示，避免盖住标题 */
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = html;
    $('modal').classList.remove('hidden');
    if (after) after($('modalBody'));
  }
  var modalUpdater = null;
  function closeModal() { $('modal').classList.add('hidden'); modalUpdater = null; }
  function modalOpen() { return !$('modal').classList.contains('hidden'); }

  /* ================= 属性重算 ================= */
  function syncSetFlags(st) {
    if (!st || !st.setCounts || !S.save || !S.save.flags) return;
    S.save.flags.set6 = Object.keys(st.setCounts).some(function (k) { return st.setCounts[k] >= 6; });
    S.save.flags.setFire6 = (st.setCounts[2] || 0) >= 6;
    S.save.flags.setThorn6 = (st.setCounts[3] || 0) >= 6;
  }
  function applyStats(opts) {
    opts = opts || {};
    var oldMax = S.stats.hp;
    L.autoFillRunes(S.save); /* 新解锁/新开放的符文槽自动补上可用符文（玩家仍可手动更换） */
    S.stats = L.computeStats(S.save);
    S.power = L.power(S.stats);
    syncSetFlags(S.stats);
    if (Battle.onStatsChanged) Battle.onStatsChanged(oldMax, S.stats.hp, !!opts.healDelta, !!opts.fullHeal);
    S.dirty = true;
  }

  /* 所有按时间恢复的资源：灯油 / 矿镐 / 试炼次数 */
  function recoverTimed(now) {
    now = now || Date.now();
    applyOilRegen(now);
    L.recoverPicks(S.save, now);
    L.recoverChallenges(S.save, now);
  }

  /* ================= 装备栏 ================= */
  var SLOT_ICONS = {
    weapon: '<path d="M20.5 3.5l-.8 4.2-8.6 8.6-2.2-2.2 8.6-8.6z" fill="#e6edf5" stroke="#5a4030" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.6 13.7l2.3 2.3" stroke="#5a4030" stroke-width="2.6" stroke-linecap="round"/><path d="M4.2 19.8l4.2-4.2" stroke="#9a6434" stroke-width="3.2" stroke-linecap="round"/><circle cx="19.6" cy="4" r="1.9" fill="#ffd166" stroke="#5a4030" stroke-width="1.2"/>',
    helmet: '<path d="M4.2 16.2c0-5.4 3.4-9.2 7.8-9.2s7.8 3.8 7.8 9.2v1.6h-4.2v-1.6H8.4v1.6H4.2z" fill="#c7d8ea" stroke="#4a382c" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 4.2c1.8 1.4 2.8 3.4 3.1 5.6" fill="none" stroke="#ff8a3d" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="3.6" r="1.5" fill="#ffd166" stroke="#4a382c" stroke-width="1.2"/>',
    armor: '<path d="M12 3.2l7.2 2.5v6.1c0 4.4-3 7.3-7.2 8.8-4.2-1.5-7.2-4.4-7.2-8.8V5.7z" fill="#d5e3f2" stroke="#4a382c" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 7.4v9.6M8.6 10.4h6.8" stroke="#8fa6bd" stroke-width="1.6" stroke-linecap="round"/>',
    boots: '<path d="M7.6 4.4h5.6v8.2l4.9 2.1c1.3.6 1.7 1.9 1.5 3.3H5.6c-1 0-1.6-.7-1.6-1.6v-1.2c0-.9.4-1.6 1.1-2.1l2.5-1.9z" fill="#d9b98f" stroke="#4a382c" stroke-width="1.5" stroke-linejoin="round"/><path d="M7.6 9.4h5.6" stroke="#b38a58" stroke-width="1.8" stroke-linecap="round"/>',
    necklace: '<path d="M5 5c1 6 4 8.6 7 8.6S18 11 19 5" fill="none" stroke="#4a382c" stroke-width="1.9" stroke-dasharray="2 2.2" stroke-linecap="round"/><path d="M12 12.6l3.4 3.4L12 20.6l-3.4-4.6z" fill="#ff8fb0" stroke="#4a382c" stroke-width="1.5" stroke-linejoin="round"/><circle cx="11.2" cy="15.6" r="1.1" fill="#fff" opacity=".75"/>',
    ring: '<circle cx="12" cy="15.2" r="5.6" fill="none" stroke="#e5a51c" stroke-width="3.2"/><circle cx="12" cy="15.2" r="5.6" fill="none" stroke="#8a5c08" stroke-width="1" opacity=".5"/><path d="M12 9.2l-3-3.4h6z" fill="#7fd8ff" stroke="#2a6a9a" stroke-width="1.3" stroke-linejoin="round"/>'
  };

  var slotEls = {};
  function buildSlots() {
    var wrap = $('slots');
    wrap.innerHTML = '';
    D.SLOTS.forEach(function (slot) {
      var el = doc.createElement('div');
      el.className = 'slot empty';
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', slot.name);
      el.innerHTML = '<span class="s-set" style="display:none">套</span>' +
        '<span class="s-lock" style="display:none">锁</span>' +
        '<span class="s-enh" style="display:none"></span>' +
        '<svg viewBox="0 0 24 24" aria-hidden="true">' + SLOT_ICONS[slot.key] + '</svg>' +
        '<img class="s-art" alt="" style="display:none">' +
        '<img class="s-frame" alt="" style="display:none">' +
        '<span class="s-info"><span class="s-name">' + slot.name + '</span><span class="s-stat">空</span></span>';
      el.addEventListener('click', function () {
        if (S.save.selected === slot.key) return;
        S.save.selected = slot.key;
        renderSlots(); renderDetail();
      });
      wrap.appendChild(el);
      slotEls[slot.key] = el;
    });
  }

  function renderSlots() {
    var sv = S.save;
    D.SLOTS.forEach(function (slot) {
      var it = sv.equipped[slot.key], el = slotEls[slot.key];
      var rar = it ? D.RARITIES[it.rar] : null;
      var enhLv = sv.slotEnh[slot.key] || 0;
      el.classList.toggle('empty', !it);
      el.classList.toggle('sel', sv.selected === slot.key);
      el.style.setProperty('--rar', rar ? rar.color : 'transparent');
      var enh = el.querySelector('.s-enh'), set = el.querySelector('.s-set'), lk = el.querySelector('.s-lock');
      var sArt = el.querySelector('.s-art'), sSvg = el.querySelector('svg'), sFrame = el.querySelector('.s-frame');
      var aNow = artOn();
      if (it) {
        var st = L.itemStats(it, enhLv);
        if (aNow && aNow.equipUrl(it)) {
          sArt.src = aNow.equipUrl(it); sArt.style.display = ''; sSvg.style.display = 'none';
          if (sFrame) { sFrame.src = aNow.frameUrl(it.rar); sFrame.style.display = ''; }
        } else { sArt.style.display = 'none'; sSvg.style.display = ''; if (sFrame) sFrame.style.display = 'none'; }
        el.querySelector('.s-name').textContent = rar.name + '·' + slot.name;
        el.querySelector('.s-stat').textContent = L.statShort(st.key, st.value);
        enh.style.display = enhLv > 0 ? '' : 'none';
        enh.textContent = '+' + enhLv;
        var setDef = it.set ? D.SET_BY_ID[it.set] : null;
        set.style.display = setDef ? '' : 'none';
        if (setDef) { set.textContent = setDef.glyph; set.style.background = setDef.bg; set.style.color = setDef.color; set.style.borderColor = setDef.border; set.title = setDef.name + '套'; }
        lk.style.display = it.lock ? '' : 'none';
      } else {
        el.querySelector('.s-name').textContent = slot.name;
        el.querySelector('.s-stat').textContent = '空';
        enh.style.display = 'none'; set.style.display = 'none'; lk.style.display = 'none';
        if (sFrame) sFrame.style.display = 'none';
        if (aNow) { sArt.src = aNow.emptyUrl(slot.key); sArt.style.display = ''; sSvg.style.display = 'none'; }
        else { if (sArt) sArt.style.display = 'none'; if (sSvg) sSvg.style.display = ''; }
      }
    });
  }

  function renderDetail() {
    var sv = S.save, slot = D.SLOT_BY_KEY[sv.selected], it = sv.equipped[slot.key], btn = $('btnEnhance'), lockBtn = $('btnLockEquip');
    var box = $('detailText');
    if (!it) {
      box.innerHTML = '<b>' + slot.name + '</b>：空槽位，点神灯开出更强的装备会自动换上';
      btn.disabled = true;
      btn.innerHTML = '强化';
      if (lockBtn) { lockBtn.disabled = true; lockBtn.textContent = '锁定'; lockBtn.classList.remove('on'); }
      return;
    }
    var enhLv = sv.slotEnh[slot.key] || 0;
    var rar = D.RARITIES[it.rar], st = L.itemStats(it, enhLv);
    var setDef = it.set ? D.SET_BY_ID[it.set] : null;
    var line1 = '<span style="color:' + rar.color + ';font-weight:800">' + rar.name + '·' + slot.name + '</span> <b>Lv.' + it.ilvl + '</b>' +
      (enhLv > 0 ? ' 强化<b>+' + enhLv + '</b>' : '') + (setDef ? ' <span style="color:' + setDef.color + ';font-weight:800">' + setDef.name + '套</span>' : '') +
      (it.lock ? ' <span style="color:#b1811c;font-weight:800">已锁定</span>' : '');
    var extras = [L.statText(st.key, st.value)];
    (it.affixes || []).forEach(function (a) { extras.push(L.affixText(a)); });
    var line2 = '<span class="ln" style="color:#8a7462;font-size:11.5px">' + extras.join('　') + '</span>';
    var aNow = artOn();
    var dIco = aNow ? '<img class="detail-ico" src="' + aNow.equipUrl(it) + '" style="background-image:url(\'' + aNow.frameUrl(it.rar) + '\')" alt="">' : '';
    box.innerHTML = dIco + line1 + line2 + (it.lock ? '<span class="ln" style="color:#b1811c;font-size:10.5px">已锁定：不会被自动替换，也不会被分解</span>' : '');
    var cost = L.enhanceCost(it, enhLv);
    btn.disabled = sv.gold < cost;
    btn.innerHTML = '强化 <i class="coin-dot"></i>' + fmt(cost);
    if (lockBtn) {
      lockBtn.disabled = false;
      lockBtn.textContent = it.lock ? '解锁' : '锁定';
      lockBtn.classList.toggle('on', !!it.lock);
    }
  }

  /* ================= HUD ================= */
  function stageSuffix(stage) {
    if (L.isChapterBossStage(stage)) return ' · 首领';
    if (L.isBossStage(stage)) return ' · BOSS';
    return '';
  }
  /* v1.8：HUD 第二块——词缀行（主线）/ 规则或今日限制（试炼） */
  function renderAffixRow(sv, ch) {
    var el = $('stageAffix');
    if (!el) return;
    if (ch) {
      var def = L.challengeDef(ch.key), txt, glyph, color;
      if (ch.restriction) {
        var rdef = D.CH_RESTRICTION_BY_KEY[ch.restriction];
        txt = '今日限制：' + (rdef ? rdef.name : ch.restriction);
        glyph = '限'; color = '#3b8cff';
        el._desc = rdef ? (rdef.name + '：' + rdef.desc) : txt;
      } else {
        /* HUD 行用短规则（避免 320 宽撑宽 chip）；完整 desc 留给点击 toast 与开战横幅 */
        txt = def ? (def.rule || def.desc) : '';
        glyph = def ? def.glyph : '试'; color = def ? def.color : '#9aa4b2';
        el._desc = def ? (def.name + '：' + (def.desc || def.rule)) : '';
      }
      el.innerHTML = '<i class="af-g" style="background:' + color + '">' + glyph + '</i><b>' + escHtml(txt) + '</b>';
      el.classList.remove('hidden');
      return;
    }
    var af = Battle.state && Battle.state.affix;
    if (!af) { el.classList.add('hidden'); el.innerHTML = ''; el._desc = ''; return; }
    /* v2.1：无尽塔里程碑进度（本段 10 层已走完几层） */
    var tmHtml = '', tmDesc = '';
    if (sv.stage > D.TOTAL_STORY_STAGES) {
      var layer = sv.stage - D.TOTAL_STORY_STAGES, mod = layer % D.TOWER_MILESTONE;
      tmHtml = '<em class="tm">· 里程碑 ' + (mod === 0 ? D.TOWER_MILESTONE : mod) + '/' + D.TOWER_MILESTONE + '</em>';
      tmDesc = '；无尽塔每 ' + D.TOWER_MILESTONE + ' 层首通给里程碑奖励（金币 / 矿石 / 技能书 / 精华）';
    }
    el.innerHTML = '<i class="af-g" style="background:' + af.color + '">' + af.glyph + '</i><b>' + af.name + '</b><em>' + af.short + '</em>' + tmHtml;
    el.classList.remove('hidden');
    el._desc = af.name + '：' + af.desc + tmDesc;
  }
  function escHtml(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  /* v1.8：限时爆发实时计分估算（伤害 · 预计评级） */
  function renderChScore(ch) {
    var el = $('chScore');
    if (!el) return;
    if (!ch || ch.mode !== 'dps') { el.classList.add('hidden'); el.innerHTML = ''; return; }
    var def = L.challengeDef(ch.key);
    var tier = L.challengeTier('dps', { score: ch.score, power: ch.startedPower || S.power || 1 });
    el.innerHTML = '<i class="af-g" style="background:#f0652f">爆</i><span>伤害 <b>' + fmt(ch.score) + '</b></span><em>· 预计</em>' +
      '<em class="tier" style="background:' + D.CH_TIER_COLOR[tier] + '">' + tier + '</em>';
    el.classList.remove('hidden');
  }
  /* v2.1：技能冷却小图标（战斗区右上，实时倒计时；复用技能图标，?art=0 回退首字） */
  var skillCdSig = '';
  function renderSkillCd(sv, ch, showEvolve) {
    var el = $('skillCd');
    if (!el) return;
    var eq = L.equippedSkills(sv), h = Battle.state && Battle.state.hero;
    var noskill = !!(ch && ch.restriction === 'noskill');
    if (!eq.length || !h) { el.classList.add('hidden'); el.innerHTML = ''; skillCdSig = ''; return; }
    el.classList.remove('hidden');
    el.classList.toggle('low', !!showEvolve);
    el.classList.toggle('off', noskill);
    var key = eq.map(function (x) { return x.slot + ':' + x.skill.key; }).join(',');
    if (skillCdSig !== key) {
      skillCdSig = key;
      var aNow = artOn(), ih = '';
      eq.forEach(function (x) {
        var sk = x.skill;
        ih += '<span class="scd" data-scd="' + x.slot + '" title="' + sk.name + '">' +
          (aNow ? '<img src="' + aNow.skillUrl(sk.key) + '" alt="">' : '<i>' + sk.name.charAt(0) + '</i>') + '<b></b></span>';
      });
      el.innerHTML = ih;
    }
    for (var i = 0; i < eq.length; i++) {
      var slot = eq[i].slot, cd = (h.skillTimers && h.skillTimers[slot]) || 0;
      var item = el.querySelector('.scd[data-scd="' + slot + '"]');
      if (!item) continue;
      var ready = noskill ? false : cd <= 0.05;
      item.classList.toggle('ready', ready);
      var b = item.querySelector('b');
      if (b) b.textContent = ready ? '' : (noskill ? '禁' : (cd >= 9.95 ? String(Math.round(cd)) : cd.toFixed(1)));
    }
  }
  function renderHud() {
    var sv = S.save, info = L.evolveInfo(sv);
    var Bs = Battle.state || {}, ch = Bs.challenge || null;
    $('powerVal').textContent = fmt(S.power);
    $('goldVal').textContent = fmt(sv.gold);
    if (ch) {
      /* v1.8 试炼 HUD：名称 + 剩余时间 / 首领进度 + 进度条 */
      var cdef = L.challengeDef(ch.key);
      $('stageLabel').textContent = cdef ? cdef.name : '试炼';
      var remain = Math.max(0, ch.dur - ch.t);
      if (ch.mode === 'bossrush') $('stageCount').textContent = '首领 ' + Math.min(ch.bossIdx, (D.CH_BOSS.bossrush && D.CH_BOSS.bossrush.count) || 3) + '/' + ((D.CH_BOSS.bossrush && D.CH_BOSS.bossrush.count) || 3);
      else if (ch.mode === 'survive') $('stageCount').textContent = Math.ceil(remain) + 's · 击 ' + (ch.kills || 0);
      else if (ch.mode === 'restrict') $('stageCount').textContent = Math.ceil(remain) + 's';
      else $('stageCount').textContent = Math.ceil(remain) + 's';
      var pct = ch.mode === 'bossrush'
        ? Math.round(Math.min(1, ch.kills / ((D.CH_BOSS.bossrush && D.CH_BOSS.bossrush.count) || 3)) * 100)
        : Math.round(Math.min(1, ch.t / ch.dur) * 100);
      $('stageFill').style.width = pct + '%';
    } else {
      $('stageLabel').textContent = L.stageLabel(sv.stage) + stageSuffix(sv.stage);
      $('stageCount').textContent = sv.kills + '/' + D.ENEMIES_PER_STAGE;
      $('stageFill').style.width = Math.round(sv.kills / D.ENEMIES_PER_STAGE * 100) + '%';
    }
    $('lvText').textContent = 'Lv.' + sv.level + ' ' + L.classOf(sv).name;
    var need = L.expNeed(sv.level);
    $('expFill').style.width = (sv.level >= D.LEVEL_CAP ? 100 : Math.round(sv.exp / need * 100)) + '%';
    $('btnEvolve').classList.toggle('hidden', !!ch || !info.ok);
    renderAffixRow(sv, ch);
    renderChScore(ch);
    renderSkillCd(sv, ch, !ch && info.ok);

    $('chipRare').textContent = '史诗+ ' + (L.rarityChanceAtLeast(sv.lampLv, 3) * 100).toFixed(1) + '%';
    $('chipPity').textContent = '保底 ' + sv.pity + '/' + D.PITY_MAX;
    var cap = L.oilCap(sv.lampLv), oil = Math.floor(sv.oil);
    var oilEl = $('chipOil');
    oilEl.innerHTML = '灯油 <b>' + oil + '</b>/' + cap;
    oilEl.classList.toggle('low', oil < 1);
    $('btnLamp').disabled = oil < 1;
    $('btnTen').disabled = oil < D.TEN_PULL_COST;
    $('lampLv').textContent = 'Lv.' + sv.lampLv;
    var up = L.lampUpgradeCost(sv.lampLv);
    $('upCost').textContent = fmt(up);
    $('btnUpLamp').disabled = sv.gold < up;
    $('btnComp').textContent = '同伴 ' + sv.companions.unlocked.length + '/' + D.COMPANIONS.length;
    /* v1.7：灯焰爆发充能环 / 2 倍速按钮 */
    var bb = $('btnBurst'), hb = Bs.hero;
    if (bb && hb) {
      var rp = Math.max(0, Math.min(1, (hb.rage || 0) / D.BURST.max));
      bb.style.setProperty('--p', Math.round(rp * 100));
      bb.classList.toggle('full', (hb.rage || 0) >= D.BURST.max);
      bb.classList.toggle('charging', (hb.rage || 0) < D.BURST.max);
      bb.classList.toggle('off', !!(ch && ch.restriction === 'noburst'));
    }
    var sb = $('btnSpeed');
    if (sb) {
      var canF = L.canFast(sv);
      sb.classList.toggle('hidden', !canF);
      var sm = L.speedMul(sv);
      sb.textContent = sm + 'x';
      sb.classList.toggle('on', sm > 1);
    }
    var qb = $('btnQuit');
    if (qb) qb.classList.toggle('hidden', !ch);
    updateNav();
    syncMusic();
  }

  /* ================= 导航角标（副本 / 矿山 / 庄园 / 成就） ================= */
  function setBadge(id, n, alert) {
    var el = $(id); if (!el) return;
    el.textContent = n > 0 ? (n > 99 ? '99+' : String(n)) : '';
    el.style.display = n > 0 ? '' : 'none';
    el.classList.toggle('alert', !!alert);
  }
  function updateNav() {
    var sv = S.save, now = Date.now();
    L.recoverChallenges(sv, now);
    L.recoverPicks(sv, now);
    var dsum = 0;
    D.CHALLENGES.forEach(function (c) { dsum += ((sv.challenges && sv.challenges[c.key]) || {}).n || 0; });
    setBadge('badgeDungeon', dsum, false);
    setBadge('badgeMine', Math.floor(sv.mine.picks), false);
    var ripe = 0;
    for (var i = 0; i < D.MANOR_PLOTS; i++) if (L.plotState(sv, i, now) === 'ripe') ripe++;
    setBadge('badgeManor', ripe, true);
    var claim = 0;
    D.ACHIEVEMENTS.forEach(function (a) { if (L.achStatus(sv, a) === 'claim') claim++; });
    setBadge('badgeAch', claim, true);
    var bagN = L.bagItems(sv).length;
    setBadge('badgeBag', bagN, bagN >= L.bagCapacity(sv));
  }
  /* 根据当前界面/关卡切换 BGM：主界面/弹窗 title、庄园/矿山 manor、BOSS boss、塔 tower、普通战斗 battle */
  function desiredMusicMode() {
    if (!S.save) return 'title';
    if (modalOpen()) {
      var t = $('modalTitle').textContent || '';
      if (t === '庄园' || t === '矿山') return 'manor';
      return 'title';
    }
    var sv = S.save;
    if (Battle.state && Battle.state.challenge) return 'boss'; /* v1.8：试炼中统一用首领曲 */
    if (sv.stage > D.TOTAL_STORY_STAGES) return 'tower';
    if (L.isBossStage(sv.stage)) return 'boss';
    return 'battle';
  }
  function syncMusic() { if (A && A.music) A.music(desiredMusicMode()); }
  function renderAll() {
    renderSlots(); renderDetail(); renderHud(); updateRosterBtn();
  }

  function itemTag(it) {
    var r = D.RARITIES[it.rar], slot = D.SLOT_BY_KEY[it.slot];
    var sd = it.set ? D.SET_BY_ID[it.set] : null;
    return '<b style="color:' + r.color + '">' + r.name + '·' + slot.name + '</b>' + (sd ? ' <span style="color:' + sd.color + ';font-weight:800">' + sd.name + '套</span>' : '');
  }

  /* ================= 点灯 ================= */
  /* 单次开装备（点灯 / 装备副本共用）：掉落判定统一走 L.resolveDrop
     （更强且部位未锁定 → 自动换上；否则按自动分解线分解或进背包；满包按规则腾位） */
  function pullOne(minRar, slotKey) {
    var sv = S.save;
    var drop = L.rollDrop(sv.lampLv, sv.pity, Math.random, minRar || 0, slotKey || null);
    sv.pity = drop.pity; sv.totalLamps++;
    var item = drop.item;
    if (item.rar >= 5 && sv.flags) sv.flags.myth = true;
    var res = L.resolveDrop(sv, item);
    if (res.action === 'equipped') {
      applyStats({ healDelta: true });
      return { kind: 'equipped', item: item, delta: res.delta, gold: res.gold || 0, old: res.old };
    }
    if (res.action === 'bagged') {
      return { kind: 'bagged', item: item, gold: res.gold || 0, autoSold: res.autoSold || 0, locked: res.locked, protected: !!res.protected, breakInfo: res.breakInfo || null };
    }
    return { kind: 'salvaged', item: item, gold: res.gold || 0, bagFull: res.bagFull, locked: res.locked, protected: !!res.protected, breakInfo: res.breakInfo || null };
  }

  function doPull(times) {
    applyOilRegen();
    var sv = S.save;
    if (times === 1 && sv.oil < 1) { showToast('灯油不足，每 ' + D.OIL_REGEN_SEC + ' 秒恢复 1 点'); A.sfx('error'); return; }
    if (times > 1 && sv.oil < D.TEN_PULL_COST) { showToast('灯油不足（连开需要 ' + D.TEN_PULL_COST + ' 点）'); A.sfx('error'); return; }
    var n = times > 1 ? D.TEN_PULL_COST : 1;
    var totalGain = 0, replaced = 0, bagged = 0, bestRar = -1, salvageTotal = 0, lastReplaced = null, lastDrop = null, lastBagged = null, inherited = 0, protectedCount = 0;
    for (var i = 0; i < n; i++) {
      sv.oil -= 1;
      var res = pullOne();
      var item = res.item;
      salvageTotal += res.gold || 0;
      if (res.kind === 'equipped') {
        totalGain += res.delta; replaced++;
        if (item.rar > bestRar) bestRar = item.rar;
        var enhLv = sv.slotEnh[item.slot] || 0;
        if (enhLv > inherited) inherited = enhLv;
        lastReplaced = { it: item, delta: res.delta, enh: enhLv, oldGold: res.gold || 0 };
      } else if (res.kind === 'bagged') {
        bagged++;
        if (res.protected) protectedCount++;
        lastBagged = { it: item, gold: res.gold || 0, autoSold: res.autoSold || 0, protected: !!res.protected, breakInfo: res.breakInfo || null };
      } else {
        lastDrop = { it: item, gold: res.gold || 0, bagFull: res.bagFull, locked: res.locked, protected: !!res.protected, breakInfo: res.breakInfo || null };
      }
    }
    if (times === 1) {
      if (lastReplaced) {
        setTicker('开灯：' + itemTag(lastReplaced.it) + ' Lv.' + lastReplaced.it.ilvl +
          (lastReplaced.enh > 0 ? '（部位强化+' + lastReplaced.enh + '）' : '') +
          ' → <span class="good">已换上　战力 +' + lastReplaced.delta + '</span>' +
          (lastReplaced.oldGold > 0 ? '，换下分解 +' + lastReplaced.oldGold + ' 金币' : ''));
      } else if (lastBagged) {
        if (lastBagged.protected) {
          var bi1 = lastBagged.breakInfo || {};
          setTicker('开灯：' + itemTag(lastBagged.it) + ' Lv.' + lastBagged.it.ilvl + ' → <span class="good">会拆散' + (bi1.name || '') + '套（' + bi1.before + '→' + bi1.after + '），已放入背包</span>' +
            (lastBagged.autoSold > 0 ? '（满包自动分解 +' + lastBagged.autoSold + ' 金币）' : ''));
        } else {
          setTicker('开灯：' + itemTag(lastBagged.it) + ' Lv.' + lastBagged.it.ilvl + ' → <span class="good">已放入背包</span>' +
            (lastBagged.autoSold > 0 ? '（满包自动分解 +' + lastBagged.autoSold + ' 金币）' : ''));
        }
      } else if (lastDrop) {
        if (lastDrop.protected) {
          var bi2 = lastDrop.breakInfo || {};
          setTicker('开灯：' + itemTag(lastDrop.it) + ' Lv.' + lastDrop.it.ilvl + ' → 会拆散' + (bi2.name || '') + '套（' + bi2.before + '→' + bi2.after + '），背包已满 → 分解 +' + lastDrop.gold + ' 金币');
        } else {
          setTicker('开灯：' + itemTag(lastDrop.it) + ' Lv.' + lastDrop.it.ilvl +
            (lastDrop.locked ? '，部位已锁定' : '，不如身上的') + ' → 分解 +' + lastDrop.gold + ' 金币' + (lastDrop.bagFull ? '（背包已满）' : ''));
        }
      }
    } else {
      setTicker('连开 ' + n + ' 次：换上 <b>' + replaced + '</b> 件' +
        (bestRar >= 0 ? '（最高 ' + D.RARITIES[bestRar].name + (inherited > 0 ? '，部位强化+' + inherited : '') + '）' : '') +
        (bagged > 0 ? '，入包 ' + bagged + ' 件' : '') +
        (protectedCount > 0 ? '（套装保护 ' + protectedCount + ' 件）' : '') +
        (totalGain > 0 ? '，<span class="good">战力 +' + totalGain + '</span>' : '') +
        (salvageTotal > 0 ? '，分解 +' + salvageTotal + ' 金币' : ''));
    }
    if (times === 1) A.sfx('lamp');
    if (replaced > 0) { popSlot(lastReplaced.it.slot); A.sfx('equip'); }
    else if (salvageTotal > 0) A.sfx('gold');
    if (totalGain > 0) floatGain('+' + totalGain + ' 战力', '#2fa85a');
    else if (bagged > 0) floatGain('入包 +' + bagged + ' 件', '#c98a4b');
    else if (salvageTotal > 0) floatGain('+' + salvageTotal + ' 金币', '#d98a12');
    var btn = $('btnLamp');
    btn.classList.remove('burst'); void btn.offsetWidth; btn.classList.add('burst');
    if (bestRar >= 4) showToast('手气不错！开出了' + D.RARITIES[bestRar].name + '装备', 1900);
    renderAll();
    writeSave();
  }

  function doEnhance() {
    var sv = S.save, slot = D.SLOT_BY_KEY[sv.selected], it = sv.equipped[slot.key];
    if (!it) return;
    var enhLv = sv.slotEnh[slot.key] || 0;
    var cost = L.enhanceCost(it, enhLv);
    if (sv.gold < cost) return;
    sv.gold -= cost; sv.slotEnh[slot.key] = enhLv + 1;
    if (sv.slotEnh[slot.key] >= 20 && sv.flags) sv.flags.enh20 = true;
    var oldP = S.power;
    applyStats({ healDelta: true });
    var d = S.power - oldP;
    A.sfx('enh');
    popSlot(slot.key);
    setTicker(itemTag(it) + ' 强化到 <b>+' + sv.slotEnh[slot.key] + '</b>（强化跟着部位走，换装不掉），<span class="good">战力 +' + d + '</span>');
    floatGain('+' + d + ' 战力', '#2fa85a');
    renderAll();
    writeSave();
  }

  function doToggleEquipLock() {
    var sv = S.save, slot = D.SLOT_BY_KEY[sv.selected], it = sv.equipped[slot.key];
    if (!it) return;
    var locked = L.toggleEquipLock(sv, slot.key);
    A.sfx('enh');
    setTicker(itemTag(it) + (locked ? ' 已<b>锁定</b>：不会被自动替换，也不会被分解' : ' 已<b>解锁</b>：恢复自动替换与分解'));
    renderAll();
    writeSave();
  }

  function doUpLamp() {
    var sv = S.save, cost = L.lampUpgradeCost(sv.lampLv);
    if (sv.gold < cost) return;
    sv.gold -= cost; sv.lampLv++;
    applyOilRegen();
    A.sfx('uplane');
    showToast('神灯升到 Lv.' + sv.lampLv + '：装备等级提升，史诗概率 ' + (L.rarityChanceAtLeast(sv.lampLv, 3) * 100).toFixed(1) + '%', 2200);
    setTicker('神灯升到 <b>Lv.' + sv.lampLv + '</b>：之后装备等级更高、高品质更常见、灯油上限也提升了');
    renderAll();
    writeSave();
  }

  /* ================= 转职 ================= */
  var CLS_COLORS = {
    novice: '#9aa4b2', warrior: '#ff7a4d', mage: '#5b8cff', archer: '#42c078',
    berserker: '#ff5a45', paladin: '#f2a63a', elementalist: '#ff7a2d', arcanist: '#8f6bff', ranger: '#2fb37a', demonhunter: '#6a4fd0'
  };
  function openEvolveModal() {
    var sv = S.save, info = L.evolveInfo(sv);
    if (!info.ok) return;
    var cur = L.classOf(sv);
    var title = cur.tier === 0 ? '选择职业' : '选择进阶';
    var html = '<p style="margin-bottom:10px">' + (cur.tier === 0 ? '达到 Lv.10，选择你的第一条道路。' : '达到 Lv.25，在现有职业上选择进阶方向。') + '选定后立即生效。</p>';
    info.options.forEach(function (key) {
      var c = D.CLASSES[key];
      var ownKeys = D.CLASS_OWN_SKILLS[key] || [];
      var sig = D.SKILLS[ownKeys[0]];
      var extraNames = ownKeys.slice(1).map(function (k) { return D.SKILLS[k].name; });
      var skTxt = sig ? ('招牌技能「' + sig.name + '」：' + sig.desc + (extraNames.length ? '；另解锁「' + extraNames.join('」「') + '」' : '')) : '';
      html += '<button class="opt-card" data-cls="' + key + '">' +
        '<span class="opt-icon" style="background:' + (CLS_COLORS[key] || '#9aa4b2') + '">' + c.name.charAt(0) + '</span>' +
        '<span class="opt-body"><span class="opt-name">' + c.name + '</span>' +
        '<div class="opt-desc">' + c.desc + '</div>' +
        '<div class="opt-skill">' + skTxt + '</div></span>' +
        '<span class="opt-go">选择</span></button>';
    });
    html += '<div class="m-actions"><button class="btn btn-ghost" id="mCancel">再想想</button></div>';
    openModal(title, html, function (body) {
      body.querySelector('#mCancel').onclick = closeModal;
      var cards = body.querySelectorAll('.opt-card');
      for (var i = 0; i < cards.length; i++) {
        cards[i].onclick = function () { pickClass(this.getAttribute('data-cls')); };
      }
    });
  }
  function pickClass(key) {
    var sv = S.save;
    var prevSkills = sv.skills.slice(), prevSlots = L.skillSlotCount(sv);
    if (!L.evolve(sv, key)) return;
    applyStats({ fullHeal: true });
    closeModal();
    A.sfx('evolve');
    var c = D.CLASSES[key];
    var newSlots = L.skillSlotCount(sv);
    var gainedNames = [];
    for (var i = 0; i < sv.skills.length; i++) {
      if (sv.skills[i] && prevSkills.indexOf(sv.skills[i]) < 0) gainedNames.push(D.SKILLS[sv.skills[i]].name);
    }
    Battle.showBanner('转职成功！', c.name + (newSlots > prevSlots ? ' · 技能槽 ' + newSlots : ''), 1.9);
    if (Battle.spawnFx) Battle.spawnFx('level', null, null, 1.05, '#ffd166');
    setTicker('转职为 <b>' + c.name + '</b>：' + c.desc +
      (gainedNames.length ? '；获得技能「' + gainedNames.join('、') + '」' : '') +
      (newSlots > prevSlots ? '，解锁第 ' + newSlots + ' 个技能槽' : ''));
    if (newSlots > prevSlots) showToast('解锁第 ' + newSlots + ' 个技能槽' + (gainedNames.length ? '：' + gainedNames.join('、') : ''), 2200);
    floatGain('+' + c.name, CLS_COLORS[key] || '#e07a00');
    renderAll();
    writeSave();
  }

  /* ================= 同伴 ================= */
  function compRowHtml(c) {
    var sv = S.save, unlocked = sv.companions.unlocked.indexOf(c.key) >= 0, on = sv.companions.team.indexOf(c.key) >= 0;
    var col = { miner: '#c08a45', sprite: '#4fb8e8', fox: '#ff7a3d', turtle: '#3f9e66' }[c.key] || '#888';
    var html = '<div class="comp-row' + (unlocked ? '' : ' locked') + '">' +
      '<span class="comp-avatar" style="background:' + col + '">' + c.name.charAt(0) + '</span>' +
      '<span class="comp-body"><div class="comp-name">' + c.name + '</div><div class="comp-desc">' + c.desc + '</div></span>';
    if (unlocked) {
      var full = sv.companions.team.length >= L.teamSize(sv) && !on;
      html += '<button class="btn comp-btn ' + (on ? 'on' : 'off') + (full ? ' full' : '') + '" data-comp="' + c.key + '">' + (on ? '已上阵' : full ? '已满' : '上阵') + '</button>';
    } else {
      html += '<span class="comp-desc" style="flex:none;text-align:right">' + (c.unlockShort || ('第 ' + c.unlockStage + ' 关')) + '<br>解锁</span>';
    }
    return html + '</div>';
  }
  /* 根据当前存档重新生成同伴弹窗内容（每次上阵/下阵后都要重建，不能用旧 HTML） */
  function compModalHtml() {
    var sv = S.save, cap = L.teamSize(sv);
    var names = sv.companions.team.map(function (k) { return D.COMPANION_BY_KEY[k].name; });
    return '<p style="margin-bottom:9px;font-size:12px">击败对应关卡的 BOSS 或达成条件解锁同伴；当前最多上阵 ' + cap + ' 只' +
      (cap < 3 ? '（通关第 ' + D.TEAM_SLOTS_UNLOCK + ' 关再 +1 位）' : '') + '，加成全程生效。<br>' +
      '当前上阵：<span style="color:#3b2a23;font-weight:800">' + (names.length ? names.join('、') : '无') + '</span>（' + sv.companions.team.length + '/' + cap + '）</p>' +
      D.COMPANIONS.map(compRowHtml).join('') +
      '<div class="m-actions"><button class="btn btn-primary" id="mOk">知道了</button></div>';
  }
  function openCompModal() { bindCompModal(compModalHtml()); }
  function bindCompModal(html) {
    openModal('同伴', html, function (body) {
      body.querySelector('#mOk').onclick = closeModal;
      var btns = body.querySelectorAll('[data-comp]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].onclick = function () {
          var key = this.getAttribute('data-comp');
          if (L.toggleTeam(S.save, key)) {
            applyStats({ healDelta: true });
            A.sfx('enh');
            renderAll(); writeSave();
            bindCompModal(compModalHtml()); /* 用最新状态重建弹窗，按钮/文字立即更新 */
          } else {
            showToast('同伴位已满（最多上阵 ' + L.teamSize(S.save) + ' 只），先下阵一只再上阵新的', 2000);
          }
        };
      }
    });
  }

  /* ================= 人物面板 ================= */
  function signPct(x) { return (x >= 0 ? '+' : '') + Math.round(x * 100) + '%'; }
  function tierLabel(cls) { return cls.tier === 0 ? '未转职' : cls.tier === 1 ? '一转' : '进阶'; }
  function openCharModal() {
    var sv = S.save, st = S.stats, cls = L.classOf(sv);
    var need = L.expNeed(sv.level);
    var expPct = sv.level >= D.LEVEL_CAP ? 100 : Math.min(100, Math.round(sv.exp / need * 100));
    var active = L.equippedSkills(sv);
    var slotCount = L.skillSlotCount(sv);
    var cell = function (label, val) { return '<div class="cp-cell"><span>' + label + '</span><b>' + val + '</b></div>'; };
    var trait = function (label, val) { return '<div class="cp-trait"><span>' + label + '</span><b>' + val + '</b></div>'; };
    var setBlocks = D.SETS.map(function (set) {
      var cnt = (st.setCounts && st.setCounts[set.id]) || 0;
      var rows = set.rules.map(function (r) {
        var on = cnt >= r.pieces;
        return '<div class="cp-set-row' + (on ? ' on' : '') + '"><span>' + r.pieces + ' 件</span><b>' + r.text + '</b><em>' + (on ? '已激活' : '未激活') + '</em></div>';
      }).join('');
      return '<div class="cp-set-name" style="color:' + set.color + '"><i class="cp-set-glyph" style="background:' + set.bg + ';border-color:' + set.border + ';color:' + set.color + '">' + set.glyph + '</i>' + set.name + '套<em>' + cnt + ' / ' + D.SLOTS.length + ' 件</em></div>' + rows;
    }).join('');
    var rSlots = L.runeSlotCount(sv), runeActive = 0, runeRows = '';
    for (var ri = 0; ri < D.RUNE_SLOTS_UNLOCK.length; ri++) {
      var rk = sv.runes[ri], rdef = rk ? D.RUNE_BY_KEY[rk] : null;
      if (ri < rSlots && rdef) {
        runeActive++;
        runeRows += '<div class="rn-row"><span class="rn-idx">符' + (ri + 1) + '</span>' +
          (artOn() ? '<img class="rn-art" src="' + artOn().runeUrl(rk) + '" alt="">' : '') +
          '<div class="rn-body"><div class="rn-name">' + rdef.name + '<em>' + rdef.need + '</em></div><div class="rn-desc">' + rdef.desc + '</div></div>' +
          '<button class="btn sk-btn" data-rnslot="' + ri + '">更换</button></div>';
      } else {
        runeRows += '<div class="rn-row locked"><span class="rn-idx">符' + (ri + 1) + '</span>' +
          '<div class="rn-body"><div class="rn-name">未解锁</div><div class="rn-desc">达到 Lv.' + D.RUNE_SLOTS_UNLOCK[ri] + ' 解锁第 ' + (ri + 1) + ' 个符文槽</div></div></div>';
      }
    }
    /* v2.1：计入战斗特性的新钩子（灯焰爆发倍率 / 对普通怪伤害） */
    var rSlots = L.relicSlotCount(sv), relicActive = 0, relicRows = '';
    for (var qi = 0; qi < D.RELIC_SLOTS_UNLOCK.length; qi++) {
      var qk = sv.relics[qi], qdef = qk ? D.RELIC_BY_KEY[qk] : null;
      if (qi >= rSlots) {
        relicRows += '<div class="rl-row locked"><span class="rl-idx">遗' + (qi + 1) + '</span>' +
          '<div class="rn-body"><div class="rn-name">未解锁</div><div class="rn-desc">通关第 ' + D.RELIC_SLOTS_UNLOCK[qi] + ' 关解锁第 ' + (qi + 1) + ' 个遗物槽</div></div></div>';
      } else if (qdef) {
        relicActive++;
        relicRows += '<div class="rl-row"><span class="rl-idx" style="background:' + qdef.color + '">' + qdef.glyph + '</span>' +
          '<div class="rn-body"><div class="rn-name">' + qdef.name + '<em>' + qdef.need + '</em></div><div class="rn-desc">' + qdef.desc + '</div></div>' +
          '<button class="btn sk-btn" data-rlslot="' + qi + '">更换</button></div>';
      } else {
        relicRows += '<div class="rl-row empty"><span class="rl-idx">遗' + (qi + 1) + '</span>' +
          '<div class="rn-body"><div class="rn-name">空遗物槽</div><div class="rn-desc">已解锁遗物 ' + L.unlockedRelics(sv).length + ' / ' + D.RELICS.length + '，点击选择（部分遗物带代价，请按需取舍）</div></div>' +
          '<button class="btn sk-btn" data-rlslot="' + qi + '">装备</button></div>';
      }
    }
    /* v2.1：菇灵觉醒（Lv.60 天赋） */
    var awOn = L.talentUnlocked(sv), awN = L.talentCount(sv), awEss = sv.essence || 0;
    var TAL_NUM = ['一', '二', '三'];
    var talentHtml = '';
    D.TALENT_BRANCHES.forEach(function (br) {
      var rows = (D.TALENT_BY_BRANCH[br.key] || []).map(function (tl) {
        var stt = L.talentState(sv, tl), btn;
        if (stt === 'owned') btn = '<button class="btn tl-btn done" data-talent="' + tl.id + '" disabled>已参悟</button>';
        else if (stt === 'level') btn = '<button class="btn tl-btn" data-talent="' + tl.id + '" disabled>需 Lv.' + D.TALENT_UNLOCK_LV + '</button>';
        else if (stt === 'prime') { var nd = D.TALENT_BY_ID[tl.need]; btn = '<button class="btn tl-btn" data-talent="' + tl.id + '" disabled>需「' + (nd ? nd.name : tl.need) + '」</button>'; }
        else if (stt === 'poor') btn = '<button class="btn tl-btn" data-talent="' + tl.id + '" disabled>精华 ' + fmt(tl.cost) + '</button>';
        else btn = '<button class="btn tl-btn on" data-talent="' + tl.id + '">参悟 · ' + fmt(tl.cost) + '</button>';
        return '<div class="tl-row' + (stt === 'owned' ? ' owned' : '') + '"><span class="rl-idx tl-idx" style="background:' + br.color + '">' + TAL_NUM[tl.tier - 1] + '</span>' +
          '<div class="rn-body"><div class="rn-name">' + tl.name + '<em>' + tl.desc + '</em></div>' +
          '<div class="rn-desc">第 ' + tl.tier + ' 层 · 花费 ' + fmt(tl.cost) + ' 精华' + (stt === 'owned' ? ' · 已参悟' : '') + '</div></div>' + btn + '</div>';
      }).join('');
      talentHtml += '<div class="tl-branch"><div class="tl-head"><i style="background:' + br.bg + ';color:' + br.color + ';border-color:' + br.color + '">' + br.name + '</i><b>' + br.title + '</b><span>' + br.desc + '</span></div>' + rows + '</div>';
    });
    var awakenNote = awOn ? '' : '<div class="aw-note">达到 Lv.' + D.TALENT_UNLOCK_LV + ' 开启：满级后击杀经验按 ' + Math.round(D.ESSENCE_RATE * 100) + '% 转化为菇灵精华，无尽塔里程碑也会产出精华。</div>';
    var skLv = sv.skillLv || 1, skCost = L.skillUpCost(skLv), skMaxed = skLv >= D.SKILL_LV_MAX;
    var skAfford = (sv.books || 0) >= skCost && !skMaxed;
    var skBtn = skMaxed ? '<button class="btn cp-skill-btn" id="btnSkillUp" disabled>已满级</button>'
      : '<button class="btn cp-skill-btn ' + (skAfford ? 'btn-primary' : 'btn-ghost') + '" id="btnSkillUp"' + (skAfford ? '' : ' disabled') + '>升级 · 技能书 ' + skCost + '</button>';
    var skillRows = '';
    for (var si = 0; si < D.SKILL_SLOT_MAX; si++) {
      var skKey = sv.skills[si], sk = skKey ? D.SKILLS[skKey] : null;
      if (si < slotCount && sk) {
        var kindTxt = sk.target === 'self' ? (sk.shield ? '护盾' : '增益') : (sk.target === 'all' ? '群体' : sk.target === 'maxHp' ? '单体' : '近战');
        skillRows += '<div class="sk-row"><span class="sk-idx">' + (si + 1) + '</span>' +
          (artOn() ? '<img class="sk-art" src="' + artOn().skillUrl(skKey) + '" alt="">' : '') +
          '<div class="sk-body"><div class="sk-name">' + sk.name + '<em>' + kindTxt + '</em></div>' +
          '<div class="sk-desc">' + sk.desc + '</div>' +
          '<div class="sk-meta">冷却 ' + (sk.cd * st.skillCd).toFixed(1) + ' 秒' + (sk.mult ? ' · 技能伤害 ' + Math.round(sk.mult * st.skillDmg * 100) + '%' : '') + '</div></div>' +
          '<button class="btn sk-btn" data-skslot="' + si + '">更换</button></div>';
      } else {
        skillRows += '<div class="sk-row locked"><span class="sk-idx">' + (si + 1) + '</span>' +
          '<div class="sk-body"><div class="sk-name">未解锁</div><div class="sk-desc">' + (si === 1 ? '一转（Lv.10 选择职业）解锁第 2 个技能槽' : '进阶（Lv.25 转职）解锁第 3 个技能槽') + '</div></div></div>';
      }
    }
    var teamHtml = sv.companions.team.length
      ? '<div class="cp-comps">' + sv.companions.team.map(function (k) {
          var c = D.COMPANION_BY_KEY[k];
          return '<div class="cp-comp"><b>' + c.name + '</b><span>' + c.desc + '</span></div>';
        }).join('') + '</div>'
      : '<div class="cp-empty">暂无上阵同伴（首次击败第 5 关 BOSS 解锁矿工菇）</div>';
    /* v1.7：构筑预设 3 槽 */
    var presetCards = '';
    for (var pi0 = 0; pi0 < D.PRESET_SLOTS; pi0++) {
      var pinfo = L.presetInfo(sv, pi0);
      var pSum, pActs;
      if (pinfo.filled) {
        var pBits = [];
        pBits.push((pinfo.setText ? pinfo.setText + ' · ' : '') + (pinfo.itemCount ? pinfo.itemCount + ' 件装备' : '无装备'));
        if (pinfo.skills.length) pBits.push('技能 ' + pinfo.skills.length);
        if (pinfo.runes.length) pBits.push('符文 ' + pinfo.runes.length);
        if (pinfo.team.length) pBits.push('同伴 ' + pinfo.team.length);
        pSum = pBits.join(' · ') + (pinfo.missingCount ? ' <em class="cp-preset-miss">' + pinfo.missingCount + ' 件已失效</em>' : '');
        pActs = '<button class="btn btn-primary cp-preset-btn" data-psapply="' + pi0 + '">应用</button>' +
          '<button class="btn btn-ghost cp-preset-btn" data-pssave="' + pi0 + '">覆盖</button>' +
          '<button class="btn btn-ghost cp-preset-btn cp-preset-clear" data-psclear="' + pi0 + '">清空</button>';
      } else {
        pSum = '空预设：保存当前装备、技能、符文与上阵同伴';
        pActs = '<button class="btn btn-soft cp-preset-btn" data-pssave="' + pi0 + '">保存当前</button>';
      }
      presetCards += '<div class="cp-preset' + (pinfo.filled ? '' : ' empty') + '">' +
        '<div class="cp-preset-head"><b>预设 ' + (pi0 + 1) + '</b><span>' + (pinfo.filled ? '已保存' : '未保存') + '</span></div>' +
        '<div class="cp-preset-sum">' + pSum + '</div>' +
        '<div class="cp-preset-acts">' + pActs + '</div></div>';
    }
    var presetHtml = '<div class="cp-title">构筑预设<em>3 槽 · 一键切换</em></div><div class="cp-preset-list">' + presetCards + '</div>';
    var html =
      '<div class="cp-roster-row"><span>当前角色：<b>' + escHtml(sv.name || '冒险者') + '</b> · 槽位 ' + (S.profile.active + 1) + '/' + D.ROSTER_MAX + '</span><button class="btn btn-soft cp-roster-btn" id="cpRoster">切换角色</button></div>' +
      '<div class="char-head">' +
        '<span class="char-avatar" style="background:' + (CLS_COLORS[sv.cls] || '#9aa4b2') + '">' + (artOn() ? '<img class="char-avatar-img" src="' + artOn().avatarUrl(sv.cls) + '" alt="">' : cls.name.charAt(0)) + '</span>' +
        '<div class="char-id"><div class="char-name">Lv.' + sv.level + ' ' + cls.name + '<i class="char-tier">' + tierLabel(cls) + '</i></div>' +
        '<div class="char-exp"><i><b style="width:' + expPct + '%"></b></i><span>' + (sv.level >= D.LEVEL_CAP ? '已满级' : '经验 ' + fmt(sv.exp) + '/' + fmt(need)) + '</span></div></div>' +
        '<div class="char-power"><em>战力</em><b>' + fmt(S.power) + '</b></div>' +
      '</div>' +
      presetHtml +
      '<div class="cp-title">核心属性</div>' +
      '<div class="cp-grid">' +
        cell('攻击', fmt(st.atk)) + cell('生命', fmt(st.hp)) + cell('防御', fmt(st.def)) +
        cell('攻速', st.spd.toFixed(2) + '/秒') + cell('暴击率', (st.crit * 100).toFixed(1) + '%') + cell('暴击伤害', Math.round(st.critMult * 100) + '%') +
      '</div>' +
      '<div class="cp-title">战斗特性</div>' +
      '<div class="cp-traits">' +
        trait('攻击加成', signPct(st.atkPct)) +
        trait('吸血', (st.lifesteal * 100).toFixed(1) + '%') +
        trait('技能增伤', signPct(st.skillDmg / (D.BAL.skillScale || 1) - 1)) +
        trait('技能冷却', signPct(st.skillCd - 1)) +
        trait('对 BOSS 伤害', signPct(st.bossDmg - 1)) +
        trait('受到伤害', signPct(st.dmgTaken - 1)) +
        trait('反伤', Math.round(st.thorns * 100) + '%') +
        trait('金币获取', signPct(st.goldMul - 1)) +
        trait('灯焰爆发', '×' + (D.BURST.mult + (st.burstMultAdd || 0)).toFixed(1)) +
        trait('对普通怪', signPct((st.normalDmgMul || 1) - 1)) +
      '</div>' +
      '<div class="char-res"><span>矿石 <b>' + fmt(sv.mine.ore) + '</b></span><span>技能书 <b>' + fmt(sv.books || 0) + '</b></span><span>镐子 <b>' + sv.mine.picks + '/' + D.MINE.picksMax + '</b></span><span>累计点灯 <b>' + fmt(sv.totalLamps) + '</b></span><span>菇灵精华 <b>' + fmt(awEss) + '</b></span></div>' +
      '<div class="cp-title">套装效果<em>3 套</em></div>' +
      '<div class="cp-set">' + setBlocks + '</div>' +
      '<div class="cp-title">职业与技能<em>技能槽 ' + active.length + ' / ' + slotCount + '</em></div>' +
      '<div class="cp-class"><div class="cp-class-name">' + cls.name + '<span>' + cls.desc + '</span></div>' +
        '<div class="sk-list">' + skillRows + '</div>' +
        '<div class="cp-skill-row"><span>技能等级 <b>Lv.' + (sv.skillLv || 1) + '</b>（每级 +' + Math.round(D.SKILL_LV_STEP * 100) + '% 技能伤害 / 护盾 / 治疗）</span>' + skBtn + '</div></div>' +
      '<div class="cp-title">符文<em>符文槽 ' + runeActive + ' / ' + D.RUNE_SLOTS_UNLOCK.length + '</em></div>' +
      '<div class="rn-list">' + runeRows + '</div>' +
      '<div class="cp-title">遗物<em>遗物槽 ' + relicActive + ' / ' + D.RELIC_SLOTS_UNLOCK.length + '</em></div>' +
      '<div class="rl-list">' + relicRows + '</div>' +
      '<div class="cp-title">菇灵觉醒<em>精华 ' + fmt(awEss) + ' · 已参悟 ' + awN + ' / ' + D.TALENTS.length + '</em></div>' +
      awakenNote + '<div class="tl-list">' + talentHtml + '</div>' +
      '<div class="cp-title">上阵同伴<em>' + sv.companions.team.length + ' / ' + L.teamSize(sv) + '</em></div>' +
      teamHtml +
      '<div class="m-actions m-sticky"><button class="btn btn-primary" id="mOk">关闭</button></div>';
    openModal('人物面板', html, function (body) {
      body.querySelector('#mOk').onclick = closeModal;
      var cpRoster = body.querySelector('#cpRoster');
      if (cpRoster) cpRoster.onclick = function () { openRosterModal(); };
      var upBtn = body.querySelector('#btnSkillUp');
      if (upBtn) upBtn.onclick = function () {
        var r = L.upgradeSkill(S.save);
        if (!r.ok) { showToast(r.reason === 'max' ? '技能已满级' : '技能书不足'); return; }
        applyStats({ healDelta: true });
        A.sfx('enh'); writeSave(); renderAll();
        openCharModal();
        showToast('技能升到 Lv.' + r.lv + '！技能伤害 +' + Math.round(D.SKILL_LV_STEP * 100) + '%', 1700);
      };
      var slotBtns = body.querySelectorAll('[data-skslot]');
      for (var sbi = 0; sbi < slotBtns.length; sbi++) {
        slotBtns[sbi].onclick = function () { openSkillPicker(Number(this.getAttribute('data-skslot'))); };
      }
      var runeBtns = body.querySelectorAll('[data-rnslot]');
      for (var rbi = 0; rbi < runeBtns.length; rbi++) {
        runeBtns[rbi].onclick = function () { openRunePicker(Number(this.getAttribute('data-rnslot'))); };
      }
      var relicBtns = body.querySelectorAll('[data-rlslot]');
      for (var qbi = 0; qbi < relicBtns.length; qbi++) {
        relicBtns[qbi].onclick = function () { openRelicPicker(Number(this.getAttribute('data-rlslot'))); };
      }
      var talBtns = body.querySelectorAll('[data-talent]');
      for (var tbi = 0; tbi < talBtns.length; tbi++) {
        talBtns[tbi].onclick = function () {
          var tid = this.getAttribute('data-talent');
          var tr = L.buyTalent(S.save, tid);
          if (!tr.ok) {
            showToast(tr.reason === 'owned' ? '已参悟' : tr.reason === 'prime' ? '先参悟前置天赋' : tr.reason === 'level' ? ('Lv.' + D.TALENT_UNLOCK_LV + ' 解锁菇灵觉醒') : '菇灵精华不足', 1700);
            A.sfx('error'); return;
          }
          applyStats({ healDelta: true });
          A.sfx('unlock'); writeSave(); renderAll();
          openCharModal();
          showToast('参悟「' + D.TALENT_BY_ID[tid].name + '」！菇灵精华 -' + fmt(tr.cost), 1900);
        };
      }
      var psApply = body.querySelectorAll('[data-psapply]');
      for (var pai = 0; pai < psApply.length; pai++) {
        psApply[pai].onclick = function () { confirmPresetApply(Number(this.getAttribute('data-psapply'))); };
      }
      var psSave = body.querySelectorAll('[data-pssave]');
      for (var psi2 = 0; psi2 < psSave.length; psi2++) {
        psSave[psi2].onclick = function () { confirmPresetSave(Number(this.getAttribute('data-pssave'))); };
      }
      var psClear = body.querySelectorAll('[data-psclear]');
      for (var pci = 0; pci < psClear.length; pci++) {
        psClear[pci].onclick = function () { confirmPresetClear(Number(this.getAttribute('data-psclear'))); };
      }
    });
  }

  /* ================= v1.7：构筑预设交互 ================= */
  function presetSummaryText(info) {
    var bits = [];
    if (info.itemCount) bits.push((info.setText ? info.setText + '，' : '') + info.itemCount + ' 件装备');
    if (info.skills.length) bits.push('技能 ' + info.skills.length + ' 个');
    if (info.runes.length) bits.push('符文 ' + info.runes.length + ' 个');
    if (info.team.length) bits.push('同伴 ' + info.team.length + ' 只');
    return bits.join('、') || '空配置';
  }
  function confirmPresetSave(idx) {
    var ps = S.save.presets && S.save.presets[idx];
    if (!ps) { doSavePreset(idx); return; }
    var html = '<p>用当前装备、技能、符文和上阵同伴覆盖 <b>预设 ' + (idx + 1) + '</b>？<br><span class="cp-preset-tip">只更新这份快照，不影响当前装备与强化。</span></p>' +
      '<div class="m-actions"><button class="btn btn-ghost" id="mCancel">取消</button><button class="btn btn-primary" id="mConfirm">覆盖保存</button></div>';
    openModal('保存预设', html, function (body) {
      body.querySelector('#mCancel').onclick = function () { openCharModal(); };
      body.querySelector('#mConfirm').onclick = function () { doSavePreset(idx); };
    });
  }
  function doSavePreset(idx) {
    var r = L.savePreset(S.save, idx);
    if (!r.ok) { showToast('保存失败'); A.sfx('error'); return; }
    A.sfx('enh'); writeSave();
    showToast(r.itemCount ? ('预设 ' + (idx + 1) + ' 已保存（' + r.itemCount + ' 件装备）') : ('预设 ' + (idx + 1) + ' 已保存（无装备，仅技能/符文/同伴）'), 2000);
    openCharModal();
  }
  function confirmPresetApply(idx) {
    var info = L.presetInfo(S.save, idx);
    if (!info.filled) return;
    var html = '<p>应用 <b>预设 ' + (idx + 1) + '</b>？<br><span class="cp-preset-tip">' + presetSummaryText(info) + '。当前未保存的配置会被替换；部位强化保留，背包里的装备会与身上互换' +
      (info.missingCount ? '；有 ' + info.missingCount + ' 件装备已不在，将保留当前装备' : '') + '。</span></p>' +
      '<div class="m-actions"><button class="btn btn-ghost" id="mCancel">取消</button><button class="btn btn-primary" id="mConfirm">应用预设</button></div>';
    openModal('应用预设', html, function (body) {
      body.querySelector('#mCancel').onclick = function () { openCharModal(); };
      body.querySelector('#mConfirm').onclick = function () { doApplyPreset(idx); };
    });
  }
  function doApplyPreset(idx) {
    var r = L.applyPreset(S.save, idx);
    if (!r.ok) { showToast(r.reason === 'empty' ? '这个预设还是空的' : '预设无法应用'); A.sfx('error'); openCharModal(); return; }
    applyStats({ healDelta: true });
    if (Battle.state && Battle.state.hero) Battle.state.hero.castLock = Math.max(Battle.state.hero.castLock || 0, 0.25);
    A.sfx('equip'); writeSave(); renderAll();
    var msg = '已应用预设 ' + (idx + 1);
    if (r.swapped.length) msg += '（换上 ' + r.swapped.length + ' 件）';
    if (r.missing.length) {
      var names = r.missing.map(function (k) { return (D.SLOT_BY_KEY[k] || { name: k }).name; }).join('、');
      msg += '，' + names + ' 的装备已不在，保留当前装备';
    }
    showToast(msg, 2800);
    openCharModal();
  }
  function confirmPresetClear(idx) {
    var info = L.presetInfo(S.save, idx);
    if (!info.filled) return;
    var html = '<p>清空 <b>预设 ' + (idx + 1) + '</b>？<br><span class="cp-preset-tip">只删除这份快照，不影响当前装备、技能、符文和同伴。</span></p>' +
      '<div class="m-actions"><button class="btn btn-ghost" id="mCancel">取消</button><button class="btn btn-primary" id="mConfirm" style="background:linear-gradient(180deg,#ff7a6a,#e8503d);box-shadow:0 3px 0 #b23a2a">确认清空</button></div>';
    openModal('清空预设', html, function (body) {
      body.querySelector('#mCancel').onclick = function () { openCharModal(); };
      body.querySelector('#mConfirm').onclick = function () {
        L.clearPreset(S.save, idx);
        A.sfx('lock'); writeSave();
        showToast('预设 ' + (idx + 1) + ' 已清空', 1600);
        openCharModal();
      };
    });
  }

  /* 为某个已解锁技能槽选择技能（职业池内；已在别槽的技能会与当前槽互换） */
  function openSkillPicker(slotIdx) {
    var sv = S.save, pool = L.classSkillPool(sv.cls), slots = L.skillSlotCount(sv);
    if (slotIdx < 0 || slotIdx >= slots) return;
    var html = '<p class="m-sub">为第 ' + (slotIdx + 1) + ' 个技能槽选择技能（当前职业可用 ' + pool.length + ' 个）。已在其他槽位的技能会与当前槽互换。</p><div class="sk-pick-list">';
    pool.forEach(function (k) {
      var sk = D.SKILLS[k], at = sv.skills.indexOf(k), on = at === slotIdx;
      var kindTxt = sk.target === 'self' ? (sk.shield ? '护盾' : '增益') : (sk.target === 'all' ? '群体' : sk.target === 'maxHp' ? '单体' : '近战');
      var tag = on ? '<em class="sk-tag on">当前</em>' : (at >= 0 && at < slots ? '<em class="sk-tag">槽 ' + (at + 1) + '</em>' : '');
      html += '<button class="sk-pick' + (on ? ' on' : '') + '" data-pick="' + k + '"' + (on ? ' disabled' : '') + '>' +
        (artOn() ? '<img class="sk-pick-art" src="' + artOn().skillUrl(k) + '" alt="">' : '') +
        '<div class="sk-pick-body"><div class="sk-pick-head"><b>' + sk.name + '</b>' + tag + '<span>' + kindTxt + ' · 冷却 ' + sk.cd + ' 秒</span></div>' +
        '<div class="sk-pick-desc">' + sk.desc + '</div></div></button>';
    });
    html += '</div><div class="m-actions"><button class="btn btn-ghost" id="mCancel">返回人物面板</button></div>';
    openModal('技能槽 ' + (slotIdx + 1) + ' · 选择技能', html, function (body) {
      body.querySelector('#mCancel').onclick = function () { openCharModal(); };
      var bs = body.querySelectorAll('[data-pick]');
      for (var i = 0; i < bs.length; i++) bs[i].onclick = function () {
        var key = this.getAttribute('data-pick');
        if (!L.equipSkill(S.save, slotIdx, key)) return;
        applyStats({ healDelta: true });
        A.sfx('enh'); writeSave(); renderAll();
        showToast('技能槽 ' + (slotIdx + 1) + ' 已装备「' + D.SKILLS[key].name + '」', 1600);
        openCharModal();
      };
    });
  }

  /* 为某个已解锁符文槽选择符文（已解锁可选，未解锁置灰并显示条件；已在别槽的互换） */
  function openRunePicker(slotIdx) {
    var sv = S.save, slots = L.runeSlotCount(sv);
    if (slotIdx < 0 || slotIdx >= slots) return;
    var html = '<p class="m-sub">为第 ' + (slotIdx + 1) + ' 个符文槽选择被动符文（已解锁 ' + L.unlockedRunes(sv).length + ' / ' + D.RUNES.length + '；未解锁的达到条件后自动可用）。已在其他槽位的符文会与当前槽互换。</p><div class="sk-pick-list">';
    D.RUNES.forEach(function (r) {
      var un = L.runeUnlocked(sv, r), at = sv.runes.indexOf(r.key), on = at === slotIdx;
      var tag = on ? '<em class="sk-tag on">当前</em>' : (un && at >= 0 && at < slots ? '<em class="sk-tag">槽 ' + (at + 1) + '</em>' : '');
      html += '<button class="sk-pick' + (on ? ' on' : '') + (!un ? ' locked' : '') + '" data-rpick="' + r.key + '"' + (!un || on ? ' disabled' : '') + '>' +
        (artOn() ? '<img class="sk-pick-art" src="' + artOn().runeUrl(r.key) + '" alt="">' : '') +
        '<div class="sk-pick-body"><div class="sk-pick-head"><b>' + r.name + '</b>' + tag + '</div>' +
        '<div class="sk-pick-desc">' + (un ? ('效果：' + r.desc) : ('未解锁 · 解锁条件：' + r.need)) + '</div></div></button>';
    });
    html += '</div><div class="m-actions"><button class="btn btn-ghost" id="mCancel">返回人物面板</button></div>';
    openModal('符文槽 ' + (slotIdx + 1) + ' · 选择符文', html, function (body) {
      body.querySelector('#mCancel').onclick = function () { openCharModal(); };
      var bs = body.querySelectorAll('[data-rpick]');
      for (var i = 0; i < bs.length; i++) bs[i].onclick = function () {
        var key = this.getAttribute('data-rpick');
        if (!L.equipRune(S.save, slotIdx, key)) return;
        applyStats({ healDelta: true });
        A.sfx('enh'); writeSave(); renderAll();
        showToast('符文槽 ' + (slotIdx + 1) + ' 已装备「' + D.RUNE_BY_KEY[key].name + '」', 1600);
        openCharModal();
      };
    });
  }

  /* v2.1：为某个已解锁遗物槽选择遗物（已解锁可选；带代价，不自动装备；已在别槽的互换；可卸下） */
  function openRelicPicker(slotIdx) {
    var sv = S.save, slots = L.relicSlotCount(sv);
    if (slotIdx < 0 || slotIdx >= slots) return;
    var curKey = sv.relics[slotIdx] || '';
    var html = '<p class="m-sub">为第 ' + (slotIdx + 1) + ' 个遗物槽选择遗物（已解锁 ' + L.unlockedRelics(sv).length + ' / ' + D.RELICS.length + '）。遗物自带增益与代价，不会自动装备；已装在别槽的遗物会与当前槽互换。</p><div class="sk-pick-list">';
    D.RELICS.forEach(function (r) {
      var un = L.relicUnlocked(sv, r), at = sv.relics.indexOf(r.key), on = at === slotIdx;
      var tag = on ? '<em class="sk-tag on">当前</em>' : (un && at >= 0 && at < slots ? '<em class="sk-tag">槽 ' + (at + 1) + '</em>' : '');
      html += '<button class="sk-pick' + (on ? ' on' : '') + (!un ? ' locked' : '') + '" data-rlpick="' + r.key + '"' + (!un || on ? ' disabled' : '') + '>' +
        '<span class="rl-pick-glyph" style="background:' + r.color + '">' + r.glyph + '</span>' +
        '<div class="sk-pick-body"><div class="sk-pick-head"><b>' + r.name + '</b>' + tag + '<span>' + (un ? r.need : '未解锁 · ' + r.need) + '</span></div>' +
        '<div class="sk-pick-desc">效果：' + r.desc + '</div></div></button>';
    });
    html += '</div><div class="m-actions">' + (curKey ? '<button class="btn btn-ghost" id="rlUnequip">卸下当前遗物</button>' : '') + '<button class="btn btn-ghost" id="mCancel">返回人物面板</button></div>';
    openModal('遗物槽 ' + (slotIdx + 1) + ' · 选择遗物', html, function (body) {
      body.querySelector('#mCancel').onclick = function () { openCharModal(); };
      var unBtn = body.querySelector('#rlUnequip');
      if (unBtn) unBtn.onclick = function () {
        if (!L.equipRelic(S.save, slotIdx, '')) return;
        applyStats({ healDelta: true });
        A.sfx('enh'); writeSave(); renderAll();
        showToast('已卸下遗物槽 ' + (slotIdx + 1) + ' 的遗物', 1500);
        openCharModal();
      };
      var bs = body.querySelectorAll('[data-rlpick]');
      for (var i = 0; i < bs.length; i++) bs[i].onclick = function () {
        var key = this.getAttribute('data-rlpick');
        if (!L.equipRelic(S.save, slotIdx, key)) return;
        applyStats({ healDelta: true });
        A.sfx('enh'); writeSave(); renderAll();
        showToast('遗物槽 ' + (slotIdx + 1) + ' 已装备「' + D.RELIC_BY_KEY[key].name + '」', 1600);
        openCharModal();
      };
    });
  }

  /* ================= M3：副本 / 矿山 / 庄园 / 成就 ================= */
  function fmtSec(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function rewardText(r) {
    var a = [];
    if (r.gold) a.push('金币 ' + fmt(r.gold));
    if (r.books) a.push('技能书 ×' + r.books);
    if (r.ore) a.push('矿石 ×' + r.ore);
    return a.join(' · ');
  }

  /* ---------- 副本 → v1.8：4 类试炼（真实战斗 + S–D 评级） ---------- */
  function chRewardPreview(key) {
    /* 用当前存档按 S 级估算奖励预览，格式与发奖一致 */
    var rw = L.challengeReward(S.save, key, 'S');
    var parts = [];
    if (rw.gold) parts.push('金币 ' + fmt(rw.gold));
    if (rw.books) parts.push('技能书 ×' + rw.books);
    if (rw.ore) parts.push('矿石 ×' + rw.ore);
    if (rw.gear) parts.push('指定部位装备 ×' + rw.gear + '（' + D.RARITIES[2].name + '+）');
    return parts.join(' · ');
  }
  function chCardHtml(c, sv, now) {
    var rec = (sv.challenges && sv.challenges[c.key]) || { n: 0, ts: now };
    var best = (sv.chBest && sv.chBest[c.key]) || '';
    var bestHtml = best
      ? '<span class="ch-rank" style="background:' + D.CH_TIER_COLOR[best] + '" title="历史最佳评级">' + best + '</span>'
      : '<span class="ch-rank none" title="尚未挑战">–</span>';
    var extra = '';
    if (c.mode === 'bossrush') {
      extra += '<div class="ch-slots">';
      D.SLOTS.forEach(function (sl) {
        extra += '<button class="ch-slot-btn' + (sv.chSlot === sl.key ? ' on' : '') + '" data-chslot="' + sl.key + '">' + sl.name + '</button>';
      });
      extra += '</div>';
    }
    if (c.mode === 'restrict') {
      var rr = L.challengeRestriction(now);
      extra += '<div class="ch-rules ch-today" data-today>今日限制：<b>' + rr.name + '</b> — ' + rr.desc + '</div>';
    }
    return '<div class="dg-card ch-card" data-chcard="' + c.key + '">' +
      '<span class="dg-ico" style="background:' + c.color + '">' + c.glyph + '</span>' +
      '<div class="dg-body">' +
        '<div class="dg-name">' + c.name + ' ' + bestHtml + '<span class="dg-att" id="chAtt_' + c.key + '">次数 ' + rec.n + '/' + c.max + '</span></div>' +
        '<div class="dg-desc">' + c.desc + '</div>' +
        '<div class="ch-rules">规则：<b>' + (c.rule || '') + '</b></div>' +
        extra +
        '<div class="ch-reward" id="chSub_' + c.key + '">S 级奖励：' + chRewardPreview(c.key) + '</div>' +
      '</div>' +
      '<button class="btn btn-dg" data-ch="' + c.key + '"' + (rec.n < 1 ? ' disabled' : '') + '>' + (rec.n < 1 ? '恢复中' : '挑战') + '</button>' +
    '</div>';
  }
  function chCardSubText(c, rec, now) {
    if (rec.n < 1) {
      return '下次恢复 <b>' + fmtSec(L.challengeNextIn(S.save, c.key, now)) + '</b> 后（每 ' + Math.round(c.recoverSec / 3600) + ' 小时 +1）';
    }
    return 'S 级奖励：' + chRewardPreview(c.key);
  }
  function updateChallengeLive() {
    var sv = S.save, now = Date.now();
    L.recoverChallenges(sv, now);
    D.CHALLENGES.forEach(function (c) {
      var rec = sv.challenges[c.key], att = $('chAtt_' + c.key);
      if (!att) return;
      att.textContent = '次数 ' + rec.n + '/' + c.max;
      var btn = doc.querySelector('#modalBody [data-ch="' + c.key + '"]');
      if (btn) { btn.disabled = rec.n < 1; btn.textContent = rec.n < 1 ? '恢复中' : '挑战'; }
      var sub = $('chSub_' + c.key);
      if (sub) sub.innerHTML = chCardSubText(c, rec, now);
    });
    /* 限制试炼的「今日限制」跨天实时刷新 */
    var rr = L.challengeRestriction(now), card = doc.querySelector('#modalBody [data-chcard="restrict"] .ch-rules[data-today]');
    if (card) card.innerHTML = '今日限制：<b>' + rr.name + '</b> — ' + rr.desc;
  }
  function openChallengeModal() {
    var sv = S.save, now = Date.now();
    L.recoverChallenges(sv, now);
    var html = '<div class="m-banner"><img src="assets/art/ui/banner_dungeon.webp" alt=""></div>' +
      '<p class="m-sub">4 类真实战斗试炼：按表现评 <b>S / A / B / C / D</b> 级发奖；不消耗灯油、不推进主线，结束后回到当前关卡继续。每项 <b>2 次</b>，按时间恢复。</p>';
    D.CHALLENGES.forEach(function (c) {
      var card = chCardHtml(c, sv, now);
      html += card;
    });
    html += '<div class="m-actions"><button class="btn btn-ghost" id="mOk">关闭</button></div>';
    openModal('试炼', html, function (body) {
      body.querySelector('#mOk').onclick = closeModal;
      var bs = body.querySelectorAll('[data-ch]');
      for (var i = 0; i < bs.length; i++) bs[i].onclick = function () { startChallengeFromModal(this.getAttribute('data-ch')); };
      var sb = body.querySelectorAll('[data-chslot]');
      for (var j = 0; j < sb.length; j++) sb[j].onclick = function () {
        var k = this.getAttribute('data-chslot');
        if (!D.SLOT_BY_KEY[k]) return;
        S.save.chSlot = k;
        A.sfx('enh'); writeSave();
        var card = doc.querySelector('#modalBody [data-chcard="bossrush"]');
        if (card) {
          var old = card.querySelectorAll('.ch-slot-btn');
          for (var q = 0; q < old.length; q++) old[q].classList.toggle('on', old[q].getAttribute('data-chslot') === k);
        }
        updateChallengeLive();
      };
    });
    modalUpdater = updateChallengeLive;
  }
  function startChallengeFromModal(key) {
    var sv = S.save, now = Date.now(), def = L.challengeDef(key);
    if (!def) return;
    if (Battle.state && Battle.state.challenge) { showToast('试炼进行中，先完成或放弃', 1600); A.sfx('error'); return; }
    L.recoverChallenges(sv, now);
    var rec = sv.challenges[key];
    if (!rec || rec.n < 1) { showToast('次数不足，' + Math.round(def.recoverSec / 3600) + ' 小时恢复 1 次', 1700); A.sfx('error'); return; }
    if (rec.n >= def.max) rec.ts = now; /* 仅在原本满次数时重置恢复计时，沿用 recoverChallenges 语义 */
    rec.n -= 1;
    closeModal();
    if (!Battle.startChallenge(key)) { rec.n += 1; showToast('无法开始试炼'); return; }
    A.unlock(); A.sfx('dungeon');
    writeSave();
    setTicker('试炼开始：<b>' + def.name + '</b> — ' + (def.rule || def.desc));
    renderAll();
  }
  function quitChallenge() {
    if (!(Battle.state && Battle.state.challenge)) return;
    Battle.abandonChallenge();
  }

  /* 试炼结算（由 game.js finishChallenge 同步回调） */
  GG.onChallengeEnd = function (res) {
    var sv = S.save, def = L.challengeDef(res.key);
    if (!def) return;
    var rw = L.challengeReward(sv, res.key, res.tier, res.reason); /* 放弃(quit)不计奖励 */
    var beforePower = S.power, prevBest = sv.chBest[res.key] || '';
    if (rw.gold) sv.gold += rw.gold;
    if (rw.books) sv.books = (sv.books || 0) + rw.books;
    if (rw.ore) sv.mine.ore = (sv.mine.ore || 0) + rw.ore;
    var gearTxt = '', gearRep = 0, gearBag = 0, gearSalv = 0, gearBest = -1, gearFull = 0;
    for (var i = 0; i < rw.gear; i++) {
      var r = pullOne(2, sv.chSlot);
      gearSalv += r.gold || 0;
      if (r.kind === 'equipped') { gearRep++; if (r.item.rar > gearBest) gearBest = r.item.rar; }
      else if (r.kind === 'bagged') { gearBag++; if (r.item.rar > gearBest) gearBest = r.item.rar; }
      else { gearFull++; if (r.item.rar > gearBest) gearBest = r.item.rar; }
    }
    if (rw.gear) {
      var slName = (D.SLOT_BY_KEY[sv.chSlot] || { name: '' }).name;
      gearTxt = '装备 ' + rw.gear + ' 件（' + slName + '）：换上 ' + gearRep + ' 件' +
        (gearBag ? '，入包 ' + gearBag + ' 件' : '') +
        (gearSalv ? '，分解 +' + fmt(gearSalv) + ' 金币' : '') +
        (gearBest >= 4 ? '，最高 ' + D.RARITIES[gearBest].name : '');
    }
    sv.chBest[res.key] = L.betterTier(prevBest, res.tier);
    sv.life.dungeon++;
    applyStats({ healDelta: true });
    var newBest = sv.chBest[res.key] !== prevBest && res.reason !== 'quit';
    var powerDelta = S.power - beforePower;
    /* 新达成、尚未领取的试炼成就提示 */
    var achTips = [];
    D.ACHIEVEMENTS.forEach(function (a) {
      if ((a.id === 'chS' || a.id === 'chAllS') && L.achStatus(sv, a) === 'claim') achTips.push(a.name);
    });
    writeSave();
    renderAll();
    /* 评级与成绩 */
    var scoreLine;
    if (res.mode === 'dps') {
      scoreLine = '伤害 <b>' + fmt(res.score) + '</b>（' + res.dur + ' 秒 · 战力倍率 ×' + (res.score / Math.max(1, S.power * res.dur / 2.3)).toFixed(2) + '）';
    } else if (res.mode === 'survive') {
      scoreLine = '存活 <b>' + Math.round(res.t) + '</b> 秒 · 剩余生命 <b>' + Math.round(res.hpPct * 100) + '%</b> · 击杀 <b>' + res.kills + '</b>';
    } else if (res.mode === 'bossrush') {
      scoreLine = '击败首领 <b>' + res.kills + '/' + ((D.CH_BOSS.bossrush && D.CH_BOSS.bossrush.count) || 3) + '</b> · 用时 <b>' + res.t.toFixed(1) + '</b> 秒';
    } else {
      var rdef = D.CH_RESTRICTION_BY_KEY[res.restriction];
      scoreLine = '限制 <b>' + (rdef ? rdef.name : res.restriction) + '</b> · ' + (res.kills ? '击杀用时 <b>' + res.t.toFixed(1) + '</b> 秒' : '未击败首领（' + Math.round(res.t) + ' 秒）');
    }
    var reasonTxt = res.reason === 'quit' ? '已放弃，本次不计奖励（次数已消耗）'
      : res.reason === 'dead' ? '英雄倒下，试炼失败' : res.reason === 'time' ? (res.mode === 'survive' ? '撑过全部时间！' : '时间到') : '完成';
    var rwParts = [];
    if (rw.gold) rwParts.push('金币 <b>+' + fmt(rw.gold) + '</b>');
    if (rw.books) rwParts.push('技能书 <b>+' + rw.books + '</b>');
    if (rw.ore) rwParts.push('矿石 <b>+' + rw.ore + '</b>');
    if (rw.gear) rwParts.push(gearTxt);
    var rewardLine = rwParts.length ? rwParts.join('<br>') : (res.reason === 'quit' ? '本次未获得奖励（已放弃，次数已消耗）' : '本次未获得奖励（D 级以下）');
    var html = '<div class="ch-result-top">' +
        '<span class="ch-rank big" style="background:' + D.CH_TIER_COLOR[res.tier] + '">' + res.tier + '</span>' +
        '<div><div class="ch-result-name">' + def.name + '<span class="dg-att">最佳 ' + (sv.chBest[res.key] || '–') + '</span></div>' +
        '<div class="ch-result-sub">' + reasonTxt + (newBest ? ' · <b style="color:#d16a00">新纪录！</b>' : '') + '</div></div>' +
      '</div>' +
      '<div class="ch-result-rows">' +
        '<div>' + scoreLine + '</div>' +
        '<div>奖励：' + rewardLine + '</div>' +
        (powerDelta > 0 ? '<div>战力 <b>+' + fmt(powerDelta) + '</b></div>' : '') +
      '</div>' +
      (achTips.length ? '<div class="ch-result-ach">成就可领取：<b>' + achTips.join('、') + '</b>（在成就弹窗领取）</div>' : '');
    var again = (sv.challenges[res.key] && sv.challenges[res.key].n > 0) ? '<button class="btn btn-primary" id="mAgain">再来一次</button>' : '';
    html += '<div class="m-actions">' + again + '<button class="btn btn-ghost" id="mOk">关闭</button></div>';
    if (res.tier === 'S') A.sfx('rare');
    else if (res.reason === 'dead' || res.reason === 'quit') A.sfx('die');
    else A.sfx('clear');
    openModal('试炼结算', html, function (body) {
      body.querySelector('#mOk').onclick = closeModal;
      var ag = body.querySelector('#mAgain');
      if (ag) ag.onclick = function () { startChallengeFromModal(res.key); };
    });
  };

  /* ---------- 矿山 ---------- */
  function updateMineLive() {
    var sv = S.save, m = sv.mine;
    var p = $('minePicks'); if (!p) return;
    p.textContent = m.picks + '/' + D.MINE.picksMax;
    var nx = $('mineNext');
    if (nx) nx.textContent = m.picks >= D.MINE.picksMax ? '镐子已满' : (L.pickNextIn(sv, Date.now()) + ' 秒后 +1');
    var b1 = $('btnDig1'), b2 = $('btnDigAll');
    if (b1) b1.disabled = m.picks < 1;
    if (b2) { b2.disabled = m.picks < 1; b2.textContent = '连挖 ×' + Math.min(Math.max(1, Math.floor(m.picks)), D.MINE.picksMax); }
  }
  function openMineModal(resultText) {
    var sv = S.save, m = sv.mine, now = Date.now();
    L.recoverPicks(sv, now);
    var html = '<div class="m-banner"><img src="assets/art/ui/banner_mine.webp" alt=""></div>';
    if (resultText) html += '<div class="res-banner">' + resultText + '</div>';
    html += '<div class="mine-top">' +
      '<div class="mine-res"><span>矿石</span><b>' + fmt(m.ore) + '</b></div>' +
      '<div class="mine-res"><span>镐子</span><b id="minePicks">' + m.picks + '/' + D.MINE.picksMax + '</b><small id="mineNext">' + (m.picks >= D.MINE.picksMax ? '镐子已满' : L.pickNextIn(sv, now) + ' 秒后 +1') + '</small></div>' +
      '<div class="mine-res"><span>矿脉深度</span><b>第 ' + m.depth + ' 层</b><small>' + m.digProgress + '/' + D.MINE.digsPerLayer + ' → 下一层</small></div>' +
      '</div>' +
      '<div class="mine-bar"><i><b style="width:' + Math.round(m.digProgress / D.MINE.digsPerLayer * 100) + '%"></b></i></div>' +
      '<div class="mine-btns"><button class="btn btn-primary" id="btnDig1"' + (m.picks < 1 ? ' disabled' : '') + '>挖一下（-1 镐）</button>' +
      '<button class="btn btn-soft" id="btnDigAll"' + (m.picks < 1 ? ' disabled' : '') + '>连挖 ×' + Math.min(Math.max(1, Math.floor(m.picks)), D.MINE.picksMax) + '</button></div>' +
      '<div class="cp-title">矿山科技<em>矿石 ' + fmt(m.ore) + '</em></div>' +
      '<div class="tech-list">';
    D.MINE_TECH.forEach(function (t) {
      var lv = m.tech[t.key] || 0, cost = L.techCost(t.key, lv), maxed = lv >= D.TECH_MAX;
      var afford = m.ore >= cost && !maxed;
      html += '<div class="tech-row"><div class="tech-body"><div class="tech-name">' + t.name + ' <b>Lv.' + lv + '</b></div><div class="tech-desc">' + t.desc + '</div></div>' +
        '<button class="btn tech-btn ' + (afford ? 'btn-primary' : 'btn-ghost') + '" data-tech="' + t.key + '"' + (afford ? '' : ' disabled') + '>' +
        (maxed ? '已满级' : '升级 <i class="ore-dot"></i>' + fmt(cost)) + '</button></div>';
    });
    html += '</div><div class="m-note">每 ' + Math.round(D.MINE.pickRecoverSec / 60) + ' 分钟恢复 1 把镐子（离线也恢复）；层数越深每镐矿石越多，有概率暴击。</div>' +
      '<div class="m-actions"><button class="btn btn-ghost" id="mOk">关闭</button></div>';
    openModal('矿山', html, function (body) {
      body.querySelector('#mOk').onclick = closeModal;
      body.querySelector('#btnDig1').onclick = function () { doDig(1); };
      body.querySelector('#btnDigAll').onclick = function () { doDig(S.save.mine.picks); };
      var ts = body.querySelectorAll('[data-tech]');
      for (var i = 0; i < ts.length; i++) ts[i].onclick = function () { doTech(this.getAttribute('data-tech')); };
    });
    modalUpdater = updateMineLive;
  }
  function doDig(n) {
    var now = Date.now();
    L.recoverPicks(S.save, now);
    if (S.save.mine.picks < 1) { showToast('镐子用完了，' + fmtSec(L.pickNextIn(S.save, now)) + ' 后恢复 1 把'); A.sfx('error'); return; }
    var r = L.digMine(S.save, n, Math.random, now);
    var txt = '挖了 ' + r.digs + ' 镐：矿石 <b>+' + fmt(r.ore) + '</b>' + (r.crits ? '（暴击 ' + r.crits + ' 次）' : '') + (r.depthTo > r.depthFrom ? ' · 进入第 ' + r.depthTo + ' 层！' : '');
    A.sfx('gold'); writeSave(); renderAll();
    openMineModal(txt);
  }
  function doTech(key) {
    var r = L.buyTech(S.save, key);
    if (!r.ok) return;
    applyStats({ healDelta: true });
    A.sfx('enh'); writeSave(); renderAll();
    openMineModal('科技升级：' + D.MINE_TECH_BY_KEY[key].name + ' 升到 <b>Lv.' + r.lv + '</b>，战力已提升');
  }

  /* ---------- 庄园 ---------- */
  function cropRemainText(plot, now) {
    var end = L.cropEndAt(plot);
    var sec = Math.max(0, Math.ceil((end - now) / 1000));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function updateManorLive() {
    var sv = S.save, now = Date.now(), needRebuild = false;
    for (var i = 0; i < D.MANOR_PLOTS; i++) {
      var card = doc.querySelector('.plot-card[data-plot="' + i + '"]'); if (!card) continue;
      if (card.classList.contains('empty') || card.classList.contains('locked')) continue;
      var st = L.plotState(sv, i, now), p = sv.manor.plots[i];
      if (st === 'ripe' && !card.classList.contains('ripe')) { needRebuild = true; break; }
      if (st === 'growing' && p && p.crop) {
        var crop = D.CROP_BY_KEY[p.crop], total = crop.mins * 60000, pct = Math.min(100, Math.round((now - p.at) / total * 100));
        var bar = card.querySelector('.plot-grow i b'); if (bar) bar.style.width = pct + '%';
        var stEl = card.querySelector('.mp-status'); if (stEl) stEl.textContent = '生长 ' + pct + '%';
        var sp = card.querySelector('.plot-grow span'); if (sp) sp.textContent = '剩余 ' + cropRemainText(p, now);
      }
    }
    if (needRebuild) openManorModal('');
  }
  function openManorModal(resultText) {
    var sv = S.save, now = Date.now();
    var html = '<div class="m-banner"><img src="assets/art/ui/banner_manor.webp" alt=""></div>';
    if (resultText) html += '<div class="res-banner">' + resultText + '</div>';
    html += '<p class="m-sub">作物按真实时间生长（关掉游戏也会成熟）；收获奖励随主线关卡提升。</p>';
    for (var i = 0; i < D.MANOR_PLOTS; i++) {
      var p = sv.manor.plots[i], state = L.plotState(sv, i, now);
      if (state === 'locked') {
        html += '<div class="plot-card locked"><div class="plot-head"><b>田地 ' + (i + 1) + '</b><em>通关第 ' + D.MANOR_PLOT_UNLOCK[i] + ' 关解锁</em></div></div>';
      } else if (state === 'empty') {
        html += '<div class="plot-card empty" data-plot="' + i + '"><div class="plot-head"><b>田地 ' + (i + 1) + '</b><em>空着，种点什么</em></div><div class="plot-plant">';
        D.CROPS.forEach(function (c) {
          html += '<button class="btn plant-btn" data-plant="' + i + '" data-crop="' + c.key + '"><i class="crop-dot" style="background:' + c.color + '">' + c.glyph + '</i><b>' + c.name + '</b><small>' + c.mins + '分</small></button>';
        });
        html += '</div></div>';
      } else {
        var crop = D.CROP_BY_KEY[p.crop], total = crop.mins * 60000, pct = Math.min(100, Math.round((now - p.at) / total * 100));
        html += '<div class="plot-card ' + state + '" data-plot="' + i + '"><div class="plot-head"><b><i class="crop-dot" style="background:' + crop.color + '">' + crop.glyph + '</i>' + crop.name + '</b>' +
          '<em class="mp-status">' + (state === 'ripe' ? '已成熟' : '生长 ' + pct + '%') + '</em></div>' +
          '<div class="plot-grow"><i><b style="width:' + pct + '%"></b></i><span>' + (state === 'ripe' ? '可以收获' + crop.desc + '了' : '剩余 ' + cropRemainText(p, now)) + '</span>' +
          (state === 'ripe' ? '<button class="btn btn-primary harvest-btn" data-harvest="' + i + '">收获</button>'
            : '<button class="btn btn-ghost harvest-btn" data-harvest="' + i + '" disabled>未成熟</button>') + '</div></div>';
      }
    }
    var hasRipe = false;
    for (var j = 0; j < D.MANOR_PLOTS; j++) if (L.plotState(sv, j, now) === 'ripe') hasRipe = true;
    html += '<div class="m-actions"><button class="btn btn-soft" id="btnHarvestAll"' + (hasRipe ? '' : ' disabled') + '>一键收获</button><button class="btn btn-ghost" id="mOk">关闭</button></div>';
    openModal('庄园', html, function (body) {
      body.querySelector('#mOk').onclick = closeModal;
      var pb = body.querySelectorAll('[data-plant]');
      for (var a = 0; a < pb.length; a++) pb[a].onclick = function () {
        var idx = Number(this.getAttribute('data-plant')), key = this.getAttribute('data-crop');
        if (!L.plantCrop(S.save, idx, key, Date.now())) return;
        A.sfx('lamp'); writeSave(); renderAll();
        openManorModal('种下了 <b>' + D.CROP_BY_KEY[key].name + '</b>，' + D.CROP_BY_KEY[key].mins + ' 分钟后成熟');
      };
      var hb = body.querySelectorAll('[data-harvest]');
      for (var b = 0; b < hb.length; b++) hb[b].onclick = function () { doHarvest(Number(this.getAttribute('data-harvest'))); };
      body.querySelector('#btnHarvestAll').onclick = doHarvestAll;
    });
    modalUpdater = updateManorLive;
  }
  function harvestApply(out) {
    var sv = S.save, txt;
    if (out.gold) { var g = Math.round(out.gold * S.stats.goldMul); sv.gold += g; txt = '金币 <b>+' + fmt(g) + '</b>'; }
    else if (out.ore) { sv.mine.ore += out.ore; txt = '矿石 <b>+' + fmt(out.ore) + '</b>'; }
    else { sv.books = (sv.books || 0) + out.books; txt = '技能书 <b>+' + out.books + '</b>'; }
    return txt;
  }
  function doHarvest(idx) {
    var out = L.harvestCrop(S.save, idx, Date.now());
    if (!out) { showToast('还没成熟呢'); return; }
    var txt = harvestApply(out);
    A.sfx('gold'); writeSave(); renderAll();
    openManorModal('收获 ' + out.name + '：' + txt);
  }
  function doHarvestAll() {
    var sv = S.save, now = Date.now(), cnt = 0, tG = 0, tO = 0, tB = 0;
    for (var i = 0; i < D.MANOR_PLOTS; i++) {
      var out = L.harvestCrop(sv, i, now);
      if (!out) continue;
      cnt++;
      if (out.gold) { var g = Math.round(out.gold * S.stats.goldMul); sv.gold += g; tG += g; }
      else if (out.ore) { sv.mine.ore += out.ore; tO += out.ore; }
      else { sv.books = (sv.books || 0) + out.books; tB += out.books; }
    }
    if (!cnt) { showToast('还没有成熟的作物'); return; }
    var parts = [];
    if (tG) parts.push('金币 +' + fmt(tG));
    if (tO) parts.push('矿石 +' + fmt(tO));
    if (tB) parts.push('技能书 +' + tB);
    A.sfx('gold'); writeSave(); renderAll();
    openManorModal('一键收获 ' + cnt + ' 块田：<b>' + parts.join(' · ') + '</b>');
  }

  /* ---------- 成就 ---------- */
  function achSummary() {
    var sv = S.save, done = 0, claim = 0;
    D.ACHIEVEMENTS.forEach(function (a) { var st = L.achStatus(sv, a); if (st === 'done') done++; if (st === 'claim') claim++; });
    return { done: done, claim: claim, total: D.ACHIEVEMENTS.length };
  }
  function openAchModal(resultText) {
    var sv = S.save, sum = achSummary();
    var html = '';
    if (resultText) html += '<div class="res-banner">' + resultText + '</div>';
    html += '<p class="m-sub">已达成 <b>' + sum.done + '</b>/' + sum.total + '，可领取 <b class="hl">' + sum.claim + '</b> 项</p><div class="ach-list">';
    D.ACHIEVEMENTS.forEach(function (a) {
      var st = L.achStatus(sv, a);
      html += '<div class="ach-row ' + st + '"><div class="ach-body"><div class="ach-name">' + a.name + '</div>' +
        '<div class="ach-desc">' + a.desc + '</div><div class="ach-reward">奖励：' + rewardText(a.reward) + '</div></div>' +
        (st === 'done' ? '<span class="ach-done">已领取</span>'
          : st === 'claim' ? '<button class="btn btn-primary ach-btn" data-ach="' + a.id + '">领取</button>'
            : '<span class="ach-lock">未达成</span>') + '</div>';
    });
    html += '</div><div class="m-actions">' + (sum.claim > 1 ? '<button class="btn btn-soft" id="btnClaimAll">一键领取（' + sum.claim + '）</button>' : '') +
      '<button class="btn btn-ghost" id="mOk">关闭</button></div>';
    openModal('成就', html, function (body) {
      body.querySelector('#mOk').onclick = closeModal;
      var bs = body.querySelectorAll('[data-ach]');
      for (var i = 0; i < bs.length; i++) bs[i].onclick = function () { claimOneAch(this.getAttribute('data-ach')); };
      var all = body.querySelector('#btnClaimAll');
      if (all) all.onclick = claimAllAch;
    });
  }
  function claimOneAch(id) {
    var r = L.claimAch(S.save, id);
    if (!r) return;
    L.applyReward(S.save, r);
    var a = null;
    for (var i = 0; i < D.ACHIEVEMENTS.length; i++) if (D.ACHIEVEMENTS[i].id === id) a = D.ACHIEVEMENTS[i];
    A.sfx('unlock'); writeSave(); renderAll();
    openAchModal('领取「' + (a ? a.name : id) + '」：<b>' + rewardText(r) + '</b>');
  }
  function claimAllAch() {
    var sv = S.save, total = { gold: 0, books: 0, ore: 0 }, names = [];
    D.ACHIEVEMENTS.forEach(function (a) {
      if (L.achStatus(sv, a) !== 'claim') return;
      var r = L.claimAch(sv, a.id);
      if (!r) return;
      L.applyReward(sv, r);
      total.gold += r.gold || 0; total.books += r.books || 0; total.ore += r.ore || 0;
      names.push(a.name);
    });
    if (!names.length) return;
    A.sfx('unlock'); writeSave(); renderAll();
    openAchModal('一键领取 ' + names.length + ' 项成就：<b>' + rewardText(total) + '</b>');
  }

  /* ================= M4：背包 ================= */
  var bagUi = { filter: 'all', result: '', expand: -1 };
  var BAG_FILTERS = [
    ['all', '全部'], ['up', '可换装'], ['set', '套装'], ['weapon', '武器'], ['helmet', '头盔'], ['armor', '护甲'],
    ['boots', '靴子'], ['necklace', '项链'], ['ring', '戒指'], ['lock', '已锁定']
  ];
  var AUTO_SALVAGE_OPTS = [
    [-1, '不分解'], [0, '普通'], [1, '普通+精良'], [2, '稀有及以下'], [3, '史诗及以下']
  ];
  function bagFilteredSorted() {
    var sv = S.save, items = L.bagItems(sv), rows = [];
    for (var i = 0; i < items.length; i++) rows.push({ idx: i, it: items[i], pv: L.previewBagItem(sv, i) });
    rows.sort(function (a, b) {
      if (a.pv.better !== b.pv.better) return a.pv.better ? -1 : 1;
      if (b.it.rar !== a.it.rar) return b.it.rar - a.it.rar;
      if (b.it.ilvl !== a.it.ilvl) return b.it.ilvl - a.it.ilvl;
      return b.pv.value - a.pv.value;
    });
    var f = bagUi.filter;
    if (f === 'all') return rows;
    if (f === 'up') return rows.filter(function (r) { return r.pv.better; });
    if (f === 'set') return rows.filter(function (r) { return r.it.set > 0; });
    if (f === 'lock') return rows.filter(function (r) { return !!r.it.lock; });
    return rows.filter(function (r) { return r.it.slot === f; });
  }
  /* v2.1：背包展开——逐项对比「穿上去」与当前装备的最终属性 */
  function bagDiffHtml(sv, it) {
    var cur = L.computeStats(sv), nxt = L.statsWithEquip(sv, it.slot, it);
    var rows = [
      ['攻击', 'atk', function (v) { return fmt(v); }],
      ['生命', 'hp', function (v) { return fmt(v); }],
      ['防御', 'def', function (v) { return fmt(v); }],
      ['攻速', 'spd', function (v) { return Number(v).toFixed(2); }],
      ['暴击', 'crit', function (v) { return (v * 100).toFixed(1) + '%'; }],
      ['暴伤', 'critMult', function (v) { return Math.round(v * 100) + '%'; }]
    ];
    var out = [];
    rows.forEach(function (rw) {
      var a = cur[rw[1]], b = nxt[rw[1]];
      var same = (rw[1] === 'atk' || rw[1] === 'hp' || rw[1] === 'def') ? Math.round(a) === Math.round(b) : Math.abs(a - b) < 1e-9;
      if (same) return;
      var up = b > a;
      var d;
      if (rw[1] === 'spd') d = Math.abs(b - a).toFixed(2);
      else if (rw[1] === 'crit' || rw[1] === 'critMult') d = Math.abs(b - a) * 100 >= 10 ? (Math.abs(b - a) * 100).toFixed(0) + '%' : (Math.abs(b - a) * 100).toFixed(1) + '%';
      else d = fmt(Math.abs(Math.round(b - a)));
      out.push('<span class="bd-item ' + (up ? 'up' : 'down') + '">' + rw[0] + ' ' + rw[2](a) + ' → ' + rw[2](b) + '（' + (up ? '+' : '-') + d + '）</span>');
    });
    var pd = Math.round(L.power(nxt) - L.power(cur));
    var slotName = (D.SLOT_BY_KEY[it.slot] || { name: '' }).name;
    return '<div class="bag-detail">' +
      '<div class="bag-detail-h">与当前【' + slotName + '】对比 <b class="' + (pd >= 0 ? 'up' : 'down') + '">战力 ' + (pd >= 0 ? '+' : '') + fmt(pd) + '</b></div>' +
      '<div class="bag-diff">' + (out.length ? out.join('') : '<span class="bd-item">六项核心属性不变</span>') + '</div></div>';
  }
  function openBagModal(resultText) {
    var sv = S.save, items = L.bagItems(sv), now = Date.now();
    L.recoverChallenges(sv, now); L.recoverPicks(sv, now);
    var html = '';
    if (resultText !== undefined) bagUi.result = resultText || '';
    if (bagUi.result) html += '<div class="res-banner">' + bagUi.result + '</div>';
    var capNow = L.bagCapacity(sv), recycle = L.bagRecycleValue(sv), full = items.length >= capNow, auto = L.autoSalvageLine(sv);
    html += '<div class="bag-top"><span>容量 <b' + (full ? ' class="bad"' : '') + '>' + items.length + ' / ' + capNow + '</b></span>' +
      '<span>可回收约 <b>' + fmt(recycle) + '</b> 金币</span></div>';
    /* 背包扩容（48 → 72 → 96） */
    if (sv.bag.cap < D.BAG_MAX_CAP) {
      var upInfo = L.bagUpgradeInfo(sv);
      if (upInfo.ok) {
        html += '<div class="bag-up"><button class="btn btn-soft bag-up-btn" id="btnBagUp">扩容到 ' + upInfo.nextCapacity + ' 格 · <i class="coin-dot"></i>' + fmt(upInfo.gold) + (upInfo.ore ? ' + 矿石 ' + upInfo.ore : '') + '</button></div>';
      } else if (upInfo.reason === 'cleared') {
        html += '<div class="bag-up-tip">通关第 ' + upInfo.needCleared + ' 关后可扩容到 ' + (D.BAG_SIZE + (upInfo.cap + 1) * D.BAG_CAP_STEP) + ' 格</div>';
      } else if (upInfo.reason === 'gold') {
        html += '<div class="bag-up-tip">金币不足：扩容到 ' + (D.BAG_SIZE + (upInfo.cap + 1) * D.BAG_CAP_STEP) + ' 格需要 ' + fmt(upInfo.gold) + ' 金币' + (upInfo.ore ? ' + ' + upInfo.ore + ' 矿石' : '') + '</div>';
      } else if (upInfo.reason === 'ore') {
        html += '<div class="bag-up-tip">矿石不足：扩容到 ' + (D.BAG_SIZE + (upInfo.cap + 1) * D.BAG_CAP_STEP) + ' 格需要 ' + upInfo.gold + ' 金币 + ' + upInfo.ore + ' 矿石（当前 ' + fmt(sv.mine.ore) + '）</div>';
      }
    } else {
      html += '<div class="bag-up-tip done">背包已扩到最大 ' + capNow + ' 格</div>';
    }
    html += '<div class="bag-filters">';
    BAG_FILTERS.forEach(function (f) {
      html += '<button class="bag-chip' + (bagUi.filter === f[0] ? ' on' : '') + '" data-bfil="' + f[0] + '">' + f[1] + '</button>';
    });
    html += '</div>';
    var rows = bagFilteredSorted();
    if (!rows.length) {
      html += '<div class="bag-empty">' + (items.length ? '这个筛选下没有装备' : '背包空空的：开灯时没换上的稀有以上装备、以及被换下来的好装备会放在这里。背包满了以后，新掉落会自动分解成金币。') + '</div>';
    } else {
      html += '<div class="bag-list">';
      rows.forEach(function (r) {
        var it = r.it, pv = r.pv, rar = D.RARITIES[it.rar], slot = D.SLOT_BY_KEY[it.slot];
        var aff = (it.affixes || []).map(function (a) { return L.affixText(a); }).join(' · ') || '无附加词条';
        var dlt = pv.better ? ('↑ +' + fmt(pv.delta)) : (pv.delta === 0 ? '±0' : ('↓ ' + fmt(pv.delta)));
        var aBag = artOn();
        var icoHtml = aBag
          ? '<span class="bag-ico" style="background-image:url(\'' + aBag.frameUrl(it.rar) + '\')"><img class="bag-art" src="' + aBag.equipUrl(it) + '" alt=""></span>'
          : '<span class="bag-ico" style="background:' + rar.color + '">' + slot.name.charAt(0) + '</span>';
        var bExp = bagUi.expand === r.idx;
        html += '<div class="bag-row' + (it.lock ? ' locked' : '') + (bExp ? ' open' : '') + '">' +
          '<div class="bag-main" data-bagexpand="' + r.idx + '" title="点击展开与当前装备的逐项属性对比">' +
            icoHtml +
            '<div class="bag-info">' +
              '<div class="bag-name" style="color:' + rar.color + '">' + rar.name + '·' + slot.name + ' <b>Lv.' + it.ilvl + '</b>' +
                (it.set && D.SET_BY_ID[it.set] ? ' <em class="bag-set" style="background:' + D.SET_BY_ID[it.set].bg + ';border-color:' + D.SET_BY_ID[it.set].border + ';color:' + D.SET_BY_ID[it.set].color + '">' + D.SET_BY_ID[it.set].glyph + '套</em>' : '') +
                (it.lock ? ' <em class="bag-lock">锁</em>' : '') + '</div>' +
              '<div class="bag-affix">' + aff + '</div>' +
            '</div>' +
            '<div class="bag-cmp ' + (pv.better ? 'up' : 'down') + '"><b>' + dlt + '</b><small>' + (pv.better ? '可换装' : '比身上') + '</small><i class="bag-arrow">' + (bExp ? '▾' : '▸') + '</i></div>' +
          '</div>' +
          (bExp ? bagDiffHtml(sv, it) : '') +
          '<div class="bag-acts">' +
            '<button class="btn bag-btn ' + (pv.better ? 'btn-primary' : 'btn-ghost') + '" data-bagequip="' + r.idx + '">装备</button>' +
            '<button class="btn bag-btn btn-ghost" data-baglock="' + r.idx + '">' + (it.lock ? '解锁' : '锁定') + '</button>' +
            '<button class="btn bag-btn btn-ghost" data-bagsell="' + r.idx + '"' + (it.lock ? ' disabled' : '') + '>分解 <i class="coin-dot"></i>' + fmt(pv.value) + '</button>' +
          '</div>' +
        '</div>';
      });
      html += '</div>';
    }
    html += '<div class="bag-auto"><span>开灯自动分解</span>';
    AUTO_SALVAGE_OPTS.forEach(function (o) {
      html += '<button class="bag-chip' + (auto === o[0] ? ' on' : '') + '" data-autosv="' + o[0] + '">' + o[1] + '</button>';
    });
    html += '</div>';
    /* v1.7：套装保护开关 */
    var protectOn = sv.setProtect !== false;
    html += '<div class="bag-auto bag-protect"><span>套装保护</span>' +
      '<button class="bag-chip' + (protectOn ? ' on' : '') + '" data-setprotect="1">开</button>' +
      '<button class="bag-chip' + (!protectOn ? ' on' : '') + '" data-setprotect="0">关</button></div>';
    html += '<div class="bag-protect-tip">开启后，会拆散 2 / 4 / 6 件套的更高战力掉落不会自动换上，而是放入背包，可在背包里手动装备。默认开启。</div>';
    html += '<div class="m-actions m-sticky"><button class="btn btn-soft" id="btnSalvageJunk">一键分解更差的</button><button class="btn btn-ghost" id="mOk">关闭</button></div>';
    openModal('背包', html, function (body) {
      body.querySelector('#mOk').onclick = closeModal;
      var bc = body.querySelectorAll('[data-bfil]');
      for (var i = 0; i < bc.length; i++) bc[i].onclick = function () {
        bagUi.filter = this.getAttribute('data-bfil'); bagUi.result = ''; bagUi.expand = -1; openBagModal('');
      };
      var bxp = body.querySelectorAll('[data-bagexpand]');
      for (i = 0; i < bxp.length; i++) bxp[i].onclick = function () {
        var bi = Number(this.getAttribute('data-bagexpand'));
        bagUi.expand = bagUi.expand === bi ? -1 : bi;
        openBagModal('');
      };
      var be = body.querySelectorAll('[data-bagequip]');
      for (i = 0; i < be.length; i++) be[i].onclick = function () { doBagEquip(Number(this.getAttribute('data-bagequip'))); };
      var bl = body.querySelectorAll('[data-baglock]');
      for (i = 0; i < bl.length; i++) bl[i].onclick = function () { doBagLock(Number(this.getAttribute('data-baglock'))); };
      var bs = body.querySelectorAll('[data-bagsell]');
      for (i = 0; i < bs.length; i++) bs[i].onclick = function () { doBagSell(Number(this.getAttribute('data-bagsell'))); };
      var ba = body.querySelectorAll('[data-autosv]');
      for (i = 0; i < ba.length; i++) ba[i].onclick = function () {
        var v = L.setAutoSalvage(S.save, Number(this.getAttribute('data-autosv')));
        var lbl = ''; for (var j = 0; j < AUTO_SALVAGE_OPTS.length; j++) if (AUTO_SALVAGE_OPTS[j][0] === v) lbl = AUTO_SALVAGE_OPTS[j][1];
        A.sfx('enh'); writeSave();
        openBagModal('开灯自动分解线已设为「' + lbl + '」');
      };
      var bp = body.querySelectorAll('[data-setprotect]');
      for (i = 0; i < bp.length; i++) bp[i].onclick = function () {
        var on = this.getAttribute('data-setprotect') === '1';
        L.setSetProtect(S.save, on);
        A.sfx('enh'); writeSave();
        openBagModal(on ? '套装保护已<b>开启</b>：会拆散套装的更高战力掉落将放入背包' : '套装保护已<b>关闭</b>：恢复按战力自动换装');
      };
      body.querySelector('#btnSalvageJunk').onclick = openSalvageJunkConfirm;
      var upBtn = body.querySelector('#btnBagUp');
      if (upBtn) upBtn.onclick = doBagUpgrade;
    });
  }
  function openBagFresh() { bagUi.filter = 'all'; bagUi.result = ''; bagUi.expand = -1; openBagModal(''); }
  function doBagUpgrade() {
    var r = L.upgradeBag(S.save);
    if (!r.ok) { showToast(r.reason === 'max' ? '背包已是最大容量' : '条件不足，暂时无法扩容'); A.sfx('error'); return; }
    A.sfx('unlock'); writeSave(); renderAll();
    openBagModal('背包扩容到 <b>' + r.nextCapacity + ' 格</b>！花费金币 ' + fmt(r.gold) + (r.ore ? ' + 矿石 ' + r.ore : ''));
  }
  function doBagEquip(idx) {
    bagUi.expand = -1;
    var sv = S.save, it = L.bagItems(sv)[idx];
    if (!it) return;
    var name = itemTag(it) + ' Lv.' + it.ilvl;
    var r = L.equipFromBag(sv, idx);
    if (!r.ok) return;
    applyStats({ healDelta: true });
    A.sfx('equip');
    popSlot(it.slot);
    writeSave(); renderAll();
    openBagModal('已装备 ' + name + '，' + (r.delta >= 0 ? '战力 <b>+' + fmt(r.delta) + '</b>' : '战力 <b>' + fmt(r.delta) + '</b>') +
      (r.old ? '（换下的旧装备已放进背包）' : '') + (it.lock ? '；该装备已锁定，此部位不会被自动替换' : ''));
  }
  function doBagLock(idx) {
    bagUi.expand = -1;
    var sv = S.save, it = L.bagItems(sv)[idx];
    if (!it) return;
    var locked = L.toggleBagLock(sv, idx);
    A.sfx('enh'); writeSave();
    openBagModal((locked ? '已锁定 ' : '已解锁 ') + itemTag(it) + ' Lv.' + it.ilvl + (locked ? '：不会被分解' : ''));
  }
  function doBagSell(idx) {
    bagUi.expand = -1;
    var sv = S.save, it = L.bagItems(sv)[idx];
    if (!it) return;
    if (it.lock) { showToast('已锁定，先解锁再分解'); A.sfx('error'); return; }
    var tag = itemTag(it) + ' Lv.' + it.ilvl;
    var g = L.salvageBag(sv, idx);
    if (g == null) return;
    A.sfx('gold'); writeSave(); renderAll();
    openBagModal('分解 ' + tag + '，金币 <b>+' + fmt(g) + '</b>');
  }
  function openSalvageJunkConfirm() {
    var sv = S.save, items = L.bagItems(sv), curP = L.power(L.computeStats(sv)), n = 0, total = 0;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.lock) continue;
      if (L.powerWithEquip(sv, it.slot, it) <= curP) { n++; total += L.salvageValue(it); }
    }
    if (!n) { showToast('没有可分解的装备（已锁定与可换装的会保留）'); return; }
    var html = '<p>将分解 <b>' + n + '</b> 件未锁定、且不优于当前装备的物品，预计获得 <b>' + fmt(total) + '</b> 金币。<br>已锁定与可换装的装备会保留。</p>' +
      '<div class="m-actions"><button class="btn btn-ghost" id="mCancel">取消</button><button class="btn btn-primary" id="mConfirm">确认分解</button></div>';
    openModal('一键分解', html, function (body) {
      body.querySelector('#mCancel').onclick = function () { openBagModal(''); };
      body.querySelector('#mConfirm').onclick = function () {
        var r = L.salvageJunk(S.save);
        A.sfx('gold'); writeSave(); renderAll();
        openBagModal('分解了 ' + r.count + ' 件，金币 <b>+' + fmt(r.gold) + '</b>');
      };
    });
  }

  /* ================= v2.0 多角色：顶栏头像 / 角色弹窗 / 切换 ================= */
  function updateRosterBtn() {
    var btn = $('btnRoster'); if (!btn || !S.save) return;
    var art = artOn(), cls = L.classOf(S.save);
    var img = $('rosterAv'), fb = $('rosterFb');
    if (art && art.avatarUrl) {
      img.src = art.avatarUrl(S.save.cls);
      img.classList.remove('hidden'); fb.classList.add('hidden');
    } else {
      img.classList.add('hidden'); fb.classList.remove('hidden');
      fb.textContent = cls.name.charAt(0);
    }
    btn.title = '角色：' + (S.save.name || '冒险者') + '（点此切换）';
  }

  /* 切换当前角色：保存旧角色 → 切换 active → 重算属性 → 战斗重置到新角色关卡（试炼中禁止） */
  function switchCharacter(idx) {
    if (!S.profile) return false;
    if (challengeBusy()) return false;
    idx = Math.floor(Number(idx));
    if (idx === S.profile.active) { showToast('这已经是当前角色'); return false; }
    if (!(idx >= 0 && idx < D.ROSTER_MAX) || !S.profile.slots[idx]) { showToast('该槽位还没有角色'); A.sfx('error'); return false; }
    writeSave(); /* 旧角色 lastTime=now 落盘：非当前角色不累计离线收益 */
    var r = L.rosterSwitch(S.profile, idx);
    if (!r.ok) { showToast('无法切换角色'); A.sfx('error'); return false; }
    syncActive();
    applyAudioSettings();
    Battle.resetAll();
    setTicker('已切换：' + S.save.name + ' · ' + L.classOf(S.save).name + ' Lv.' + S.save.level + ' · ' + L.stageLabel(S.save.stage));
    renderAll();
    writeSave();
    A.sfx('evolve');
    showToast('已切换角色：' + S.save.name, 1600);
    return true;
  }

  function openRosterModal() {
    var busy = !!(Battle.state && Battle.state.challenge);
    var list = L.rosterSummary(S.profile);
    var art = artOn();
    var cards = list.map(function (it) {
      if (it.empty) {
        return '<div class="roster-card empty" data-rempty="' + it.idx + '">' +
          '<div class="roster-empty-txt">空角色位 ' + (it.idx + 1) + '</div>' +
          '<button class="btn btn-soft roster-new-btn" data-rnew="' + it.idx + '"' + (busy ? ' disabled' : '') + '>＋ 创建新角色</button></div>';
      }
      var cls = D.CLASSES[it.cls] || D.CLASSES.novice;
      var av = (art && art.avatarUrl) ? '<img src="' + art.avatarUrl(it.cls) + '" alt="">' : cls.name.charAt(0);
      return '<div class="roster-card' + (it.active ? ' active' : '') + '" data-ridx="' + it.idx + '">' +
        '<span class="roster-avatar" style="background:' + (CLS_COLORS[it.cls] || '#9aa4b2') + '">' + av + '</span>' +
        '<div class="roster-info">' +
          '<div class="roster-name">' + escHtml(it.name) + (it.active ? '<i class="roster-tag">当前</i>' : '') + '</div>' +
          '<div class="roster-sub">' + escHtml(it.clsName) + ' Lv.' + it.level + ' · ' + escHtml(it.stageText) + '</div>' +
          '<div class="roster-sub">金币 ' + fmt(it.gold) + ' · 槽位 ' + (it.idx + 1) + '</div>' +
        '</div>' +
        '<div class="roster-acts">' +
          '<button class="btn ' + (it.active ? 'btn-ghost' : 'btn-primary') + ' roster-go-btn" data-rgo="' + it.idx + '"' + (it.active || busy ? ' disabled' : '') + '>' + (it.active ? '当前' : '进入') + '</button>' +
          '<button class="btn btn-ghost roster-del-btn" data-rdel="' + it.idx + '" style="color:#d04a3a"' + (busy ? ' disabled' : '') + '>删除</button>' +
        '</div></div>';
    }).join('');
    var Q = D.ROSTER_QUICK;
    var html =
      '<div class="roster-list">' + cards + '</div>' +
      '<div class="roster-form hidden" id="rosterForm">' +
        '<h4>创建新角色 <span id="rfSlot" style="font-weight:400;color:#9a8672"></span></h4>' +
        '<input class="roster-input" id="rName" maxlength="' + D.ROSTER_NAME_MAX + '" placeholder="角色名（最多 ' + D.ROSTER_NAME_MAX + ' 字）" value="">' +
        '<div class="rf-row"><div class="rf-label">开局方式</div><div class="rf-opts">' +
          '<button class="rf-opt on" data-rstart="novice">Lv.1 见习者<small>完整新手成长</small></button>' +
          '<button class="rf-opt" data-rstart="quick">Lv.10 快速起步<small>自选基础职业</small></button>' +
        '</div></div>' +
        '<div class="rf-row hidden" id="rfClsRow"><div class="rf-label">基础职业</div><div class="rf-opts">' +
          '<button class="rf-opt on" data-rcls="warrior">战士<small>生命 / 防御</small></button>' +
          '<button class="rf-opt" data-rcls="mage">法师<small>攻击 / 暴击</small></button>' +
          '<button class="rf-opt" data-rcls="archer">射手<small>攻速 / 暴击</small></button>' +
        '</div>' +
        '<div class="rf-label" style="margin-top:6px">起步补给：金币 ' + Q.gold + ' · 灯油 ' + Q.oil + ' · 技能书 ' + Q.books + ' · 稀有武器 1 件</div></div>' +
        '<div class="m-actions"><button class="btn btn-ghost" id="rCancel">取消</button><button class="btn btn-primary" id="rCreate">创建并进入</button></div>' +
      '</div>' +
      (busy ? '<div class="roster-note" style="color:#c05a2e">试炼进行中：完成或放弃试炼后再切换 / 创建 / 删除角色。</div>' : '') +
      '<div class="roster-note">各角色的关卡、等级、职业、装备、金币、矿山、庄园、试炼与成就相互独立；音效/音乐与导出备份为账号级。非当前角色不累计离线收益。</div>' +
      '<div class="m-actions"><button class="btn btn-ghost" id="mOk">关闭</button></div>';
    openModal('角色', html, function (body) {
      var form = body.querySelector('#rosterForm');
      var pendSlot = -1, start = 'novice', pickCls = 'warrior';
      function openForm(idx) {
        if (busy) { showToast('试炼进行中，先完成或放弃', 1500); return; }
        pendSlot = idx; start = 'novice'; pickCls = 'warrior';
        body.querySelector('#rfSlot').textContent = '· 槽位 ' + (idx + 1);
        body.querySelector('#rName').value = '冒险者' + (idx + 1);
        form.classList.remove('hidden');
        body.querySelectorAll('[data-rstart]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rstart') === 'novice'); });
        body.querySelectorAll('[data-rcls]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rcls') === 'warrior'); });
        body.querySelector('#rfClsRow').classList.add('hidden');
      }
      body.querySelectorAll('[data-rnew]').forEach(function (b) {
        b.onclick = function () { openForm(Number(b.getAttribute('data-rnew'))); };
      });
      body.querySelectorAll('[data-rstart]').forEach(function (b) {
        b.onclick = function () {
          start = b.getAttribute('data-rstart');
          body.querySelectorAll('[data-rstart]').forEach(function (x) { x.classList.toggle('on', x === b); });
          body.querySelector('#rfClsRow').classList.toggle('hidden', start !== 'quick');
        };
      });
      body.querySelectorAll('[data-rcls]').forEach(function (b) {
        b.onclick = function () {
          pickCls = b.getAttribute('data-rcls');
          body.querySelectorAll('[data-rcls]').forEach(function (x) { x.classList.toggle('on', x === b); });
        };
      });
      body.querySelector('#rCancel').onclick = function () { form.classList.add('hidden'); pendSlot = -1; };
      body.querySelector('#rCreate').onclick = function () {
        if (busy) { showToast('试炼进行中，先完成或放弃', 1500); return; }
        if (pendSlot < 0) return;
        var name = body.querySelector('#rName').value;
        var r = L.rosterCreate(S.profile, { slot: pendSlot, name: name, start: start, cls: pickCls }, Date.now());
        if (!r.ok) { showToast(r.reason === 'full' ? '角色位已满' : '创建失败', 1500); A.sfx('error'); return; }
        writeSave();
        L.rosterSwitch(S.profile, r.slot);
        syncActive();
        applyAudioSettings();
        Battle.resetAll();
        setTicker('已创建角色：' + S.save.name + ' · ' + L.classOf(S.save).name + ' Lv.' + S.save.level + ' · 新旅程开始！');
        renderAll(); writeSave();
        closeModal();
        A.sfx('evolve');
        showToast('创建成功，已进入：' + S.save.name, 1800);
      };
      body.querySelectorAll('[data-rgo]').forEach(function (b) {
        b.onclick = function () {
          var idx = Number(b.getAttribute('data-rgo'));
          if (switchCharacter(idx)) closeModal();
        };
      });
      body.querySelectorAll('[data-rdel]').forEach(function (b) {
        b.onclick = function () {
          if (busy) { showToast('试炼进行中，先完成或放弃', 1500); return; }
          var idx = Number(b.getAttribute('data-rdel'));
          var it = L.rosterSummary(S.profile)[idx];
          if (!it || it.empty) return;
          openModal('删除角色', '<p>将删除角色「<b>' + escHtml(it.name) + '</b>」（' + escHtml(it.clsName) + ' Lv.' + it.level + ' · ' + escHtml(it.stageText) + '）。</p>' +
            '<p style="font-size:12px;color:#a08a76">该角色独立拥有的关卡进度、装备、金币、矿山、庄园、试炼与成就将全部清空，无法恢复。</p>' +
            '<div class="m-actions"><button class="btn btn-ghost" id="rdCancel">取消</button><button class="btn btn-primary" id="rdOk" style="background:linear-gradient(180deg,#ff7a6a,#e8503d);box-shadow:0 3px 0 #b23a2a">确认删除</button></div>', function (b2) {
            b2.querySelector('#rdCancel').onclick = function () { openRosterModal(); };
            b2.querySelector('#rdOk').onclick = function () {
              var wasActive = S.profile.active === idx;
              var r = L.rosterDelete(S.profile, idx);
              if (!r.ok) { showToast('删除失败'); return; }
              if (wasActive) {
                S.save = S.profile.slots[r.active];
                syncActive();
                applyAudioSettings();
                Battle.resetAll();
                setTicker('已切换到：' + S.save.name + ' · ' + L.classOf(S.save).name + ' Lv.' + S.save.level);
              }
              writeSave(); renderAll();
              openRosterModal();
              showToast('已删除角色：' + it.name, 1600);
            };
          });
        };
      });
      body.querySelector('#mOk').onclick = closeModal;
    });
  }

  /* ================= 设置：音效 / 导出 / 导入 / 重置 ================= */
  function openSettingsModal() {
    var st = (S.profile && S.profile.settings) || { sound: true, music: true };
    var html =
      '<div class="set-row"><span>音效<small>点灯、战斗、技能、界面提示音（账号级）</small></span><button class="btn set-btn btn-ghost" id="setSound">' + (st.sound !== false ? '已开启' : '已关闭') + '</button></div>' +
      '<div class="set-row"><span>音乐<small>5 首程序化 BGM（主界面 / 战斗 / 首领 / 庄园矿山 / 塔，账号级）</small></span><button class="btn set-btn btn-ghost" id="setMusic">' + (st.music !== false ? '已开启' : '已关闭') + '</button></div>' +
      '<div class="set-block"><div class="set-label"><span>导出账号存档码（含全部角色 / 当前角色 / 设置，复制保存）</span></div>' +
      '<textarea class="set-area" id="expArea" readonly></textarea>' +
      '<div style="margin-top:5px;text-align:right"><button class="btn set-btn btn-soft" id="btnCopy">复制存档码</button></div></div>' +
      '<div class="set-block"><div class="set-label"><span>导入存档码（GUGU7. 整号替换全部角色；旧版码只覆盖当前角色）</span></div>' +
      '<textarea class="set-area" id="impArea" placeholder="把 GUGU7. 开头的账号存档码粘贴到这里（旧版 GUGU2. / GUGU3. / GUGU4. / GUGU5. / GUGU6. 也兼容）"></textarea>' +
      '<div style="margin-top:5px;text-align:right"><button class="btn set-btn btn-soft" id="btnImport">导入存档</button></div></div>' +
      '<div class="set-row" style="border-top:1px solid #f3e6d3;border-bottom:0;margin-top:6px"><span>重置存档<small>清空全部角色与进度，重新开始</small></span><button class="btn set-btn btn-ghost" id="btnWipe" style="color:#d04a3a">重置</button></div>' +
      '<div class="brand-row"><img class="brand-logo" src="assets/art/brand/logo.webp" alt="菇菇远征"></div>' +
      '<div class="set-note" style="text-align:center">菇菇远征 v2.1.0 · 离线单机版 · 进度自动保存在本机</div>' +
      '<div class="m-actions"><button class="btn btn-primary" id="mOk">关闭</button></div>';
    openModal('设置', html, function (body) {
      body.querySelector('#expArea').value = L.encodeProfile(S.profile);
      body.querySelector('#mOk').onclick = closeModal;
      body.querySelector('#setSound').onclick = function () {
        st.sound = !(st.sound !== false);
        S.save.sound = st.sound;
        A.setEnabled(st.sound);
        this.textContent = st.sound ? '已开启' : '已关闭';
        if (st.sound) A.sfx('lamp');
        writeSave();
      };
      body.querySelector('#setMusic').onclick = function () {
        st.music = !(st.music !== false);
        S.save.music = st.music;
        A.setMusicEnabled(st.music);
        this.textContent = st.music ? '已开启' : '已关闭';
        if (st.music) syncMusic();
        writeSave();
      };
      body.querySelector('#btnCopy').onclick = function () {
        var ta = body.querySelector('#expArea');
        ta.focus(); ta.select(); ta.setSelectionRange(0, 99999);
        var done = false;
        try { done = doc.execCommand('copy'); } catch (e) { done = false; }
        if (!done && root.navigator && root.navigator.clipboard) {
          root.navigator.clipboard.writeText(ta.value).then(function () { showToast('存档码已复制'); }, function () { showToast('请长按文本框手动复制'); });
          return;
        }
        showToast(done ? '存档码已复制' : '请长按文本框手动复制');
      };
      body.querySelector('#btnImport').onclick = function () {
        var code = body.querySelector('#impArea').value;
        var res = L.decodeProfileCode(code);
        if (!res) { showToast('存档码无效或已损坏'); A.sfx('error'); return; }
        if (res.kind === 'profile') {
          openModal('导入账号存档', '<p>将用这份存档替换<b>当前全部角色与设置</b>（包括未单独导出的其它角色进度）。</p>' +
            '<p style="font-size:12px;color:#a08a76">建议先把当前账号导出备份；此操作不可撤销。</p>' +
            '<div class="m-actions"><button class="btn btn-ghost" id="imCancel">取消</button><button class="btn btn-primary" id="imOk">确认导入</button></div>', function (b2) {
            b2.querySelector('#imCancel').onclick = closeModal;
            b2.querySelector('#imOk').onclick = function () {
              adoptProfile(res.profile);
              closeModal();
              A.sfx('evolve');
              showToast('导入成功！', 2000);
            };
          });
          return;
        }
        /* 旧版单角色码（GUGU2–6）：只覆盖当前角色槽位，其它角色保留 */
        L.rosterImportLegacy(S.profile, res.save, Date.now());
        adoptProfile(S.profile);
        closeModal();
        A.sfx('evolve');
        showToast('导入成功！旧版存档已导入到当前角色', 2200);
      };
      body.querySelector('#btnWipe').onclick = function () {
        openModal('重置存档', '<p>将清空<b>全部角色</b>的关卡进度、等级、职业、装备、金币、矿山、庄园与成就，整号从头开始。<br>此操作不可撤销（建议先导出账号存档码备份）。</p>' +
          '<div class="m-actions"><button class="btn btn-ghost" id="mCancel">取消</button><button class="btn btn-primary" id="mOk" style="background:linear-gradient(180deg,#ff7a6a,#e8503d);box-shadow:0 3px 0 #b23a2a">确认重置</button></div>', function (b2) {
          b2.querySelector('#mCancel').onclick = closeModal;
          b2.querySelector('#mOk').onclick = function () {
            Store.clear();
            adoptProfile(L.newProfile());
            closeModal();
            showToast('存档已重置，新的旅程开始啦');
          };
        });
      };
    });
  }

  /* 整号切换（导入 / 重置）：替换 profile 并重新绑定 active 角色 */
  function adoptProfile(profile) {
    S.profile = profile ? L.sanitizeProfile(profile) : L.newProfile();
    S.save = null;
    syncActive();
    S.save.lastTime = Date.now(); S.save.oilTs = Date.now();
    applyAudioSettings();
    Battle.resetAll();
    renderAll();
    setTicker(S.save.totalLamps > 0 ? '欢迎回来，继续点灯变强吧' : '点一下神灯，开出你的第一件装备');
    writeSave();
  }

  /* ================= 离线收益 ================= */
  function grantOffline(isInit) {
    var sv = S.save, now = Date.now();
    var elapsed = Math.max(0, (now - (sv.lastTime || now)) / 1000);
    recoverTimed(now);
    if (elapsed < D.OFFLINE_MIN_SEC) return;
    var gold = L.offlineGold(sv.stage, elapsed);
    if (gold <= 0) return;
    sv.gold += gold;
    S.dirty = true;
    var capped = Math.min(elapsed, D.OFFLINE_CAP_SEC);
    var html = '你离开的 ' + fmtDuration(capped) + ' 里，菇菇一直在推图：<br><b>+' + gold.toLocaleString('en-US') + ' 金币</b><br>' +
      '<span style="font-size:11.5px;color:#b09a88">' + (elapsed > D.OFFLINE_CAP_SEC ? '离线收益最多累计 4 小时；' : '') + '灯油已按离线时间恢复</span>' +
      '<div class="m-actions"><button class="btn btn-primary" id="mOk">收下</button></div>';
    var show = function () { openModal('离线收益', html, function (b) { b.querySelector('#mOk').onclick = closeModal; }); };
    /* v1.8.0 修正：试炼进行中不弹离线弹窗（否则会盖住仍在战斗的试炼），金币已入账改用 toast 告知 */
    if (Battle.state && Battle.state.challenge) { showToast('离线收益 +' + fmt(gold) + ' 金币（已入账）', 2000); return; }
    if (isInit) root.setTimeout(show, 380); else show();
  }

  /* ================= 新手引导 ================= */
  var GUIDE = [
    { sel: '#btnLamp', text: '点一下神灯，开出你的第一件装备！更强的会自动换上，其余会进背包或自动分解。', ok: function () { return S.save.totalLamps >= 1; } },
    { sel: '#slots', text: '这里是 6 个装备部位：点一下查看属性并强化。强化等级跟着部位走，换装不会掉；彩色边框是品质，左上角「套」是套装部件。', ok: null },
    { sel: '#btnUpLamp', text: '金币够了就升级神灯：装备等级、史诗概率和灯油上限都会提升。', ok: function () { return S.save.lampLv >= 2; } },
    { sel: '#btnBag', text: '背包里放着没换上的稀有以上装备和换下来的好装备：可锁定、分解或手动穿戴；容量不够还能扩容。', ok: null }
  ];
  function guideActive() { return S.save.guideStep < GUIDE.length && !modalOpen() && !(Battle.state && Battle.state.challenge) && GG.state.save; }
  function positionGuide() {
    var step = GUIDE[S.save.guideStep];
    if (!step) return;
    var el = doc.querySelector(step.sel);
    if (!el) return;
    var appRect = $('app').getBoundingClientRect(), r = el.getBoundingClientRect(), pad = 6;
    var ring = $('coachRing');
    ring.style.left = (r.left - appRect.left - pad) + 'px';
    ring.style.top = (r.top - appRect.top - pad) + 'px';
    ring.style.width = (r.width + pad * 2) + 'px';
    ring.style.height = (r.height + pad * 2) + 'px';
    var bubble = $('coachBubble'), bw = 238, bh = bubble.offsetHeight || 92;
    var cx = r.left - appRect.left + r.width / 2;
    var left = clamp(cx - bw / 2, 10, Math.max(10, appRect.width - bw - 10));
    var top = r.top - appRect.top - bh - 14;
    if (top < 8) top = r.bottom - appRect.top + 14;
    bubble.style.left = left + 'px';
    bubble.style.top = top + 'px';
    if ($('coachText').textContent !== step.text) $('coachText').textContent = step.text;
    $('coachNext').textContent = step.ok ? '知道了' : '下一步';
  }
  function tickGuide() {
    if (!guideActive()) { $('coach').classList.add('hidden'); return; }
    var step = GUIDE[S.save.guideStep];
    if (step.ok && step.ok()) {
      S.save.guideStep++;
      writeSave();
      if (S.save.guideStep >= GUIDE.length) { $('coach').classList.add('hidden'); return; }
    }
    $('coach').classList.remove('hidden');
    positionGuide();
  }
  function guideNext() {
    if (!guideActive()) return;
    S.save.guideStep++;
    writeSave();
    if (S.save.guideStep >= GUIDE.length) $('coach').classList.add('hidden');
  }

  /* ================= 战斗回调 ================= */
  GG.onLevelUp = function (ups, level) {
    var prevLv = level - ups;
    applyStats({ fullHeal: true }); /* 内部会 autoFillRunes，补上等级/符文槽解锁后的空槽 */
    A.sfx('level');
    Battle.showBanner('Lv.' + level, '升级！生命回满', 1.2);
    if (Battle.spawnFx) Battle.spawnFx('level', null, null, 0.95, '#ffe08a');
    var runeMsg = '';
    for (var ri = 0; ri < D.RUNE_SLOTS_UNLOCK.length; ri++) {
      var th = D.RUNE_SLOTS_UNLOCK[ri];
      if (level >= th && prevLv < th) { runeMsg = '解锁第 ' + (ri + 1) + ' 个符文槽！可在人物面板装备符文'; break; }
    }
    var awMsg = '';
    if (level >= D.TALENT_UNLOCK_LV && prevLv < D.TALENT_UNLOCK_LV) {
      awMsg = '已满级并开启「菇灵觉醒」！满级后击杀经验自动转化为菇灵精华';
      Battle.showBanner('Lv.' + D.TALENT_UNLOCK_LV + ' 觉醒', '菇灵觉醒已开启', 1.5);
    }
    var info = L.evolveInfo(S.save);
    if (info.ok) showToast('达到 Lv.' + info.evolveLv + '，可以转职了！', 2200);
    else if (runeMsg) showToast(runeMsg, 2300);
    else if (awMsg) showToast(awMsg, 2600);
    renderAll();
  };
  GG.onStageClear = function (cleared, bonus) {
    var sv = S.save;
    var prevCleared = sv.cleared || 0;
    if (cleared > sv.cleared) sv.cleared = cleared;
    var newly = L.unlockCheck(sv);
    var toastMsg = '';
    /* 通关第 60 关：第 3 个同伴位；通关第 10 关：解锁 2 倍速 */
    var teamMsg = '';
    if (prevCleared < D.TEAM_SLOTS_UNLOCK && cleared >= D.TEAM_SLOTS_UNLOCK) teamMsg = '解锁第 3 个同伴位（最多上阵 3 只）';
    var speedMsg = '';
    if (prevCleared < D.SPEED2_UNLOCK_CLEARED && cleared >= D.SPEED2_UNLOCK_CLEARED) speedMsg = '解锁 2 倍速战斗（左上角切换）';
    /* v2.1：通关第 30 / 60 / 90 关解锁遗物槽 */
    var relicMsg = '';
    for (var rsi = 0; rsi < D.RELIC_SLOTS_UNLOCK.length; rsi++) {
      var rth = D.RELIC_SLOTS_UNLOCK[rsi];
      if (prevCleared < rth && cleared >= rth) { relicMsg = '解锁第 ' + (rsi + 1) + ' 个遗物槽（人物面板装备遗物）'; break; }
    }
    if (newly.length) {
      A.sfx('unlock');
      var names = newly.map(function (k) { return D.COMPANION_BY_KEY[k].name; }).join('、');
      showToast('解锁同伴：' + names + '（已自动上阵）', 2400);
      setTicker('首次通关 BOSS 解锁同伴 <b>' + names + '</b>，已自动上阵');
    } else if (teamMsg) {
      A.sfx('unlock');
      showToast(teamMsg, 2400);
      setTicker('<b>' + teamMsg + '</b>，去同伴弹窗安排队伍吧');
    } else if (relicMsg) {
      A.sfx('unlock');
      showToast(relicMsg, 2400);
      setTicker('<b>' + relicMsg + '</b>，去人物面板查看已解锁遗物');
    } else if (speedMsg) {
      A.sfx('unlock');
      showToast(speedMsg, 2400);
      setTicker('<b>' + speedMsg + '</b>，战斗节奏更快了');
    }
    /* 无尽塔每 10 层首通里程碑奖励 */
    var tm = L.towerMilestoneReward(cleared);
    if (tm) {
      sv.gold += tm.gold;
      sv.books = (sv.books || 0) + tm.books;
      sv.mine.ore = (sv.mine.ore || 0) + tm.ore;
      if (tm.essence) sv.essence = (sv.essence || 0) + tm.essence;
      A.sfx('unlock');
      showToast('无尽塔 ' + tm.layer + ' 层里程碑：金币 +' + fmt(tm.gold) + ' · 矿石 +' + tm.ore + ' · 技能书 +' + tm.books + (tm.essence ? ' · 精华 +' + tm.essence : ''), 3000);
      setTicker('无尽塔 <b>' + tm.layer + ' 层</b>首通奖励：金币 +' + fmt(tm.gold) + '、矿石 +' + tm.ore + '、技能书 +' + tm.books + (tm.essence ? '、菇灵精华 +' + tm.essence : ''));
    }
    applyStats({ healDelta: true }); /* 同伴/符文/新解锁条件可能改变上限 */
    if (cleared === D.TOTAL_STORY_STAGES) {
      root.setTimeout(function () {
        openModal('主线通关！', '<p>你击败了终章首领，主线 100 关全部通关！<br>接下来可以继续挑战 <b style="font-size:15px">无尽塔</b>，层数没有上限，看你能推到多高。</p>' +
          '<div class="m-actions"><button class="btn btn-primary" id="mOk">继续挑战</button></div>', function (b) { b.querySelector('#mOk').onclick = closeModal; });
      }, 1100);
    }
    renderAll();
    writeSave();
  };

  /* v1.8：试炼进行中屏蔽导航 / 设置 / 转职（结果弹窗不受影响） */
  function challengeBusy() {
    if (Battle.state && Battle.state.challenge) {
      showToast('试炼进行中，先完成或放弃', 1500);
      return true;
    }
    return false;
  }

  /* ================= 事件绑定 ================= */
  function bindEvents() {
    /* v1.8.0：试炼进行中同时屏蔽点灯 / 强化 / 神灯 / 同伴 / 人物面板 / 锁定（否则可中途换装回血、改技能符文，破坏不回血与评级口径） */
    $('btnLamp').addEventListener('click', function () { A.unlock(); if (challengeBusy()) return; doPull(1); });
    $('btnTen').addEventListener('click', function () { A.unlock(); if (challengeBusy()) return; doPull(10); });
    $('btnUpLamp').addEventListener('click', function () { if (challengeBusy()) return; doUpLamp(); });
    $('btnEnhance').addEventListener('click', function () { if (challengeBusy()) return; doEnhance(); });
    $('btnComp').addEventListener('click', function () { if (challengeBusy()) return; openCompModal(); });
    $('btnChar').addEventListener('click', function () { if (challengeBusy()) return; openCharModal(); });
    $('btnRoster').addEventListener('click', function () { A.unlock(); if (challengeBusy()) return; openRosterModal(); });
    $('btnDungeon').addEventListener('click', function () { A.unlock(); if (challengeBusy()) return; openChallengeModal(); });
    $('btnMine').addEventListener('click', function () { A.unlock(); if (challengeBusy()) return; openMineModal(''); });
    $('btnManor').addEventListener('click', function () { A.unlock(); if (challengeBusy()) return; openManorModal(''); });
    $('btnAch').addEventListener('click', function () { A.unlock(); if (challengeBusy()) return; openAchModal(''); });
    $('btnBag').addEventListener('click', function () { A.unlock(); if (challengeBusy()) return; openBagFresh(); });
    var bq = $('btnQuit');
    if (bq) bq.addEventListener('click', function () { A.unlock(); quitChallenge(); });
    var afRow = $('stageAffix'), scRow = $('chScore');
    if (afRow) afRow.addEventListener('click', function () { if (this._desc) showToast(this._desc, 2400); });
    if (scRow) scRow.addEventListener('click', function () { showToast('限时爆发：60 秒内对训练桩打出尽可能高的伤害，按伤害与入场战力评级', 2400); });
    $('btnLockEquip').addEventListener('click', function () { if (challengeBusy()) return; doToggleEquipLock(); });
    $('modal').addEventListener('click', function (e) { if (e.target === this) closeModal(); });
    root.addEventListener('pointerdown', function () { A.unlock(); }, { passive: true });
    $('btnEvolve').addEventListener('click', function () { if (challengeBusy()) return; openEvolveModal(); });
    $('btnSettings').addEventListener('click', function () { if (challengeBusy()) return; openSettingsModal(); });
    $('btnBurst').addEventListener('click', function () {
      A.unlock();
      var chNow = Battle.state && Battle.state.challenge;
      if (chNow && chNow.restriction === 'noburst') { showToast('今日限制「禁爆发」：灯焰爆发不可用', 1500); A.sfx('error'); return; }
      if (!Battle.burst || !Battle.burst()) { showToast('附近没有敌人，灯焰已蓄满待发', 1400); return; }
      var b = $('btnBurst'); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
      renderHud();
    });
    $('btnSpeed').addEventListener('click', function () {
      A.unlock();
      if (!L.canFast(S.save)) return;
      var on = L.toggleFast(S.save);
      A.sfx('enh'); writeSave(); renderHud();
      showToast(on ? '战斗速度：2x' : '战斗速度：1x', 1300);
    });
    $('coachNext').addEventListener('click', guideNext);
    $('coachSkip').addEventListener('click', function () {
      S.save.guideStep = GUIDE.length; writeSave(); $('coach').classList.add('hidden');
    });
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) { applyOilRegen(); writeSave(); }
      else onResume();
    });
    root.addEventListener('pagehide', function () { applyOilRegen(); writeSave(); });
    root.addEventListener('beforeunload', function () { if (S.profile) { if (S.save) S.save.lastTime = Date.now(); try { Store.write(JSON.stringify(S.profile)); } catch (e) { /* ignore */ } } });
    root.addEventListener('resize', function () { if (guideActive()) positionGuide(); });
    /* 原生壳回调 */
    root.__onAppPause = function () { applyOilRegen(); writeSave(); };
    root.__onAppResume = function () { onResume(); };
  }
  function onResume() {
    if (!S.save) return;
    recoverTimed();
    grantOffline(false);
    S.dirty = true;
    renderAll();
  }

  /* ================= 主循环 ================= */
  var lastTs = 0, saveAcc = 0, hudAcc = 0, modalAcc = 0;
  function frame(now) {
    if (!lastTs) lastTs = now;
    var dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    Battle.update(dt * L.speedMul(S.save)); /* v1.7：2 倍速只缩放战斗时钟（资源恢复/存档节流仍用真实 dt） */
    Battle.render();
    recoverTimed();
    hudAcc += dt;
    if (hudAcc >= 0.12) { hudAcc = 0; renderHud(); tickGuide(); }
    modalAcc += dt;
    if (modalAcc >= 0.5) { modalAcc = 0; if (modalUpdater) modalUpdater(); }
    saveAcc += dt;
    if (saveAcc >= 2) { saveAcc = 0; writeSave(); }
    root.requestAnimationFrame(frame);
  }

  /* ================= 初始化 ================= */
  function boot() {
    S.profile = loadSave();
    if (!S.profile) S.profile = L.newProfile();
    syncActive();
    applyAudioSettings();
    A.music('title');
    Battle.init();
    buildSlots();
    bindEvents();
    renderAll();
    Battle.resetAll();
    if (S.save.totalLamps > 0) setTicker('欢迎回来，继续点灯变强吧');
    grantOffline(true);   /* 先按旧 lastTime 结算离线收益与灯油 */
    renderAll();
    writeSave();
    root.requestAnimationFrame(frame);
  }
  GG.UI = { showToast: showToast, renderAll: renderAll, state: S, openRosterModal: openRosterModal, switchCharacter: switchCharacter, openCharModal: openCharModal };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
