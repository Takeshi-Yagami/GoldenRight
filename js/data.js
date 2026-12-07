// GoldenRight マスターデータ定義
// 選手名、シナジー、特殊能力、ルーレット盤面、ライバル球団などをここで管理します。
(function (global) {
  'use strict';

  const GR = (global.GR = global.GR || {});

  // チームの固定14スタメン枠（野手9＋投手5：先発3・中継ぎ1・抑え1）
  GR.ROSTER_SLOTS = [
    { id: 'C',   label: '捕',  name: '捕手',       role: 'batter' },
    { id: '1B',  label: '一',  name: '一塁手',     role: 'batter' },
    { id: '2B',  label: '二',  name: '二塁手',     role: 'batter' },
    { id: '3B',  label: '三',  name: '三塁手',     role: 'batter' },
    { id: 'SS',  label: '遊',  name: '遊撃手',     role: 'batter' },
    { id: 'LF',  label: '左',  name: '左翼手',     role: 'batter' },
    { id: 'CF',  label: '中',  name: '中堅手',     role: 'batter' },
    { id: 'RF',  label: '右',  name: '右翼手',     role: 'batter' },
    { id: 'DH',  label: '指',  name: '指名打者',   role: 'batter' },
    { id: 'SP1', label: '先1', name: '先発エース', role: 'pitcher' },
    { id: 'SP2', label: '先2', name: '先発2番手',  role: 'pitcher' },
    { id: 'SP3', label: '先3', name: '先発3番手',  role: 'pitcher' },
    { id: 'MR',  label: '継',  name: '中継ぎ',     role: 'pitcher' },
    { id: 'RP',  label: '抑',  name: '守護神',     role: 'pitcher' }
  ];

  // 選手の「得意ポジション」マスタ（先発はSPとして共通、中継ぎMR・抑えRPを追加）
  GR.PLAYER_POSITIONS = [
    { id: 'C',  label: '捕', name: '捕手',     role: 'batter' },
    { id: '1B', label: '一', name: '一塁手',   role: 'batter' },
    { id: '2B', label: '二', name: '二塁手',   role: 'batter' },
    { id: '3B', label: '三', name: '三塁手',   role: 'batter' },
    { id: 'SS', label: '遊', name: '遊撃手',   role: 'batter' },
    { id: 'LF', label: '左', name: '左翼手',   role: 'batter' },
    { id: 'CF', label: '中', name: '中堅手',   role: 'batter' },
    { id: 'RF', label: '右', name: '右翼手',   role: 'batter' },
    { id: 'DH', label: '指', name: '指名打者', role: 'batter' },
    { id: 'SP', label: '先', name: '先発投手', role: 'pitcher' },
    { id: 'MR', label: '継', name: '中継ぎ',   role: 'pitcher' },
    { id: 'RP', label: '抑', name: '守護神',   role: 'pitcher' }
  ];

  // ポジションごとの基礎ステータス傾向
  GR.POS_BIAS = {
    C:    { meet: 0,  power: 2,  speed: -8, field: 10 },
    '1B': { meet: 2,  power: 10, speed: -7, field: -3 },
    '2B': { meet: 4,  power: -5, speed: 6,  field: 6 },
    '3B': { meet: 1,  power: 8,  speed: -2, field: 1 },
    SS:   { meet: 2,  power: -4, speed: 7,  field: 9 },
    LF:   { meet: 3,  power: 6,  speed: 1,  field: -4 },
    CF:   { meet: 2,  power: -1, speed: 10, field: 6 },
    RF:   { meet: 3,  power: 5,  speed: 3,  field: 2 },
    DH:   { meet: 5,  power: 12, speed: -4, field: -10 },
    SP:   { stuff: 4, control: 5, breakBall: 5 },
    MR:   { stuff: 7, control: 2, breakBall: 6 },
    RP:   { stuff: 9, control: 0, breakBall: 6 }
  };

  // 必ず付与される自然な互換サブ適性（レフト⇔ライト、先発⇔中継ぎ⇔抑え等）
  GR.GUARANTEED_SUB_POS = {
    C:    ['1B'],
    '1B': ['3B', 'LF'],
    '2B': ['SS'],
    '3B': ['1B'],
    SS:   ['2B', '3B'],
    LF:   ['RF'],
    CF:   ['LF', 'RF'],
    RF:   ['LF'],
    DH:   ['1B', 'LF', 'RF'],
    SP:   ['MR', 'RP'],
    MR:   ['SP', 'RP'],
    RP:   ['MR', 'SP']
  };

  // 追加でランダム付与され得るサブ適性候補
  GR.BONUS_SUB_POS = {
    C:    ['3B', 'LF'],
    '1B': ['RF'],
    '2B': ['3B', 'LF', 'RF'],
    '3B': ['SS', 'LF', 'RF'],
    SS:   ['CF'],
    LF:   ['CF', '1B'],
    CF:   ['2B', 'SS'],
    RF:   ['CF', '1B', '3B'],
    DH:   ['3B'],
    SP:   [],
    MR:   [],
    RP:   []
  };

  GR.buildSubPositions = function (mainPosId, isTwoWay) {
    const mainSlot = GR.getSlotDef(mainPosId);
    const mainRole = mainSlot ? mainSlot.role : 'batter';
    const subs = (GR.GUARANTEED_SUB_POS[mainPosId] || []).slice();
    const bonusPool = GR.shuffle(GR.BONUS_SUB_POS[mainPosId] || []);
    if (bonusPool.length > 0 && Math.random() < 0.55) {
      if (!subs.includes(bonusPool[0])) subs.push(bonusPool[0]);
    }
    if (isTwoWay) {
      const extra = mainRole === 'pitcher' ? ['RF', 'LF', '1B'] : ['SP', 'MR', 'RP'];
      extra.forEach((id) => { if (!subs.includes(id)) subs.push(id); });
      return subs;
    }
    // 二刀流以外は野手と投手の適性が絶対に混ざらないよう同ロールのみに限定
    return subs.filter((id) => {
      const sd = GR.getSlotDef(id);
      return sd && sd.role === mainRole;
    });
  };

  GR.BATTER_SLOT_IDS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
  GR.STARTER_SLOT_IDS = ['SP1', 'SP2', 'SP3'];
  GR.PITCHER_SLOT_IDS = ['SP1', 'SP2', 'SP3', 'MR', 'RP'];

  GR.getSlotDef = function (slotId) {
    return GR.ROSTER_SLOTS.find((s) => s.id === slotId) || GR.PLAYER_POSITIONS.find((s) => s.id === slotId);
  };

  // スロットIDを基本ポジション種別へ正規化（SP1/SP2/SP3 -> SP）
  function normSlotType(slotId) {
    if (slotId === 'SP1' || slotId === 'SP2' || slotId === 'SP3') return 'SP';
    return slotId;
  }

  GR.isLegendTwoWay = function (player) {
    return !!(player && player.legendTitle && player.twoWay);
  };

  // 指定ポジションに選手を配置した時の適正判定（先発3枠・中継ぎ・抑え転向対応）
  GR.getPosFit = function (player, slotId) {
    if (slotId === 'DH') {
      if (player.role === 'pitcher' && !player.twoWay) {
        return { code: '×', label: '不慣れ', mult: 0.58, cls: 'fit-bad', score: 0 };
      }
      return { code: '◎', label: '得意', mult: 1.02, cls: 'fit-best', score: 3 };
    }
    const targetType = normSlotType(slotId);
    const mainType = normSlotType(player.mainPos);

    if (mainType === targetType) {
      return { code: '◎', label: '得意', mult: 1.04, cls: 'fit-best', score: 3 };
    }
    if (GR.isLegendTwoWay(player) && ['MR', 'RP'].includes(targetType)) {
      return { code: '○', label: '対応可', mult: 0.97, cls: 'fit-ok', score: 2 };
    }
    if ((player.subPos || []).includes(targetType) || (player.subPos || []).includes(slotId)) {
      const isPitchSwap = ['SP', 'MR', 'RP'].includes(mainType) && ['SP', 'MR', 'RP'].includes(targetType);
      const isOutfieldSwap = ['LF', 'CF', 'RF'].includes(mainType) && ['LF', 'CF', 'RF'].includes(targetType);
      const mult = (isPitchSwap || isOutfieldSwap) ? 0.97 : 0.94;
      return { code: '○', label: '対応可', mult: mult, cls: 'fit-ok', score: 2 };
    }
    const isPitchSlot = ['SP', 'MR', 'RP'].includes(targetType);
    const isPitchPlayer = player.role === 'pitcher';
    if (isPitchSlot !== isPitchPlayer) {
      return { code: '×', label: '不慣れ', mult: 0.58, cls: 'fit-bad', score: 0 };
    }
    return { code: '△', label: '苦手', mult: 0.74, cls: 'fit-warn', score: 1 };
  };

  // ランク定義（上限200対応：EXの上に滅多に出ない LEG / GOD を配置）
  GR.getRank = function (val) {
    if (val >= 185) return { code: 'GOD', cls: 'rank-god' };
    if (val >= 155) return { code: 'LEG', cls: 'rank-leg' };
    if (val >= 125) return { code: 'EX',  cls: 'rank-ex' };
    if (val >= 105) return { code: 'S+',  cls: 'rank-sp' };
    if (val >= 90)  return { code: 'S',   cls: 'rank-s' };
    if (val >= 78)  return { code: 'A',   cls: 'rank-a' };
    if (val >= 66)  return { code: 'B',   cls: 'rank-b' };
    if (val >= 54)  return { code: 'C',   cls: 'rank-c' };
    if (val >= 42)  return { code: 'D',   cls: 'rank-d' };
    return { code: 'E', cls: 'rank-e' };
  };

  // 成長性ステータス（特訓ルーレットの伸び率と上限突破に影響）
  GR.GROWTH_TYPES = {
    S: { code: 'S', label: '大器',   mult: 1.45, capBonus: 14, cls: 'growth-s', desc: '特訓効果 1.45倍・上限+14（化け物候補）' },
    A: { code: 'A', label: '有望',   mult: 1.25, capBonus: 7,  cls: 'growth-a', desc: '特訓効果 1.25倍・上限+7' },
    B: { code: 'B', label: '標準',   mult: 1.00, capBonus: 0,  cls: 'growth-b', desc: '特訓効果 1.00倍（バランス型）' },
    C: { code: 'C', label: '即戦力', mult: 0.82, capBonus: 0,  cls: 'growth-c', desc: '特訓効果 0.82倍（初期能力高め）' }
  };

  GR.getGrowthInfo = function (code) {
    return GR.GROWTH_TYPES[code] || GR.GROWTH_TYPES.B;
  };

  // 選手ランク（総合力から格付け：URの上に超希少 LR / MYTH を配置）
  GR.getPlayerGrade = function (player) {
    const ovr = GR.playerOverall(player);
    if (ovr >= 185) return { code: 'MYTH', label: '神話級', cls: 'grade-myth', tier: 7 };
    if (ovr >= 145) return { code: 'LR',   label: '伝説級', cls: 'grade-lr',   tier: 6 };
    if (ovr >= 108) return { code: 'UR',   label: '超逸材', cls: 'grade-ur',   tier: 5 };
    if (ovr >= 90)  return { code: 'SSR',  label: '球界星', cls: 'grade-ssr',  tier: 4 };
    if (ovr >= 74)  return { code: 'SR',   label: '主力',   cls: 'grade-sr',   tier: 3 };
    if (ovr >= 61)  return { code: 'R',    label: '一軍',   cls: 'grade-r',    tier: 2 };
    return { code: 'N', label: '原石', cls: 'grade-n', tier: 1 };
  };

  // 特性タグ（シナジーの軸）
  GR.TAGS = {
    SLUGGER: {
      id: 'SLUGGER',
      name: '長打砲',
      short: '長打',
      desc: '本塁打と長打力が跳ね上がる',
      tiers: [
        { count: 3, label: '重量打線', effectText: '野手パワー+6 / HR率UP', bonus: { power: 6, hrMult: 1.12 } },
        { count: 5, label: '破壊神打線', effectText: '野手パワー+13 / HR率大UP', bonus: { power: 13, hrMult: 1.24 } },
        { count: 7, label: '伝説のダイナマイト', effectText: '野手パワー+20 / HR率超UP', bonus: { power: 20, hrMult: 1.38 } }
      ]
    },
    SPEED: {
      id: 'SPEED',
      name: '機動力',
      short: '韋駄天',
      desc: '盗塁・内野安打・進塁力が上がる',
      tiers: [
        { count: 3, label: '快足部隊', effectText: '野手走力+8 / 盗塁成功率UP', bonus: { speed: 8, stealMult: 1.25, hitMult: 1.04 } },
        { count: 5, label: '電光石火', effectText: '野手走力+16 / 安打＆長打UP', bonus: { speed: 16, stealMult: 1.5, hitMult: 1.09 } }
      ]
    },
    CONTACT: {
      id: 'CONTACT',
      name: '巧打',
      short: '巧打',
      desc: '安打量産・三振減で繋がる打線',
      tiers: [
        { count: 3, label: '繋ぎの野球', effectText: '野手ミート+7 / 打率UP', bonus: { meet: 7, hitMult: 1.06 } },
        { count: 5, label: 'マシンガン打線', effectText: '野手ミート+14 / 連打爆発', bonus: { meet: 14, hitMult: 1.13 } }
      ]
    },
    DEFENSE: {
      id: 'DEFENSE',
      name: '鉄壁',
      short: '鉄壁',
      desc: '失点抑止と投手陣の安定感が増す',
      tiers: [
        { count: 3, label: '堅守の構え', effectText: '守備+10 / 被安打軽減', bonus: { field: 10, oppHitMult: 0.93 } },
        { count: 5, label: '難攻不落', effectText: '守備+18 / 防御率大幅改善', bonus: { field: 18, oppHitMult: 0.85 } }
      ]
    },
    PITCHING: {
      id: 'PITCHING',
      name: '投手王国',
      short: '剛腕',
      desc: '投手能力と配球リードが強化される',
      tiers: [
        { count: 2, label: '盤石バッテリー', effectText: '投手全能力+7 / 奪三振UP', bonus: { pitchAll: 7, kMult: 1.12 } },
        { count: 4, label: '鉄腕帝国', effectText: '投手全能力+15 / 圧倒的抑止力', bonus: { pitchAll: 15, kMult: 1.26, oppHitMult: 0.92 } }
      ]
    },
    CLUTCH: {
      id: 'CLUTCH',
      name: '勝負師',
      short: '勝負師',
      desc: '得点圏と接戦で底力を発揮する',
      tiers: [
        { count: 3, label: '執念の采配', effectText: '得点圏打率UP / チーム全能力+3', bonus: { all: 3, clutchMult: 1.16 } },
        { count: 5, label: '常勝軍団', effectText: '得点圏超UP / チーム全能力+7', bonus: { all: 7, clutchMult: 1.3 } }
      ]
    }
  };

  GR.TAG_LIST = Object.keys(GR.TAGS);

  // 特殊能力定義（gold: 金特 / blue: 青特 / red: 赤特）
  GR.TRAITS = {
    // 金特（ぶっ壊れの核）
    ARCHIST:     { id: 'ARCHIST',     name: 'アーチスト',     type: 'gold', role: 'batter',  desc: '本塁打率が劇的に上昇', mod: { hrMult: 1.48, power: 10 } },
    HIT_MACHINE: { id: 'HIT_MACHINE', name: '安打製造機',     type: 'gold', role: 'batter',  desc: '安打確率が大幅に上昇', mod: { hitMult: 1.24, meet: 10 } },
    GOD_SPEED:   { id: 'GOD_SPEED',   name: '電光石火',       type: 'gold', role: 'batter',  desc: '走力と盗塁が異次元に', mod: { stealMult: 1.8, hitMult: 1.09, speed: 12 } },
    INTIMIDATE:  { id: 'INTIMIDATE',  name: '威圧感',         type: 'gold', role: 'batter',  desc: '四球激増＆全打撃補正', mod: { walkMult: 1.6, hrMult: 1.2, hitMult: 1.1 } },
    CLUTCH_GOD:  { id: 'CLUTCH_GOD',  name: '勝負師の極み',   type: 'gold', role: 'batter',  desc: '得点圏で無双する',     mod: { clutchMult: 1.42, hrMult: 1.15 } },
    MAGIC_BALL:  { id: 'MAGIC_BALL',  name: '魔球',           type: 'gold', role: 'pitcher', desc: '被安打激減＆奪三振爆増', mod: { oppHitMult: 0.72, kMult: 1.38, breakBall: 10 } },
    IRON_ARM:    { id: 'IRON_ARM',    name: '鉄腕エース',     type: 'gold', role: 'pitcher', desc: '全投手能力を大幅に底上げ', mod: { stuff: 10, control: 10, breakBall: 8, oppHrMult: 0.75 } },
    FINAL_BOSS:  { id: 'FINAL_BOSS',  name: '絶対的守護神',   type: 'gold', role: 'pitcher', desc: '終盤を完全に封鎖する', mod: { oppHitMult: 0.74, kMult: 1.35, stuff: 10 } },

    // 青特
    POWER_HIT:   { id: 'POWER_HIT',   name: 'パワーヒッター', type: 'blue', role: 'batter',  desc: '本塁打が出やすい',     mod: { hrMult: 1.22 } },
    AVG_HIT:     { id: 'AVG_HIT',     name: 'アベレージ打者', type: 'blue', role: 'batter',  desc: '安定してヒットを量産', mod: { hitMult: 1.11 } },
    CHANCE_UP:   { id: 'CHANCE_UP',   name: 'チャンス◯',     type: 'blue', role: 'batter',  desc: '得点圏で打率UP',       mod: { clutchMult: 1.18 } },
    STEAL_UP:    { id: 'STEAL_UP',    name: '盗塁◯',         type: 'blue', role: 'batter',  desc: '盗塁企図・成功UP',     mod: { stealMult: 1.38 } },
    BROAD_HIT:   { id: 'BROAD_HIT',   name: '広角打法',       type: 'blue', role: 'batter',  desc: '長打とHRが伸びる',     mod: { hrMult: 1.14, hitMult: 1.05 } },
    EYE_UP:      { id: 'EYE_UP',      name: '選球眼',         type: 'blue', role: 'batter',  desc: '四球が増え出塁率UP',   mod: { walkMult: 1.35 } },
    DOCTOR_K:    { id: 'DOCTOR_K',    name: '奪三振',         type: 'blue', role: 'pitcher', desc: '三振を奪いやすい',     mod: { kMult: 1.24, oppHitMult: 0.92 } },
    SHARP_BREAK: { id: 'SHARP_BREAK', name: 'キレ◯',         type: 'blue', role: 'pitcher', desc: '変化球の空振り増',     mod: { oppHitMult: 0.89 } },
    HEAVY_BALL:  { id: 'HEAVY_BALL',  name: '重い球',         type: 'blue', role: 'pitcher', desc: '被本塁打を減らす',     mod: { oppHrMult: 0.76 } },
    PINPOINT:    { id: 'PINPOINT',    name: '精密機械',       type: 'blue', role: 'pitcher', desc: '四球が激減する',       mod: { oppWalkMult: 0.65, control: 6 } },

    // 赤特（魔改造リスク）
    FAN_SWING:   { id: 'FAN_SWING',   name: '扇風機',         type: 'red',  role: 'batter',  desc: '三振が増え打率低下',   mod: { hitMult: 0.88 } },
    GOURD_DP:    { id: 'GOURD_DP',    name: '併殺癖',         type: 'red',  role: 'batter',  desc: 'チャンスで凡退しやすい', mod: { clutchMult: 0.84 } },
    HOMER_PRONE: { id: 'HOMER_PRONE', name: '一発病',         type: 'red',  role: 'pitcher', desc: '痛恨の一発を浴びやすい', mod: { oppHrMult: 1.38 } },
    WILD_PITCH:  { id: 'WILD_PITCH',  name: '四球癖',         type: 'red',  role: 'pitcher', desc: '制球が乱れやすい',     mod: { oppWalkMult: 1.42 } }
  };

  GR.GOLD_BATTER_TRAITS  = ['ARCHIST', 'HIT_MACHINE', 'GOD_SPEED', 'INTIMIDATE', 'CLUTCH_GOD'];
  GR.BLUE_BATTER_TRAITS  = ['POWER_HIT', 'AVG_HIT', 'CHANCE_UP', 'STEAL_UP', 'BROAD_HIT', 'EYE_UP'];
  GR.RED_BATTER_TRAITS   = ['FAN_SWING', 'GOURD_DP'];
  GR.GOLD_PITCHER_TRAITS = ['MAGIC_BALL', 'IRON_ARM', 'FINAL_BOSS'];
  GR.BLUE_PITCHER_TRAITS = ['DOCTOR_K', 'SHARP_BREAK', 'HEAVY_BALL', 'PINPOINT'];
  GR.RED_PITCHER_TRAITS  = ['HOMER_PRONE', 'WILD_PITCH'];

  // 選手名生成プール
  GR.LAST_NAMES = [
    '佐藤', '鈴木', '高橋', '田中', '渡辺', '伊藤', '山本', '中村', '小林', '加藤',
    '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水',
    '山崎', '森', '池田', '橋本', '阿部', '石川', '山下', '中島', '石井', '小川',
    '前田', '岡田', '長谷川', '藤田', '後藤', '近藤', '村上', '遠藤', '青木', '坂本',
    '斉藤', '福田', '太田', '西村', '藤井', '金子', '岡本', '中野', '原田', '小野',
    '田村', '竹内', '和田', '中山', '石田', '上田', '森田', '原', '柴田', '酒井',
    '工藤', '横山', '宮崎', '宮本', '内田', '高木', '安藤', '島田', '谷口', '大野',
    '高田', '丸山', '今井', '河野', '藤本', '村田', '武田', '上野', '杉山', '増田',
    '小山', '大塚', '平野', '菅原', '久保', '松井', '千葉', '岩崎', '桜井', '木下'
  ];

  GR.FIRST_NAMES = [
    '翔太', '大樹', '悠人', '蓮', '陽翔', '颯太', '健太', '拓海', '陸', '直樹',
    '翼', '大和', '優斗', '海斗', '誠', '涼介', '航', '亮太', '俊介', '啓太',
    '哲也', '勇気', '慎吾', '裕太', '剛', '龍馬', '晃', '純平', '慶', '智也',
    '隼人', '圭吾', '達也', '真一', '一樹', '光希', '柊', '湊', '蒼太', '律',
    '仁', '健司', '康平', '修平', '竜也', '優馬', '奏太', '陽大', '駿', '雄大'
  ];

  GR.FOREIGN_NAMES = [
    'バレンティン', 'ロドリゲス', 'サンチェス', 'マルティネス', 'カーター',
    'ジョンソン', 'ガルシア', 'フェルナンデス', 'ミラー', 'アンダーソン',
    'ラミレス', 'ゴンザレス', 'クロマティ', 'ディクソン', 'マクブルーム',
    'ソト', 'オスナ', 'デスパイネ', 'モイネロ', 'バルガス'
  ];

  // ライバル5球団
  GR.RIVAL_TEAMS = [
    { id: 't1', name: '帝都レジェンズ',   short: '帝都', style: 'SLUGGER',  power: 72 },
    { id: 't2', name: '浪速ファルコンズ', short: '浪速', style: 'SPEED',    power: 70 },
    { id: 't3', name: '東海ブレイブス',   short: '東海', style: 'PITCHING', power: 71 },
    { id: 't4', name: '北陸スノーホークス', short: '北陸', style: 'DEFENSE', power: 68 },
    { id: 't5', name: '九州サンダーズ',   short: '九州', style: 'CLUTCH',   power: 69 }
  ];

  // 打順コンボ定義
  GR.evaluateLineupCombos = function (lineup) {
    // lineup は野手9名の配列（0=1番〜8=9番）
    const combos = [];
    if (!lineup || lineup.length < 9) return combos;

    const top2Speed = (lineup[0].speed + lineup[1].speed) / 2;
    if (top2Speed >= 72) {
      combos.push({
        id: 'ROCKET_START',
        name: 'ロケットスタート',
        desc: '1-2番俊足（走力平均72+）：1-2番の出塁＆盗塁UP',
        slots: [0, 1],
        effect: { hitMult: 1.07, stealMult: 1.35 }
      });
    }

    const cleanPower = (lineup[2].power + lineup[3].power + lineup[4].power) / 3;
    if (cleanPower >= 75) {
      combos.push({
        id: 'CLEANUP_TERROR',
        name: '恐怖のクリーンナップ',
        desc: '3-5番強打（パワー平均75+）：中軸のHR＆打点UP',
        slots: [2, 3, 4],
        effect: { hrMult: 1.16, clutchMult: 1.12 }
      });
    }

    const fourth = lineup[3];
    const hasGold = fourth.traits.some((t) => GR.TRAITS[t] && GR.TRAITS[t].type === 'gold');
    if (fourth.power >= 92 || hasGold) {
      combos.push({
        id: 'ABSOLUTE_4TH',
        name: '絶対的4番',
        desc: '4番がパワー92+または金特：4番の決定力がさらに爆発',
        slots: [3],
        effect: { hrMult: 1.18, clutchMult: 1.18 }
      });
    }

    const bottomMeet = (lineup[5].meet + lineup[6].meet + lineup[7].meet + lineup[8].meet) / 4;
    if (bottomMeet >= 63) {
      combos.push({
        id: 'NO_HOLE',
        name: '切れ目なき打線',
        desc: '6-9番巧打（ミート平均63+）：下位打線の打率UP',
        slots: [5, 6, 7, 8],
        effect: { hitMult: 1.08 }
      });
    }

    return combos;
  };

  // チームのシナジー集計
  GR.evaluateSynergies = function (roster) {
    const counts = {};
    GR.TAG_LIST.forEach((t) => { counts[t] = 0; });

    const seenIds = new Set();
    roster.forEach((p) => {
      if (!p) return;
      if (p.id) {
        if (seenIds.has(p.id)) return;
        seenIds.add(p.id);
      }
      (p.tags || []).forEach((tag) => {
        if (counts[tag] !== undefined) counts[tag] += 1;
      });
    });

    const active = [];
    const progress = [];

    GR.TAG_LIST.forEach((tagId) => {
      const def = GR.TAGS[tagId];
      const count = counts[tagId];
      let currentTier = null;
      let nextTier = def.tiers[0];

      for (let i = 0; i < def.tiers.length; i++) {
        if (count >= def.tiers[i].count) {
          currentTier = def.tiers[i];
          nextTier = def.tiers[i + 1] || null;
        }
      }

      if (currentTier) {
        active.push({
          tagId: tagId,
          tagName: def.name,
          count: count,
          tier: currentTier,
          nextCount: nextTier ? nextTier.count : null
        });
      }

      if (count > 0) {
        progress.push({
          tagId: tagId,
          tagName: def.name,
          short: def.short,
          count: count,
          activeTier: currentTier,
          nextCount: nextTier ? nextTier.count : (currentTier ? currentTier.count : def.tiers[0].count),
          isMax: !nextTier && !!currentTier
        });
      }
    });

    // 発動中・人数の多い順にソート
    progress.sort((a, b) => {
      if (!!b.activeTier !== !!a.activeTier) return b.activeTier ? 1 : -1;
      return b.count - a.count;
    });

    return { counts: counts, active: active, progress: progress };
  };

  // ユーティリティ
  GR.rand = function (min, max) {
    return min + Math.random() * (max - min);
  };
  GR.randInt = function (min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  };
  GR.pick = function (arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  };
  GR.clamp = function (val, min, max) {
    return Math.max(min, Math.min(max, val));
  };
  GR.shuffle = function (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  };

  GR.normalizePlayerName = function (str) {
    return String(str || '').replace(/[\s　・･\-\.．=＝]/g, '').toLowerCase();
  };

  // 選手名の重複しない生成器（自作選手などの禁止名ブロック機能付き）
  GR.createNameGenerator = function (blockedList) {
    const usedNorms = new Set();
    (blockedList || []).forEach((n) => {
      const nk = GR.normalizePlayerName(n);
      if (nk) usedNorms.add(nk);
    });
    const gen = function (allowForeign) {
      for (let tries = 0; tries < 80; tries++) {
        let name;
        if (allowForeign && Math.random() < 0.13) {
          name = GR.pick(GR.FOREIGN_NAMES);
        } else {
          name = GR.pick(GR.LAST_NAMES) + ' ' + GR.pick(GR.FIRST_NAMES);
        }
        const nk = GR.normalizePlayerName(name);
        if (nk && !usedNorms.has(nk)) {
          usedNorms.add(nk);
          return name;
        }
      }
      return '山田 ' + GR.randInt(10, 99);
    };
    gen.block = function (name) {
      const nk = GR.normalizePlayerName(name);
      if (nk) usedNorms.add(nk);
    };
    return gen;
  };

  // 総合力（並び替え・評価用）
  GR.playerOverall = function (p) {
    let base;
    if (p.role === 'batter') {
      base = p.meet * 0.34 + p.power * 0.36 + p.speed * 0.16 + p.field * 0.14;
    } else {
      base = p.stuff * 0.38 + p.control * 0.32 + p.breakBall * 0.30;
    }
    (p.traits || []).forEach((tid) => {
      const tr = GR.TRAITS[tid];
      if (!tr) return;
      if (tr.type === 'gold') base += 12;
      else if (tr.type === 'blue') base += 4;
      else if (tr.type === 'red') base -= 6;
    });
    return Math.round(base);
  };
})(window);
