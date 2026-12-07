// GoldenRight 143試合高速打席シミュレーター＆タイトル集計
(function (global) {
  'use strict';

  const GR = (global.GR = global.GR || {});

  // 全17名から最適なスタメン14枠（野手9＋投手5：先発3・中継ぎ1・抑え1）＆ベンチ3名を自動編成
  GR.buildOptimalAssignments = function (roster) {
    const pool = roster.slice();
    const assignments = {};

    function takeBest(scoreFn) {
      let bestIdx = 0;
      let bestVal = -Infinity;
      for (let i = 0; i < pool.length; i++) {
        const v = scoreFn(pool[i]);
        if (v > bestVal) { bestVal = v; bestIdx = i; }
      }
      return pool.splice(bestIdx, 1)[0];
    }

    const goldBonus = (p) =>
      p.traits.reduce((acc, tid) => acc + (GR.TRAITS[tid] && GR.TRAITS[tid].type === 'gold' ? 14 : 0), 0);

    // 1. 投手5枠（先発3本柱 SP1/SP2/SP3 ＋ 守護神 RP ＋ 中継ぎ MR）を選定
    ['SP1', 'SP2', 'SP3', 'RP', 'MR'].forEach((slotId) => {
      assignments[slotId] = takeBest((p) => {
        const fit = GR.getPosFit(p, slotId);
        const pitchVal = p.stuff * 0.40 + p.control * 0.30 + p.breakBall * 0.30;
        const rolePref = p.role === 'pitcher' ? 38 : (p.twoWay ? 16 : -28);
        const legendSpBoost = (slotId === 'SP1' && GR.isLegendTwoWay(p)) ? 65 : 0;
        return pitchVal * fit.mult + fit.score * 10 + rolePref + goldBonus(p) * 0.6 + legendSpBoost;
      });
    });

    // 2. 守備8ポジションを守備重要度順に選定
    const fieldOrder = ['C', 'SS', 'CF', '2B', '3B', 'RF', 'LF', '1B'];
    fieldOrder.forEach((slotId) => {
      assignments[slotId] = takeBest((p) => {
        const fit = GR.getPosFit(p, slotId);
        const batVal = p.meet * 0.36 + p.power * 0.36 + p.speed * 0.14 + (p.field * fit.mult) * 0.14;
        const rolePref = p.role === 'batter' ? 22 : (p.twoWay ? 16 : -28);
        return batVal + fit.score * 11 + rolePref + goldBonus(p) * 0.7;
      });
    });

    // 3. DH枠：伝説二刀流（大谷・ルース）が投手枠にいる場合はDHにも同時起用！
    const legendPitcher = GR.PITCHER_SLOT_IDS
      .map((sid) => assignments[sid])
      .find((p) => GR.isLegendTwoWay(p));

    if (legendPitcher) {
      assignments.DH = legendPitcher;
    } else {
      assignments.DH = takeBest((p) => {
        const rolePref = p.role === 'batter' || p.twoWay ? 18 : -22;
        return p.meet * 0.42 + p.power * 0.48 + p.speed * 0.10 + rolePref + goldBonus(p);
      });
    }

    // 4. 残りがベンチ（控え）
    const bench = pool.sort((a, b) => GR.playerOverall(b) - GR.playerOverall(a));

    return {
      assignments: assignments,
      bench: bench,
      battingOrder: GR.buildOptimalBattingOrder(assignments)
    };
  };

  // スタメン野手9枠(slotId)から最適な打順（1〜9番のslotId配列）を自動決定
  GR.buildOptimalBattingOrder = function (assignments) {
    const entries = GR.BATTER_SLOT_IDS.map((slotId) => ({
      slotId: slotId,
      player: assignments[slotId]
    }));

    const assigned = new Array(9).fill(null);
    const pool = entries.slice();

    function takeBest(scoreFn) {
      let bestIdx = 0;
      let bestVal = -Infinity;
      for (let i = 0; i < pool.length; i++) {
        const v = scoreFn(pool[i].player);
        if (v > bestVal) { bestVal = v; bestIdx = i; }
      }
      return pool.splice(bestIdx, 1)[0].slotId;
    }

    const goldBonus = (p) =>
      p.traits.reduce((acc, tid) => acc + (GR.TRAITS[tid] && GR.TRAITS[tid].type === 'gold' ? 18 : 0), 0);

    // 4番・3番・5番・1番・2番・6〜9番の順に決定
    assigned[3] = takeBest((p) => p.power * 1.45 + p.meet * 0.75 + goldBonus(p));
    assigned[2] = takeBest((p) => p.meet * 1.25 + p.power * 1.15 + goldBonus(p) * 0.7);
    assigned[4] = takeBest((p) => p.power * 1.3 + p.meet * 0.7 + goldBonus(p) * 0.5);
    assigned[0] = takeBest((p) => p.speed * 1.35 + p.meet * 1.1);
    assigned[1] = takeBest((p) => p.meet * 1.2 + p.speed * 1.0 + p.power * 0.3);
    for (let slot = 5; slot < 9; slot++) {
      assigned[slot] = takeBest((p) => p.meet * 1.0 + p.power * 0.9 + p.speed * 0.4);
    }
    return assigned;
  };

  // チームのシナジー・打順コンボ・守備適正・ベンチ層から実効パラメータを計算
  function compileTeam(teamId, teamName, teamShort, assignments, battingOrder, bench, isUser) {
    const starterList = GR.ROSTER_SLOTS.map((s) => assignments[s.id]);
    const lineupPlayers = battingOrder.map((slotId) => assignments[slotId]);

    const syn = GR.evaluateSynergies(starterList);
    const combos = GR.evaluateLineupCombos(lineupPlayers);

    // ベンチ（選手層）ボーナス：控えの平均総合力が高いと勝負強さ＆守備がわずかに底上げ
    const benchAvgOvr = bench && bench.length > 0
      ? bench.reduce((s, p) => s + GR.playerOverall(p), 0) / bench.length
      : 55;
    const benchClutchBonus = benchAvgOvr > 62 ? GR.clamp(1 + (benchAvgOvr - 62) * 0.0022, 1, 1.07) : 1;
    const benchFieldBonus = benchAvgOvr > 62 ? GR.clamp((benchAvgOvr - 62) * 0.14, 0, 4) : 0;

    // チーム全体バフを集約
    const teamMod = {
      meet: 0, power: 0, speed: 0, field: benchFieldBonus,
      pitchAll: 0,
      hitMult: 1, hrMult: 1, stealMult: 1, clutchMult: benchClutchBonus,
      oppHitMult: 1, kMult: 1
    };

    syn.active.forEach((a) => {
      const b = a.tier.bonus || {};
      if (b.all) {
        teamMod.meet += b.all; teamMod.power += b.all; teamMod.speed += b.all; teamMod.field += b.all;
        teamMod.pitchAll += b.all;
      }
      if (b.meet) teamMod.meet += b.meet;
      if (b.power) teamMod.power += b.power;
      if (b.speed) teamMod.speed += b.speed;
      if (b.field) teamMod.field += b.field;
      if (b.pitchAll) teamMod.pitchAll += b.pitchAll;
      if (b.hitMult) teamMod.hitMult *= b.hitMult;
      if (b.hrMult) teamMod.hrMult *= b.hrMult;
      if (b.stealMult) teamMod.stealMult *= b.stealMult;
      if (b.clutchMult) teamMod.clutchMult *= b.clutchMult;
      if (b.oppHitMult) teamMod.oppHitMult *= b.oppHitMult;
      if (b.kMult) teamMod.kMult *= b.kMult;
    });

    // チーム守備力（DHを除く守備8枠の守備力 × ポジション適正倍率の平均）
    const fieldSlots = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
    const avgField = fieldSlots.reduce((sum, slotId) => {
      const p = assignments[slotId];
      const fit = GR.getPosFit(p, slotId);
      return sum + (p.field + teamMod.field) * fit.mult;
    }, 0) / fieldSlots.length;
    const fieldDefenseMult = GR.clamp(1 - (avgField - 65) * 0.0042, 0.83, 1.24);

    const compiledBatters = battingOrder.map((slotId, orderIdx) => {
      const p = assignments[slotId];
      const slotDef = GR.getSlotDef(slotId);
      const fit = GR.getPosFit(p, slotId);
      let meet = p.meet + teamMod.meet;
      let power = p.power + teamMod.power;
      let speed = p.speed + teamMod.speed;
      let hitMult = teamMod.hitMult;
      let hrMult = teamMod.hrMult;
      let stealMult = teamMod.stealMult;
      let clutchMult = teamMod.clutchMult;
      let walkMult = 1;

      // 個人特能
      (p.traits || []).forEach((tid) => {
        const tr = GR.TRAITS[tid];
        if (!tr || !tr.mod) return;
        const m = tr.mod;
        if (m.meet) meet += m.meet;
        if (m.power) power += m.power;
        if (m.speed) speed += m.speed;
        if (m.hitMult) hitMult *= m.hitMult;
        if (m.hrMult) hrMult *= m.hrMult;
        if (m.stealMult) stealMult *= m.stealMult;
        if (m.clutchMult) clutchMult *= m.clutchMult;
        if (m.walkMult) walkMult *= m.walkMult;
      });

      // 打順コンボ
      combos.forEach((c) => {
        if (c.slots.includes(orderIdx)) {
          if (c.effect.hitMult) hitMult *= c.effect.hitMult;
          if (c.effect.hrMult) hrMult *= c.effect.hrMult;
          if (c.effect.stealMult) stealMult *= c.effect.stealMult;
          if (c.effect.clutchMult) clutchMult *= c.effect.clutchMult;
        }
      });

      return {
        player: p,
        assignedSlot: slotId,
        assignedLabel: slotDef ? slotDef.label : p.posLabel,
        posFit: fit,
        order: orderIdx + 1,
        effMeet: meet,
        effPower: power,
        effSpeed: speed,
        effField: (p.field + teamMod.field) * fit.mult,
        hitMult: hitMult,
        hrMult: hrMult,
        stealMult: stealMult,
        clutchMult: clutchMult,
        walkMult: walkMult,
        stats: {
          pa: 0, ab: 0, h: 0, double: 0, triple: 0, hr: 0,
          rbi: 0, r: 0, bb: 0, so: 0, sb: 0, cs: 0
        }
      };
    });

    function compilePitcher(p, slotId) {
      const slotDef = GR.getSlotDef(slotId);
      const fit = GR.getPosFit(p, slotId);
      // 適正倍率を投手実効能力に適用（◎1.02 / ○先発⇔抑え転向0.97 / ×0.68）
      const pitchFitMult = fit.score === 3 ? 1.02 : (fit.score === 2 ? fit.mult : 0.68);
      let stuff = (p.stuff + teamMod.pitchAll) * pitchFitMult;
      let control = (p.control + teamMod.pitchAll) * pitchFitMult;
      let breakBall = (p.breakBall + teamMod.pitchAll) * pitchFitMult;
      let oppHitMult = teamMod.oppHitMult * fieldDefenseMult;
      let oppHrMult = 1;
      let oppWalkMult = 1;
      let kMult = teamMod.kMult;

      (p.traits || []).forEach((tid) => {
        const tr = GR.TRAITS[tid];
        if (!tr || !tr.mod) return;
        const m = tr.mod;
        if (m.stuff) stuff += m.stuff;
        if (m.control) control += m.control;
        if (m.breakBall) breakBall += m.breakBall;
        if (m.oppHitMult) oppHitMult *= m.oppHitMult;
        if (m.oppHrMult) oppHrMult *= m.oppHrMult;
        if (m.oppWalkMult) oppWalkMult *= m.oppWalkMult;
        if (m.kMult) kMult *= m.kMult;
      });

      return {
        player: p,
        assignedSlot: slotId,
        assignedLabel: slotDef ? slotDef.label : p.posLabel,
        posFit: fit,
        effStuff: stuff,
        effControl: control,
        effBreak: breakBall,
        oppHitMult: oppHitMult,
        oppHrMult: oppHrMult,
        oppWalkMult: oppWalkMult,
        kMult: kMult,
        stats: {
          g: 0, outs: 0, er: 0, h: 0, hr: 0, bb: 0, so: 0,
          w: 0, l: 0, hld: 0, sv: 0
        }
      };
    }

    const compiledSps = GR.STARTER_SLOT_IDS.map((sid) => compilePitcher(assignments[sid], sid));
    const compiledMr  = compilePitcher(assignments.MR, 'MR');
    const compiledRp  = compilePitcher(assignments.RP, 'RP');

    // 先発3本柱の平均をベースにした4〜5番手ローテ補完モデル
    const avgSpStuff = compiledSps.reduce((s, p) => s + p.effStuff, 0) / 3;
    const avgSpCtrl  = compiledSps.reduce((s, p) => s + p.effControl, 0) / 3;
    const avgSpBreak = compiledSps.reduce((s, p) => s + p.effBreak, 0) / 3;
    const avgOppHit  = compiledSps.reduce((s, p) => s + p.oppHitMult, 0) / 3;
    const avgOppHr   = compiledSps.reduce((s, p) => s + p.oppHrMult, 0) / 3;
    const avgOppWalk = compiledSps.reduce((s, p) => s + p.oppWalkMult, 0) / 3;
    const avgKMult   = compiledSps.reduce((s, p) => s + p.kMult, 0) / 3;

    const benchAvgPitch = 76;
    const compiledRotationSp = {
      player: compiledSps[0].player,
      assignedSlot: 'SP',
      assignedLabel: '先',
      posFit: compiledSps[0].posFit,
      effStuff:    avgSpStuff * 0.62 + benchAvgPitch * 0.38,
      effControl:  avgSpCtrl  * 0.62 + benchAvgPitch * 0.38,
      effBreak:    avgSpBreak * 0.62 + benchAvgPitch * 0.38,
      oppHitMult:  avgOppHit  * 0.65 + 1.0 * 0.35,
      oppHrMult:   avgOppHr   * 0.65 + 1.0 * 0.35,
      oppWalkMult: avgOppWalk * 0.65 + 1.0 * 0.35,
      kMult:       avgKMult   * 0.65 + 1.0 * 0.35,
      stats: compiledSps[0].stats
    };

    return {
      id: teamId,
      name: teamName,
      short: teamShort,
      isUser: !!isUser,
      assignments: assignments,
      bench: bench || [],
      batters: compiledBatters,
      sps: compiledSps,
      sp: compiledSps[0],
      rotSp: compiledRotationSp,
      mr: compiledMr,
      rp: compiledRp,
      pitchers: compiledSps.concat([compiledMr, compiledRp]),
      synergies: syn.active,
      combos: combos,
      avgField: Math.round(avgField),
      record: { w: 0, l: 0, d: 0, rs: 0, ra: 0 }
    };
  }

  // ライバル球団のロースターを自動生成（野手9＋投手5＝14名）
  function generateRivalTeam(rivalDef, nextName) {
    const starBatterPos = GR.pick(['1B', '3B', 'CF', 'RF', 'DH', 'SS']);
    const roster = GR.ROSTER_SLOTS.map((slot) => {
      const isStar = slot.id === starBatterPos || slot.id === 'SP1';
      const r = Math.random();
      let tier = isStar ? 'gem' : (r < 0.16 ? 'gem' : (r < 0.60 ? 'prospect' : 'normal'));
      const genSlot = (slot.id === 'SP1' || slot.id === 'SP2' || slot.id === 'SP3')
        ? GR.getSlotDef('SP')
        : slot;

      const p = GR.generatePlayer(genSlot, nextName, {
        tier: tier,
        themeTag: Math.random() < 0.60 ? rivalDef.style : null
      });

      const baseBoost = Math.round((rivalDef.power - 64) + GR.rand(10, 16));
      const starExtra = isStar ? GR.randInt(4, 9) : 0;
      const boost = baseBoost + starExtra;

      if (p.role === 'batter') {
        p.meet = GR.clamp(p.meet + boost, 42, 106);
        p.power = GR.clamp(p.power + boost, 42, 110);
        p.speed = GR.clamp(p.speed + Math.round(boost * 0.7), 36, 102);
        p.field = GR.clamp(p.field + Math.round(boost * 0.7), 42, 102);
        if (isStar && Math.random() < 0.5 && !p.traits.some((t) => GR.TRAITS[t] && GR.TRAITS[t].type === 'gold')) {
          p.traits.push(GR.pick(GR.GOLD_BATTER_TRAITS));
        }
      } else {
        p.stuff = GR.clamp(p.stuff + boost + 2, 50, 108);
        p.control = GR.clamp(p.control + boost + 1, 50, 106);
        p.breakBall = GR.clamp(p.breakBall + boost + 2, 50, 108);
        if (isStar && Math.random() < 0.45 && !p.traits.some((t) => GR.TRAITS[t] && GR.TRAITS[t].type === 'gold')) {
          p.traits.push(GR.pick(GR.GOLD_PITCHER_TRAITS));
        }
      }
      return p;
    });

    const opt = GR.buildOptimalAssignments(roster);
    return compileTeam(rivalDef.id, rivalDef.name, rivalDef.short, opt.assignments, opt.battingOrder, opt.bench, false);
  }

  // 1打席の結果をシミュレート
  function simulatePlateAppearance(batter, pitcher, runnersInScoringPos) {
    // 投手総合抵抗値（リーグ平均 78 基準）
    const pitchPower = pitcher.effStuff * 0.40 + pitcher.effControl * 0.25 + pitcher.effBreak * 0.35;
    const pitchDiff = pitchPower - 78;

    // 乗算バフの過度な暴走を抑えるソフトキャップ
    const effHitMult = GR.clamp(batter.hitMult, 0.78, 1.18);
    const effHrMult = GR.clamp(batter.hrMult, 0.70, 1.44);
    const effOppHitMult = GR.clamp(pitcher.oppHitMult, 0.87, 1.22);
    const effClutchMult = GR.clamp(batter.clutchMult, 0.80, 1.24);

    // 1. 四球判定（基準7.4%）
    const ctrlEffect = (78 - pitcher.effControl) * 0.0010;
    const batterEye = (batter.effMeet - 78) * 0.00035 + (batter.effPower - 78) * 0.00025;
    const walkP = GR.clamp((0.074 + ctrlEffect + batterEye) * batter.walkMult * pitcher.oppWalkMult, 0.025, 0.17);
    if (Math.random() < walkP) {
      return 'BB';
    }

    // 2. 安打判定（並の能力ではプロの壁にぶつかり、本気で育てて初めて3割・30本に届くバランス）
    const meetDiff = batter.effMeet - 80;
    let baseHit = 0.248 + meetDiff * 0.00140 - pitchDiff * 0.00125;
    if (runnersInScoringPos) {
      baseHit *= effClutchMult;
    }
    const hitP = GR.clamp(baseHit * effHitMult * effOppHitMult, 0.13, 0.37);

    if (Math.random() < hitP) {
      // 本塁打判定（並の選手5〜12本、主力15〜28本、パワー160+の規格外で40〜55本）
      const pwr = batter.effPower;
      const superPwrBonus = pwr > 105 ? (pwr - 105) * 0.00125 : 0;
      const rawHrShare = Math.max(0.012, 0.056 + (pwr - 80) * 0.00155 + superPwrBonus - (pitcher.effStuff - 78) * 0.00070);
      const hrShare = GR.clamp(rawHrShare * effHrMult * pitcher.oppHrMult, 0.01, 0.40);
      if (Math.random() < hrShare) return 'HR';

      const tripleShare = GR.clamp(0.010 + (batter.effSpeed - 65) * 0.00060, 0.005, 0.045);
      const doubleShare = GR.clamp(0.148 + (pwr - 76) * 0.00095 + (batter.effSpeed - 70) * 0.00085, 0.09, 0.25);

      const r = Math.random();
      if (r < tripleShare) return '3B';
      if (r < tripleShare + doubleShare) return '2B';
      return '1B';
    }

    // 3. アウトの内訳（三振 vs 凡打）
    const baseK = 0.232 + (pitcher.effStuff * 0.55 + pitcher.effBreak * 0.45 - 76) * 0.0026 - (batter.effMeet - 76) * 0.0014;
    const kP = GR.clamp(baseK * pitcher.kMult, 0.10, 0.46);
    if (Math.random() < kP) return 'SO';

    return 'OUT';
  }

  // 1試合をシミュレート（先発3本柱ローテ → 7-8回中継ぎ → 9回守護神）
  function simulateGame(home, away, gameNumber, highlights) {
    // 5試合サイクルのうち0,1,2日目に SP1, SP2, SP3 が個人登板（各約28〜29先発）、3,4日目はローテ補完
    const homeCycle = (gameNumber - 1) % 5;
    const awayCycle = (gameNumber + 1) % 5;
    const homeSpLogs = homeCycle < 3;
    const awaySpLogs = awayCycle < 3;
    const homeActiveSp = homeSpLogs ? home.sps[homeCycle] : home.rotSp;
    const awayActiveSp = awaySpLogs ? away.sps[awayCycle] : away.rotSp;

    let homeMrLogs = false;
    let awayMrLogs = false;
    let homeRpLogs = false;
    let awayRpLogs = false;

    if (homeSpLogs) homeActiveSp.stats.g += 1;
    if (awaySpLogs) awayActiveSp.stats.g += 1;

    let homeScore = 0;
    let awayScore = 0;
    let homeOrder = 0;
    let awayOrder = 0;
    let homeMrUsed = false;
    let awayMrUsed = false;
    let homeMrEnteredWithLead = false;
    let awayMrEnteredWithLead = false;
    let homeRpUsed = false;
    let awayRpUsed = false;

    const gameHrCount = {};
    let homeSpSO = 0;
    let awaySpSO = 0;
    let homeSpER = 0;
    let awaySpER = 0;
    let homeSpOuts = 0;
    let awaySpOuts = 0;

    function playHalfInning(offense, defense, inning, isBottom, spLogs, activeSp) {
      let outs = 0;
      let bases = [null, null, null];
      let runs = 0;

      // 継投リレー：1〜6回＝先発（序盤炎上時は6回から中継ぎ）、7〜8回＝中継ぎ(MR)、9回以降＝守護神(RP)
      let stage = 'sp';
      if (inning >= 9) {
        stage = 'rp';
      } else if (inning >= 7 || (inning === 6 && ((isBottom ? awaySpER : homeSpER) >= 5))) {
        stage = 'mr';
      }

      const lead = isBottom ? (awayScore - homeScore) : (homeScore - awayScore);
      const isCloseLead = lead > 0 && lead <= 3;

      if (stage === 'mr') {
        if (isBottom && !awayMrUsed) {
          awayMrUsed = true;
          awayMrLogs = Math.random() < (isCloseLead ? 0.72 : 0.22);
          awayMrEnteredWithLead = isCloseLead;
          if (awayMrLogs) defense.mr.stats.g += 1;
        } else if (!isBottom && !homeMrUsed) {
          homeMrUsed = true;
          homeMrLogs = Math.random() < (isCloseLead ? 0.72 : 0.22);
          homeMrEnteredWithLead = isCloseLead;
          if (homeMrLogs) defense.mr.stats.g += 1;
        }
      } else if (stage === 'rp') {
        if (isBottom && !awayRpUsed) {
          awayRpUsed = true;
          awayRpLogs = Math.random() < (isCloseLead ? 0.85 : 0.20);
          if (awayRpLogs) defense.rp.stats.g += 1;
        } else if (!isBottom && !homeRpUsed) {
          homeRpUsed = true;
          homeRpLogs = Math.random() < (isCloseLead ? 0.85 : 0.20);
          if (homeRpLogs) defense.rp.stats.g += 1;
        }
      }

      const mrLogs = isBottom ? awayMrLogs : homeMrLogs;
      const rpLogs = isBottom ? awayRpLogs : homeRpLogs;
      const pitcher = stage === 'rp' ? defense.rp : (stage === 'mr' ? defense.mr : activeSp);
      const logPitch = stage === 'rp' ? rpLogs : (stage === 'mr' ? mrLogs : spLogs);
      const isUserOffense = offense.isUser;
      const isUserDefense = defense.isUser;
      const useRp = stage !== 'sp';

      let orderIdx = isBottom ? homeOrder : awayOrder;

      while (outs < 3) {
        // 盗塁チェック（1塁に走者＆2塁が空いている時）
        if (bases[0] && !bases[1] && outs < 2) {
          const runner = bases[0];
          const stealAttempt = GR.clamp((runner.effSpeed - 52) * 0.0042 * runner.stealMult, 0, 0.28);
          if (Math.random() < stealAttempt) {
            const successP = GR.clamp(0.62 + (runner.effSpeed - 65) * 0.0055, 0.45, 0.92);
            if (Math.random() < successP) {
              runner.stats.sb += 1;
              bases[1] = runner;
              bases[0] = null;
            } else {
              runner.stats.cs += 1;
              bases[0] = null;
              outs += 1;
              if (logPitch) pitcher.stats.outs += 1;
              if (!useRp) { if (isBottom) awaySpOuts += 1; else homeSpOuts += 1; }
              if (outs >= 3) break;
            }
          }
        }

        const batter = offense.batters[orderIdx];
        orderIdx = (orderIdx + 1) % 9;
        const risp = !!(bases[1] || bases[2]);

        const res = simulatePlateAppearance(batter, pitcher, risp);
        batter.stats.pa += 1;

        let runsOnPlay = 0;

        if (res === 'BB') {
          batter.stats.bb += 1;
          if (logPitch) pitcher.stats.bb += 1;
          if (bases[0] && bases[1] && bases[2]) {
            bases[2].stats.r += 1;
            runsOnPlay = 1;
            bases[2] = bases[1];
            bases[1] = bases[0];
            bases[0] = batter;
          } else if (bases[0] && bases[1]) {
            bases[2] = bases[1];
            bases[1] = bases[0];
            bases[0] = batter;
          } else if (bases[0]) {
            bases[1] = bases[0];
            bases[0] = batter;
          } else {
            bases[0] = batter;
          }
        } else {
          batter.stats.ab += 1;

          if (res === 'HR') {
            batter.stats.h += 1;
            batter.stats.hr += 1;
            if (logPitch) { pitcher.stats.h += 1; pitcher.stats.hr += 1; }
            const wasFull = !!(bases[0] && bases[1] && bases[2]);
            for (let b = 0; b < 3; b++) {
              if (bases[b]) { bases[b].stats.r += 1; runsOnPlay += 1; bases[b] = null; }
            }
            batter.stats.r += 1;
            runsOnPlay += 1;

            if (isUserOffense) {
              const cid = batter.player.id;
              gameHrCount[cid] = (gameHrCount[cid] || 0) + 1;
              if (wasFull) {
                highlights.push({
                  priority: 9,
                  text: '第' + gameNumber + '戦（対' + defense.short + '）：' + batter.order + '番 ' + batter.player.name + 'が豪快なグランドスラム！'
                });
              }
            }
          } else if (res === '3B') {
            batter.stats.h += 1;
            batter.stats.triple += 1;
            if (logPitch) pitcher.stats.h += 1;
            for (let b = 0; b < 3; b++) {
              if (bases[b]) { bases[b].stats.r += 1; runsOnPlay += 1; bases[b] = null; }
            }
            bases[2] = batter;
          } else if (res === '2B') {
            batter.stats.h += 1;
            batter.stats.double += 1;
            if (logPitch) pitcher.stats.h += 1;
            if (bases[2]) { bases[2].stats.r += 1; runsOnPlay += 1; bases[2] = null; }
            if (bases[1]) { bases[1].stats.r += 1; runsOnPlay += 1; bases[1] = null; }
            if (bases[0]) {
              if (bases[0].effSpeed >= 74 && Math.random() < 0.55) {
                bases[0].stats.r += 1; runsOnPlay += 1;
              } else {
                bases[2] = bases[0];
              }
              bases[0] = null;
            }
            bases[1] = batter;
          } else if (res === '1B') {
            batter.stats.h += 1;
            if (logPitch) pitcher.stats.h += 1;
            if (bases[2]) { bases[2].stats.r += 1; runsOnPlay += 1; bases[2] = null; }
            if (bases[1]) {
              if (bases[1].effSpeed >= 68 || Math.random() < 0.62) {
                bases[1].stats.r += 1; runsOnPlay += 1;
              } else {
                bases[2] = bases[1];
              }
              bases[1] = null;
            }
            if (bases[0]) {
              if (!bases[2] && bases[0].effSpeed >= 78 && Math.random() < 0.35) {
                bases[2] = bases[0];
              } else {
                bases[1] = bases[0];
              }
            }
            bases[0] = batter;
          } else if (res === 'SO') {
            batter.stats.so += 1;
            outs += 1;
            if (logPitch) { pitcher.stats.so += 1; pitcher.stats.outs += 1; }
            if (!useRp) {
              if (isBottom) { awaySpSO += 1; awaySpOuts += 1; }
              else { homeSpSO += 1; homeSpOuts += 1; }
            }
          } else {
            // 凡打（併殺 or 犠飛の簡易表現）
            outs += 1;
            if (logPitch) pitcher.stats.outs += 1;
            if (!useRp) { if (isBottom) awaySpOuts += 1; else homeSpOuts += 1; }

            // 1死以下・3塁走者で犠飛
            if (outs <= 2 && bases[2] && Math.random() < 0.24) {
              bases[2].stats.r += 1;
              runsOnPlay += 1;
              bases[2] = null;
            } else if (outs <= 2 && bases[0] && Math.random() < 0.14) {
              // 併殺打
              bases[0] = null;
              outs += 1;
              if (logPitch) pitcher.stats.outs += 1;
              if (!useRp) { if (isBottom) awaySpOuts += 1; else homeSpOuts += 1; }
            }
          }
        }

        if (runsOnPlay > 0) {
          batter.stats.rbi += runsOnPlay;
          runs += runsOnPlay;
          if (logPitch) pitcher.stats.er += runsOnPlay;
          if (!useRp) {
            if (isBottom) awaySpER += runsOnPlay;
            else homeSpER += runsOnPlay;
          }

          // 9回裏以降のサヨナラ判定
          if (isBottom && inning >= 9 && (homeScore + runs) > awayScore) {
            if (isUserOffense) {
              const desc = res === 'HR' ? '劇的なサヨナラ本塁打！' : '執念のサヨナラタイムリー！';
              highlights.push({
                priority: res === 'HR' ? 12 : 8,
                text: '第' + gameNumber + '戦（対' + defense.short + '）：' + inning + '回裏、' + batter.order + '番 ' + batter.player.name + 'の' + desc
              });
            }
            break;
          }
        }
      }

      if (isBottom) homeOrder = orderIdx;
      else awayOrder = orderIdx;

      // ユーザー先発の快投ハイライト
      if (isUserDefense && !useRp && inning === 6 && logPitch) {
        const spSO = isBottom ? awaySpSO : homeSpSO;
        if (spSO >= 10) {
          highlights.push({
            priority: 10,
            text: '第' + gameNumber + '戦（対' + offense.short + '）：先発 ' + activeSp.player.name + 'が圧巻の' + spSO + '奪三振ショー！'
          });
        }
      }

      // 8回終了時に中継ぎがリードを守り切っていたらホールド記録！
      if (stage === 'mr' && inning === 8 && logPitch) {
        const afterLead = isBottom ? (awayScore - (homeScore + runs)) : (homeScore - (awayScore + runs));
        const hadLead = isBottom ? awayMrEnteredWithLead : homeMrEnteredWithLead;
        if (hadLead && afterLead > 0) {
          defense.mr.stats.hld += 1;
        }
      }

      return runs;
    }

    for (let inning = 1; inning <= 12; inning++) {
      awayScore += playHalfInning(away, home, inning, false, homeSpLogs, homeActiveSp);

      if (inning >= 9 && homeScore > awayScore) {
        break; // 9回表終了でホーム勝ち越し済み
      }

      homeScore += playHalfInning(home, away, inning, true, awaySpLogs, awayActiveSp);

      if (inning >= 9 && homeScore !== awayScore) {
        break;
      }
    }

    // 1試合3本塁打ハイライト
    if (home.isUser || away.isUser) {
      const uTeam = home.isUser ? home : away;
      const oppShort = home.isUser ? away.short : home.short;
      Object.keys(gameHrCount).forEach((pid) => {
        if (gameHrCount[pid] >= 3) {
          const b = uTeam.batters.find((x) => x.player.id === pid);
          if (b) {
            highlights.push({
              priority: 11,
              text: '第' + gameNumber + '戦（対' + oppShort + '）：' + b.player.name + 'が1試合' + gameHrCount[pid] + '発の大暴れ！'
            });
          }
        }
      });
    }

    // 勝敗・セーブ集計
    home.record.rs += homeScore;
    home.record.ra += awayScore;
    away.record.rs += awayScore;
    away.record.ra += homeScore;

    if (homeScore > awayScore) {
      home.record.w += 1;
      away.record.l += 1;
      if (homeSpLogs && homeSpOuts >= 15) homeActiveSp.stats.w += 1;
      if (awaySpLogs && awaySpER >= 2) awayActiveSp.stats.l += 1;
      if (homeRpUsed && homeRpLogs && (homeScore - awayScore) <= 3) home.rp.stats.sv += 1;
      if (home.isUser && homeSpLogs && awayScore === 0) {
        highlights.push({
          priority: 9,
          text: '第' + gameNumber + '戦（対' + away.short + '）：先発 ' + homeActiveSp.player.name + 'らが気迫の完封リレー！'
        });
      }
    } else if (awayScore > homeScore) {
      away.record.w += 1;
      home.record.l += 1;
      if (awaySpLogs && awaySpOuts >= 15) awayActiveSp.stats.w += 1;
      if (homeSpLogs && homeSpER >= 2) homeActiveSp.stats.l += 1;
      if (awayRpUsed && awayRpLogs && (awayScore - homeScore) <= 3) away.rp.stats.sv += 1;
      if (away.isUser && awaySpLogs && homeScore === 0) {
        highlights.push({
          priority: 9,
          text: '第' + gameNumber + '戦（対' + home.short + '）：先発 ' + awayActiveSp.player.name + 'らが敵地で完封リレー！'
        });
      }
    } else {
      home.record.d += 1;
      away.record.d += 1;
    }
  }

  // 打者・投手の表示用スタッツ計算
  function computeBatterMetrics(b) {
    const s = b.stats;
    const avg = s.ab > 0 ? s.h / s.ab : 0;
    const obp = s.pa > 0 ? (s.h + s.bb) / s.pa : 0;
    const singles = s.h - s.double - s.triple - s.hr;
    const tb = singles + s.double * 2 + s.triple * 3 + s.hr * 4;
    const slg = s.ab > 0 ? tb / s.ab : 0;
    const ops = obp + slg;
    const woba = s.pa > 0
      ? (0.69 * s.bb + 0.89 * singles + 1.27 * s.double + 1.62 * s.triple + 2.10 * s.hr) / s.pa
      : 0;
    return { avg: avg, obp: obp, slg: slg, ops: ops, woba: woba, war: 0 };
  }

  function computePitcherMetrics(pt) {
    const s = pt.stats;
    const ip = s.outs / 3;
    const era = ip > 0 ? (s.er * 9) / ip : 0;
    const whip = ip > 0 ? (s.h + s.bb) / ip : 0;
    return { ip: ip, era: era, whip: whip, war: 0 };
  }

  GR.formatWar = function (val) {
    if (typeof val !== 'number' || isNaN(val)) return '0.0';
    return val.toFixed(1);
  };

  // シーズン全体（全6球団×143試合）を実行
  GR.runSeason = function (userAssignments, userBattingOrder, userBench, userTeamName) {
    const nextName = GR.createNameGenerator();
    const userTeam = compileTeam('user', userTeamName || '我が軍', '自軍', userAssignments, userBattingOrder, userBench, true);
    const rivals = GR.RIVAL_TEAMS.map((r) => generateRivalTeam(r, nextName));
    const allTeams = [userTeam].concat(rivals);

    const highlights = [];

    // 自作ドラ1選手（isMyPlayer）のシーズン軌跡トラッカー
    const myBat = userTeam.batters.find((b) => b.player && b.player.isMyPlayer) || null;
    const myPit = userTeam.pitchers.find((p) => p.player && p.player.isMyPlayer) || null;
    const myBenchPlayer = (!myBat && !myPit)
      ? ((userTeam.bench || []).find((p) => p && p.isMyPlayer) || null)
      : null;

    const myTrack = {
      firstHit: null,
      firstHr: null,
      moshashoCount: 0,
      multiHrGames: 0,
      curHitStreak: 0,
      maxHitStreak: 0,
      bestBatGame: null,
      firstApp: null,
      firstWin: null,
      firstHold: null,
      firstSave: null,
      tenKGames: 0,
      scorelessApps: 0,
      bestPitGame: null
    };

    const seasonTimeline = [];
    const CHECKPOINTS = {
      30:  { phase: '4月・開幕戦線',   label: '開幕ダッシュ' },
      72:  { phase: '6月・折り返し',   label: '前半戦終了' },
      108: { phase: '8月・勝負の夏場', label: '後半戦突入' },
      134: { phase: '9月・最終盤',     label: '優勝争い佳境!!' },
      143: { phase: '全143試合完了',   label: 'ペナント決着!!' }
    };

    // 6チーム総当たりラウンドロビン（5対戦相手 × 28試合 = 140試合 ＋ 3試合 = 143試合）
    const pairs = [
      [[0, 1], [2, 3], [4, 5]],
      [[0, 2], [1, 4], [3, 5]],
      [[0, 3], [1, 5], [2, 4]],
      [[0, 4], [1, 3], [2, 5]],
      [[0, 5], [1, 2], [3, 4]]
    ];

    for (let day = 1; day <= 143; day++) {
      const round = pairs[(day - 1) % 5];
      const flipHome = Math.floor((day - 1) / 5) % 2 === 1;
      for (let m = 0; m < 3; m++) {
        const aIdx = round[m][0];
        const bIdx = round[m][1];
        const home = flipHome ? allTeams[bIdx] : allTeams[aIdx];
        const away = flipHome ? allTeams[aIdx] : allTeams[bIdx];
        const isUserGame = home.isUser || away.isUser;
        const oppShort = home.isUser ? away.short : home.short;

        let bBefore = null;
        let pBefore = null;
        if (isUserGame) {
          if (myBat) {
            bBefore = {
              h: myBat.stats.h, hr: myBat.stats.hr, rbi: myBat.stats.rbi,
              sb: myBat.stats.sb, bb: myBat.stats.bb
            };
          }
          if (myPit) {
            pBefore = {
              g: myPit.stats.g, outs: myPit.stats.outs, er: myPit.stats.er,
              so: myPit.stats.so, w: myPit.stats.w, l: myPit.stats.l,
              hld: myPit.stats.hld, sv: myPit.stats.sv
            };
          }
        }

        simulateGame(home, away, day, highlights);

        if (isUserGame && bBefore && myBat) {
          const dH = myBat.stats.h - bBefore.h;
          const dHr = myBat.stats.hr - bBefore.hr;
          const dRbi = myBat.stats.rbi - bBefore.rbi;
          const dSb = myBat.stats.sb - bBefore.sb;
          if (dH > 0) {
            if (!myTrack.firstHit) myTrack.firstHit = { day: day, opp: oppShort };
            myTrack.curHitStreak += 1;
            if (myTrack.curHitStreak > myTrack.maxHitStreak) myTrack.maxHitStreak = myTrack.curHitStreak;
          } else {
            myTrack.curHitStreak = 0;
          }
          if (dHr > 0 && !myTrack.firstHr) myTrack.firstHr = { day: day, opp: oppShort };
          if (dH >= 3) myTrack.moshashoCount += 1;
          if (dHr >= 2) myTrack.multiHrGames += 1;
          const batScore = dHr * 4.5 + dH * 1.6 + dRbi * 1.2 + dSb * 1.4;
          if (batScore > 0 && (!myTrack.bestBatGame || batScore > myTrack.bestBatGame.score)) {
            myTrack.bestBatGame = { day: day, opp: oppShort, h: dH, hr: dHr, rbi: dRbi, sb: dSb, score: batScore };
          }
        }
        if (isUserGame && pBefore && myPit) {
          const dG = myPit.stats.g - pBefore.g;
          if (dG > 0) {
            const dOuts = myPit.stats.outs - pBefore.outs;
            const dEr = myPit.stats.er - pBefore.er;
            const dSo = myPit.stats.so - pBefore.so;
            const dW = myPit.stats.w - pBefore.w;
            const dHld = myPit.stats.hld - pBefore.hld;
            const dSv = myPit.stats.sv - pBefore.sv;
            if (!myTrack.firstApp) myTrack.firstApp = { day: day, opp: oppShort, er: dEr, outs: dOuts, so: dSo };
            if (dW > 0 && !myTrack.firstWin) myTrack.firstWin = { day: day, opp: oppShort };
            if (dHld > 0 && !myTrack.firstHold) myTrack.firstHold = { day: day, opp: oppShort };
            if (dSv > 0 && !myTrack.firstSave) myTrack.firstSave = { day: day, opp: oppShort };
            if (dSo >= 10) myTrack.tenKGames += 1;
            if (dEr === 0 && dOuts >= 3) myTrack.scorelessApps += 1;
            const pitScore = dOuts * 1.2 + dSo * 1.8 - dEr * 4.5 + (dW ? 6 : 0) + (dSv ? 5 : 0) + (dHld ? 4 : 0);
            if (!myTrack.bestPitGame || pitScore > myTrack.bestPitGame.score) {
              myTrack.bestPitGame = {
                day: day, opp: oppShort, outs: dOuts, er: dEr, so: dSo,
                w: dW, hld: dHld, sv: dSv, score: pitScore
              };
            }
          }
        }
      }

      if (CHECKPOINTS[day]) {
        const cp = CHECKPOINTS[day];
        const snap = allTeams.map((t) => {
          const dec = t.record.w + t.record.l;
          return {
            id: t.id, short: t.short, isUser: t.isUser,
            w: t.record.w, l: t.record.l, d: t.record.d,
            pct: dec > 0 ? t.record.w / dec : 0.5,
            diff: t.record.rs - t.record.ra
          };
        }).sort((a, b) => b.pct - a.pct || (b.w - a.w) || (b.diff - a.diff));
        const top = snap[0];
        const uIdx = snap.findIndex((x) => x.isUser);
        const uSnap = snap[uIdx];
        const rank = uIdx + 1;
        const gb = rank === 1 ? '首位' : ((((top.w - uSnap.w) + (uSnap.l - top.l)) / 2).toFixed(1) + '差');

        let myStatLine = '';
        if (myBat && myPit) {
          const bm = computeBatterMetrics(myBat);
          const pm = computePitcherMetrics(myPit);
          const isSp = GR.STARTER_SLOT_IDS.includes(myPit.assignedSlot);
          const isMr = myPit.assignedSlot === 'MR';
          const recStr = isSp ? (myPit.stats.w + '勝' + myPit.stats.l + '敗') : (isMr ? (myPit.stats.hld + 'H') : (myPit.stats.sv + 'S'));
          myStatLine = myBat.player.name + '【二刀流】：打率 ' + formatAvg(bm.avg) + '・' + myBat.stats.hr + '本 ／ 防御率 ' + pm.era.toFixed(2) + '・' + recStr;
        } else if (myBat) {
          const bm = computeBatterMetrics(myBat);
          myStatLine = myBat.player.name + '：打率 ' + formatAvg(bm.avg) + ' / ' + myBat.stats.hr + '本 / ' + myBat.stats.rbi + '打点';
        } else if (myPit) {
          const pm = computePitcherMetrics(myPit);
          const isSp = GR.STARTER_SLOT_IDS.includes(myPit.assignedSlot);
          const isMr = myPit.assignedSlot === 'MR';
          const recStr = isSp ? (myPit.stats.w + '勝' + myPit.stats.l + '敗') : (isMr ? (myPit.stats.hld + 'H') : (myPit.stats.sv + 'S'));
          myStatLine = myPit.player.name + '：防御率 ' + pm.era.toFixed(2) + ' / ' + recStr + ' / ' + myPit.stats.so + 'K';
        } else if (myBenchPlayer) {
          myStatLine = myBenchPlayer.name + '：一軍ベンチからチームを鼓舞！';
        }

        let comment = '';
        if (day === 143) {
          comment = rank === 1 ? '堂々のリーグ優勝達成!!' : (rank <= 3 ? rank + '位フィニッシュ！CS進出決定!!' : rank + '位で全143試合を終了');
        } else if (rank === 1) {
          comment = '首位快走！ペナントの主導権を握る';
        } else if (rank <= 3) {
          comment = 'Aクラス圏内で首位' + top.short + 'を猛追（' + gb + '）';
        } else {
          comment = '苦しい展開も巻き返しを狙う（' + rank + '位・' + gb + '）';
        }

        seasonTimeline.push({
          day: day,
          phase: cp.phase,
          label: cp.label,
          rank: rank,
          w: uSnap.w,
          l: uSnap.l,
          d: uSnap.d,
          gb: gb,
          leaderShort: top.short,
          myStatLine: myStatLine,
          comment: comment
        });
      }
    }

    // 順位表の作成
    const standings = allTeams.map((t) => {
      const gamesDecided = t.record.w + t.record.l;
      const pct = gamesDecided > 0 ? t.record.w / gamesDecided : 0.5;
      return {
        id: t.id,
        name: t.name,
        short: t.short,
        isUser: t.isUser,
        w: t.record.w,
        l: t.record.l,
        d: t.record.d,
        pct: pct,
        rs: t.record.rs,
        ra: t.record.ra
      };
    }).sort((a, b) => b.pct - a.pct || (b.w - a.w) || ((b.rs - b.ra) - (a.rs - a.ra)));

    const leader = standings[0];
    standings.forEach((s, idx) => {
      s.rank = idx + 1;
      s.gb = idx === 0 ? '-' : (((leader.w - s.w) + (s.l - leader.l)) / 2).toFixed(1);
    });

    const userStanding = standings.find((s) => s.isUser);

    // リーグ全選手からタイトル集計（先発3本柱×6球団＋中継ぎ×6＋抑え×6）
    const allBatters = [];
    const allSps = [];
    const allMrs = [];
    const allRps = [];
    allTeams.forEach((t) => {
      t.batters.forEach((b) => {
        b.metrics = computeBatterMetrics(b);
        b.teamId = t.id;
        b.teamShort = t.short;
        b.titles = [];
        allBatters.push(b);
      });
      t.sps.forEach((spObj) => {
        spObj.metrics = computePitcherMetrics(spObj);
        spObj.teamId = t.id;
        spObj.teamShort = t.short;
        spObj.titles = [];
        allSps.push(spObj);
      });
      t.mr.metrics = computePitcherMetrics(t.mr);
      t.mr.teamId = t.id;
      t.mr.teamShort = t.short;
      t.mr.titles = [];
      allMrs.push(t.mr);

      t.rp.metrics = computePitcherMetrics(t.rp);
      t.rp.teamId = t.id;
      t.rp.teamShort = t.short;
      t.rp.titles = [];
      allRps.push(t.rp);
    });

    // リーグ全体の基準値から全野手・全投手のWAR（Wins Above Replacement）を算出
    const totalPa = allBatters.reduce((sum, b) => sum + b.stats.pa, 0);
    const lgWoba = totalPa > 0
      ? allBatters.reduce((sum, b) => sum + b.metrics.woba * b.stats.pa, 0) / totalPa
      : 0.305;
    const POS_WAR_ADJ = {
      C: 8.0, SS: 6.0, CF: 2.5, '2B': 2.0, '3B': 1.5,
      RF: -3.5, LF: -5.0, '1B': -8.5, DH: -11.5
    };
    allBatters.forEach((b) => {
      const s = b.stats;
      const paScale = s.pa / 560;
      const batRuns = ((b.metrics.woba - lgWoba) / 1.34) * s.pa;
      const bsrRuns = GR.clamp(s.sb * 0.16 - s.cs * 0.36, -6, 9);
      const posRuns = (POS_WAR_ADJ[b.assignedSlot] || 0) * paScale;
      // 守備貢献は現実のGG最強級でも約+1.2 WAR以内に収まるようキャップ
      const fldRuns = b.assignedSlot === 'DH'
        ? 0
        : GR.clamp(((b.effField || 74) - 74) * 0.14, -10, 12) * paScale;
      const repRuns = 14.5 * paScale;
      const rawWar = (batRuns + bsrRuns + posRuns + fldRuns + repRuns) / 10.5;
      b.metrics.war = Math.round(GR.clamp(rawWar, -3.5, 10.8) * 10) / 10;
    });

    const allPitchers = allSps.concat(allMrs, allRps);
    const totalIp = allPitchers.reduce((sum, p) => sum + p.metrics.ip, 0);
    const totalEr = allPitchers.reduce((sum, p) => sum + p.stats.er, 0);
    const totalHr = allPitchers.reduce((sum, p) => sum + p.stats.hr, 0);
    const totalBb = allPitchers.reduce((sum, p) => sum + p.stats.bb, 0);
    const totalSo = allPitchers.reduce((sum, p) => sum + p.stats.so, 0);
    const lgEra = totalIp > 0 ? (totalEr * 9) / totalIp : 3.40;
    const lgFipRaw = totalIp > 0 ? (13 * totalHr + 3 * totalBb - 2 * totalSo) / totalIp : 0;
    const fipConst = lgEra - lgFipRaw;

    const allBatterPlayerIds = new Set(allBatters.map((b) => b.player && b.player.id).filter(Boolean));
    allPitchers.forEach((p) => {
      const ip = p.metrics.ip;
      if (ip <= 0) {
        p.metrics.war = 0;
        return;
      }
      const isSp = GR.STARTER_SLOT_IDS.includes(p.assignedSlot);
      const isMr = p.assignedSlot === 'MR';
      const fip = ((13 * p.stats.hr + 3 * p.stats.bb - 2 * p.stats.so) / ip) + fipConst;
      const effRa9 = p.metrics.era * 0.70 + fip * 0.30;
      // 先発エース(ERA1.8/170回)が野手MVP級(6〜8 WAR)と釣り合うスケールへ調整
      const repRa9 = lgEra + (isSp ? 1.55 : 1.05);
      const lev = isSp ? 1.25 : (isMr ? 1.15 : 1.30);
      const runsSaved = ((repRa9 - effRa9) / 9) * ip * lev;
      // 二刀流LEGENDが投手専任の場合のみ存在感ボーナスを加算（DH同時起用時は実測の打撃WARが別途つくため重複加算しない）
      const isDualActive = !!(p.player && allBatterPlayerIds.has(p.player.id));
      const twoWayBonus = (!isDualActive && p.player && p.player.twoWay && p.player.talentRarity === 'legend') ? 1.8 : 0;
      p.metrics.war = Math.round(GR.clamp(runsSaved / 9.2 + twoWayBonus, -3.0, 10.5) * 10) / 10;
    });

    function crown(list, scoreFn, titleName) {
      const sorted = list.slice().sort((a, b) => scoreFn(b) - scoreFn(a));
      if (sorted[0]) {
        sorted[0].titles.push(titleName);
        return sorted[0];
      }
      return null;
    }

    const titleAvg = crown(allBatters, (b) => b.metrics.avg, '首位打者');
    const titleHr  = crown(allBatters, (b) => b.stats.hr, '本塁打王');
    const titleRbi = crown(allBatters, (b) => b.stats.rbi, '打点王');
    const titleSb  = crown(allBatters, (b) => b.stats.sb, '盗塁王');
    const titleEra = crown(allSps, (p) => -p.metrics.era, '最優秀防御率');
    const titleW   = crown(allSps, (p) => p.stats.w, '最多勝');
    const titleK   = crown(allSps, (p) => p.stats.so, '最多奪三振');
    const titleHld = crown(allMrs, (p) => p.stats.hld, '最優秀中継ぎ');
    const titleSv  = crown(allRps, (p) => p.stats.sv, '最多セーブ');

    // 三冠王チェック
    allBatters.forEach((b) => {
      if (b.titles.includes('首位打者') && b.titles.includes('本塁打王') && b.titles.includes('打点王')) {
        b.titles.unshift('三冠王');
      }
    });

    // シーズンMVP（優勝チーム or 圧倒的成績の選手／二刀流同時起用は投打合算評価）
    const pitchScoreByPid = {};
    allPitchers.forEach((p) => {
      if (!p.player) return;
      const isSp = GR.STARTER_SLOT_IDS.includes(p.assignedSlot);
      const pScore = isSp
        ? ((4.5 - p.metrics.era) * 38 + p.stats.w * 4.2 + p.stats.so * 0.28)
        : ((4.0 - p.metrics.era) * 28 + (p.stats.sv || 0) * 2.2 + (p.stats.hld || 0) * 1.8 + p.stats.so * 0.25);
      pitchScoreByPid[p.player.id] = Math.max(0, pScore);
    });
    const mvpCandidates = allBatters.map((b) => {
      const dualBonus = (b.player && pitchScoreByPid[b.player.id]) ? pitchScoreByPid[b.player.id] * 0.58 : 0;
      return {
        ref: b,
        score: b.metrics.ops * 100 + b.stats.hr * 1.1 + b.stats.rbi * 0.4 + dualBonus + (b.teamId === leader.id ? 25 : 0)
      };
    }).concat(allSps.map((p) => ({
      ref: p,
      score: (4.5 - p.metrics.era) * 38 + p.stats.w * 4.2 + p.stats.so * 0.28 + (p.teamId === leader.id ? 25 : 0)
    }))).sort((a, b) => b.score - a.score);

    const mvpWinner = mvpCandidates[0] ? mvpCandidates[0].ref : null;
    if (mvpWinner) mvpWinner.titles.unshift('MVP');

    // チーム総合スコアとランク
    const userTitlesCount =
      userTeam.batters.reduce((s, b) => s + b.titles.length, 0) +
      userTeam.pitchers.reduce((s, p) => s + p.titles.length, 0);
    const teamScore = Math.round(
      userStanding.w * 10 +
      (7 - userStanding.rank) * 45 +
      userTitlesCount * 40 +
      Math.max(0, userStanding.rs - userStanding.ra) * 0.4
    );

    let teamGrade = 'C';
    if (userStanding.rank === 1 && userStanding.w >= 95) teamGrade = 'SSS';
    else if (userStanding.rank === 1 && userStanding.w >= 86) teamGrade = 'SS';
    else if (userStanding.rank === 1) teamGrade = 'S';
    else if (userStanding.rank === 2) teamGrade = 'A';
    else if (userStanding.rank === 3) teamGrade = 'B';
    else if (userStanding.rank <= 5) teamGrade = 'C';
    else teamGrade = 'D';

    // スポーツ新聞風の号外見出しを自動生成
    const headline = buildNewspaperHeadline(userStanding, userTeam);

    // ハイライトを優先度順に最大3件選出（重複イベントを避けて多様に）
    const uniqueHighlights = [];
    const sortedHl = highlights.sort((a, b) => b.priority - a.priority || Math.random() - 0.5);
    for (let i = 0; i < sortedHl.length && uniqueHighlights.length < 3; i++) {
      if (!uniqueHighlights.includes(sortedHl[i].text)) {
        uniqueHighlights.push(sortedHl[i].text);
      }
    }
    if (uniqueHighlights.length === 0) {
      uniqueHighlights.push('全143試合を戦い抜き、' + userStanding.w + '勝' + userStanding.l + '敗（' + userStanding.rank + '位）でシーズン終了。');
    }

    // 自作ドラ1選手のシーズン特集レポート＆ストーリー生成
    const myPlayerReport = buildMyPlayerReport(
      myBat, myPit, myBenchPlayer, userTeam, userStanding, myTrack, highlights
    );

    return {
      standings: standings,
      userStanding: userStanding,
      userTeam: userTeam,
      allTeams: allTeams,
      leagueTitles: {
        avg: titleAvg, hr: titleHr, rbi: titleRbi, sb: titleSb,
        era: titleEra, w: titleW, k: titleK, hld: titleHld, sv: titleSv, mvp: mvpWinner
      },
      myPlayerReport: myPlayerReport,
      seasonTimeline: seasonTimeline,
      teamGrade: teamGrade,
      teamScore: teamScore,
      headline: headline,
      highlights: uniqueHighlights
    };
  };

  function buildMyPlayerReport(myBat, myPit, myBenchPlayer, userTeam, standing, track, highlights) {
    const raw = (myBat && myBat.player) || (myPit && myPit.player) || myBenchPlayer || null;
    if (!raw) return null;

    const name = raw.name;
    const talentLabel = raw.talentName ? '「' + raw.talentName + '」' : 'ドラフト1位の誇り';
    const titles = []
      .concat(myBat ? myBat.titles : [])
      .concat(myPit ? myPit.titles : []);
    const uniqueTitles = Array.from(new Set(titles));

    let verdictBadge = 'ルーキーイヤー完走';
    let catchcopy = 'プロ1年目の全143試合を戦い抜いたドラフト1位！';
    const chapters = [];

    // チーム最終順位に応じた締めのフレーズ
    const teamFinishText =
      standing.rank === 1
        ? userTeam.name + 'のリーグ制覇（' + standing.w + '勝' + standing.l + '敗）の原動力となり、最高の形でプロ1年目を締めくくった。'
        : (standing.rank <= 3
            ? userTeam.name + 'を' + standing.rank + '位・Aクラスへ導き、クライマックスシリーズという大舞台へ駒を進めた。'
            : 'チームは' + standing.rank + '位（' + standing.w + '勝' + standing.l + '敗）と悔しい結果に終わったものの、確かな手応えを胸に来季の逆襲を誓った。');

    const combinedWar = (myBat && myPit)
      ? Math.round((myBat.metrics.war + myPit.metrics.war) * 10) / 10
      : (myBat ? myBat.metrics.war : (myPit ? myPit.metrics.war : 0));

    if (myBat && myPit) {
      const bs = myBat.stats;
      const bm = myBat.metrics;
      const ps = myPit.stats;
      const pm = myPit.metrics;
      const avgStr = formatAvg(bm.avg);
      const isSp = GR.STARTER_SLOT_IDS.includes(myPit.assignedSlot);
      const isMr = myPit.assignedSlot === 'MR';
      const pitRoleWord = isSp ? '先発ローテーション' : (isMr ? 'セットアッパー' : '守護神');
      const recLine = isSp
        ? (ps.w + '勝' + ps.l + '敗')
        : (isMr ? (ps.hld + 'ホールド') : (ps.sv + 'セーブ'));

      if (combinedWar >= 8.5 || (bs.hr >= 30 && (ps.w >= 10 || pm.era <= 2.60)) || uniqueTitles.includes('MVP')) {
        verdictBadge = '球史を塗り替える二刀流無双!!';
        catchcopy = '打率' + avgStr + '・' + bs.hr + '本 ＆ 防御率' + pm.era.toFixed(2) + '・' + recLine + '！前人未到のリアル二刀流で球界を席巻';
      } else if (combinedWar >= 4.5 || bs.hr >= 20 || pm.era <= 3.30) {
        verdictBadge = '圧巻のリアル二刀流';
        catchcopy = myBat.order + '番DHと' + pitRoleWord + 'を兼任し、投打両面でチームを牽引！';
      } else {
        verdictBadge = '二刀流フルシーズン完走';
        catchcopy = 'DHと投手の二役を143試合戦い抜き、唯一無二の存在感を示した1年目。';
      }

      // 第1章：開幕
      let ch1 = talentLabel + 'を背負い、開幕から' + myBat.order + '番・DHと' + pitRoleWord + '（' + myPit.assignedLabel + '）のリアル二刀流で出場。';
      if (track.firstHr && track.firstWin && isSp) {
        ch1 += '第' + track.firstHr.day + '戦（対' + track.firstHr.opp + '）で豪快なプロ1号を放ち、第' + track.firstWin.day + '戦（対' + track.firstWin.opp + '）では投げてプロ初勝利を挙げるなど、投打両面で強烈なインパクトを残した。';
      } else if (track.firstHit && track.firstApp) {
        ch1 += '打っては第' + track.firstHit.day + '戦でプロ初安打、投げては第' + track.firstApp.day + '戦で初登板を果たし、球界の常識を覆す船出となった。';
      } else {
        ch1 += 'バットとマウンドの双方でチームの柱となり、観客の視線を釘付けにした。';
      }
      chapters.push({ phase: '開幕', title: '常識を覆すリアル二刀流デビュー', body: ch1 });

      // 第2章：激闘
      const midParts = [];
      if (track.bestBatGame) {
        const bg = track.bestBatGame;
        const feat = bg.hr >= 2 ? (bg.hr + '本塁打・' + bg.rbi + '打点') : (bg.h + '安打' + (bg.hr === 1 ? '・1本塁打' : '') + (bg.rbi > 0 ? '・' + bg.rbi + '打点' : ''));
        midParts.push('打席では第' + bg.day + '戦（対' + bg.opp + '）で' + feat + 'の大爆発。');
      }
      if (track.bestPitGame) {
        const bp = track.bestPitGame;
        const ipTxt = (bp.outs / 3).toFixed(1).replace(/\.0$/, '') + '回';
        const erTxt = bp.er === 0 ? '無失点' : bp.er + '失点';
        midParts.push('マウンドでも第' + bp.day + '戦（対' + bp.opp + '）で' + ipTxt + erTxt + '・' + bp.so + '奪三振の快投を披露し、まさに一人で二役以上の輝きを放った。');
      }
      if (midParts.length === 0) {
        midParts.push('年間' + bs.h + '安打・' + bs.hr + '本塁打を放ちながら、マウンドでも' + ps.g + '試合・' + ps.so + '奪三振と獅子奮迅の活躍を見せた。');
      }
      chapters.push({ phase: '激闘', title: '投打で躍動した143試合', body: midParts.join('') });

      // 第3章：決着
      let ch3 = '最終成績は【打】打率' + avgStr + '・' + bs.hr + '本・' + bs.rbi + '打点（OPS ' + bm.ops.toFixed(3) + '）、【投】防御率' + pm.era.toFixed(2) + '・' + recLine + '・' + ps.so + '奪三振（合算WAR ' + GR.formatWar(combinedWar) + '）。';
      if (uniqueTitles.length > 0) {
        ch3 += '堂々の【' + uniqueTitles.join('・') + '】に輝き、';
      }
      ch3 += teamFinishText;
      chapters.push({ phase: '決着', title: '伝説の二刀流ルーキーイヤー', body: ch3 });
    } else if (myBat) {
      const s = myBat.stats;
      const m = myBat.metrics;
      const avgStr = formatAvg(m.avg);
      const isTriple = uniqueTitles.includes('三冠王');
      const isMvp = uniqueTitles.includes('MVP');
      const is3030 = m.avg >= 0.300 && s.hr >= 30 && s.sb >= 30;

      if (isTriple) {
        verdictBadge = '伝説の三冠王!!';
        catchcopy = '打率' + avgStr + '・' + s.hr + '本・' + s.rbi + '打点！球史に刻まれる不滅のルーキーイヤー';
      } else if (is3030) {
        verdictBadge = 'トリプルスリー達成!!';
        catchcopy = '打率' + avgStr + '・' + s.hr + '本・' + s.sb + '盗塁！走攻守すべてで球界を席巻';
      } else if (isMvp || uniqueTitles.length >= 2) {
        verdictBadge = '球界を支配した怪物';
        catchcopy = uniqueTitles.join('・') + 'を獲得！1年目からリーグの主役に君臨';
      } else if (m.avg >= 0.310 || s.hr >= 32 || m.ops >= 0.920 || uniqueTitles.length >= 1) {
        verdictBadge = '新人王級の大躍進';
        catchcopy = myBat.order + '番・' + myBat.assignedLabel + 'として打線を牽引した球界の新スター！';
      } else if (m.avg >= 0.265 || s.hr >= 18 || s.sb >= 20 || m.war >= 2.5) {
        verdictBadge = 'レギュラー定着';
        catchcopy = '開幕から' + myBat.order + '番打者として堂々の一軍定着を果たした！';
      } else if (m.avg >= 0.225 || s.hr >= 10 || m.war >= 0.8) {
        verdictBadge = '試練の1年目';
        catchcopy = 'プロの壁に挑み続けた143試合。悔しさと手応えを噛み締めたルーキーイヤー。';
      } else {
        verdictBadge = 'プロの厳しい洗礼';
        catchcopy = '打率' + avgStr + '（WAR ' + GR.formatWar(m.war) + '）。ドラ1の重圧と一軍の厚い壁を痛感したほろ苦い1年目。';
      }

      // 第1章：開幕
      let ch1 = talentLabel + 'を背負い、開幕から' + myBat.order + '番・' + myBat.assignedLabel + 'としてスタメン出場。';
      if (track.firstHit && track.firstHr) {
        ch1 += '第' + track.firstHit.day + '戦（対' + track.firstHit.opp + '）で待望のプロ初安打を放つと、第' + track.firstHr.day + '戦（対' + track.firstHr.opp + '）では鮮やかなプロ第1号アーチを描き、ファンの心を鷲掴みにした。';
      } else if (track.firstHit) {
        ch1 += '第' + track.firstHit.day + '戦（対' + track.firstHit.opp + '）でプロ初安打を記録し、一歩ずつプロの舞台に順応していった。';
      } else {
        ch1 += '厳しいプロの投球に立ち向かいながら、全力プレーでチームに食らいついた。';
      }
      chapters.push({ phase: '開幕', title: 'プロ初舞台と鮮烈な船出', body: ch1 });

      // 第2章：激闘
      const midParts = [];
      if (track.bestBatGame) {
        const bg = track.bestBatGame;
        const feat = bg.hr >= 2
          ? bg.hr + '本塁打・' + bg.rbi + '打点の大暴れ'
          : (bg.hr === 1
              ? bg.h + '安打・1本塁打・' + bg.rbi + '打点の活躍'
              : bg.h + '安打' + (bg.rbi > 0 ? '・' + bg.rbi + '打点' : '') + (bg.sb > 0 ? '・' + bg.sb + '盗塁' : '') + 'の躍動');
        midParts.push('シーズン最高の輝きを放ったのは第' + bg.day + '戦（対' + bg.opp + '）での' + feat + '。');
      }
      if (track.moshashoCount >= 5 || track.maxHitStreak >= 8) {
        const streakTxt = track.maxHitStreak >= 8 ? '最長' + track.maxHitStreak + '試合連続安打' : '';
        const moshaTxt = track.moshashoCount >= 5 ? '年間' + track.moshashoCount + '度の猛打賞' : '';
        const joined = [moshaTxt, streakTxt].filter(Boolean).join('と');
        midParts.push(joined + 'をマークし、相手バッテリーにとって最大の脅威となった。');
      }
      if (track.multiHrGames >= 2) {
        midParts.push('1試合マルチ本塁打も' + track.multiHrGames + '度記録するなど、スタンドを沸かせ続けた。');
      }
      const myHighlight = highlights.find((h) => h.text.includes(name) && (h.text.includes('サヨナラ') || h.text.includes('グランドスラム') || h.text.includes('3発')));
      if (myHighlight) {
        midParts.push('さらに「' + myHighlight.text + '」と、記憶に刻まれる名場面も演出。');
      }
      if (midParts.length === 0) {
        midParts.push('長いペナントの中で好不調の波と戦いながら、' + s.h + '安打・' + s.rbi + '打点を積み上げて打線を支えた。');
      }
      chapters.push({ phase: '激闘', title: '143試合のハイライト', body: midParts.join('') });

      // 第3章：決着
      let ch3 = '最終成績は打率' + avgStr + '、' + s.hr + '本塁打、' + s.rbi + '打点、' + s.sb + '盗塁、OPS ' + m.ops.toFixed(3) + '（WAR ' + GR.formatWar(m.war) + '）。';
      if (uniqueTitles.length > 0) {
        ch3 += '堂々の【' + uniqueTitles.join('・') + '】に輝き、';
      } else if (m.war < 0.8) {
        ch3 += 'ほろ苦い数字が並んだものの、';
      }
      ch3 += teamFinishText;
      chapters.push({ phase: '決着', title: '1年目の到達点', body: ch3 });
    } else if (myPit) {
      const s = myPit.stats;
      const m = myPit.metrics;
      const isSp = GR.STARTER_SLOT_IDS.includes(myPit.assignedSlot);
      const isMr = myPit.assignedSlot === 'MR';
      const roleWord = isSp ? '先発ローテーション' : (isMr ? '勝利の方程式・中継ぎ' : '絶対的守護神');
      const k9 = m.ip > 0 ? ((s.so * 9) / m.ip).toFixed(2) : '0.00';

      if (uniqueTitles.includes('MVP') || uniqueTitles.length >= 2) {
        verdictBadge = '球界制圧の大エース';
        catchcopy = '防御率' + m.era.toFixed(2) + '・' + uniqueTitles.join('・') + '！伝説のルーキーイヤー';
      } else if (m.era <= 2.40 || s.w >= 14 || s.hld >= 28 || s.sv >= 32 || uniqueTitles.length >= 1) {
        verdictBadge = '新人王級の快投';
        catchcopy = roleWord + 'として防御率' + m.era.toFixed(2) + 'の圧巻ピッチング！';
      } else if (m.era <= 3.60 || s.w >= 9 || s.hld >= 18 || s.sv >= 20 || m.war >= 1.5) {
        verdictBadge = '投手陣の柱に定着';
        catchcopy = roleWord + 'でシーズンを完走し、チームを支え抜いた！';
      } else if (m.era <= 4.35 || m.war >= 0.2) {
        verdictBadge = '試練のマウンド';
        catchcopy = '強打者たちと真っ向勝負した1年間。悔しさを糧にさらなる飛躍へ。';
      } else {
        verdictBadge = 'プロの厳しい洗礼';
        catchcopy = '防御率' + m.era.toFixed(2) + '（WAR ' + GR.formatWar(m.war) + '）。一軍打線の容赦ない洗礼を浴びたほろ苦い1年目。';
      }

      // 第1章：開幕
      let ch1 = talentLabel + 'を胸に、' + roleWord + '（' + myPit.assignedLabel + '）として開幕一軍スタート。';
      if (track.firstWin && isSp) {
        ch1 += '第' + track.firstWin.day + '戦（対' + track.firstWin.opp + '）で記念すべきプロ初勝利を挙げ、首脳陣の期待に即座に応えた。';
      } else if (track.firstHold && isMr) {
        ch1 += '第' + track.firstHold.day + '戦（対' + track.firstHold.opp + '）でプロ初ホールドを記録し、終盤の橋渡し役として信頼を掴んだ。';
      } else if (track.firstSave && !isSp && !isMr) {
        ch1 += '第' + track.firstSave.day + '戦（対' + track.firstSave.opp + '）でプロ初セーブをマークし、9回のマウンドを託される存在となった。';
      } else if (track.firstApp) {
        ch1 += '第' + track.firstApp.day + '戦（対' + track.firstApp.opp + '）でプロ初登板を果たし、強打者ひしめく一軍の舞台へ踏み出した。';
      }
      chapters.push({ phase: '開幕', title: '一軍マウンドへの第一歩', body: ch1 });

      // 第2章：激闘
      const midParts = [];
      if (track.bestPitGame) {
        const bp = track.bestPitGame;
        const ipTxt = (bp.outs / 3).toFixed(1).replace(/\.0$/, '') + '回';
        const erTxt = bp.er === 0 ? '無失点' : bp.er + '失点';
        midParts.push('白眉となったのは第' + bp.day + '戦（対' + bp.opp + '）での' + ipTxt + erTxt + '・' + bp.so + '奪三振の熱投。');
      }
      if (track.tenKGames >= 1) {
        midParts.push('1試合2桁奪三振をシーズン' + track.tenKGames + '度達成し、奪三振率 ' + k9 + ' の剛球で打者を圧倒。');
      } else if (track.scorelessApps >= 12) {
        midParts.push('年間' + track.scorelessApps + '試合で無失点投球を披露し、安定感抜群の投球でブルペンを支え続けた。');
      }
      if (midParts.length === 0) {
        midParts.push('全' + s.g + '試合のマウンドに上がり、計' + m.ip.toFixed(1) + '回・' + s.so + '奪三振を投げ抜いた。');
      }
      chapters.push({ phase: '激闘', title: '気迫のピッチング', body: midParts.join('') });

      // 第3章：決着
      const recLine = isSp
        ? (s.w + '勝' + s.l + '敗')
        : (isMr ? (s.hld + 'ホールド') : (s.sv + 'セーブ'));
      let ch3 = '最終成績は' + s.g + '試合登板、防御率' + m.era.toFixed(2) + '、' + recLine + '、' + s.so + '奪三振（WHIP ' + m.whip.toFixed(2) + '）。';
      if (uniqueTitles.length > 0) {
        ch3 += '見事【' + uniqueTitles.join('・') + '】のタイトルを獲得し、';
      }
      ch3 += teamFinishText;
      chapters.push({ phase: '決着', title: '1年目の到達点', body: ch3 });
    } else {
      // ベンチ配置だった場合
      verdictBadge = '一軍ベンチで研鑽';
      catchcopy = 'スタメンの座を虎視眈々と狙いながら、ベンチからチームを支え続けた1年目。';
      chapters.push(
        { phase: '開幕', title: 'プロの世界への第一歩', body: talentLabel + 'を秘めたドラフト1位として開幕一軍ベンチ入り。先輩たちのプレーを間近で吸収した。' },
        { phase: '激闘', title: '虎視眈々と狙う定位置', body: '試合前の特打・投げ込みで着実に実力を磨き、総合力 ' + GR.playerOverall(raw) + ' まで成長を遂げた。' },
        { phase: '決着', title: '来季のスタメン奪取へ', body: '今シーズンの経験を糧に、来季こそレギュラー奪取を誓う。' + teamFinishText }
      );
    }

    return {
      player: raw,
      batterObj: myBat,
      pitcherObj: myPit,
      isTwoWayActive: !!(myBat && myPit),
      combinedWar: combinedWar,
      inBench: !myBat && !myPit,
      titles: uniqueTitles,
      verdictBadge: verdictBadge,
      catchcopy: catchcopy,
      extra: {
        moshashoCount: track.moshashoCount,
        multiHrGames: track.multiHrGames,
        maxHitStreak: track.maxHitStreak,
        tenKGames: track.tenKGames,
        scorelessApps: track.scorelessApps
      },
      chapters: chapters
    };
  }

  function buildNewspaperHeadline(standing, userTeam) {
    // ユーザーチーム内の目玉選手を探す
    const tripleCrown = userTeam.batters.find((b) => b.titles.includes('三冠王'));
    const monsterHr = userTeam.batters.slice().sort((a, b) => b.stats.hr - a.stats.hr)[0];
    const monsterAvg = userTeam.batters.slice().sort((a, b) => b.metrics.avg - a.metrics.avg)[0];
    const sp = userTeam.sp;

    // 二刀流同時起用の歴史的シーズン見出し
    const dualBat = userTeam.batters.find((b) => b.player && GR.isLegendTwoWay(b.player));
    const dualPit = dualBat ? userTeam.pitchers.find((p) => p.player && p.player.id === dualBat.player.id) : null;
    if (dualBat && dualPit && dualBat.stats.hr >= 25 && (dualPit.stats.w >= 10 || dualPit.metrics.era <= 2.80)) {
      const pitHeadlineStat = GR.STARTER_SLOT_IDS.includes(dualPit.assignedSlot)
        ? (dualPit.stats.w + '勝')
        : ('防御率' + dualPit.metrics.era.toFixed(2));
      return '異次元の二刀流！' + dualBat.player.name + '、' + dualBat.stats.hr + '本塁打＆' + pitHeadlineStat + 'の歴史的快挙！';
    }

    if (tripleCrown && standing.rank === 1) {
      return tripleCrown.player.name + '、異次元の三冠王で完全優勝！';
    }
    if (tripleCrown) {
      return '歴史的快挙！' + tripleCrown.player.name + 'が圧巻の三冠王！';
    }
    if (monsterHr && monsterHr.stats.hr >= 55) {
      return monsterHr.player.name + '、衝撃の' + monsterHr.stats.hr + '本塁打！';
    }
    if (sp.metrics.era <= 1.45 && sp.stats.w >= 14) {
      return '鉄腕' + sp.player.name + '、防御率' + sp.metrics.era.toFixed(2) + 'で球界制圧！';
    }
    if (monsterAvg && monsterAvg.metrics.avg >= 0.390) {
      return '安打の鬼！' + monsterAvg.player.name + 'が打率' + formatAvg(monsterAvg.metrics.avg) + '！';
    }
    if (standing.rank === 1 && standing.w >= 92) {
      return '黄金時代到来！' + standing.w + '勝のぶっちぎりV！';
    }
    if (standing.rank === 1) {
      return '激闘を制しリーグ制覇！堂々のペナント奪取';
    }
    if (standing.rank <= 3) {
      return 'Aクラス死守の' + standing.rank + '位、頂点まであと一歩';
    }
    return '苦戦の' + standing.rank + '位フィニッシュ、来季の巻き返し誓う';
  }

  function formatAvg(v) {
    if (v >= 1) return v.toFixed(3);
    return v.toFixed(3).replace(/^0/, '');
  }
  GR.formatAvg = formatAvg;
})(window);
