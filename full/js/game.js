/* 菇菇远征 v1.0 —— 战斗循环与 Canvas 绘制 */
(function (root) {
  'use strict';
  var GG = root.GG, L = GG.L, D = GG.data, A = GG.Audio;
  function Art() { return GG.Art && GG.Art.enabled ? GG.Art : null; }
  var FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif';
  var TAU = Math.PI * 2;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmt(n) {
    n = Math.floor(n);
    if (n < 10000) return String(n);
    if (n < 100000000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '万';
    return (n / 100000000).toFixed(2).replace(/\.?0+$/, '') + '亿';
  }
  function S() { return GG.state; }
  function save() { return GG.state.save; }
  function stats() { return B.overrideStats || GG.state.stats; } /* v1.8：限制试炼「禁符文」用覆盖属性 */
  function realTime() { return Date.now(); } /* 供测试覆写（-1ms 时用内部计时） */

  var canvas = null, ctx = null;
  var V = { W: 360, H: 300, dpr: 1, scale: 1, groundY: 260 };
  var B = {
    enemies: [], shots: [], parts: [], nums: [], fx: [],
    spawnIdx: 0, spawnTimer: 0.6, phase: 'fight', phaseT: 0,
    shake: 0, banner: null, time: 0, heroDeaths: 0,
    affix: null, challenge: null, overrideStats: null, challengeResult: null,   /* v1.8：当前关卡词缀 / 试炼状态 / 属性覆盖 / 待结算结果 */
    hero: { x: 64, hp: 100, atkTimer: 0.3, skillTimers: [0.7, 1.3, 1.9], castLock: 0, castPose: 0, shield: 0, shieldMax: 0, shieldT: 0, buff: null, lunge: 0, spin: 0, hurt: 0, dead: 0, rage: 0, rageAuto: 0 }
  };
  var burstGuard = false; /* 灯焰爆发结算期间不充能（防止击杀/伤害回充递归） */
  var gen = 0; /* v1.8：战斗代次，resetAll() 递增；试炼收尾/切关后让残留循环立即退出 */
  function heroX() { return Math.max(50, 64 * V.scale); }
  /* 当前生效的自身增益（攻/速/吸血/减伤） */
  function liveBuff() { var b = B.hero.buff; return b && b.t > 0 ? b : null; }

  /* ================= 对外接口 ================= */
  function onStatsChanged(oldMax, newMax, healDelta, fullHeal) {
    var h = B.hero;
    if (fullHeal) h.hp = newMax;
    else if (newMax > oldMax && healDelta) h.hp += (newMax - oldMax);
    h.hp = Math.max(0, Math.min(newMax, h.hp));
  }
  function showBanner(text, sub, dur) {
    B.banner = { text: text, sub: sub || '', dur: dur || 1.6, t: dur || 1.6 };
  }
  function resetAll() {
    var h = B.hero, sv = save();
    gen++;
    B.challenge = null; B.overrideStats = null;
    B.affix = L.stageAffix(sv.stage);
    h.hp = stats().hp; h.dead = 0; h.spin = 0; h.lunge = 0; h.hurt = 0; h.atkTimer = 0.3;
    h.skillTimers = [0.7, 1.3, 1.9]; h.castLock = 0; h.castPose = 0; h.shield = 0; h.shieldMax = 0; h.shieldT = 0; h.buff = null;
    h.rage = 0; h.rageAuto = 0; burstGuard = false;
    B.enemies = []; B.shots = []; B.parts = []; B.nums = []; B.fx = [];
    B.spawnIdx = sv.kills; B.spawnTimer = 0.6; B.phase = 'fight'; B.phaseT = 0;
    B.banner = null; B.shake = 0; B.heroDeaths = 0;
    if (sv.kills === 0) {
      var sub = B.affix ? ('词缀·' + B.affix.name + '：' + B.affix.desc)
        : (L.isChapterBossStage(sv.stage) ? '章节首领在最后等你' : (L.isBossStage(sv.stage) ? 'BOSS 在最后等你' : '自动战斗，清光小怪即可过关'));
      showBanner(L.stageLabel(sv.stage), sub, B.affix ? 2.4 : 1.9);
    }
  }
  function reviveNow() {
    /* 复活不清场：仍存活的敌人回满血并被推回远处，已击杀数保留，避免进度错乱 */
    B.phase = 'fight';
    var h = B.hero;
    h.hp = stats().hp; h.dead = 0; h.atkTimer = 0.3; h.hurt = 0.4; h.castLock = 0; h.castPose = 0; h.shield = 0; h.shieldMax = 0; h.shieldT = 0; h.buff = null;
    h.rage = 0; h.rageAuto = 0;
    if (!Array.isArray(h.skillTimers)) h.skillTimers = [0.7, 1.3, 1.9];
    for (var si = 0; si < D.SKILL_SLOT_MAX; si++) h.skillTimers[si] = Math.max(h.skillTimers[si] || 0, 1.2 + 0.3 * si);
    B.shots = [];
    for (var i = 0; i < B.enemies.length; i++) {
      var e = B.enemies[i];
      if (e.dead) continue;
      e.hp = e.maxHp; e.enraged = false; e.enrageT = 0; e.atk = e.baseAtk;
      e.state = 'walk'; e.timer = 0;
      e.x = Math.max(e.x, h.x + (120 + Math.random() * 70) * V.scale);
    }
    puff(heroX(), V.groundY - 22 * V.scale, '#ffd166', 14);
  }

  /* ================= 战斗逻辑 ================= */
  function enemySize(e) { return V.scale * (e.dummy ? D.CH_DPS.dummyScale : (e.isChap ? 1.85 : e.isBoss ? 1.5 : e.kind === 6 ? 1.12 : e.kind === 5 ? 0.92 : 1)); }
  function enemyCenterY(e) {
    var sz = enemySize(e);
    if (e.kind === 4) return V.groundY - 34 * sz + e.yJit * 0.3;
    return V.groundY - 14 * sz + e.yJit * 0.3;
  }
  function enemyColor(kind) { return ['#6fd36a', '#5fb9ff', '#b58bff', '#ffc94a', '#8a63e6', '#d6ecff', '#9aa7b8'][kind % 7]; }
  function aliveList() {
    var out = [];
    for (var i = 0; i < B.enemies.length; i++) if (!B.enemies[i].dead) out.push(B.enemies[i]);
    return out;
  }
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
  function makeEnemy(d, opts) {
    opts = opts || {};
    return {
      idx: opts.idx || 0, x: opts.x || 0, yJit: Math.random() * 6 - 3,
      hp: d.maxHp, maxHp: d.maxHp, atk: d.atk, baseAtk: d.atk, isBoss: !!d.isBoss, isChap: !!d.isChapterBoss,
      kind: d.kind, speed: d.speed, state: opts.state || 'walk', timer: opts.timer || 0, flash: 0, seed: Math.random() * TAU,
      dead: false, deadT: 0, lunge: 0, enraged: false, enrageT: 0, gold: d.gold, exp: d.exp,
      atkGap: d.atkGap || 1, surge: 0, burn: null,
      dummy: !!opts.dummy, split: !!d.split, regenT: 0
    };
  }
  function spawnEnemy(idx) {
    var sv = save(), d = L.enemyFor(sv.stage, idx);
    B.enemies.push(makeEnemy(d, { idx: idx, x: V.W + 16 + Math.random() * 14 }));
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

  /* 灯焰能量：命中/施放/击杀累积；爆发自身与灼烧/反伤不回充 */
  function gainRage(n) {
    if (burstGuard || B.phase !== 'fight') return;
    var h = B.hero, max = D.BURST.max;
    if (!(n > 0) || h.rage >= max) return;
    var gm = stats().burstGainMul || 1; /* v2.1：余烬之心 / 灯焰精通（充能倍率） */
    h.rage = Math.min(max, h.rage + n * gm);
    if (h.rage >= max) h.rageAuto = 0;
  }
  function damageEnemy(e, dmg, crit, kind) {
    if (e.dead) return 0;
    if (kind === 'hit') gainRage(D.BURST.gainHit);
    var st = stats();
    var final = Math.max(1, Math.round(dmg));
    e.hp -= final;
    e.flash = 0.12;
    var numColor = crit ? '#ffcf3f' : (kind === 'burn' ? '#ff9f43' : (kind === 'relic' ? '#8fd3ff' : ((kind === 'skill' || kind === 'burst') ? '#fff0b8' : '#ffffff')));
    addNum(e.x + rand(-5, 5), enemyCenterY(e) - 26 * enemySize(e), fmt(final), numColor,
      crit ? 18 : ((kind === 'skill' || kind === 'burst') ? 14 : kind === 'burn' ? 11 : 13), crit);
    if (crit) {
      A.sfx('crit'); B.shake = Math.max(B.shake, 4);
      if (B.fx.length < 44 && (kind === 'skill' || kind === 'burst' || e.isBoss)) B.fx.push({ kind: 'crit', x: e.x, y: enemyCenterY(e), t: 0, dur: 0.34, color: '#ffd166' });
    } else if (kind !== 'thorns' && kind !== 'burn' && kind !== 'burst') {
      A.sfx('hit');
      if (kind === 'skill' && B.fx.length < 44) B.fx.push({ kind: 'hit', x: e.x, y: enemyCenterY(e), t: 0, dur: 0.24, color: '#fff0c8' });
    }
    if (e.kind === 5 && kind !== 'burn' && !e.dummy) e.surge = 0.8; /* 幽灵菇：受击后短暂冲刺 */
    /* v1.8：限时爆发计分（普攻 / 技能 / 爆发 / 灼烧都算） */
    if (B.challenge && B.challenge.mode === 'dps') B.challenge.score += final;
    if (e.hp <= 0) { killEnemy(e); return final; }
    /* v1.8 词缀·荆棘甲：受击（普攻/技能/爆发）且敌人存活 → 按 data.js reflectPct 反弹本次伤害（单次 ≤ 英雄最大生命 reflectCap，先扣护盾） */
    if (B.affix && B.affix.key === 'thorns' && !e.dummy && (kind === 'hit' || kind === 'skill' || kind === 'burst')) {
      reflectToHero(B.affix, final);
      if (B.phase !== 'fight') return final;
    }
    /* v1.8 词缀·双生：BOSS 生命首次降到 ≤50%（且仍 >0）→ 分裂两只小 BOSS；一次打到 0 不分裂 */
    if (e.isBoss && B.affix && B.affix.key === 'twin' && !e.split && e.hp > 0 && e.hp <= e.maxHp * (B.affix.splitAt || 0.5)) {
      splitBoss(e, B.affix);
      return final;
    }
    if (e.isBoss && !e.enraged && e.hp <= e.maxHp * 0.5 && e.hp > 0) {
      e.enraged = true; e.enrageT = 0.5; e.atk = Math.round(e.baseAtk * 1.25);
      A.sfx('hurt'); B.shake = Math.max(B.shake, 6);
      if (GG.UI && GG.UI.showToast) GG.UI.showToast('BOSS 狂暴了！攻击力提升', 1700);
    }
    return final;
  }

  /* v1.8 词缀·荆棘甲反弹：独立结算，不经防御/减伤、不触发英雄反伤与任何回调；先扣护盾再扣血 */
  function reflectToHero(af, final) {
    var h = B.hero, st = stats(), g0 = gen, broke = false;
    if (B.phase !== 'fight' || h.dead) return;
    var total = Math.max(1, Math.min(Math.round(final * (af.reflectPct || 0.04)), Math.round(st.hp * (af.reflectCap || 0.025))));
    var rest = total, absorbed = 0;
    if (h.shield > 0) {
      absorbed = Math.min(h.shield, rest);
      h.shield -= absorbed; rest -= absorbed;
      if (h.shield <= 0) {
        h.shield = 0; h.shieldT = 0; broke = true;
        if (B.fx.length < 44) B.fx.push({ kind: 'shieldbreak', x: h.x, y: V.groundY - 34 * V.scale, t: 0, dur: 0.4, color: '#8fd3ff' });
      }
    }
    addNum(h.x, V.groundY - 60 * V.scale, '反伤 -' + fmt(total), '#ffb36b', 12, false);
    if (absorbed > 0) puff(h.x, V.groundY - 44 * V.scale, '#8fd3ff', 3);
    if (rest > 0) {
      h.hp -= rest;
      A.sfx('hurt');
      B.shake = Math.max(B.shake, 2);
    }
    GG.state.dirty = true;
    if (h.hp <= 0) { h.hp = 0; heroDie(); return; }
    if (broke && gen === g0 && B.phase === 'fight') shieldBreakBlast(); /* v2.1：守夜灯 */
  }

  /* v1.8 词缀·双生：原 BOSS 标记死亡（不发奖励、kills+1 封顶），原地生成 2 只 35% 生命小 BOSS */
  function splitBoss(e, af) {
    var sv = save();
    e.dead = true; e.deadT = 0.28; e.hp = 0;
    sv.kills = Math.min(D.ENEMIES_PER_STAGE, sv.kills + 1);
    puff(e.x, enemyCenterY(e), '#c79bff', 20);
    var hpEach = Math.max(1, Math.round(e.maxHp * (af.splitHpPct || 0.35)));
    var atkEach = Math.max(1, Math.round(e.baseAtk * (af.splitAtkMul || 0.75)));
    var off = 34 * V.scale;
    for (var i = 0; i < 2; i++) {
      var d = {
        maxHp: hpEach, atk: atkEach, isBoss: true, isChapterBoss: false, kind: 3, speed: 46,
        atkGap: (e.atkGap || 1) * (af.splitGapMul || 1.1), gold: Math.round(e.gold / 2), exp: Math.round(e.exp / 2), split: true
      };
      var ne = makeEnemy(d, { idx: e.idx, x: clamp(e.x + (i === 0 ? -off : off), V.W * 0.25, V.W - 20), state: 'walk' });
      ne.split = true; ne.enraged = false;
      B.enemies.push(ne);
    }
    B.shake = Math.max(B.shake, 8);
    showBanner('双生分裂！', 'BOSS 分裂成两只小 BOSS', 1.4);
    A.sfx('enrage');
    GG.state.dirty = true;
  }

  function killEnemy(e) {
    if (e.dead) return;
    if (B.challenge) { challengeOnKill(e); return; }
    var sv = save(), st = stats(), h = B.hero;
    e.dead = true; e.deadT = 0.28; e.hp = 0;
    gainRage(D.BURST.gainKill);
    var g = Math.round(e.gold * st.goldMul);
    sv.gold += g;
    sv.kills = Math.min(D.ENEMIES_PER_STAGE, sv.kills + 1);
    addNum(e.x, enemyCenterY(e) - 34 * enemySize(e), '+' + fmt(g), '#ffd24a', 12, false);
    puff(e.x, enemyCenterY(e), enemyColor(e.kind), e.isBoss ? 24 : 9);
    h.hp = Math.min(st.hp, h.hp + Math.round(st.hp * (e.isBoss ? 0.12 : 0.04)));
    var ups = L.addExp(sv, e.exp);
    GG.state.dirty = true;
    if (ups > 0 && GG.onLevelUp) GG.onLevelUp(ups, sv.level);
    if (e.isBoss) { B.shake = Math.max(B.shake, e.isChap ? 12 : 8); A.sfx('crit'); }
    if (sv.kills >= D.ENEMIES_PER_STAGE && !B.enemies.some(function (x) { return !x.dead; })) stageClear();
  }

  function stageClear() {
    if (B.phase !== 'fight') return;
    var sv = save(), st = stats();
    B.phase = 'clear'; B.phaseT = 1.5; B.shots = [];
    var cleared = sv.stage;
    var bonus = Math.round(L.stageClearGold(cleared) * st.goldMul);
    sv.gold += bonus;
    sv.stage += 1; sv.kills = 0;
    if (sv.stage > sv.bestStage) sv.bestStage = sv.stage;
    B.hero.hp = Math.min(stats().hp, B.hero.hp + Math.round(stats().hp * 0.15));
    var title = (cleared === D.TOTAL_STORY_STAGES) ? '主线通关！' : (cleared > D.TOTAL_STORY_STAGES ? '塔层通过！' : '第 ' + cleared + ' 关 通过！');
    showBanner(title, '+' + fmt(bonus) + ' 金币', 1.5);
    A.sfx('clear');
    if (GG.onStageClear) GG.onStageClear(cleared, bonus);
    GG.state.dirty = true;
  }

  function nextStage() {
    var sv = save();
    B.phase = 'fight';
    B.affix = L.stageAffix(sv.stage);
    B.spawnIdx = sv.kills; B.spawnTimer = 0.55; B.enemies = [];
    if (L.isChapterBossStage(sv.stage)) showBanner('章节首领 来袭！', B.affix ? ('首领词缀·' + B.affix.name + '：' + B.affix.short) : L.stageLabel(sv.stage), 1.8);
    else if (L.isBossStage(sv.stage)) showBanner('BOSS 来袭！', B.affix ? ('首领词缀·' + B.affix.name + '：' + B.affix.short) : L.stageLabel(sv.stage), 1.6);
    else if (B.affix) showBanner(L.stageLabel(sv.stage), '词缀·' + B.affix.name + '：' + B.affix.desc, 1.7);
  }

  /* ================= v1.8：试炼状态机 ================= */
  function challengeRestrictionNow() {
    var r = L.challengeRestriction(realTime());
    return r ? r.key : '';
  }
  function startChallenge(key) {
    var def = L.challengeDef(key);
    if (!def || B.challenge) return false;
    var sv = save(), h = B.hero;
    gen++;
    B.challenge = null; B.overrideStats = null; B.affix = null;
    B.enemies = []; B.shots = []; B.parts = []; B.nums = []; B.fx = [];
    B.phase = 'fight'; B.phaseT = 0; B.banner = null; B.shake = 0; B.heroDeaths = 0;
    h.dead = 0; h.spin = 0; h.lunge = 0; h.hurt = 0; h.atkTimer = 0.3;
    h.skillTimers = [0.7, 1.3, 1.9]; h.castLock = 0; h.castPose = 0; h.shield = 0; h.shieldMax = 0; h.shieldT = 0; h.buff = null;
    h.rage = 0; h.rageAuto = 0; burstGuard = false;
    var restriction = '';
    if (def.mode === 'restrict') {
      restriction = challengeRestrictionNow();
      if (restriction === 'norune') {
        /* 禁符文：按无符文重算属性（覆盖 stats，不改存档里的符文配置） */
        var trial = {}, k;
        for (k in sv) if (Object.prototype.hasOwnProperty.call(sv, k)) trial[k] = sv[k];
        trial.runes = [];
        for (k = 0; k < D.RUNE_SLOTS_UNLOCK.length; k++) trial.runes.push('');
        B.overrideStats = L.computeStats(trial);
      }
    }
    h.hp = stats().hp;
    B.challenge = {
      key: key, mode: def.mode, restriction: restriction, t: 0, dur: def.dur,
      score: 0, kills: 0, killed: false, time: realTime(), startedPower: Math.max(1, GG.state.power || L.power(stats())),
      bossIdx: 0, nextT: 0, spawnT: def.mode === 'survive' ? D.CH_SURVIVE.firstSpawn : 0, state: 'fight'
    };
    if (def.mode === 'dps') {
      var pd = { maxHp: D.CH_DPS.dummyHp, atk: 0, isBoss: false, kind: 0, speed: 0, atkGap: 1, gold: 0, exp: 0 };
      var dummy = makeEnemy(pd, { idx: 0, x: heroX() + D.CH_DPS.dummyX * V.scale, dummy: true, state: 'cool', timer: 1e9 });
      dummy.dummy = true;
      B.enemies.push(dummy);
      addNum(dummy.x, enemyCenterY(dummy) - 30 * enemySize(dummy), '训练桩', '#ffe08a', 13, false);
    }
    var sub = def.rule || def.desc;
    if (def.mode === 'restrict') {
      var rdef = D.CH_RESTRICTION_BY_KEY[restriction];
      sub = '今日限制：' + (rdef ? rdef.name + ' — ' + rdef.desc : restriction);
    }
    showBanner(def.name, sub, 1.9);
    return true;
  }
  function abandonChallenge() {
    if (!B.challenge) return false;
    finishChallenge('quit');
    return true;
  }
  function challengeSpawnBoss(ch) {
    var cnt = (D.CH_BOSS[ch.mode] && D.CH_BOSS[ch.mode].count) || 1;
    var d = L.challengeEnemy(ch.key, save().stage, ch.bossIdx);
    if (!d) return;
    ch.bossIdx++;
    B.enemies.push(makeEnemy(d, { idx: ch.bossIdx, x: V.W + 18 }));
    if (ch.mode === 'bossrush') showBanner('首领 ' + ch.bossIdx + '/' + cnt, ch.bossIdx > 1 ? '不回复生命' : '挑战开始', 1.3);
  }
  function challengeOnKill(e) {
    var ch = B.challenge;
    if (!ch) return;
    e.dead = true; e.deadT = 0.28; e.hp = 0;
    gainRage(D.BURST.gainKill);
    puff(e.x, enemyCenterY(e), enemyColor(e.kind), e.isBoss ? 24 : 9);
    if (e.isBoss) { B.shake = Math.max(B.shake, e.isChap ? 12 : 8); A.sfx('crit'); }
    if (ch.mode === 'survive') {
      ch.kills++;
    } else if (ch.mode === 'bossrush') {
      ch.kills++;
      var cnt = (D.CH_BOSS.bossrush && D.CH_BOSS.bossrush.count) || 3;
      if (ch.kills >= cnt) { finishChallenge('kill'); return; }
      ch.nextT = 1.0;
    } else if (ch.mode === 'restrict') {
      ch.kills++; ch.killed = true;
      finishChallenge('kill');
    }
  }
  function challengeTick(dt) {
    var ch = B.challenge;
    if (!ch) return;
    var def = L.challengeDef(ch.key), sv = save();
    ch.t += dt;
    if (ch.mode === 'dps') {
      if (ch.t >= ch.dur) finishChallenge('time');
      return;
    }
    if (ch.mode === 'survive') {
      if (ch.t >= ch.dur) { finishChallenge('time'); return; }
      ch.spawnT -= dt;
      if (ch.spawnT <= 0) {
        ch.spawnT = D.CH_SURVIVE.spawnEvery;
        if (aliveList().length < D.CH_SURVIVE.maxAlive) {
          var d = L.challengeEnemy('survive', sv.stage, ch.bossIdx);
          ch.bossIdx++;
          if (d) B.enemies.push(makeEnemy(d, { idx: ch.bossIdx, x: V.W + 16 + Math.random() * 14 }));
        }
      }
      return;
    }
    /* bossrush / restrict */
    if (ch.t >= ch.dur) { finishChallenge('time'); return; }
    var cnt = (D.CH_BOSS[ch.mode] && D.CH_BOSS[ch.mode].count) || 1;
    if (ch.bossIdx < cnt) {
      if (ch.nextT > 0) { ch.nextT -= dt; if (ch.nextT <= 0 && aliveList().length === 0) challengeSpawnBoss(ch); }
      else if (ch.mode === 'restrict' || ch.bossIdx === 0) challengeSpawnBoss(ch);
    }
  }
  function finishChallenge(reason) {
    var ch = B.challenge;
    if (!ch) return;
    var h = B.hero, st = stats(), maxHp = Math.max(1, st.hp);
    var hpPct = Math.max(0, Math.min(1, h.hp / maxHp));
    var info;
    if (ch.mode === 'dps') info = { score: ch.score, power: ch.startedPower };
    else if (ch.mode === 'survive') info = { t: ch.t, hpPct: hpPct, done: reason === 'time' };
    else if (ch.mode === 'bossrush') info = { kills: ch.kills, t: ch.t };
    else info = { killed: !!ch.killed, t: ch.t };
    var tier = reason === 'quit' ? 'D' : L.challengeTier(ch.key, info);
    var result = {
      key: ch.key, mode: ch.mode, tier: tier, score: Math.round(ch.score), t: ch.t, dur: ch.dur,
      kills: ch.kills, hpPct: hpPct, reason: reason, restriction: ch.restriction
    };
    gen++;
    B.challenge = null; B.overrideStats = null;
    resetAll(); /* 恢复主线战斗（按 sv.kills 继续） */
    B.challengeResult = result;
    if (GG.onChallengeEnd) GG.onChallengeEnd(result);
  }

  function hurtHero(atk, enemy) {
    if (B.phase !== 'fight') return;
    var st = stats(), h = B.hero, sv = save(), bf = liveBuff(), g0 = gen, broke = false;
    var dmg = Math.max(1, (atk - st.def * 0.6 + rand(-1, 1)) * st.dmgTaken);
    if (bf && bf.dmgTaken) dmg *= (1 + bf.dmgTaken); /* 增益里的减伤为负数 */
    dmg = Math.round(dmg);
    var absorbed = 0;
    if (h.shield > 0) {
      absorbed = Math.min(h.shield, dmg);
      h.shield -= absorbed; dmg -= absorbed;
      if (h.shield <= 0) {
        h.shield = 0; h.shieldT = 0; broke = true;
        if (B.fx.length < 44) B.fx.push({ kind: 'shieldbreak', x: h.x, y: V.groundY - 34 * V.scale, t: 0, dur: 0.4, color: '#8fd3ff' });
      }
    }
    h.hurt = 0.22;
    if (absorbed > 0) {
      addNum(h.x, V.groundY - 60 * V.scale, dmg > 0 ? ('盾 -' + fmt(absorbed) + '  -' + fmt(dmg)) : ('护盾 -' + fmt(absorbed)), '#8fd3ff', 13, false);
      puff(h.x, V.groundY - 44 * V.scale, '#8fd3ff', 4);
      A.sfx('shieldHit');
    } else {
      addNum(h.x, V.groundY - 66 * V.scale, '-' + fmt(dmg), '#ff5a4d', 14, false);
    }
    if (dmg > 0) {
      h.hp -= dmg;
      A.sfx('hurt');
      B.shake = Math.max(B.shake, 3);
    } else {
      A.sfx('hit');
    }
    GG.state.dirty = true;
    if (h.hp <= 0) { h.hp = 0; heroDie(); return; }
    if (st.thorns > 0 && enemy && !enemy.dead && enemy.hp > 0) {
      damageEnemy(enemy, enemy.baseAtk * st.thorns, false, 'thorns');
      puff(enemy.x, enemyCenterY(enemy), '#ffe08a', 4);
    }
    if (broke && gen === g0 && B.phase === 'fight') shieldBreakBlast(); /* v2.1：守夜灯 */
  }

  function heroDie() {
    if (B.challenge) {
      /* v1.8 试炼：死亡立即结束（不走 1.6 秒复活） */
      B.hero.shield = 0; B.hero.shieldMax = 0; B.hero.shieldT = 0; B.hero.buff = null; B.hero.castPose = 0;
      A.sfx('die');
      puff(B.hero.x, V.groundY - 22 * V.scale, '#ffffff', 13);
      finishChallenge('dead');
      return;
    }
    B.phase = 'dead';
    B.hero.dead = 1.6;
    B.hero.shield = 0; B.hero.shieldMax = 0; B.hero.shieldT = 0; B.hero.buff = null; B.hero.castPose = 0;
    A.sfx('die');
    puff(B.hero.x, V.groundY - 22 * V.scale, '#ffffff', 13);
    B.heroDeaths++;
    if (B.heroDeaths >= 2) {
      B.heroDeaths = 0;
      if (GG.UI && GG.UI.showToast) GG.UI.showToast('战力不足？点灯换装备，或强化现有装备', 2300);
    }
  }

  /* v2.1 遗物·守夜灯：护盾被击破时对全体存活敌人造成 最大生命 × shieldBreakPct 的伤害（不回充、不触发荆棘甲） */
  function shieldBreakBlast() {
    var st = stats(), pct = st.shieldBreakPct || 0;
    if (!(pct > 0) || B.phase !== 'fight') return;
    var g0 = gen, dmg = Math.max(1, Math.round(st.hp * pct));
    addNum(B.hero.x, V.groundY - 92 * V.scale, '守夜灯爆裂！', '#8fd3ff', 13, false);
    var al = aliveList();
    for (var i = 0; i < al.length; i++) {
      var e = al[i];
      if (e.dead) continue;
      damageEnemy(e, dmg, false, 'relic');
      if (gen !== g0) return;
      if (B.phase !== 'fight') return;
      if (B.fx.length < 44) B.fx.push({ kind: 'burst', x: e.x, y: enemyCenterY(e), t: 0, dur: 0.36, color: '#8fd3ff' });
    }
  }

  function castSkill(sk) {
    if (B.challenge && B.challenge.restriction === 'noskill') return false; /* v1.8 限制试炼：禁技 */
    var g0 = gen; /* v1.8.0 修正：结算中试炼结束会 resetAll，之后不再把吸血/护盾/增益/能量写到主线 */
    var st = stats(), h = B.hero, i;
    var targets = [];
    if (sk.target === 'self') {
      /* 自身类：场上有存活敌人才放；纯护盾技能已有盾时不重复套盾（带治疗的急救术照常放） */
      if (sk.shield && h.shield > 0 && !sk.heal) return false;
      var anyAlive = false;
      for (i = 0; i < B.enemies.length; i++) if (!B.enemies[i].dead) { anyAlive = true; break; }
      if (!anyAlive) return false;
    } else {
      var al = aliveList();
      if (!al.length) return false;
      if (sk.target === 'all') targets = al.slice();
      else if (sk.target === 'maxHp') {
        var best = al[0];
        for (i = 1; i < al.length; i++) if (al[i].hp > best.hp) best = al[i];
        targets = [best];
      } else {
        var rad = (sk.radius || 150) * V.scale;
        for (var k = 0; k < al.length; k++) if (al[k].x - h.x <= rad) targets.push(al[k]);
      }
      if (!targets.length) return false;
    }

    h.castPose = 0.34;
    addNum(h.x, V.groundY - 96 * V.scale, sk.name, '#ffe9a8', 12, false);

    /* 表现 */
    if (sk.fx === 'spin') {
      h.spin = 0.55;
      B.fx.push({ kind: 'spin', t: 0, dur: 0.55, color: sk.color || '#ffffff', radius: sk.radius || 150 });
    } else if (sk.fx === 'ring') {
      h.spin = 0.4;
      B.fx.push({ kind: 'ring', t: 0, dur: 0.55, color: sk.color || '#ffe066', r: (sk.target === 'self' ? 82 : (sk.radius || 175)) * V.scale });
    } else if (sk.fx === 'beam') {
      if (targets.length) {
        var tg = targets[0];
        B.fx.push({ kind: 'beam', t: 0, dur: 0.42, color: sk.color || '#ffd166', x1: h.x + 22 * V.scale, y1: V.groundY - 40 * V.scale, x2: tg.x, y2: enemyCenterY(tg) });
        B.fx.push({ kind: 'burst', t: 0, dur: 0.4, x: tg.x, y: enemyCenterY(tg), color: sk.color || '#ffd166' });
      }
    } else if (targets.length) {
      B.fx.push({ kind: sk.fx, t: 0, dur: 0.6, color: sk.color || '#ffd166', pts: targets.map(function (e) { return { x: e.x, y: enemyCenterY(e) }; }) });
    }

    /* 伤害结算（自身增益里的攻击/暴击加成参与技能伤害；斩杀对低血目标 ×1.4） */
    var bf = liveBuff();
    var atkNow = st.atk * (1 + (bf ? bf.atk : 0));
    var critChance = Math.min(0.95, st.crit + (bf && bf.crit ? bf.crit : 0));
    var total = 0, executed = false;
    for (var j = 0; j < targets.length; j++) {
      var e = targets[j];
      if (e.dead) continue;
      var crit = Math.random() < critChance;
      var mult = sk.mult || 0;
      var exeTh = (sk.execute || 0) + (st.executeAdd || 0); /* v2.1：终焉印记 +10% 斩杀阈值 */
      if (sk.execute && e.hp / e.maxHp < exeTh) { mult *= 1.4; executed = true; }
      var dmg = atkNow * mult * st.skillDmg * rand(0.95, 1.08) * (crit ? st.critMult : 1) * (e.isBoss ? st.bossDmg : (st.normalDmgMul || 1));
      total += damageEnemy(e, dmg, crit, 'skill');
      if (gen !== g0) return false; /* 本击结束试炼：交还主线，不再执行后续结算 */
      if (B.phase !== 'fight') return true; /* 英雄被反伤击杀：不再吸血/套盾/加增益 */
    }
    if (executed) addNum(h.x, V.groundY - 114 * V.scale, '斩杀！', '#ff6a5e', 13, false);
    /* 灼烧：刷新不叠加（每 0.5 秒结算一次，总量约 atk × ratio / 秒） */
    if (sk.burn) {
      var burned = false;
      for (var bi = 0; bi < targets.length; bi++) {
        var be = targets[bi];
        if (be.dead) continue;
        be.burn = { ratio: sk.burn.ratio, t: sk.burn.dur, tick: 0.5 };
        if (B.fx.length < 36) B.fx.push({ kind: 'burn', x: be.x, y: enemyCenterY(be), t: 0, dur: 0.9, color: '#ff9a3d' });
        burned = true;
      }
      if (burned) A.sfx('burn');
    }
    if (sk.lifesteal && total > 0) h.hp = Math.min(st.hp, h.hp + total * sk.lifesteal);
    if (bf && bf.lifesteal && total > 0) h.hp = Math.min(st.hp, h.hp + total * bf.lifesteal);
    if (sk.heal) {
      var hv = Math.round(st.hp * sk.heal * st.skillDmg);
      if (hv > 0) {
        h.hp = Math.min(st.hp, h.hp + hv);
        addNum(h.x, V.groundY - 70 * V.scale, '+' + fmt(hv), '#5ee08a', 13, false);
        puff(h.x, V.groundY - 26 * V.scale, '#ffe066', 8);
      }
    }
    /* 护盾：量与最大生命和技能增伤挂钩 */
    if (sk.shield) {
      var amt = Math.max(1, Math.round(st.hp * sk.shield * st.skillDmg * (st.shieldBoost || 1)));
      if (amt > h.shield) h.shield = amt;
      h.shieldMax = Math.max(h.shieldMax, h.shield);
      h.shieldT = sk.shieldDur || 8;
      addNum(h.x, V.groundY - 74 * V.scale, '护盾 ' + fmt(h.shield), '#8fd3ff', 13, false);
      puff(h.x, V.groundY - 34 * V.scale, '#8fd3ff', 8);
      if (B.fx.length < 36) B.fx.push({ kind: 'shield', x: h.x, y: V.groundY - 36 * V.scale, t: 0, dur: 0.5, color: sk.color || '#8fd3ff' });
    }
    /* 自身增益：同一时间只保留 1 个 */
    if (sk.buff) {
      var b = sk.buff;
      h.buff = { atk: b.atk || 0, spd: b.spd || 0, lifesteal: b.lifesteal || 0, dmgTaken: b.dmgTaken || 0, crit: b.crit || 0, t: b.dur || 6, dur: b.dur || 6 };
      var parts = [];
      if (b.atk) parts.push('攻+' + Math.round(b.atk * 100) + '%');
      if (b.spd) parts.push('速+' + Math.round(b.spd * 100) + '%');
      if (b.lifesteal) parts.push('吸血+' + Math.round(b.lifesteal * 100) + '%');
      if (b.dmgTaken) parts.push('减伤' + Math.round(-b.dmgTaken * 100) + '%');
      if (b.crit) parts.push('暴+' + Math.round(b.crit * 100) + '%');
      addNum(h.x, V.groundY - 72 * V.scale, parts.join(' '), sk.color || '#ffe9a8', 12, false);
      puff(h.x, V.groundY - 26 * V.scale, sk.color || '#ffe066', 9);
      A.sfx('buff');
    }
    if (sk.shield) A.sfx('shield');
    A.sfx('skill');
    gainRage(D.BURST.gainSkill);
    return true;
  }

  /* 灯焰爆发：对全部存活敌人造成 攻击×3.5 的技能伤害，清零能量并重置全部技能冷却 */
  function castBurst() {
    var h = B.hero, st = stats();
    if (B.phase !== 'fight' || h.dead) return false;
    if (B.challenge && B.challenge.restriction === 'noburst') return false; /* v1.8 限制试炼：禁爆发 */
    if (!Array.isArray(h.skillTimers)) h.skillTimers = [0.7, 1.3, 1.9];
    var targets = aliveList();
    if (!targets.length) return false;
    var g0 = gen; /* v1.8.0 修正：击杀最后一只结束试炼后不再改动主线状态 */
    var bf = liveBuff();
    var atkNow = st.atk * (1 + (bf ? bf.atk : 0));
    var critChance = Math.min(0.95, st.crit + (bf && bf.crit ? bf.crit : 0));
    h.rage = 0; h.rageAuto = 0;
    h.castPose = 0.4; h.spin = 0.45; h.lunge = 0.12;
    B.shake = Math.max(B.shake, 8);
    if (B.fx.length < 34) B.fx.push({ kind: 'ring', t: 0, dur: 0.62, color: '#ffb347', r: Math.max(V.W * 0.82, 260 * V.scale) });
    if (B.fx.length < 34) B.fx.push({ kind: 'level', x: h.x, y: V.groundY - 42 * V.scale, t: 0, dur: 0.55, color: '#ffcf5a' });
    addNum(h.x, V.groundY - 104 * V.scale, '灯焰爆发！', '#ffcf5a', 14, false);
    var total = 0, i;
    var burstMul = D.BURST.mult + (st.burstMultAdd || 0); /* v2.1：余烬之心 / 灯焰精通 */
    burstGuard = true;
    for (i = 0; i < targets.length; i++) {
      var e = targets[i];
      if (e.dead) continue;
      var crit = Math.random() < critChance;
      var dmg = atkNow * burstMul * st.skillDmg * rand(0.95, 1.08) * (crit ? st.critMult : 1) * (e.isBoss ? st.bossDmg : (st.normalDmgMul || 1));
      total += damageEnemy(e, dmg, crit, 'burst');
      if (gen !== g0) { burstGuard = false; return true; } /* 本击结束试炼：不重置主线技能冷却/不回血 */
      if (B.phase !== 'fight') { burstGuard = false; return true; } /* 被反伤击杀：停止后续爆发结算 */
      if (B.fx.length < 44) B.fx.push({ kind: 'burst', x: e.x, y: enemyCenterY(e), t: 0, dur: 0.42, color: '#ffcf5a' });
    }
    burstGuard = false;
    if (total > 0) {
      var lsNow = st.lifesteal + (bf ? bf.lifesteal : 0);
      if (lsNow > 0) h.hp = Math.min(st.hp, h.hp + total * lsNow);
    }
    if (D.BURST.resetCd) {
      for (i = 0; i < D.SKILL_SLOT_MAX; i++) h.skillTimers[i] = 0;
    }
    h.castLock = Math.max(h.castLock || 0, 0.25);
    h.rage = 0; h.rageAuto = 0;
    A.sfx('burst');
    GG.state.dirty = true;
    return true;
  }

  function fireShot(target) {
    var st = stats(), h = B.hero, bf = liveBuff();
    var crit = Math.random() < Math.min(0.95, st.crit + (bf && bf.crit ? bf.crit : 0));
    var atkNow = st.atk * (1 + (bf ? bf.atk : 0));
    var dmg = atkNow * (0.92 + Math.random() * 0.16) * (crit ? st.critMult : 1) * (target.isBoss ? st.bossDmg : (st.normalDmgMul || 1));
    B.shots.push({ x: h.x + 24 * V.scale, y: V.groundY - 34 * V.scale, target: target, speed: 470 * Math.max(0.9, V.scale), dmg: dmg, crit: crit });
  }

  /* ================= 每帧更新 ================= */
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
    for (i = B.fx.length - 1; i >= 0; i--) {
      B.fx[i].t += dt; if (B.fx[i].t >= B.fx[i].dur) B.fx.splice(i, 1);
    }
  }

  var listBuf = [];
  function updateEnemies(dt) {
    var h = B.hero, g0 = gen;
    listBuf.length = 0;
    for (var i = 0; i < B.enemies.length; i++) if (!B.enemies[i].dead) listBuf.push(B.enemies[i]);
    listBuf.sort(function (a, b) { return a.x - b.x; });
    for (var k = 0; k < listBuf.length; k++) {
      var e = listBuf[k];
      if (e.dead) continue;
      if (e.flash > 0) e.flash -= dt;
      if (e.enrageT > 0) e.enrageT -= dt;
      if (e.lunge > 0) e.lunge -= dt;
      if (e.surge > 0) e.surge = Math.max(0, e.surge - dt);
      var gap = (44 + k * 42) * V.scale;
      var standX = h.x + gap;
      if (e.state === 'walk') {
        var ahead = null;
        for (var a = k - 1; a >= 0; a--) if (!listBuf[a].dead) { ahead = listBuf[a]; break; }
        var minX = ahead ? ahead.x + 42 * V.scale : 0;
        var nx = e.x - e.speed * V.scale * 0.72 * (e.surge > 0 ? 1.45 : 1) * dt;
        e.x = Math.max(nx, minX);
        if (e.x <= standX + 1) { e.x = Math.max(e.x, standX); e.state = 'windup'; e.timer = e.isBoss ? 0.65 : 0.46; }
      } else if (e.state === 'windup') {
        e.timer -= dt;
        if (e.timer <= 0) {
          e.state = 'cool'; e.timer = (e.isBoss ? 1.5 : 1.2) * (e.enraged ? 0.8 : 1) * (e.atkGap || 1); e.lunge = 0.22;
          hurtHero(e.atk, e);
          /* v1.8.0 修正：英雄阵亡可能直接结束试炼并 resetAll；剩余旧敌人不得再打到主线英雄 */
          if (gen !== g0 || B.phase !== 'fight') return;
        }
      } else {
        e.timer -= dt;
        if (e.timer <= 0) {
          if (e.x > h.x + gap + 14 * V.scale) e.state = 'walk';
          else { e.state = 'windup'; e.timer = e.isBoss ? 0.6 : 0.44; }
        }
      }
    }
  }

  function updateEnemiesIdle(dt) {
    for (var i = B.enemies.length - 1; i >= 0; i--) {
      var e = B.enemies[i];
      if (e.flash > 0) e.flash -= dt;
      if (e.lunge > 0) e.lunge -= dt;
      if (e.enrageT > 0) e.enrageT -= dt;
      if (e.dead) { e.deadT -= dt; if (e.deadT <= 0) B.enemies.splice(i, 1); }
    }
  }

  function update(dt) {
    B.time += dt;
    var h = B.hero, st, sv = save(), i;
    var g0 = gen;
    if (h.lunge > 0) h.lunge = Math.max(0, h.lunge - dt);
    if (h.castPose > 0) h.castPose = Math.max(0, h.castPose - dt);
    if (h.spin > 0) h.spin = Math.max(0, h.spin - dt);
    if (h.hurt > 0) h.hurt = Math.max(0, h.hurt - dt);
    if (h.buff) { h.buff.t -= dt; if (h.buff.t <= 0) h.buff = null; }
    if (h.shieldT > 0) { h.shieldT -= dt; if (h.shieldT <= 0) { h.shieldT = 0; h.shield = 0; } }
    if (B.shake > 0) B.shake = Math.max(0, B.shake - dt * 28);
    if (B.banner) { B.banner.t -= dt; if (B.banner.t <= 0) B.banner = null; }

    updateFx(dt);

    if (B.phase === 'dead') {
      h.dead -= dt;
      updateEnemiesIdle(dt);
      if (h.dead <= 0) reviveNow();
      return;
    }
    if (B.phase === 'clear') {
      updateEnemiesIdle(dt);
      B.phaseT -= dt;
      if (B.phaseT <= 0) nextStage();
      return;
    }

    /* v1.8 试炼：计时 / 生成 / 结束条件（结束后 resetAll 会推进 gen，本帧后续直接退出） */
    if (B.challenge) {
      challengeTick(dt);
      if (gen !== g0) return;
    }

    st = stats();

    /* 灯焰满槽：有存活敌人时计时，等待 autoDelay 秒未手动点击则自动释放；无敌人时暂停计时 */
    if (h.rage >= D.BURST.max && !(B.challenge && B.challenge.restriction === 'noburst')) {
      var burstAlive = false;
      for (i = 0; i < B.enemies.length; i++) if (!B.enemies[i].dead) { burstAlive = true; break; }
      if (burstAlive) {
        h.rageAuto = (h.rageAuto || 0) + dt;
        if (h.rageAuto >= D.BURST.autoDelay) {
          castBurst();
          if (gen !== g0) return;
          if (B.phase !== 'fight') return;
        }
      }
    }

    /* 符文回春 / 荆棘 6 件：每秒回复最大生命的一部分 */
    if (st.hpRegenPct > 0 && h.hp > 0) h.hp = Math.min(st.hp, h.hp + st.hp * st.hpRegenPct * dt);

    /* v1.8 词缀·再生：每只存活敌人每 5 秒回复 2% 最大生命（不超过上限）；试炼无词缀 */
    if (B.affix && B.affix.key === 'regen' && !B.challenge) {
      for (i = 0; i < B.enemies.length; i++) {
        var re = B.enemies[i];
        if (re.dead) continue;
        re.regenT += dt;
        if (re.regenT >= (B.affix.regenEvery || 5)) {
          re.regenT -= (B.affix.regenEvery || 5);
          var healAmt = Math.min(re.maxHp - re.hp, Math.round(re.maxHp * (B.affix.regenPct || 0.02)));
          if (healAmt > 0) {
            re.hp += healAmt;
            addNum(re.x + rand(-4, 4), enemyCenterY(re) - 20 * enemySize(re), '+' + fmt(healAmt), '#5ee08a', 12, false);
            puff(re.x, enemyCenterY(re) - 8 * enemySize(re), '#8fe6a8', 3);
          }
        }
      }
    }

    /* 灼烧：每 0.5 秒结算一次（st.atk × ratio × 0.5），持续 4 秒、刷新不叠加 */
    for (i = B.enemies.length - 1; i >= 0; i--) {
      var be0 = B.enemies[i];
      if (be0.dead || !be0.burn) continue;
      be0.burn.t -= dt; be0.burn.tick -= dt;
      if (be0.burn.tick <= 0) {
        be0.burn.tick += 0.5;
        damageEnemy(be0, st.atk * be0.burn.ratio * 0.5 * (st.burnMul || 1), false, 'burn');
        if (gen !== g0) return;
      }
      if (be0.burn && be0.burn.t <= 0) be0.burn = null;
      if (B.phase !== 'fight') return;
    }

    /* 刷怪（试炼由 challengeTick 自己生成；主线按 sv.kills 推进） */
    if (!B.challenge) {
      B.spawnTimer -= dt;
      if (B.spawnIdx < D.ENEMIES_PER_STAGE && B.spawnTimer <= 0) {
        var last = null;
        for (i = 0; i < B.enemies.length; i++) if (!B.enemies[i].dead && B.enemies[i].x > (last ? last.x : -1e9)) last = B.enemies[i];
        if (!last || last.x < V.W - Math.max(44, V.W * 0.12)) { spawnEnemy(B.spawnIdx); B.spawnIdx++; B.spawnTimer = 0.7; }
      }

      /* 兜底：本关 6 只已全部出完且场上无存活敌人却未触发通关（旧存档 / 异常状态）→ 直接结算通关 */
      if (B.spawnIdx >= D.ENEMIES_PER_STAGE) {
        var anyAlive = false;
        for (i = 0; i < B.enemies.length; i++) if (!B.enemies[i].dead) { anyAlive = true; break; }
        if (!anyAlive) {
          if (sv.kills < D.ENEMIES_PER_STAGE) sv.kills = D.ENEMIES_PER_STAGE;
          stageClear();
          return;
        }
      }
    }

    /* 普通攻击：攻速受「迟缓」词缀 ×0.85（与增益乘算） */
    var target = nearestEnemy(h.x);
    var bf0 = liveBuff();
    var spdNow = st.spd * (1 + (bf0 ? bf0.spd : 0)) * ((B.affix && B.affix.key === 'slow' && !B.challenge) ? (B.affix.heroSpdMul || 0.85) : 1);
    h.atkTimer -= dt;
    if (target) {
      if (h.atkTimer <= 0) {
        h.atkTimer = 1 / Math.max(0.1, spdNow);
        h.lunge = 0.18;
        fireShot(target);
      }
    } else if (h.atkTimer < 0.12) h.atkTimer = 0.12;

    /* 技能槽：各自独立冷却，按槽位 0→1→2 找第一个就绪且可施放的技能；castLock 防止同帧叠放 */
    if (!Array.isArray(h.skillTimers)) h.skillTimers = [0.7, 1.3, 1.9];
    for (i = 0; i < D.SKILL_SLOT_MAX; i++) {
      if (h.skillTimers[i] > 0) h.skillTimers[i] = Math.max(0, h.skillTimers[i] - dt);
    }
    if (h.castLock > 0) h.castLock = Math.max(0, h.castLock - dt);
    if (h.castLock <= 0 && !(B.challenge && B.challenge.restriction === 'noskill')) {
      var activeSkills = L.equippedSkills(sv);
      for (i = 0; i < activeSkills.length; i++) {
        var skSlot = activeSkills[i].slot, skDef = activeSkills[i].skill;
        if (h.skillTimers[skSlot] > 0) continue;
        if (castSkill(skDef)) {
          h.skillTimers[skSlot] = skDef.cd * st.skillCd;
          h.castLock = 0.22;
          break;
        }
      }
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
        puff(tx, ty, s.crit ? '#ffd24a' : '#fff4d6', s.crit ? 6 : 3);
        var dealt = damageEnemy(t, s.dmg, s.crit, 'hit');
        if (gen !== g0) return;
        if (B.phase !== 'fight') return; /* v1.8.0 修正：被荆棘甲反伤击杀后不再吸血/继续命中 */
        var stNow = stats();
        var bfHit = liveBuff();
        var lsNow = stNow.lifesteal + (bfHit ? bfHit.lifesteal : 0);
        if (lsNow > 0 && dealt > 0) h.hp = Math.min(stNow.hp, h.hp + dealt * lsNow);
        B.shots.splice(i, 1);
        if (gen !== g0) return;
      } else {
        s.x += dx / d * step; s.y += dy / d * step;
      }
    }
    if (B.phase !== 'fight') return;

    updateEnemies(dt);
    if (gen !== g0) return;

    for (i = B.enemies.length - 1; i >= 0; i--) {
      var de = B.enemies[i];
      if (de.dead) { de.deadT -= dt; if (de.deadT <= 0) B.enemies.splice(i, 1); }
    }
  }

  /* ================= 绘制 ================= */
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
    ctx.globalAlpha = a; ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 15 * s, 0, TAU); ctx.arc(x + 17 * s, y - 8 * s, 19 * s, 0, TAU);
    ctx.arc(x + 38 * s, y - 1 * s, 15 * s, 0, TAU); ctx.rect(x, y, 38 * s, 15 * s);
    ctx.fill(); ctx.restore();
  }
  var tufts = [];
  for (var ti = 0; ti < 16; ti++) tufts.push({ fx: (ti * 0.061 + 0.035) % 1, fh: 5 + (ti * 37) % 5, sway: ti * 1.7 });

  function drawBackground(t) {
    var W = V.W, H = V.H, gy = V.groundY, s = V.scale;
    var art = Art();
    if (art) {
      var svBg = (GG.state && GG.state.save) || null;
      var scImg = art.get('scene_' + art.sceneForStage(svBg ? svBg.stage : 1));
      if (scImg) {
        var iw = scImg.naturalWidth || 1024, ih = scImg.naturalHeight || 768;
        var k = Math.max(W / iw, H / ih);
        var dw = iw * k, dh = ih * k;
        ctx.drawImage(scImg, (W - dw) / 2, H - dh, dw, dh);
        /* 场景动态浮尘 / 萤火 / 星屑粒子层（纯代码叠加） */
        ctx.save();
        for (var pi = 0; pi < 12; pi++) {
          var px = ((pi * 0.173 + t * (0.010 + (pi % 4) * 0.003)) % 1) * W;
          var py = (0.14 + ((pi * 0.37) % 0.58)) * H + Math.sin(t * 1.3 + pi) * 6;
          ctx.globalAlpha = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2 + pi * 1.7));
          ctx.fillStyle = pi % 3 === 0 ? '#ffe9a0' : '#ffffff';
          ctx.beginPath(); ctx.arc(px, py, 1.4 + (pi % 3) * 0.7, 0, TAU); ctx.fill();
        }
        ctx.restore();
        return;
      }
    }
    var sky = ctx.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#86d0ff'); sky.addColorStop(0.55, '#cdeeff'); sky.addColorStop(1, '#fff1d8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    var sx = W - 58, sy = 58;
    ctx.fillStyle = 'rgba(255,238,170,.45)';
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath(); ctx.arc(sx, sy, 20, 0, TAU); ctx.fill();

    drawCloud((t * 9) % (W + 160) - 80, 54, 1, 0.9);
    drawCloud(W + 60 - ((t * 6 + 140) % (W + 180)), 96, 0.72, 0.72);

    var farBase = gy - 26 * s, x, i;
    ctx.fillStyle = '#bfe8cf'; ctx.fillRect(0, farBase, W, gy - farBase + 4);
    for (x = -30, i = 0; x < W + 90; x += 96 * s, i++) {
      ctx.beginPath(); ctx.arc(x + 40 * s, farBase, (58 + (i % 3) * 16) * s, Math.PI, 0); ctx.closePath(); ctx.fill();
    }
    var nearBase = gy - 8 * s;
    ctx.fillStyle = '#a3dab2'; ctx.fillRect(0, nearBase, W, gy - nearBase + 4);
    for (x = -10, i = 0; x < W + 80; x += 78 * s, i++) {
      ctx.beginPath(); ctx.arc(x + 34 * s, nearBase, (40 + (i % 2) * 14) * s, Math.PI, 0); ctx.closePath(); ctx.fill();
    }

    ctx.fillStyle = '#84cd66'; ctx.fillRect(0, gy, W, H - gy);
    ctx.fillStyle = '#a3df7d'; ctx.fillRect(0, gy, W, 6);
    for (var k = 0; k < tufts.length; k++) {
      var tf = tufts[k], tx = tf.fx * W, sw = Math.sin(t * 2 + tf.sway) * 1.3;
      ctx.strokeStyle = '#5eb54d'; ctx.lineWidth = 2; ctx.lineCap = 'round';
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

  /* 职业外观：按职业系换色与配饰 */
  var LOOKS = {
    novice: { cap: '#ff5d52', group: 'novice', tier: 0 },
    warrior: { cap: '#ff7a4a', group: 'warrior', tier: 1 },
    berserker: { cap: '#ff6a3d', group: 'warrior', tier: 2 },
    paladin: { cap: '#ffb347', group: 'warrior', tier: 2 },
    mage: { cap: '#5b8cff', group: 'mage', tier: 1 },
    elementalist: { cap: '#ff8a3d', group: 'mage', tier: 2 },
    arcanist: { cap: '#8f6bff', group: 'mage', tier: 2 },
    archer: { cap: '#42c078', group: 'archer', tier: 1 },
    ranger: { cap: '#2fb37a', group: 'archer', tier: 2 },
    demonhunter: { cap: '#7a56d8', group: 'archer', tier: 2 }
  };

  function drawHero(t) {
    var h = B.hero, s = V.scale, bx = h.x, by = V.groundY + 2;
    var dead = B.phase === 'dead';
    var sv = save();
    var look = LOOKS[sv.cls] || LOOKS.novice;
    var cls = L.classOf(sv);
    ctx.save();
    ctx.fillStyle = 'rgba(40,80,50,.2)';
    ctx.beginPath(); ctx.ellipse(bx, V.groundY + 4, 24 * s, 6.5 * s, 0, 0, TAU); ctx.fill();

    if (!dead) {
      var enr = sv.companions && sv.companions.team || [];
      /* 上阵同伴的小跟班 */
      for (var c = 0; c < enr.length; c++) drawPet(enr[c], bx - 36 * s - c * 26 * s, V.groundY + 1, t, c);
      if (look.tier === 2) {
        var pa = 0.42 + Math.sin(t * 4) * 0.16;
        ctx.strokeStyle = 'rgba(255,205,80,' + pa.toFixed(2) + ')';
        ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(bx, V.groundY + 3, 32 * s, 8 * s, 0, 0, TAU); ctx.stroke();
      }
    }

    /* 护盾泡与增益光环（世界坐标，画在角色脚下/身外） */
    if (!dead) {
      if (h.buff && h.buff.t > 0) {
        var bp = 0.55 + Math.sin(t * 8) * 0.2;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,214,102,' + bp.toFixed(2) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(bx, V.groundY + 3, 28 * s, 8 * s, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      if (h.shield > 0) {
        var sp2 = 0.72 + Math.sin(t * 6) * 0.14;
        ctx.save();
        ctx.fillStyle = 'rgba(143,211,255,0.12)';
        ctx.strokeStyle = 'rgba(143,211,255,' + sp2.toFixed(2) + ')';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(bx, by - 38 * s, 35 * s, 46 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.translate(bx, by);
    if (dead) { ctx.translate(0, 10 * s); ctx.rotate(-0.65); }
    var bob = Math.sin(t * 4.2) * 1.6 * s;
    var lunge = h.lunge > 0 ? Math.sin((h.lunge / 0.18) * Math.PI) * 5 * s : 0;
    ctx.translate(lunge, bob);
    ctx.scale(s, s);

    var artNow = Art();
    var hCls = sv.cls || 'novice';
    var heroArtImg = null;
    if (artNow) {
      var wantKey = (h.lunge > 0 || h.castPose > 0 || h.spin > 0) ? 'hero_' + hCls + '_attack' : 'hero_' + hCls;
      heroArtImg = artNow.get(wantKey) || artNow.get('hero_' + hCls);
    }
    if (heroArtImg) {
      var castK = h.castPose > 0 ? Math.sin(Math.min(1, h.castPose / 0.34) * Math.PI) : 0;
      ctx.save();
      if (castK > 0) { ctx.translate(0, -3 * castK); ctx.rotate(-0.05 * castK); }
      if (h.spin > 0) ctx.rotate((1 - h.spin / 0.55) * Math.PI * 2 * 1.15);
      ctx.drawImage(heroArtImg, -65, -93.5, 140, 100);
      ctx.restore();
      if (h.hurt > 0 && Math.floor(t * 40) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.42; ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(heroArtImg, -65, -93.5, 140, 100);
        ctx.restore();
      }
    } else {
    if (h.spin > 0) {
      var p = 1 - h.spin / 0.55;
      ctx.save();
      ctx.rotate(p * Math.PI * 2 * 1.15);
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, -32, 48, i * 2.094, i * 2.094 + 1.15); ctx.stroke(); }
      ctx.restore();
    }

    var outline = '#6e4a35';
    var flash = h.hurt > 0 && Math.floor(t * 40) % 2 === 0;
    /* 脚 */
    ctx.fillStyle = flash ? '#ffffff' : '#f2d7ac'; ctx.strokeStyle = outline; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(-9, -2.5, 7.5, 4.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(9, -2.5, 7.5, 4.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    /* 身体 */
    ctx.fillStyle = flash ? '#ffffff' : '#fff1d6';
    rr(-16, -33, 32, 31, 12); ctx.fill(); ctx.stroke();
    /* 菌盖（法师换巫师帽） */
    if (look.group === 'mage') {
      ctx.fillStyle = flash ? '#ffffff' : look.cap;
      ctx.beginPath();
      ctx.moveTo(-19, -34);
      ctx.quadraticCurveTo(-8, -52, 4, -78);
      ctx.quadraticCurveTo(10, -54, 22, -34);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = flash ? '#fff' : '#ffd166';
      rr(-21, -39, 44, 7, 3.5); ctx.fill(); ctx.stroke();
      if (!flash) { ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(3, -58, 4.2, 0, TAU); ctx.fill(); }
      ctx.fillStyle = flash ? '#fff' : look.cap;
      ctx.beginPath(); ctx.ellipse(2, -34, 28, 6.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = flash ? '#ffffff' : look.cap;
      ctx.beginPath();
      ctx.moveTo(-30, -31);
      ctx.bezierCurveTo(-31, -59, -11, -68, 0, -65);
      ctx.bezierCurveTo(12, -68, 31, -59, 30, -31);
      ctx.quadraticCurveTo(0, -23, -30, -31);
      ctx.closePath(); ctx.fill(); ctx.stroke();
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
      if (look.group === 'warrior') {
        ctx.fillStyle = flash ? '#fff' : '#ffe08a';
        rr(-29, -37, 58, 6.5, 3.2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? '#fff' : '#ff7a3d';
        ctx.beginPath(); ctx.arc(0, -34, 3.4, 0, TAU); ctx.fill(); ctx.stroke();
      } else if (look.group === 'archer') {
        ctx.fillStyle = flash ? '#fff' : '#ffe08a'; ctx.strokeStyle = outline; ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(20, -52);
        ctx.quadraticCurveTo(34, -62, 40, -78);
        ctx.quadraticCurveTo(30, -68, 16, -58);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    /* 眼睛 */
    ctx.fillStyle = '#3b2a23';
    ctx.beginPath(); ctx.ellipse(-7.5, -21, 2.7, 3.6, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7.5, -21, 2.7, 3.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-8.2, -22.4, 0.95, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(6.8, -22.4, 0.95, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,110,.42)';
    ctx.beginPath(); ctx.ellipse(-13, -15.5, 3.8, 2.3, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13, -15.5, 3.8, 2.3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = outline; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -16.5, 2.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    /* 武器 */
    if (!dead) {
      var swing = h.lunge > 0 ? Math.sin((1 - h.lunge / 0.18) * Math.PI) : 0;
      var ang = (look.group === 'mage' ? -1.45 : -1.0) + swing * 1.9;
      ctx.save();
      ctx.translate(18, -16);
      ctx.rotate(ang);
      if (look.group === 'mage') {
        ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(20, 0); ctx.stroke();
        ctx.fillStyle = '#7fd8ff'; ctx.strokeStyle = '#2a6a9a'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(23, 0, 6, 0, TAU); ctx.fill(); ctx.stroke();
        if (!flash) { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(21, -2, 1.8, 0, TAU); ctx.fill(); }
      } else {
        ctx.fillStyle = '#e9eff7'; ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -2.6); ctx.lineTo(21, -3.2); ctx.lineTo(28, 0); ctx.lineTo(21, 3.2); ctx.lineTo(0, 2.6);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffc23d';
        rr(-3.5, -5.5, 4.5, 11, 1.8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#9a6434';
        rr(-10, -2.4, 7, 4.8, 2); ctx.fill();
      }
      ctx.restore();
    }
    }
    ctx.restore();

    if (!dead) {
      var pct = h.hp / stats().hp;
      drawHpBar(bx, by - 86 * s, 46 * s, 6 * s, pct, pct < 0.3 ? '#ff7a45' : '#4fd36a');
      if (h.shield > 0) drawHpBar(bx, by - 93 * s, 46 * s, 4 * s, Math.min(1, h.shield / Math.max(1, stats().hp)), '#8fd3ff');
    }
  }

  /* 同伴小跟班 */
  var PET_STYLE = {
    miner: { body: '#b98a55', accent: '#ffe08a', glyph: '矿' },
    sprite: { body: '#7fd8ff', accent: '#e8f8ff', glyph: '风' },
    fox: { body: '#ff8a4a', accent: '#ffe08a', glyph: '火' },
    turtle: { body: '#58b57a', accent: '#d6f0c8', glyph: '盾' }
  };
  function drawPet(key, x, y, t, idx) {
    var art = Art();
    var pImg = art ? art.get('pet_' + key) : null;
    if (pImg) {
      var bobA = Math.sin(t * 5 + idx * 1.7) * 3;
      ctx.save();
      ctx.fillStyle = 'rgba(40,80,50,.16)';
      ctx.beginPath(); ctx.ellipse(x, V.groundY + 4, 11, 3.4, 0, 0, TAU); ctx.fill();
      ctx.drawImage(pImg, x - 15, y - 27 + bobA, 30, 28);
      ctx.restore();
      return;
    }
    var st = PET_STYLE[key]; if (!st) return;
    var bob = Math.sin(t * 5 + idx * 1.7) * 3;
    ctx.save();
    ctx.fillStyle = 'rgba(40,80,50,.16)';
    ctx.beginPath(); ctx.ellipse(x, V.groundY + 4, 9, 3, 0, 0, TAU); ctx.fill();
    ctx.translate(x, y - 12 + bob);
    ctx.fillStyle = st.body; ctx.strokeStyle = 'rgba(60,44,34,.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-3, -1, 1.7, 2.1, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(3, -1, 1.7, 2.1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#33261f'; ctx.beginPath(); ctx.arc(-2.8, -0.6, 0.9, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(3.2, -0.6, 0.9, 0, TAU); ctx.fill();
    ctx.fillStyle = st.accent; ctx.beginPath(); ctx.arc(0, -9, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  var SLIME_COLORS = [
    { body: '#6fd36a', dark: '#3fa347', light: '#c4f3b3' },
    { body: '#5fb9ff', dark: '#3486dd', light: '#bde3ff' },
    { body: '#b58bff', dark: '#8055d6', light: '#e0cdff' },
    { body: '#ffc94a', dark: '#d98f14', light: '#fff0b8' }
  ];
  var BAT_COLORS = { body: '#8a63e6', dark: '#5a3aa8', light: '#cbb7ff' };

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
    if (e.enraged) {
      ctx.fillStyle = 'rgba(255,90,60,' + (0.28 + Math.sin(t * 14) * 0.1).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(0, -12, 32, 24, 0, 0, TAU); ctx.fill();
    }
    var w = e.isChap ? 29 : e.isBoss ? 27 : 22, h = e.isChap ? 26 : e.isBoss ? 24 : 20;
    var blob = function () {
      ctx.beginPath();
      ctx.moveTo(-w, 0);
      ctx.bezierCurveTo(-w * 1.06, -h * 1.56, w * 1.06, -h * 1.56, w, 0);
      ctx.quadraticCurveTo(0, 6.5, -w, 0);
      ctx.closePath();
    };
    blob();
    ctx.fillStyle = c.body; ctx.fill();
    ctx.strokeStyle = c.dark; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = c.light; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.ellipse(-5, -5, 9, 5.6, -0.3, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = e.enraged ? '#ff3b30' : '#33261f';
    ctx.beginPath(); ctx.ellipse(-7, -11.5, 2.9, 3.8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -11.5, 2.9, 3.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-7.9, -13, 1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(6.1, -13, 1, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#33261f'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath();
    if (windup || e.enraged) ctx.arc(0, -4.5, 2.6, 1.1 * Math.PI, 1.9 * Math.PI);
    else ctx.arc(0, -7.5, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    if (e.isBoss) {
      ctx.fillStyle = e.isChap ? '#ff8a3d' : '#ffd84a'; ctx.strokeStyle = e.isChap ? '#9c3d00' : '#9c6200'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-13, -25); ctx.lineTo(-16, -40); ctx.lineTo(-7, -32); ctx.lineTo(0, -43);
      ctx.lineTo(7, -32); ctx.lineTo(16, -40); ctx.lineTo(13, -25);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (e.isChap) { ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(0, -33, 2.6, 0, TAU); ctx.fill(); }
    }
    if (e.flash > 0) { blob(); ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.fill(); }
    ctx.restore();
  }

  function drawBat(e, t, sz, bx, by) {
    var c = BAT_COLORS;
    var windup = e.state === 'windup';
    var hover = Math.sin(t * 5 + e.seed) * 4 * sz;
    var dx = windup ? Math.sin(t * 55 + e.seed) * 1.6 * sz : 0;
    var lx = e.lunge > 0 ? -Math.sin((e.lunge / 0.22) * Math.PI) * 9 * sz : 0;
    var flap = Math.sin(t * 17 + e.seed) * 0.5;
    ctx.save();
    ctx.translate(bx + dx + lx, by - 34 * sz + hover);
    ctx.scale(sz, sz);
    if (e.enraged) {
      ctx.fillStyle = 'rgba(255,90,60,.3)';
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, TAU); ctx.fill();
    }
    /* 翅膀 */
    ctx.fillStyle = c.dark; ctx.strokeStyle = '#3a2478'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
    for (var side = -1; side <= 1; side += 2) {
      ctx.save(); ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(12, -3);
      ctx.quadraticCurveTo(24, -14 - flap * 10, 34, -8 - flap * 12);
      ctx.quadraticCurveTo(28, 0 - flap * 4, 26, 6 - flap * 4);
      ctx.quadraticCurveTo(20, 1, 15, 6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    /* 身体 */
    ctx.fillStyle = c.body;
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 13, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = c.dark; ctx.lineWidth = 2.2; ctx.stroke();
    /* 耳朵 */
    ctx.fillStyle = c.body;
    ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(-8, -19); ctx.lineTo(-2, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(8, -19); ctx.lineTo(2, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
    /* 眼睛与牙 */
    ctx.fillStyle = e.enraged ? '#ff3b30' : '#ffe05a';
    ctx.beginPath(); ctx.ellipse(-5, -2, 2.6, 3.1, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, -2, 2.6, 3.1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#33261f';
    ctx.beginPath(); ctx.ellipse(-5, -2, 1.1, 2.2, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, -2, 1.1, 2.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-3.4, 5); ctx.lineTo(-1.8, 8.6); ctx.lineTo(-0.2, 5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.6, 5); ctx.lineTo(2.2, 8.6); ctx.lineTo(3.8, 5); ctx.closePath(); ctx.fill();
    if (e.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 13, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function enemyArtKey(e) {
    if (e.dummy) return 'slime_green'; /* v1.8 限时爆发：训练桩复用现有贴图，尺寸由 enemySize ×1.25 */
    if (e.kind === 3) {
      var sv = (GG.state && GG.state.save) || null;
      return 'boss_' + (GG.Art ? GG.Art.bossForStage(sv ? sv.stage : 1) : 'slimeking');
    }
    return ['slime_green', 'slime_blue', 'slime_purple', 'slime_gold', 'bat', 'ghost', 'beetle'][e.kind] || 'slime_green';
  }
  /* 美术贴图绘制敌人（返回 true 表示已画）；返回高度供血条定位 */
  function drawEnemyArt(e, t, sz, bx, by) {
    var art = Art(); if (!art) return 0;
    var key = enemyArtKey(e), img = art.get('enemy_' + key) || (key.indexOf('boss_') === 0 ? art.get(key) : null);
    if (!img) return 0;
    var windup = e.state === 'windup';
    var wob = Math.sin(t * 6 + e.seed);
    var sx = 1 + wob * 0.045, sy = 1 - wob * 0.045;
    if (windup) { sy *= 0.88; sx *= 1.08; }
    if (e.lunge > 0) { sy *= 1.08; sx *= 0.95; }
    var lx = e.lunge > 0 ? -Math.sin((e.lunge / 0.22) * Math.PI) * 9 * sz : 0;
    var isBoss = e.kind === 3, isBat = e.kind === 4;
    var w = isBoss ? (e.isChap ? 104 : 88) * sz : isBat ? 60 * sz : e.kind === 6 ? 66 * sz : e.kind === 5 ? 60 * sz : 58 * sz;
    var h = isBoss ? (e.isChap ? 112 : 94) * sz : isBat ? 56 * sz : e.kind === 6 ? 60 * sz : e.kind === 5 ? 64 * sz : w * 0.98;
    var hover = isBat ? Math.sin(t * 5 + e.seed) * 4 * sz : 0;
    var baseY = by + (isBat ? -12 * sz : 2);
    ctx.save();
    if (e.enraged) {
      ctx.fillStyle = 'rgba(255,90,60,' + (0.22 + Math.sin(t * 14) * 0.08).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(bx + lx, baseY - h * 0.48, w * 0.55, h * 0.5, 0, 0, TAU); ctx.fill();
    }
    ctx.translate(bx + lx, baseY + hover);
    ctx.scale(sx, sy);
    ctx.drawImage(img, -w / 2, -h, w, h);
    if (e.flash > 0) {
      ctx.save(); ctx.globalAlpha = 0.42; ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(img, -w / 2, -h, w, h); ctx.restore();
    }
    ctx.restore();
    return h;
  }

  function drawEnemies(t) {
    for (var i = 0; i < B.enemies.length; i++) {
      var e = B.enemies[i], sz = enemySize(e);
      var by = V.groundY + 2 - e.yJit * 0.3;
      var artH = 0;
      if (e.dead) {
        var k = 1 - e.deadT / 0.28;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - k);
        var cy = enemyCenterY(e);
        ctx.translate(e.x, cy);
        ctx.scale(1 + k * 0.45, Math.max(0.12, 1 - k * 0.7));
        ctx.translate(-e.x, -cy);
        if (!drawEnemyArt(e, t, sz, e.x, by)) { if (e.kind === 4) drawBat(e, t, sz, e.x, by); else drawSlime(e, t, sz, e.x, by); }
        ctx.restore();
        continue;
      }
      ctx.fillStyle = 'rgba(40,80,50,.2)';
      ctx.beginPath(); ctx.ellipse(e.x, V.groundY + 4, 22 * sz, 6 * sz, 0, 0, TAU); ctx.fill();
      artH = drawEnemyArt(e, t, sz, e.x, by);
      if (!artH) { if (e.kind === 4) drawBat(e, t, sz, e.x, by); else drawSlime(e, t, sz, e.x, by); }
      var bw = (e.isChap ? 74 : e.isBoss ? 62 : 40) * sz, bh = 5 * sz + 1;
      var barY = artH ? (by - artH - 10 * sz) : (by - (e.kind === 4 ? 58 : (e.isChap ? 58 : e.isBoss ? 50 : 34)) * sz);
      if (!e.dummy) drawHpBar(e.x, barY, bw, bh, e.hp / e.maxHp, e.enraged ? '#ff4d3d' : (e.isBoss ? '#ff7a3d' : '#ff5a4e')); /* 训练桩不画血条 */
    }
  }

  function drawShots() {
    for (var i = 0; i < B.shots.length; i++) {
      var s = B.shots[i], r = (s.crit ? 7.5 : 5.8) * Math.max(0.9, V.scale);
      ctx.save();
      ctx.globalAlpha = 0.32; ctx.fillStyle = s.crit ? '#ffb400' : '#ffcf5c';
      ctx.beginPath(); ctx.arc(s.x, s.y, r + 4.5, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = s.crit ? '#ffb400' : '#ffe08a';
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(s.x - r * 0.28, s.y - r * 0.28, r * 0.42, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  function drawFx() {
    var s = V.scale, gy = V.groundY;
    var artA = (GG.Art && GG.Art.enabled) ? GG.Art : null;
    for (var i = 0; i < B.fx.length; i++) {
      var f = B.fx[i], p = clamp(f.t / f.dur, 0, 1);
      /* 正式 VFX 序列帧（染色 + 白芯），缺图或 ?art=0 回退下方矢量绘制 */
      if (artA && artA.fxHas(f.kind)) {
        var col = f.color || '#ffe066';
        if (f.kind === 'spin') {
          var R = (f.radius || 150) * s;
          artA.fxDraw(ctx, 'spin', col, B.hero.x, gy - 30 * s, R * 1.08, R * 1.08, p, { rotate: p * Math.PI * 2.6, alpha: (1 - p) * 0.95 });
        } else if (f.kind === 'ring') {
          var Rr = f.r || 140 * s;
          artA.fxDraw(ctx, 'ring', col, B.hero.x + 14 * s, gy - 22 * s, Rr * 2.05, Rr * 1.12, p, { alpha: (1 - p) * 0.92 });
        } else if (f.kind === 'burst') {
          var bz = (70 + 46 * p) * s;
          artA.fxDraw(ctx, 'burst', col, f.x, f.y, bz, bz, p, { alpha: 1 - p * 0.65 });
        } else if (f.kind === 'beam') {
          var bdx = f.x2 - f.x1, bdy = f.y2 - f.y1, blen = Math.sqrt(bdx * bdx + bdy * bdy) || 1;
          artA.fxDraw(ctx, 'beam', col, (f.x1 + f.x2) / 2, (f.y1 + f.y2) / 2, Math.max(blen, 44 * s), Math.max(blen * 0.56, 44 * s), p, { rotate: Math.atan2(bdy, bdx), alpha: 1 - p * 0.78 });
        } else if (f.kind === 'meteor') {
          for (var m = 0; m < f.pts.length; m++) {
            var pt = f.pts[m], delay = m * 0.06, q = clamp((f.t - delay) / (f.dur - delay), 0, 1);
            if (q <= 0) continue;
            if (q < 0.55) {
              var fp = q / 0.55, mx0 = pt.x + 42 * s, my0 = pt.y - 150 * s;
              artA.fxDraw(ctx, 'meteor', col, mx0 + (pt.x - mx0) * fp + 14 * s, my0 + (pt.y - my0) * fp - 8 * s, 96 * s, 96 * s, q * 0.98, { alpha: 0.95, fade: false });
            } else {
              artA.fxDraw(ctx, 'meteor', col, pt.x, pt.y, 136 * s, 136 * s, q, { alpha: 1 - (q - 0.55) * 0.35 });
            }
          }
        } else if (f.kind === 'rain') {
          for (var n = 0; n < f.pts.length; n++) {
            var p2 = f.pts[n], dl = n * 0.05, q2 = clamp((f.t - dl) / (f.dur - dl), 0, 1);
            if (q2 <= 0) continue;
            artA.fxDraw(ctx, 'rain', col, p2.x, p2.y - 16 * s * (1 - q2), 86 * s, 86 * s, q2, { alpha: 1 - q2 * 0.3 });
          }
        } else if (f.kind === 'shield') {
          var shz = (86 + 34 * Math.min(1, p * 2)) * s;
          artA.fxDraw(ctx, 'shield', col, f.x, f.y, shz, shz, p, { alpha: (1 - p * 0.55) });
        } else if (f.kind === 'shieldbreak') {
          var sbz = (72 + 34 * p) * s;
          artA.fxDraw(ctx, 'shieldbreak', col, f.x, f.y, sbz, sbz, p, { alpha: 1 - p * 0.55 });
        } else if (f.kind === 'burn') {
          var bsz = 42 * s;
          artA.fxDraw(ctx, 'burn', col, f.x, f.y - 22 * s - 6 * s * p, bsz, bsz, p, { alpha: (1 - p) * 0.9, lighter: true });
        } else if (f.kind === 'level') {
          var lz = (96 + 70 * p) * s;
          artA.fxDraw(ctx, 'level', col, f.x, f.y, lz, lz, p, { alpha: (1 - p) * 0.95 });
        } else if (f.kind === 'crit') {
          var cz = (58 + 26 * p) * s;
          artA.fxDraw(ctx, 'crit', col, f.x, f.y, cz, cz, p, { alpha: 1 - p * 0.5 });
        } else if (f.kind === 'hit') {
          var hz = (50 + 22 * p) * s;
          artA.fxDraw(ctx, 'hit', col, f.x, f.y, hz, hz, p, { alpha: 1 - p * 0.45 });
        }
        continue;
      }
      ctx.save();
      if (f.kind === 'spin') {
        var cx = B.hero.x, cy = gy - 30 * s, R0 = (f.radius || 150) * s * 0.52;
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.strokeStyle = f.color; ctx.lineWidth = 6 * (1 - p * 0.5); ctx.lineCap = 'round';
        var rot = p * Math.PI * 3;
        for (var a = 0; a < 2; a++) {
          ctx.beginPath(); ctx.arc(cx, cy, R0, rot + a * Math.PI, rot + a * Math.PI + 1.7); ctx.stroke();
          ctx.beginPath(); ctx.arc(cx, cy, R0 * 0.55, rot + a * Math.PI + 1.2, rot + a * Math.PI + 2.4); ctx.stroke();
        }
      } else if (f.kind === 'ring') {
        var rr2 = 26 * s + (f.r - 26 * s) * (1 - Math.pow(1 - p, 2));
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.strokeStyle = f.color; ctx.lineWidth = 7 * (1 - p * 0.6);
        ctx.beginPath(); ctx.ellipse(B.hero.x + 14 * s, gy - 22 * s, rr2, rr2 * 0.55, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(B.hero.x + 14 * s, gy - 22 * s, rr2 * 0.82, rr2 * 0.45, 0, 0, TAU); ctx.stroke();
      } else if (f.kind === 'meteor') {
        for (var m = 0; m < f.pts.length; m++) {
          var pt = f.pts[m], delay = m * 0.06, q = clamp((f.t - delay) / (f.dur - delay), 0, 1);
          if (q <= 0) continue;
          if (q < 0.55) {
            var fp = q / 0.55;
            var fx0 = pt.x + 46, fy0 = pt.y - 170;
            var x = fx0 + (pt.x - fx0) * fp, y = fy0 + (pt.y - fy0) * fp;
            ctx.globalAlpha = 0.4; ctx.fillStyle = '#ffb347';
            ctx.beginPath(); ctx.arc(x + 6, y - 12, 13, 0, TAU); ctx.fill();
            ctx.globalAlpha = 1; ctx.fillStyle = f.color;
            ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
            ctx.fillStyle = '#fff3c4';
            ctx.beginPath(); ctx.arc(x - 2, y - 2, 4.5, 0, TAU); ctx.fill();
          } else {
            var ip = (q - 0.55) / 0.45;
            ctx.globalAlpha = 1 - ip;
            ctx.fillStyle = f.color;
            ctx.beginPath(); ctx.ellipse(pt.x, pt.y + 8 * s, (16 + 26 * ip) * s, (7 + 9 * ip) * s, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#fff0b8';
            ctx.beginPath(); ctx.arc(pt.x, pt.y, (10 - 8 * ip) * s, 0, TAU); ctx.fill();
          }
        }
      } else if (f.kind === 'rain') {
        for (var n = 0; n < f.pts.length; n++) {
          var p2 = f.pts[n], dl = n * 0.05, q2 = clamp((f.t - dl) / (f.dur - dl), 0, 1);
          if (q2 <= 0) continue;
          if (q2 < 0.6) {
            var rp = q2 / 0.6;
            var rx0 = p2.x + 26, ry0 = p2.y - 170;
            var xx = rx0 + (p2.x - rx0) * rp, yy = ry0 + (p2.y - ry0) * rp;
            ctx.globalAlpha = 1; ctx.strokeStyle = f.color; ctx.lineWidth = 4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(xx + 8, yy - 10); ctx.lineTo(xx - 4, yy + 8); ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(xx + 9, yy - 11, 2.6, 0, TAU); ctx.fill();
          } else {
            var ip2 = (q2 - 0.6) / 0.4;
            ctx.globalAlpha = 1 - ip2;
            ctx.strokeStyle = f.color; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(p2.x, p2.y, 6 + 14 * ip2, 0, TAU); ctx.stroke();
          }
        }
      } else if (f.kind === 'beam') {
        ctx.globalAlpha = (1 - p) * 0.55; ctx.strokeStyle = f.color; ctx.lineWidth = 16 * (1 - p * 0.6); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke();
        ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * (1 - p * 0.5);
        ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke();
      } else if (f.kind === 'burst') {
        ctx.globalAlpha = 1 - p; ctx.strokeStyle = f.color; ctx.lineWidth = 5 * (1 - p * 0.5);
        ctx.beginPath(); ctx.arc(f.x, f.y, 8 + 30 * p, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = (1 - p) * 0.8;
        ctx.beginPath(); ctx.arc(f.x, f.y, 16 * (1 - p), 0, TAU); ctx.fill();
      } else if (f.kind === 'level' || f.kind === 'shield' || f.kind === 'shieldbreak') {
        ctx.globalAlpha = (1 - p) * 0.8; ctx.strokeStyle = f.color; ctx.lineWidth = 4 * (1 - p * 0.5);
        ctx.beginPath(); ctx.arc(f.x, f.y, 12 + 34 * p, 0, TAU); ctx.stroke();
      }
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
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (var i = 0; i < B.nums.length; i++) {
      var n = B.nums[i], p = n.t / n.life;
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
    var cy = V.groundY * 0.4 - (1 - Math.min(1, p / 0.12)) * 8;
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    var fs = Math.min(26, V.W / 15);
    ctx.font = '900 ' + Math.round(fs) + 'px ' + FONT;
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
    if (!ctx) return;
    var t = B.time;
    ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    ctx.clearRect(0, 0, V.W, V.H);
    ctx.save();
    if (B.shake > 0.15) ctx.translate(rand(-1, 1) * B.shake, rand(-1, 1) * B.shake * 0.7);
    drawBackground(t);
    drawEnemies(t);
    drawHero(t);
    drawFx();
    drawShots();
    drawParticles();
    drawNums();
    ctx.restore();
    drawBanner();
  }

  function resize() {
    if (!canvas) return;
    var rect = canvas.parentElement.getBoundingClientRect();
    var w = Math.max(200, rect.width), h = Math.max(120, rect.height);
    V.dpr = Math.min(root.devicePixelRatio || 1, 2.5);
    V.W = w; V.H = h;
    canvas.width = Math.round(w * V.dpr);
    canvas.height = Math.round(h * V.dpr);
    V.scale = clamp(h / 300, 0.72, 1.5);
    V.groundY = h - Math.max(24, 32 * V.scale);
    B.hero.x = heroX();
  }

  /* 供界面层触发序列帧特效（升级/转职星芒等） */
  function spawnFx(kind, x, y, dur, color) {
    if (!kind) return;
    if (B.fx.length >= 48) return;
    B.fx.push({ kind: kind, x: x === undefined || x === null ? B.hero.x : x, y: y === undefined || y === null ? V.groundY - 44 * V.scale : y, t: 0, dur: dur || 0.7, color: color || '#ffe08a' });
  }

  function init() {
    canvas = document.getElementById('canvas');
    ctx = canvas.getContext('2d');
    resize();
    if (root.ResizeObserver) new ResizeObserver(function () { resize(); }).observe(canvas.parentElement);
    root.addEventListener('resize', resize);
  }

  GG.Battle = {
    init: init, resize: resize, resetAll: resetAll, reviveNow: reviveNow, burst: castBurst,
    onStatsChanged: onStatsChanged, showBanner: showBanner, spawnFx: spawnFx, update: update, render: render,
    startChallenge: startChallenge, abandonChallenge: abandonChallenge, finishChallenge: finishChallenge,
    state: B
  };
})(typeof window !== 'undefined' ? window : globalThis);
