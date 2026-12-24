// 离线数值模拟器：按真实战斗规则（0.1s 步长）+ 玩家策略跑完整进度曲线
// 用法：node tests/sim.mjs   （环境变量 HOURS=16 SEED=12345 可选）
import '../js/data.js';
import '../js/logic.js';

const { GG } = globalThis;
const D = GG.data, L = GG.L;
if (process.env.BAL) Object.assign(D.BAL, JSON.parse(process.env.BAL));
if (process.env.OIL) D.OIL_REGEN_SEC = Number(process.env.OIL);

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(Number(process.env.SEED || 12345));
Math.random = rng;

const HOURS = Number(process.env.HOURS || 16);
const TICK = 0.1, W = 390, HERO_X = 68;
const PREF = { novice: 'warrior', warrior: 'berserker', mage: 'elementalist', archer: 'ranger' };

const save = L.newSave(0);
save.oil = 30; save.oilTs = 0;
let stats = L.computeStats(save), pw = L.power(stats);
const hero = { hp: stats.hp, atkTimer: 0.3, skillTimers: [0.7, 1.3, 1.9], castLock: 0, shield: 0, shieldMax: 0, shieldT: 0, buff: null, dead: 0, rage: 0, rageAuto: 0 };
const BURST_ON = process.env.BURST !== '0';
const AFFIX_ON = process.env.AFFIX !== '0'; /* v1.8：AFFIX=0 关闭关卡词缀（对照基线） */
if (process.env.AFFIX_TUNE) { const t = JSON.parse(process.env.AFFIX_TUNE); for (const k in t) Object.assign(D.STAGE_AFFIX[k], t[k]); } /* 调参实验用 */
function affixNow() { return AFFIX_ON ? L.stageAffix(save.stage) : null; }
function heroMaxHp() { return Math.max(1, stats.hp); }
function reflectToHero(final) {
  const af = affixNow();
  if (!af || af.key !== 'thorns' || hero.dead > 0 || hero.hp <= 0) return;
  const total = Math.max(1, Math.min(Math.round(final * (af.reflectPct || 0.04)), Math.round(heroMaxHp() * (af.reflectCap || 0.025))));
  let rest = total;
  if (hero.shield > 0) {
    const ab = Math.min(hero.shield, rest);
    hero.shield -= ab; rest -= ab;
    if (hero.shield <= 0) { hero.shield = 0; hero.shieldT = 0; }
  }
  if (rest > 0) { hero.hp -= rest; if (hero.hp <= 0) { hero.hp = 0; hero.dead = 1.6; deaths++; } }
}
function splitBoss(e, af) {
  e.dead = true; e.hp = 0;
  save.kills = Math.min(D.ENEMIES_PER_STAGE, save.kills + 1);
  const hpEach = Math.max(1, Math.round(e.maxHp * (af.splitHpPct || 0.35)));
  const atkEach = Math.max(1, Math.round(e.baseAtk * (af.splitAtkMul || 0.75)));
  for (let i = 0; i < 2; i++) {
    enemies.push({
      idx: e.idx, x: e.x + (i === 0 ? -34 : 34), hp: hpEach, maxHp: hpEach, atk: atkEach, baseAtk: atkEach,
      isBoss: true, isChap: false, kind: 3, speed: 46, atkGap: (e.atkGap || 1) * (af.splitGapMul || 1.1),
      surge: 0, burn: null, state: 'walk', timer: 0, dead: false, enraged: false, split: true, regenT: 0,
      gold: Math.round(e.gold / 2), exp: Math.round(e.exp / 2)
    });
  }
  if (save.kills >= D.ENEMIES_PER_STAGE && !enemies.some(x => !x.dead)) clearStage();
}
let burstGuard = false, burstCasts = 0;
function gainRage(n) {
  if (!BURST_ON || burstGuard || hero.rage >= D.BURST.max) return;
  hero.rage = Math.min(D.BURST.max, hero.rage + n);
  if (hero.rage >= D.BURST.max) hero.rageAuto = 0;
}
function castBurstSim() {
  const al = alive();
  if (!al.length) return false;
  const bf = buffNow();
  const atkNow = stats.atk * (1 + (bf ? bf.atk : 0));
  const cc = critChanceNow();
  hero.rage = 0; hero.rageAuto = 0;
  burstGuard = true;
  let total = 0;
  for (const e of al.slice()) {
    if (e.dead) continue;
    const crit = rng() < cc;
    const dmg = atkNow * D.BURST.mult * stats.skillDmg * (0.95 + rng() * 0.1) * (crit ? stats.critMult : 1) * (e.isBoss ? stats.bossDmg : 1);
    total += dmgEnemy(e, dmg, 'burst');
  }
  burstGuard = false;
  if (total > 0) {
    const ls = stats.lifesteal + (bf ? bf.lifesteal : 0);
    if (ls > 0) hero.hp = Math.min(stats.hp, hero.hp + total * ls);
  }
  if (D.BURST.resetCd) for (let i = 0; i < D.SKILL_SLOT_MAX; i++) hero.skillTimers[i] = 0;
  hero.castLock = Math.max(hero.castLock || 0, 0.25);
  burstCasts++;
  return true;
}
let enemies = [], spawnIdx = 0, spawnTimer = 0.5;
let now = 0, pulls = 0, deaths = 0;
const events = [];
const firstClear = {};
const levelTime = {};
let lastStageStart = 0, lastStageSeen = 1;
const reports = [];
let nextReport = 0;

function recalc(healDelta) {
  const oldMax = stats.hp;
  stats = L.computeStats(save); pw = L.power(stats);
  if (stats.hp !== oldMax) {
    if (healDelta) hero.hp = Math.min(stats.hp, hero.hp + Math.max(0, stats.hp - oldMax));
    hero.hp = Math.min(hero.hp, stats.hp);
  }
}
function ev(text) { if (events.length < 80) events.push(`[${(now / 3600).toFixed(2)}h] ${text}`); }

/* ---------- 玩家策略 ---------- */
/* 模拟「勤快玩家」：进背包的物品很快一键分解，等价于不强就立刻卖（强化归部位 slotEnh） */
function equipOrSalvage(item) {
  const p = L.powerWithEquip(save, item.slot, item);
  if (p > pw) { save.equipped[item.slot] = item; recalc(true); return true; }
  save.gold += L.salvageValue(item);
  return false;
}
function doPulls() {
  while (save.oil >= D.TEN_PULL_COST) {
    save.oil -= D.TEN_PULL_COST; pulls += 10;
    for (let i = 0; i < 10; i++) {
      const r = L.rollDrop(save.lampLv, save.pity);
      save.pity = r.pity; save.totalLamps++;
      equipOrSalvage(r.item);
    }
  }
}
let lastBuildSig = '';
function combos(arr, k) {
  const out = [];
  (function go(start, cur) {
    if (cur.length === k) { out.push(cur.slice()); return; }
    for (let i = start; i < arr.length; i++) { cur.push(arr[i]); go(i + 1, cur); cur.pop(); }
  })(0, []);
  return out;
}
function applyBestBuild() {
  const cap = L.teamSize(save);
  const unlocked = save.companions.unlocked.slice();
  const sig = save.cls + '|' + L.skillSlotCount(save) + '|' + L.runeSlotCount(save) + '|' + L.unlockedRunes(save).map(r => r.key).join(',') + '|' + unlocked.join(',') + '|' + cap;
  if (sig === lastBuildSig) return;
  lastBuildSig = sig;
  /* 1) 技能：职业池中按战力选最优的 slot 个（通用技能已含在池末尾） */
  const pool = L.classSkillPool(save.cls), k = L.skillSlotCount(save);
  let bestS = null;
  for (const c of combos(pool, k)) {
    const trial = Object.assign({}, save, { skills: c.concat(Array(D.SKILL_SLOT_MAX - c.length).fill('')) });
    const p = L.power(L.computeStats(trial));
    if (!bestS || p > bestS.p) bestS = { p, c };
  }
  if (bestS) save.skills = bestS.c.concat(Array(D.SKILL_SLOT_MAX - bestS.c.length).fill(''));
  /* 2) 符文：已解锁中按战力选最优组合填满已开放槽位 */
  const ur = L.unlockedRunes(save).map(r => r.key), rk = L.runeSlotCount(save);
  if (rk > 0 && ur.length) {
    let bestR = null;
    for (const c of combos(ur, Math.min(rk, ur.length))) {
      const trial = Object.assign({}, save, { runes: c.concat(Array(D.RUNE_SLOTS_UNLOCK.length - c.length).fill('')) });
      const p = L.power(L.computeStats(trial));
      if (!bestR || p > bestR.p) bestR = { p, c };
    }
    if (bestR) save.runes = bestR.c.concat(Array(D.RUNE_SLOTS_UNLOCK.length - bestR.c.length).fill(''));
  }
  /* 3) 同伴：已解锁中按战力选最优的上阵组合 */
  if (unlocked.length) {
    let bestT = null;
    for (const c of combos(unlocked, Math.min(cap, unlocked.length))) {
      const trial = Object.assign({}, save, { companions: { unlocked: unlocked, team: c } });
      const p = L.power(L.computeStats(trial));
      if (!bestT || p > bestT.p) bestT = { p, c };
    }
    if (bestT) save.companions.team = bestT.c.slice();
  }
  recalc(true);
  ev(`配装更新 → 技能 ${L.equippedSkills(save).map(e => e.skill.name).join('/')}；符文 ${(save.runes || []).filter(Boolean).map(k => D.RUNE_BY_KEY[k].name).join('/') || '无'}；同伴 ${save.companions.team.map(k => D.COMPANION_BY_KEY[k].name).join('/') || '无'}`);
}
function policy() {
  applyBestBuild();
  doPulls();
  const info = L.evolveInfo(save);
  if (info.ok) {
    const pick = PREF[save.cls];
    if (info.options.includes(pick)) {
      L.evolve(save, pick); recalc(true);
      ev(`转职 → ${D.CLASSES[pick].name} (Lv.${save.level}) 技能 ${L.equippedSkills(save).map(e => e.skill.name).join('/')}`);
      applyBestBuild();
    }
  }
  // 神灯升级：金币充裕时优先
  let lampCost = L.lampUpgradeCost(save.lampLv);
  while (save.gold >= lampCost) {
    save.gold -= lampCost; save.lampLv++; recalc(false);
    lampCost = L.lampUpgradeCost(save.lampLv);
  }
  // 强化：按 战力提升/金币 性价比贪心
  for (let n = 0; n < 30; n++) {
    let best = null;
    for (const slot of D.SLOTS) {
      const it = save.equipped[slot.key]; if (!it) continue;
      const c = L.enhanceCost(it, save.slotEnh[slot.key] || 0);
      if (c > save.gold) continue;
      const trial = Object.assign({}, save, { slotEnh: Object.assign({}, save.slotEnh) });
      trial.slotEnh[slot.key] = (save.slotEnh[slot.key] || 0) + 1;
      const d = L.power(L.computeStats(trial)) - pw;
      const score = d / c;
      if (d > 0 && (!best || score > best.score)) best = { slot: slot.key, c, score };
    }
    if (!best) break;
    save.gold -= best.c; save.slotEnh[best.slot]++; recalc(false);
  }
}

/* ---------- 战斗 ---------- */
function alive() { return enemies.filter(e => !e.dead); }
function nearest() { let b = null, bd = 1e9; for (const e of enemies) if (!e.dead) { const d = e.x - HERO_X; if (d < bd) { bd = d; b = e; } } return b; }
function spawn() {
  const d = L.enemyFor(save.stage, spawnIdx, { noAffix: !AFFIX_ON });
  enemies.push({ idx: spawnIdx, x: W + 18, hp: d.maxHp, maxHp: d.maxHp, atk: d.atk, baseAtk: d.atk, isBoss: d.isBoss, isChap: d.isChapterBoss, kind: d.kind, speed: d.speed, atkGap: d.atkGap || 1, surge: 0, burn: null, state: 'walk', timer: 0, dead: false, enraged: false, split: !!d.split, regenT: 0, gold: d.gold, exp: d.exp });
  spawnIdx++;
}
function dmgEnemy(e, dmg, kind) {
  if (e.dead) return 0;
  const final = Math.max(1, Math.round(dmg));
  e.hp -= final;
  if (e.kind === 5) e.surge = 0.8;
  if (e.hp <= 0) { kill(e); return final; }
  /* v1.8 词缀·荆棘甲：受击（hit/skill/burst）且敌人存活 → 反弹 final×10%，单次 ≤ 英雄最大生命 5%，先扣护盾 */
  if (kind === 'hit' || kind === 'skill' || kind === 'burst') reflectToHero(final);
  if (hero.dead > 0) return final;
  /* v1.8 词缀·双生：BOSS 首次 ≤50% 生命（仍 >0）→ 分裂两只；一次打到 0 不分裂（上面已直接击杀） */
  const af = affixNow();
  if (e.isBoss && af && af.key === 'twin' && !e.split && e.hp > 0 && e.hp <= e.maxHp * (af.splitAt || 0.5)) { splitBoss(e, af); return final; }
  if (e.isBoss && !e.enraged && e.hp <= e.maxHp * 0.5 && e.hp > 0) { e.enraged = true; e.atk = Math.round(e.baseAtk * 1.25); }
  return final;
}
function kill(e) {
  e.dead = true;
  gainRage(D.BURST.gainKill);
  save.gold += Math.round(e.gold * stats.goldMul);
  save.kills = Math.min(D.ENEMIES_PER_STAGE, save.kills + 1);
  hero.hp = Math.min(stats.hp, hero.hp + Math.round(stats.hp * (e.isBoss ? 0.12 : 0.04)));
  const before = save.level;
  const ups = L.addExp(save, e.exp);
  if (ups > 0) {
    recalc(false); hero.hp = stats.hp;
    for (const lv of [10, 25]) if (before < lv && save.level >= lv) { levelTime[lv] = now; ev(`到达 Lv.${lv}`); }
  }
  if (save.kills >= D.ENEMIES_PER_STAGE && !enemies.some(x => !x.dead)) clearStage();
}
function clearStage() {
  const s = save.stage;
  save.gold += Math.round(L.stageClearGold(s) * stats.goldMul);
  if (s > save.cleared) save.cleared = s;
  const newly = L.unlockCheck(save);
  if (newly.length) { recalc(true); ev(`通关 ${s} 解锁同伴：${newly.map(k => D.COMPANION_BY_KEY[k].name).join('、')}`); }
  if (firstClear[s] === undefined) { firstClear[s] = now; lastStageStart = now; }
  if (s === D.TOTAL_STORY_STAGES) ev(`通关全部主线（${s} 关），进入无尽塔`);
  save.stage++; save.kills = 0; spawnIdx = 0; spawnTimer = 0.55; enemies = [];
  hero.hp = Math.min(stats.hp, hero.hp + Math.round(stats.hp * 0.15));
}
function revive() {
  hero.hp = stats.hp; hero.atkTimer = 0.3; hero.castLock = 0; hero.shield = 0; hero.shieldMax = 0; hero.shieldT = 0; hero.buff = null;
  hero.rage = 0; hero.rageAuto = 0;
  for (let i = 0; i < D.SKILL_SLOT_MAX; i++) hero.skillTimers[i] = Math.max(hero.skillTimers[i] || 0, 1.2 + 0.3 * i);
  for (const e of enemies) {
    if (e.dead) continue;
    e.hp = e.maxHp; e.enraged = false; e.atk = e.baseAtk; e.state = 'walk'; e.timer = 0;
    e.x = Math.max(e.x, HERO_X + 120 + rng() * 70);
  }
}
function buffNow() { return hero.buff && hero.buff.t > 0 ? hero.buff : null; }
function critChanceNow() { const b = buffNow(); return Math.min(0.95, stats.crit + (b && b.crit ? b.crit : 0)); }
function castSkillSim(sk) {
  const al2 = alive();
  if (!al2.length) return false;
  if (sk.target === 'self') {
    if (sk.shield) {
      if (hero.shield > 0 && !sk.heal) return false;
      const amt = Math.max(1, Math.round(stats.hp * sk.shield * stats.skillDmg * (stats.shieldBoost || 1)));
      if (amt > hero.shield) hero.shield = amt;
      hero.shieldMax = Math.max(hero.shieldMax, hero.shield);
      hero.shieldT = Math.max(hero.shieldT || 0, sk.shieldDur || 8);
    }
    if (sk.buff) {
      const b = sk.buff;
      hero.buff = { atk: b.atk || 0, spd: b.spd || 0, lifesteal: b.lifesteal || 0, dmgTaken: b.dmgTaken || 0, crit: b.crit || 0, t: b.dur || 6, dur: b.dur || 6 };
    }
    return true;
  }
  let targets = [];
  if (sk.target === 'all') targets = al2.slice();
  else if (sk.target === 'maxHp') targets = [al2.slice().sort((a, b) => b.hp - a.hp)[0]];
  else { const rad = sk.radius || 150; targets = al2.filter(e => e.x - HERO_X <= rad); }
  if (!targets.length) return false;
  const bf = buffNow();
  const atkNow = stats.atk * (1 + (bf ? bf.atk : 0));
  let total = 0;
  const cc = critChanceNow();
  for (const e of targets) {
    const crit = rng() < cc;
    let mult = sk.mult || 0;
    if (sk.execute && e.hp / e.maxHp < sk.execute) mult *= 1.4;
    const dmg = atkNow * mult * stats.skillDmg * (0.95 + rng() * 0.1) * (crit ? stats.critMult : 1) * (e.isBoss ? stats.bossDmg : 1);
    total += dmgEnemy(e, dmg, 'skill');
  }
  if (sk.burn) for (const e of targets) if (!e.dead) e.burn = { ratio: sk.burn.ratio, t: sk.burn.dur, tick: 0.5 };
  if (sk.lifesteal && total > 0) hero.hp = Math.min(stats.hp, hero.hp + total * sk.lifesteal);
  if (bf && bf.lifesteal && total > 0) hero.hp = Math.min(stats.hp, hero.hp + total * bf.lifesteal);
  if (sk.heal) hero.hp = Math.min(stats.hp, hero.hp + Math.round(stats.hp * sk.heal * stats.skillDmg));
  return true;
}
function tick(dt) {
  save.oil = Math.min(L.oilCap(save.lampLv), save.oil + dt / D.OIL_REGEN_SEC);
  if (hero.dead > 0) { hero.dead -= dt; if (hero.dead <= 0) revive(); return; }
  if (hero.buff) { hero.buff.t -= dt; if (hero.buff.t <= 0) hero.buff = null; }
  if (hero.shieldT > 0) { hero.shieldT -= dt; if (hero.shieldT <= 0) { hero.shieldT = 0; hero.shield = 0; } }
  if (stats.hpRegenPct > 0 && hero.hp > 0) hero.hp = Math.min(stats.hp, hero.hp + stats.hp * stats.hpRegenPct * dt);
  /* v1.8 词缀·再生：存活敌人每 5 秒回复 2% 最大生命（不超过上限） */
  const afReg = affixNow();
  if (afReg && afReg.key === 'regen') {
    for (const re of enemies) {
      if (re.dead) continue;
      re.regenT += dt;
      if (re.regenT >= (afReg.regenEvery || 5)) {
        re.regenT -= (afReg.regenEvery || 5);
        const hv = Math.min(re.maxHp - re.hp, Math.round(re.maxHp * (afReg.regenPct || 0.02)));
        if (hv > 0) re.hp += hv;
      }
    }
  }
  /* 灼烧：每 0.5 秒一次，刷新不叠加 */
  const arrRef = enemies;
  for (const be of arrRef.slice()) {
    if (be.dead || !be.burn) continue;
    be.burn.t -= dt; be.burn.tick -= dt;
    if (be.burn.tick <= 0) { be.burn.tick += 0.5; dmgEnemy(be, stats.atk * be.burn.ratio * 0.5, 'burn'); }
    if (be.burn && be.burn.t <= 0) be.burn = null;
    if (enemies !== arrRef) break;
  }
  spawnTimer -= dt;
  if (spawnIdx < D.ENEMIES_PER_STAGE && spawnTimer <= 0) {
    const al = alive(); const last = al.length ? al[al.length - 1] : null;
    if (!last || last.x < W - 48) { spawn(); spawnTimer = 0.7; }
  }
  const t = nearest();
  /* 灯焰满槽自动释放（与 game.js 同规则：有存活敌人计时、autoDelay 秒后放） */
  if (BURST_ON && hero.rage >= D.BURST.max) {
    if (alive().length) {
      hero.rageAuto += dt;
      if (hero.rageAuto >= D.BURST.autoDelay) castBurstSim();
    }
  }
  const bfA = buffNow();
  const afNow = affixNow();
  const spdNow = stats.spd * (1 + (bfA ? bfA.spd : 0)) * ((afNow && afNow.key === 'slow') ? (afNow.heroSpdMul || 0.85) : 1);
  hero.atkTimer -= dt;
  if (t && hero.atkTimer <= 0) {
    hero.atkTimer = 1 / Math.max(0.1, spdNow);
    const crit = rng() < critChanceNow();
    const atkNow = stats.atk * (1 + (bfA ? bfA.atk : 0));
    const dmg = atkNow * (0.92 + rng() * 0.16) * (crit ? stats.critMult : 1) * (t.isBoss ? stats.bossDmg : 1);
    const dealt = dmgEnemy(t, dmg, 'hit');
    gainRage(D.BURST.gainHit);
    const lsNow = stats.lifesteal + (bfA ? bfA.lifesteal : 0);
    if (lsNow > 0 && dealt > 0) hero.hp = Math.min(stats.hp, hero.hp + dealt * lsNow);
  } else if (!t && hero.atkTimer < 0.12) hero.atkTimer = 0.12;

  for (let i = 0; i < D.SKILL_SLOT_MAX; i++) if (hero.skillTimers[i] > 0) hero.skillTimers[i] = Math.max(0, hero.skillTimers[i] - dt);
  if (hero.castLock > 0) hero.castLock = Math.max(0, hero.castLock - dt);
  if (hero.castLock <= 0) {
    for (const es of L.equippedSkills(save)) {
      if (hero.skillTimers[es.slot] > 0) continue;
      if (castSkillSim(es.skill)) {
        hero.skillTimers[es.slot] = es.skill.cd * stats.skillCd * 1; /* 与实战一致：冷却乘技能冷却缩减 */
        hero.castLock = 0.22;
        gainRage(D.BURST.gainSkill);
        break;
      }
    }
  }

  const list = alive().sort((a, b) => a.x - b.x);
  for (let k = 0; k < list.length; k++) {
    const e = list[k];
    if (e.dead) continue;
    const gap = 44 + k * 42, standX = HERO_X + gap;
    if (e.surge > 0) e.surge = Math.max(0, e.surge - dt);
    if (e.state === 'walk') {
      const ahead = k > 0 ? list[k - 1] : null;
      const minX = ahead ? ahead.x + 42 : 0;
      e.x = Math.max(e.x - e.speed * 0.72 * (e.surge > 0 ? 1.45 : 1) * dt, minX);
      if (e.x <= standX + 1) { e.x = Math.max(e.x, standX); e.state = 'windup'; e.timer = e.isBoss ? 0.65 : 0.46; }
    } else if (e.state === 'windup') {
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'cool'; e.timer = (e.isBoss ? 1.5 : 1.2) * (e.enraged ? 0.8 : 1) * (e.atkGap || 1);
        let dmg = Math.max(1, (e.atk - stats.def * 0.6 + (rng() * 2 - 1)) * stats.dmgTaken);
        const bfD = buffNow();
        if (bfD && bfD.dmgTaken) dmg *= (1 + bfD.dmgTaken);
        dmg = Math.round(dmg);
        if (hero.shield > 0) {
          const ab = Math.min(hero.shield, dmg);
          hero.shield -= ab; dmg -= ab;
          if (hero.shield <= 0) { hero.shield = 0; hero.shieldT = 0; }
        }
        hero.hp -= dmg;
        if (stats.thorns > 0 && !e.dead) dmgEnemy(e, e.baseAtk * stats.thorns, 'thorns');
        if (hero.hp <= 0) { hero.hp = 0; hero.dead = 1.6; deaths++; return; }
      }
    } else {
      e.timer -= dt;
      if (e.timer <= 0) {
        if (e.x > HERO_X + gap + 14) e.state = 'walk';
        else { e.state = 'windup'; e.timer = e.isBoss ? 0.6 : 0.44; }
      }
    }
  }
}

/* ---------- 主循环 ---------- */
const totalSec = HOURS * 3600;
let acc = 0;
for (let step = 0; step <= totalSec / TICK; step++) {
  now = step * TICK;
  tick(TICK);
  if (step % 10 === 0) policy(); // 每秒一次策略
  if (now >= nextReport) {
    nextReport += 1800;
    reports.push({ h: now / 3600, stage: save.stage, lvl: save.level, cls: D.CLASSES[save.cls].name, power: pw, gold: save.gold, lamp: save.lampLv, deaths });
  }
  acc++;
}

console.log(`\n=== 模拟 ${HOURS} 小时（seed=${process.env.SEED || 12345}）===`);
console.log(' 时间(h) |  关卡  | 等级 | 职业 |     战力 |        金币 | 神灯 | 死亡');
for (const r of reports) {
  console.log(`${r.h.toFixed(2).padStart(6)}  | ${String(r.stage).padStart(5)}  | ${String(r.lvl).padStart(4)} | ${r.cls.padEnd(4)} | ${String(r.power).padStart(8)} | ${String(r.gold).padStart(11)} | ${String(r.lamp).padStart(4)} | ${r.deaths}`);
}
console.log('\n里程碑（首次通关用时）：');
for (const s of [5, 10, 15, 20, 25, 40, 60, 80, 100, 120, 140, 160]) {
  if (firstClear[s] !== undefined) console.log(`  第 ${String(s).padStart(3)} 关: ${(firstClear[s] / 3600).toFixed(2)} h`);
}
console.log(`  等级 10: ${levelTime[10] !== undefined ? (levelTime[10] / 60).toFixed(1) + ' 分钟' : '未达到'}；等级 25: ${levelTime[25] !== undefined ? (levelTime[25] / 3600).toFixed(2) + ' 小时' : '未达到'}`);
console.log(`\n事件：\n  ` + (events.length ? events.join('\n  ') : '无'));
console.log(`\n总开灯次数: ${pulls}，死亡次数: ${deaths}，灯焰爆发: ${burstCasts} 次，结束关卡: ${save.stage}`);
