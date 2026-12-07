// GoldenRight UI制御・3候補並列比較ドラフト・盤面改造ルーレット・画面遷移
(function (global) {
  'use strict';

  const GR = (global.GR = global.GR || {});

  const STORAGE_KEY = 'golden_right_records_v1';

  // =========================================================
  // 簡易Web Audio効果音（依存ゼロ・ミュート可）
  // =========================================================
  const Sound = {
    enabled: true,
    ctx: null,
    ensure: function () {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    tick: function (pitchFactor) {
      const ctx = this.ensure();
      if (!ctx) return;
      const pf = pitchFactor || 1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680 * pf, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.028);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.032);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.035);
    },
    tap: function () {
      const ctx = this.ensure();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.045);
    },
    mod: function () {
      const ctx = this.ensure();
      if (!ctx) return;
      [587.33, 880].forEach((f, i) => {
        const t = ctx.currentTime + i * 0.05;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.11);
      });
    },
    fanfare: function (tier) {
      const ctx = this.ensure();
      if (!ctx) return;
      const notes =
        tier === 'jackpot' ? [523.25, 659.25, 783.99, 1046.5] :
        tier === 'bad'     ? [311.13, 277.18, 220.0] :
                             [440.0, 554.37, 659.25];
      notes.forEach((freq, i) => {
        const t = ctx.currentTime + i * 0.085;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = tier === 'bad' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    },
    highHit: function () {
      const ctx = this.ensure();
      if (!ctx) return;
      [659.25, 880.0].forEach((freq, i) => {
        const t = ctx.currentTime + i * 0.045;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.17);
      });
    },
    jackpotHit: function () {
      const ctx = this.ensure();
      if (!ctx) return;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
        const t = ctx.currentTime + i * 0.05;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.10, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.30);
      });
    },
    feverFanfare: function () {
      const ctx = this.ensure();
      if (!ctx) return;
      [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((freq, i) => {
        const t = ctx.currentTime + i * 0.06;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.065, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.28);
      });
    },
    fakeoutZero: function () {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.24);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.27);
    },
    promoteCharge: function () {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(1180, t + 0.48);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.50);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.51);
    },
    promoteBoom: function () {
      const ctx = this.ensure();
      if (!ctx) return;
      [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0].forEach((freq, i) => {
        const t = ctx.currentTime + i * 0.045;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.075, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.32);
      });
    }
  };

  // =========================================================
  // 派手演出ヘルパー（カットイン・紙吹雪・フラッシュ）
  // =========================================================
  const fxLayerEl = document.getElementById('fx-layer');

  function burstConfetti(count) {
    if (!fxLayerEl) return;
    const colors = ['#D4A12A', '#C82820', '#FFF2A6', '#153B2B', '#FAF8F2'];
    const n = count || 26;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.className = 'confetti-piece';
      el.style.left = (5 + Math.random() * 90) + '%';
      el.style.background = colors[i % colors.length];
      el.style.setProperty('--dx', ((Math.random() - 0.5) * 140).toFixed(0) + 'px');
      el.style.setProperty('--rot', ((Math.random() > 0.5 ? 1 : -1) * (240 + Math.random() * 480)).toFixed(0) + 'deg');
      el.style.setProperty('--dur', (0.85 + Math.random() * 0.7).toFixed(2) + 's');
      el.style.animationDelay = (Math.random() * 0.16).toFixed(2) + 's';
      fxLayerEl.appendChild(el);
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1800);
    }
  }

  function triggerFlash() {
    if (!fxLayerEl) return;
    const fl = document.createElement('div');
    fl.className = 'fx-flash';
    fxLayerEl.appendChild(fl);
    setTimeout(() => { if (fl.parentNode) fl.parentNode.removeChild(fl); }, 400);
  }

  function showCutin(kicker, title, sub, theme, confettiCount) {
    if (!fxLayerEl) return;
    triggerFlash();
    if (confettiCount > 0) burstConfetti(confettiCount);
    const box = document.createElement('div');
    box.className = 'fx-cutin theme-' + (theme || 'fever');
    box.innerHTML =
      '<div class="fx-cutin-kicker">' + esc(kicker) + '</div>' +
      '<div class="fx-cutin-title">' + esc(title) + '</div>' +
      (sub ? '<div class="fx-cutin-sub">' + esc(sub) + '</div>' : '');
    fxLayerEl.appendChild(box);
    setTimeout(() => { if (box.parentNode) box.parentNode.removeChild(box); }, 1200);
  }

  // =========================================================
  // 殿堂レコード（localStorage）
  // =========================================================
  function loadRecords() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.csWins === undefined) parsed.csWins = 0;
        return parsed;
      }
    } catch (e) {}
    return { runs: 0, championships: 0, csWins: 0, bestWins: 0, bestHr: 0, bestAvg: 0 };
  }

  function saveRunRecord(seasonRes) {
    const rec = loadRecords();
    rec.runs += 1;
    if (seasonRes.userStanding.rank === 1) rec.championships += 1;
    if (seasonRes.userStanding.w > rec.bestWins) rec.bestWins = seasonRes.userStanding.w;
    seasonRes.userTeam.batters.forEach((b) => {
      if (b.stats.hr > rec.bestHr) rec.bestHr = b.stats.hr;
      if (b.metrics.avg > rec.bestAvg) rec.bestAvg = b.metrics.avg;
    });
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
    } catch (e) {}
  }

  function saveCSChampionRecord() {
    const rec = loadRecords();
    rec.csWins = (rec.csWins || 0) + 1;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
    } catch (e) {}
  }

  // =========================================================
  // アプリ状態
  // =========================================================
  const state = {
    phase: 'title', // 'title' | 'create' | 'draft' | 'roulette' | 'lineup' | 'result' | 'cs'
    teamName: 'ゴールデンライト',
    draftPicks: 16,      // ドラフト1位(マイ選手)＋残り16名を1人ずつ自由指名（計17名）
    campTurns: 5,        // 5クール固定
    nextName: null,

    // マイ選手作成＆12年スロット育成（ドラフト1位指名）状態
    createStep: 'setup',     // 'setup' | 'talent' | 'slot' | 'ceremony' | 'reveal'
    createName: '黄金 翼',
    createPosId: 'SS',
    currentTalent: null,     // リセマラで抽選された現在の素質
    rerollTalentCount: 0,    // リセマラ回数カウンタ
    myPlayer: null,
    lifeYearIdx: 0,          // 0(小1)〜11(高3)
    lifeEp: 2,               // 努力ポイント（当たり強化3EP／1リール引き直し2EP）
    slotFeverTurns: 0,       // 残りFEVERターン数（1〜数ターン高成長確率UP）
    // 12年間トータルの回数制限スキル（育成の切り札：すべて12年間で1回限定！）
    slotTrainEpLeft: 1,      // 特訓：即時EP+3獲得（12年で1回）
    slotSwapLeft: 1,         // 2つの出目を交換（12年で1回）
    slotShuffleLeft: 1,      // 全出目シャッフル＋最低値+1（12年で1回）
    slotLimitBoostLeft: 1,   // このターンの全上昇値1.5倍（12年で1回限定！）
    slotSwapMode: false,
    slotSwapFirst: null,
    slotTurnLimitBoosted: false,
    slotTurnRerollUsed: false,
    slotTurnSwapUsed: false,
    slotTurnShuffleUsed: false,
    slotPhase: 'idle',       // 'idle' | 'spinning' | 'stopped' | 'applied'
    slotBoosted: false,
    slotReelDefs: [],
    slotReels: [],           // [{ spinning, displayVal, result: {val, tier} | null }]
    slotTimerId: null,
    promoteTimers: [],
    slotBeforeSnap: null,
    slotSummary: null,
    lifeHistory: [],
    ceremonyDrawn: false,
    draft1Contract: null,

    // ドラフト状態
    draftPlan: [],
    pickIndex: 0,
    rerollsLeft: 4,
    currentChoices: [],
    roster: [],
    showCoverageList: false,
    showRosterDrawer: false,

    // ルーレット成長状態
    campTurn: 1,
    campStep: 'choose',  // 'choose' | 'pick_target' | 'board' | 'done'
    campMenus: [],
    selectedMenu: null,
    selectedTargetId: null,
    sp: 3,
    feverGauge: 0,
    isFeverActive: false,
    gambitUsedThisTurn: false,
    doubleUpLeft: 2,
    doubleUpDoneThisTurn: false,
    modToast: '',
    activeSegments: [],
    beforeSnap: null,
    wheelAngle: 0,
    wheelSpinning: false,
    wheelAnimId: null,
    wheelSkipFn: null,
    turnResult: null,

    // オーダー＆守備配置・ベンチ状態
    lineupTab: 'position',   // 'position' | 'order'
    assignments: null,       // { C: player, '1B': player, ..., SP: player, RP: player }
    bench: [],               // [player, ...]
    battingOrder: [],        // ['CF', 'SS', ...] 野手9枠の打順
    selectedPosRef: null,    // { type: 'slot', slotId } | { type: 'bench', index }
    swapOrderIdx: null,

    // 結果＆クライマックスシリーズ状態
    seasonResult: null,
    resultSortKey: 'order',
    resultSortAsc: true,
    csState: null,
    simStepIdx: 0,
    simTimers: []
  };

  const rootEl = document.getElementById('app-root');
  const phaseBarEl = document.getElementById('phase-bar');
  const modalEl = document.getElementById('player-modal');
  const modalTitleEl = document.getElementById('modal-title');
  const modalBodyEl = document.getElementById('modal-body');

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function rankHtml(val, sizeCls) {
    const r = GR.getRank(val);
    const sz = sizeCls ? ' ' + sizeCls : '';
    return '<span class="rank-badge ' + r.cls + sz + '">' + r.code + '</span>';
  }

  function gradeHtml(player) {
    const g = GR.getPlayerGrade(player);
    return '<span class="grade-pill ' + g.cls + '">' + g.code + '</span>';
  }

  function growthHtml(player, showLabel) {
    const gi = GR.getGrowthInfo(player.growth);
    const extra = showLabel ? ' ' + gi.label : '';
    return '<span class="growth-badge ' + gi.cls + '">成長<b>' + gi.code + '</b>' + extra + '</span>';
  }

  function fitHtml(fit, withLabel) {
    return '<span class="fit-badge ' + fit.cls + '">' + fit.code + (withLabel ? ' ' + fit.label : '') + '</span>';
  }

  function aptSummaryText(player) {
    if (GR.isLegendTwoWay(player)) {
      return '得意:先◎・指◎（投手＆DH 同時起用可!!）';
    }
    const mainLbl = GR.getSlotDef(player.mainPos) ? GR.getSlotDef(player.mainPos).label : player.posLabel;
    const subLbls = (player.subPos || []).map((id) => {
      const d = GR.getSlotDef(id);
      return d ? d.label : id;
    });
    return '得意:' + mainLbl + '◎' + (subLbls.length > 0 ? ' / 可:' + subLbls.join('・') + '○' : '');
  }

  function traitsHtml(traits) {
    if (!traits || traits.length === 0) return '';
    return traits.map((tid) => {
      const tr = GR.TRAITS[tid];
      if (!tr) return '';
      return '<span class="trait-chip trait-' + tr.type + '">' + esc(tr.name) + '</span>';
    }).join(' ');
  }

  function updateHeader() {
    if (state.phase === 'title') {
      phaseBarEl.classList.add('hidden');
      return;
    }
    phaseBarEl.classList.remove('hidden');
    const order = ['create', 'draft', 'roulette', 'lineup', 'result'];
    const curIdx = (state.phase === 'cs' || state.phase === 'simulating') ? 4 : order.indexOf(state.phase);
    phaseBarEl.querySelectorAll('.phase-step').forEach((el) => {
      const p = el.getAttribute('data-phase');
      const idx = order.indexOf(p);
      el.classList.toggle('active', idx === curIdx);
      el.classList.toggle('done', idx < curIdx);
    });
  }

  function render() {
    updateHeader();
    if (state.phase === 'title') renderTitle();
    else if (state.phase === 'create') renderCreate();
    else if (state.phase === 'draft') renderDraft();
    else if (state.phase === 'roulette') renderRoulette();
    else if (state.phase === 'lineup') renderLineup();
    else if (state.phase === 'simulating') renderSimulating();
    else if (state.phase === 'result') renderResult();
    else if (state.phase === 'cs') renderCS();
  }

  // =========================================================
  // 1. タイトル画面（ドラフト回数13回・特訓5クール固定でシンプル開始）
  // =========================================================
  function renderTitle() {
    const rec = loadRecords();

    rootEl.innerHTML =
      '<div class="title-masthead">' +
        '<div class="masthead-kicker">PENNANT BUILDER / 143 GAMES</div>' +
        '<h1 class="masthead-title">GOLDEN RIGHT</h1>' +
        '<p class="masthead-sub">小1〜高3の12年育成 × 自由ドラフト × 盤面改造ルーレット</p>' +
      '</div>' +

      '<div class="sheet-card">' +
        '<h2 class="section-label">球団エントリー<span class="section-sub">野手9＋投手5＋ベンチ3（計17名）</span></h2>' +
        '<div class="field-group">' +
          '<label class="field-label" for="input-team-name">球団名</label>' +
          '<input class="text-input" id="input-team-name" type="text" maxlength="14" value="' + esc(state.teamName) + '" />' +
        '</div>' +

        '<div class="record-grid" style="margin-bottom:12px;">' +
          '<div class="record-box"><div class="rec-k">1. ドラフト1位育成</div><div class="rec-v" style="font-size:15px;">小1〜高3（12年）</div></div>' +
          '<div class="record-box"><div class="rec-k">2. 自由ドラフト</div><div class="rec-v" style="font-size:15px;">16回（1人ずつ）</div></div>' +
          '<div class="record-box"><div class="rec-k">3. チーム特訓</div><div class="rec-v" style="font-size:15px;">5クール</div></div>' +
          '<div class="record-box"><div class="rec-k">4. ペナント＆CS</div><div class="rec-v" style="font-size:15px;">143試合＋CS</div></div>' +
        '</div>' +

        '<button type="button" class="btn btn-primary btn-block" id="btn-start-game">ドラフト1位選手を作成する →</button>' +
      '</div>' +

      '<div class="sheet-card soft">' +
        '<h2 class="section-label">球団レコード<span class="section-sub">通算 ' + rec.runs + ' シーズン</span></h2>' +
        '<div class="record-grid">' +
          '<div class="record-box"><div class="rec-k">リーグ優勝 / CS制覇</div><div class="rec-v">' + rec.championships + ' / ' + (rec.csWins || 0) + ' 回</div></div>' +
          '<div class="record-box"><div class="rec-k">最多勝利</div><div class="rec-v">' + (rec.bestWins || '-') + ' 勝</div></div>' +
          '<div class="record-box"><div class="rec-k">個人最多HR</div><div class="rec-v">' + (rec.bestHr || '-') + ' 本</div></div>' +
          '<div class="record-box"><div class="rec-k">個人最高打率</div><div class="rec-v">' + (rec.bestAvg > 0 ? GR.formatAvg(rec.bestAvg) : '-') + '</div></div>' +
        '</div>' +
      '</div>';

    document.getElementById('input-team-name').addEventListener('input', (e) => {
      state.teamName = e.target.value;
    });

    document.getElementById('btn-start-game').addEventListener('click', () => {
      Sound.tap();
      startNewRun();
    });
  }

  function clearSimTimers() {
    if (state.simTimers && state.simTimers.length > 0) {
      state.simTimers.forEach((id) => clearTimeout(id));
      state.simTimers = [];
    }
  }

  function clearPromoteTimers() {
    if (state.promoteTimers && state.promoteTimers.length > 0) {
      state.promoteTimers.forEach((id) => clearTimeout(id));
      state.promoteTimers = [];
    }
  }

  function stopSlotInterval() {
    if (state.slotTimerId) {
      clearInterval(state.slotTimerId);
      state.slotTimerId = null;
    }
  }

  function startNewRun() {
    stopSlotInterval();
    clearPromoteTimers();
    clearSimTimers();
    state.teamName = (state.teamName || '').trim() || 'ゴールデンライト';
    state.nextName = GR.createNameGenerator();
    state.roster = [];
    state.phase = 'create';
    state.createStep = 'setup';
    state.rerollTalentCount = 0;
    state.currentTalent = null;
    state.myPlayer = null;
    state.lifeYearIdx = 0;
    state.lifeEp = 3;
    state.slotFeverTurns = 0;
    state.slotPhase = 'idle';
    state.slotBoosted = false;
    state.slotReelDefs = [];
    state.slotReels = [];
    state.slotBeforeSnap = null;
    state.slotSummary = null;
    state.lifeHistory = [];
    state.ceremonyDrawn = false;
    state.draft1Contract = null;
    state.seasonResult = null;
    state.csState = null;
    state.wheelAngle = 0;
    state.wheelSpinning = false;
    render();
    global.scrollTo(0, 0);
  }

  // =========================================================
  // 1.5 マイ選手「才能リセマラ＆小1〜高3 伸び値スロット」＆ドラフト1位入団演出
  // =========================================================
  function renderMyPlayerCard(p, showBadgeText) {
    const isP = p.role === 'pitcher' && !p.twoWay;
    const grade = GR.getPlayerGrade(p);
    const ovr = GR.playerOverall(p);
    const stats = p.twoWay
      ? [
          { key: 'meet', label: 'ミート' }, { key: 'power', label: 'パワー' },
          { key: 'stuff', label: '球威' },  { key: 'breakBall', label: '変化' }
        ]
      : (isP
          ? [{ key: 'stuff', label: '球威' }, { key: 'control', label: '制球' }, { key: 'breakBall', label: '変化' }]
          : [{ key: 'meet', label: 'ミート' }, { key: 'power', label: 'パワー' }, { key: 'speed', label: '走力' }, { key: 'field', label: '守備' }]
        );
    const colsCls = stats.length === 3 ? 'cols-3' : 'cols-4';

    const statsRowHtml = stats.map((sd) => {
      const val = p[sd.key];
      return (
        '<div class="dc-stat-cell">' +
          '<span class="dc-stat-lbl">' + sd.label + '</span>' +
          '<div class="dc-stat-main">' +
            rankHtml(val, 'rank-lg') +
            '<span class="dc-stat-num">' + val + '</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    return (
      '<article class="draft-card my-draft-card card-' + grade.cls + '">' +
        '<div class="dc-card-head">' +
          '<div class="dc-card-id">' +
            '<span class="grade-pill dc-grade-lg ' + grade.cls + '">' + grade.code + '</span>' +
            '<span class="pos-chip dc-pos-lg ' + (isP ? 'pitcher' : '') + '">' + esc(p.posLabel) + '</span>' +
            '<div class="dc-name-wrap">' +
              '<div class="dc-card-name">' + esc(p.name) + ' <span class="draft1-badge">' + esc(showBadgeText || '育成中') + '</span></div>' +
              '<div class="dc-card-apt">' + esc(aptSummaryText(p)) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="dc-card-ovr">' +
            '<span class="dc-card-ovr-lbl">総合力</span>' +
            '<span class="dc-card-ovr-val">' + ovr + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="dc-stats-row ' + colsCls + '">' + statsRowHtml + '</div>' +

        '<div class="dc-meta-row">' +
          growthHtml(p, true) +
          (p.twoWay ? '<span class="stamp-gem">二刀流</span>' : '') +
          (p.talentRarity === 'unique' && p.talentName ? '<span class="unique-talent-badge">UNIQUE：' + esc(p.talentName) + '</span>' : '') +
          p.tags.map((t) => '<span class="tag-pill">' + esc(GR.TAGS[t].name) + '</span>').join(' ') +
          traitsHtml(p.traits) +
        '</div>' +
      '</article>'
    );
  }

  function startSlotYear(yearIdx) {
    stopSlotInterval();
    clearPromoteTimers();
    state.lifeYearIdx = yearIdx;
    state.createStep = 'slot';
    state.slotPhase = 'idle';
    state.slotBoosted = false;
    state.slotSwapMode = false;
    state.slotSwapFirst = null;
    state.slotTurnLimitBoosted = false;
    state.slotTurnRerollUsed = false;
    state.slotTurnSwapUsed = false;
    state.slotTurnShuffleUsed = false;
    state.slotReelDefs = GR.getPlayerSlotReels(state.myPlayer);
    state.slotReels = state.slotReelDefs.map(() => ({
      spinning: false,
      displayVal: '?',
      result: null,
      promoting: null,
      promoted: false,
      limitBoosted: false
    }));
    state.slotBeforeSnap = null;
    state.slotSummary = null;
  }

  function enterDraftCeremony() {
    stopSlotInterval();
    clearPromoteTimers();
    state.draft1Contract = GR.buildDraft1Contract(state.myPlayer);
    state.ceremonyDrawn = false;
    state.createStep = 'ceremony';
    renderCreate();
    global.scrollTo(0, 0);
  }

  function autoFinishRemainingYears() {
    stopSlotInterval();
    clearPromoteTimers();
    const p = state.myPlayer;
    const reelDefs = GR.getPlayerSlotReels(p);
    for (let y = state.lifeYearIdx; y < GR.GRADES_TIMELINE.length; y++) {
      const info = GR.GRADES_TIMELINE[y];
      const isFever = state.slotFeverTurns > 0;
      const useBoost = y >= 9 && state.lifeEp >= GR.SLOT_BOOST_COST;
      if (useBoost) state.lifeEp -= GR.SLOT_BOOST_COST;
      const results = reelDefs.map(() => GR.rollSlotEntry(info.era, useBoost, p, isFever));
      const sum = GR.applySlotResults(p, y, reelDefs, results, isFever);
      state.lifeEp += sum.epGain;
      if (state.slotFeverTurns > 0) state.slotFeverTurns -= 1;
      if (sum.feverGain > 0) state.slotFeverTurns = Math.min(4, state.slotFeverTurns + sum.feverGain);
      const recStr = reelDefs.map((rd, i) => rd.label.slice(0, 1) + '+' + results[i].val).join(' ');
      state.lifeHistory.push(info.grade + '：' + recStr + (sum.bonuses.length ? ' ★' : ''));
    }
    enterDraftCeremony();
  }

  function startAllReelsSpinning() {
    stopSlotInterval();
    clearPromoteTimers();
    state.slotPhase = 'spinning';
    state.slotSwapMode = false;
    state.slotSwapFirst = null;
    state.slotReels.forEach((r) => {
      r.spinning = true;
      r.result = null;
      r.promoting = null;
      r.promoted = false;
      r.justHit = null;
    });
    renderCreate();
    beginSlotTicker();
  }

  function beginSlotTicker() {
    stopSlotInterval();
    const yInfo = GR.GRADES_TIMELINE[state.lifeYearIdx];
    const table = GR.getSlotTable(yInfo.era, state.slotBoosted, state.slotFeverTurns > 0);
    const mult = state.myPlayer.slotMult || 1;
    let tickStep = 0;

    state.slotTimerId = setInterval(() => {
      let anySpin = false;
      tickStep += 1;
      state.slotReels.forEach((r, idx) => {
        if (!r.spinning) return;
        anySpin = true;
        const sample = table[(tickStep + idx * 2) % table.length];
        const v = Math.max(1, Math.round(sample.val * mult));
        r.displayVal = '+' + v;
        const el = document.getElementById('slot-val-' + idx);
        if (el) el.textContent = r.displayVal;
      });
      if (tickStep % 2 === 0 && anySpin) Sound.tick(1.05);
      if (!anySpin) stopSlotInterval();
    }, 60);
  }

  function stopSingleReel(idx) {
    const r = state.slotReels[idx];
    if (!r || !r.spinning) return;
    const yInfo = GR.GRADES_TIMELINE[state.lifeYearIdx];
    const entry = GR.rollSlotEntry(yInfo.era, state.slotBoosted, state.myPlayer, state.slotFeverTurns > 0);
    r.spinning = false;
    r.result = entry;

    // ごく稀に発生する「+0 → 超高数値へ昇格！」逆転演出
    if (entry.isFakeout) {
      const targetYearIdx = state.lifeYearIdx;
      r.promoting = 'zero';
      r.promoted = false;
      r.displayVal = '+0';
      r.justHit = null;
      Sound.fakeoutZero();

      const allStopped = state.slotReels.every((x) => !x.spinning);
      if (allStopped) {
        stopSlotInterval();
        state.slotPhase = 'promoting';
      }
      renderCreate();

      // 第2段階：0.45秒後にビリビリ予兆＆チャージ音
      const tCharge = setTimeout(() => {
        if (state.createStep !== 'slot' || state.lifeYearIdx !== targetYearIdx || state.slotReels[idx] !== r) return;
        r.promoting = 'charge';
        Sound.promoteCharge();
        renderCreate();
      }, 450);

      // 第3段階：0.98秒後にド派手に超昇格!!
      const tReveal = setTimeout(() => {
        if (state.createStep !== 'slot' || state.lifeYearIdx !== targetYearIdx || state.slotReels[idx] !== r) return;
        r.promoting = null;
        r.promoted = true;
        r.displayVal = '+' + entry.val;
        r.justHit = 'promote';

        Sound.promoteBoom();
        triggerFlash();
        burstConfetti(32);

        const rd = state.slotReelDefs[idx];
        const statName = rd ? rd.label : '能力';
        showCutin(
          'REVERSAL PROMOTION',
          '+0 → +' + entry.val + ' 超昇格!!',
          statName + 'がまさかの大逆転覚醒！驚異の伸び幅を叩き出した！',
          'fever',
          30
        );

        const allDone = state.slotReels.every((x) => !x.spinning && !x.promoting);
        if (allDone) {
          stopSlotInterval();
          state.slotPhase = 'stopped';
        }
        renderCreate();

        const cab = document.getElementById('slot-cabinet');
        if (cab) {
          cab.classList.add('hit-shake');
          setTimeout(() => cab.classList.remove('hit-shake'), 380);
        }
        setTimeout(() => { if (r) r.justHit = null; }, 750);
      }, 980);

      state.promoteTimers.push(tCharge, tReveal);
      return;
    }

    r.promoting = null;
    r.promoted = false;
    r.displayVal = '+' + entry.val;
    r.justHit = entry.tier === 'gold' ? 'gold' : (entry.tier === 'high' ? 'high' : null);

    if (entry.tier === 'gold') {
      Sound.jackpotHit();
      triggerFlash();
      burstConfetti(18);
    } else if (entry.tier === 'high') {
      Sound.highHit();
    } else {
      Sound.tick(0.85);
    }

    const allStopped = state.slotReels.every((x) => !x.spinning);
    if (allStopped) {
      stopSlotInterval();
      const anyPromoting = state.slotReels.some((x) => !!x.promoting);
      state.slotPhase = anyPromoting ? 'promoting' : 'stopped';
    }
    renderCreate();

    // 高い強化幅が出た瞬間に筐体シェイク
    if (entry.tier === 'gold' || entry.tier === 'high') {
      const cab = document.getElementById('slot-cabinet');
      if (cab) {
        cab.classList.add('hit-shake');
        setTimeout(() => cab.classList.remove('hit-shake'), 340);
      }
    }
    // 次回再描画でアニメが再発火しないよう1フレーム後にクリア
    setTimeout(() => { if (r) r.justHit = null; }, 450);
  }

  function stopAllReelsSequentially() {
    const spinningIndices = [];
    state.slotReels.forEach((r, i) => { if (r.spinning) spinningIndices.push(i); });
    if (spinningIndices.length === 0) return;

    spinningIndices.forEach((rIdx, seq) => {
      setTimeout(() => {
        if (state.createStep === 'slot' && state.slotReels[rIdx] && state.slotReels[rIdx].spinning) {
          stopSingleReel(rIdx);
        }
      }, seq * 130);
    });
  }

  function rerollSingleReel(idx) {
    if (state.lifeEp < GR.SLOT_REROLL_COST || state.slotPhase !== 'stopped') return;
    if (state.slotTurnRerollUsed || state.slotTurnLimitBoosted) return;
    state.lifeEp -= GR.SLOT_REROLL_COST;
    state.slotTurnRerollUsed = true;
    state.slotSwapMode = false;
    state.slotSwapFirst = null;
    Sound.mod();
    state.slotPhase = 'spinning';
    state.slotReels[idx].spinning = true;
    state.slotReels[idx].result = null;
    state.slotReels[idx].promoting = null;
    state.slotReels[idx].promoted = false;
    state.slotReels[idx].justHit = null;
    renderCreate();
    beginSlotTicker();
  }

  // 切り札1：特訓（12年で1回限定・即時EP +3 獲得！回転前でも停止後でも発動可）
  function executeSlotTrainEp() {
    if (state.slotTrainEpLeft <= 0) return;
    if (state.slotPhase !== 'idle' && state.slotPhase !== 'stopped') return;
    state.slotTrainEpLeft -= 1;
    state.lifeEp += 3;
    Sound.fanfare('good');
    showCutin(
      'SPECIAL TRAINING',
      '特訓完了！ 努力EP +3!!',
      '血のにじむ特訓で努力ポイントを一気に蓄えた！（現在 ' + state.lifeEp + ' EP）',
      'gold',
      22
    );
    renderCreate();
  }

  // 切り札2：2つのリールの出目を交換（12年で1回限定）
  function handleSwapTap(idx) {
    if (!state.slotSwapMode || state.slotPhase !== 'stopped') return;
    if (state.slotSwapFirst === null) {
      state.slotSwapFirst = idx;
      Sound.tap();
      renderCreate();
      return;
    }
    if (state.slotSwapFirst === idx) {
      state.slotSwapFirst = null;
      Sound.tap();
      renderCreate();
      return;
    }
    const a = state.slotReels[state.slotSwapFirst];
    const b = state.slotReels[idx];
    const tmpRes = a.result;
    const tmpDisp = a.displayVal;
    const tmpProm = a.promoted;
    a.result = b.result; a.displayVal = b.displayVal; a.promoted = b.promoted;
    b.result = tmpRes;   b.displayVal = tmpDisp;      b.promoted = tmpProm;
    a.justHit = 'high';
    b.justHit = 'high';

    state.slotSwapLeft -= 1;
    state.slotTurnSwapUsed = true;
    state.slotSwapMode = false;
    state.slotSwapFirst = null;
    Sound.highHit();
    renderCreate();
    setTimeout(() => { a.justHit = null; b.justHit = null; }, 450);
  }

  // 切り札3：全出目シャッフル＋最低値+1おまけ（12年で1回）
  function executeSlotShuffle() {
    if (state.slotPhase !== 'stopped' || state.slotTurnLimitBoosted) return;
    if (state.slotShuffleLeft <= 0 || state.slotTurnShuffleUsed) return;
    const n = state.slotReels.length;
    const orig = state.slotReels.map((r) => ({
      result: r.result, displayVal: r.displayVal, promoted: r.promoted
    }));
    const indices = orig.map((_, i) => i);
    // できるだけ元の並びと変わるようにシャッフル
    let perm = indices.slice();
    for (let attempt = 0; attempt < 8; attempt++) {
      perm = GR.shuffle(indices);
      if (perm.some((pIdx, i) => pIdx !== i)) break;
    }
    perm.forEach((srcIdx, dstIdx) => {
      const r = state.slotReels[dstIdx];
      r.result = Object.assign({}, orig[srcIdx].result);
      r.displayVal = orig[srcIdx].displayVal;
      r.promoted = orig[srcIdx].promoted;
      r.justHit = 'high';
    });
    // 最低値リールを1つ +1 底上げのおまけ
    let minIdx = 0;
    for (let i = 1; i < n; i++) {
      if (state.slotReels[i].result.val < state.slotReels[minIdx].result.val) minIdx = i;
    }
    state.slotReels[minIdx].result.val += 1;
    state.slotReels[minIdx].displayVal = '+' + state.slotReels[minIdx].result.val;

    state.slotShuffleLeft -= 1;
    state.slotTurnShuffleUsed = true;
    state.slotSwapMode = false;
    state.slotSwapFirst = null;
    Sound.highHit();
    renderCreate();
    setTimeout(() => { state.slotReels.forEach((r) => { r.justHit = null; }); }, 450);
  }

  // 切り札4：このターンの全上昇値 1.5倍ブースト（12年間で1回限定！）
  function executeTurnLimitBoost() {
    if (state.slotPhase !== 'stopped') return;
    if (state.slotLimitBoostLeft <= 0 || state.slotTurnLimitBoosted) return;

    state.slotLimitBoostLeft -= 1;
    state.slotTurnLimitBoosted = true;
    state.slotSwapMode = false;
    state.slotSwapFirst = null;

    state.slotReels.forEach((r) => {
      if (!r.result) return;
      const nextVal = Math.max(r.result.val + 1, Math.round(r.result.val * 1.5));
      // tierは元のまま維持（金目確定フィーバーの二重暴発を防ぐ）
      r.result = Object.assign({}, r.result, { val: nextVal });
      r.displayVal = '+' + nextVal;
      r.limitBoosted = true;
      r.justHit = 'promote';
    });

    Sound.feverFanfare();
    triggerFlash();
    burstConfetti(36);
    const totalAfter = state.slotReels.reduce((s, r) => s + (r.result ? r.result.val : 0), 0);
    showCutin(
      'LIMIT BOOST ×1.5',
      '全上昇値 1.5倍!!（計 +' + totalAfter + '）',
      '12年間で1度きりの限界突破ブースト発動!!',
      'fever',
      34
    );
    renderCreate();

    const cab = document.getElementById('slot-cabinet');
    if (cab) {
      cab.classList.add('hit-shake');
      setTimeout(() => cab.classList.remove('hit-shake'), 380);
    }
    setTimeout(() => { state.slotReels.forEach((r) => { r.justHit = null; }); }, 700);
  }

  function commitSlotYear() {
    if (state.slotPhase !== 'stopped') return;
    const p = state.myPlayer;
    const yInfo = GR.GRADES_TIMELINE[state.lifeYearIdx];
    const wasFever = state.slotFeverTurns > 0;
    state.slotBeforeSnap = GR.snapshotRoster([p])[0];
    const results = state.slotReels.map((r) => r.result);
    const sum = GR.applySlotResults(p, state.lifeYearIdx, state.slotReelDefs, results, wasFever);
    state.lifeEp += sum.epGain;

    // FEVER残りターン消化 → 新規突入または延長！
    if (wasFever) state.slotFeverTurns = Math.max(0, state.slotFeverTurns - 1);
    if (sum.feverGain > 0) {
      state.slotFeverTurns = Math.min(4, state.slotFeverTurns + sum.feverGain);
      const feverMsg = (wasFever ? 'FEVER延長!! +' : 'FEVER突入!! ') + sum.feverGain + '学年分（残り' + state.slotFeverTurns + '学年、高成長が出やすい！）';
      sum.bonuses.unshift(feverMsg);
      Sound.feverFanfare();
      showCutin(
        wasFever ? 'FEVER EXTENDED' : 'SUPER GROWTH MODE',
        wasFever ? 'FEVER 延長!!' : 'FEVER TIME 突入!!',
        '残り ' + state.slotFeverTurns + ' 学年 — 高強化＆虹目確率が大幅UP！',
        'fever',
        36
      );
    } else if (sum.totalGain >= (state.lifeYearIdx >= 9 ? 28 : 18) || sum.isFever) {
      Sound.jackpotHit();
      showCutin(
        'BIG GROWTH',
        '大成長 +' + sum.totalGain + '!!',
        '圧倒的な伸びでスカウトの度肝を抜いた！',
        'gold',
        26
      );
    } else {
      Sound.fanfare('good');
    }

    state.slotSummary = sum;
    state.slotPhase = 'applied';

    const recStr = state.slotReelDefs.map((rd, i) => rd.label.slice(0, 1) + '+' + results[i].val).join(' ');
    state.lifeHistory.push(yInfo.grade + '：' + recStr + (sum.bonuses.length ? '（' + sum.bonuses[0] + '）' : ''));

    renderCreate();
  }

  function renderCreate() {
    // 0. 名前＆ポジション入力画面（ここではまだ特性を出さない）
    if (state.createStep === 'setup') {
      const posButtonsHtml = GR.CREATE_POSITIONS.map((opt) =>
        '<button type="button" class="pos-opt-btn ' + (state.createPosId === opt.id ? 'active' : '') + '" data-cpos="' + opt.id + '">' +
          '<strong>' + esc(opt.label) + '</strong>' +
          '<span>' + esc(opt.name) + '</span>' +
        '</button>'
      ).join('');

      rootEl.innerHTML =
        '<div class="sheet-card">' +
          '<h2 class="section-label">ドラフト1位選手を小1から育てる<span class="section-sub">小1〜高3スロット育成</span></h2>' +
          '<p style="font-size:12px;color:var(--ink-muted);margin:0 0 10px;">選手名と目指すポジションを決定すると、生まれ持った<strong>ランダム才能・特性</strong>が明らかになります。</p>' +

          '<div class="field-group">' +
            '<label class="field-label" for="input-my-name">選手名（あの伝説の名を入れると…？）</label>' +
            '<div style="display:flex;gap:6px;">' +
              '<input class="text-input" id="input-my-name" type="text" maxlength="20" value="' + esc(state.createName) + '" style="flex:1;" />' +
              '<button type="button" class="btn btn-outline btn-sm" id="btn-rand-name">ランダム</button>' +
            '</div>' +
          '</div>' +

          '<div class="field-group">' +
            '<label class="field-label">目指す得意ポジション（全12ポジション）</label>' +
            '<div class="pos-select-grid">' + posButtonsHtml + '</div>' +
          '</div>' +

          '<button type="button" class="btn btn-primary btn-block" id="btn-confirm-profile">決定して才能を診断する！ →</button>' +
        '</div>';

      document.getElementById('input-my-name').addEventListener('input', (e) => {
        state.createName = e.target.value;
      });

      document.getElementById('btn-rand-name').addEventListener('click', () => {
        Sound.tap();
        state.createName = state.nextName(false);
        renderCreate();
      });

      rootEl.querySelectorAll('[data-cpos]').forEach((btn) => {
        btn.addEventListener('click', () => {
          Sound.tap();
          state.createPosId = btn.getAttribute('data-cpos');
          renderCreate();
        });
      });

      document.getElementById('btn-confirm-profile').addEventListener('click', () => {
        state.createName = (state.createName || '').trim() || '黄金 翼';
        state.rerollTalentCount = 1;
        state.currentTalent = GR.rollRandomTalent(state.createName, state.createPosId);
        const r = state.currentTalent.rarity;
        if (r === 'legend' || r === 'ur' || r === 'ssr' || r === 'unique') Sound.fanfare('jackpot');
        else Sound.mod();
        state.createStep = 'talent';
        renderCreate();
        global.scrollTo(0, 0);
      });
      return;
    }

    // 0.5 名前＆ポジション決定後の「ランダム才能・特性」発表画面（一発決定）
    if (state.createStep === 'talent') {
      const tl = state.currentTalent;
      const isLegendName = !!GR.detectLegendProfile(state.createName);
      const isUniqueName = tl.rarity === 'unique';
      const posDef = GR.getSlotDef(state.createPosId) || GR.getSlotDef('SS');

      const talentTagsHtml = (tl.tags || []).map((t) =>
        '<span class="tag-pill">' + esc(GR.TAGS[t].name) + '</span>'
      ).join(' ');
      const talentTraitsHtml = traitsHtml(tl.initTraits || []);

      rootEl.innerHTML =
        '<div class="sheet-card">' +
          '<h2 class="section-label">才能診断の結果<span class="section-sub">' + esc(state.createName) + '（' + esc(posDef.name) + '）</span></h2>' +

          '<div class="talent-gacha-card rarity-' + tl.rarity + '">' +
            '<div class="tg-top">' +
              '<span class="tg-rarity">' + esc(tl.rarityLabel) + '</span>' +
              (isLegendName
                ? '<span style="font-size:10px;font-weight:800;opacity:0.9;">伝説の才能 確定発動!!</span>'
                : (isUniqueName ? '<span style="font-size:10px;font-weight:800;opacity:0.92;">ユニーク才能 発動！</span>' : '')) +
            '</div>' +
            '<div class="tg-name">' + esc(tl.name) + '</div>' +
            '<div class="tg-desc">' + esc(tl.desc) + '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">' +
              growthHtml({ growth: tl.growth }, true) +
              (tl.twoWay ? '<span class="stamp-gem">二刀流</span>' : '') +
              talentTagsHtml + ' ' + talentTraitsHtml +
            '</div>' +
          '</div>' +

          '<button type="button" class="btn btn-primary btn-block" id="btn-begin-create">この才能で小学1年生から育成開始！ →</button>' +
          '<button type="button" class="btn btn-outline btn-sm btn-block" id="btn-quick-create" style="margin-top:8px;">12年間をおまかせ高速育成してドラフト会場へ</button>' +
        '</div>';

      document.getElementById('btn-begin-create').addEventListener('click', () => {
        state.myPlayer = GR.createBaseMyPlayer(state.createName, state.createPosId, state.currentTalent);
        state.lifeEp = (state.myPlayer.legendTitle || state.myPlayer.twoWay) ? 3 : 2;
        state.slotFeverTurns = 0;
        state.slotTrainEpLeft = 1;
        state.slotSwapLeft = 1;
        state.slotShuffleLeft = 1;
        state.slotLimitBoostLeft = 1;
        state.lifeHistory = [];
        if (state.myPlayer.legendTitle) Sound.fanfare('jackpot');
        else Sound.tap();
        startSlotYear(0);
        renderCreate();
        global.scrollTo(0, 0);
      });

      document.getElementById('btn-quick-create').addEventListener('click', () => {
        Sound.tap();
        state.myPlayer = GR.createBaseMyPlayer(state.createName, state.createPosId, state.currentTalent);
        state.lifeEp = (state.myPlayer.legendTitle || state.myPlayer.twoWay) ? 3 : 2;
        state.slotFeverTurns = 0;
        state.lifeHistory = [];
        state.lifeYearIdx = 0;
        autoFinishRemainingYears();
      });
      return;
    }

    const p = state.myPlayer;
    const legendBarHtml = p.legendTitle
      ? '<div class="legend-awakening-bar">' +
          '<div class="legend-kicker">SECRET LEGEND AWAKENED</div>' +
          '<div class="legend-title-txt">【' + esc(p.legendTitle) + '】発動中！</div>' +
          '<div class="legend-sub-txt">' + esc(p.legendBanner) + '</div>' +
        '</div>'
      : '';

    // ドラフト会議・電光掲示板＆交渉権獲得演出（ceremony）
    if (state.createStep === 'ceremony') {
      const c = state.draft1Contract;
      const contestedText = c.isContested
        ? c.clubs + '球団競合・ドラフト1位抽選！！'
        : '単独1位指名！';

      rootEl.innerHTML =
        legendBarHtml +
        '<div class="draft-ceremony-board">' +
          '<div class="dc-header">NPB DRAFT MEETING — 第1回選択希望選手</div>' +
          '<div class="dc-team">' + esc(state.teamName) + '　第1巡選択希望</div>' +
          '<div class="dc-player-name">' + esc(p.name) + '</div>' +
          '<div class="dc-meta">' + esc(p.posName) + ' ／ 総合 ' + GR.playerOverall(p) + '（' + GR.getPlayerGrade(p).code + '）</div>' +
          '<div class="dc-contested">' + contestedText + '</div>' +
          (state.ceremonyDrawn
            ? '<div><div class="dc-negotiation-stamp">交渉権獲得！</div></div>' +
              '<p style="font-size:12px;color:#D8EFE2;margin:12px 0 0;">' + esc(state.teamName) + 'がドラフト1位交渉権を獲得しました！</p>'
            : '<p style="font-size:12px;color:#D8EFE2;margin:14px 0 0;">' + (c.isContested ? '運命の抽選箱へ手を伸ばす…！' : '壇上で指名が読み上げられた！') + '</p>'
          ) +
        '</div>' +
        renderMyPlayerCard(p, 'ドラ1指名') +
        (state.ceremonyDrawn
          ? '<button type="button" class="btn btn-gold btn-block" id="btn-to-press">入団会見＆契約発表へ進む →</button>'
          : '<button type="button" class="btn btn-red btn-block" id="btn-draw-envelope">' + (c.isContested ? '運命のクジを引く！' : '交渉権を確定する！') + '</button>'
        );

      if (!state.ceremonyDrawn) {
        document.getElementById('btn-draw-envelope').addEventListener('click', () => {
          Sound.fanfare('jackpot');
          state.ceremonyDrawn = true;
          renderCreate();
        });
      } else {
        document.getElementById('btn-to-press').addEventListener('click', () => {
          Sound.tap();
          state.createStep = 'reveal';
          renderCreate();
          global.scrollTo(0, 0);
        });
      }
      return;
    }

    // 入団会見＆契約金・背番号発表（reveal）
    if (state.createStep === 'reveal') {
      const c = state.draft1Contract;
      const historyHtml = state.lifeHistory.length > 0
        ? '<div class="sheet-card soft">' +
            '<h3 class="section-label">小1〜高3の歩み（12年間の軌跡）</h3>' +
            '<ul class="life-history-list">' +
              state.lifeHistory.map((h) => '<li>' + esc(h) + '</li>').join('') +
            '</ul>' +
          '</div>'
        : '';

      rootEl.innerHTML =
        legendBarHtml +
        '<div class="extra-banner">' +
          '<div class="extra-top-strip">' +
            '<span class="extra-stamp-label">号外・ドラ1入団決定</span>' +
            '<span class="extra-date">' + esc(state.teamName) + ' 入団会見</span>' +
          '</div>' +
          '<h1 class="extra-headline" style="padding-right:0;">' + esc(p.name) + '、背番号「' + esc(c.jersey) + '」で' + esc(state.teamName) + 'へドラフト1位入団！</h1>' +
        '</div>' +

        '<div class="contract-card">' +
          '<div class="contract-head">' +
            '<div class="jersey-plate"><small>NO.</small><strong>' + esc(c.jersey) + '</strong></div>' +
            '<div>' +
              '<div style="font-family:var(--font-serif);font-size:15px;font-weight:900;color:var(--green);">ドラフト1位 正式契約</div>' +
              '<div style="font-size:11px;color:var(--ink-muted);margin-top:2px;">' + esc(c.comment) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="contract-rows">' +
            '<div class="contract-row"><span>指名状況</span><strong>' + (c.isContested ? c.clubs + '球団競合の末に交渉権獲得' : '堂々の単独1位指名') + '</strong></div>' +
            '<div class="contract-row"><span>生まれ持った才能</span><strong>' + esc(p.talentName || '通常') + '</strong></div>' +
            '<div class="contract-row"><span>契約金</span><strong>' + esc(c.signingBonus) + '</strong></div>' +
            '<div class="contract-row"><span>推定年俸</span><strong>' + esc(c.salary) + '</strong></div>' +
          '</div>' +
        '</div>' +

        renderMyPlayerCard(p, 'ドラ1入団') +
        historyHtml +

        '<div class="sticky-bottom-bar">' +
          '<button type="button" class="btn btn-primary btn-block" id="btn-enter-draft">第2巡目以降のドラフト（残り16名）へ →</button>' +
        '</div>';

      document.getElementById('btn-enter-draft').addEventListener('click', () => {
        Sound.tap();
        enterDraftAfterFirstPick();
      });
      return;
    }

    // 小1〜高3：各ステータス伸び値スロット画面（slot）
    const yInfo = GR.GRADES_TIMELINE[state.lifeYearIdx];
    const scoutEval = GR.getScoutEval(p, yInfo.year);
    const colsCls = state.slotReelDefs.length === 3 ? 'cols-3' : 'cols-4';

    const timelineHtml =
      '<div class="life-timeline">' +
        GR.GRADES_TIMELINE.map((g, i) => {
          const cls = i < state.lifeYearIdx ? 'done' : (i === state.lifeYearIdx ? 'current' : '');
          return '<div class="lt-cell ' + cls + '">' + g.grade + '</div>';
        }).join('') +
      '</div>';

    const lifeHudHtml =
      '<div class="life-hud">' +
        '<div class="hud-box">' +
          '<div class="life-era-tag">' + esc(yInfo.eraName) + '</div>' +
          '<div class="hud-v" style="font-size:16px;">' + yInfo.grade + '（' + yInfo.age + '歳）</div>' +
        '</div>' +
        '<div class="hud-box">' +
          '<div class="hud-k">努力EP</div>' +
          '<div class="hud-v sp">' + state.lifeEp + ' EP</div>' +
        '</div>' +
        '<div class="hud-box">' +
          '<div class="hud-k">スカウト評価</div>' +
          '<div class="life-eval-pill ' + scoutEval.cls + '">' + esc(scoutEval.label) + '</div>' +
        '</div>' +
      '</div>';

    const reelsHtml = state.slotReelDefs.map((rd, idx) => {
      const r = state.slotReels[idx];
      const hitCls = r.justHit ? (' just-hit-' + r.justHit) : '';
      const swapPickCls = (state.slotSwapMode && state.slotSwapFirst === idx) ? ' swap-selected' : (state.slotSwapMode ? ' swap-target' : '');
      const clickableWin = state.slotPhase === 'stopped' && state.slotSwapMode;
      let tierCls = '';
      let subText = '待機';
      let calloutHtml = '';

      if (r.promoting === 'zero') {
        tierCls = 'tier-zero-fake';
        subText = '…!?';
      } else if (r.promoting === 'charge') {
        tierCls = 'tier-zero-fake promoting-charge';
        subText = '昇格!?';
        calloutHtml = '<span class="reel-callout promote">昇格!?</span>';
      } else if (r.result) {
        tierCls = 'tier-' + r.result.tier + (r.promoted ? ' promoted-reel' : '') + (r.limitBoosted ? ' promoted-reel' : '') + hitCls + swapPickCls;
        subText = state.slotTurnLimitBoosted
          ? '×1.5!!'
          : (r.promoted ? '超昇格!!' : (r.result.tier === 'gold' ? 'JACKPOT!' : (r.result.tier === 'high' ? '大伸び!' : 'UP')));
        calloutHtml = r.justHit === 'promote'
          ? '<span class="reel-callout promote">' + (state.slotTurnLimitBoosted ? '×1.5!!' : '超昇格!!') + '</span>'
          : (r.justHit === 'gold'
              ? '<span class="reel-callout gold">JACKPOT!!</span>'
              : (r.justHit === 'high' ? '<span class="reel-callout">大伸び!</span>' : ''));
      } else if (r.spinning) {
        tierCls = 'spinning';
        subText = 'SPIN';
      }

      let btnHtml = '';
      if (state.slotPhase === 'spinning') {
        btnHtml = '<button type="button" class="slot-stop-btn" data-stop-reel="' + idx + '" ' + (!r.spinning ? 'disabled' : '') + '>' +
          (r.spinning ? 'STOP' : (r.promoting ? '…!?' : '済')) +
        '</button>';
      } else if (state.slotPhase === 'promoting') {
        btnHtml = '<button type="button" class="slot-stop-btn" disabled>' + (r.promoting ? '昇格!?' : '待機') + '</button>';
      } else if (state.slotPhase === 'stopped') {
        if (state.slotSwapMode) {
          btnHtml = '<button type="button" class="slot-stop-btn swap-btn" data-win-reel="' + idx + '">' +
            (state.slotSwapFirst === idx ? '選択中' : 'これを選ぶ') +
          '</button>';
        } else {
          const canRerollOne = !state.slotTurnRerollUsed && !state.slotTurnLimitBoosted && state.lifeEp >= GR.SLOT_REROLL_COST;
          btnHtml = '<button type="button" class="slot-stop-btn reroll-btn" data-reroll-reel="' + idx + '" ' + (!canRerollOne ? 'disabled' : '') + '>' +
            (state.slotTurnRerollUsed ? '引直済' : '引直(' + GR.SLOT_REROLL_COST + 'EP)') +
          '</button>';
        }
      } else {
        btnHtml = '<button type="button" class="slot-stop-btn" disabled>—</button>';
      }

      return (
        '<div class="slot-reel" style="position:relative;">' +
          calloutHtml +
          '<div class="slot-reel-label">' + esc(rd.label) + '</div>' +
          '<div class="slot-window ' + tierCls + (clickableWin ? ' is-clickable' : '') + '" ' + (clickableWin ? ('data-win-reel="' + idx + '"') : '') + '>' +
            '<div class="slot-val" id="slot-val-' + idx + '">' + esc(r.displayVal) + '</div>' +
            '<div class="slot-sub">' + subText + '</div>' +
          '</div>' +
          btnHtml +
        '</div>'
      );
    }).join('');

    const isFeverNow = state.slotFeverTurns > 0;
    let controlsHtml = '';
    if (state.slotPhase === 'idle') {
      controlsHtml =
        '<div class="slot-controls-row">' +
          '<button type="button" class="slot-boost-btn ' + (state.slotBoosted ? 'on' : '') + '" id="btn-slot-boost" ' + (!state.slotBoosted && state.lifeEp < GR.SLOT_BOOST_COST ? 'disabled' : '') + '>' +
            (state.slotBoosted ? '強化ON!' : '当たり強化(' + GR.SLOT_BOOST_COST + 'EP)') +
          '</button>' +
          '<button type="button" class="btn btn-red" id="btn-slot-start" style="flex:1;">' + yInfo.grade + ' スロット回転！</button>' +
        '</div>';
    } else if (state.slotPhase === 'spinning') {
      controlsHtml =
        '<div class="slot-controls-row">' +
          '<button type="button" class="btn btn-gold btn-block" id="btn-slot-stop-all">全リール一斉ストップ！</button>' +
        '</div>';
    } else if (state.slotPhase === 'promoting') {
      controlsHtml =
        '<div class="slot-controls-row">' +
          '<button type="button" class="btn btn-gold btn-block" disabled>逆転昇格 演出中…！</button>' +
        '</div>';
    } else if (state.slotPhase === 'stopped') {
      const totalPreview = state.slotReels.reduce((s, r) => s + (r.result ? r.result.val : 0), 0);
      controlsHtml =
        '<div class="slot-controls-row">' +
          '<button type="button" class="btn btn-primary btn-block" id="btn-slot-commit">合計 +' + totalPreview + ' で確定する →</button>' +
        '</div>';
    } else if (state.slotPhase === 'applied') {
      const isLast = state.lifeYearIdx >= GR.GRADES_TIMELINE.length - 1;
      const nextLbl = isLast
        ? '運命のドラフト会議会場へ！！ →'
        : '次の学年へ（' + GR.GRADES_TIMELINE[state.lifeYearIdx + 1].grade + 'へ進む） →';
      controlsHtml =
        '<div class="slot-controls-row">' +
          '<button type="button" class="btn btn-primary btn-block" id="btn-next-year">' + nextLbl + '</button>' +
        '</div>';
    }

    let summaryHtml = '';
    if (state.slotPhase === 'applied' && state.slotSummary) {
      const sum = state.slotSummary;
      const diffs = GR.diffRoster([state.slotBeforeSnap], [p]);
      const gradeUpTag = diffs[0] && diffs[0].gradeUp ? '<span class="grade-up-tag">ランクUP ' + esc(diffs[0].gradeUp) + '</span>' : '';

      summaryHtml =
        '<div class="roulette-result-box ' + (sum.isFever ? 'jackpot' : '') + '">' +
          '<div class="rr-tag">' + yInfo.grade + ' 成長確定！' + (sum.epGain > 0 ? ' / 努力EP +' + sum.epGain : '') + '</div>' +
          '<div class="rr-headline">合計 +' + sum.totalGain + ' ポイント成長！</div>' +
          '<div style="font-size:12px;font-weight:800;color:var(--green);">' + gradeUpTag + esc(diffs[0] ? diffs[0].changes : '') + '</div>' +
          (sum.bonuses.length > 0
            ? '<ul class="rr-list" style="margin-top:5px;">' + sum.bonuses.map((b) => '<li><strong>' + esc(b) + '</strong></li>').join('') + '</ul>'
            : '') +
        '</div>';
    }

    const autoBtnHtml = (state.slotPhase === 'idle')
      ? '<button type="button" class="btn btn-outline btn-sm btn-block" id="btn-auto-rest" style="margin-top:8px;">残りの学年（' + yInfo.grade + '〜高3）をオート育成する</button>'
      : '';

    const feverLampsHtml = isFeverNow
      ? '<div class="fever-lamps">' + new Array(14).fill('<span class="fever-lamp"></span>').join('') + '</div>'
      : '';

    const feverBannerHtml = isFeverNow
      ? '<div class="slot-fever-banner">★ FEVER TIME（残り' + state.slotFeverTurns + '学年）— 高成長＆虹目確率UP中！ ★</div>'
      : '';

    const cabModeText = (isFeverNow && state.slotBoosted)
      ? '超FEVER発動中!!'
      : (isFeverNow ? 'FEVER中' : (state.slotBoosted ? '当たり強化中' : '各能力伸び値スロット'));

    // 育成の切り札パネル（すべて12年間で1回限定：確定ボタンの下に配置してボタン位置ズレゼロ！）
    const isStopped = state.slotPhase === 'stopped';
    const canTrainEp = (state.slotPhase === 'idle' || isStopped) && state.slotTrainEpLeft > 0;
    const canSwap = isStopped && state.slotSwapLeft > 0 && !state.slotTurnSwapUsed;
    const canShuffle = isStopped && !state.slotTurnLimitBoosted && state.slotShuffleLeft > 0 && !state.slotTurnShuffleUsed;
    const canLimitBoost = isStopped && state.slotLimitBoostLeft > 0 && !state.slotTurnLimitBoosted;

    const swapHintBanner = state.slotSwapMode
      ? '<div class="slot-swap-guide">' +
          '<span>' + (state.slotSwapFirst === null ? '⇄ 入れ替える1つ目のリールをタップ' : '⇄ 2つ目のリールをタップして交換！') + '</span>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-cancel-swap" style="padding:2px 8px;font-size:10px;">やめる</button>' +
        '</div>'
      : '';

    const skillsPanelHtml = (state.slotPhase === 'idle' || state.slotPhase === 'stopped' || state.slotPhase === 'spinning' || state.slotPhase === 'promoting')
      ? '<div class="slot-skills-card">' +
          '<div class="slot-skills-head">' +
            '<span>育成の切り札（各12年間で1回限定）</span>' +
            '<span class="slot-skills-sub">' + (isStopped ? '確定前に発動できます' : '特訓は回転前もOK') + '</span>' +
          '</div>' +
          swapHintBanner +
          '<div class="slot-skills-grid">' +
            '<button type="button" class="slot-skill-btn train-ep" id="btn-skill-train-ep" ' + (!canTrainEp ? 'disabled' : '') + '>' +
              '<strong>🔥 特訓（EP+3）</strong>' +
              '<span>' + (state.slotTrainEpLeft > 0 ? '残1回・即時EP獲得' : '使用済') + '</span>' +
            '</button>' +
            '<button type="button" class="slot-skill-btn ' + (state.slotSwapMode ? 'active' : '') + '" id="btn-skill-swap" ' + (!canSwap ? 'disabled' : '') + '>' +
              '<strong>⇄ 出目交換</strong>' +
              '<span>' + (state.slotSwapLeft > 0 ? '残1回・2能力を入替' : '使用済') + '</span>' +
            '</button>' +
            '<button type="button" class="slot-skill-btn" id="btn-skill-shuffle" ' + (!canShuffle ? 'disabled' : '') + '>' +
              '<strong>🔀 出目シャッフル(+1)</strong>' +
              '<span>' + (state.slotShuffleLeft > 0 ? '残1回・全出目入替＆最低+1' : '使用済') + '</span>' +
            '</button>' +
            '<button type="button" class="slot-skill-btn limit-boost" id="btn-skill-limit-boost" ' + (!canLimitBoost ? 'disabled' : '') + '>' +
              '<strong>⚡ 上昇1.5倍ブースト</strong>' +
              '<span>' + (state.slotLimitBoostLeft > 0 ? '残1回・このターン1.5倍!!' : '使用済') + '</span>' +
            '</button>' +
          '</div>' +
        '</div>'
      : '';

    rootEl.innerHTML =
      timelineHtml +
      lifeHudHtml +
      legendBarHtml +
      renderMyPlayerCard(p, yInfo.grade) +
      '<div class="slot-cabinet ' + (isFeverNow ? 'fever ' : '') + (state.slotBoosted ? 'boosted' : '') + '" id="slot-cabinet">' +
        feverLampsHtml +
        feverBannerHtml +
        '<div class="slot-cab-head">' +
          '<span>' + yInfo.grade + '：' + esc(yInfo.title) + '</span>' +
          '<span>' + cabModeText + '</span>' +
        '</div>' +
        '<div class="slot-reels-grid ' + colsCls + '">' + reelsHtml + '</div>' +
        controlsHtml +
      '</div>' +
      skillsPanelHtml +
      summaryHtml +
      autoBtnHtml;

    // イベント結線
    const boostBtn = document.getElementById('btn-slot-boost');
    if (boostBtn) {
      boostBtn.addEventListener('click', () => {
        if (state.slotBoosted) {
          state.slotBoosted = false;
          state.lifeEp += GR.SLOT_BOOST_COST;
          Sound.tap();
        } else if (state.lifeEp >= GR.SLOT_BOOST_COST) {
          state.slotBoosted = true;
          state.lifeEp -= GR.SLOT_BOOST_COST;
          Sound.mod();
        }
        renderCreate();
      });
    }

    const startBtn = document.getElementById('btn-slot-start');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        Sound.tap();
        startAllReelsSpinning();
      });
    }

    const stopAllBtn = document.getElementById('btn-slot-stop-all');
    if (stopAllBtn) {
      stopAllBtn.addEventListener('click', () => {
        stopAllReelsSequentially();
      });
    }

    rootEl.querySelectorAll('[data-stop-reel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopSingleReel(parseInt(btn.getAttribute('data-stop-reel'), 10));
      });
    });

    rootEl.querySelectorAll('[data-reroll-reel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        rerollSingleReel(parseInt(btn.getAttribute('data-reroll-reel'), 10));
      });
    });

    rootEl.querySelectorAll('[data-win-reel]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.getAttribute('data-win-reel'), 10);
        if (state.slotSwapMode) handleSwapTap(idx);
      });
    });

    const trainEpBtn = document.getElementById('btn-skill-train-ep');
    if (trainEpBtn) {
      trainEpBtn.addEventListener('click', () => { executeSlotTrainEp(); });
    }
    const swapBtn = document.getElementById('btn-skill-swap');
    if (swapBtn) {
      swapBtn.addEventListener('click', () => {
        if (state.slotPhase !== 'stopped' || state.slotSwapLeft <= 0 || state.slotTurnSwapUsed) return;
        Sound.tap();
        state.slotSwapMode = !state.slotSwapMode;
        state.slotSwapFirst = null;
        renderCreate();
      });
    }
    const cancelSwapBtn = document.getElementById('btn-cancel-swap');
    if (cancelSwapBtn) {
      cancelSwapBtn.addEventListener('click', () => {
        Sound.tap();
        state.slotSwapMode = false;
        state.slotSwapFirst = null;
        renderCreate();
      });
    }
    const shuffleBtn = document.getElementById('btn-skill-shuffle');
    if (shuffleBtn) {
      shuffleBtn.addEventListener('click', () => { executeSlotShuffle(); });
    }
    const limitBoostBtn = document.getElementById('btn-skill-limit-boost');
    if (limitBoostBtn) {
      limitBoostBtn.addEventListener('click', () => { executeTurnLimitBoost(); });
    }

    const commitBtn = document.getElementById('btn-slot-commit');
    if (commitBtn) {
      commitBtn.addEventListener('click', () => {
        commitSlotYear();
      });
    }

    const nextYrBtn = document.getElementById('btn-next-year');
    if (nextYrBtn) {
      nextYrBtn.addEventListener('click', () => {
        Sound.tap();
        if (state.lifeYearIdx < GR.GRADES_TIMELINE.length - 1) {
          startSlotYear(state.lifeYearIdx + 1);
          renderCreate();
          global.scrollTo(0, 0);
        } else {
          enterDraftCeremony();
        }
      });
    }

    const autoRestBtn = document.getElementById('btn-auto-rest');
    if (autoRestBtn) {
      autoRestBtn.addEventListener('click', () => {
        Sound.tap();
        autoFinishRemainingYears();
      });
    }
  }

  function enterDraftAfterFirstPick() {
    stopSlotInterval();
    if (state.nextName && state.nextName.block && state.myPlayer) {
      state.nextName.block(state.myPlayer.name);
    }
    if (GR.resetDraftFamousHistory) GR.resetDraftFamousHistory();
    state.roster = [state.myPlayer];
    state.draftPlan = GR.buildDraftPlan();
    state.pickIndex = 0;
    state.rerollsLeft = 6;
    state.showCoverageList = false;
    state.showRosterDrawer = false;
    state.phase = 'draft';
    prepareDraftChoices(false);
    render();
    global.scrollTo(0, 0);
  }

  function prepareDraftChoices(isReroll) {
    const step = state.draftPlan[state.pickIndex];
    state.currentChoices = GR.generateDraftChoices(
      step, state.nextName, state.roster, state.pickIndex, state.draftPlan.length, isReroll
    );
  }

  // =========================================================
  // 2. ドラフト画面（比較表を廃止し、ポジション対応リスト＋候補カードに整理）
  // =========================================================
  function buildPositionCoverageHtml() {
    // 指(DH)以外の守備8枠＋投手枠（先発3・中継ぎ1・守護神1）の対応状況を集計
    const checkTargets = [
      ...GR.ROSTER_SLOTS.filter((s) => s.role === 'batter' && s.id !== 'DH').map((s) => ({
        slotId: s.id,
        label: s.label,
        shortName: s.name.slice(0, 2),
        need: 1
      })),
      { slotId: 'SP1', label: '先×3', shortName: '先発(3)', need: 3 },
      { slotId: 'MR', label: '継', shortName: '中継ぎ', need: 1 },
      { slotId: 'RP', label: '抑', shortName: '守護神', need: 1 }
    ];
    const coverage = checkTargets.map((t) => {
      const best = [];
      const ok = [];
      state.roster.forEach((p) => {
        const fit = GR.getPosFit(p, t.slotId);
        if (fit.code === '◎') best.push(p);
        else if (fit.code === '○') ok.push(p);
      });
      return { target: t, best: best, ok: ok };
    });

    const missingCount = coverage.reduce(
      (sum, c) => sum + Math.max(0, c.target.need - (c.best.length + c.ok.length)),
      0
    );

    const chipsHtml = coverage.map((c) => {
      const total = c.best.length + c.ok.length;
      let cls = 'cov-empty';
      let statTxt = '未確保';
      if (c.best.length >= c.target.need) {
        cls = 'cov-best';
        statTxt = '◎' + c.best.length + (c.ok.length > 0 ? ' ○' + c.ok.length : '');
      } else if (total >= c.target.need) {
        cls = 'cov-ok';
        statTxt = (c.best.length > 0 ? '◎' + c.best.length + ' ' : '') + '○' + c.ok.length;
      } else if (total > 0) {
        cls = 'cov-empty';
        statTxt = total + '/' + c.target.need + '不足';
      }
      return (
        '<div class="pos-cov-chip ' + cls + '" data-toggle-cov="1">' +
          '<strong>' + esc(c.target.label) + '</strong>' +
          '<span>' + statTxt + '</span>' +
        '</div>'
      );
    }).join('');

    const detailListHtml = state.showCoverageList
      ? '<div class="pos-cov-list">' +
          coverage.map((c) => {
            const parts = [];
            c.best.forEach((p) => parts.push('<strong style="color:#0F6B3A;">◎' + esc(p.name) + '</strong>'));
            c.ok.forEach((p) => parts.push('<span style="color:#1D5E9A;">○' + esc(p.name) + '</span>'));
            const namesHtml = parts.length > 0
              ? parts.join('、')
              : '<span class="cov-empty-txt">対応選手なし（補強推奨）</span>';
            return (
              '<div class="pos-cov-row">' +
                '<span class="pos-cov-pos">' + esc(c.target.shortName) + '</span>' +
                '<span class="pos-cov-names">' + namesHtml + '</span>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      : '';

    return (
      '<div class="pos-coverage-card">' +
        '<div class="pos-cov-head">' +
          '<span class="pos-cov-title">ポジション対応状況（未確保 ' + missingCount + ' 枠）</span>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-toggle-cov" style="padding:2px 8px;font-size:10px;">' +
            (state.showCoverageList ? '選手リスト閉じる ▲' : '対応選手リスト ▼') +
          '</button>' +
        '</div>' +
        '<div class="pos-cov-grid">' + chipsHtml + '</div>' +
        detailListHtml +
      '</div>'
    );
  }

  function renderDraft() {
    const step = state.draftPlan[state.pickIndex];
    const isSingle = step.count === 1;
    const syn = GR.evaluateSynergies(state.roster);
    const batCount = state.roster.filter((p) => p.role === 'batter').length;
    const pitCount = state.roster.filter((p) => p.role === 'pitcher').length;

    const synHtml = syn.progress.length === 0
      ? '<span style="font-size:11px;color:var(--ink-muted);">同じ特性タグを集めるとチームシナジーが発動します</span>'
      : syn.progress.map((s) =>
          '<span class="syn-badge ' + (s.activeTier ? 'on' : '') + '">' +
            esc(s.tagName) + ' <em>' + s.count + '/' + s.nextCount + '</em>' +
            (s.activeTier ? ' ★' : '') +
          '</span>'
        ).join('');

    const mainDraftHtml = isSingle ? renderSingleDraftCards(syn) : renderPackDraft(syn);

    const rosterDrawerHtml = state.showRosterDrawer
      ? '<div class="roster-drawer">' +
          state.roster.map((p) =>
            '<div style="display:flex;align-items:center;gap:5px;padding:5px 0;border-bottom:1px solid var(--line);font-size:12px;">' +
              '<span class="pos-chip ' + (p.role === 'pitcher' ? 'pitcher' : '') + '">' + esc(p.posLabel) + '</span>' +
              gradeHtml(p) +
              '<strong>' + esc(p.name) + '</strong>' +
              (p.isMyPlayer ? '<span class="draft1-badge">ドラ1</span>' : '') +
              growthHtml(p, false) +
              '<span style="margin-left:auto;font-family:var(--font-num);font-weight:800;">' + GR.playerOverall(p) + '</span>' +
            '</div>'
          ).join('') +
        '</div>'
      : '';

    rootEl.innerHTML =
      '<div class="draft-topbar">' +
        '<div>' +
          '<div class="draft-progress-title">' + esc(step.title) + '</div>' +
          '<div class="draft-progress-sub">残り ' + (state.draftPlan.length - state.pickIndex) + '回（獲得済 ' + state.roster.length + '/' + GR.ROSTER_TOTAL + '名：野' + batCount + '・投' + pitCount + '）</div>' +
        '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" id="btn-reroll" ' + (state.rerollsLeft <= 0 ? 'disabled' : '') + '>' +
          '再抽選(' + state.rerollsLeft + ')' +
        '</button>' +
      '</div>' +

      '<div class="synergy-strip">' + synHtml + '</div>' +
      buildPositionCoverageHtml() +
      mainDraftHtml +

      '<div class="sheet-card soft">' +
        '<button type="button" class="btn btn-outline btn-sm btn-block" id="btn-toggle-roster">' +
          (state.showRosterDrawer ? '獲得済みメンバーを閉じる ▲' : '獲得済みメンバーを確認（' + state.roster.length + '/' + GR.ROSTER_TOTAL + '名） ▼') +
        '</button>' +
        rosterDrawerHtml +
      '</div>';

    rootEl.querySelectorAll('[data-choice]').forEach((el) => {
      el.addEventListener('click', () => {
        Sound.tap();
        const idx = parseInt(el.getAttribute('data-choice'), 10);
        const picked = state.currentChoices[idx];
        state.roster = state.roster.concat(picked.players);
        state.pickIndex += 1;

        if (state.pickIndex >= state.draftPlan.length) {
          startRoulettePhase();
        } else {
          prepareDraftChoices(false);
          render();
          global.scrollTo(0, 0);
        }
      });
    });

    document.getElementById('btn-reroll').addEventListener('click', () => {
      if (state.rerollsLeft <= 0) return;
      Sound.tap();
      state.rerollsLeft -= 1;
      prepareDraftChoices(true);
      render();
    });

    const toggleCov = () => {
      Sound.tap();
      state.showCoverageList = !state.showCoverageList;
      renderDraft();
    };
    const covBtn = document.getElementById('btn-toggle-cov');
    if (covBtn) covBtn.addEventListener('click', toggleCov);
    rootEl.querySelectorAll('[data-toggle-cov]').forEach((chip) => {
      chip.addEventListener('click', toggleCov);
    });

    document.getElementById('btn-toggle-roster').addEventListener('click', () => {
      Sound.tap();
      state.showRosterDrawer = !state.showRosterDrawer;
      renderDraft();
    });
  }

  // 1人指名用：レアリティ枠・大きな名前/総合力・横一列ステータスの選手カード（3枚）
  function renderSingleDraftCards(syn) {
    const batterStats = [
      { key: 'meet', label: 'ミート' },
      { key: 'power', label: 'パワー' },
      { key: 'speed', label: '走力' },
      { key: 'field', label: '守備' }
    ];
    const pitcherStats = [
      { key: 'stuff', label: '球威' },
      { key: 'control', label: '制球' },
      { key: 'breakBall', label: '変化' }
    ];

    return state.currentChoices.map((choice, cIdx) => {
      const p = choice.players[0];
      const isP = p.role === 'pitcher';
      const grade = GR.getPlayerGrade(p);
      const cardStats = isP ? pitcherStats : batterStats;
      const colsCls = cardStats.length === 3 ? 'cols-3' : 'cols-4';

      const statsRowHtml = cardStats.map((sd) => {
        const val = p[sd.key];
        return (
          '<div class="dc-stat-cell">' +
            '<span class="dc-stat-lbl">' + sd.label + '</span>' +
            '<div class="dc-stat-main">' +
              rankHtml(val, 'rank-lg') +
              '<span class="dc-stat-num">' + val + '</span>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      const synGainHtml = choice.synGains.length > 0
        ? '<div class="syn-gain-banner">指名で発動：' + choice.synGains.map((g) => '【' + esc(g.label) + '】').join(' ') + '</div>'
        : '';

      const tagsStr = p.tags.map((t) =>
        '<span class="tag-pill ' + (syn.counts[t] >= 2 ? 'active-syn' : '') + '">' + esc(GR.TAGS[t].name) + '</span>'
      ).join(' ');

      return (
        '<article class="draft-card card-' + grade.cls + '" data-choice="' + cIdx + '">' +
          '<div class="dc-card-head">' +
            '<div class="dc-card-id">' +
              '<span class="grade-pill dc-grade-lg ' + grade.cls + '">' + grade.code + '</span>' +
              '<span class="pos-chip dc-pos-lg ' + (isP ? 'pitcher' : '') + '">' + esc(p.posLabel) + '</span>' +
              '<div class="dc-name-wrap">' +
                '<div class="dc-card-name">' + esc(p.name) + '</div>' +
                '<div class="dc-card-apt">' + esc(aptSummaryText(p)) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="dc-card-ovr">' +
              '<span class="dc-card-ovr-lbl">総合力</span>' +
              '<span class="dc-card-ovr-val">' + choice.avgOvr + '</span>' +
            '</div>' +
          '</div>' +

          '<div class="dc-stats-row ' + colsCls + '">' + statsRowHtml + '</div>' +

          '<div class="dc-meta-row">' +
            (p.isFamousDraft ? '<span class="famous-star-badge">★ 有名選手' + (p.famousSubtitle ? '・' + esc(p.famousSubtitle) : '') + '</span>' : '') +
            growthHtml(p, true) +
            (p.rarity === 'gem' && !p.isFamousDraft ? '<span class="stamp-gem">逸材</span>' : '') +
            tagsStr +
            traitsHtml(p.traits) +
          '</div>' +
          synGainHtml +
          '<div class="pack-footer-cta">' + esc(p.name) + ' を指名する →</div>' +
        '</article>'
      );
    }).join('');
  }

  // 複数人パック指名用（3回/5回など選択時）
  function renderPackDraft(syn) {
    return state.currentChoices.map((choice, cIdx) => {
      const playersHtml = choice.players.map((p) => {
        const statsLine = p.role === 'batter'
          ? '<span class="stat-kv">ミ' + rankHtml(p.meet) + '<b>' + p.meet + '</b></span>' +
            '<span class="stat-kv">パ' + rankHtml(p.power) + '<b>' + p.power + '</b></span>' +
            '<span class="stat-kv">走<b>' + p.speed + '</b></span>' +
            '<span class="stat-kv">守<b>' + p.field + '</b></span>'
          : '<span class="stat-kv">威' + rankHtml(p.stuff) + '<b>' + p.stuff + '</b></span>' +
            '<span class="stat-kv">制<b>' + p.control + '</b></span>' +
            '<span class="stat-kv">変' + rankHtml(p.breakBall) + '<b>' + p.breakBall + '</b></span>';

        const tagsStr = p.tags.map((t) => {
          const isHot = syn.counts[t] >= 2;
          return '<span class="tag-pill ' + (isHot ? 'active-syn' : '') + '">' + esc(GR.TAGS[t].short) + '</span>';
        }).join('');

        return (
          '<div class="mini-player-row">' +
            '<div class="mp-top">' +
              '<div class="mp-id">' +
                gradeHtml(p) +
                '<span class="pos-chip ' + (p.role === 'pitcher' ? 'pitcher' : '') + '">' + esc(p.posLabel) + '</span>' +
                '<span class="mp-name">' + esc(p.name) + '</span>' +
                growthHtml(p, false) +
              '</div>' +
              '<div class="mp-tags">' + tagsStr + '</div>' +
            '</div>' +
            '<div class="mp-stats">' + statsLine + ' ' + traitsHtml(p.traits) + '</div>' +
          '</div>'
        );
      }).join('');

      const synGainHtml = choice.synGains.length > 0
        ? '<div class="syn-gain-banner">指名で発動：' + choice.synGains.map((g) => '【' + esc(g.label) + '】').join(' ') + '</div>'
        : '';

      return (
        '<article class="pack-card" data-choice="' + cIdx + '">' +
          '<div class="pack-head">' +
            '<div class="pack-head-left">' +
              '<div>' +
                '<div class="pack-title">' + esc(choice.label) + '</div>' +
                '<div class="pack-sub">' + esc(choice.subLabel) + '</div>' +
              '</div>' +
            '</div>' +
            '<div style="text-align:right;">' +
              (choice.hasGem ? '<span class="stamp-gem" style="margin-right:6px;">逸材入</span>' : '') +
              '<span class="pack-ovr">総合 ' + choice.avgOvr + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="pack-players">' + playersHtml + '</div>' +
          synGainHtml +
          '<div class="pack-footer-cta">このパックを指名する →</div>' +
        '</article>'
      );
    }).join('');
  }

  // =========================================================
  // 3. 成長ルーレット画面（可変クール・SP盤面改造・熱気FEVER・ダブルアップ）
  // =========================================================
  function startRoulettePhase() {
    state.phase = 'roulette';
    state.campTurn = 1;
    state.sp = state.campTurns >= 7 ? 4 : 3; // 初期作戦SP
    state.feverGauge = 0;
    state.isFeverActive = false;
    state.doubleUpLeft = 2;
    beginCampTurn();
    render();
    global.scrollTo(0, 0);
  }

  function beginCampTurn() {
    state.campStep = 'choose';
    state.selectedMenu = null;
    state.selectedTargetId = null;
    state.activeSegments = [];
    state.beforeSnap = null;
    state.turnResult = null;
    state.gambitUsedThisTurn = false;
    state.doubleUpDoneThisTurn = false;
    state.modToast = '';
    state.wheelAngle = 0;
    state.wheelSpinning = false;
    state.isFeverActive = state.feverGauge >= 3;
    if (state.isFeverActive) {
      state.feverGauge = 0; // このクールでFEVER消費
      Sound.feverFanfare();
      showCutin('CAMP FEVER', 'FEVER 盤面突入!!', 'ハズレ全消去＆全強化1.35倍！', 'fever', 32);
    }
    state.campMenus = GR.generateCampMenus(state.roster, state.campTurn, state.campTurns);
  }

  function renderRoulette() {
    const isFinal = state.campTurn === state.campTurns;
    const pipsHtml = [0, 1, 2].map((i) =>
      '<span class="fever-pip ' + (state.isFeverActive || i < state.feverGauge ? 'filled' : '') + '"></span>'
    ).join('');

    const hudHtml =
      '<div class="camp-hud">' +
        '<div class="hud-box">' +
          '<div class="hud-k">特訓クール</div>' +
          '<div class="hud-v">' + state.campTurn + ' / ' + state.campTurns + '</div>' +
        '</div>' +
        '<div class="hud-box">' +
          '<div class="hud-k">作戦SP</div>' +
          '<div class="hud-v sp">' + state.sp + ' SP</div>' +
        '</div>' +
        '<div class="hud-box ' + (state.isFeverActive ? 'fever-on' : '') + '">' +
          '<div class="hud-k">' + (state.isFeverActive ? '熱気マックス' : '熱気ゲージ') + '</div>' +
          (state.isFeverActive
            ? '<div class="fever-label">FEVER 発動中!</div>'
            : '<div class="fever-pips">' + pipsHtml + '</div>'
          ) +
        '</div>' +
      '</div>';

    let bodyHtml = '';

    if (state.campStep === 'choose') {
      const intro = isFinal
        ? '最終クール！温存した作戦SPをすべて注ぎ込み、最強の仕上げを狙いましょう。'
        : (state.isFeverActive
            ? '【FEVER発動中】このクールの盤面はハズレ全消去＆効果1.35倍！'
            : '特訓メニューを選んでください。選択後に作戦SPでルーレット盤面を改造できます。');

      bodyHtml =
        '<p style="font-size:12px;color:var(--ink-muted);margin:0 0 8px;">' + intro + '</p>' +
        state.campMenus.map((m, i) =>
          '<div class="choice-option-card" data-menu-idx="' + i + '">' +
            '<div class="co-top">' +
              '<span class="co-title">' + esc(m.title) + '</span>' +
              '<span class="co-badge ' + (m.risk ? 'risk' : '') + '">' + esc(m.badge) + '</span>' +
            '</div>' +
            '<div class="co-desc">' + esc(m.desc) + '</div>' +
          '</div>'
        ).join('');
    } else if (state.campStep === 'pick_target') {
      const sorted = state.roster.slice().sort((a, b) => GR.playerOverall(b) - GR.playerOverall(a));
      bodyHtml =
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">' +
          '<span style="font-size:12px;font-weight:700;color:var(--green);">集中強化する選手を1名指名</span>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-back-menu">メニューへ戻る</button>' +
        '</div>' +
        '<div class="target-picker-list">' +
          sorted.map((p) => {
            const keyStat = p.role === 'batter'
              ? 'ミ' + rankHtml(p.meet, 'rank-sm') + p.meet + ' パ' + rankHtml(p.power, 'rank-sm') + p.power + ' 走' + p.speed
              : '威' + rankHtml(p.stuff, 'rank-sm') + p.stuff + ' 制' + p.control + ' 変' + rankHtml(p.breakBall, 'rank-sm') + p.breakBall;
            return (
              '<div class="target-row" data-target-id="' + p.id + '">' +
                '<div style="display:flex;align-items:center;gap:6px;min-width:0;">' +
                  gradeHtml(p) +
                  '<span class="pos-chip ' + (p.role === 'pitcher' ? 'pitcher' : '') + '">' + esc(p.posLabel) + '</span>' +
                  '<div>' +
                    '<div style="font-weight:800;font-size:13px;display:flex;align-items:center;gap:4px;flex-wrap:wrap;">' + esc(p.name) + ' ' + growthHtml(p, false) + ' ' + traitsHtml(p.traits) + '</div>' +
                    '<div style="font-size:11px;color:var(--ink-muted);font-variant-numeric:tabular-nums;margin-top:2px;">' + keyStat + '</div>' +
                  '</div>' +
                '</div>' +
                '<span class="pack-ovr">' + GR.playerOverall(p) + '</span>' +
              '</div>'
            );
          }).join('') +
        '</div>';
    } else if (state.campStep === 'board' || state.campStep === 'done') {
      const totalW = state.activeSegments.reduce((s, x) => s + x.weight, 0);
      const topMult = Math.max.apply(null, state.activeSegments.map((s) => s.effectMult || 1));
      const hasSealable = state.activeSegments.some((s) => s.tier === 'bad' || s.tier === 'neutral');

      const legendHtml = state.activeSegments.map((s) =>
        '<div class="legend-item">' +
          '<span class="legend-swatch" style="background:' + s.color + '"></span>' +
          '<span>' + esc(s.label) + (s.effectMult > 1.05 ? ' ×' + s.effectMult.toFixed(1) : '') + '</span>' +
          '<span class="legend-pct">' + Math.round((s.weight / totalW) * 100) + '%</span>' +
        '</div>'
      ).join('');

      let lowerHtml = '';

      if (state.campStep === 'board') {
        const actionBtnsHtml = GR.BOARD_ACTIONS.map((act) => {
          const isGambit = act.id === 'gambit';
          const disabled =
            state.wheelSpinning ||
            (act.cost > state.sp) ||
            (act.id === 'erase' && !hasSealable) ||
            (isGambit && state.gambitUsedThisTurn);
          const costTxt = isGambit ? '+2 SP' : (act.cost + ' SP');
          return (
            '<button type="button" class="ba-btn ' + (isGambit ? 'gambit' : '') + '" data-board-act="' + act.id + '" ' + (disabled ? 'disabled' : '') + '>' +
              '<div class="ba-btn-top"><span>' + esc(act.name) + '</span><span class="ba-cost">' + costTxt + '</span></div>' +
              '<div class="ba-desc">' + esc(act.desc) + '</div>' +
            '</button>'
          );
        }).join('');

        lowerHtml =
          '<button type="button" class="btn btn-red btn-block" id="btn-spin-wheel" style="margin-bottom:10px;">' +
            (state.wheelSpinning ? 'タップで即停止（早送り）' : 'ルーレットを回す！') +
          '</button>' +
          '<div class="board-actions-box">' +
            '<div class="ba-head">' +
              '<span>盤面改造（回す前に何度でも実行可）</span>' +
              '<span>残 ' + state.sp + ' SP</span>' +
            '</div>' +
            '<div class="ba-grid">' + actionBtnsHtml + '</div>' +
            (state.modToast ? '<div class="ba-toast">' + esc(state.modToast) + '</div>' : '') +
          '</div>';
      } else if (state.campStep === 'done' && state.turnResult) {
        const res = state.turnResult;
        const seg = res.segment;
        const boxCls = seg.tier === 'jackpot' ? 'jackpot' : (seg.tier === 'bad' ? 'bad' : '');
        const diffs = GR.diffRoster(state.beforeSnap, state.roster);

        const diffHtml = diffs.length === 0
          ? '<div style="font-size:11px;color:var(--ink-muted);margin-top:6px;">能力変化なし</div>'
          : '<div class="diff-list">' +
              diffs.slice(0, 6).map((d) =>
                '<div class="diff-row">' +
                  '<span class="pos-chip ' + (d.isPitcher ? 'pitcher' : '') + '">' + esc(d.posLabel) + '</span>' +
                  '<span class="diff-name">' + esc(d.name) + '</span>' +
                  '<span class="diff-changes ' + (d.ovrDelta < 0 ? 'neg' : '') + '">' +
                    (d.gradeUp ? '<span class="grade-up-tag">UP ' + esc(d.gradeUp) + '</span>' : '') +
                    esc(d.changes) +
                  '</span>' +
                '</div>'
              ).join('') +
              (diffs.length > 6 ? '<div style="font-size:10px;color:var(--ink-muted);text-align:right;">…ほか' + (diffs.length - 6) + '名も強化</div>' : '') +
            '</div>';

        const canDoubleUp =
          !state.doubleUpDoneThisTurn &&
          state.doubleUpLeft > 0 &&
          (seg.tier === 'great' || seg.tier === 'good' || seg.tier === 'mid');

        const doubleUpHtml = canDoubleUp
          ? '<div class="doubleup-box">' +
              '<div class="doubleup-title">追撃チャンス：ダブルアップ勝負！（残り' + state.doubleUpLeft + '回）</div>' +
              '<div class="doubleup-desc">成功(55%)で今回の強化をもう1回重ねがけ＋金特チャンス！失敗(45%)で今回の上昇が没収されます。</div>' +
              '<div class="doubleup-btns">' +
                '<button type="button" class="btn btn-red btn-sm" id="btn-double-up">勝負する！</button>' +
                '<button type="button" class="btn btn-outline btn-sm" id="btn-keep-result">このまま確定</button>' +
              '</div>' +
            '</div>'
          : '';

        const nextBtnHtml = canDoubleUp ? '' :
          '<button type="button" class="btn btn-primary btn-block" id="btn-next-turn" style="margin-bottom:10px;">' +
            (state.campTurn < state.campTurns ? '次のクールへ（' + (state.campTurn + 1) + ' / ' + state.campTurns + '） →' : 'オーダー編成へ進む →') +
          '</button>';

        // ボタン位置がズレないよう、ボタンを先に出し、結果バナーをその下に配置
        lowerHtml =
          nextBtnHtml +
          doubleUpHtml +
          '<div class="roulette-result-box ' + boxCls + '">' +
            '<div class="rr-tag">RESULT — ' + esc(seg.label) + (res.spGain > 0 ? ' / SP+' + res.spGain : '') + '</div>' +
            '<div class="rr-headline">' + esc(res.headline) + '</div>' +
            diffHtml +
          '</div>';
      }

      const targetBanner = state.selectedTargetId
        ? (() => {
            const tp = state.roster.find((x) => x.id === state.selectedTargetId);
            return tp ? '<div style="font-size:11px;font-weight:800;color:var(--green);margin-bottom:4px;">対象選手：' + esc(tp.posLabel + ' ' + tp.name) + '</div>' : '';
          })()
        : '';

      bodyHtml =
        '<div class="wheel-stage ' + (state.isFeverActive ? 'fever-board' : '') + '" id="wheel-stage">' +
          (state.isFeverActive ? '<div class="fever-ribbon">FEVER 盤面 — ハズレ全消去＆1.35倍</div>' : '') +
          targetBanner +
          '<div class="wheel-pointer" id="wheel-pointer"></div>' +
          '<canvas class="wheel-canvas" id="wheel-canvas" width="512" height="512"></canvas>' +
          (topMult > 1.05 ? '<div class="mult-pill">最大効果倍率 ×' + topMult.toFixed(2) + '</div>' : '') +
          '<div class="wheel-hint">' + (state.wheelSpinning ? '盤面タップで結果へスキップ可' : '上部の赤い指針が止まったマスが発動') + '</div>' +
          '<div class="segment-legend">' + legendHtml + '</div>' +
        '</div>' +
        lowerHtml;
    }

    rootEl.innerHTML = hudHtml + bodyHtml;

    // イベント結線
    if (state.campStep === 'choose') {
      rootEl.querySelectorAll('[data-menu-idx]').forEach((el) => {
        el.addEventListener('click', () => {
          Sound.tap();
          const menu = state.campMenus[parseInt(el.getAttribute('data-menu-idx'), 10)];
          state.selectedMenu = menu;
          if (menu.needsTarget) {
            state.campStep = 'pick_target';
            renderRoulette();
          } else {
            state.activeSegments = GR.prepareBoard(menu.buildSegments(null), state.isFeverActive);
            state.campStep = 'board';
            renderRoulette();
          }
        });
      });
    } else if (state.campStep === 'pick_target') {
      document.getElementById('btn-back-menu').addEventListener('click', () => {
        Sound.tap();
        state.campStep = 'choose';
        renderRoulette();
      });
      rootEl.querySelectorAll('[data-target-id]').forEach((el) => {
        el.addEventListener('click', () => {
          Sound.tap();
          const tid = el.getAttribute('data-target-id');
          const p = state.roster.find((x) => x.id === tid);
          state.selectedTargetId = tid;
          state.activeSegments = GR.prepareBoard(state.selectedMenu.buildSegments(p), state.isFeverActive);
          state.campStep = 'board';
          renderRoulette();
        });
      });
    } else if (state.campStep === 'board' || state.campStep === 'done') {
      drawWheel(state.activeSegments, state.wheelAngle, state.isFeverActive);

      rootEl.querySelectorAll('[data-board-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state.wheelSpinning) return;
          const actId = btn.getAttribute('data-board-act');
          const res = GR.applyBoardAction(state.activeSegments, actId);
          if (!res) return;
          Sound.mod();
          state.activeSegments = res.segments;
          state.sp = Math.max(0, state.sp + res.spDelta);
          if (actId === 'gambit') state.gambitUsedThisTurn = true;
          state.modToast = res.message;
          renderRoulette();
          const stageEl = document.getElementById('wheel-stage');
          if (stageEl) {
            stageEl.classList.add('shake');
            setTimeout(() => stageEl.classList.remove('shake'), 290);
          }
        });
      });

      const spinBtn = document.getElementById('btn-spin-wheel');
      const canvas = document.getElementById('wheel-canvas');
      if (spinBtn) {
        spinBtn.addEventListener('click', () => {
          if (state.wheelSpinning && state.wheelSkipFn) state.wheelSkipFn();
          else if (!state.wheelSpinning) spinWheel();
        });
      }
      if (canvas) {
        canvas.addEventListener('click', () => {
          if (state.wheelSpinning && state.wheelSkipFn) state.wheelSkipFn();
          else if (state.campStep === 'board' && !state.wheelSpinning) spinWheel();
        });
      }

      const doubleBtn = document.getElementById('btn-double-up');
      if (doubleBtn) {
        doubleBtn.addEventListener('click', () => {
          state.doubleUpLeft -= 1;
          state.doubleUpDoneThisTurn = true;
          const du = GR.executeDoubleUp(state.roster, state.beforeSnap, state.turnResult.segment);
          state.turnResult.headline = du.headline;
          if (!du.success) {
            state.turnResult.segment = Object.assign({}, state.turnResult.segment, { tier: 'bad', label: 'ダブルアップ失敗' });
            Sound.fanfare('bad');
          } else {
            state.turnResult.segment = Object.assign({}, state.turnResult.segment, { tier: 'jackpot', label: 'ダブルアップ成功！' });
            Sound.feverFanfare();
            showCutin('DOUBLE UP SUCCESS', 'ダブルアップ大成功!!', du.headline, 'fever', 36);
          }
          renderRoulette();
        });
      }

      const keepBtn = document.getElementById('btn-keep-result');
      if (keepBtn) {
        keepBtn.addEventListener('click', () => {
          Sound.tap();
          advanceAfterCampTurn();
        });
      }

      const nextBtn = document.getElementById('btn-next-turn');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          Sound.tap();
          advanceAfterCampTurn();
        });
      }
    }
  }

  function advanceAfterCampTurn() {
    if (state.campTurn < state.campTurns) {
      state.campTurn += 1;
      beginCampTurn();
      renderRoulette();
      global.scrollTo(0, 0);
    } else {
      startLineupPhase();
    }
  }

  // Canvas 2D 円盤ルーレット描画
  function drawWheel(segments, rotationRad, isFever) {
    const canvas = document.getElementById('wheel-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const radius = w * 0.44;

    ctx.clearRect(0, 0, w, h);

    // 外枠
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 14, 0, Math.PI * 2);
    ctx.fillStyle = isFever ? '#B5892A' : '#1B1E1C';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
    ctx.fillStyle = isFever ? '#F3D27A' : '#B5892A';
    ctx.fill();

    const totalW = segments.reduce((s, seg) => s + seg.weight, 0);
    let angle = rotationRad - Math.PI / 2;

    segments.forEach((seg) => {
      const slice = (seg.weight / totalW) * Math.PI * 2;
      const mid = angle + slice / 2;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, angle, angle + slice);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#F3EFE6';
      ctx.stroke();

      // ラベル文字（狭いマスでも見切れないようフォントサイズを微調整）
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(mid);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FAF8F2';
      const fontSize = slice < 0.45 ? 16 : 21;
      ctx.font = 'bold ' + fontSize + 'px "Hiragino Kaku Gothic ProN", sans-serif';
      ctx.fillText(seg.shortLabel, radius - 20, 0);
      ctx.restore();

      // 外周の真鍮ピン
      const pinX = cx + Math.cos(angle) * (radius - 2);
      const pinY = cy + Math.sin(angle) * (radius - 2);
      ctx.beginPath();
      ctx.arc(pinX, pinY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FAF8F2';
      ctx.fill();
      ctx.strokeStyle = '#1B1E1C';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      angle += slice;
    });

    // 中央のボール風ハブ
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#F3EFE6';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1B1E1C';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.strokeStyle = '#B83228';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // じっくりタメのある回転（約2.8秒、終盤ギリギリの粘り演出付き・タップ即停止可）
  function spinWheel() {
    const segments = state.activeSegments;
    const winIdx = GR.rollSegmentIndex(segments);
    const totalW = segments.reduce((s, x) => s + x.weight, 0);

    let accW = 0;
    for (let i = 0; i < winIdx; i++) accW += segments[i].weight;
    const startFrac = accW / totalW;
    const spanFrac = segments[winIdx].weight / totalW;
    // 境界ギリギリ演出が出やすいようにランダム位置を決定
    const landFrac = startFrac + spanFrac * GR.rand(0.12, 0.88);

    const targetMod = (1 - landFrac) * Math.PI * 2;
    const extraSpins = 6 * Math.PI * 2;
    const startAngle = state.wheelAngle % (Math.PI * 2);
    const finalAngle = extraSpins + targetMod;

    state.wheelSpinning = true;
    const spinBtn = document.getElementById('btn-spin-wheel');
    if (spinBtn) spinBtn.textContent = 'タップで即停止（早送り）';

    // 改造ボタンを回転中は無効化
    rootEl.querySelectorAll('[data-board-act]').forEach((b) => { b.disabled = true; });

    const duration = 2850; // じっくり楽しめる約2.85秒
    const startTime = performance.now();
    let lastPinBucket = -1;
    let finished = false;

    function finishSpin() {
      if (finished) return;
      finished = true;
      if (state.wheelAnimId) cancelAnimationFrame(state.wheelAnimId);
      state.wheelSpinning = false;
      state.wheelSkipFn = null;
      state.wheelAngle = finalAngle;
      drawWheel(segments, finalAngle, state.isFeverActive);

      // 適用前スナップショットを保存
      state.beforeSnap = GR.snapshotRoster(state.roster);
      const seg = segments[winIdx];
      const applied = seg.apply(state.roster, seg.effectMult || 1);

      const spGain = applied.spGain || 0;
      if (spGain > 0) state.sp += spGain;

      // 熱気ゲージ加算（FEVER中でないとき、良い出目で溜まる）
      if (!state.isFeverActive) {
        if (seg.tier === 'jackpot') state.feverGauge = Math.min(3, state.feverGauge + 2);
        else if (seg.tier === 'great' || seg.tier === 'good') state.feverGauge = Math.min(3, state.feverGauge + 1);
      }

      state.turnResult = {
        segment: seg,
        headline: applied.headline,
        spGain: spGain
      };
      state.campStep = 'done';
      if (seg.tier === 'jackpot') {
        Sound.feverFanfare();
        showCutin('JACKPOT RESULT', seg.label + '!!', applied.headline, 'gold', 34);
      } else if (seg.tier === 'great') {
        Sound.jackpotHit();
        burstConfetti(16);
      } else {
        Sound.fanfare(seg.tier);
      }
      renderRoulette();
    }

    state.wheelSkipFn = finishSpin;

    function frame(now) {
      if (finished) return;
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // 4.5乗イージングで終盤グッと粘る緊張感
      const eased = 1 - Math.pow(1 - t, 4.5);
      const curAngle = startAngle + (finalAngle - startAngle) * eased;
      state.wheelAngle = curAngle;
      drawWheel(segments, curAngle, state.isFeverActive);

      const bucket = Math.floor((curAngle / (Math.PI * 2)) * segments.length);
      if (bucket !== lastPinBucket) {
        lastPinBucket = bucket;
        Sound.tick(0.9 + (1 - t) * 0.25);
        const ptr = document.getElementById('wheel-pointer');
        if (ptr) {
          ptr.classList.add('tick');
          setTimeout(() => ptr.classList.remove('tick'), 50);
        }
      }

      if (t >= 1) finishSpin();
      else state.wheelAnimId = requestAnimationFrame(frame);
    }

    state.wheelAnimId = requestAnimationFrame(frame);
  }

  // =========================================================
  // 4. オーダー編成画面（守備配置・ベンチ ／ 打順決定 2タブ）
  // =========================================================
  function startLineupPhase() {
    state.phase = 'lineup';
    const opt = GR.buildOptimalAssignments(state.roster);
    state.assignments = opt.assignments;
    state.bench = opt.bench;
    state.battingOrder = opt.battingOrder;
    state.lineupTab = 'position';
    state.selectedPosRef = null;
    state.swapOrderIdx = null;
    render();
    global.scrollTo(0, 0);
  }

  function getSelectedPosPlayer() {
    const ref = state.selectedPosRef;
    if (!ref) return null;
    return ref.type === 'slot' ? state.assignments[ref.slotId] : state.bench[ref.index];
  }

  function findLegendTwoWayInRoster() {
    return (state.roster || []).find((p) => GR.isLegendTwoWay(p)) || null;
  }

  function getLegendPitchSlot(lt) {
    if (!lt || !state.assignments) return null;
    for (let i = 0; i < GR.PITCHER_SLOT_IDS.length; i++) {
      const sid = GR.PITCHER_SLOT_IDS[i];
      if (state.assignments[sid] === lt) return sid;
    }
    return null;
  }

  function isLegendDualActive(lt) {
    return !!(lt && state.assignments && state.assignments.DH === lt && getLegendPitchSlot(lt));
  }

  function rebuildBenchFromRoster() {
    const assignedSet = new Set(GR.ROSTER_SLOTS.map((s) => state.assignments[s.id]).filter(Boolean));
    const prevOrder = new Map();
    (state.bench || []).forEach((p, i) => prevOrder.set(p, i));
    state.bench = state.roster
      .filter((p) => !assignedSet.has(p))
      .sort((a, b) => {
        const ia = prevOrder.has(a) ? prevOrder.get(a) : 999;
        const ib = prevOrder.has(b) ? prevOrder.get(b) : 999;
        if (ia !== ib) return ia - ib;
        return GR.playerOverall(b) - GR.playerOverall(a);
      });
  }

  function pickBestBenchForSlot(slotId) {
    if (!state.bench || state.bench.length === 0) return null;
    const isPitch = GR.PITCHER_SLOT_IDS.includes(slotId);
    let best = state.bench[0];
    let bestScore = -Infinity;
    state.bench.forEach((p) => {
      const fit = GR.getPosFit(p, slotId);
      const val = isPitch
        ? (p.stuff * 0.4 + p.control * 0.3 + p.breakBall * 0.3) * fit.mult + fit.score * 10 + (p.role === 'pitcher' ? 30 : -20)
        : (p.meet * 0.4 + p.power * 0.45 + p.speed * 0.15) * fit.mult + fit.score * 10 + (p.role === 'batter' ? 20 : -20);
      if (val > bestScore) { bestScore = val; best = p; }
    });
    return best;
  }

  function activateLegendDualRole(lt, preferredPitchSlot) {
    if (!lt || !state.assignments) return;
    const targetPitchSlot = preferredPitchSlot || getLegendPitchSlot(lt) || 'SP1';

    // もし現在「DH以外の野手枠（RF等）」にいる場合、その枠をベンチ最高適性選手で埋める
    const nonDhBatterSlots = GR.BATTER_SLOT_IDS.filter((sid) => sid !== 'DH');
    nonDhBatterSlots.forEach((sid) => {
      if (state.assignments[sid] === lt) {
        const rep = pickBestBenchForSlot(sid);
        if (rep) state.assignments[sid] = rep;
      }
    });

    // 別の投手枠にいる場合は移動元の投手枠と入れ替える
    const oldPitSlot = getLegendPitchSlot(lt);
    if (oldPitSlot && oldPitSlot !== targetPitchSlot) {
      const displaced = state.assignments[targetPitchSlot];
      state.assignments[oldPitSlot] = displaced;
    }

    state.assignments[targetPitchSlot] = lt;
    state.assignments.DH = lt;
    rebuildBenchFromRoster();
  }

  function deactivateLegendDualRole(lt, keepSide) {
    if (!lt || !isLegendDualActive(lt)) return;
    const pitSlot = getLegendPitchSlot(lt);
    if (keepSide === 'DH') {
      const repPit = pickBestBenchForSlot(pitSlot);
      if (repPit) state.assignments[pitSlot] = repPit;
    } else {
      const repDh = pickBestBenchForSlot('DH');
      if (repDh) state.assignments.DH = repDh;
    }
    rebuildBenchFromRoster();
  }

  function swapPositionRefs(refA, refB) {
    if (refA.type === refB.type && refA.slotId === refB.slotId && refA.index === refB.index) return;
    const pA = refA.type === 'slot' ? state.assignments[refA.slotId] : state.bench[refA.index];
    const pB = refB.type === 'slot' ? state.assignments[refB.slotId] : state.bench[refB.index];
    if (!pA || !pB || pA === pB) return;

    const isPitchSlot = (sid) => GR.PITCHER_SLOT_IDS.includes(sid);

    // 1. 伝説二刀流が片方（投手枠 or DH）のみにいる状態で、もう片方（DH or 投手枠）とタップ → 二刀流同時起用を発動！
    if (refA.type === 'slot' && refB.type === 'slot') {
      if (GR.isLegendTwoWay(pA) && !isLegendDualActive(pA)) {
        if ((isPitchSlot(refA.slotId) && refB.slotId === 'DH') || (refA.slotId === 'DH' && isPitchSlot(refB.slotId))) {
          activateLegendDualRole(pA, isPitchSlot(refA.slotId) ? refA.slotId : refB.slotId);
          return;
        }
      }
      if (GR.isLegendTwoWay(pB) && !isLegendDualActive(pB)) {
        if ((isPitchSlot(refB.slotId) && refA.slotId === 'DH') || (refB.slotId === 'DH' && isPitchSlot(refA.slotId))) {
          activateLegendDualRole(pB, isPitchSlot(refB.slotId) ? refB.slotId : refA.slotId);
          return;
        }
      }
    }

    // 2. 二刀流同時起用中の選手とベンチ選手を交代 → 選んだ枠だけ交代し、もう片方のスタメンは維持
    if (refA.type === 'slot' && refB.type === 'bench' && GR.isLegendTwoWay(pA) && isLegendDualActive(pA)) {
      state.assignments[refA.slotId] = pB;
      rebuildBenchFromRoster();
      return;
    }
    if (refB.type === 'slot' && refA.type === 'bench' && GR.isLegendTwoWay(pB) && isLegendDualActive(pB)) {
      state.assignments[refB.slotId] = pA;
      rebuildBenchFromRoster();
      return;
    }

    // 3. 二刀流同時起用中のスロット同士の入替制御
    if (refA.type === 'slot' && refB.type === 'slot') {
      const bothPitch = isPitchSlot(refA.slotId) && isPitchSlot(refB.slotId);
      if (bothPitch && ((GR.isLegendTwoWay(pA) && isLegendDualActive(pA)) || (GR.isLegendTwoWay(pB) && isLegendDualActive(pB)))) {
        state.assignments[refA.slotId] = pB;
        state.assignments[refB.slotId] = pA;
        rebuildBenchFromRoster();
        return;
      }

      // DHから他の野手枠へ移動 → 投手枠にはベンチ最高投手を補充して二刀流解除
      if (GR.isLegendTwoWay(pA) && isLegendDualActive(pA) && refA.slotId === 'DH' && !isPitchSlot(refB.slotId)) {
        const oldPit = getLegendPitchSlot(pA);
        state.assignments[refA.slotId] = pB;
        state.assignments[refB.slotId] = pA;
        if (oldPit) {
          const repPit = pickBestBenchForSlot(oldPit);
          if (repPit) state.assignments[oldPit] = repPit;
        }
        rebuildBenchFromRoster();
        return;
      }
      if (GR.isLegendTwoWay(pB) && isLegendDualActive(pB) && refB.slotId === 'DH' && !isPitchSlot(refA.slotId)) {
        const oldPit = getLegendPitchSlot(pB);
        state.assignments[refB.slotId] = pA;
        state.assignments[refA.slotId] = pB;
        if (oldPit) {
          const repPit = pickBestBenchForSlot(oldPit);
          if (repPit) state.assignments[oldPit] = repPit;
        }
        rebuildBenchFromRoster();
        return;
      }

      // 投手枠から野手枠（DH以外）へ移動 → DHにはベンチ最高打者を補充して二刀流解除
      if (GR.isLegendTwoWay(pA) && isLegendDualActive(pA) && isPitchSlot(refA.slotId) && !isPitchSlot(refB.slotId)) {
        state.assignments[refA.slotId] = pB;
        state.assignments[refB.slotId] = pA;
        if (refB.slotId !== 'DH') {
          const repDh = pickBestBenchForSlot('DH');
          if (repDh) state.assignments.DH = repDh;
        }
        rebuildBenchFromRoster();
        return;
      }
      if (GR.isLegendTwoWay(pB) && isLegendDualActive(pB) && isPitchSlot(refB.slotId) && !isPitchSlot(refA.slotId)) {
        state.assignments[refB.slotId] = pA;
        state.assignments[refA.slotId] = pB;
        if (refA.slotId !== 'DH') {
          const repDh = pickBestBenchForSlot('DH');
          if (repDh) state.assignments.DH = repDh;
        }
        rebuildBenchFromRoster();
        return;
      }
    }

    // 通常の1対1入替
    if (refA.type === 'slot') state.assignments[refA.slotId] = pB;
    else state.bench[refA.index] = pB;
    if (refB.type === 'slot') state.assignments[refB.slotId] = pA;
    else state.bench[refB.index] = pA;
    rebuildBenchFromRoster();
  }

  function renderLineup() {
    const starterList = GR.ROSTER_SLOTS.map((s) => state.assignments[s.id]);
    const lineupPlayers = state.battingOrder.map((slotId) => state.assignments[slotId]);
    const syn = GR.evaluateSynergies(starterList);
    const combos = GR.evaluateLineupCombos(lineupPlayers);

    // 適正込みの平均チーム守備力をリアルタイム表示
    const fieldSlots = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
    const avgDef = Math.round(
      fieldSlots.reduce((sum, sid) => {
        const p = state.assignments[sid];
        return sum + p.field * GR.getPosFit(p, sid).mult;
      }, 0) / fieldSlots.length
    );

    const synListHtml = syn.active.length === 0
      ? '<div class="combo-empty">スタメン14名のシナジー未発動（ベンチとの入替で調整できます）</div>'
      : syn.active.map((a) =>
          '<div class="combo-item"><strong>' + esc(a.tier.label) + '（' + esc(a.tagName) + a.count + '）</strong>' + esc(a.tier.effectText) + '</div>'
        ).join('');

    const comboHtml = combos.length === 0
      ? '<div class="combo-empty">打順コンボ未発動（1-2番俊足、3-5番強打、4番パワー92+等で発動）</div>'
      : combos.map((c) =>
          '<div class="combo-item"><strong>' + esc(c.name) + '</strong>' + esc(c.desc) + '</div>'
        ).join('');

    const tabsHtml =
      '<div class="order-tabs">' +
        '<button type="button" class="order-tab-btn ' + (state.lineupTab === 'position' ? 'active' : '') + '" data-ltab="position">1. 守備配置・ベンチ（17名）</button>' +
        '<button type="button" class="order-tab-btn ' + (state.lineupTab === 'order' ? 'active' : '') + '" data-ltab="order">2. 打順決定（1〜9番）</button>' +
      '</div>';

    let tabBodyHtml = '';

    if (state.lineupTab === 'position') {
      const selPlayer = getSelectedPosPlayer();
      const legendTwoWay = findLegendTwoWayInRoster();
      const dualOn = isLegendDualActive(legendTwoWay);
      const legendPitSlot = getLegendPitchSlot(legendTwoWay);
      const legendPitDef = legendPitSlot ? GR.getSlotDef(legendPitSlot) : null;

      let dualBannerHtml = '';
      if (legendTwoWay) {
        if (dualOn) {
          dualBannerHtml =
            '<div class="twoway-dual-banner active">' +
              '<div class="twoway-dual-text">' +
                '<strong>★ 二刀流（投手＆DH）同時起用中！</strong>' +
                '<span>' + esc(legendTwoWay.name) + '（' + esc(legendPitDef ? legendPitDef.name : '投手') + ' ＆ 指名打者）※投手枠同士の入替も可</span>' +
              '</div>' +
              '<div class="twoway-dual-actions">' +
                '<button type="button" class="btn btn-outline btn-sm" id="btn-dual-off-pit">投手専任にする</button>' +
                '<button type="button" class="btn btn-outline btn-sm" id="btn-dual-off-dh">DH専任にする</button>' +
              '</div>' +
            '</div>';
        } else {
          dualBannerHtml =
            '<div class="twoway-dual-banner">' +
              '<div class="twoway-dual-text">' +
                '<strong>★ 二刀流特別ルール対応</strong>' +
                '<span>' + esc(legendTwoWay.name) + 'は「投手」と「指名打者(DH)」の両方に同時起用できます</span>' +
              '</div>' +
              '<button type="button" class="btn btn-gold btn-sm" id="btn-dual-on">投手＆DH 同時起用にする</button>' +
            '</div>';
        }
      }

      const helperMsg = selPlayer
        ? '選択中：<strong>' + esc(selPlayer.name) + '</strong>（' + esc(aptSummaryText(selPlayer)) + '）→ 入れ替えたい枠をタップ！'
        : '全選手どのポジションへも配置可能。2人タップで入替（ベンチ含む）';

      const renderSlotRow = (slot) => {
        const p = state.assignments[slot.id];
        const fit = GR.getPosFit(p, slot.id);
        const isSel = state.selectedPosRef && state.selectedPosRef.type === 'slot' && state.selectedPosRef.slotId === slot.id;
        const isPitchSlot = slot.role === 'pitcher';
        const isDualBadge = GR.isLegendTwoWay(p) && isLegendDualActive(p) && (slot.id === 'DH' || isPitchSlot);

        // 別の選手を選択中は「ここに移動した場合の適正プレビュー」を表示
        let previewHtml = '';
        if (selPlayer && !isSel && selPlayer !== p) {
          const selRef = state.selectedPosRef;
          const willTriggerDual = selRef && selRef.type === 'slot' && (
            (GR.isLegendTwoWay(selPlayer) && !isLegendDualActive(selPlayer) && (
              (GR.PITCHER_SLOT_IDS.includes(selRef.slotId) && slot.id === 'DH') ||
              (selRef.slotId === 'DH' && isPitchSlot)
            )) ||
            (GR.isLegendTwoWay(p) && !isLegendDualActive(p) && (
              (GR.PITCHER_SLOT_IDS.includes(slot.id) && selRef.slotId === 'DH') ||
              (slot.id === 'DH' && GR.PITCHER_SLOT_IDS.includes(selRef.slotId))
            ))
          );
          if (willTriggerDual) {
            previewHtml = '<span class="fit-preview-pill fit-best">★ 二刀流同時起用!</span>';
          } else {
            const pFit = GR.getPosFit(selPlayer, slot.id);
            previewHtml = '<span class="fit-preview-pill ' + pFit.cls + '">配置時 ' + pFit.code + '</span>';
          }
        }

        const keyLine = isPitchSlot
          ? '威' + rankHtml(p.stuff, 'rank-sm') + '<b>' + p.stuff + '</b> 制' + p.control + ' 変' + rankHtml(p.breakBall, 'rank-sm') + p.breakBall
          : 'ミ' + rankHtml(p.meet, 'rank-sm') + '<b>' + p.meet + '</b> パ' + rankHtml(p.power, 'rank-sm') + '<b>' + p.power + '</b> 走' + p.speed + ' 守' + p.field;

        return (
          '<div class="pos-slot-row ' + (isSel ? 'selected' : (selPlayer ? 'swap-candidate' : '')) + (isDualBadge ? ' is-dual-row' : '') + '" data-pos-slot="' + slot.id + '">' +
            '<div class="slot-label-box">' +
              '<span class="pos-chip ' + (isPitchSlot ? 'pitcher' : '') + '">' + esc(slot.label) + '</span>' +
              fitHtml(fit, false) +
            '</div>' +
            '<div class="lineup-main">' +
              '<div class="lineup-name-line">' +
                gradeHtml(p) +
                '<span>' + esc(p.name) + '</span>' +
                (p.isMyPlayer ? '<span class="draft1-badge">ドラ1</span>' : '') +
                (isDualBadge ? '<span class="twoway-active-badge">二刀流同時</span>' : '') +
                previewHtml +
              '</div>' +
              '<div class="pos-apt-line">' + esc(aptSummaryText(p)) + ' ' + traitsHtml(p.traits) + '</div>' +
              '<div class="lineup-stats-line" style="margin-top:2px;">' + keyLine + '</div>' +
            '</div>' +
            '<button type="button" class="info-mini-btn" data-inspect-id="' + p.id + '">詳細</button>' +
          '</div>'
        );
      };

      const batterSlotsHtml = GR.ROSTER_SLOTS.filter((s) => s.role === 'batter').map(renderSlotRow).join('');
      const pitcherSlotsHtml = GR.ROSTER_SLOTS.filter((s) => s.role === 'pitcher').map(renderSlotRow).join('');

      const benchRowsHtml = state.bench.map((p, idx) => {
        const isSel = state.selectedPosRef && state.selectedPosRef.type === 'bench' && state.selectedPosRef.index === idx;
        const keyLine = p.role === 'pitcher'
          ? '威' + rankHtml(p.stuff, 'rank-sm') + '<b>' + p.stuff + '</b> 制' + p.control + ' 変' + p.breakBall
          : 'ミ' + rankHtml(p.meet, 'rank-sm') + '<b>' + p.meet + '</b> パ' + rankHtml(p.power, 'rank-sm') + '<b>' + p.power + '</b> 走' + p.speed + ' 守' + p.field;

        return (
          '<div class="pos-slot-row bench-row ' + (isSel ? 'selected' : (selPlayer ? 'swap-candidate' : '')) + '" data-bench-idx="' + idx + '">' +
            '<div class="slot-label-box">' +
              '<span class="tag-pill">控' + (idx + 1) + '</span>' +
              '<span style="font-size:10px;font-weight:800;color:var(--ink-muted);">' + esc(p.posLabel) + '</span>' +
            '</div>' +
            '<div class="lineup-main">' +
              '<div class="lineup-name-line">' +
                gradeHtml(p) +
                '<span>' + esc(p.name) + '</span>' +
                growthHtml(p, false) +
              '</div>' +
              '<div class="pos-apt-line">' + esc(aptSummaryText(p)) + ' ' + traitsHtml(p.traits) + '</div>' +
              '<div class="lineup-stats-line" style="margin-top:2px;">' + keyLine + '</div>' +
            '</div>' +
            '<button type="button" class="info-mini-btn" data-inspect-id="' + p.id + '">詳細</button>' +
          '</div>'
        );
      }).join('');

      tabBodyHtml =
        '<div class="sheet-card">' +
          '<div class="section-label">' +
            '<span>スタメン野手（9枠）｜守備力 ' + avgDef + '</span>' +
            '<button type="button" class="btn btn-outline btn-sm" id="btn-auto-assign">自動最適配置</button>' +
          '</div>' +
          dualBannerHtml +
          '<p style="font-size:11px;color:var(--ink-muted);margin:0 0 8px;">' + helperMsg + '</p>' +
          batterSlotsHtml +
          '<h3 class="section-label" style="margin-top:12px;">スタメン投手（5枠：先発3・中継ぎ・抑え）</h3>' +
          pitcherSlotsHtml +
          '<h3 class="section-label" style="margin-top:12px;">ベンチ・控え（' + state.bench.length + '名）<span class="section-sub">控え総合力で選手層ボーナス</span></h3>' +
          benchRowsHtml +
        '</div>';
    } else {
      // タブ2：打順決定（1〜9番）
      const orderRowsHtml = state.battingOrder.map((slotId, idx) => {
        const p = state.assignments[slotId];
        const slotDef = GR.getSlotDef(slotId);
        const fit = GR.getPosFit(p, slotId);
        const isSel = state.swapOrderIdx === idx;
        return (
          '<div class="lineup-row ' + (isSel ? 'selected' : '') + '" data-order-idx="' + idx + '">' +
            '<div class="lineup-num">' + (idx + 1) + '</div>' +
            gradeHtml(p) +
            '<span class="pos-chip">' + esc(slotDef.label) + '</span>' +
            '<div class="lineup-main">' +
              '<div class="lineup-name-line">' +
                '<span>' + esc(p.name) + '</span>' +
                fitHtml(fit, false) +
                traitsHtml(p.traits) +
              '</div>' +
              '<div class="lineup-stats-line" style="margin-top:2px;">ミ' + rankHtml(p.meet, 'rank-sm') + '<b>' + p.meet + '</b> パ' + rankHtml(p.power, 'rank-sm') + '<b>' + p.power + '</b> 走' + rankHtml(p.speed, 'rank-sm') + p.speed + '</div>' +
            '</div>' +
            '<div class="order-arrows">' +
              '<button type="button" class="arrow-btn" data-move-up="' + idx + '" ' + (idx === 0 ? 'disabled' : '') + '>▲</button>' +
              '<button type="button" class="arrow-btn" data-move-dn="' + idx + '" ' + (idx === 8 ? 'disabled' : '') + '>▼</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      tabBodyHtml =
        '<div class="sheet-card">' +
          '<div class="section-label">' +
            '<span>打順決定（1〜9番）</span>' +
            '<button type="button" class="btn btn-outline btn-sm" id="btn-auto-order">おすすめ打順</button>' +
          '</div>' +
          '<p style="font-size:11px;color:var(--ink-muted);margin:0 0 8px;">2タップ入替、または右端の ▲▼ ボタンで打順を自由に組めます。</p>' +
          orderRowsHtml +
        '</div>';
    }

    rootEl.innerHTML =
      tabsHtml +
      '<div class="sheet-card soft">' +
        '<h2 class="section-label">発動シナジー＆打順コンボ</h2>' +
        '<div class="combo-list">' + synListHtml + comboHtml + '</div>' +
      '</div>' +
      tabBodyHtml +
      '<div class="sticky-bottom-bar">' +
        '<button type="button" class="btn btn-red btn-block" id="btn-run-season">シーズン開幕（143試合を一瞬で計算）</button>' +
      '</div>';

    // タブ切替
    rootEl.querySelectorAll('[data-ltab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Sound.tap();
        state.lineupTab = btn.getAttribute('data-ltab');
        state.selectedPosRef = null;
        state.swapOrderIdx = null;
        renderLineup();
      });
    });

    // 詳細ボタン（親のクリック入替を止める）
    rootEl.querySelectorAll('[data-inspect-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.getAttribute('data-inspect-id');
        const p = state.roster.find((x) => x.id === pid);
        if (p) openPlayerModal(p, null);
      });
    });

    // タブ1：守備配置・ベンチ入替
    rootEl.querySelectorAll('[data-pos-slot]').forEach((row) => {
      row.addEventListener('click', () => {
        Sound.tap();
        const ref = { type: 'slot', slotId: row.getAttribute('data-pos-slot') };
        if (!state.selectedPosRef) {
          state.selectedPosRef = ref;
        } else if (state.selectedPosRef.type === 'slot' && state.selectedPosRef.slotId === ref.slotId) {
          state.selectedPosRef = null;
        } else {
          swapPositionRefs(state.selectedPosRef, ref);
          state.selectedPosRef = null;
        }
        renderLineup();
      });
    });

    rootEl.querySelectorAll('[data-bench-idx]').forEach((row) => {
      row.addEventListener('click', () => {
        Sound.tap();
        const ref = { type: 'bench', index: parseInt(row.getAttribute('data-bench-idx'), 10) };
        if (!state.selectedPosRef) {
          state.selectedPosRef = ref;
        } else if (state.selectedPosRef.type === 'bench' && state.selectedPosRef.index === ref.index) {
          state.selectedPosRef = null;
        } else {
          swapPositionRefs(state.selectedPosRef, ref);
          state.selectedPosRef = null;
        }
        renderLineup();
      });
    });

    const autoAssignBtn = document.getElementById('btn-auto-assign');
    if (autoAssignBtn) {
      autoAssignBtn.addEventListener('click', () => {
        Sound.tap();
        const opt = GR.buildOptimalAssignments(state.roster);
        state.assignments = opt.assignments;
        state.bench = opt.bench;
        state.battingOrder = opt.battingOrder;
        state.selectedPosRef = null;
        renderLineup();
      });
    }

    const dualOnBtn = document.getElementById('btn-dual-on');
    if (dualOnBtn) {
      dualOnBtn.addEventListener('click', () => {
        Sound.tap();
        const lt = findLegendTwoWayInRoster();
        if (lt) {
          activateLegendDualRole(lt, getLegendPitchSlot(lt) || 'SP1');
          state.selectedPosRef = null;
          renderLineup();
        }
      });
    }
    const dualOffPitBtn = document.getElementById('btn-dual-off-pit');
    if (dualOffPitBtn) {
      dualOffPitBtn.addEventListener('click', () => {
        Sound.tap();
        const lt = findLegendTwoWayInRoster();
        if (lt) {
          deactivateLegendDualRole(lt, 'pitcher');
          state.selectedPosRef = null;
          renderLineup();
        }
      });
    }
    const dualOffDhBtn = document.getElementById('btn-dual-off-dh');
    if (dualOffDhBtn) {
      dualOffDhBtn.addEventListener('click', () => {
        Sound.tap();
        const lt = findLegendTwoWayInRoster();
        if (lt) {
          deactivateLegendDualRole(lt, 'DH');
          state.selectedPosRef = null;
          renderLineup();
        }
      });
    }

    // タブ2：打順入替＆▲▼移動
    rootEl.querySelectorAll('[data-order-idx]').forEach((row) => {
      row.addEventListener('click', () => {
        Sound.tap();
        const idx = parseInt(row.getAttribute('data-order-idx'), 10);
        if (state.swapOrderIdx === null) {
          state.swapOrderIdx = idx;
        } else if (state.swapOrderIdx === idx) {
          state.swapOrderIdx = null;
        } else {
          const tmp = state.battingOrder[state.swapOrderIdx];
          state.battingOrder[state.swapOrderIdx] = state.battingOrder[idx];
          state.battingOrder[idx] = tmp;
          state.swapOrderIdx = null;
        }
        renderLineup();
      });
    });

    rootEl.querySelectorAll('[data-move-up]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-move-up'), 10);
        if (idx <= 0) return;
        Sound.tap();
        const tmp = state.battingOrder[idx - 1];
        state.battingOrder[idx - 1] = state.battingOrder[idx];
        state.battingOrder[idx] = tmp;
        state.swapOrderIdx = null;
        renderLineup();
      });
    });

    rootEl.querySelectorAll('[data-move-dn]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-move-dn'), 10);
        if (idx >= 8) return;
        Sound.tap();
        const tmp = state.battingOrder[idx + 1];
        state.battingOrder[idx + 1] = state.battingOrder[idx];
        state.battingOrder[idx] = tmp;
        state.swapOrderIdx = null;
        renderLineup();
      });
    });

    const autoOrderBtn = document.getElementById('btn-auto-order');
    if (autoOrderBtn) {
      autoOrderBtn.addEventListener('click', () => {
        Sound.tap();
        state.battingOrder = GR.buildOptimalBattingOrder(state.assignments);
        state.swapOrderIdx = null;
        renderLineup();
      });
    }

    document.getElementById('btn-run-season').addEventListener('click', () => {
      Sound.mod();
      state.seasonResult = GR.runSeason(state.assignments, state.battingOrder, state.bench, state.teamName);
      state.csState = null;
      saveRunRecord(state.seasonResult);
      state.resultSortKey = 'order';
      state.resultSortAsc = true;
      startPennantDigest();
    });
  }

  // =========================================================
  // 4.5 ペナント高速ダイジェスト演出（約2.8秒・スキップ可）
  // =========================================================
  function startPennantDigest() {
    clearSimTimers();
    const tl = (state.seasonResult && state.seasonResult.seasonTimeline) || [];
    if (tl.length === 0) {
      state.phase = 'result';
      render();
      global.scrollTo(0, 0);
      return;
    }

    state.phase = 'simulating';
    state.simStepIdx = 0;
    render();
    global.scrollTo(0, 0);
    Sound.tick(1.0);

    for (let i = 1; i < tl.length; i++) {
      const tid = setTimeout(() => {
        if (state.phase !== 'simulating') return;
        state.simStepIdx = i;
        const item = tl[i];
        if (i === tl.length - 1) {
          Sound.fanfare('jackpot');
        } else {
          Sound.tick(item.rank === 1 ? 1.35 : (item.rank <= 3 ? 1.12 : 0.92));
        }
        renderSimulating();
      }, i * 520);
      state.simTimers.push(tid);
    }

    const doneTid = setTimeout(() => {
      if (state.phase !== 'simulating') return;
      clearSimTimers();
      state.phase = 'result';
      render();
      global.scrollTo(0, 0);
    }, (tl.length - 1) * 520 + 680);
    state.simTimers.push(doneTid);
  }

  function renderSimulating() {
    const res = state.seasonResult;
    const tl = (res && res.seasonTimeline) || [];
    const idx = Math.min(state.simStepIdx, tl.length - 1);
    const cur = tl[idx];
    if (!cur) return;

    const pct = Math.round((cur.day / 143) * 100);
    const isFinal = idx === tl.length - 1;
    const rankCls = cur.rank === 1 ? 'rank-1' : (cur.rank <= 3 ? 'rank-a' : 'rank-b');

    const dotsHtml = tl.map((item, i) =>
      '<div class="sim-step-dot ' + (i < idx ? 'done' : (i === idx ? 'cur' : '')) + '">' +
        '<span>' + item.day + '戦</span>' +
      '</div>'
    ).join('');

    rootEl.innerHTML =
      '<div class="sim-digest-board ' + (isFinal ? 'is-final' : '') + '">' +
        '<div class="sim-board-head">' +
          '<span class="sim-live-pill">' + (isFinal ? 'FINISH' : 'LIVE DIGEST') + '</span>' +
          '<span class="sim-board-team">' + esc(state.teamName) + ' — ペナントレース速報</span>' +
        '</div>' +

        '<div class="sim-phase-line">' +
          '<span class="sim-phase-tag">' + esc(cur.phase) + '</span>' +
          '<span class="sim-day-counter"><strong>' + cur.day + '</strong> / 143 試合</span>' +
        '</div>' +

        '<div class="sim-progress-track">' +
          '<div class="sim-progress-fill" style="width:' + pct + '%;"></div>' +
        '</div>' +
        '<div class="sim-steps-row">' + dotsHtml + '</div>' +

        '<div class="sim-scoreboard-grid">' +
          '<div class="sim-rank-box ' + rankCls + '">' +
            '<small>現在順位</small>' +
            '<strong>' + cur.rank + '<span>位</span></strong>' +
          '</div>' +
          '<div class="sim-rec-box">' +
            '<div class="sim-rec-wl">' + cur.w + '<small>勝</small> ' + cur.l + '<small>敗</small> ' + cur.d + '<small>分</small></div>' +
            '<div class="sim-rec-sub">首位：' + esc(cur.leaderShort) + '（' + esc(cur.gb) + '）</div>' +
            '<div class="sim-rec-comment">' + esc(cur.comment) + '</div>' +
          '</div>' +
        '</div>' +

        (cur.myStatLine
          ? '<div class="sim-myplayer-ticker">' +
              '<span class="draft1-badge">ドラ1途中経過</span> ' +
              '<span>' + esc(cur.myStatLine) + '</span>' +
            '</div>'
          : '') +

        '<div class="sim-digest-foot">' +
          '<span class="sim-foot-note">' + (isFinal ? '号外を集計しています…' : '143試合を高速進行中…') + '</span>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-skip-sim">結果へスキップ →</button>' +
        '</div>' +
      '</div>';

    const skipBtn = document.getElementById('btn-skip-sim');
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        Sound.tap();
        clearSimTimers();
        state.phase = 'result';
        render();
        global.scrollTo(0, 0);
      });
    }
  }

  // =========================================================
  // 5. 結果発表画面（スポーツ新聞一面風）
  // =========================================================
  function buildMyPlayerFeatureCardHtml(rep) {
    if (!rep || !rep.player) return '';
    const p = rep.player;
    const jersey = (state.draft1Contract && state.draft1Contract.jersey) || p.legendJersey || '1';
    const grade = GR.getPlayerGrade(p);
    const ovr = GR.playerOverall(p);
    const roleSub = (rep.batterObj && rep.pitcherObj)
      ? (rep.batterObj.order + '番・DH ＆ ' + rep.pitcherObj.assignedLabel + '（二刀流同時出場）')
      : (rep.batterObj
          ? (rep.batterObj.order + '番・' + rep.batterObj.assignedLabel + '（スタメン出場）')
          : (rep.pitcherObj
              ? (rep.pitcherObj.assignedLabel + '（投手スタメン）')
              : (p.posName + '（一軍ベンチ）')));

    const talentPillHtml = p.talentName
      ? '<span class="mp-talent-pill ' + (p.talentRarity === 'legend' ? 'is-legend' : (p.talentRarity === 'unique' ? 'is-unique' : '')) + '">' +
          (p.talentRarity === 'legend' ? 'LEGEND：' : (p.talentRarity === 'unique' ? 'UNIQUE：' : '才能：')) +
          esc(p.talentName) +
        '</span>'
      : '';

    const titlesRibbonHtml = rep.titles.length > 0
      ? '<div class="mp-titles-row">' +
          rep.titles.map((t) => '<span class="mp-title-ribbon">★ ' + esc(t) + '</span>').join('') +
        '</div>'
      : '';

    let statsPanelHtml = '';
    if (rep.batterObj && rep.pitcherObj) {
      const bs = rep.batterObj.stats;
      const bm = rep.batterObj.metrics;
      const ps = rep.pitcherObj.stats;
      const pm = rep.pitcherObj.metrics;
      const isSp = GR.STARTER_SLOT_IDS.includes(rep.pitcherObj.assignedSlot);
      const isMr = rep.pitcherObj.assignedSlot === 'MR';
      const k9 = pm.ip > 0 ? ((ps.so * 9) / pm.ip).toFixed(2) : '0.00';
      const keyLabel = isSp ? '勝敗' : (isMr ? 'ホールド' : 'セーブ');
      const keyVal = isSp
        ? (ps.w + '<small>勝</small>' + ps.l + '<small>敗</small>')
        : (isMr ? (ps.hld + '<small>H</small>') : (ps.sv + '<small>S</small>'));
      const totalWar = typeof rep.combinedWar === 'number'
        ? rep.combinedWar
        : Math.round((bm.war + pm.war) * 10) / 10;

      statsPanelHtml =
        '<div class="mp-dual-war-bar">' +
          '<span class="mp-dual-war-label">★ 二刀流 合算WAR</span>' +
          '<strong class="mp-dual-war-val">' + GR.formatWar(totalWar) + '</strong>' +
          '<span class="mp-dual-war-break">（打 ' + GR.formatWar(bm.war) + ' ＋ 投 ' + GR.formatWar(pm.war) + '）</span>' +
        '</div>' +
        '<div class="mp-dual-subhead">BATTING — 指名打者（' + rep.batterObj.order + '番DH）</div>' +
        '<div class="mp-stats-main">' +
          '<div class="mp-stat-hero"><div class="mp-sk">打率</div><div class="mp-sv ' + (bm.avg >= 0.330 ? 'hot' : '') + '">' + GR.formatAvg(bm.avg) + '</div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">本塁打</div><div class="mp-sv ' + (bs.hr >= 35 ? 'hot' : '') + '">' + bs.hr + '<small>本</small></div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">打点</div><div class="mp-sv ' + (bs.rbi >= 100 ? 'hot' : '') + '">' + bs.rbi + '<small>点</small></div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">OPS</div><div class="mp-sv ' + (bm.ops >= 0.950 ? 'hot' : '') + '">' + bm.ops.toFixed(3) + '</div></div>' +
        '</div>' +
        '<div class="mp-stats-detail" style="margin-bottom:10px;">' +
          '<div class="mp-sd-cell"><span>安打 / 盗塁</span><strong>' + bs.h + '安打 / ' + bs.sb + '盗</strong></div>' +
          '<div class="mp-sd-cell"><span>猛打賞 / 打撃WAR</span><strong>' + rep.extra.moshashoCount + '回 / ' + GR.formatWar(bm.war) + '</strong></div>' +
        '</div>' +
        '<div class="mp-dual-subhead is-pit">PITCHING — ' + esc(rep.pitcherObj.assignedLabel) + '登板</div>' +
        '<div class="mp-stats-main">' +
          '<div class="mp-stat-hero"><div class="mp-sk">防御率</div><div class="mp-sv ' + (pm.era <= 2.20 ? 'hot' : '') + '">' + pm.era.toFixed(2) + '</div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">' + keyLabel + '</div><div class="mp-sv hot">' + keyVal + '</div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">奪三振</div><div class="mp-sv">' + ps.so + '<small>K</small></div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">投球回</div><div class="mp-sv">' + pm.ip.toFixed(1) + '<small>回</small></div></div>' +
        '</div>' +
        '<div class="mp-stats-detail">' +
          '<div class="mp-sd-cell"><span>WHIP / 奪三振率</span><strong>' + pm.whip.toFixed(2) + ' / ' + k9 + '</strong></div>' +
          '<div class="mp-sd-cell"><span>2桁K / 投手WAR</span><strong>' + rep.extra.tenKGames + '回 / ' + GR.formatWar(pm.war) + '</strong></div>' +
        '</div>';
    } else if (rep.batterObj) {
      const s = rep.batterObj.stats;
      const m = rep.batterObj.metrics;
      const sbAtt = s.sb + s.cs;
      const sbRate = sbAtt > 0 ? Math.round((s.sb / sbAtt) * 100) + '%' : '-';
      statsPanelHtml =
        '<div class="mp-stats-main">' +
          '<div class="mp-stat-hero"><div class="mp-sk">打率</div><div class="mp-sv ' + (m.avg >= 0.330 ? 'hot' : '') + '">' + GR.formatAvg(m.avg) + '</div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">本塁打</div><div class="mp-sv ' + (s.hr >= 35 ? 'hot' : '') + '">' + s.hr + '<small>本</small></div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">打点</div><div class="mp-sv ' + (s.rbi >= 100 ? 'hot' : '') + '">' + s.rbi + '<small>点</small></div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">OPS</div><div class="mp-sv ' + (m.ops >= 0.950 ? 'hot' : '') + '">' + m.ops.toFixed(3) + '</div></div>' +
        '</div>' +
        '<div class="mp-stats-detail">' +
          '<div class="mp-sd-cell"><span>安打（二/三）</span><strong>' + s.h + ' (' + s.double + '/' + s.triple + ')</strong></div>' +
          '<div class="mp-sd-cell"><span>出塁率 / 長打率</span><strong>' + GR.formatAvg(m.obp) + ' / ' + GR.formatAvg(m.slg) + '</strong></div>' +
          '<div class="mp-sd-cell"><span>盗塁（成功率）</span><strong>' + s.sb + '盗 (' + sbRate + ')</strong></div>' +
          '<div class="mp-sd-cell"><span>得点 / 四球 / 三振</span><strong>' + s.r + ' / ' + s.bb + ' / ' + s.so + '</strong></div>' +
          '<div class="mp-sd-cell"><span>猛打賞 / マルチ弾</span><strong>' + rep.extra.moshashoCount + '回 / ' + rep.extra.multiHrGames + '回</strong></div>' +
          '<div class="mp-sd-cell"><span>最長連続安打 / WAR</span><strong>' + rep.extra.maxHitStreak + '試合 / ' + GR.formatWar(m.war) + '</strong></div>' +
        '</div>';
    } else if (rep.pitcherObj) {
      const s = rep.pitcherObj.stats;
      const m = rep.pitcherObj.metrics;
      const isSp = GR.STARTER_SLOT_IDS.includes(rep.pitcherObj.assignedSlot);
      const isMr = rep.pitcherObj.assignedSlot === 'MR';
      const k9 = m.ip > 0 ? ((s.so * 9) / m.ip).toFixed(2) : '0.00';
      const keyLabel = isSp ? '勝敗' : (isMr ? 'ホールド' : 'セーブ');
      const keyVal = isSp
        ? (s.w + '<small>勝</small>' + s.l + '<small>敗</small>')
        : (isMr ? (s.hld + '<small>H</small>') : (s.sv + '<small>S</small>'));
      statsPanelHtml =
        '<div class="mp-stats-main">' +
          '<div class="mp-stat-hero"><div class="mp-sk">防御率</div><div class="mp-sv ' + (m.era <= 2.20 ? 'hot' : '') + '">' + m.era.toFixed(2) + '</div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">' + keyLabel + '</div><div class="mp-sv hot">' + keyVal + '</div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">奪三振</div><div class="mp-sv">' + s.so + '<small>K</small></div></div>' +
          '<div class="mp-stat-hero"><div class="mp-sk">投球回</div><div class="mp-sv">' + m.ip.toFixed(1) + '<small>回</small></div></div>' +
        '</div>' +
        '<div class="mp-stats-detail">' +
          '<div class="mp-sd-cell"><span>登板数</span><strong>' + s.g + '試合</strong></div>' +
          '<div class="mp-sd-cell"><span>WHIP / 奪三振率</span><strong>' + m.whip.toFixed(2) + ' / ' + k9 + '</strong></div>' +
          '<div class="mp-sd-cell"><span>被安打 / 被本塁打</span><strong>' + s.h + ' / ' + s.hr + '</strong></div>' +
          '<div class="mp-sd-cell"><span>与四球 / 自責点</span><strong>' + s.bb + ' / ' + s.er + '</strong></div>' +
          '<div class="mp-sd-cell"><span>無失点登板</span><strong>' + rep.extra.scorelessApps + '試合</strong></div>' +
          '<div class="mp-sd-cell"><span>2桁K試合 / WAR</span><strong>' + rep.extra.tenKGames + '回 / ' + GR.formatWar(m.war) + '</strong></div>' +
        '</div>';
    } else {
      statsPanelHtml =
        '<div class="mp-stats-detail">' +
          '<div class="mp-sd-cell"><span>最終総合力</span><strong>' + ovr + '（' + grade.code + '）</strong></div>' +
          '<div class="mp-sd-cell"><span>登録状況</span><strong>一軍ベンチ控え</strong></div>' +
        '</div>';
    }

    const chaptersHtml = rep.chapters.map((ch) =>
      '<div class="mp-story-item">' +
        '<div class="mp-story-phase">' + esc(ch.phase) + '</div>' +
        '<div class="mp-story-body">' +
          '<div class="mp-story-title">' + esc(ch.title) + '</div>' +
          '<p class="mp-story-text">' + esc(ch.body) + '</p>' +
        '</div>' +
      '</div>'
    ).join('');

    return (
      '<section class="myplayer-feature-card">' +
        '<div class="mp-top-ribbon">' +
          '<span class="mp-ribbon-kicker">DRAFT 1ST — SEASON FEATURE CARD</span>' +
          '<span class="mp-verdict-pill">' + esc(rep.verdictBadge) + '</span>' +
        '</div>' +

        '<div class="mp-hero-stage">' +
          '<img class="mp-silhouette-img" src="assets/myplayer-silhouette.jpg" alt="野球選手シルエット" />' +
          '<div class="mp-hero-vignette"></div>' +

          '<div class="mp-hero-top-meta">' +
            '<div class="mp-grade-box">' +
              gradeHtml(p) +
              '<span class="mp-ovr-pill">総合 <b>' + ovr + '</b></span>' +
            '</div>' +
            '<div class="mp-jersey-badge"><small>NO.</small><strong>' + esc(jersey) + '</strong></div>' +
          '</div>' +

          '<div class="mp-hero-bottom-meta">' +
            '<div class="mp-role-line">' + esc(state.teamName) + ' ／ ' + esc(roleSub) + '</div>' +
            '<h2 class="mp-hero-name">' + esc(p.name) + '</h2>' +
            '<div class="mp-badges-line">' +
              talentPillHtml +
              (p.twoWay ? '<span class="stamp-gem">二刀流</span>' : '') +
              growthHtml(p, false) +
            '</div>' +
            titlesRibbonHtml +
          '</div>' +
        '</div>' +

        '<div class="mp-catchcopy">' + esc(rep.catchcopy) + '</div>' +

        '<div class="mp-stats-panel">' +
          statsPanelHtml +
        '</div>' +

        '<div class="mp-story-section">' +
          '<div class="mp-story-head">SEASON STORY — 143試合の軌跡</div>' +
          '<div class="mp-story-list">' + chaptersHtml + '</div>' +
        '</div>' +

        '<div class="mp-card-footer">' +
          '<div class="mp-traits-mini">' +
            (p.traits && p.traits.length > 0 ? traitsHtml(p.traits) : '<span style="font-size:11px;color:var(--ink-muted);">特殊能力なし</span>') +
          '</div>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-myplayer-detail">全能力・詳細を見る →</button>' +
        '</div>' +
      '</section>'
    );
  }

  function renderResult() {
    const res = state.seasonResult;
    const st = res.userStanding;
    const uTeam = res.userTeam;

    const sortedBatters = uTeam.batters.slice().sort((a, b) => {
      let va, vb;
      switch (state.resultSortKey) {
        case 'avg': va = a.metrics.avg; vb = b.metrics.avg; break;
        case 'hr':  va = a.stats.hr; vb = b.stats.hr; break;
        case 'rbi': va = a.stats.rbi; vb = b.stats.rbi; break;
        case 'sb':  va = a.stats.sb; vb = b.stats.sb; break;
        case 'ops': va = a.metrics.ops; vb = b.metrics.ops; break;
        case 'war': va = a.metrics.war; vb = b.metrics.war; break;
        default:    va = a.order; vb = b.order; break;
      }
      return state.resultSortAsc ? va - vb : vb - va;
    });

    const batterRows = sortedBatters.map((b) => {
      const isMonster = b.metrics.avg >= 0.340 || b.stats.hr >= 35 || b.metrics.war >= 5.5 || b.titles.length >= 2;
      const titleLine = b.titles.length > 0 ? '<span class="player-cell-sub">' + esc(b.titles.join('・')) + '</span>' : '';
      return (
        '<tr class="' + (isMonster ? 'row-monster' : '') + '" data-batter-id="' + b.player.id + '">' +
          '<td class="col-left" style="width:18px;font-weight:800;color:var(--green);">' + b.order + '</td>' +
          '<td class="col-left">' +
            '<span class="player-cell-name">' + gradeHtml(b.player) + ' ' + esc(b.assignedLabel) + ' ' + esc(b.player.name) + (b.player.isMyPlayer ? ' <span class="draft1-badge">ドラ1</span>' : '') + '</span>' +
            titleLine +
          '</td>' +
          '<td class="' + (b.metrics.avg >= 0.300 ? 'td-num-hot' : 'td-num-strong') + '">' + GR.formatAvg(b.metrics.avg) + '</td>' +
          '<td class="' + (b.stats.hr >= 25 ? 'td-num-hot' : 'td-num-strong') + '">' + b.stats.hr + '</td>' +
          '<td class="' + (b.stats.rbi >= 85 ? 'td-num-hot' : '') + '">' + b.stats.rbi + '</td>' +
          '<td>' + b.stats.sb + '</td>' +
          '<td class="' + (b.metrics.ops >= 0.900 ? 'td-num-hot' : '') + '">' + b.metrics.ops.toFixed(3) + '</td>' +
          '<td class="' + (b.metrics.war >= 4.0 ? 'td-num-hot' : 'td-num-strong') + '">' + GR.formatWar(b.metrics.war) + '</td>' +
        '</tr>'
      );
    }).join('');

    const pitchers = uTeam.pitchers || [uTeam.sp, uTeam.mr, uTeam.rp].filter(Boolean);
    const pitcherRows = pitchers.map((pt) => {
      const isSp = GR.STARTER_SLOT_IDS.includes(pt.assignedSlot);
      const isMr = pt.assignedSlot === 'MR';
      const isMonster = pt.metrics.era <= 2.00 || pt.metrics.war >= 4.5 || pt.titles.length > 0;
      const titleLine = pt.titles.length > 0 ? '<span class="player-cell-sub">' + esc(pt.titles.join('・')) + '</span>' : '';
      const wlText = isSp ? (pt.stats.w + '勝' + pt.stats.l + '敗') : (isMr ? (pt.stats.hld + 'H') : (pt.stats.sv + 'S'));
      return (
        '<tr class="' + (isMonster ? 'row-monster' : '') + '" data-pitcher-id="' + pt.player.id + '">' +
          '<td class="col-left">' +
            '<span class="player-cell-name">' + gradeHtml(pt.player) + ' ' + esc(pt.assignedLabel) + ' ' + esc(pt.player.name) + (pt.player.isMyPlayer ? ' <span class="draft1-badge">ドラ1</span>' : '') + '</span>' +
            titleLine +
          '</td>' +
          '<td class="' + (pt.metrics.era <= 2.20 ? 'td-num-hot' : 'td-num-strong') + '">' + pt.metrics.era.toFixed(2) + '</td>' +
          '<td class="td-num-strong">' + wlText + '</td>' +
          '<td>' + pt.stats.so + '</td>' +
          '<td>' + pt.metrics.ip.toFixed(1) + '</td>' +
          '<td class="' + (pt.metrics.war >= 3.5 ? 'td-num-hot' : 'td-num-strong') + '">' + GR.formatWar(pt.metrics.war) + '</td>' +
        '</tr>'
      );
    }).join('');

    const benchSummaryHtml = (uTeam.bench && uTeam.bench.length > 0)
      ? '<div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--line);font-size:11px;color:var(--ink-muted);">' +
          '<strong>ベンチ控え：</strong>' +
          uTeam.bench.map((p) => esc(p.posLabel + ' ' + p.name) + '（' + GR.getPlayerGrade(p).code + '）').join(' ／ ') +
        '</div>'
      : '';

    const standingRows = res.standings.map((s) =>
      '<tr class="' + (s.isUser ? 'row-user' : '') + '">' +
        '<td class="col-left" style="width:24px;font-weight:800;">' + s.rank + '</td>' +
        '<td class="col-left">' + esc(s.name) + '</td>' +
        '<td>' + s.w + '</td>' +
        '<td>' + s.l + '</td>' +
        '<td>' + s.d + '</td>' +
        '<td>' + s.pct.toFixed(3).replace(/^0/, '') + '</td>' +
        '<td>' + s.gb + '</td>' +
      '</tr>'
    ).join('');

    const lt = res.leagueTitles;
    const isPitchSlotFn = (s) => GR.PITCHER_SLOT_IDS.includes(s);
    const titleEntries = [
      { label: 'MVP',          ref: lt.mvp, val: lt.mvp ? (isPitchSlotFn(lt.mvp.assignedSlot) ? lt.mvp.metrics.era.toFixed(2) : GR.formatAvg(lt.mvp.metrics.avg) + '/' + lt.mvp.stats.hr + '本') : '-' },
      { label: '首位打者',     ref: lt.avg, val: lt.avg ? GR.formatAvg(lt.avg.metrics.avg) : '-' },
      { label: '本塁打王',     ref: lt.hr,  val: lt.hr ? lt.hr.stats.hr + '本' : '-' },
      { label: '打点王',       ref: lt.rbi, val: lt.rbi ? lt.rbi.stats.rbi + '点' : '-' },
      { label: '盗塁王',       ref: lt.sb,  val: lt.sb ? lt.sb.stats.sb + '盗' : '-' },
      { label: '最優秀防御率', ref: lt.era, val: lt.era ? lt.era.metrics.era.toFixed(2) : '-' },
      { label: '最多奪三振',   ref: lt.k,   val: lt.k ? lt.k.stats.so + 'K' : '-' },
      { label: '最優秀中継ぎ', ref: lt.hld, val: lt.hld ? lt.hld.stats.hld + 'H' : '-' },
      { label: '最多セーブ',   ref: lt.sv,  val: lt.sv ? lt.sv.stats.sv + 'S' : '-' }
    ];

    const titlesHtml = titleEntries.map((item) => {
      const isMine = item.ref && item.ref.teamId === 'user';
      return (
        '<div class="title-holder ' + (isMine ? 'mine' : '') + '">' +
          '<div class="th-award">' + item.label + '</div>' +
          '<span class="th-val">' + esc(item.val) + '</span>' +
          '<div class="th-name">' + (item.ref ? esc(item.ref.player.name) + '（' + esc(item.ref.teamShort) + '）' : '-') + '</div>' +
        '</div>'
      );
    }).join('');

    const isGoldSeal = res.teamGrade === 'SSS' || res.teamGrade === 'SS' || res.teamGrade === 'S';
    const myPlayerCardHtml = buildMyPlayerFeatureCardHtml(res.myPlayerReport);
    const csFinished = !!(state.csState && (state.csState.status === 'champion' || state.csState.status === 'eliminated'));
    const csInProgress = !!(state.csState && !csFinished);

    rootEl.innerHTML =
      '<div class="extra-banner">' +
        '<div class="extra-top-strip">' +
          '<span class="extra-stamp-label">号外・ペナント決着</span>' +
          '<span class="extra-date">' + esc(state.teamName) + ' / 全143試合</span>' +
        '</div>' +
        '<h1 class="extra-headline">' + esc(res.headline) + '</h1>' +
        '<div class="grade-seal ' + (isGoldSeal ? 'gold' : '') + '">' +
          '<small>評価</small><strong>' + res.teamGrade + '</strong>' +
        '</div>' +
        '<div class="summary-bar">' +
          '<div class="sum-cell"><div class="sum-k">最終順位</div><div class="sum-v">' + st.rank + '位</div></div>' +
          '<div class="sum-cell"><div class="sum-k">勝敗</div><div class="sum-v">' + st.w + '-' + st.l + '</div></div>' +
          '<div class="sum-cell"><div class="sum-k">勝率</div><div class="sum-v">' + st.pct.toFixed(3).replace(/^0/, '') + '</div></div>' +
          '<div class="sum-cell"><div class="sum-k">得失点差</div><div class="sum-v">' + (st.rs - st.ra >= 0 ? '+' : '') + (st.rs - st.ra) + '</div></div>' +
        '</div>' +
      '</div>' +

      myPlayerCardHtml +

      '<div class="sheet-card">' +
        '<h2 class="section-label">野手個人成績（9名）<span class="section-sub">見出しで並替／行タップで詳細</span></h2>' +
        '<table class="stats-table">' +
          '<thead><tr>' +
            '<th class="col-left" data-sort="order">順</th>' +
            '<th class="col-left" data-sort="order">選手</th>' +
            '<th data-sort="avg">打率</th>' +
            '<th data-sort="hr">本</th>' +
            '<th data-sort="rbi">打点</th>' +
            '<th data-sort="sb">盗</th>' +
            '<th data-sort="ops">OPS</th>' +
            '<th data-sort="war">WAR</th>' +
          '</tr></thead>' +
          '<tbody>' + batterRows + '</tbody>' +
        '</table>' +

        '<h2 class="section-label" style="margin-top:14px;">投手個人成績（5名：先発3・中継ぎ・抑え）<span class="section-sub">タップで詳細</span></h2>' +
        '<table class="stats-table">' +
          '<thead><tr>' +
            '<th class="col-left">投手</th>' +
            '<th>防御率</th>' +
            '<th>勝敗/H/S</th>' +
            '<th>奪三振</th>' +
            '<th>回</th>' +
            '<th>WAR</th>' +
          '</tr></thead>' +
          '<tbody>' + pitcherRows + '</tbody>' +
        '</table>' +
        benchSummaryHtml +
      '</div>' +

      '<div class="sheet-card">' +
        '<h2 class="section-label">今シーズンの名場面</h2>' +
        '<ul class="highlight-list">' +
          res.highlights.map((h) => '<li>' + esc(h) + '</li>').join('') +
        '</ul>' +
      '</div>' +

      '<div class="sheet-card">' +
        '<h2 class="section-label">リーグ順位表（全6球団）</h2>' +
        '<table class="stats-table">' +
          '<thead><tr>' +
            '<th class="col-left">位</th>' +
            '<th class="col-left">球団</th>' +
            '<th>勝</th>' +
            '<th>敗</th>' +
            '<th>分</th>' +
            '<th>勝率</th>' +
            '<th>差</th>' +
          '</tr></thead>' +
          '<tbody>' + standingRows + '</tbody>' +
        '</table>' +
      '</div>' +

      '<div class="sheet-card soft">' +
        '<h2 class="section-label">リーグ個人タイトル<span class="section-sub">金枠＝自軍獲得</span></h2>' +
        '<div class="titles-grid">' + titlesHtml + '</div>' +
      '</div>' +

      '<div class="sticky-bottom-bar">' +
        (csFinished
          ? '<button type="button" class="btn btn-outline" id="btn-view-cs-result" style="flex:0 0 auto;">CS結果・その後</button>' +
            '<button type="button" class="btn btn-primary" id="btn-retry-run" style="flex:1;">もう1周プレイする</button>'
          : '<button type="button" class="btn btn-outline" id="btn-back-title" style="flex:0 0 auto;">タイトルへ</button>' +
            (st.rank <= 3
              ? '<button type="button" class="btn btn-red" id="btn-enter-cs" style="flex:1;">' +
                  (csInProgress ? 'クライマックスシリーズの続きへ →' : 'クライマックスシリーズへ挑む！ →') +
                '</button>'
              : '<button type="button" class="btn btn-primary" id="btn-retry-run" style="flex:1;">もう1周プレイする</button>'
            )
        ) +
      '</div>';

    rootEl.querySelectorAll('[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        Sound.tap();
        const key = th.getAttribute('data-sort');
        if (state.resultSortKey === key) {
          state.resultSortAsc = !state.resultSortAsc;
        } else {
          state.resultSortKey = key;
          state.resultSortAsc = key === 'order';
        }
        renderResult();
      });
    });

    rootEl.querySelectorAll('[data-batter-id]').forEach((tr) => {
      tr.addEventListener('click', () => {
        const pid = tr.getAttribute('data-batter-id');
        const b = uTeam.batters.find((x) => x.player.id === pid);
        if (b) openPlayerModal(b.player, b);
      });
    });
    rootEl.querySelectorAll('[data-pitcher-id]').forEach((tr) => {
      tr.addEventListener('click', () => {
        const pid = tr.getAttribute('data-pitcher-id');
        const pt = pitchers.find((x) => x.player.id === pid);
        if (pt) openPlayerModal(pt.player, pt);
      });
    });

    const myDetailBtn = document.getElementById('btn-myplayer-detail');
    if (myDetailBtn && res.myPlayerReport && res.myPlayerReport.player) {
      myDetailBtn.addEventListener('click', () => {
        const rep = res.myPlayerReport;
        openPlayerModal(rep.player, rep.batterObj || rep.pitcherObj || null);
      });
    }

    const enterCsBtn = document.getElementById('btn-enter-cs');
    if (enterCsBtn) {
      enterCsBtn.addEventListener('click', () => {
        if (!state.csState) {
          Sound.feverFanfare();
          state.csState = GR.createCSState(state.seasonResult);
        } else {
          Sound.tap();
        }
        state.phase = 'cs';
        render();
        global.scrollTo(0, 0);
      });
    }
    const viewCsResBtn = document.getElementById('btn-view-cs-result');
    if (viewCsResBtn) {
      viewCsResBtn.addEventListener('click', () => {
        Sound.tap();
        state.phase = 'cs';
        render();
        global.scrollTo(0, 0);
      });
    }
    const retryBtn = document.getElementById('btn-retry-run');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        Sound.tap();
        startNewRun();
      });
    }
    const backTitleBtn = document.getElementById('btn-back-title');
    if (backTitleBtn) {
      backTitleBtn.addEventListener('click', () => {
        Sound.tap();
        state.phase = 'title';
        render();
        global.scrollTo(0, 0);
      });
    }
  }

  // =========================================================
  // 6. クライマックスシリーズ（監督采配ライブバトル）画面
  // =========================================================
  function renderCS() {
    const cs = state.csState;
    const uTeam = state.seasonResult.userTeam;

    function buildPips(wins, need, isOpp, hasAdv) {
      let html = '';
      for (let i = 0; i < need; i++) {
        const filled = i < wins;
        const isAdv = i === 0 && hasAdv;
        html += '<span class="cs-pip ' + (filled ? (isOpp ? 'opp-won' : 'won') : '') + '">' + (isAdv ? '★' : (filled ? '●' : '')) + '</span>';
      }
      return html;
    }

    const seriesBarHtml =
      '<div class="cs-series-bar">' +
        '<div class="cs-stage-title">' +
          '<span>' + esc(cs.stageName) + '</span>' +
          '<span>' + cs.needWins + '勝先取' + (cs.advantageTo ? '（1位に1勝★）' : '') + '</span>' +
        '</div>' +
        '<div class="cs-stars-grid">' +
          '<div class="cs-star-row"><span>' + esc(uTeam.name) + '（' + cs.userRank + '位）</span><div class="cs-pips">' + buildPips(cs.userWins, cs.needWins, false, cs.advantageTo === 'user') + '</div></div>' +
          '<div class="cs-star-row"><span>' + esc(cs.opponent.name) + '（' + cs.opponentRank + '位）</span><div class="cs-pips">' + buildPips(cs.oppWins, cs.needWins, true, cs.advantageTo === 'opp') + '</div></div>' +
        '</div>' +
      '</div>';

    // 1. 試合開始前（ready）
    if (cs.status === 'ready') {
      const spIdx = (cs.gameNumber - 1) % 3;
      const myStarter = uTeam.sps ? uTeam.sps[spIdx] : uTeam.sp;
      const oppStarter = cs.opponent.sps ? cs.opponent.sps[spIdx] : cs.opponent.sp;
      const firstReportHtml = cs.firstStageReport
        ? '<div class="create-log-box"><strong>ファーストステージ結果</strong><div>' + esc(cs.firstStageReport) + '</div></div>'
        : '';

      rootEl.innerHTML =
        seriesBarHtml +
        firstReportHtml +
        '<div class="sheet-card">' +
          '<h2 class="section-label">' + esc(cs.stageName) + ' 第' + cs.gameNumber + '戦</h2>' +
          '<p style="font-size:12px;color:var(--ink-muted);margin:0 0 10px;">' +
            '先発3本柱のローテーションで激突！勝負所で<strong>監督采配（強振・ミート・盗塁・代打・全力・精密・中継ぎ＆守護神継投・伝令）</strong>を指示できます。' +
          '</p>' +
          '<div class="record-grid" style="margin-bottom:12px;">' +
            '<div class="record-box"><div class="rec-k">自軍 予告先発（先' + (spIdx + 1) + '）</div><div class="rec-v" style="font-size:15px;">' + esc(myStarter.player.name) + '</div></div>' +
            '<div class="record-box"><div class="rec-k">相手 予告先発（先' + (spIdx + 1) + '）</div><div class="rec-v" style="font-size:15px;color:var(--red);">' + esc(oppStarter.player.name) + '</div></div>' +
          '</div>' +
          '<button type="button" class="btn btn-red btn-block" id="btn-cs-playball">第' + cs.gameNumber + '戦 プレイボール！</button>' +
        '</div>';

      document.getElementById('btn-cs-playball').addEventListener('click', () => {
        Sound.tap();
        GR.startCSGame(cs, uTeam);
        renderCS();
        global.scrollTo(0, 0);
      });
      return;
    }

    // 2. 試合中 / 試合終了 / 決着
    const g = cs.currentGame;
    const maxInn = Math.max(9, g.awayInnings.length, g.homeInnings.length);
    let headCells = '<th style="text-align:left;padding-left:6px;">球団</th>';
    let awayCells = '<td class="team-col">' + esc(g.awayTeam.short) + (g.awayTeam.id === uTeam.id ? '★' : '') + '</td>';
    let homeCells = '<td class="team-col">' + esc(g.homeTeam.short) + (g.homeTeam.id === uTeam.id ? '★' : '') + '</td>';
    for (let i = 0; i < maxInn; i++) {
      headCells += '<th>' + (i + 1) + '</th>';
      awayCells += '<td>' + (g.awayInnings[i] === null || g.awayInnings[i] === undefined ? '' : g.awayInnings[i]) + '</td>';
      homeCells += '<td>' + (g.homeInnings[i] === null || g.homeInnings[i] === undefined ? '' : g.homeInnings[i]) + '</td>';
    }
    headCells += '<th>R</th><th>H</th>';
    awayCells += '<td class="r-col">' + g.awayScore + '</td><td>' + g.awayHits + '</td>';
    homeCells += '<td class="r-col">' + g.homeScore + '</td><td>' + g.homeHits + '</td>';

    const linescoreHtml =
      '<table class="cs-linescore">' +
        '<thead><tr>' + headCells + '</tr></thead>' +
        '<tbody><tr>' + awayCells + '</tr><tr>' + homeCells + '</tr></tbody>' +
      '</table>';

    let mainActionHtml = '';

    if (cs.status === 'playing' && g.decision) {
      const dec = g.decision;
      const isOff = dec.side === 'offense';
      const innText = g.inning + (g.isBottom ? '回裏' : '回表');
      const livePanelHtml =
        '<div class="cs-live-panel">' +
          '<div class="cs-diamond-wrap">' +
            '<div class="cs-inning-tag">' + innText + '</div>' +
            '<div class="cs-diamond">' +
              '<div class="cs-base b2 ' + (g.bases[1] ? 'on' : '') + '"></div>' +
              '<div class="cs-base b3 ' + (g.bases[2] ? 'on' : '') + '"></div>' +
              '<div class="cs-base b1 ' + (g.bases[0] ? 'on' : '') + '"></div>' +
            '</div>' +
            '<div class="cs-outs">O ' +
              '<span class="out-dot ' + (g.outs >= 1 ? 'lit' : '') + '"></span>' +
              '<span class="out-dot ' + (g.outs >= 2 ? 'lit' : '') + '"></span>' +
            '</div>' +
          '</div>' +
          '<div class="cs-matchup">' +
            '<span class="cs-side-badge ' + (isOff ? 'offense' : 'defense') + '">' +
              (isOff ? '勝負所・攻撃采配' : 'ピンチ・守備采配') +
              (g.pepTalkActiveHalf ? '（伝令発動中!）' : '') +
            '</span>' +
            '<div class="cs-vs-line">打：<strong>' + esc(dec.batter.player.name) + '</strong>（ミ' + Math.round(dec.batter.effMeet) + '/パ' + Math.round(dec.batter.effPower) + '）</div>' +
            '<div class="cs-vs-line">投：<strong>' + esc(dec.pitcher.player.name) + '</strong>（威' + Math.round(dec.pitcher.effStuff) + '/制' + Math.round(dec.pitcher.effControl) + '）</div>' +
          '</div>' +
        '</div>';

      let cmdButtonsHtml = '';
      if (isOff) {
        cmdButtonsHtml =
          '<button type="button" class="cs-cmd-btn hot" data-cscmd="swing_power"><strong>強振・一発狙い</strong><span>HR・長打率が大幅UP（三振リスク増）</span></button>' +
          '<button type="button" class="cs-cmd-btn" data-cscmd="swing_meet"><strong>ミート・繋ぎ打ち</strong><span>打率＆四球UPで確実に繋ぐ</span></button>' +
          (dec.canSteal
            ? '<button type="button" class="cs-cmd-btn gold" data-cscmd="steal_run"><strong>盗塁＆エンドラン</strong><span>一塁走者が盗塁奇襲→ヒット狙い</span></button>'
            : '') +
          (g.userPepTalkLeft > 0 && !g.pepTalkActiveHalf
            ? '<button type="button" class="cs-cmd-btn gold" data-cscmd="pep_talk"><strong>監督の伝令（残1）</strong><span>この回の味方打撃を大幅UP！</span></button>'
            : '');
      } else {
        cmdButtonsHtml =
          '<button type="button" class="cs-cmd-btn hot" data-cscmd="pitch_power"><strong>全力勝負（三振狙い）</strong><span>被安打減＆奪三振UP（一発リスク微増）</span></button>' +
          '<button type="button" class="cs-cmd-btn" data-cscmd="pitch_control"><strong>精密・打たせて取る</strong><span>被本塁打・四球激減＆併殺狙い</span></button>' +
          (dec.canIBB
            ? '<button type="button" class="cs-cmd-btn" data-cscmd="ibb"><strong>申告敬遠</strong><span>強打者を避けて満塁策・次打者勝負</span></button>'
            : '') +
          (dec.canRelieveMr
            ? '<button type="button" class="cs-cmd-btn gold" data-cscmd="relieve_mr"><strong>中継ぎへ継投！</strong><span>' + esc(uTeam.mr.player.name) + 'をリリーフ投入！</span></button>'
            : '') +
          (dec.canRelieveRp
            ? '<button type="button" class="cs-cmd-btn gold" data-cscmd="relieve_rp"><strong>守護神へ継投！</strong><span>' + esc(uTeam.rp.player.name) + 'で試合を締める！</span></button>'
            : '') +
          (g.userPepTalkLeft > 0 && !g.pepTalkActiveHalf
            ? '<button type="button" class="cs-cmd-btn gold" data-cscmd="pep_talk"><strong>監督の伝令（残1）</strong><span>この回の投手力を大幅UP！</span></button>'
            : '');
      }

      const pinchHtml = (isOff && dec.availableBench.length > 0)
        ? '<div class="cs-pinch-row">' +
            '<div style="font-size:11px;font-weight:800;color:var(--green);">切り札・ベンチから代打を送る（打力ボーナス付き）</div>' +
            '<div class="cs-pinch-btns">' +
              dec.availableBench.map((bp) =>
                '<button type="button" class="btn btn-outline btn-sm" data-pinch-id="' + bp.id + '">' +
                  esc(bp.name) + '（ミ' + bp.meet + '/パ' + bp.power + '）' +
                '</button>'
              ).join('') +
            '</div>' +
          '</div>'
        : '';

      mainActionHtml =
        livePanelHtml +
        '<div class="cs-cmd-card">' +
          '<div class="cs-cmd-grid">' + cmdButtonsHtml + '</div>' +
          pinchHtml +
        '</div>';
    } else if (cs.status === 'game_over') {
      const lastH = cs.history[cs.history.length - 1];
      mainActionHtml =
        '<div class="roulette-result-box ' + (lastH.userWon ? 'jackpot' : 'bad') + '">' +
          '<div class="rr-tag">' + esc(cs.stageName) + ' 第' + lastH.gameNumber + '戦 決着</div>' +
          '<div class="rr-headline">' + esc(lastH.scoreText) + (lastH.userWon ? ' — 勝利！！' : ' — 惜敗…') + '</div>' +
        '</div>' +
        '<button type="button" class="btn btn-red btn-block" id="btn-cs-nextgame" style="margin-bottom:10px;">第' + cs.gameNumber + '戦へ進む →</button>';
    } else if (cs.status === 'stage_clear') {
      mainActionHtml =
        '<div class="roulette-result-box jackpot">' +
          '<div class="rr-tag">FIRST STAGE CLEAR!!</div>' +
          '<div class="rr-headline">ファーストステージ突破！ファイナルステージへ進出！</div>' +
        '</div>' +
        '<button type="button" class="btn btn-gold btn-block" id="btn-cs-to-final" style="margin-bottom:10px;">CS ファイナルステージへ挑む！ →</button>';
    } else if (cs.status === 'champion' || cs.status === 'eliminated') {
      const won = cs.status === 'champion';
      const mvp = GR.getCSSeriesMVP(cs);
      const mvpText = mvp
        ? ((mvp.h > 0 || mvp.hr > 0 || mvp.rbi > 0) && mvp.so > 0
            ? mvp.name + '（' + mvp.h + '安打 ' + mvp.hr + '本 ' + mvp.rbi + '打点 ＆ ' + mvp.so + '奪三振）'
            : (mvp.role === 'batter'
                ? mvp.name + '（' + mvp.h + '安打 ' + mvp.hr + '本 ' + mvp.rbi + '打点）'
                : mvp.name + '（' + mvp.so + '奪三振）'))
        : '-';

      if (!cs.epilogue) {
        cs.epilogue = GR.buildCareerEpilogue(state.seasonResult, cs);
      }
      const ep = cs.epilogue;
      let epilogueHtml = '';
      if (ep && ep.player) {
        const jersey = (state.draft1Contract && state.draft1Contract.jersey) || ep.player.legendJersey || '1';
        const sumCellsHtml = ep.careerSummary.map((c) =>
          '<div class="ep-sum-cell"><div class="ep-sk">' + esc(c.k) + '</div><div class="ep-sv">' + esc(c.v) + '</div></div>'
        ).join('');
        const timelineHtml = ep.timeline.map((t) =>
          '<div class="mp-story-item">' +
            '<div class="mp-story-phase ' + (ep.isSpecial ? 'ep-phase-special' : '') + '">' + esc(t.era) + '</div>' +
            '<div class="mp-story-body">' +
              '<div class="mp-story-title">' + esc(t.title) + '</div>' +
              '<p class="mp-story-text">' + esc(t.body) + '</p>' +
            '</div>' +
          '</div>'
        ).join('');

        let careerTableHtml = '';
        if (ep.careerData && ep.careerData.seasons && ep.careerData.seasons.length > 0) {
          const cd = ep.careerData;
          const buildBatCareerTable = (seasonsList, totObj, headTitle) => {
            const rows = seasonsList.map((s) =>
              '<tr class="' + (s.isReal ? 'ep-row-real' : (s.league === 'MLB' ? 'ep-row-mlb' : '')) + '">' +
                '<td class="col-left">' + s.year + '年<small>(' + s.age + ')</small>' + (s.league === 'MLB' ? '<span class="ep-lg-mlb">MLB</span>' : '') + '</td>' +
                '<td>' + s.g + '</td>' +
                '<td class="' + (s.avg >= 0.300 ? 'td-num-hot' : 'td-num-strong') + '">' + (s.ab > 0 ? GR.formatAvg(s.avg) : '-') + '</td>' +
                '<td class="' + (s.hr >= 25 ? 'td-num-hot' : '') + '">' + s.hr + '</td>' +
                '<td>' + s.rbi + '</td>' +
                '<td class="' + (s.war >= 4.0 ? 'td-num-hot' : '') + '">' + GR.formatWar(s.war) + '</td>' +
                '<td class="col-left ep-note-cell ' + (s.noteCls || '') + '">' + esc(s.note) + '</td>' +
              '</tr>'
            ).join('');
            return (
              '<div class="ep-career-table-section">' +
                '<div class="mp-story-head">' + headTitle + '</div>' +
                '<div class="ep-table-scroll">' +
                  '<table class="stats-table ep-career-table">' +
                    '<thead><tr>' +
                      '<th class="col-left">年(齢)</th><th>試合</th><th>打率</th><th>本</th><th>点</th><th>WAR</th><th class="col-left">出来事</th>' +
                    '</tr></thead>' +
                    '<tbody>' + rows + '</tbody>' +
                    '<tfoot><tr class="ep-row-total">' +
                      '<td class="col-left">通算</td>' +
                      '<td>' + totObj.g + '</td>' +
                      '<td>' + (totObj.ab > 0 ? GR.formatAvg(totObj.avg) : '-') + '</td>' +
                      '<td>' + totObj.hr + '</td>' +
                      '<td>' + totObj.rbi + '</td>' +
                      '<td>' + GR.formatWar(totObj.war) + '</td>' +
                      '<td class="col-left">' + totObj.h + '安打 ' + totObj.sb + '盗</td>' +
                    '</tr></tfoot>' +
                  '</table>' +
                '</div>' +
              '</div>'
            );
          };

          const buildPitCareerTable = (seasonsList, totObj, roleType, headTitle) => {
            const isSp = roleType === 'sp';
            const isMr = roleType === 'mr';
            const keyHead = isSp ? '勝敗' : (isMr ? 'H' : 'S');
            const rows = seasonsList.map((s) => {
              const keyTxt = s.g <= 0 ? '-' : (isSp ? (s.w + '-' + s.l) : (isMr ? (s.hld + 'H') : (s.sv + 'S')));
              return (
                '<tr class="' + (s.isReal ? 'ep-row-real' : (s.league === 'MLB' ? 'ep-row-mlb' : '')) + '">' +
                  '<td class="col-left">' + s.year + '年<small>(' + s.age + ')</small>' + (s.league === 'MLB' ? '<span class="ep-lg-mlb">MLB</span>' : '') + '</td>' +
                  '<td>' + s.g + '</td>' +
                  '<td class="' + (s.ip > 0 && s.era <= 2.30 ? 'td-num-hot' : 'td-num-strong') + '">' + (s.ip > 0 ? s.era.toFixed(2) : '-') + '</td>' +
                  '<td class="td-num-strong">' + keyTxt + '</td>' +
                  '<td>' + s.so + '</td>' +
                  '<td class="' + (s.war >= 3.5 ? 'td-num-hot' : '') + '">' + GR.formatWar(s.war) + '</td>' +
                  '<td class="col-left ep-note-cell ' + (s.noteCls || '') + '">' + esc(s.note) + '</td>' +
                '</tr>'
              );
            }).join('');
            const totKeyTxt = isSp ? (totObj.w + '-' + totObj.l) : (isMr ? (totObj.hld + 'H') : (totObj.sv + 'S'));
            return (
              '<div class="ep-career-table-section">' +
                '<div class="mp-story-head">' + headTitle + '</div>' +
                '<div class="ep-table-scroll">' +
                  '<table class="stats-table ep-career-table">' +
                    '<thead><tr>' +
                      '<th class="col-left">年(齢)</th><th>登板</th><th>防御率</th><th>' + keyHead + '</th><th>奪三振</th><th>WAR</th><th class="col-left">出来事</th>' +
                    '</tr></thead>' +
                    '<tbody>' + rows + '</tbody>' +
                    '<tfoot><tr class="ep-row-total">' +
                      '<td class="col-left">通算</td>' +
                      '<td>' + totObj.g + '</td>' +
                      '<td>' + (totObj.ip > 0 ? totObj.era.toFixed(2) : '-') + '</td>' +
                      '<td>' + totKeyTxt + '</td>' +
                      '<td>' + totObj.so + '</td>' +
                      '<td>' + GR.formatWar(totObj.war) + '</td>' +
                      '<td class="col-left">' + totObj.ip.toFixed(0) + '回</td>' +
                    '</tr></tfoot>' +
                  '</table>' +
                '</div>' +
              '</div>'
            );
          };

          if (cd.isTwoWay && cd.batSeasons && cd.pitSeasons) {
            const combinedBar =
              '<div class="mp-dual-war-bar" style="margin:0 12px 10px;">' +
                '<span class="mp-dual-war-label">★ 二刀流 生涯通算WAR</span>' +
                '<strong class="mp-dual-war-val">' + GR.formatWar(cd.totals.war) + '</strong>' +
                '<span class="mp-dual-war-break">（打 ' + GR.formatWar(cd.batTotals.war) + ' ＋ 投 ' + GR.formatWar(cd.pitTotals.war) + '）</span>' +
              '</div>';
            careerTableHtml =
              combinedBar +
              buildBatCareerTable(cd.batSeasons, cd.batTotals, 'BATTING — 年度別 打者通算成績（現役' + cd.totalYears + '年）') +
              buildPitCareerTable(cd.pitSeasons, cd.pitTotals, cd.roleType, 'PITCHING — 年度別 投手通算成績（現役' + cd.totalYears + '年）');
          } else if (!cd.isPitcher) {
            careerTableHtml = buildBatCareerTable(cd.seasons, cd.totals, 'YEAR-BY-YEAR — 年度別通算成績（現役' + cd.totalYears + '年）');
          } else {
            careerTableHtml = buildPitCareerTable(cd.seasons, cd.totals, cd.roleType, 'YEAR-BY-YEAR — 年度別通算成績（現役' + cd.totalYears + '年）');
          }
        }

        epilogueHtml =
          '<section class="epilogue-card ' + (ep.isSpecial ? 'is-special' : (ep.tone === 'bittersweet' ? 'is-bittersweet' : '')) + '">' +
            '<div class="ep-top-ribbon">' +
              '<span class="ep-kicker">' +
                (ep.isSpecial
                  ? '★ SPECIAL EPILOGUE — 伝説の軌跡'
                  : (ep.tone === 'bittersweet' ? 'EPILOGUE — ほろ苦いプロ野球の軌跡' : 'EPILOGUE — その後のプロ野球人生')) +
              '</span>' +
              '<span class="ep-jersey-mini">NO.' + esc(jersey) + '</span>' +
            '</div>' +
            '<div class="ep-hero-banner">' +
              '<img class="ep-hero-img" src="assets/myplayer-silhouette.jpg" alt="野球選手シルエット" />' +
              '<div class="ep-hero-overlay"></div>' +
              '<div class="ep-hero-text">' +
                '<div class="ep-route-tag">' + esc(ep.routeTag) + '</div>' +
                '<h2 class="ep-player-name">' + esc(ep.player.name) + '</h2>' +
                '<div class="ep-epithet">― ' + esc(ep.epithet) + ' ―</div>' +
              '</div>' +
            '</div>' +
            '<div class="ep-summary-grid">' + sumCellsHtml + '</div>' +
            careerTableHtml +
            '<div class="mp-story-section">' +
              '<div class="mp-story-head">CAREER CHRONICLE — 引退・その後の歩み</div>' +
              '<div class="mp-story-list">' + timelineHtml + '</div>' +
            '</div>' +
          '</section>';
      }

      mainActionHtml =
        '<div class="extra-banner">' +
          '<div class="extra-top-strip">' +
            '<span class="extra-stamp-label">' + (won ? '号外・CS完全制覇!!' : 'CS敗退・終戦') + '</span>' +
            '<span class="extra-date">' + esc(uTeam.name) + '</span>' +
          '</div>' +
          '<h1 class="extra-headline" style="padding-right:0;">' +
            (won ? esc(uTeam.name) + '、激闘のCSを制し頂点へ！！' : '惜しくも' + esc(cs.stageName) + 'で敗退…') +
          '</h1>' +
          '<div style="font-size:12px;color:var(--ink-muted);">シリーズMVP：<strong>' + esc(mvpText) + '</strong></div>' +
        '</div>' +
        epilogueHtml +
        '<div style="display:flex;gap:8px;margin-bottom:10px;">' +
          '<button type="button" class="btn btn-outline" id="btn-cs-back-result" style="flex:0 0 auto;">ペナント成績へ</button>' +
          '<button type="button" class="btn btn-primary" id="btn-cs-newrun" style="flex:1;">もう1周プレイする</button>' +
        '</div>';
    }

    const lastEvtHtml = (g && g.lastEvent && cs.status === 'playing')
      ? '<div class="create-log-box" style="margin-bottom:8px;"><strong>直前のプレイ</strong><div>' + esc(g.lastEvent.text) + '</div></div>'
      : '';

    const logHtml = g
      ? '<div class="sheet-card soft">' +
          '<h3 class="section-label">試合実況ログ<span class="section-sub">最新順</span></h3>' +
          '<div class="cs-log-box">' +
            g.log.slice().reverse().map((l) =>
              '<div class="cs-log-item ' + (l.hot ? 'hot' : '') + '"><span class="cs-log-inn">' + esc(l.inning) + '</span><span>' + esc(l.text) + '</span></div>'
            ).join('') +
          '</div>' +
        '</div>'
      : '';

    rootEl.innerHTML =
      seriesBarHtml +
      linescoreHtml +
      mainActionHtml +
      lastEvtHtml +
      logHtml;

    // 采配ボタン結線
    function handleCommand(cmd, payload) {
      const prevStatus = cs.status;
      const out = GR.applyCSCommand(cs, uTeam, cmd, payload);
      if (!out) return;

      if (cs.status === 'champion' && prevStatus !== 'champion') {
        saveCSChampionRecord();
        Sound.feverFanfare();
        showCutin('CLIMAX SERIES CHAMPION', 'CS 完全制覇!!', uTeam.name + ' が頂点に立った！', 'fever', 48);
      } else if (cs.status === 'stage_clear' && prevStatus !== 'stage_clear') {
        Sound.feverFanfare();
        showCutin('STAGE CLEAR', 'ファースト突破!!', 'いざ、ファイナルステージへ！', 'gold', 34);
      } else if (out.fxType === 'hr') {
        Sound.jackpotHit();
        showCutin('HOME RUN!!', 'スタンドへ一発!!', out.text, 'fever', 28);
      } else if (out.fxType === 'hit') {
        Sound.highHit();
        burstConfetti(14);
      } else if (out.fxType === 'out') {
        Sound.mod();
      } else if (out.fxType === 'bad') {
        Sound.fanfare('bad');
      } else {
        Sound.tap();
      }
      renderCS();
    }

    rootEl.querySelectorAll('[data-cscmd]').forEach((btn) => {
      btn.addEventListener('click', () => handleCommand(btn.getAttribute('data-cscmd'), null));
    });
    rootEl.querySelectorAll('[data-pinch-id]').forEach((btn) => {
      btn.addEventListener('click', () => handleCommand('pinch_hit', btn.getAttribute('data-pinch-id')));
    });

    const nextGameBtn = document.getElementById('btn-cs-nextgame');
    if (nextGameBtn) {
      nextGameBtn.addEventListener('click', () => {
        Sound.tap();
        GR.startCSGame(cs, uTeam);
        renderCS();
        global.scrollTo(0, 0);
      });
    }
    const toFinalBtn = document.getElementById('btn-cs-to-final');
    if (toFinalBtn) {
      toFinalBtn.addEventListener('click', () => {
        Sound.feverFanfare();
        GR.advanceToCSFinal(cs);
        renderCS();
        global.scrollTo(0, 0);
      });
    }
    const backResBtn = document.getElementById('btn-cs-back-result');
    if (backResBtn) {
      backResBtn.addEventListener('click', () => {
        Sound.tap();
        state.phase = 'result';
        render();
        global.scrollTo(0, 0);
      });
    }
    const newRunBtn = document.getElementById('btn-cs-newrun');
    if (newRunBtn) {
      newRunBtn.addEventListener('click', () => {
        Sound.tap();
        startNewRun();
      });
    }
  }

  // =========================================================
  // 選手詳細カードモーダル
  // =========================================================
  function openPlayerModal(player, seasonObj) {
    Sound.tap();
    modalTitleEl.textContent = player.posName + ' — ' + player.name;

    function statBar(label, val) {
      const pct = GR.clamp((val / 160) * 100, 6, 100);
      return (
        '<div class="stat-bar-row">' +
          '<span class="stat-bar-label">' + label + '</span>' +
          '<div class="stat-bar-track"><div class="stat-bar-fill ' + (val >= 105 ? 'over' : '') + '" style="width:' + pct + '%;' + (val >= 155 ? 'background:#8F1D14;' : '') + '"></div></div>' +
          '<span class="stat-bar-num">' + val + '</span>' +
          rankHtml(val, 'rank-lg') +
        '</div>'
      );
    }

    const growthInfo = GR.getGrowthInfo(player.growth);
    const gradeInfo = GR.getPlayerGrade(player);

    const barsHtml =
      '<div style="font-size:11px;font-weight:800;color:var(--green);margin-bottom:4px;">打撃・走守能力</div>' +
      statBar('ミート', player.meet) + statBar('パワー', player.power) + statBar('走力', player.speed) + statBar('守備', player.field) +
      '<div style="font-size:11px;font-weight:800;color:var(--red);margin:8px 0 4px;">投球能力</div>' +
      statBar('球威', player.stuff) + statBar('制球', player.control) + statBar('変化球', player.breakBall);

    const tagsHtml = player.tags.map((t) => '<span class="tag-pill">' + esc(GR.TAGS[t].name) + '</span>').join(' ');

    const traitsDetailHtml = player.traits.length === 0
      ? '<span style="font-size:11px;color:var(--ink-muted);">なし</span>'
      : player.traits.map((tid) => {
          const tr = GR.TRAITS[tid];
          if (!tr) return '';
          return '<div style="margin-bottom:4px;"><span class="trait-chip trait-' + tr.type + '">' + esc(tr.name) + '</span> <span style="font-size:11px;color:var(--ink-muted);">' + esc(tr.desc) + '</span></div>';
        }).join('');

    let seasonStatsHtml = '';
    const renderBatStatsBlock = (batObj) => {
      const s = batObj.stats;
      const m = batObj.metrics;
      return (
        '<h3 class="section-label" style="margin-top:12px;">シーズン詳細成績（' + esc(batObj.assignedLabel) + '出場）</h3>' +
        '<div class="record-grid">' +
          '<div class="record-box"><div class="rec-k">打率 / 出塁率</div><div class="rec-v">' + GR.formatAvg(m.avg) + ' / ' + GR.formatAvg(m.obp) + '</div></div>' +
          '<div class="record-box"><div class="rec-k">本塁打 / 打点</div><div class="rec-v">' + s.hr + '本 / ' + s.rbi + '点</div></div>' +
          '<div class="record-box"><div class="rec-k">安打 / 二塁打 / 三塁打</div><div class="rec-v">' + s.h + ' / ' + s.double + ' / ' + s.triple + '</div></div>' +
          '<div class="record-box"><div class="rec-k">盗塁 / OPS / WAR</div><div class="rec-v">' + s.sb + '盗 / ' + m.ops.toFixed(3) + ' / ' + GR.formatWar(m.war) + '</div></div>' +
        '</div>'
      );
    };
    const renderPitStatsBlock = (pitObj) => {
      const s = pitObj.stats;
      const m = pitObj.metrics;
      return (
        '<h3 class="section-label" style="margin-top:12px;">シーズン詳細成績（' + esc(pitObj.assignedLabel) + '登板）</h3>' +
        '<div class="record-grid">' +
          '<div class="record-box"><div class="rec-k">防御率 / WHIP</div><div class="rec-v">' + m.era.toFixed(2) + ' / ' + m.whip.toFixed(2) + '</div></div>' +
          '<div class="record-box"><div class="rec-k">登板 / 投球回</div><div class="rec-v">' + s.g + '試合 / ' + m.ip.toFixed(1) + '回</div></div>' +
          '<div class="record-box"><div class="rec-k">勝敗 / H / S</div><div class="rec-v">' + s.w + '勝' + s.l + '敗 / ' + (s.hld || 0) + 'H / ' + s.sv + 'S</div></div>' +
          '<div class="record-box"><div class="rec-k">奪三振 / 被本 / WAR</div><div class="rec-v">' + s.so + 'K / ' + s.hr + '本 / ' + GR.formatWar(m.war) + '</div></div>' +
        '</div>'
      );
    };

    if (seasonObj) {
      const uTeam = state.seasonResult && state.seasonResult.userTeam;
      const pairedBat = uTeam ? uTeam.batters.find((x) => x.player && x.player.id === player.id) : null;
      const pairedPit = uTeam ? (uTeam.pitchers || []).find((x) => x.player && x.player.id === player.id) : null;
      if (pairedBat && pairedPit) {
        seasonStatsHtml = renderBatStatsBlock(pairedBat) + renderPitStatsBlock(pairedPit);
      } else {
        const isPitchingRecord = GR.PITCHER_SLOT_IDS.includes(seasonObj.assignedSlot);
        seasonStatsHtml = isPitchingRecord ? renderPitStatsBlock(seasonObj) : renderBatStatsBlock(seasonObj);
      }
    }

    modalBodyEl.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">' +
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
          gradeHtml(player) +
          growthHtml(player, true) +
          (player.twoWay ? '<span class="stamp-gem">二刀流</span>' : '') +
          (player.talentRarity === 'unique' && player.talentName ? '<span class="unique-talent-badge">UNIQUE：' + esc(player.talentName) + '</span>' : '') +
          (player.awakened ? '<span class="stamp-gem">覚醒済</span>' : '') +
        '</div>' +
        '<div style="font-family:var(--font-num);font-size:18px;font-weight:900;">総合 ' + GR.playerOverall(player) + '</div>' +
      '</div>' +
      '<div style="font-size:11px;color:var(--ink-muted);margin-bottom:8px;">' +
        esc(aptSummaryText(player)) + '（全ポジション配置可）<br/>' +
        'ランク：' + gradeInfo.code + '（' + gradeInfo.label + '） ／ ' + esc(growthInfo.desc) +
      '</div>' +
      '<div style="margin-bottom:8px;">' + tagsHtml + '</div>' +
      barsHtml +
      '<h3 class="section-label" style="margin-top:10px;">特殊能力</h3>' +
      traitsDetailHtml +
      seasonStatsHtml;

    modalEl.classList.remove('hidden');
  }

  document.getElementById('modal-close').addEventListener('click', () => {
    modalEl.classList.add('hidden');
  });
  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) modalEl.classList.add('hidden');
  });

  const soundBtn = document.getElementById('btn-sound');
  soundBtn.addEventListener('click', () => {
    Sound.enabled = !Sound.enabled;
    soundBtn.textContent = Sound.enabled ? 'SE: ON' : 'SE: OFF';
    soundBtn.classList.toggle('off', !Sound.enabled);
    if (Sound.enabled) Sound.tap();
  });

  document.getElementById('btn-home-logo').addEventListener('click', () => {
    if (state.phase === 'title') return;
    if (state.phase === 'result' || global.confirm('現在の進行を終了してタイトル画面に戻りますか？')) {
      stopSlotInterval();
      if (state.wheelAnimId) cancelAnimationFrame(state.wheelAnimId);
      state.phase = 'title';
      render();
      global.scrollTo(0, 0);
    }
  });

  render();
})(window);
