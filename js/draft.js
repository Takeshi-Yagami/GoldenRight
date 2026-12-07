// GoldenRight 自由ドラフト生成ロジック（計17名＝スタメン14＋ベンチ3／全ポジション横断）
(function (global) {
  'use strict';

  const GR = (global.GR = global.GR || {});

  GR.ROSTER_TOTAL = 17; // マイ選手(ドラフト1位:1名) ＋ 以降ドラフト16名 ＝ 計17名（野手9＋投手5＋ベンチ3）
  GR.DRAFT_REMAINING = 16;

  // =========================================================
  // ドラフトにまれに出現する有名選手プール（全12ポジション・52名）
  // 特徴的なステータス傾向を反映（二刀流なし・自作選手と名前被り厳禁）
  // =========================================================
  const FAMOUS_DRAFT_POOL = [
    // --- 捕手 (C) ---
    { id: 'nomura_katsuya',    name: '野村 克也',     pos: 'C',  growth: 'A', tags: ['CLUTCH', 'SLUGGER'], traits: ['POWER_HIT', 'CHANCE_UP'], meet: 78, power: 88, speed: 46, field: 84, subtitle: 'ID野球の頭脳' },
    { id: 'furuta_atsuya',     name: '古田 敦也',     pos: 'C',  growth: 'A', tags: ['DEFENSE', 'CONTACT'], traits: ['AVG_HIT'],               meet: 85, power: 72, speed: 60, field: 95, subtitle: '頭脳派司令塔' },
    { id: 'abe_shinnosuke',    name: '阿部 慎之助',   pos: 'C',  growth: 'A', tags: ['SLUGGER', 'CLUTCH'], traits: ['POWER_HIT'],              meet: 80, power: 88, speed: 50, field: 78, subtitle: '打てる最強捕手' },
    { id: 'kai_takuya',        name: '甲斐 拓也',     pos: 'C',  growth: 'B', tags: ['DEFENSE'],           traits: ['CHANCE_UP'],              meet: 64, power: 68, speed: 62, field: 96, subtitle: '甲斐キャノン' },

    // --- 一塁手 (1B) ---
    { id: 'oh_sadaharu',       name: '王 貞治',       pos: '1B', growth: 'S', tags: ['SLUGGER', 'CLUTCH'], traits: ['ARCHIST'],                meet: 84, power: 96, speed: 54, field: 78, subtitle: '世界のホームラン王' },
    { id: 'ochiai_hiromitsu',  name: '落合 博満',     pos: '1B', growth: 'S', tags: ['CONTACT', 'SLUGGER'], traits: ['HIT_MACHINE'],           meet: 92, power: 90, speed: 56, field: 72, subtitle: 'オレ流・三冠王' },
    { id: 'randy_bass',        name: 'ランディ・バース', pos: '1B', growth: 'A', tags: ['CONTACT', 'SLUGGER'], traits: ['AVG_HIT', 'POWER_HIT'], meet: 92, power: 91, speed: 52, field: 68, subtitle: '最強助っ人' },
    { id: 'freddie_freeman',   name: 'フレディ・フリーマン', pos: '1B', growth: 'A', tags: ['CONTACT', 'CLUTCH'], traits: ['AVG_HIT', 'CHANCE_UP'], meet: 89, power: 82, speed: 68, field: 80, subtitle: 'クラッチの安打職人' },

    // --- 二塁手 (2B) ---
    { id: 'yamada_tetsuto',    name: '山田 哲人',     pos: '2B', growth: 'S', tags: ['SLUGGER', 'SPEED'],  traits: ['POWER_HIT', 'STEAL_UP'],  meet: 82, power: 86, speed: 88, field: 78, subtitle: 'トリプルスリー' },
    { id: 'kikuchi_ryosuke',   name: '菊池 涼介',     pos: '2B', growth: 'B', tags: ['DEFENSE'],           traits: ['AVG_HIT'],                meet: 74, power: 64, speed: 80, field: 97, subtitle: '異次元の赤忍者' },
    { id: 'maki_shugo',        name: '牧 秀悟',       pos: '2B', growth: 'A', tags: ['SLUGGER', 'CLUTCH'], traits: ['CHANCE_UP', 'BROAD_HIT'], meet: 80, power: 84, speed: 64, field: 74, subtitle: 'デスターシャ主砲' },

    // --- 三塁手 (3B) ---
    { id: 'nagashima_shigeo',  name: '長嶋 茂雄',     pos: '3B', growth: 'S', tags: ['CLUTCH', 'SLUGGER'], traits: ['CLUTCH_GOD'],             meet: 88, power: 86, speed: 74, field: 86, subtitle: 'ミスタープロ野球' },
    { id: 'murakami_munetaka', name: '村上 宗隆',     pos: '3B', growth: 'S', tags: ['SLUGGER', 'CLUTCH'], traits: ['ARCHIST'],                meet: 76, power: 95, speed: 66, field: 66, subtitle: '村神様のアーチ' },
    { id: 'okamoto_kazuma',    name: '岡本 和真',     pos: '3B', growth: 'A', tags: ['SLUGGER', 'CLUTCH'], traits: ['POWER_HIT', 'CHANCE_UP'], meet: 78, power: 88, speed: 60, field: 78, subtitle: '若大将の弾道' },
    { id: 'nakamura_norihiro', name: '中村 紀洋',     pos: '3B', growth: 'A', tags: ['SLUGGER', 'DEFENSE'], traits: ['POWER_HIT'],             meet: 76, power: 89, speed: 56, field: 86, subtitle: 'いてまえフルスイング' },

    // --- 遊撃手 (SS) ---
    { id: 'sakamoto_hayato',   name: '坂本 勇人',     pos: 'SS', growth: 'A', tags: ['CONTACT', 'DEFENSE'], traits: ['AVG_HIT', 'BROAD_HIT'],  meet: 84, power: 78, speed: 74, field: 88, subtitle: '華麗なる遊撃指揮官' },
    { id: 'genda_sosuke',      name: '源田 壮亮',     pos: 'SS', growth: 'B', tags: ['DEFENSE', 'SPEED'],  traits: ['STEAL_UP'],               meet: 74, power: 54, speed: 86, field: 97, subtitle: 'たまらん遊撃守備' },
    { id: 'matsui_kazuo',      name: '松井 稼頭央',   pos: 'SS', growth: 'A', tags: ['SPEED', 'SLUGGER'],  traits: ['STEAL_UP', 'POWER_HIT'],  meet: 82, power: 82, speed: 92, field: 84, subtitle: 'スイッチの超人' },
    { id: 'derek_jeter',       name: 'デレク・ジーター', pos: 'SS', growth: 'A', tags: ['CLUTCH', 'CONTACT'], traits: ['CHANCE_UP', 'AVG_HIT'], meet: 88, power: 74, speed: 80, field: 82, subtitle: 'ザ・キャプテン' },

    // --- 左翼手 (LF) ---
    { id: 'barry_bonds',       name: 'バリー・ボンズ', pos: 'LF', growth: 'S', tags: ['SLUGGER', 'CLUTCH'], traits: ['INTIMIDATE'],             meet: 86, power: 97, speed: 80, field: 82, subtitle: '異次元スラッガー' },
    { id: 'kanemoto_tomoaki',  name: '金本 知憲',     pos: 'LF', growth: 'A', tags: ['SLUGGER', 'CLUTCH'], traits: ['POWER_HIT', 'CHANCE_UP'], meet: 80, power: 86, speed: 72, field: 72, subtitle: '鉄人の魂' },
    { id: 'yoshida_masataka',  name: '吉田 正尚',     pos: 'LF', growth: 'A', tags: ['CONTACT', 'SLUGGER'], traits: ['AVG_HIT', 'EYE_UP'],     meet: 90, power: 78, speed: 66, field: 68, subtitle: 'マッチョマンの極意' },
    { id: 'kondo_kensuke',     name: '近藤 健介',     pos: 'LF', growth: 'A', tags: ['CONTACT'],           traits: ['AVG_HIT', 'EYE_UP'],      meet: 91, power: 76, speed: 66, field: 74, subtitle: '最高峰の選球眼' },

    // --- 中堅手 (CF) ---
    { id: 'yanagita_yuki',     name: '柳田 悠岐',     pos: 'CF', growth: 'S', tags: ['SLUGGER', 'SPEED'],  traits: ['POWER_HIT', 'BROAD_HIT'], meet: 85, power: 90, speed: 86, field: 78, subtitle: 'フルスイングの怪物' },
    { id: 'mike_trout',        name: 'マイク・トラウト', pos: 'CF', growth: 'S', tags: ['SLUGGER', 'SPEED'], traits: ['ARCHIST'],              meet: 86, power: 92, speed: 88, field: 86, subtitle: 'ファイブツール' },
    { id: 'shuto_ukyo',        name: '周東 佑京',     pos: 'CF', growth: 'B', tags: ['SPEED'],             traits: ['GOD_SPEED'],              meet: 72, power: 52, speed: 98, field: 84, subtitle: '異次元の韋駄天' },
    { id: 'chikamoto_koji',    name: '近本 光司',     pos: 'CF', growth: 'A', tags: ['SPEED', 'CONTACT'],  traits: ['STEAL_UP', 'AVG_HIT'],    meet: 82, power: 66, speed: 90, field: 86, subtitle: '虎のリードオフ' },
    { id: 'akiyama_koji',      name: '秋山 幸二',     pos: 'CF', growth: 'A', tags: ['SLUGGER', 'SPEED'],  traits: ['POWER_HIT', 'STEAL_UP'],  meet: 78, power: 88, speed: 90, field: 88, subtitle: 'バック宙の超人' },

    // --- 右翼手 (RF) ---
    { id: 'ichiro',            name: 'イチロー',       pos: 'RF', growth: 'S', tags: ['CONTACT', 'SPEED'],  traits: ['HIT_MACHINE'],            meet: 96, power: 64, speed: 92, field: 94, subtitle: 'エリア51の天才' },
    { id: 'matsui_hideki',     name: '松井 秀喜',     pos: 'RF', growth: 'S', tags: ['SLUGGER', 'CLUTCH'], traits: ['POWER_HIT', 'CHANCE_UP'], meet: 84, power: 92, speed: 66, field: 76, subtitle: 'ゴジラの衝撃' },
    { id: 'aaron_judge',       name: 'アーロン・ジャッジ', pos: 'RF', growth: 'S', tags: ['SLUGGER'],       traits: ['ARCHIST'],                meet: 80, power: 97, speed: 70, field: 82, subtitle: 'オールライズ' },
    { id: 'suzuki_seiya',      name: '鈴木 誠也',     pos: 'RF', growth: 'A', tags: ['SLUGGER', 'CLUTCH'], traits: ['POWER_HIT', 'BROAD_HIT'], meet: 82, power: 84, speed: 78, field: 82, subtitle: '神ってる打撃' },
    { id: 'mookie_betts',      name: 'ムーキー・ベッツ', pos: 'RF', growth: 'S', tags: ['CONTACT', 'DEFENSE'], traits: ['AVG_HIT', 'BROAD_HIT'], meet: 86, power: 82, speed: 84, field: 92, subtitle: '万能アスリート' },

    // --- 指名打者 (DH) ---
    { id: 'nakamura_takeya',   name: '中村 剛也',     pos: 'DH', growth: 'A', tags: ['SLUGGER'],           traits: ['POWER_HIT', 'CHANCE_UP'], meet: 70, power: 94, speed: 50, field: 64, subtitle: 'おかわり君' },
    { id: 'yamakawa_hotaka',   name: '山川 穂高',     pos: 'DH', growth: 'B', tags: ['SLUGGER'],           traits: ['POWER_HIT'],              meet: 68, power: 92, speed: 46, field: 62, subtitle: 'どすこいアーチ' },

    // --- 先発投手 (SP) ---
    { id: 'darvish_yu',        name: 'ダルビッシュ 有', pos: 'SP', growth: 'S', tags: ['PITCHING'],         traits: ['MAGIC_BALL'],             stuff: 90, control: 82, breakBall: 95, subtitle: '七色の変化球' },
    { id: 'yamamoto_yoshinobu', name: '山本 由伸',    pos: 'SP', growth: 'S', tags: ['PITCHING', 'CLUTCH'], traits: ['IRON_ARM'],              stuff: 90, control: 90, breakBall: 90, subtitle: '投手四冠の至宝' },
    { id: 'sasaki_roki',       name: '佐々木 朗希',   pos: 'SP', growth: 'S', tags: ['PITCHING'],          traits: ['DOCTOR_K'],               stuff: 96, control: 76, breakBall: 88, subtitle: '令和の怪物' },
    { id: 'tanaka_masahiro',   name: '田中 将大',     pos: 'SP', growth: 'A', tags: ['PITCHING', 'CLUTCH'], traits: ['HEAVY_BALL', 'DOCTOR_K'], stuff: 86, control: 86, breakBall: 88, subtitle: '神の子・24連勝' },
    { id: 'senga_kodai',       name: '千賀 滉大',     pos: 'SP', growth: 'A', tags: ['PITCHING'],          traits: ['DOCTOR_K', 'SHARP_BREAK'], stuff: 90, control: 74, breakBall: 94, subtitle: 'お化けフォーク' },
    { id: 'imanaga_shota',     name: '今永 昇太',     pos: 'SP', growth: 'A', tags: ['PITCHING'],          traits: ['DOCTOR_K', 'PINPOINT'],   stuff: 84, control: 88, breakBall: 84, subtitle: '投げる哲学者' },
    { id: 'sugano_tomoyuki',   name: '菅野 智之',     pos: 'SP', growth: 'A', tags: ['PITCHING', 'DEFENSE'], traits: ['PINPOINT', 'SHARP_BREAK'], stuff: 82, control: 92, breakBall: 86, subtitle: '精密機械のエース' },
    { id: 'matsuzaka_daisuke', name: '松坂 大輔',     pos: 'SP', growth: 'A', tags: ['PITCHING', 'CLUTCH'], traits: ['DOCTOR_K', 'HEAVY_BALL'], stuff: 90, control: 78, breakBall: 88, subtitle: '平成の怪物' },
    { id: 'nomo_hideo',        name: '野茂 英雄',     pos: 'SP', growth: 'A', tags: ['PITCHING'],          traits: ['DOCTOR_K', 'SHARP_BREAK'], stuff: 90, control: 72, breakBall: 92, subtitle: 'トルネード開拓者' },
    { id: 'greg_maddux',       name: 'グレッグ・マダックス', pos: 'SP', growth: 'S', tags: ['PITCHING', 'DEFENSE'], traits: ['PINPOINT', 'HEAVY_BALL'], stuff: 78, control: 98, breakBall: 92, subtitle: '投球の教授' },
    { id: 'randy_johnson',     name: 'ランディ・ジョンソン', pos: 'SP', growth: 'S', tags: ['PITCHING'],   traits: ['MAGIC_BALL'],             stuff: 97, control: 78, breakBall: 92, subtitle: 'ビッグユニット' },
    { id: 'pedro_martinez',    name: 'ペドロ・マルティネス', pos: 'SP', growth: 'S', tags: ['PITCHING'],   traits: ['MAGIC_BALL'],             stuff: 92, control: 90, breakBall: 94, subtitle: '魔球の支配者' },

    // --- 中継ぎ (MR) ---
    { id: 'asao_takuya',       name: '浅尾 拓也',     pos: 'MR', growth: 'A', tags: ['PITCHING', 'CLUTCH'], traits: ['SHARP_BREAK', 'DOCTOR_K'], stuff: 91, control: 84, breakBall: 86, subtitle: '最強セットアッパー' },
    { id: 'miyanishi_naoki',   name: '宮西 尚生',     pos: 'MR', growth: 'A', tags: ['PITCHING'],          traits: ['HEAVY_BALL', 'PINPOINT'], stuff: 82, control: 88, breakBall: 88, subtitle: '鉄腕ホールド王' },

    // --- 守護神 (RP) ---
    { id: 'fujikawa_kyuji',    name: '藤川 球児',     pos: 'RP', growth: 'A', tags: ['PITCHING'],          traits: ['DOCTOR_K', 'HEAVY_BALL'], stuff: 96, control: 80, breakBall: 82, subtitle: '火の玉ストレート' },
    { id: 'sasaki_kazuhiro',   name: '佐々木 主浩',   pos: 'RP', growth: 'S', tags: ['PITCHING', 'CLUTCH'], traits: ['FINAL_BOSS'],            stuff: 90, control: 82, breakBall: 95, subtitle: '大魔神のフォーク' },
    { id: 'iwase_hitoki',      name: '岩瀬 仁紀',     pos: 'RP', growth: 'A', tags: ['PITCHING'],          traits: ['SHARP_BREAK', 'PINPOINT'], stuff: 84, control: 90, breakBall: 92, subtitle: '死神のスライダー' },
    { id: 'mariano_rivera',    name: 'マリアノ・リベラ', pos: 'RP', growth: 'S', tags: ['PITCHING', 'CLUTCH'], traits: ['FINAL_BOSS'],          stuff: 88, control: 95, breakBall: 96, subtitle: '伝説のカッター' }
  ];

  GR.FAMOUS_DRAFT_POOL = FAMOUS_DRAFT_POOL;

  // 1周回中に出現した有名選手IDを記録し、重複登場を防止
  let seenFamousDraftIds = new Set();
  GR.resetDraftFamousHistory = function () {
    seenFamousDraftIds = new Set();
  };

  function collectBlockedIdentity(roster) {
    const norms = new Set();
    const uniqueIds = new Set();
    (roster || []).forEach((p) => {
      if (!p) return;
      const nk = GR.normalizePlayerName(p.name);
      if (nk) norms.add(nk);
      if (p.famousId) uniqueIds.add(p.famousId);
      if (GR.detectUniqueProfile) {
        const up = GR.detectUniqueProfile(p.name);
        if (up && up.id) uniqueIds.add(up.id);
      }
    });
    return { norms: norms, uniqueIds: uniqueIds };
  }

  function buildFamousDraftPlayer(f) {
    const slot = GR.getSlotDef(f.pos) || GR.getSlotDef('RF');
    const isP = slot.role === 'pitcher';
    const jitter = () => GR.randInt(-3, 2);
    const subPos = GR.buildSubPositions(slot.id, false);

    const player = {
      id: 'p_' + (playerSeq++),
      name: f.name,
      mainPos: slot.id,
      pos: slot.id,
      posLabel: slot.label,
      posName: slot.name,
      subPos: subPos,
      role: slot.role,
      twoWay: false,
      rarity: 'gem',
      growth: f.growth || 'A',
      tags: (f.tags || ['CLUTCH']).slice(),
      traits: (f.traits || []).slice(),
      awakened: false,
      isFamousDraft: true,
      famousId: f.id,
      famousSubtitle: f.subtitle || ''
    };

    if (!isP) {
      player.meet      = GR.clamp((f.meet || 76) + jitter(), 45, 98);
      player.power     = GR.clamp((f.power || 74) + jitter(), 45, 98);
      player.speed     = GR.clamp((f.speed || 70) + jitter(), 40, 99);
      player.field     = GR.clamp((f.field || 74) + jitter(), 45, 98);
      player.stuff     = GR.randInt(28, 44);
      player.control   = GR.randInt(26, 42);
      player.breakBall = GR.randInt(25, 40);
    } else {
      player.stuff     = GR.clamp((f.stuff || 84) + jitter(), 55, 98);
      player.control   = GR.clamp((f.control || 80) + jitter(), 55, 98);
      player.breakBall = GR.clamp((f.breakBall || 84) + jitter(), 55, 98);
      player.meet      = GR.randInt(26, 44);
      player.power     = GR.randInt(24, 46);
      player.speed     = GR.randInt(30, 52);
      player.field     = GR.randInt(36, 56);
    }

    return player;
  }

  function pickFamousCandidate(currentRoster, forceRole, usedInThisRoundIds) {
    const blocked = collectBlockedIdentity(currentRoster);
    const pool = FAMOUS_DRAFT_POOL.filter((f) => {
      if (blocked.uniqueIds.has(f.id)) return false;
      if (blocked.norms.has(GR.normalizePlayerName(f.name))) return false;
      if (GR.detectUniqueProfile) {
        const fUp = GR.detectUniqueProfile(f.name);
        if (fUp && fUp.id && blocked.uniqueIds.has(fUp.id)) return false;
      }
      if (seenFamousDraftIds.has(f.id)) return false;
      if (usedInThisRoundIds && usedInThisRoundIds.has(f.id)) return false;
      const sd = GR.getSlotDef(f.pos);
      if (!sd) return false;
      if (forceRole === 'pitcher' && sd.role !== 'pitcher') return false;
      if (forceRole === 'batter' && sd.role !== 'batter') return false;
      return true;
    });
    if (pool.length === 0) return null;
    const picked = GR.pick(pool);
    seenFamousDraftIds.add(picked.id);
    if (usedInThisRoundIds) usedInThisRoundIds.add(picked.id);
    return buildFamousDraftPlayer(picked);
  }

  // 第2〜17巡目を1人ずつ指名（16回固定）
  GR.buildDraftPlan = function () {
    const plan = [];
    for (let i = 0; i < GR.DRAFT_REMAINING; i++) {
      const roundNum = i + 2; // 1位指名済みなので2巡目から
      plan.push({
        title: i === GR.DRAFT_REMAINING - 1 ? '最終指名（第' + roundNum + '巡目）' : '第' + roundNum + '巡目（自由指名）',
        count: 1
      });
    }
    return plan;
  };

  // 全選手に「打撃4能力＋投球3能力＋得意ポジション＋サブ適性」を生成
  let playerSeq = 1;
  GR.generatePlayer = function (slot, nextName, opts) {
    const options = opts || {};
    const tier = options.tier || 'normal';
    const themeTag = options.themeTag || null;
    const style = options.style || null;
    const forcedGrowth = options.growth || null;
    const isTwoWay = !!options.twoWay;

    // 成長性を決定
    let growth = forcedGrowth;
    if (!growth) {
      const r = Math.random();
      if (tier === 'gem') {
        growth = r < 0.42 ? 'S' : (r < 0.82 ? 'A' : 'B');
      } else if (tier === 'prospect') {
        growth = r < 0.24 ? 'S' : (r < 0.60 ? 'A' : (r < 0.85 ? 'B' : 'C'));
      } else {
        growth = r < 0.16 ? 'S' : (r < 0.44 ? 'A' : (r < 0.78 ? 'B' : 'C'));
      }
    }

    const bias = GR.POS_BIAS[slot.id] || {};
    let baseCenter = 52;
    let spread = 11;
    if (tier === 'prospect') {
      baseCenter = 60;
      spread = 10;
    } else if (tier === 'gem') {
      baseCenter = 70;
      spread = 8;
    }

    if (growth === 'C') baseCenter += 6;
    else if (growth === 'S' && tier !== 'gem') baseCenter -= 4;

    const genStat = (b) => {
      const val = baseCenter + (b || 0) + GR.rand(-spread, spread);
      return Math.round(GR.clamp(val, 26, tier === 'gem' ? 92 : 85));
    };

    // 自然な互換性を持つサブ適性を付与（レフト⇔ライト、先発⇔抑え等）
    const subPos = GR.buildSubPositions(slot.id, isTwoWay);

    const player = {
      id: 'p_' + (playerSeq++),
      name: nextName(slot.id === 'DH' || slot.id === '1B' || slot.id === 'SP' || slot.id === 'MR' || slot.id === 'RP'),
      mainPos: slot.id,
      pos: slot.id, // 後方互換用
      posLabel: slot.label,
      posName: slot.name,
      subPos: subPos,
      role: slot.role,
      twoWay: isTwoWay,
      rarity: tier,
      growth: growth,
      tags: [],
      traits: [],
      awakened: false
    };

    if (slot.role === 'batter') {
      player.meet = genStat(bias.meet);
      player.power = genStat(bias.power);
      player.speed = genStat(bias.speed);
      player.field = genStat(bias.field);

      // 投手能力（通常野手は控えめ、二刀流は高い）
      player.stuff = isTwoWay ? genStat(4) : GR.randInt(28, 46);
      player.control = isTwoWay ? genStat(2) : GR.randInt(26, 44);
      player.breakBall = isTwoWay ? genStat(3) : GR.randInt(25, 42);

      if (style === 'power' || themeTag === 'SLUGGER') {
        player.power = GR.clamp(player.power + GR.randInt(10, 17), 35, 95);
        player.speed = GR.clamp(player.speed - GR.randInt(4, 10), 24, 90);
      } else if (style === 'speed' || themeTag === 'SPEED') {
        player.speed = GR.clamp(player.speed + GR.randInt(11, 18), 40, 95);
        player.meet = GR.clamp(player.meet + GR.randInt(3, 8), 32, 94);
        player.power = GR.clamp(player.power - GR.randInt(3, 8), 24, 90);
      } else if (style === 'contact' || themeTag === 'CONTACT') {
        player.meet = GR.clamp(player.meet + GR.randInt(10, 16), 40, 95);
      } else if (style === 'defense' || themeTag === 'DEFENSE') {
        player.field = GR.clamp(player.field + GR.randInt(11, 18), 45, 96);
        player.meet = GR.clamp(player.meet + GR.randInt(2, 6), 30, 92);
      } else if (themeTag === 'CLUTCH') {
        player.meet = GR.clamp(player.meet + GR.randInt(4, 8), 32, 94);
        player.power = GR.clamp(player.power + GR.randInt(4, 9), 32, 94);
      }
    } else {
      player.stuff = genStat(bias.stuff);
      player.control = genStat(bias.control);
      player.breakBall = genStat(bias.breakBall);

      // 打撃能力（通常投手は控えめ、二刀流は強打者並み！）
      player.meet = isTwoWay ? genStat(3) : GR.randInt(26, 44);
      player.power = isTwoWay ? genStat(8) : GR.randInt(24, 46);
      player.speed = isTwoWay ? genStat(2) : GR.randInt(30, 52);
      player.field = isTwoWay ? genStat(0) : GR.randInt(36, 56);

      if (style === 'power' || themeTag === 'PITCHING') {
        player.stuff = GR.clamp(player.stuff + GR.randInt(8, 14), 45, 95);
        player.control = GR.clamp(player.control - GR.randInt(2, 6), 32, 92);
      } else if (style === 'control' || themeTag === 'DEFENSE') {
        player.control = GR.clamp(player.control + GR.randInt(10, 16), 45, 95);
        player.breakBall = GR.clamp(player.breakBall + GR.randInt(4, 9), 40, 94);
      } else if (style === 'break') {
        player.breakBall = GR.clamp(player.breakBall + GR.randInt(10, 16), 45, 95);
      }
    }

    const primaryTag = themeTag || pickNaturalTag(player);
    player.tags.push(primaryTag);

    if (Math.random() < (tier === 'gem' ? 0.78 : 0.48)) {
      const secondCandidates = GR.TAG_LIST.filter((t) => {
        if (t === primaryTag) return false;
        if (player.role === 'pitcher' && !isTwoWay && (t === 'SLUGGER' || t === 'SPEED' || t === 'CONTACT')) return false;
        if (player.role === 'batter' && !isTwoWay && t === 'PITCHING' && player.mainPos !== 'C') return false;
        return true;
      });
      if (secondCandidates.length > 0) {
        player.tags.push(GR.pick(secondCandidates));
      }
    }

    const bluePool = player.role === 'batter' ? GR.BLUE_BATTER_TRAITS : GR.BLUE_PITCHER_TRAITS;
    const goldPool = player.role === 'batter' ? GR.GOLD_BATTER_TRAITS : GR.GOLD_PITCHER_TRAITS;

    if (tier === 'gem') {
      if (Math.random() < 0.34) {
        player.traits.push(GR.pick(goldPool));
      } else {
        const shuffled = GR.shuffle(bluePool);
        player.traits.push(shuffled[0], shuffled[1]);
      }
    } else if (tier === 'prospect') {
      if (Math.random() < 0.78) {
        player.traits.push(GR.pick(bluePool));
      }
    } else {
      if (Math.random() < 0.28) {
        player.traits.push(GR.pick(bluePool));
      }
    }

    return player;
  };

  function pickNaturalTag(player) {
    if (player.role === 'pitcher') {
      return Math.random() < 0.65 ? 'PITCHING' : GR.pick(['DEFENSE', 'CLUTCH']);
    }
    if (player.power >= 72) return 'SLUGGER';
    if (player.speed >= 72) return 'SPEED';
    if (player.meet >= 72) return 'CONTACT';
    if (player.field >= 72) return 'DEFENSE';
    return GR.pick(['SLUGGER', 'SPEED', 'CONTACT', 'DEFENSE', 'CLUTCH']);
  }

  GR.previewSynergyGain = function (currentRoster, addedPlayers) {
    const before = GR.evaluateSynergies(currentRoster);
    const after = GR.evaluateSynergies(currentRoster.concat(addedPlayers));
    const gains = [];

    after.active.forEach((a) => {
      const prev = before.active.find((b) => b.tagId === a.tagId);
      if (!prev) {
        gains.push({ tagName: a.tagName, label: a.tier.label, isNew: true, count: a.count });
      } else if (prev.tier.count < a.tier.count) {
        gains.push({ tagName: a.tagName, label: a.tier.label + 'へ昇格', isNew: true, count: a.count });
      }
    });
    return gains;
  };

  // 手持ちの偏りを踏まえつつ、全12ポジション横断で候補ポジションをランダム抽選（投手5枠に対応！）
  function pickFreeDraftSlot(currentRoster, forceRole, usedPosInChoice) {
    const ownedPos = new Set(currentRoster.map((p) => p.mainPos));
    const pitcherCount = currentRoster.filter((p) => p.role === 'pitcher').length;
    const spCount = currentRoster.filter((p) => p.mainPos === 'SP').length;
    const mrCount = currentRoster.filter((p) => p.mainPos === 'MR').length;
    const rpCount = currentRoster.filter((p) => p.mainPos === 'RP').length;

    let candidates;
    if (forceRole === 'pitcher') {
      candidates = GR.PLAYER_POSITIONS.filter((s) => s.role === 'pitcher');
    } else if (forceRole === 'batter') {
      candidates = GR.PLAYER_POSITIONS.filter((s) => s.role === 'batter');
    } else {
      // 投手枠が5枠に増えたため、手持ち投手が5名未満なら約42%で投手候補を出す
      const wantPitcher = pitcherCount < 5 ? 0.42 : 0.24;
      candidates = Math.random() < wantPitcher
        ? GR.PLAYER_POSITIONS.filter((s) => s.role === 'pitcher')
        : GR.PLAYER_POSITIONS.filter((s) => s.role === 'batter');
    }

    const weighted = [];
    candidates.forEach((s) => {
      let w = 2;
      if (s.id === 'SP' && spCount < 3) w += 4;
      else if (s.id === 'MR' && mrCount < 1) w += 4;
      else if (s.id === 'RP' && rpCount < 1) w += 4;
      else if (s.role === 'batter' && !ownedPos.has(s.id)) w += 3;
      if (usedPosInChoice && !usedPosInChoice.has(s.id)) w += 2;
      for (let i = 0; i < w; i++) weighted.push(s);
    });
    return GR.pick(weighted);
  }

  // ポジション自由ドラフト：3候補を生成
  GR.generateDraftChoices = function (planStep, nextName, currentRoster, pickIndex, totalPicks, isReroll) {
    const count = planStep.count || 1;
    const isSingle = count === 1;
    const syn = GR.evaluateSynergies(currentRoster);
    const topTag = syn.progress.length > 0 ? syn.progress[0].tagId : GR.pick(['SLUGGER', 'CONTACT', 'SPEED']);
    const isFinalPick = pickIndex === totalPicks - 1;
    const pitcherCount = currentRoster.filter((p) => p.role === 'pitcher').length;

    const otherTags = GR.shuffle(GR.TAG_LIST.filter((t) => t !== topTag));
    const usedPosInRound = new Set();
    const usedFamousInRound = new Set();
    let famousSpawnedInRound = false;
    const blockedNow = collectBlockedIdentity(currentRoster);

    // 投手がまだ5名未満なら中盤以降は最低1候補に投手を混ぜて組みやすくする
    const needPitcherOffer = pitcherCount < 5 && pickIndex >= Math.floor(totalPicks * 0.35);

    const archetypeConfigs = [
      {
        label: currentRoster.length > 0 ? GR.TAGS[topTag].name + 'シナジー枠' : '攻撃・主軸候補',
        subLabel: currentRoster.length > 0 ? '手持ちタグと噛み合う' : 'チームの中軸候補',
        themeTag: topTag,
        growthHint: Math.random() < 0.45 ? 'A' : 'B',
        forceRole: null,
        gemIndex: -1,
        prospectBias: 0.48
      },
      {
        label: GR.TAGS[otherTags[0]].name + '・即戦力型',
        subLabel: '初期能力が高く計算できる',
        themeTag: otherTags[0],
        growthHint: Math.random() < 0.60 ? 'C' : 'B',
        forceRole: needPitcherOffer ? 'pitcher' : null,
        gemIndex: -1,
        prospectBias: 0.60
      },
      {
        label: isFinalPick ? '切り札・大器枠' : '大器・ロマン枠',
        subLabel: '成長性が高く特訓で化ける！',
        themeTag: otherTags[1] || 'CLUTCH',
        growthHint: Math.random() < 0.60 ? 'S' : 'A',
        forceRole: null,
        gemIndex: Math.floor(Math.random() * count),
        prospectBias: 0.30
      }
    ];

    // まれに有名選手が1名だけ候補に登場（1巡あたり約11% → 16巡で平均1.7人前後）
    const famousSlotChoiceIdx = (isSingle && Math.random() < (isReroll ? 0.14 : 0.11))
      ? GR.randInt(0, archetypeConfigs.length - 1)
      : -1;

    return archetypeConfigs.map((cfg, idx) => {
      const players = [];
      for (let sIdx = 0; sIdx < count; sIdx++) {
        if (isSingle && idx === famousSlotChoiceIdx && !famousSpawnedInRound) {
          const famousP = pickFamousCandidate(currentRoster, cfg.forceRole, usedFamousInRound);
          if (famousP) {
            famousSpawnedInRound = true;
            usedPosInRound.add(famousP.mainPos);
            if (nextName && nextName.block) nextName.block(famousP.name);
            players.push(famousP);
            continue;
          }
        }

        const slot = pickFreeDraftSlot(currentRoster, cfg.forceRole, usedPosInRound);
        usedPosInRound.add(slot.id);

        let tier = 'normal';
        const baseGem = isSingle ? 0.32 : 0.48;
        const gemBoost = (isReroll ? 0.14 : 0) + (isFinalPick ? 0.25 : 0);

        if (cfg.gemIndex === sIdx && Math.random() < baseGem + gemBoost) {
          tier = 'gem';
        } else if (Math.random() < cfg.prospectBias + (isReroll ? 0.12 : 0)) {
          tier = 'prospect';
        }

        // ドラフト一般候補は二刀流なし（二刀流は初期選手の超レア特性・大谷/ルース限定）
        const isTwoWay = false;

        let pTag = cfg.themeTag;
        if (slot.role === 'pitcher' && !isTwoWay && (pTag === 'SLUGGER' || pTag === 'SPEED' || pTag === 'CONTACT')) {
          pTag = Math.random() < 0.7 ? 'PITCHING' : 'CLUTCH';
        }
        if (slot.role === 'batter' && !isTwoWay && pTag === 'PITCHING' && slot.id !== 'C') {
          pTag = 'DEFENSE';
        }

        const stylePool = slot.role === 'pitcher'
          ? ['power', 'control', 'break']
          : ['power', 'contact', 'speed', 'defense'];

        const generated = GR.generatePlayer(slot, nextName, {
          tier: tier,
          themeTag: pTag,
          style: isSingle ? GR.pick(stylePool) : null,
          growth: isSingle ? cfg.growthHint : null,
          twoWay: isTwoWay
        });
        // 万が一にも自作選手や手持ち選手と名前・同一人物が被った場合は即座に別名へ差し替え
        let guardCount = 0;
        while (guardCount < 10) {
          const genNorm = GR.normalizePlayerName(generated.name);
          const genUp = GR.detectUniqueProfile ? GR.detectUniqueProfile(generated.name) : null;
          const dupNorm = blockedNow.norms.has(genNorm);
          const dupUnique = !!(genUp && genUp.id && blockedNow.uniqueIds.has(genUp.id));
          if (!dupNorm && !dupUnique) break;
          if (nextName && nextName.block) nextName.block(generated.name);
          generated.name = nextName(false);
          guardCount++;
        }
        players.push(generated);
      }

      const avgOvr = Math.round(
        players.reduce((sum, p) => sum + GR.playerOverall(p), 0) / players.length
      );
      const hasGem = players.some((p) => p.rarity === 'gem');
      const synGains = GR.previewSynergyGain(currentRoster, players);

      return {
        id: 'choice_' + pickIndex + '_' + idx,
        label: cfg.label,
        subLabel: cfg.subLabel,
        players: players,
        avgOvr: avgOvr,
        hasGem: hasGem,
        synGains: synGains
      };
    });
  };
})(window);
