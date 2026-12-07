// GoldenRight クライマックスシリーズ（CS）ライブ進行＆監督采配エンジン
(function (global) {
  'use strict';

  const GR = (global.GR = global.GR || {});

  // 1打席の対決（監督采配モディファイア対応）
  function resolveAtBat(batter, pitcher, risp, mod) {
    const m = mod || {};
    const pitchPower = pitcher.effStuff * 0.40 + pitcher.effControl * 0.25 + pitcher.effBreak * 0.35;
    const pitchDiff = pitchPower - 78;

    const effHitMult = GR.clamp(batter.hitMult * (m.hitMult || 1), 0.65, 1.65);
    const effHrMult = GR.clamp(batter.hrMult * (m.hrMult || 1), 0.50, 2.40);
    const effOppHitMult = GR.clamp(pitcher.oppHitMult * (m.oppHitMult || 1), 0.58, 1.35);
    const effClutchMult = GR.clamp(batter.clutchMult, 0.80, 1.35);

    if (m.intentionalWalk) return 'IBB';

    const ctrlEffect = (78 - pitcher.effControl) * 0.0011;
    const batterEye = (batter.effMeet - 76) * 0.0004 + (batter.effPower - 76) * 0.0003;
    const walkP = GR.clamp((0.076 + ctrlEffect + batterEye) * batter.walkMult * pitcher.oppWalkMult * (m.walkMult || 1), 0.02, 0.26);
    if (Math.random() < walkP) return 'BB';

    const meetDiff = batter.effMeet - 76;
    let baseHit = 0.262 + meetDiff * 0.0019 - pitchDiff * 0.0018;
    if (risp) baseHit *= effClutchMult;
    const hitP = GR.clamp(baseHit * effHitMult * effOppHitMult, 0.09, 0.54);

    if (Math.random() < hitP) {
      const pwr = batter.effPower;
      const rawHrShare = Math.max(0.015, 0.088 + (pwr - 76) * 0.00225 - (pitcher.effStuff - 78) * 0.00095);
      const hrShare = GR.clamp(rawHrShare * effHrMult * pitcher.oppHrMult * (m.oppHrMult || 1), 0.01, 0.48);
      if (Math.random() < hrShare) return 'HR';

      const tripleShare = GR.clamp(0.011 + (batter.effSpeed - 65) * 0.00065, 0.005, 0.055);
      const doubleShare = GR.clamp(0.165 + (pwr - 74) * 0.0010 + (m.extraBaseBonus || 0), 0.09, 0.34);

      const r = Math.random();
      if (r < tripleShare) return '3B';
      if (r < tripleShare + doubleShare) return '2B';
      return '1B';
    }

    const baseK = 0.265 + (pitcher.effStuff * 0.55 + pitcher.effBreak * 0.45 - 78) * 0.0030 - (batter.effMeet - 76) * 0.0016;
    const kP = GR.clamp(baseK * pitcher.kMult * (m.kMult || 1), 0.09, 0.58);
    if (Math.random() < kP) return 'SO';

    return 'OUT';
  }

  // AI同士のファーストステージを簡易シミュレートして勝者を決める（ユーザーが1位通過時）
  function simulateAiSeries(team2, team3) {
    let w2 = 0, w3 = 0;
    const games = [];
    while (w2 < 2 && w3 < 2) {
      const score2 = Math.max(0, Math.round(GR.rand(1, 7) + (team2.record.rs - team3.record.rs) / 260));
      let score3 = Math.max(0, Math.round(GR.rand(1, 7)));
      if (score2 === score3) score3 += Math.random() < 0.55 ? 0 : 1;
      const final2 = score2 === score3 ? score2 + 1 : score2;
      if (final2 > score3) w2++; else w3++;
      games.push(team2.short + ' ' + final2 + '-' + score3 + ' ' + team3.short);
    }
    return {
      winner: w2 >= 2 ? team2 : team3,
      loser: w2 >= 2 ? team3 : team2,
      summary: team2.name + ' ' + w2 + '勝 - ' + w3 + '勝 ' + team3.name + '（' + games.join(' / ') + '）'
    };
  }

  // CS全体の状態を作成
  GR.createCSState = function (seasonResult) {
    const standings = seasonResult.standings;
    const userRank = seasonResult.userStanding.rank;
    if (userRank > 3) return null;

    const teamById = (id) => seasonResult.allTeams.find((t) => t.id === id);
    const rank1 = teamById(standings[0].id);
    const rank2 = teamById(standings[1].id);
    const rank3 = teamById(standings[2].id);

    if (userRank === 1) {
      // 1位は2位vs3位の勝者を待ってファイナルステージ（1勝アドバンテージ付き・3勝先取）
      const firstRes = simulateAiSeries(rank2, rank3);
      return {
        stage: 'final',
        stageName: 'CS ファイナルステージ',
        needWins: 3,
        userRank: 1,
        opponent: firstRes.winner,
        opponentRank: firstRes.winner.id === rank2.id ? 2 : 3,
        firstStageReport: firstRes.summary,
        userWins: 1, // リーグ優勝の1勝アドバンテージ！
        oppWins: 0,
        advantageTo: 'user',
        gameNumber: 1,
        history: [],
        seriesStats: {}, // 選手ID -> { name, h, hr, rbi, so, er, outs }
        status: 'ready', // 'ready' | 'playing' | 'game_over' | 'stage_clear' | 'champion' | 'eliminated'
        currentGame: null
      };
    }

    // 2位・3位はファーストステージ（2勝先取）からスタート
    const opp = userRank === 2 ? rank3 : rank2;
    return {
      stage: 'first',
      stageName: 'CS ファーストステージ',
      needWins: 2,
      userRank: userRank,
      rank1Team: rank1,
      opponent: opp,
      opponentRank: userRank === 2 ? 3 : 2,
      firstStageReport: null,
      userWins: 0,
      oppWins: 0,
      advantageTo: null,
      gameNumber: 1,
      history: [],
      seriesStats: {},
      status: 'ready',
      currentGame: null
    };
  };

  // ファーストステージ突破後にファイナルステージへ移行
  GR.advanceToCSFinal = function (cs) {
    cs.stage = 'final';
    cs.stageName = 'CS ファイナルステージ';
    cs.needWins = 3;
    cs.opponent = cs.rank1Team;
    cs.opponentRank = 1;
    cs.userWins = 0;
    cs.oppWins = 1; // 1位球団のアドバンテージ1勝！
    cs.advantageTo = 'opp';
    cs.gameNumber = 1;
    cs.history = [];
    cs.status = 'ready';
    cs.currentGame = null;
  };

  // ベンチの控え選手を代打用にコンパイル
  function buildPinchBatter(player, userTeam) {
    return {
      player: player,
      assignedSlot: 'PH',
      assignedLabel: '代',
      order: 0,
      effMeet: player.meet + 8, // 代打の切り札補正！
      effPower: player.power + 10,
      effSpeed: player.speed,
      hitMult: 1.14,
      hrMult: 1.22,
      stealMult: 1.0,
      clutchMult: 1.20,
      walkMult: 1.1,
      isPinchHitter: true
    };
  }

  // 1試合を開始（第1戦SP1 → 第2戦SP2 → 第3戦SP3 の先発ローテーション！）
  GR.startCSGame = function (cs, userTeam) {
    const oppTeam = cs.opponent;
    const userIsHome = cs.userRank < cs.opponentRank;
    const userLineup = userTeam.batters.map((b) => Object.assign({}, b));
    const oppLineup = oppTeam.batters.map((b) => Object.assign({}, b));
    const spIdx = (cs.gameNumber - 1) % 3;

    const homeTeam = userIsHome ? userTeam : oppTeam;
    const awayTeam = userIsHome ? oppTeam : userTeam;
    const homeSp = homeTeam.sps ? homeTeam.sps[spIdx] : homeTeam.sp;
    const awaySp = awayTeam.sps ? awayTeam.sps[spIdx] : awayTeam.sp;

    const game = {
      gameNumber: cs.gameNumber,
      spIdx: spIdx,
      userIsHome: userIsHome,
      homeTeam: homeTeam,
      awayTeam: awayTeam,
      homeSp: homeSp,
      awaySp: awaySp,
      homeLineup: userIsHome ? userLineup : oppLineup,
      awayLineup: userIsHome ? oppLineup : userLineup,
      homeScore: 0,
      awayScore: 0,
      homeHits: 0,
      awayHits: 0,
      homeInnings: new Array(9).fill(null),
      awayInnings: new Array(9).fill(null),
      inning: 1,
      isBottom: false,
      outs: 0,
      bases: [null, null, null],
      homeOrder: 0,
      awayOrder: 0,
      homePitchStage: 'sp', // 'sp' | 'mr' | 'rp'
      awayPitchStage: 'sp',
      userUsedPinchIds: [],
      userPepTalkLeft: 1,
      pepTalkActiveHalf: false,
      pendingPinchBatter: null,
      decision: null,
      finished: false,
      winnerSide: null,
      log: [],
      lastEvent: null,
      decisionsCount: 0
    };

    game.log.push({
      inning: '開始',
      text: cs.stageName + ' 第' + cs.gameNumber + '戦 プレイボール！ 先発：' + awaySp.player.name + ' vs ' + homeSp.player.name,
      hot: false
    });

    cs.currentGame = game;
    cs.status = 'playing';

    GR.stepCSUntilDecision(cs, userTeam);
    return game;
  };

  function recordSeriesBatter(cs, batter, res, rbi) {
    const id = batter.player.id;
    if (!cs.seriesStats[id]) {
      cs.seriesStats[id] = { name: batter.player.name, role: 'batter', isUser: true, h: 0, hr: 0, rbi: 0, so: 0, er: 0 };
    }
    const st = cs.seriesStats[id];
    if (res === '1B' || res === '2B' || res === '3B' || res === 'HR') st.h += 1;
    if (res === 'HR') st.hr += 1;
    st.rbi += rbi;
  }

  function recordSeriesPitcher(cs, pitcher, isSo, runs) {
    const id = pitcher.player.id;
    if (!cs.seriesStats[id]) {
      cs.seriesStats[id] = { name: pitcher.player.name, role: 'pitcher', isUser: true, h: 0, hr: 0, rbi: 0, so: 0, er: 0 };
    }
    if (isSo) cs.seriesStats[id].so += 1;
    if (runs > 0) cs.seriesStats[id].er = (cs.seriesStats[id].er || 0) + runs;
  }

  // この打席がユーザーに采配を求める「勝負所」かどうかを判定
  function isDecisionMoment(game, userTeam) {
    const offenseIsUser = game.isBottom ? game.userIsHome : !game.userIsHome;
    const scoreDiff = Math.abs(game.homeScore - game.awayScore);
    const risp = !!(game.bases[1] || game.bases[2]);
    const hasRunner = !!(game.bases[0] || game.bases[1] || game.bases[2]);

    // 9回以降（または8回接戦）で走者がいれば確実に勝負所！
    if (game.inning >= 9 && (hasRunner || scoreDiff <= 2)) return true;
    if (game.inning >= 7 && risp && scoreDiff <= 3) return true;
    if (game.inning >= 4 && risp && scoreDiff <= 3 && game.decisionsCount < 4) return true;
    if (game.inning === 6 && hasRunner && offenseIsUser && game.decisionsCount < 2) return true;
    return false;
  }

  function getDefensePitcher(game, isBottom, defenseTeam) {
    const st = isBottom ? game.awayPitchStage : game.homePitchStage;
    if (st === 'rp') return defenseTeam.rp;
    if (st === 'mr') return defenseTeam.mr;
    return isBottom ? game.awaySp : game.homeSp;
  }

  // 1打席を内部実行して盤面を更新
  function executeSinglePlate(cs, game, userTeam, mod, cmdLabel) {
    const isBottom = game.isBottom;
    const offenseTeam = isBottom ? game.homeTeam : game.awayTeam;
    const defenseTeam = isBottom ? game.awayTeam : game.homeTeam;
    const offenseIsUser = offenseTeam.id === userTeam.id;
    const defenseIsUser = defenseTeam.id === userTeam.id;

    // 相手側の自動継投（7〜8回は中継ぎMR、9回は守護神RP）
    if (!defenseIsUser) {
      if (game.inning >= 9) {
        if (isBottom) game.awayPitchStage = 'rp'; else game.homePitchStage = 'rp';
      } else if (game.inning >= 7) {
        if (isBottom && game.awayPitchStage === 'sp') game.awayPitchStage = 'mr';
        if (!isBottom && game.homePitchStage === 'sp') game.homePitchStage = 'mr';
      }
    }

    const pitcher = getDefensePitcher(game, isBottom, defenseTeam);

    let batter;
    if (offenseIsUser && game.pendingPinchBatter) {
      batter = game.pendingPinchBatter;
      game.pendingPinchBatter = null;
      // 打順カーソルも進める
      if (isBottom) game.homeOrder = (game.homeOrder + 1) % 9;
      else game.awayOrder = (game.awayOrder + 1) % 9;
    } else {
      const lineup = isBottom ? game.homeLineup : game.awayLineup;
      const oIdx = isBottom ? game.homeOrder : game.awayOrder;
      batter = lineup[oIdx];
      if (isBottom) game.homeOrder = (oIdx + 1) % 9;
      else game.awayOrder = (oIdx + 1) % 9;
    }

    // 伝令バフ（この半回ずっと有効）
    const activeMod = Object.assign({}, mod);
    if (game.pepTalkActiveHalf) {
      if (offenseIsUser) {
        activeMod.hitMult = (activeMod.hitMult || 1) * 1.18;
        activeMod.hrMult = (activeMod.hrMult || 1) * 1.18;
      } else if (defenseIsUser) {
        activeMod.oppHitMult = (activeMod.oppHitMult || 1) * 0.82;
        activeMod.kMult = (activeMod.kMult || 1) * 1.18;
      }
    }

    const innLbl = game.inning + (isBottom ? '裏' : '表');
    let runsOnPlay = 0;
    let playMsg = '';
    let isHot = false;
    let fxType = null; // 'hr' | 'hit' | 'out' | 'bad'

    // 奇襲（エンドラン／盗塁）の特別処理
    if (activeMod.stealPlay && game.bases[0] && !game.bases[1] && game.outs < 2) {
      const runner = game.bases[0];
      const spP = GR.clamp(0.62 + (runner.effSpeed - 65) * 0.006, 0.45, 0.90);
      if (Math.random() < spP) {
        game.bases[1] = runner;
        game.bases[0] = null;
        game.log.push({ inning: innLbl, text: runner.player.name + '、鮮やかな盗塁成功！得点圏へ！', hot: true });
      } else {
        game.bases[0] = null;
        game.outs += 1;
        playMsg = runner.player.name + ' 盗塁失敗…タッチアウト！';
        game.log.push({ inning: innLbl, text: playMsg, hot: false });
        return { text: playMsg, runs: 0, fxType: 'bad' };
      }
    }

    const risp = !!(game.bases[1] || game.bases[2]);
    const res = resolveAtBat(batter, pitcher, risp, activeMod);

    if (res === 'BB' || res === 'IBB') {
      if (game.bases[0] && game.bases[1] && game.bases[2]) {
        runsOnPlay = 1;
        game.bases[2] = game.bases[1]; game.bases[1] = game.bases[0]; game.bases[0] = batter;
      } else if (game.bases[0] && game.bases[1]) {
        game.bases[2] = game.bases[1]; game.bases[1] = game.bases[0]; game.bases[0] = batter;
      } else if (game.bases[0]) {
        game.bases[1] = game.bases[0]; game.bases[0] = batter;
      } else {
        game.bases[0] = batter;
      }
      playMsg = batter.player.name + (res === 'IBB' ? ' を敬遠（申告四球）' : '、四球で出塁') + (runsOnPlay ? '（押し出し1点！）' : '');
      fxType = runsOnPlay > 0 ? (offenseIsUser ? 'hit' : 'bad') : null;
    } else if (res === 'HR') {
      if (isBottom) game.homeHits += 1; else game.awayHits += 1;
      for (let b = 0; b < 3; b++) {
        if (game.bases[b]) { runsOnPlay += 1; game.bases[b] = null; }
      }
      runsOnPlay += 1;
      const hrWord = runsOnPlay === 4 ? 'グランドスラム!!' : (runsOnPlay === 3 ? '豪快な3ラン本塁打!!' : (runsOnPlay === 2 ? '2ラン本塁打!!' : 'ソロ本塁打!!'));
      playMsg = batter.player.name + '、スタンドへ突き刺す' + hrWord;
      isHot = true;
      fxType = offenseIsUser ? 'hr' : 'bad';
    } else if (res === '3B' || res === '2B' || res === '1B') {
      if (isBottom) game.homeHits += 1; else game.awayHits += 1;
      if (res === '3B') {
        for (let b = 0; b < 3; b++) { if (game.bases[b]) { runsOnPlay += 1; game.bases[b] = null; } }
        game.bases[2] = batter;
        playMsg = batter.player.name + '、右中間を破る三塁打！' + (runsOnPlay ? runsOnPlay + '点追加！' : '');
      } else if (res === '2B') {
        if (game.bases[2]) { runsOnPlay += 1; game.bases[2] = null; }
        if (game.bases[1]) { runsOnPlay += 1; game.bases[1] = null; }
        if (game.bases[0]) { game.bases[2] = game.bases[0]; game.bases[0] = null; }
        game.bases[1] = batter;
        playMsg = batter.player.name + '、痛烈な二塁打！' + (runsOnPlay ? runsOnPlay + '点タイムリー！' : '');
      } else {
        if (game.bases[2]) { runsOnPlay += 1; game.bases[2] = null; }
        if (game.bases[1]) {
          if (game.bases[1].effSpeed >= 68 || Math.random() < 0.65) runsOnPlay += 1;
          else game.bases[2] = game.bases[1];
          game.bases[1] = null;
        }
        if (game.bases[0]) { game.bases[1] = game.bases[0]; }
        game.bases[0] = batter;
        playMsg = batter.player.name + (runsOnPlay ? '、値千金のタイムリーヒット！（' + runsOnPlay + '点）' : '、ヒットで繋いだ！');
      }
      isHot = runsOnPlay > 0;
      fxType = runsOnPlay > 0 ? (offenseIsUser ? 'hit' : 'bad') : null;
    } else if (res === 'SO') {
      game.outs += 1;
      if (defenseIsUser) recordSeriesPitcher(cs, pitcher, true, 0);
      playMsg = pitcher.player.name + '、' + batter.player.name + 'を渾身の三振に斬る！';
      fxType = defenseIsUser ? 'out' : 'bad';
    } else {
      game.outs += 1;
      // 1死以下・1塁走者で併殺判定（精密采配なら併殺率UP）
      const dpChance = activeMod.dpBonus ? 0.28 : 0.14;
      if (game.outs <= 2 && game.bases[0] && Math.random() < dpChance) {
        game.bases[0] = null;
        game.outs += 1;
        playMsg = batter.player.name + ' 痛恨の併殺打（ゲッツー）！';
        isHot = defenseIsUser;
        fxType = defenseIsUser ? 'out' : 'bad';
      } else if (game.outs <= 2 && game.bases[2] && Math.random() < 0.26) {
        game.bases[2] = null;
        runsOnPlay = 1;
        playMsg = batter.player.name + ' の犠牲フライで1点！';
        fxType = offenseIsUser ? 'hit' : 'bad';
      } else {
        playMsg = batter.player.name + ' は凡退（' + game.outs + 'アウト）';
        fxType = defenseIsUser ? 'out' : null;
      }
    }

    if (offenseIsUser) recordSeriesBatter(cs, batter, res, runsOnPlay);
    if (defenseIsUser && runsOnPlay > 0) recordSeriesPitcher(cs, pitcher, false, runsOnPlay);

    if (runsOnPlay > 0) {
      if (isBottom) {
        game.homeScore += runsOnPlay;
        const idx = game.inning - 1;
        game.homeInnings[idx] = (game.homeInnings[idx] || 0) + runsOnPlay;
      } else {
        game.awayScore += runsOnPlay;
        const idx = game.inning - 1;
        game.awayInnings[idx] = (game.awayInnings[idx] || 0) + runsOnPlay;
      }
    }

    const prefix = cmdLabel ? '【' + cmdLabel + '】' : '';
    game.log.push({ inning: innLbl, text: prefix + playMsg, hot: isHot });
    if (game.log.length > 26) game.log.shift();

    return { text: prefix + playMsg, runs: runsOnPlay, fxType: fxType };
  }

  function ensureInningSlots(game) {
    const idx = game.inning - 1;
    while (game.awayInnings.length <= idx) game.awayInnings.push(null);
    while (game.homeInnings.length <= idx) game.homeInnings.push(null);
    if (!game.isBottom && game.awayInnings[idx] === null) game.awayInnings[idx] = 0;
    if (game.isBottom && game.homeInnings[idx] === null) game.homeInnings[idx] = 0;
  }

  function finishHalfOrGame(cs, game, userTeam) {
    // 9回裏以降のサヨナラ決着チェック
    if (game.isBottom && game.inning >= 9 && game.homeScore > game.awayScore) {
      finalizeGame(cs, game, userTeam, true);
      return true;
    }

    if (game.outs >= 3) {
      // 9回表終了時点でホームが勝ち越していれば試合終了
      if (!game.isBottom && game.inning >= 9 && game.homeScore > game.awayScore) {
        finalizeGame(cs, game, userTeam, false);
        return true;
      }
      // 9回裏終了時点で同点以外なら試合終了
      if (game.isBottom && game.inning >= 9 && game.homeScore !== game.awayScore) {
        finalizeGame(cs, game, userTeam, false);
        return true;
      }
      // 延長12回裏終了で同点なら上位チーム（ホーム）のコールド扱い（CS規定準拠）
      if (game.isBottom && game.inning >= 12 && game.homeScore === game.awayScore) {
        game.log.push({ inning: '延長', text: '延長12回引き分け規定により上位球団の勝利扱い！', hot: true });
        finalizeGame(cs, game, userTeam, false);
        return true;
      }

      // 次の表裏へ移行
      game.outs = 0;
      game.bases = [null, null, null];
      game.pepTalkActiveHalf = false;
      if (!game.isBottom) {
        game.isBottom = true;
      } else {
        game.isBottom = false;
        game.inning += 1;
      }
      ensureInningSlots(game);
    }
    return false;
  }

  function finalizeGame(cs, game, userTeam, isWalkoff) {
    game.finished = true;
    game.decision = null;
    const userScore = game.userIsHome ? game.homeScore : game.awayScore;
    const oppScore  = game.userIsHome ? game.awayScore : game.homeScore;
    // 同点時は上位球団（ホーム）勝利
    const userWon = userScore > oppScore || (userScore === oppScore && game.userIsHome);
    game.winnerSide = userWon ? 'user' : 'opp';

    if (userWon) cs.userWins += 1; else cs.oppWins += 1;

    const scoreStr = userTeam.short + ' ' + userScore + ' - ' + oppScore + ' ' + cs.opponent.short;
    cs.history.push({
      gameNumber: cs.gameNumber,
      userWon: userWon,
      scoreText: scoreStr,
      walkoff: isWalkoff
    });

    game.log.push({
      inning: '終了',
      text: (isWalkoff ? '劇的サヨナラ決着！ ' : '試合終了！ ') + scoreStr + (userWon ? '（勝利!!）' : '（敗戦…）'),
      hot: true
    });

    if (cs.userWins >= cs.needWins) {
      cs.status = cs.stage === 'first' ? 'stage_clear' : 'champion';
    } else if (cs.oppWins >= cs.needWins) {
      cs.status = 'eliminated';
    } else {
      cs.status = 'game_over';
      cs.gameNumber += 1;
    }
  }

  // 次の勝負所（または試合終了）まで自動進行
  GR.stepCSUntilDecision = function (cs, userTeam) {
    const game = cs.currentGame;
    if (!game || game.finished) return;
    ensureInningSlots(game);

    let safety = 0;
    while (!game.finished && safety < 160) {
      safety++;
      if (isDecisionMoment(game, userTeam)) {
        const isBottom = game.isBottom;
        const offenseTeam = isBottom ? game.homeTeam : game.awayTeam;
        const defenseTeam = isBottom ? game.awayTeam : game.homeTeam;
        const offenseIsUser = offenseTeam.id === userTeam.id;
        const lineup = isBottom ? game.homeLineup : game.awayLineup;
        const oIdx = isBottom ? game.homeOrder : game.awayOrder;
        const pStage = isBottom ? game.awayPitchStage : game.homePitchStage;
        const pitcher = getDefensePitcher(game, isBottom, defenseTeam);

        game.decisionsCount += 1;
        game.decision = {
          side: offenseIsUser ? 'offense' : 'defense',
          batter: lineup[oIdx],
          pitcher: pitcher,
          canRelieveMr: !offenseIsUser && pStage === 'sp' && game.inning >= 5,
          canRelieveRp: !offenseIsUser && pStage !== 'rp' && game.inning >= 7,
          canSteal: offenseIsUser && !!game.bases[0] && !game.bases[1] && game.outs < 2,
          canIBB: !offenseIsUser && !game.bases[0] && (!!game.bases[1] || !!game.bases[2]),
          availableBench: offenseIsUser
            ? (userTeam.bench || []).filter((p) => !game.userUsedPinchIds.includes(p.id))
            : []
        };
        return;
      }

      executeSinglePlate(cs, game, userTeam, {}, null);
      if (finishHalfOrGame(cs, game, userTeam)) return;
    }
  };

  // ユーザーの監督采配コマンドを実行
  GR.applyCSCommand = function (cs, userTeam, cmd, payload) {
    const game = cs.currentGame;
    if (!game || game.finished || !game.decision) return null;

    // 1. 伝令（打席を消費せずこの半回ずっとチーム強化）
    if (cmd === 'pep_talk') {
      if (game.userPepTalkLeft <= 0 || game.pepTalkActiveHalf) return null;
      game.userPepTalkLeft -= 1;
      game.pepTalkActiveHalf = true;
      const innLbl = game.inning + (game.isBottom ? '裏' : '表');
      const txt = '【監督の伝令】マウンド・ベンチへ檄を飛ばす！この回の能力が大幅UP！';
      game.log.push({ inning: innLbl, text: txt, hot: true });
      game.lastEvent = { text: txt, fxType: 'hit' };
      return game.lastEvent;
    }

    // 2. 中継ぎ(MR)へ継投
    if (cmd === 'relieve_mr') {
      if (!game.decision.canRelieveMr) return null;
      if (game.isBottom) game.awayPitchStage = 'mr'; else game.homePitchStage = 'mr';
      game.decision.canRelieveMr = false;
      game.decision.pitcher = userTeam.mr;
      const innLbl = game.inning + (game.isBottom ? '裏' : '表');
      const txt = '【投手交代】セットアッパー ' + userTeam.mr.player.name + ' がリリーフ登板！';
      game.log.push({ inning: innLbl, text: txt, hot: true });
      game.lastEvent = { text: txt, fxType: 'out' };
      return game.lastEvent;
    }

    // 2.5 守護神(RP)へ継投
    if (cmd === 'relieve_rp') {
      if (!game.decision.canRelieveRp) return null;
      if (game.isBottom) game.awayPitchStage = 'rp'; else game.homePitchStage = 'rp';
      game.decision.canRelieveMr = false;
      game.decision.canRelieveRp = false;
      game.decision.pitcher = userTeam.rp;
      const innLbl = game.inning + (game.isBottom ? '裏' : '表');
      const txt = '【投手交代】満を持して守護神 ' + userTeam.rp.player.name + ' をマウンドへ！';
      game.log.push({ inning: innLbl, text: txt, hot: true });
      game.lastEvent = { text: txt, fxType: 'out' };
      return game.lastEvent;
    }

    // 3. 代打起用（選択したベンチ選手をこの打席へ送り出し、そのまま強攻）
    let mod = {};
    let label = '';
    if (cmd === 'pinch_hit' && payload) {
      const benchPlayer = (userTeam.bench || []).find((p) => p.id === payload);
      if (!benchPlayer) return null;
      game.userUsedPinchIds.push(benchPlayer.id);
      game.pendingPinchBatter = buildPinchBatter(benchPlayer, userTeam);
      label = '代打 ' + benchPlayer.name;
      mod = { hitMult: 1.15, hrMult: 1.25 };
    } else if (cmd === 'swing_power') {
      label = '強振・一発狙い';
      mod = { hrMult: 1.65, extraBaseBonus: 0.08, hitMult: 0.90, kMult: 1.25 };
    } else if (cmd === 'swing_meet') {
      label = 'ミート・繋ぎ打ち';
      mod = { hitMult: 1.26, hrMult: 0.55, kMult: 0.72, walkMult: 1.15 };
    } else if (cmd === 'steal_run') {
      label = '盗塁＆エンドラン';
      mod = { stealPlay: true, hitMult: 1.15 };
    } else if (cmd === 'pitch_power') {
      label = '全力勝負';
      mod = { oppHitMult: 0.80, kMult: 1.38, oppHrMult: 1.22, walkMult: 1.20 };
    } else if (cmd === 'pitch_control') {
      label = '精密・打たせて取る';
      mod = { oppHitMult: 0.90, oppHrMult: 0.52, walkMult: 0.55, dpBonus: true };
    } else if (cmd === 'ibb') {
      label = '申告敬遠';
      mod = { intentionalWalk: true };
    }

    game.decision = null;
    const outcome = executeSinglePlate(cs, game, userTeam, mod, label);
    game.lastEvent = outcome;

    const ended = finishHalfOrGame(cs, game, userTeam);
    if (!ended) {
      GR.stepCSUntilDecision(cs, userTeam);
    }
    return outcome;
  };

  // CSシリーズMVPを算出
  GR.getCSSeriesMVP = function (cs) {
    const list = Object.values(cs.seriesStats || {});
    if (list.length === 0) return null;
    list.sort((a, b) => {
      const sa = a.role === 'batter' ? (a.hr * 5 + a.rbi * 2.5 + a.h * 2) : (a.so * 1.5 - (a.er || 0) * 3);
      const sb = b.role === 'batter' ? (b.hr * 5 + b.rbi * 2.5 + b.h * 2) : (b.so * 1.5 - (b.er || 0) * 3);
      return sb - sa;
    });
    return list[0];
  };

  // =========================================================
  // CS終了後：自作ドラ1選手の「その後のキャリア」＆有名選手専用ストーリー
  // =========================================================
  const SPECIAL_EPILOGUES = {
    ohtani: {
      epithet: '野球の歴史を変えたユニコーン',
      routeTag: 'SPECIAL LEGEND — MLB MVP＆世界一',
      careerSummary: [
        { k: '現役年数', v: '18年（日米）' },
        { k: 'MLB栄誉', v: '満票MVP複数回' },
        { k: '前人未到', v: '50本塁打＆50盗塁' },
        { k: '最終称号', v: '日米満票殿堂入り' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: '日本球界を制圧した二刀流', body: '{CS_INTRO}翌年以降もエース兼主軸として投打二刀流の常識を覆し続け、日本球界で投手・打者の両部門を席巻。圧倒的な実績を引っ提げ、満を持して海を渡った。' },
        { era: 'MLB挑戦', title: '満票MLB MVP＆前人未到の「50-50」', body: 'メジャーの舞台でも二刀流で全米を熱狂させ、ホームラン王と満票でのMLBシーズンMVPを複数回獲得。さらに史上初の「50本塁打・50盗塁」とワールドシリーズ制覇を成し遂げ、世界の頂点に君臨した。' },
        { era: '晩年・殿堂', title: '永遠の伝説として語り継がれるユニコーン', body: '世界大会でも侍ジャパンを世界一へ導き、日米球界の記録を塗り替え続けた末に惜しまれつつ引退。背番号17は永久欠番となり、満票で野球殿堂入りを果たした。' }
      ]
    },
    babe_ruth: {
      epithet: '永遠の野球の神様（バンビーノ）',
      routeTag: 'SPECIAL LEGEND — 野球史の象徴',
      careerSummary: [
        { k: '現役年数', v: '22年' },
        { k: '通算本塁打', v: '714本塁打' },
        { k: '二刀流実績', v: '通算94勝' },
        { k: '最終称号', v: '初代野球殿堂入り' }
      ],
      timeline: [
        { era: '飛躍期', title: '投打の怪物から歴史的スラッガーへ', body: '{CS_INTRO}エース級の投球と常識外の飛距離でファンを魅了したのち、毎日打席に立つため打者へ専念。それまでの野球の常識を根底から変える本塁打革命を巻き起こした。' },
        { era: '全盛期', title: '予告本塁打と数々の伝説', body: 'シーズン60本塁打の金字塔や、大舞台での「予告ホームラン」など数々の伝説を樹立。名門球団の黄金時代を築き上げ、世界中の野球少年の憧れとなった。' },
        { era: '引退・殿堂', title: '「野球の神様」として不滅の存在へ', body: '通算714本塁打の偉業を残してユニフォームを脱ぎ、第1回野球殿堂入りの栄誉に輝く。背番号3は永遠の伝説として球史に刻まれた。' }
      ]
    },
    ichiro: {
      epithet: '日米通算4367安打の求道者',
      routeTag: 'SPECIAL — MLB新人王＆MVP＆殿堂',
      careerSummary: [
        { k: '現役年数', v: '28年（日米）' },
        { k: '日米通算安打', v: '4,367安打' },
        { k: 'MLB大記録', v: '年間262安打・MVP' },
        { k: '最終称号', v: '日米野球殿堂入り' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: '7年連続首位打者の孤高の天才', body: '{CS_INTRO}変幻自在のバットコントロールとレーザービームで日本球界を席巻。前人未到の7年連続首位打者を達成し、日本人野手として初めてMLBの門を叩いた。' },
        { era: 'MLB挑戦', title: '1年目からMLB新人王＆シーズンMVP！', body: 'メジャー1年目から首位打者・盗塁王・新人王・シーズンMVPを同時受賞。さらに10年連続200安打とMLBシーズン最多262安打の世界記録を打ち立てた。' },
        { era: '引退・殿堂', title: '東京ドームでの伝説のラストゲーム', body: '45歳まで現役を貫き日米通算4367安打を達成。満員のスタンディングオベーションに見送られて引退し、日本人初となる米野球殿堂入りを果たした。' }
      ]
    },
    oh_sadaharu: {
      epithet: '世界のホームラン王・868号',
      routeTag: 'SPECIAL — 世界記録＆国民栄誉賞',
      careerSummary: [
        { k: '現役年数', v: '22年' },
        { k: '通算本塁打', v: '868本（世界記録）' },
        { k: '獲得栄誉', v: '三冠王2回・MVP9回' },
        { k: '最終称号', v: '野球殿堂＆国民栄誉賞' }
      ],
      timeline: [
        { era: '飛躍期', title: '一本足打法の完成とV9の主軸', body: '{CS_INTRO}血のにじむ素振りで「一本足打法」を完成させると、13年連続本塁打王という異次元の活躍で球団の黄金時代を牽引した。' },
        { era: '全盛期', title: '前人未到・世界最多868本塁打', body: '2度の三冠王と9度のシーズンMVPに輝き、ついに世界記録を更新する756号、そして通算868本塁打の大金字塔を打ち立てた。' },
        { era: '引退後', title: '名監督として日本一・世界一へ', body: '現役引退後も監督として幾度もの日本一と初代WBC世界一を導き、日本野球界の父として永遠に尊敬される存在となった。' }
      ]
    },
    nagashima_shigeo: {
      epithet: '永遠のミスタープロ野球',
      routeTag: 'SPECIAL — 記憶に刻まれる不滅のスター',
      careerSummary: [
        { k: '現役年数', v: '17年' },
        { k: '通算成績', v: '2471安打・444本' },
        { k: '獲得栄誉', v: '首位打者6回・MVP5回' },
        { k: '最終称号', v: '野球殿堂＆国民栄誉賞' }
      ],
      timeline: [
        { era: '黄金期', title: '大観衆を虜にした華麗なる背番号3', body: '{CS_INTRO}天覧試合のサヨナラ本塁打をはじめ、大舞台になるほど輝く勝負強さと躍動感あふれる三塁守備で国民的ヒーローとなった。' },
        { era: '全盛期', title: '球界の顔として黄金時代を牽引', body: '首位打者6回・MVP5回・日本シリーズMVP4回を獲得。記録以上にファンの記憶に焼き付くプレーで、野球を国民的スポーツへ押し上げた。' },
        { era: '引退・その後', title: '「永久に不滅です」の伝説', body: '後楽園球場を涙で包んだ名スピーチを残して現役引退。その後も名監督としてチームを日本一へ導き、永遠の「ミスター」として愛され続けている。' }
      ]
    },
    ochiai_hiromitsu: {
      epithet: '孤高の三度・三冠王',
      routeTag: 'SPECIAL — オレ流の極致',
      careerSummary: [
        { k: '現役年数', v: '20年' },
        { k: '通算成績', v: '2371安打・510本' },
        { k: '前人未到', v: '三冠王3回（史上最多）' },
        { k: '最終称号', v: '野球殿堂入り・名将' }
      ],
      timeline: [
        { era: '飛躍期', title: '神主打法と「オレ流」の開眼', body: '{CS_INTRO}誰にも真似できない独自の打撃理論を貫き、広角にスタンドへ運ぶ芸術的なスイングで瞬く間にリーグ最強打者へ上り詰めた。' },
        { era: '全盛期', title: '前人未到の三度の三冠王', body: '史上唯一となる三度の三冠王と通算510本塁打・打率.311を達成。どの球団でも4番として圧倒的な存在感を示し続けた。' },
        { era: '引退後', title: '常勝軍団を築いた名将へ', body: '引退後は監督として緻密な守り勝つ野球を体現し、4度のリーグ制覇と日本一を達成。孤高の天才として球史に刻まれた。' }
      ]
    },
    matsui_hideki: {
      epithet: 'ワールドシリーズMVPのゴジラ',
      routeTag: 'SPECIAL — MLB世界一＆WS MVP',
      careerSummary: [
        { k: '現役年数', v: '20年（日米）' },
        { k: '日米通算', v: '507本塁打・2643安打' },
        { k: 'MLB栄誉', v: '2009年 WS MVP' },
        { k: '最終称号', v: '野球殿堂＆国民栄誉賞' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: '日本最強の4番「ゴジラ」', body: '{CS_INTRO}3度の本塁打王・打点王、シーズン50本塁打を達成して日本球界最強の主砲に君臨。連続試合出場の鉄人ぶりも示し、海を渡った。' },
        { era: 'MLB挑戦', title: 'ニューヨークの主軸＆日本人初のWS MVP！', body: 'ピンストライプの名門球団でクリーンナップを張り続け、2009年ワールドシリーズでは第6戦で6打点の大暴れ。日本人初となるワールドシリーズMVPに輝いた。' },
        { era: '引退・殿堂', title: '日米507発の誇りを胸に', body: '日米通算507本塁打の足跡を残し、古巣のファンに見守られながら国民栄誉賞を受賞。史上最年少クラスで野球殿堂入りを果たした。' }
      ]
    },
    yamada_tetsuto: {
      epithet: '前人未到・三度のトリプルスリー',
      routeTag: 'SPECIAL — 史上初の3度トリプルスリー',
      careerSummary: [
        { k: '現役年数', v: '18年' },
        { k: '前人未到', v: 'トリプルスリー3回' },
        { k: '通算実績', v: '350HR・250盗塁超' },
        { k: '最終称号', v: '球団史上の伝説・殿堂' }
      ],
      timeline: [
        { era: '飛躍期', title: '衝撃のトリプルスリー達成', body: '{CS_INTRO}打率3割・30本塁打・30盗塁の「トリプルスリー」を鮮やかに達成し、本塁打王と盗塁王を同時受賞する異次元のスピード＆パワーを見せつけた。' },
        { era: '全盛期', title: '史上初の3度達成＆世界一の主軸', body: '前人未到となる3度目のトリプルスリーを成し遂げ、侍ジャパンでも国際大会の主軸として世界一・金メダルに貢献。球界最強の二塁手として時代を築いた。' },
        { era: '晩年・殿堂', title: '燕の象徴として永遠の背番号1へ', body: '長きにわたりキャプテンとしてチームを率い、通算350本塁打超の偉業を刻んで引退。満場の応援歌に送られ野球殿堂入りを果たした。' }
      ]
    },
    murakami_munetaka: {
      epithet: '令和の三冠王・海を渡る村神様',
      routeTag: 'SPECIAL — 三冠王＆MLBスラッガー',
      careerSummary: [
        { k: '現役年数', v: '18年（日米）' },
        { k: 'NPB金字塔', v: '最年少三冠王・56HR' },
        { k: 'MLB挑戦', v: '和製大砲として大活躍' },
        { k: '最終称号', v: '日米通算500発・殿堂' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: '「村神様」降臨・史上最年少三冠王', body: '{CS_INTRO}5打席連続本塁打や日本人シーズン最多56本塁打の記録を打ち立て、史上最年少で令和初の三冠王に輝く。' },
        { era: 'MLB挑戦', title: '世界一の舞台からメジャーの大砲へ', body: 'WBC決勝での逆転サヨナラ打・同点弾で世界一へ導いたのち、満を持してMLBへ挑戦。メジャーの剛速球をもスタンド上段へ運ぶ和製大砲として活躍した。' },
        { era: '晩年・殿堂', title: '日米でアーチを描き続けた怪物', body: '日米通算500本塁打の大台を突破し、最後は日本球界へ帰還して有終の美を飾る。令和を象徴するスラッガーとして殿堂入りを果たした。' }
      ]
    },
    yanagita_yuki: {
      epithet: 'フルスイング伝説の超人',
      routeTag: 'SPECIAL — 常勝軍団の象徴',
      careerSummary: [
        { k: '現役年数', v: '18年' },
        { k: '獲得栄誉', v: 'トリプルスリー・MVP複数' },
        { k: '通算実績', v: '2000安打・350HR超' },
        { k: '最終称号', v: '生涯一球団・殿堂入り' }
      ],
      timeline: [
        { era: '飛躍期', title: '規格外のフルスイングでトリプルスリー', body: '{CS_INTRO}空振りすら球場をどよめかせる豪快なフルスイングでトリプルスリーと首位打者を獲得。圧倒的OPSで球界の主役に躍り出た。' },
        { era: '全盛期', title: '常勝軍団の4番・幾度もの日本一', body: '複数回のシーズンMVP・日本シリーズ制覇を成し遂げ、逆方向への驚愕アーチで「ギータ伝説」を量産し続けた。' },
        { era: '晩年・殿堂', title: '生涯一球団を貫いた超人', body: 'ファンの熱い声援に応え続け、生涯一球団で通算2000安打＆350本塁打超を達成して引退。球団の永久的レジェンドとなった。' }
      ]
    },
    sakamoto_hayato: {
      epithet: '平成・令和最強の遊撃手',
      routeTag: 'SPECIAL — 右打者最年少2000安打',
      careerSummary: [
        { k: '現役年数', v: '20年' },
        { k: '通算実績', v: '2500安打・300HR超' },
        { k: '獲得栄誉', v: '首位打者・MVP・GG複数' },
        { k: '最終称号', v: '野球殿堂入り' }
      ],
      timeline: [
        { era: '飛躍期', title: '遊撃手初の首位打者＆MVP', body: '{CS_INTRO}巧みな内角捌きと広い守備範囲でリーグを代表する遊撃手へ成長。遊撃手として球界屈指の打撃成績を残し、キャプテンに就任した。' },
        { era: '全盛期', title: '右打者最年少で通算2000本安打', body: 'シーズン40本塁打・MVP獲得、そして右打者史上最年少での2000本安打を達成。名実ともに時代を代表する名遊撃手となった。' },
        { era: '晩年・殿堂', title: '背番号6の誇りを次世代へ', body: '三塁転向後も円熟の打撃でチームを支え、通算2500安打超の金字塔を打ち立てて引退。名球会＆野球殿堂入りの栄誉に輝いた。' }
      ]
    },
    darvish_yu: {
      epithet: '日米通算200勝の求道者',
      routeTag: 'SPECIAL — MLB最多勝＆世界一',
      careerSummary: [
        { k: '現役年数', v: '22年（日米）' },
        { k: '日米通算', v: '200勝・3300奪三振超' },
        { k: 'MLB栄誉', v: '最多勝・最多奪三振' },
        { k: '最終称号', v: '野球殿堂入り' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: '5年連続防御率1点台の絶対エース', body: '{CS_INTRO}沢村賞・2度のMVP・5年連続防御率1点台という圧倒的支配力を誇り、日本球界最強右腕としてMLBへ挑戦した。' },
        { era: 'MLB挑戦', title: '七色の変化球でMLB最多勝＆奪三振王', body: '10種類以上の変化球を自在に操り、MLB最多奪三振と日本人初の最多勝を獲得。さらに侍ジャパンの精神的支柱としてWBC世界一へ導いた。' },
        { era: '晩年・殿堂', title: '日米通算200勝・球界の求道者', body: '日米通算200勝・3300奪三振超を達成。ピッチング理論の開拓者として後輩たちにも多大な影響を与え、殿堂入りのレジェンドとなった。' }
      ]
    },
    yamamoto_yoshinobu: {
      epithet: '世界一の絶対エース',
      routeTag: 'SPECIAL — 投手四冠3連覇＆MLB制覇',
      careerSummary: [
        { k: '現役年数', v: '17年（日米）' },
        { k: 'NPB金字塔', v: '3年連続投手四冠・沢村賞' },
        { k: 'MLB栄誉', v: 'ワールドシリーズ制覇' },
        { k: '最終称号', v: '日米の至宝・殿堂入り' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: '史上初の3年連続投手四冠＆沢村賞', body: '{CS_INTRO}2度のノーヒットノーランと史上初の3年連続投手四冠・沢村賞・MVPを成し遂げ、日本球界史上最高峰の右腕として海を渡った。' },
        { era: 'MLB挑戦', title: '大舞台で輝くワールドチャンピオン右腕', body: 'MLBでも圧巻の奪三振力と緩急のカーブでエース格として活躍。ポストシーズンの大一番で快投を続け、ワールドシリーズ制覇の立役者となった。' },
        { era: '晩年・殿堂', title: '日米を制した美しきエース', body: '美しい投球フォームで世界の打者を封じ続け、日米通算200勝級の輝かしいキャリアを全うして野球殿堂入りを果たした。' }
      ]
    },
    sasaki_roki: {
      epithet: '完全試合・世界最速への挑戦者',
      routeTag: 'SPECIAL — 完全試合＆MLB剛腕',
      careerSummary: [
        { k: '現役年数', v: '16年（日米）' },
        { k: '伝説記録', v: '最年少完全試合・19K' },
        { k: 'MLB挑戦', v: '165キロ超の剛腕エース' },
        { k: '最終称号', v: '令和の怪物・殿堂入り' }
      ],
      timeline: [
        { era: 'NPB衝撃期', title: '史上最年少の完全試合＆13連続奪三振', body: '{CS_INTRO}165キロの剛速球と消えるフォークで、プロ野球史上最年少の完全試合＆19奪三振という衝撃の伝説を刻んだ。' },
        { era: 'MLB挑戦', title: '若くして挑んだ世界最高峰のマウンド', body: 'WBC世界一を経験したのち若くしてMLBへ移籍。メジャーの強打者たちを相手に剛速球と魔球フォークで三振の山を築き、サイ・ヤング賞争いにも名乗りを上げた。' },
        { era: '晩年・殿堂', title: '令和の怪物から世界のエースへ', body: '度重なる進化の末に日米通算2500奪三振超を記録。圧巻の剛球をファンの脳裏に焼き付け、栄光のキャリアに幕を下ろした。' }
      ]
    },
    tanaka_masahiro: {
      epithet: '無敗の24連勝・神の子',
      routeTag: 'SPECIAL — 24勝0敗＆MLB 6年連続2桁勝利',
      careerSummary: [
        { k: '現役年数', v: '20年（日米）' },
        { k: '不滅の伝説', v: 'シーズン24勝0敗' },
        { k: 'MLB実績', v: '6年連続2桁勝利' },
        { k: '最終称号', v: '日米通算200勝達成' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: '伝説のシーズン24勝0敗＆日本一', body: '{CS_INTRO}沢村賞とシーズン24連勝無敗という不滅のギネス記録を打ち立て、日本シリーズ最終戦の魂の抑え登板で球団初の日本一を掴み取った。' },
        { era: 'MLB挑戦', title: 'ニューヨークで6年連続2桁勝利', body: '名門球団のエース格として6年連続2桁勝利＆ポストシーズン無双を披露。「大一番の神の子」として全米の信頼を勝ち取った。' },
        { era: '帰還・大台', title: '古巣への帰還と日米通算200勝', body: '東北の地へ帰還して再びファンの歓声を浴び、ついに日米通算200勝の大台を達成。不屈のエースとして球史に刻まれた。' }
      ]
    },
    nomo_hideo: {
      epithet: 'トルネード旋風・メジャーの先駆者',
      routeTag: 'SPECIAL — MLB新人王＆ノーヒッター2回',
      careerSummary: [
        { k: '現役年数', v: '18年（日米）' },
        { k: '日米通算', v: '201勝・3122奪三振' },
        { k: 'MLB栄誉', v: '新人王・奪三振王2回' },
        { k: '最終称号', v: '野球殿堂入り（開拓者）' }
      ],
      timeline: [
        { era: 'NPB衝撃期', title: '4年連続最多勝・奪三振王のトルネード', body: '{CS_INTRO}独創のトルネード投法と鋭いフォークで4年連続最多勝＆奪三振王を独占。誰も歩んだことのない海の外への挑戦を決断した。' },
        { era: 'MLB挑戦', title: '全米を熱狂させた「NOMOマニア」', body: 'MLB1年目でオールスター先発＆新人王・奪三振王を獲得。さらに両リーグでノーヒットノーランを達成し、日本人メジャーリーガーの扉をこじ開けた。' },
        { era: '引退・殿堂', title: 'パイオニアとして永遠の敬意', body: '日米通算201勝を刻んで引退。史上最年少で日本の野球殿堂入りを果たし、海を渡るすべての選手たちの道標となった。' }
      ]
    },
    matsuzaka_daisuke: {
      epithet: '平成の怪物・世界大会の覇者',
      routeTag: 'SPECIAL — WBC連覇MVP＆MLB制覇',
      careerSummary: [
        { k: '現役年数', v: '23年（日米）' },
        { k: '日米通算', v: '170勝・2130奪三振' },
        { k: '国際栄誉', v: 'WBC 2大会連続MVP' },
        { k: '最終称号', v: '平成を象徴した怪物' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: '沢村賞・3年連続最多勝の平成の怪物', body: '{CS_INTRO}「自信が確信に変わった」の名言そのままに最多勝・沢村賞を総なめ。日本一を掴んだのち、注目のポスティングでMLBへ挑戦した。' },
        { era: 'MLB＆世界一', title: 'MLB18勝＆WBC2大会連続MVP！', body: '移籍1年目でワールドシリーズ制覇、2年目には18勝を挙げサイ・ヤング賞投票4位に。さらにWBCでは2大会連続MVPに輝き世界一を連覇した。' },
        { era: '晩年・引退', title: 'カムバック賞と感動のラストマウンド', body: '故障を乗り越えカムバック賞に輝いたのち、原点である古巣の背番号18で引退登板。平成の野球史を彩った怪物として永遠に記憶された。' }
      ]
    },
    fujikawa_kyuji: {
      epithet: '伝説の火の玉クローザー',
      routeTag: 'SPECIAL — 日米245セーブ＆名監督へ',
      careerSummary: [
        { k: '現役年数', v: '22年（日米）' },
        { k: '日米通算', v: '245セーブ・164ホールド' },
        { k: '獲得栄誉', v: 'セーブ王2回・最優秀中継ぎ2回' },
        { k: '最終称号', v: '野球殿堂＆球団監督へ' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: 'わかっていても打てない「火の玉ストレート」', body: '{CS_INTRO}最優秀中継ぎから絶対的守護神へと進化し、シーズン46セーブのタイ記録を樹立。オールスターでの真っ向勝負は球史に残る名場面となった。' },
        { era: 'MLB挑戦', title: '夢のメジャーマウンドと不屈の帰還', body: 'MLBへ挑戦してトミー・ジョン手術の試練も乗り越え、独立リーグを経て再び甲子園のマウンドへ帰還。名球会級の日米通算245セーブを達成した。' },
        { era: '引退後', title: '聖地へ帰還した若き指揮官', body: '満員のスタンドに別れを告げて引退したのち、野球殿堂入り。やがて愛する古巣の監督として再び縦縞のユニフォームに袖を通した。' }
      ]
    },
    uehara_koji: {
      epithet: '雑草魂の世界一クローザー',
      routeTag: 'SPECIAL — 沢村賞＆MLB胴上げ投手',
      careerSummary: [
        { k: '現役年数', v: '21年（日米）' },
        { k: '日米通算', v: '134勝・128セーブ・104H' },
        { k: 'MLB栄誉', v: '2013年WS胴上げ投手・ALCS MVP' },
        { k: '最終称号', v: '日米トリプル100の鉄腕' }
      ],
      timeline: [
        { era: 'NPB黄金期', title: '20勝＆沢村賞の雑草魂エース', body: '{CS_INTRO}抜群の制球力とスプリットで2度の沢村賞・最多勝を獲得。絶対的エースとして球界に君臨し、夢のMLB挑戦を果たした。' },
        { era: 'MLB挑戦', title: '歴史的WHIP 0.57＆ワールドシリーズ胴上げ投手！', body: 'リリーフ転向で完全覚醒し、2013年はWHIP 0.565という歴史的無双を記録。ALCS MVPに輝き、ワールドシリーズ制覇の胴上げ投手となった。' },
        { era: '晩年・引退', title: '史上初の「100勝・100セーブ・100ホールド」', body: '再び日本のマウンドへ戻り、日米通算トリプル100という空前の大記録を達成。「雑草魂」を貫き通した伝説の右腕となった。' }
      ]
    },
    aaron_judge: {
      epithet: '62本塁打・現代最強の主砲',
      routeTag: 'SPECIAL — MLB本塁打記録＆MVP',
      careerSummary: [
        { k: '現役年数', v: '16年' },
        { k: '歴史的記録', v: 'シーズン62本塁打' },
        { k: '獲得栄誉', v: 'MLB MVP複数回・本塁打王' },
        { k: '最終称号', v: '名門の伝説キャプテン' }
      ],
      timeline: [
        { era: '飛躍期', title: '「オールライズ」— 衝撃の新人王', body: '{CS_INTRO}2メートル超の巨体から驚異的な打球速度で特大アーチを量産。満票での新人王に輝き、一気に球界最大のスターとなった。' },
        { era: '全盛期', title: 'リーグ記録更新の62本塁打＆複数回MVP', body: '61年ぶりにリーグ本塁打記録を塗り替える62発を放ち、圧倒的なOPSで複数回のシーズンMVPを受賞。名門球団のキャプテンを任された。' },
        { era: '晩年・殿堂', title: '現代最強スラッガーとして殿堂入り', body: '通算500本塁打の大台を悠々と突破し、背番号99は名門の永久欠番へ。圧倒的パワーの象徴として野球殿堂に名を刻んだ。' }
      ]
    }
  };

  function detectSpecialEpilogueKey(player) {
    if (!player) return null;
    if (GR.detectLegendProfile) {
      const lp = GR.detectLegendProfile(player.name);
      if (lp) {
        return lp.jersey === '17' ? 'ohtani' : 'babe_ruth';
      }
    }
    if (GR.detectUniqueProfile) {
      const up = GR.detectUniqueProfile(player.name);
      if (up && SPECIAL_EPILOGUES[up.id]) return up.id;
    }
    return null;
  }

  // 1年目（実測）〜引退年までの「年度別キャリア成績」をシミュレート生成
  const SPECIAL_MLB_START = {
    ohtani: 6, ichiro: 8, matsui_hideki: 10, murakami_munetaka: 8,
    darvish_yu: 8, yamamoto_yoshinobu: 7, sasaki_roki: 5, tanaka_masahiro: 8,
    nomo_hideo: 6, matsuzaka_daisuke: 9, fujikawa_kyuji: 11, uehara_koji: 11
  };

  function simulateCareerSeasons(rep, tier, opts) {
    const options = opts || {};
    const p = rep.player;
    const isTwoWayCareer = !!(rep.batterObj && rep.pitcherObj) || !!(p && p.twoWay);
    const isPitcherCareer = !isTwoWayCareer && (!!rep.pitcherObj || (!rep.batterObj && p.role === 'pitcher'));
    const isMr = rep.pitcherObj ? rep.pitcherObj.assignedSlot === 'MR' : (p.mainPos === 'MR');
    const isRp = rep.pitcherObj ? rep.pitcherObj.assignedSlot === 'RP' : (p.mainPos === 'RP');
    const isSp = !isMr && !isRp;

    let totalYears;
    if (options.isLegend) {
      totalYears = GR.randInt(16, 19);
    } else if (options.isSpecial) {
      totalYears = GR.randInt(14, 17);
    } else if (tier === 'S') {
      totalYears = GR.randInt(14, 17);
    } else if (tier === 'A') {
      totalYears = GR.randInt(12, 15);
    } else if (tier === 'B') {
      totalYears = GR.randInt(7, 12);
    } else if (tier === 'C') {
      totalYears = GR.randInt(3, 7);
    } else {
      // Tier D：1〜4年（うち約35%は1〜2年の超早期引退！）
      const rShort = Math.random();
      totalYears = rShort < 0.14 ? 1 : (rShort < 0.40 ? 2 : (rShort < 0.75 ? 3 : 4));
    }

    const mlbStart = options.isSpecial
      ? (SPECIAL_MLB_START[options.specialKey] || 0)
      : (tier === 'S' ? GR.randInt(6, 7) : 0);
    const mlbEnd = mlbStart > 0 ? Math.min(totalYears - 1, mlbStart + GR.randInt(5, 8)) : 0;

    // 引退理由の決定（怪我・衰え・戦力外）
    let retireReason = '衰えにより現役引退';
    if (totalYears === 1) {
      retireReason = '1年目オフの重傷により引退';
    } else if (totalYears === 2) {
      retireReason = Math.random() < 0.55 ? '大怪我から戻れず引退' : 'プロの壁・戦力外で引退';
    } else if (tier === 'C') {
      retireReason = Math.random() < 0.70 ? '度重なる故障で引退' : '怪我と不振で引退';
    } else if (tier === 'D') {
      retireReason = Math.random() < 0.40 ? '故障の影響で戦力外' : '戦力外通告・引退';
    } else if (tier === 'B') {
      retireReason = Math.random() < 0.35 ? '故障と衰えで引退' : '衰えを感じ現役引退';
    } else {
      retireReason = '惜しまれつつ現役引退';
    }

    const seasons = [];
    const peakYear = tier === 'S' || options.isSpecial
      ? GR.randInt(5, 8)
      : (tier === 'A' ? GR.randInt(4, 7) : (tier === 'B' ? GR.randInt(3, 6) : Math.min(totalYears, GR.randInt(2, 3))));

    // ===== 二刀流キャリア（打者＆投手の年度別成績を両方生成） =====
    if (isTwoWayCareer) {
      const b1 = rep.batterObj;
      const pt1 = rep.pitcherObj;
      const batSeasons = [];
      const pitSeasons = [];

      // 1年目（実測そのまま）
      batSeasons.push({
        year: 1, age: 19, league: 'NPB', isReal: true,
        g: b1 ? 143 : 0,
        ab: b1 ? b1.stats.ab : 0,
        h: b1 ? b1.stats.h : 0,
        avg: b1 ? b1.metrics.avg : 0,
        hr: b1 ? b1.stats.hr : 0,
        rbi: b1 ? b1.stats.rbi : 0,
        sb: b1 ? b1.stats.sb : 0,
        war: b1 ? b1.metrics.war : 0,
        note: totalYears === 1 ? retireReason : (b1 ? (b1.titles && b1.titles.length > 0 ? b1.titles[0] : '1年目実測') : '投手専任'),
        noteCls: totalYears === 1 ? 'bad' : (b1 && b1.titles && b1.titles.length > 0 ? 'gold' : (b1 ? 'real' : 'muted'))
      });
      pitSeasons.push({
        year: 1, age: 19, league: 'NPB', isReal: true,
        g: pt1 ? pt1.stats.g : 0,
        ip: pt1 ? pt1.metrics.ip : 0,
        er: pt1 ? pt1.stats.er : 0,
        era: pt1 ? pt1.metrics.era : 0,
        w: pt1 ? pt1.stats.w : 0,
        l: pt1 ? pt1.stats.l : 0,
        hld: pt1 ? (pt1.stats.hld || 0) : 0,
        sv: pt1 ? pt1.stats.sv : 0,
        so: pt1 ? pt1.stats.so : 0,
        war: pt1 ? pt1.metrics.war : 0,
        note: totalYears === 1 ? retireReason : (pt1 ? (pt1.titles && pt1.titles.length > 0 ? pt1.titles[0] : '1年目実測') : 'DH専任'),
        noteCls: totalYears === 1 ? 'bad' : (pt1 && pt1.titles && pt1.titles.length > 0 ? 'gold' : (pt1 ? 'real' : 'muted'))
      });

      const y1Avg = b1 ? b1.metrics.avg : 0.285;
      const y1Hr  = b1 ? b1.stats.hr : 32;
      const y1Sb  = b1 ? b1.stats.sb : 14;
      const baseAvg = GR.clamp(y1Avg * 0.14 + (options.isLegend ? 0.308 : 0.282) * 0.86, 0.245, 0.335);
      const baseHr  = GR.clamp(y1Hr * 0.18 + (options.isLegend ? 41 : 28) * 0.82, 12, 48);
      const baseSb  = GR.clamp(y1Sb * 0.55 + (options.isLegend ? 13 : 6), 2, 32);

      const y1Era = pt1 ? pt1.metrics.era : 2.35;
      const y1So  = pt1 ? pt1.stats.so : 150;
      const baseEra = GR.clamp(y1Era * 0.14 + (options.isLegend ? 2.25 : 2.75) * 0.86, 1.75, 4.20);
      const baseK9  = pt1 && pt1.metrics.ip > 10 ? GR.clamp((y1So * 9) / pt1.metrics.ip, 7.2, 12.2) : 9.8;

      let injuredCount = 0;

      for (let y = 2; y <= totalYears; y++) {
        const age = 18 + y;
        const isLast = y === totalYears;
        const inMlb = mlbStart > 0 && y >= mlbStart && y <= mlbEnd;
        const league = inMlb ? 'MLB' : 'NPB';

        let batCurve = y <= peakYear
          ? (0.90 + 0.18 * (y / Math.max(1, peakYear)))
          : Math.max(0.64, 1.08 - (y - peakYear) * 0.032);
        let eraMult = y <= peakYear
          ? (1.05 - 0.13 * (y / Math.max(1, peakYear)))
          : Math.min(1.55, 0.92 + (y - peakYear) * 0.045);

        const isPeak = y === peakYear || Math.random() < 0.26;
        // 二刀流特有の「肘の違和感で打者専念シーズン」や「晩年の打者中心移行」もリアルに再現
        const isElbowBatOnly = !isLast && y >= 4 && age <= 33 && Math.random() < 0.14;
        const isLateBatFocus = age >= 34 && Math.random() < 0.55;
        const isBatInjury = !isElbowBatOnly && Math.random() < 0.07;
        if (isElbowBatOnly || isBatInjury) injuredCount++;

        // --- 打者シーズン ---
        const bg = isBatInjury
          ? GR.randInt(48, 86)
          : (isLast ? GR.randInt(75, 112) : (inMlb ? GR.randInt(134, 156) : GR.randInt(122, 142)));
        const ab = Math.max(40, Math.round(bg * GR.rand(3.25, 3.80)));
        const bMult = batCurve * (isPeak ? GR.rand(1.06, 1.13) : GR.rand(0.93, 1.06));
        const avg = GR.clamp(baseAvg * bMult + GR.rand(-0.015, 0.015), 0.215, 0.355);
        const h = Math.round(ab * avg);
        const hr = Math.max(1, Math.round(baseHr * (bg / 140) * bMult * GR.rand(0.78, 1.24)));
        const rbi = Math.max(hr, Math.round(hr * GR.rand(2.0, 2.6) + (h - hr) * GR.rand(0.24, 0.36)));
        const sb = Math.max(0, Math.round(baseSb * (bg / 140) * Math.max(0.25, 1.15 - (age - 22) * 0.05) * GR.rand(0.6, 1.3)));
        const gScale = bg / 140;
        const batWar = Math.round(GR.clamp(((avg - 0.248) * 18 + (hr / Math.max(0.2, gScale) - 14) * 0.072 + sb * 0.011) * gScale + gScale * 1.15 + (isPeak ? 0.4 : 0), -1.0, 7.6) * 10) / 10;

        let bNote = '';
        let bNoteCls = '';
        if (isLast) { bNote = retireReason; bNoteCls = 'retire'; }
        else if (y === mlbStart) { bNote = 'MLB移籍'; bNoteCls = 'mlb'; }
        else if (mlbEnd > 0 && y === mlbEnd + 1) { bNote = '日本球界復帰'; bNoteCls = 'gold'; }
        else if (isElbowBatOnly) { bNote = 'DH専念で大暴れ'; bNoteCls = 'gold'; }
        else if (isBatInjury) { bNote = '故障離脱'; bNoteCls = 'bad'; }
        else if (options.specialKey === 'ohtani' && inMlb && isPeak) { bNote = 'MLB MVP!'; bNoteCls = 'gold'; }
        else if (isPeak && (hr >= 40 || avg >= 0.315)) { bNote = inMlb ? '本塁打王級' : 'タイトル獲得'; bNoteCls = 'gold'; }
        else if (inMlb) { bNote = 'MLB主力'; bNoteCls = 'mlb'; }
        else { bNote = '二刀流主軸'; }

        batSeasons.push({
          year: y, age: age, league: league, isReal: false,
          g: bg, ab: ab, h: h, avg: ab > 0 ? h / ab : 0,
          hr: hr, rbi: rbi, sb: sb, war: batWar, note: bNote, noteCls: bNoteCls
        });

        // --- 投手シーズン ---
        let pg = 0, ip = 0, er = 0, realEra = 0, so = 0, w = 0, l = 0, hld = 0, sv = 0, pitWar = 0;
        let pNote = '', pNoteCls = '';
        if (isElbowBatOnly || isLateBatFocus) {
          pNote = isElbowBatOnly ? '肘療養・登板なし' : '打者専念';
          pNoteCls = isElbowBatOnly ? 'bad' : 'muted';
        } else {
          if (isSp) {
            pg = isBatInjury ? GR.randInt(8, 14) : (isLast ? GR.randInt(6, 14) : (inMlb ? GR.randInt(20, 27) : GR.randInt(18, 24)));
            ip = Math.max(18, Math.round(pg * GR.rand(5.4, 6.4)));
          } else {
            pg = isBatInjury ? GR.randInt(16, 28) : (isLast ? GR.randInt(18, 30) : GR.randInt(38, 56));
            ip = Math.max(12, Math.round(pg * (isMr ? GR.rand(1.0, 1.35) : GR.rand(0.95, 1.15))));
          }
          const effEra = GR.clamp(baseEra * eraMult * (isPeak ? GR.rand(0.80, 0.92) : GR.rand(0.90, 1.14)), 1.35, 5.40);
          er = Math.max(0, Math.round((effEra * ip) / 9));
          realEra = (er * 9) / ip;
          so = Math.max(1, Math.round((baseK9 * (isPeak ? 1.07 : 1.0) * ip) / 9 * GR.rand(0.90, 1.10)));
          if (isSp) {
            const winRate = GR.clamp(0.75 - (realEra - 2.1) * 0.11, 0.25, 0.82);
            const dec = Math.round(pg * GR.rand(0.65, 0.84));
            w = Math.round(dec * winRate);
            l = Math.max(0, dec - w);
          } else if (isMr) {
            hld = Math.max(0, Math.round(pg * GR.clamp(0.62 - (realEra - 2.2) * 0.08, 0.15, 0.68)));
            w = GR.randInt(0, 4); l = GR.randInt(0, 3);
          } else {
            sv = Math.max(0, Math.round(pg * GR.clamp(0.72 - (realEra - 2.0) * 0.10, 0.15, 0.78)));
            w = GR.randInt(0, 3); l = GR.randInt(0, 3);
          }
          const lev = isSp ? 1.15 : (isMr ? 1.08 : 1.18);
          pitWar = Math.round(GR.clamp((((4.20 - realEra) / 9) * ip * lev) / 10.6, -1.5, 6.2) * 10) / 10;

          if (isLast) { pNote = retireReason; pNoteCls = 'retire'; }
          else if (y === mlbStart) { pNote = 'MLB移籍'; pNoteCls = 'mlb'; }
          else if (mlbEnd > 0 && y === mlbEnd + 1) { pNote = '日本球界復帰'; pNoteCls = 'gold'; }
          else if (isPeak && (realEra <= 2.30 || w >= 13)) { pNote = inMlb ? 'サイヤング級' : 'エース快投'; pNoteCls = 'gold'; }
          else if (inMlb) { pNote = 'MLB先発'; pNoteCls = 'mlb'; }
          else { pNote = '二刀流エース'; }
        }

        pitSeasons.push({
          year: y, age: age, league: league, isReal: false,
          g: pg, ip: ip, er: er, era: realEra,
          w: w, l: l, hld: hld, sv: sv, so: so, war: pitWar, note: pNote, noteCls: pNoteCls
        });
      }

      const batTotals = batSeasons.reduce((acc, s) => {
        acc.g += s.g; acc.ab += s.ab; acc.h += s.h;
        acc.hr += s.hr; acc.rbi += s.rbi; acc.sb += s.sb; acc.war += s.war;
        return acc;
      }, { g: 0, ab: 0, h: 0, hr: 0, rbi: 0, sb: 0, war: 0 });
      batTotals.avg = batTotals.ab > 0 ? batTotals.h / batTotals.ab : 0;
      batTotals.war = Math.round(batTotals.war * 10) / 10;

      const pitTotals = pitSeasons.reduce((acc, s) => {
        acc.g += s.g; acc.ip += s.ip; acc.er += s.er;
        acc.w += s.w; acc.l += s.l; acc.hld += s.hld; acc.sv += s.sv;
        acc.so += s.so; acc.war += s.war;
        return acc;
      }, { g: 0, ip: 0, er: 0, w: 0, l: 0, hld: 0, sv: 0, so: 0, war: 0 });
      pitTotals.era = pitTotals.ip > 0 ? (pitTotals.er * 9) / pitTotals.ip : 0;
      pitTotals.war = Math.round(pitTotals.war * 10) / 10;

      const combinedCareerWar = Math.round((batTotals.war + pitTotals.war) * 10) / 10;
      const pitSumPart = isSp
        ? (pitTotals.w + '勝' + pitTotals.l + '敗・防' + pitTotals.era.toFixed(2))
        : (isMr ? (pitTotals.hld + 'H・防' + pitTotals.era.toFixed(2)) : (pitTotals.sv + 'S・防' + pitTotals.era.toFixed(2)));

      return {
        isTwoWay: true,
        isPitcher: true,
        roleType: isSp ? 'sp' : (isMr ? 'mr' : 'rp'),
        totalYears: totalYears,
        retireReason: retireReason,
        injuredCount: injuredCount,
        seasons: pitSeasons,
        batSeasons: batSeasons,
        pitSeasons: pitSeasons,
        batTotals: batTotals,
        pitTotals: pitTotals,
        totals: {
          g: pitTotals.g, ip: pitTotals.ip, er: pitTotals.er, era: pitTotals.era,
          w: pitTotals.w, l: pitTotals.l, hld: pitTotals.hld, sv: pitTotals.sv,
          so: pitTotals.so, war: combinedCareerWar
        },
        summaryText: '通算' + batTotals.hr + 'HR・打率' + GR.formatAvg(batTotals.avg) + ' ＆ ' + pitSumPart
      };
    }

    // ===== 野手キャリア =====
    if (!isPitcherCareer) {
      const b1 = rep.batterObj;
      const y1Avg = b1 ? b1.metrics.avg : 0.220;
      const y1Hr  = b1 ? b1.stats.hr : 6;
      const y1Sb  = b1 ? b1.stats.sb : 4;
      const y1War = b1 ? b1.metrics.war : 0.0;

      // 1年目（実測そのまま）
      seasons.push({
        year: 1,
        age: 19,
        league: 'NPB',
        isReal: true,
        g: b1 ? 143 : 0,
        ab: b1 ? b1.stats.ab : 0,
        h: b1 ? b1.stats.h : 0,
        avg: b1 ? b1.metrics.avg : 0,
        hr: b1 ? b1.stats.hr : 0,
        rbi: b1 ? b1.stats.rbi : 0,
        sb: b1 ? b1.stats.sb : 0,
        war: b1 ? b1.metrics.war : 0,
        note: totalYears === 1
          ? retireReason
          : (rep.titles && rep.titles.length > 0 ? rep.titles[0] : (b1 ? '1年目実測' : '一軍ベンチ')),
        noteCls: totalYears === 1 ? 'bad' : (rep.titles && rep.titles.length > 0 ? 'gold' : 'real')
      });

      // 基準スキル（LEGEND > UNIQUE/S > A > B > C > D の推移性を厳守）
      const tierAvgCap = options.isLegend
        ? 0.332
        : (options.isSpecial || tier === 'S' ? 0.304 : (tier === 'A' ? 0.286 : (tier === 'B' ? 0.264 : (tier === 'C' ? 0.242 : 0.216))));
      const tierHrCap  = options.isLegend
        ? 45
        : (options.isSpecial || tier === 'S' ? 33 : (tier === 'A' ? 24 : (tier === 'B' ? 15 : (tier === 'C' ? 10 : 5))));
      const y1Weight = options.isLegend ? 0.10 : (options.isSpecial ? 0.18 : 0.40);
      const baseAvg = GR.clamp(y1Avg * y1Weight + tierAvgCap * (1 - y1Weight), 0.205, options.isLegend ? 0.345 : 0.320);
      const baseHr  = GR.clamp(y1Hr * y1Weight + tierHrCap * (1 - y1Weight), 2, options.isLegend ? 50 : 40);
      const baseSb  = GR.clamp(y1Sb * 0.6 + (options.isLegend ? 16 : (tier === 'S' || tier === 'A' ? 6 : 2)), 1, 35);

      let injuredCount = 0;
      let traded = false;

      for (let y = 2; y <= totalYears; y++) {
        const age = 18 + y;
        const isLast = y === totalYears;
        const inMlb = mlbStart > 0 && y >= mlbStart && y <= mlbEnd;
        const league = inMlb ? 'MLB' : 'NPB';

        // 年齢＆キャリア曲線の係数
        let curve = 1.0;
        if (y <= peakYear) {
          curve = 0.88 + 0.20 * (y / Math.max(1, peakYear));
        } else {
          const decayRate = (tier === 'S' || options.isSpecial) ? 0.032 : (tier === 'A' ? 0.042 : (tier === 'B' ? 0.065 : 0.11));
          curve = Math.max(0.58, 1.08 - (y - peakYear) * decayRate);
        }

        // 故障・スランプ判定
        const injChance = tier === 'C' ? 0.38 : (tier === 'D' ? 0.36 : (tier === 'B' ? 0.18 : 0.08));
        const isSevereInjury = (isLast && retireReason.includes('怪我')) || (Math.random() < injChance);
        const isSlump = !isSevereInjury && ((tier === 'D' && Math.random() < 0.55) || (tier === 'C' && Math.random() < 0.30) || (tier === 'B' && Math.random() < 0.22));
        const isPeakBreakout = !isSevereInjury && !isSlump && (y === peakYear || (Math.random() < (tier === 'S' || options.isSpecial ? 0.28 : (tier === 'A' ? 0.18 : 0.08))));

        let g;
        if (isSevereInjury) {
          injuredCount++;
          g = GR.randInt(12, 58);
        } else if (isSlump) {
          g = tier === 'D' ? GR.randInt(18, 65) : GR.randInt(62, 108);
        } else if (isLast && totalYears >= 5) {
          g = tier === 'S' || tier === 'A' ? GR.randInt(60, 102) : GR.randInt(25, 72);
        } else if (age >= 32 && curve < 0.84) {
          g = GR.randInt(55, 102);
        } else {
          g = inMlb ? GR.randInt(132, 158) : GR.randInt(118, 143);
        }

        const ab = Math.max(15, Math.round(g * GR.rand(3.1, 3.85)));
        const mlbPenalty = inMlb && !options.isSpecial ? 0.94 : 1.0;
        const yrMult = curve * mlbPenalty * (isPeakBreakout ? GR.rand(1.07, 1.15) : (isSlump ? GR.rand(0.78, 0.90) : GR.rand(0.93, 1.07)));

        const minAvg = g >= 100 ? 0.205 : 0.165;
        const avg = GR.clamp(baseAvg * yrMult + GR.rand(-0.016, 0.016), minAvg, 0.365);
        const h = Math.round(ab * avg);
        const hrScale = (g / 140) * yrMult;
        const hr = Math.max(0, Math.round(baseHr * hrScale * GR.rand(0.75, 1.28)));
        const rbi = Math.max(hr, Math.round(hr * GR.rand(2.0, 2.7) + (h - hr) * GR.rand(0.24, 0.38)));
        const sb = Math.max(0, Math.round(baseSb * (g / 140) * Math.max(0.25, 1.15 - (age - 22) * 0.05) * GR.rand(0.6, 1.3)));

        // 年度WAR推定（並1〜2、主力2.5〜4.2、一流/UNIQUE 3〜5.5、LEGEND 5.5〜8.5）
        const gScale = g / 140;
        const hrRate = hr / Math.max(0.2, gScale);
        const legendExtra = options.isLegend ? 1.15 : 0;
        const warBase = ((avg - 0.248) * 19 + (hrRate - 14) * 0.075 + (sb * 0.012)) * gScale + gScale * (1.05 + legendExtra);
        const warCap = options.isLegend ? 9.2 : 7.2;
        const war = Math.round(GR.clamp(warBase + (isPeakBreakout ? 0.45 : 0) - (isSevereInjury ? 0.45 : 0), -2.2, warCap) * 10) / 10;

        let note = '';
        let noteCls = '';
        if (isLast) {
          note = retireReason;
          noteCls = (tier === 'C' || tier === 'D') ? 'bad' : 'retire';
        } else if (y === mlbStart) {
          note = 'MLB移籍';
          noteCls = 'mlb';
        } else if (mlbEnd > 0 && y === mlbEnd + 1) {
          note = '日本球界復帰';
          noteCls = 'gold';
        } else if (options.specialKey === 'ohtani' && inMlb && isPeakBreakout) {
          note = 'MLB MVP!';
          noteCls = 'gold';
        } else if (isSevereInjury) {
          note = GR.pick(['故障離脱', '手術・長期離脱', 'ケガに泣く']);
          noteCls = 'bad';
        } else if (isPeakBreakout && (war >= 4.2 || hr >= 28 || avg >= 0.305)) {
          note = inMlb ? 'MLBオールスター' : GR.pick(['タイトル獲得', 'キャリアハイ', 'ベストナイン']);
          noteCls = 'gold';
        } else if (!traded && (tier === 'B' || tier === 'D') && y >= 3 && Math.random() < 0.32) {
          traded = true;
          note = 'トレード移籍';
          noteCls = 'muted';
        } else if (isSlump) {
          note = g < 55 ? '二軍暮らし' : '打撃不振';
          noteCls = 'bad';
        } else if (age >= 32 && curve < 0.82) {
          note = '衰え・代打中心';
          noteCls = 'muted';
        } else if (inMlb) {
          note = 'MLB主力';
          noteCls = 'mlb';
        } else {
          note = war >= 2.8 ? '一軍主力' : (war >= 1.0 ? 'レギュラー' : '一軍出場');
        }

        seasons.push({
          year: y, age: age, league: league, isReal: false,
          g: g, ab: ab, h: h, avg: ab > 0 ? h / ab : 0,
          hr: hr, rbi: rbi, sb: sb, war: war, note: note, noteCls: noteCls
        });
      }

      // 通算合算
      const tot = seasons.reduce((acc, s) => {
        acc.g += s.g; acc.ab += s.ab; acc.h += s.h;
        acc.hr += s.hr; acc.rbi += s.rbi; acc.sb += s.sb; acc.war += s.war;
        return acc;
      }, { g: 0, ab: 0, h: 0, hr: 0, rbi: 0, sb: 0, war: 0 });
      tot.avg = tot.ab > 0 ? tot.h / tot.ab : 0;
      tot.war = Math.round(tot.war * 10) / 10;

      return {
        isPitcher: false,
        roleType: 'batter',
        totalYears: totalYears,
        retireReason: retireReason,
        injuredCount: injuredCount,
        seasons: seasons,
        totals: tot,
        summaryText: tot.ab > 0
          ? ('通算' + tot.h + '安打・' + tot.hr + 'HR・打率' + GR.formatAvg(tot.avg))
          : '一軍出場なし'
      };
    }

    // ===== 投手キャリア =====
    const pt1 = rep.pitcherObj;
    const y1Era = pt1 ? pt1.metrics.era : 3.80;
    const y1So  = pt1 ? pt1.stats.so : 80;
    const y1War = pt1 ? pt1.metrics.war : 0.0;

    const isDualY1 = !!(rep.batterObj && rep.pitcherObj);
    const y1RealWar = isDualY1
      ? Math.round(GR.clamp(rep.combinedWar || ((rep.batterObj.metrics.war || 0) + (rep.pitcherObj.metrics.war || 0)), -2.5, 11.5) * 10) / 10
      : (pt1 ? pt1.metrics.war : 0);

    seasons.push({
      year: 1,
      age: 19,
      league: 'NPB',
      isReal: true,
      g: pt1 ? pt1.stats.g : 0,
      ip: pt1 ? pt1.metrics.ip : 0,
      er: pt1 ? pt1.stats.er : 0,
      era: pt1 ? pt1.metrics.era : 0,
      w: pt1 ? pt1.stats.w : 0,
      l: pt1 ? pt1.stats.l : 0,
      hld: pt1 ? (pt1.stats.hld || 0) : 0,
      sv: pt1 ? pt1.stats.sv : 0,
      so: pt1 ? pt1.stats.so : 0,
      war: y1RealWar,
      note: totalYears === 1
        ? retireReason
        : (rep.titles && rep.titles.length > 0
            ? rep.titles[0]
            : (isDualY1 ? '二刀流1年目' : (pt1 ? '1年目実測' : '一軍ベンチ'))),
      noteCls: totalYears === 1 ? 'bad' : (rep.titles && rep.titles.length > 0 ? 'gold' : 'real')
    });

    const tierEraTarget = options.isLegend
      ? 1.95
      : (options.isSpecial || tier === 'S' ? 2.35 : (tier === 'A' ? 2.75 : (tier === 'B' ? 3.45 : (tier === 'C' ? 4.10 : 4.90))));
    const y1PitWeight = options.isLegend ? 0.10 : (options.isSpecial ? 0.15 : 0.40);
    const baseEra = GR.clamp(y1Era * y1PitWeight + tierEraTarget * (1 - y1PitWeight), options.isLegend ? 1.65 : 1.95, 5.40);
    const baseK9 = pt1 && pt1.metrics.ip > 10 ? GR.clamp((y1So * 9) / pt1.metrics.ip, 5.5, 12.2) : 8.2;

    let injuredCount = 0;
    let traded = false;

    for (let y = 2; y <= totalYears; y++) {
      const age = 18 + y;
      const isLast = y === totalYears;
      const inMlb = mlbStart > 0 && y >= mlbStart && y <= mlbEnd;
      const league = inMlb ? 'MLB' : 'NPB';

      let eraMult = 1.0;
      if (y <= peakYear) {
        eraMult = 1.06 - 0.14 * (y / Math.max(1, peakYear));
      } else {
        const decay = (tier === 'S' || options.isSpecial) ? 0.045 : (tier === 'A' ? 0.055 : (tier === 'B' ? 0.08 : 0.13));
        eraMult = Math.min(1.65, 0.92 + (y - peakYear) * decay);
      }

      const injChance = tier === 'C' ? 0.42 : (tier === 'D' ? 0.38 : (tier === 'B' ? 0.20 : 0.09));
      const isSevereInjury = (isLast && retireReason.includes('怪我')) || (Math.random() < injChance);
      const isSlump = !isSevereInjury && ((tier === 'D' && Math.random() < 0.55) || (tier === 'C' && Math.random() < 0.30) || (tier === 'B' && Math.random() < 0.22));
      const isPeakBreakout = !isSevereInjury && !isSlump && (y === peakYear || (Math.random() < (tier === 'S' || options.isSpecial ? 0.28 : (tier === 'A' ? 0.18 : 0.08))));

      let g, ip;
      if (isSp) {
        if (isSevereInjury) { injuredCount++; g = GR.randInt(2, 11); ip = Math.round(g * GR.rand(4.5, 5.8)); }
        else if (isSlump) { g = GR.randInt(9, 19); ip = Math.round(g * GR.rand(4.8, 5.8)); }
        else if (isLast && totalYears >= 5) { g = GR.randInt(8, 18); ip = Math.round(g * GR.rand(4.8, 5.8)); }
        else { g = inMlb ? GR.randInt(26, 33) : GR.randInt(22, 28); ip = Math.round(g * GR.rand(5.8, 6.7)); }
      } else {
        if (isSevereInjury) { injuredCount++; g = GR.randInt(4, 18); ip = Math.round(g * GR.rand(0.9, 1.3)); }
        else if (isSlump) { g = GR.randInt(14, 34); ip = Math.round(g * GR.rand(0.9, 1.3)); }
        else if (isLast && totalYears >= 5) { g = GR.randInt(15, 36); ip = Math.round(g * GR.rand(0.9, 1.2)); }
        else { g = GR.randInt(45, 66); ip = Math.round(g * (isMr ? GR.rand(1.0, 1.45) : GR.rand(0.95, 1.15))); }
      }
      ip = Math.max(3, ip);

      const mlbAdj = inMlb && !options.isSpecial ? 1.12 : 1.0;
      const effEraRaw = baseEra * eraMult * mlbAdj * (isPeakBreakout ? GR.rand(0.76, 0.88) : (isSlump ? GR.rand(1.22, 1.48) : GR.rand(0.88, 1.14)));
      const era = GR.clamp(effEraRaw, 1.18, 7.80);
      const er = Math.max(0, Math.round((era * ip) / 9));
      const realEra = (er * 9) / ip;
      const so = Math.max(1, Math.round((baseK9 * (isPeakBreakout ? 1.08 : (isSlump ? 0.88 : 1.0)) * ip) / 9 * GR.rand(0.88, 1.12)));

      let w = 0, l = 0, hld = 0, sv = 0;
      if (isSp) {
        const winRate = GR.clamp(0.76 - (realEra - 2.0) * 0.12, 0.18, 0.82);
        const decisions = Math.round(g * GR.rand(0.65, 0.85));
        w = Math.round(decisions * winRate);
        l = Math.max(0, decisions - w);
      } else if (isMr) {
        hld = Math.max(0, Math.round(g * GR.clamp(0.64 - (realEra - 2.2) * 0.08, 0.10, 0.68)));
        w = GR.randInt(0, Math.min(5, Math.floor(g / 12)));
        l = GR.randInt(0, Math.min(5, Math.floor(g / 14)));
      } else {
        sv = Math.max(0, Math.round(g * GR.clamp(0.72 - (realEra - 2.0) * 0.10, 0.08, 0.78)));
        w = GR.randInt(0, Math.min(4, Math.floor(g / 15)));
        l = GR.randInt(0, Math.min(5, Math.floor(g / 12)));
      }

      const lev = isSp ? 1.18 : (isMr ? 1.10 : 1.22);
      const legendPitBonus = options.isLegend ? 1.45 * (g / 28) : 0;
      const warCapP = options.isLegend ? 8.8 : 7.0;
      const war = Math.round(GR.clamp((((4.25 - realEra) / 9) * ip * lev) / 10.2 + legendPitBonus, -2.5, warCapP) * 10) / 10;

      let note = '';
      let noteCls = '';
      if (isLast) {
        note = retireReason;
        noteCls = (tier === 'C' || tier === 'D') ? 'bad' : 'retire';
      } else if (y === mlbStart) {
        note = 'MLB移籍';
        noteCls = 'mlb';
      } else if (mlbEnd > 0 && y === mlbEnd + 1) {
        note = '日本球界復帰';
        noteCls = 'gold';
      } else if (options.specialKey === 'ohtani' && inMlb && isPeakBreakout) {
        note = 'MLB MVP!';
        noteCls = 'gold';
      } else if (isSevereInjury) {
        note = GR.pick(['肘・肩の故障', '手術・長期離脱', '故障離脱']);
        noteCls = 'bad';
      } else if (isPeakBreakout && (war >= 3.8 || realEra <= 2.25 || sv >= 35 || hld >= 32)) {
        note = inMlb ? 'MLBオールスター' : GR.pick(['タイトル獲得', 'キャリアハイ', '圧巻の快投']);
        noteCls = 'gold';
      } else if (!traded && (tier === 'B' || tier === 'D') && y >= 3 && Math.random() < 0.30) {
        traded = true;
        note = 'トレード移籍';
        noteCls = 'muted';
      } else if (isSlump) {
        note = g < 12 ? '二軍調整' : '制球難・不振';
        noteCls = 'bad';
      } else if (age >= 32 && eraMult > 1.18) {
        note = '球威低下・衰え';
        noteCls = 'muted';
      } else if (inMlb) {
        note = 'MLB主力';
        noteCls = 'mlb';
      } else {
        note = war >= 2.5 ? '投手陣の柱' : (war >= 0.8 ? '一軍定着' : '一軍登板');
      }

      seasons.push({
        year: y, age: age, league: league, isReal: false,
        g: g, ip: ip, er: er, era: realEra,
        w: w, l: l, hld: hld, sv: sv, so: so, war: war, note: note, noteCls: noteCls
      });
    }

    const tot = seasons.reduce((acc, s) => {
      acc.g += s.g; acc.ip += s.ip; acc.er += s.er;
      acc.w += s.w; acc.l += s.l; acc.hld += s.hld; acc.sv += s.sv;
      acc.so += s.so; acc.war += s.war;
      return acc;
    }, { g: 0, ip: 0, er: 0, w: 0, l: 0, hld: 0, sv: 0, so: 0, war: 0 });
    tot.era = tot.ip > 0 ? (tot.er * 9) / tot.ip : 0;
    tot.war = Math.round(tot.war * 10) / 10;

    const sumTxt = tot.ip <= 0
      ? '一軍登板なし'
      : (isSp
          ? ('通算' + tot.w + '勝' + tot.l + '敗・防御率' + tot.era.toFixed(2))
          : (isMr
              ? ('通算' + tot.hld + 'ホールド・防御率' + tot.era.toFixed(2))
              : ('通算' + tot.sv + 'セーブ・防御率' + tot.era.toFixed(2))));

    return {
      isPitcher: true,
      roleType: isSp ? 'sp' : (isMr ? 'mr' : 'rp'),
      totalYears: totalYears,
      retireReason: retireReason,
      injuredCount: injuredCount,
      seasons: seasons,
      totals: tot,
      summaryText: sumTxt
    };
  }

  GR.buildCareerEpilogue = function (seasonResult, cs) {
    if (!seasonResult || !seasonResult.myPlayerReport || !seasonResult.myPlayerReport.player) return null;
    const rep = seasonResult.myPlayerReport;
    const p = rep.player;
    const st = seasonResult.userStanding;
    const uTeam = seasonResult.userTeam;
    const csWon = cs && cs.status === 'champion';
    const csIntro = csWon
      ? '1年目のクライマックスシリーズを制覇した歓喜を胸に、'
      : '1年目CSでの悔しさを糧にさらなる進化を遂げ、';

    // 1. 有名選手の専用エピローグをチェック
    const specialKey = detectSpecialEpilogueKey(p);
    if (specialKey && SPECIAL_EPILOGUES[specialKey]) {
      const sp = SPECIAL_EPILOGUES[specialKey];
      const isLegendKey = specialKey === 'ohtani' || specialKey === 'babe_ruth';
      const careerData = simulateCareerSeasons(rep, isLegendKey ? 'S' : 'A', {
        isSpecial: true,
        isLegend: isLegendKey,
        specialKey: specialKey
      });
      return {
        isSpecial: true,
        tier: isLegendKey ? 'S' : 'A',
        tone: 'glory',
        player: p,
        epithet: sp.epithet,
        routeTag: sp.routeTag,
        careerSummary: sp.careerSummary,
        careerData: careerData,
        timeline: sp.timeline.map((t) => ({
          era: t.era,
          title: t.title,
          body: t.body.replace('{CS_INTRO}', csIntro)
        }))
      };
    }

    // 2. 通常・指定ネーム・自由ネーム別のダイナミックキャリア生成
    // 大谷・ルース → 高確率で伝説級(S: 上記SPECIALで確定)
    // その他指定ネーム(UNIQUE) → 高確率で一流(A)〜伝説(S)
    // 自由な名前 → 高確率でイマイチ〜普通(B/C/D)、上振れで一流・稀に伝説
    const isUniqueNamed = p.talentRarity === 'unique' || !!(GR.detectUniqueProfile && GR.detectUniqueProfile(p.name));
    const titlesCnt = (rep.titles || []).length;
    const isPit = !!rep.pitcherObj || (p.role === 'pitcher' && !p.twoWay);
    const isMr = rep.pitcherObj && rep.pitcherObj.assignedSlot === 'MR';
    const isRp = rep.pitcherObj && rep.pitcherObj.assignedSlot === 'RP';
    const isTwo = !!p.twoWay;
    const year1War = typeof rep.combinedWar === 'number'
      ? rep.combinedWar
      : (rep.batterObj
          ? (rep.batterObj.metrics.war || 0)
          : (rep.pitcherObj ? (rep.pitcherObj.metrics.war || 0) : -1.0));
    const perfScore = year1War + titlesCnt * 1.4 + (isTwo ? 1.5 : 0);

    // 成績帯×ネーム区分別の確率分布 [S(伝説), A(一流), B(普通), C(ほろ苦・故障), D(イマイチ・早期引退)]
    let probs;
    if (isUniqueNamed) {
      // 指定ネーム選手（専用ストーリー以外の62名）：高確率で一流(A)以上に！
      if (perfScore >= 5.5) {
        probs = [0.24, 0.62, 0.11, 0.03, 0.00];
      } else if (perfScore >= 2.5) {
        probs = [0.14, 0.64, 0.17, 0.05, 0.00];
      } else {
        probs = [0.08, 0.56, 0.26, 0.09, 0.01];
      }
    } else {
      // 自由な名前の選手：高確率でイマイチ〜普通(B/C/D)、伝説(S)は約1〜1.5%の超希少枠に
      if (perfScore >= 5.5) {
        probs = [0.07, 0.36, 0.38, 0.14, 0.05];
      } else if (perfScore >= 3.2) {
        probs = [0.025, 0.235, 0.40, 0.24, 0.10];
      } else if (perfScore >= 1.4) {
        probs = [0.01, 0.12, 0.36, 0.32, 0.19];
      } else {
        probs = [0.004, 0.066, 0.23, 0.36, 0.34];
      }
    }

    const roll = Math.random();
    let acc = 0;
    const tierKeys = ['S', 'A', 'B', 'C', 'D'];
    let tier = 'D';
    for (let i = 0; i < tierKeys.length; i++) {
      acc += probs[i];
      if (roll < acc) { tier = tierKeys[i]; break; }
    }

    // 年度別キャリア成績を先に生成し、通算成績・現役年数をストーリーと100%一致させる！
    const careerData = simulateCareerSeasons(rep, tier, { isSpecial: false });
    const years = careerData.totalYears;
    const totalStat = careerData.summaryText;

    if (tier === 'S') {
      const mlbTitles = isTwo
        ? 'MLB MVP＆オールスター常連'
        : (isPit ? (isRp ? 'MLBセーブ王＆WS制覇' : 'サイ・ヤング賞争い＆MLB最多勝級') : 'MLBオールスター＆シルバースラッガー');
      return {
        isSpecial: false,
        tier: 'S',
        tone: 'glory',
        player: p,
        epithet: '海を渡った球界の至宝',
        routeTag: 'CAREER ROUTE — メジャー挑戦＆殿堂入り',
        careerSummary: [
          { k: '現役年数', v: years + '年（日米）' },
          { k: '日米通算', v: totalStat },
          { k: '通算WAR', v: GR.formatWar(careerData.totals.war) },
          { k: '最終称号', v: '野球殿堂＆永久欠番' }
        ],
        careerData: careerData,
        timeline: [
          {
            era: '2〜6年目',
            title: uTeam.name + 'の黄金時代を築く絶対的主役',
            body: csIntro + '翌年以降もリーグ屈指の成績を残し続け、複数回のタイトル＆MVPを獲得。' + uTeam.name + 'の黄金期を牽引したのち、世界の頂点を目指してポスティングでのMLB挑戦を決断した。'
          },
          {
            era: 'MLB挑戦',
            title: '世界最高峰の舞台で躍動！',
            body: '海を渡ったメジャーリーグでも持ち前の才能が炸裂し、' + mlbTitles + 'と全米のファンを魅了。国際大会でも侍ジャパンの中心として世界一に貢献した。'
          },
          {
            era: '晩年・殿堂',
            title: '古巣への凱旋と涙の引退セレモニー',
            body: '現役晩年に古巣' + uTeam.name + 'へ復帰し、満員のスタンドで有終の美を飾る。' + totalStat + '（通算WAR ' + GR.formatWar(careerData.totals.war) + '）の金字塔を刻んで引退し、背番号は永久欠番・野球殿堂入りを果たした。'
          }
        ]
      };
    }

    if (tier === 'A') {
      return {
        isSpecial: false,
        tier: 'A',
        tone: 'success',
        player: p,
        epithet: '球団の顔・誇り高きフランチャイズスター',
        routeTag: 'CAREER ROUTE — 球団の象徴・名選手',
        careerSummary: [
          { k: '現役年数', v: years + '年' },
          { k: '生涯通算', v: totalStat },
          { k: '通算WAR', v: GR.formatWar(careerData.totals.war) },
          { k: '最終称号', v: '球団史上の名選手' }
        ],
        careerData: careerData,
        timeline: [
          {
            era: '2〜6年目',
            title: 'チームの柱として一軍に完全定着',
            body: csIntro + '着実に実力を伸ばして' + uTeam.name + 'の中軸・主力へと成長。オールスター常連となり、ここ一番の勝負強さで何度もチームを勝利へ導いた。'
          },
          {
            era: '全盛期',
            title: 'タイトル争い＆ファンの記憶に刻む活躍',
            body: 'キャリアハイのシーズンには圧巻の数字を叩き出し、生涯' + totalStat + '（通算WAR ' + GR.formatWar(careerData.totals.war) + '）を積み上げた。愛着あるチームで戦い抜き、球団の顔となった。'
          },
          {
            era: '引退後',
            title: '満員のスタンドに見送られた花道',
            body: years + '年間のプロ生活を全うし、涙と拍手に包まれてユニフォームを脱いだ。引退後は球団の指導者として、次世代の主力育成に情熱を注いでいる。'
          }
        ]
      };
    }

    if (tier === 'B') {
      return {
        isSpecial: false,
        tier: 'B',
        tone: 'normal',
        player: p,
        epithet: '浮き沈みを戦い抜いた実戦派',
        routeTag: 'CAREER ROUTE — 酸いも甘いも噛み分けた現役',
        careerSummary: [
          { k: '現役年数', v: years + '年' },
          { k: '生涯通算', v: totalStat },
          { k: '通算WAR', v: GR.formatWar(careerData.totals.war) },
          { k: '引退理由', v: careerData.retireReason }
        ],
        careerData: careerData,
        timeline: [
          {
            era: '序盤〜中盤',
            title: '激しいポジション争いと浮き沈み',
            body: csIntro + 'レギュラーの座を巡る熾烈な競争に身を投じた。好調な年もあれば不振や故障に苦しむ季節もあり、一軍の厳しさを身をもって味わう日々が続いた。'
          },
          {
            era: '転機',
            title: '役割を変えて掴んだいぶし銀の輝き',
            body: '中堅に差し掛かり起用法の転換や環境の変化を経験するも、腐らず己の役割を全う。' + totalStat + 'を積み上げ、ここ一番で頼れる仕事人としてファンの記憶に残った。'
          },
          {
            era: '引退後',
            title: '派手さはなくとも、確かな足跡',
            body: years + '年目の秋、' + careerData.retireReason + '。超一流の栄誉には一歩届かなかったが、プロの世界で生き抜いた経験は確かな財産となり、引退後は現場を支える指導者へ転身した。'
          }
        ]
      };
    }

    if (tier === 'C') {
      return {
        isSpecial: false,
        tier: 'C',
        tone: 'bittersweet',
        player: p,
        epithet: '「もし怪我がなければ…」未完の大器',
        routeTag: 'CAREER ROUTE — ほろ苦い未完のロマン',
        careerSummary: [
          { k: '現役年数', v: years + '年' },
          { k: '生涯通算', v: totalStat },
          { k: '通算WAR', v: GR.formatWar(careerData.totals.war) },
          { k: '引退理由', v: careerData.retireReason }
        ],
        careerData: careerData,
        timeline: [
          {
            era: '2〜3年目',
            title: 'ドラフト1位の重圧と突然の故障',
            body: csIntro + 'さらなる飛躍を期待された矢先、大きな故障とフォームの迷いに襲われた。リハビリの孤独な日々が続き、一軍と二軍を行き来するもどかしい季節を過ごす。'
          },
          {
            era: '中盤',
            title: '一瞬だけ見せた確かな輝き',
            body: '復帰を果たした時期には確かな才能の片鱗を見せ、「ついに覚醒か」とスタンドを沸かせた。だが本来のポテンシャルを完全開花させきる前に、再び体力の限界が近づいていく。'
          },
          {
            era: '引退・その後',
            title: '惜しまれつつ脱いだユニフォーム',
            body: years + '年目の秋、' + totalStat + 'の記録を残し' + careerData.retireReason + '。思い描いた栄光には届かなかったが、懸命に白球を追った姿は今もファンの胸に残り、裏方として球団を支えている。'
          }
        ]
      };
    }

    // tier D（ほろ苦い・プロの厳しい現実 — 1〜2年の超早期引退も含む！）
    if (years <= 2) {
      return {
        isSpecial: false,
        tier: 'D',
        tone: 'bittersweet',
        player: p,
        epithet: '儚く散ったドラフト1位',
        routeTag: 'CAREER ROUTE — わずか' + years + '年のほろ苦いプロ人生',
        careerSummary: [
          { k: '現役年数', v: 'わずか' + years + '年' },
          { k: '生涯通算', v: totalStat },
          { k: '通算WAR', v: GR.formatWar(careerData.totals.war) },
          { k: '引退理由', v: careerData.retireReason }
        ],
        careerData: careerData,
        timeline: [
          {
            era: '1年目オフ',
            title: '暗転した未来・突然の試練',
            body: csIntro + 'さらなる飛躍を誓った直後、選手生命を脅かす深刻な故障と厳しい現実が立ちはだかった。思い通りに動かない身体と焦りに苛まれる苦しい日々が続く。'
          },
          {
            era: years + '年目',
            title: 'あまりに早すぎた幕引き',
            body: '懸命のリハビリと再起の努力も実らず、わずか' + years + '年目で' + careerData.retireReason + '。生涯記録は' + totalStat + 'にとどまった。'
          },
          {
            era: 'その後',
            title: 'それでも消えない一軍の記憶',
            body: '「あまりに短いプロ生活だった。でもドラフト1位で呼ばれ、満員の球場で戦ったあの1年だけは一生の誇りだ」と語り、静かに第二の人生へ歩み出した。'
          }
        ]
      };
    }

    return {
      isSpecial: false,
      tier: 'D',
      tone: 'bittersweet',
      player: p,
      epithet: 'プロの壁に挑み続けた背番号',
      routeTag: 'CAREER ROUTE — ほろ苦いプロ野球の現実',
      careerSummary: [
        { k: '現役年数', v: years + '年' },
        { k: '生涯通算', v: totalStat },
        { k: '通算WAR', v: GR.formatWar(careerData.totals.war) },
        { k: '引退理由', v: careerData.retireReason }
      ],
      careerData: careerData,
      timeline: [
        {
          era: '2年目',
          title: '越えられなかったプロの厚い壁',
          body: csIntro + '1年目の課題を克服しようと夜間練習に明け暮れたが、相手球団の徹底研究とドラ1という肩書きの重圧に苦しみ、二軍での暮らしが次第に長引いていった。'
        },
        {
          era: '3〜' + years + '年目',
          title: 'もがき続けた再起への挑戦',
          body: 'フォーム改造や環境の変化で活路を探り、控えやリリーフの一角として必死に一軍にしがみついた。それでもドラフト当日に思い描いた主役の座には手が届かなかった。'
        },
        {
          era: '引退・その後',
          title: '静かな幕引き、それでも忘れぬ歓声',
          body: years + '年目の秋、' + totalStat + 'で' + careerData.retireReason + '。「プロは甘くなかった。でも、あの一軍の歓声だけは一生の宝物だ」と語り、今は子どもたちに野球を教えている。'
        }
      ]
    };
  };
})(window);
