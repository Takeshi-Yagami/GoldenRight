// GoldenRight 成長ルーレットエンジン（可変クール数・SP盤面改造・熱気FEVER・ダブルアップ）
(function (global) {
  'use strict';

  const GR = (global.GR = global.GR || {});

  const MAX_CAP = 200; // 神域GOD(185+)も狙える大幅拡張上限！

  // スコアブック調カラー
  const COLORS = {
    jackpot: '#B5892A', // 真鍮ゴールド
    great:   '#B83228', // 縫い目レッド
    good:    '#153B2B', // 球場グリーン
    mid:     '#2D5A47', // ミディアムグリーン
    neutral: '#6C685F', // 落ち着いたグレー
    bad:     '#33302C'  // 墨色（ハズレ）
  };

  function addTrait(player, traitId) {
    if (!player.traits.includes(traitId)) {
      player.traits.push(traitId);
      return true;
    }
    return false;
  }

  function pickNewTrait(player, pool) {
    const avail = pool.filter((t) => !player.traits.includes(t));
    if (avail.length === 0) return null;
    return GR.pick(avail);
  }

  // 成長性（S:×1.45, A:×1.25, B:×1.00, C:×0.82）をプラス成長へ反映（SSR量産を抑えるため係数0.78）
  function scaleDelta(player, d) {
    if (d <= 0) return d;
    const g = GR.getGrowthInfo(player.growth);
    return Math.max(1, Math.round(d * g.mult * 0.78));
  }

  function boostBatter(p, dMeet, dPower, dSpeed, dField, cap) {
    const g = GR.getGrowthInfo(p.growth);
    // すでに高ステータスでもキャップで止まりにくいよう大幅に天井を拡張
    const c = Math.min(MAX_CAP, (cap || 120) + 28 + g.capBonus);
    p.meet = Math.round(GR.clamp(p.meet + scaleDelta(p, dMeet), 25, Math.max(p.meet, c)));
    p.power = Math.round(GR.clamp(p.power + scaleDelta(p, dPower), 25, Math.max(p.power, c)));
    p.speed = Math.round(GR.clamp(p.speed + scaleDelta(p, dSpeed), 25, Math.max(p.speed, c)));
    p.field = Math.round(GR.clamp(p.field + scaleDelta(p, dField), 25, Math.max(p.field, c)));
  }

  function boostPitcher(p, dStuff, dCtrl, dBreak, cap) {
    const g = GR.getGrowthInfo(p.growth);
    const c = Math.min(MAX_CAP, (cap || 120) + 28 + g.capBonus);
    p.stuff = Math.round(GR.clamp(p.stuff + scaleDelta(p, dStuff), 25, Math.max(p.stuff, c)));
    p.control = Math.round(GR.clamp(p.control + scaleDelta(p, dCtrl), 25, Math.max(p.control, c)));
    p.breakBall = Math.round(GR.clamp(p.breakBall + scaleDelta(p, dBreak), 25, Math.max(p.breakBall, c)));
  }

  GR.snapshotRoster = function (roster) {
    return roster.map((p) => Object.assign({}, p, {
      tags: p.tags.slice(),
      traits: p.traits.slice(),
      subPos: (p.subPos || []).slice()
    }));
  };

  GR.restoreRoster = function (roster, snap) {
    for (let i = 0; i < roster.length; i++) {
      const s = snap[i];
      Object.assign(roster[i], s);
      roster[i].tags = s.tags.slice();
      roster[i].traits = s.traits.slice();
      roster[i].subPos = (s.subPos || []).slice();
    }
  };

  GR.diffRoster = function (beforeSnap, afterRoster) {
    const diffs = [];
    for (let i = 0; i < afterRoster.length; i++) {
      const b = beforeSnap[i];
      const a = afterRoster[i];
      const parts = [];
      if (a.meet !== b.meet) parts.push('ミ' + fmtDelta(a.meet - b.meet));
      if (a.power !== b.power) parts.push('パ' + fmtDelta(a.power - b.power));
      if (a.speed !== b.speed) parts.push('走' + fmtDelta(a.speed - b.speed));
      if (a.field !== b.field) parts.push('守' + fmtDelta(a.field - b.field));
      if (a.stuff !== b.stuff) parts.push('威' + fmtDelta(a.stuff - b.stuff));
      if (a.control !== b.control) parts.push('制' + fmtDelta(a.control - b.control));
      if (a.breakBall !== b.breakBall) parts.push('変' + fmtDelta(a.breakBall - b.breakBall));
      const newTraits = a.traits.filter((t) => !b.traits.includes(t));
      const lostTraits = b.traits.filter((t) => !a.traits.includes(t));
      newTraits.forEach((tid) => {
        if (GR.TRAITS[tid]) parts.push('+' + GR.TRAITS[tid].name);
      });
      lostTraits.forEach((tid) => {
        if (GR.TRAITS[tid]) parts.push('解消:' + GR.TRAITS[tid].name);
      });
      const newTags = a.tags.filter((t) => !b.tags.includes(t));
      newTags.forEach((tag) => {
        if (GR.TAGS[tag]) parts.push('タグ+' + GR.TAGS[tag].short);
      });

      const oldGrade = GR.getPlayerGrade(b);
      const newGrade = GR.getPlayerGrade(a);
      const gradeUp = newGrade.tier > oldGrade.tier ? (oldGrade.code + '→' + newGrade.code) : null;

      if (parts.length > 0 || gradeUp) {
        diffs.push({
          playerId: a.id,
          name: a.name,
          posLabel: a.posLabel,
          isPitcher: a.role === 'pitcher',
          changes: parts.join(' / '),
          gradeUp: gradeUp,
          ovrDelta: GR.playerOverall(a) - GR.playerOverall(b)
        });
      }
    }
    diffs.sort((x, y) => Math.abs(y.ovrDelta) - Math.abs(x.ovrDelta));
    return diffs;
  };

  function fmtDelta(d) {
    return (d > 0 ? '+' : '') + d;
  }

  // =========================================================
  // クールごとの特訓メニュー（3択）を生成
  // 5クール基準で1クールあたりの上昇を緻密に配分
  // =========================================================
  GR.generateCampMenus = function (roster, turn, totalTurns) {
    const isFinal = turn === totalTurns;
    const syn = GR.evaluateSynergies(roster);
    const topTag = syn.progress[0] || { tagId: 'SLUGGER', tagName: '長打砲', count: 0 };
    const hasRedTraits = roster.some((p) => p.traits.some((t) => GR.TRAITS[t] && GR.TRAITS[t].type === 'red'));

    // 最終クールはクライマックス専用の3択！
    if (isFinal) {
      return [
        {
          id: 'final_awaken',
          title: '1名指名・限界突破ルーレット',
          desc: '推し選手1人に全精力を注ぐ最終勝負。大当たりで上限突破＆金特の怪物が誕生！',
          badge: '怪物誕生',
          risk: true,
          needsTarget: true,
          buildSegments: (target) => buildSingleAwakenSegments(target, true)
        },
        {
          id: 'final_team',
          title: '総決起・黄金打線ルーレット',
          desc: '全選手を底上げ＋誰か1名に金特チャンス。優勝を盤石にしたい時に',
          badge: '全体覚醒',
          risk: false,
          needsTarget: false,
          buildSegments: () => buildTeamRallySegments()
        },
        {
          id: 'final_synergy',
          title: '「' + topTag.tagName + '」極限共鳴ルーレット',
          desc: '最多タグ（' + topTag.count + '名）を限界突破させ、シナジーを極める',
          badge: 'シナジー極',
          risk: false,
          needsTarget: false,
          buildSegments: () => buildSynergySegments(topTag, true)
        }
      ];
    }

    // 通常クール（第1〜N-1クール）：多彩なメニュープールから毎ターンバランスよく3択を選出
    const pool = [
      {
        id: 'batting_camp',
        title: '強打・打撃特訓',
        desc: '野手全員のミート・パワーを一括強化。青特習得チャンスあり',
        badge: '野手一括',
        risk: false,
        needsTarget: false,
        buildSegments: () => [
          {
            id: 'bc_jp', label: '打撃開眼', shortLabel: '大当たり', tier: 'jackpot', weight: 14, color: COLORS.jackpot,
            apply: (team, m) => {
              const batters = team.filter((p) => p.role === 'batter' || p.twoWay);
              batters.forEach((p) => boostBatter(p, Math.round(5 * m), Math.round(7 * m), 1, 0, 106));
              if (batters.length > 0) {
                const star = GR.pick(batters);
                const tr = pickNewTrait(star, GR.BLUE_BATTER_TRAITS);
                if (tr) addTrait(star, tr);
              }
              return { headline: '打線全体が完全に開眼！', spGain: 1 };
            }
          },
          {
            id: 'bc_gr', label: '柵越え特訓', shortLabel: 'パワーUP', tier: 'great', weight: 20, color: COLORS.great,
            apply: (team, m) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, Math.round(2 * m), Math.round(6 * m), 0, 0, 103));
              return { headline: 'スタンド中段へ弾丸ライナー連発！', spGain: 0 };
            }
          },
          {
            id: 'bc_gd', label: '広角打ち込み', shortLabel: 'ミートUP', tier: 'good', weight: 22, color: COLORS.good,
            apply: (team, m) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, Math.round(5 * m), Math.round(2 * m), 1, 0, 101));
              return { headline: 'バットコントロールが格段に向上！', spGain: 0 };
            }
          },
          {
            id: 'bc_mid', label: '順調仕上げ', shortLabel: '堅実UP', tier: 'mid', weight: 22, color: COLORS.mid,
            apply: (team, m) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, Math.round(3 * m), Math.round(3 * m), 1, 0, 99));
              return { headline: '手堅く打撃力を底上げした', spGain: 0 };
            }
          },
          {
            id: 'bc_nt', label: '軽め素振り', shortLabel: '小UP+SP', tier: 'neutral', weight: 13, color: COLORS.neutral,
            apply: (team, m) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, Math.round(2 * m), Math.round(1 * m), 0, 0, 99));
              return { headline: '余力を残しつつ作戦SPを+1確保！', spGain: 1 };
            }
          },
          {
            id: 'bc_bd', label: '雨天中止', shortLabel: '空振り', tier: 'bad', weight: 9, color: COLORS.bad,
            apply: (team) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, 0, 1, 0, 0, 99));
              return { headline: '悪天候で室内調整のみに…（SP+1補償）', spGain: 1 };
            }
          }
        ]
      },
      {
        id: 'speed_def_camp',
        title: '走守・機動力特訓',
        desc: '野手全員の走力・守備を大幅強化。失点抑止と盗塁増に直結',
        badge: '走守一括',
        risk: false,
        needsTarget: false,
        buildSegments: () => [
          {
            id: 'sd_jp', label: '鉄壁韋駄天', shortLabel: '大当たり', tier: 'jackpot', weight: 15, color: COLORS.jackpot,
            apply: (team, m) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, Math.round(3 * m), 0, Math.round(7 * m), Math.round(7 * m), 106));
              team.filter((p) => p.role === 'pitcher').forEach((p) => boostPitcher(p, 1, Math.round(3 * m), 1, 102));
              return { headline: '走攻守の連動が完璧に噛み合った！', spGain: 1 };
            }
          },
          {
            id: 'sd_gr', label: '走塁革命', shortLabel: '走力爆増', tier: 'great', weight: 21, color: COLORS.great,
            apply: (team, m) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, Math.round(2 * m), 0, Math.round(7 * m), Math.round(3 * m), 103));
              return { headline: '次の塁を陥れる機動力が完成！', spGain: 0 };
            }
          },
          {
            id: 'sd_gd', label: '千本ノック', shortLabel: '鉄壁UP', tier: 'good', weight: 23, color: COLORS.good,
            apply: (team, m) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, 1, 0, Math.round(2 * m), Math.round(7 * m), 102));
              return { headline: '鉄壁の守備陣が仕上がった！', spGain: 0 };
            }
          },
          {
            id: 'sd_mid', label: '連係プレー', shortLabel: '堅実UP', tier: 'mid', weight: 21, color: COLORS.mid,
            apply: (team, m) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, 1, 1, Math.round(4 * m), Math.round(4 * m), 99));
              return { headline: '堅実な連係プレーを確認した', spGain: 0 };
            }
          },
          {
            id: 'sd_nt', label: 'サイン確認', shortLabel: '小UP+SP', tier: 'neutral', weight: 12, color: COLORS.neutral,
            apply: (team) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, 1, 0, 2, 2, 99));
              return { headline: '綿密な作戦確認でSPを+1獲得！', spGain: 1 };
            }
          },
          {
            id: 'sd_bd', label: '張り切り過', shortLabel: '疲労', tier: 'bad', weight: 8, color: COLORS.bad,
            apply: (team) => {
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, 0, 0, 1, 1, 99));
              return { headline: 'やや疲労が溜まった（SP+1補償）', spGain: 1 };
            }
          }
        ]
      },
      {
        id: 'pitching_camp',
        title: '投手王国・魔球合宿',
        desc: 'エース＆守護神を集中強化（捕手の守備も底上げ）',
        badge: '投手強化',
        risk: false,
        needsTarget: false,
        buildSegments: () => [
          {
            id: 'pc_jp', label: '無双バッテリー', shortLabel: '大当たり', tier: 'jackpot', weight: 15, color: COLORS.jackpot,
            apply: (team, m) => {
              const pitchers = team.filter((p) => p.role === 'pitcher' || p.twoWay);
              pitchers.forEach((p) => {
                boostPitcher(p, Math.round(8 * m), Math.round(7 * m), Math.round(8 * m), 112);
                const tr = pickNewTrait(p, GR.BLUE_PITCHER_TRAITS);
                if (tr) addTrait(p, tr);
              });
              team.filter((p) => p.mainPos === 'C').forEach((c) => boostBatter(c, 2, 1, 0, Math.round(7 * m), 103));
              return { headline: '投手陣が球界屈指の仕上がりに！', spGain: 1 };
            }
          },
          {
            id: 'pc_gr', label: '剛球開眼', shortLabel: '球威爆増', tier: 'great', weight: 21, color: COLORS.great,
            apply: (team, m) => {
              team.filter((p) => p.role === 'pitcher').forEach((p) => boostPitcher(p, Math.round(8 * m), Math.round(4 * m), Math.round(5 * m), 107));
              return { headline: 'キャッチャーミットが爆音を響かせる！', spGain: 0 };
            }
          },
          {
            id: 'pc_gd', label: '魔球習得', shortLabel: '変化UP', tier: 'good', weight: 22, color: COLORS.good,
            apply: (team, m) => {
              team.filter((p) => p.role === 'pitcher').forEach((p) => boostPitcher(p, Math.round(4 * m), Math.round(5 * m), Math.round(8 * m), 105));
              return { headline: '決め球のキレが鋭さを増した！', spGain: 0 };
            }
          },
          {
            id: 'pc_mid', label: '投げ込み', shortLabel: '安定UP', tier: 'mid', weight: 22, color: COLORS.mid,
            apply: (team, m) => {
              team.filter((p) => p.role === 'pitcher').forEach((p) => boostPitcher(p, Math.round(4 * m), Math.round(5 * m), Math.round(4 * m), 101));
              return { headline: '安定した制球力で試合を作れる', spGain: 0 };
            }
          },
          {
            id: 'pc_nt', label: '配球研究', shortLabel: '小UP+SP', tier: 'neutral', weight: 12, color: COLORS.neutral,
            apply: (team) => {
              team.filter((p) => p.role === 'pitcher').forEach((p) => boostPitcher(p, 2, 3, 2, 100));
              return { headline: 'データ分析が進みSPを+1獲得！', spGain: 1 };
            }
          },
          {
            id: 'pc_bd', label: 'フォーム迷子', shortLabel: '停滞', tier: 'bad', weight: 8, color: COLORS.bad,
            apply: (team) => {
              team.filter((p) => p.role === 'pitcher').forEach((p) => boostPitcher(p, 1, -1, 1, 99));
              return { headline: 'バランス調整に苦戦（SP+1補償）', spGain: 1 };
            }
          }
        ]
      },
      {
        id: 'single_focus',
        title: '1名指名・秘密特訓',
        desc: '選んだ1名だけを徹底指導！将来の「ぶっ壊れ」を育てる布石に',
        badge: '1点集中',
        risk: false,
        needsTarget: true,
        buildSegments: (target) => buildSingleAwakenSegments(target, false)
      },
      {
        id: 'forbidden_mod',
        title: '禁断の魔改造ラボ',
        desc: '大当たりで上限突破＆金特獲得！ただしハズレは赤特・能力ダウンの危険あり',
        badge: 'ハイリスク',
        risk: true,
        needsTarget: false,
        buildSegments: () => [
          {
            id: 'fm_jp', label: 'リミッター解除', shortLabel: '金特・突破', tier: 'jackpot', weight: 15, color: COLORS.jackpot,
            apply: (team, m) => {
              const ace = team.slice().sort((a, b) => GR.playerOverall(b) - GR.playerOverall(a))[0];
              const d = Math.round(11 * m);
              if (ace.role === 'batter') boostBatter(ace, d, d + 3, 5, 3, MAX_CAP);
              else boostPitcher(ace, d + 2, d, d + 2, MAX_CAP);
              ace.awakened = true;
              const gtr = pickNewTrait(ace, ace.role === 'batter' ? GR.GOLD_BATTER_TRAITS : GR.GOLD_PITCHER_TRAITS);
              if (gtr) addTrait(ace, gtr);
              team.forEach((p) => {
                if (p.id === ace.id) return;
                if (p.role === 'batter') boostBatter(p, Math.round(3 * m), Math.round(3 * m), 1, 1, 105);
                else boostPitcher(p, Math.round(3 * m), Math.round(3 * m), Math.round(3 * m), 105);
              });
              return { headline: ace.name + 'のリミッターが完全に外れた！！', spGain: 1 };
            }
          },
          {
            id: 'fm_gr', label: '攻撃極振り', shortLabel: '火力爆増', tier: 'great', weight: 21, color: COLORS.great,
            apply: (team, m) => {
              const d = Math.round(9 * m);
              team.filter((p) => p.role === 'batter').forEach((p) => boostBatter(p, Math.round(4 * m), d, 0, -3, 114));
              team.filter((p) => p.role === 'pitcher').forEach((p) => boostPitcher(p, d, -2, Math.round(4 * m), 114));
              return { headline: '守りを削って破壊力を極限まで引き上げた！', spGain: 0 };
            }
          },
          {
            id: 'fm_gd', label: '特能ランダム', shortLabel: '金特or青特', tier: 'good', weight: 19, color: COLORS.good,
            apply: (team, m) => {
              const target = GR.pick(team);
              const isGold = Math.random() < 0.55;
              const pool = isGold
                ? (target.role === 'batter' ? GR.GOLD_BATTER_TRAITS : GR.GOLD_PITCHER_TRAITS)
                : (target.role === 'batter' ? GR.BLUE_BATTER_TRAITS : GR.BLUE_PITCHER_TRAITS);
              const tr = pickNewTrait(target, pool);
              if (tr) addTrait(target, tr);
              const d = Math.round(6 * m);
              if (target.role === 'batter') boostBatter(target, d, d, 3, 2, 112);
              else boostPitcher(target, d, d, d, 112);
              return { headline: target.name + 'の潜在能力が突如開花！', spGain: 0 };
            }
          },
          {
            id: 'fm_mid', label: '無難に着地', shortLabel: '全員+3', tier: 'mid', weight: 13, color: COLORS.mid,
            apply: (team, m) => {
              const d = Math.round(3 * m);
              team.forEach((p) => {
                if (p.role === 'batter') boostBatter(p, d, d, 2, 2, 102);
                else boostPitcher(p, d, d, d, 102);
              });
              return { headline: '副作用なしで無事に強化完了', spGain: 0 };
            }
          },
          {
            id: 'fm_bd1', label: '副作用・赤特', shortLabel: '赤特リスク', tier: 'bad', weight: 17, color: COLORS.bad,
            apply: (team) => {
              const victims = GR.shuffle(team).slice(0, 2);
              victims.forEach((p) => {
                const rtr = pickNewTrait(p, p.role === 'batter' ? GR.RED_BATTER_TRAITS : GR.RED_PITCHER_TRAITS);
                if (rtr) addTrait(p, rtr);
                if (p.role === 'batter') boostBatter(p, -2, 4, 0, 0, 105);
                else boostPitcher(p, 4, -4, 0, 105);
              });
              return { headline: '魔改造の副作用で赤特が発生…（SP+1補償）', spGain: 1 };
            }
          },
          {
            id: 'fm_bd2', label: '過負荷ダウン', shortLabel: '大ハズレ', tier: 'bad', weight: 15, color: COLORS.bad,
            apply: (team) => {
              team.forEach((p) => {
                if (p.role === 'batter') boostBatter(p, -3, -2, -2, -2, 100);
                else boostPitcher(p, -2, -3, -2, 100);
              });
              return { headline: '負荷が高すぎて全体コンディション低下…（SP+2補償）', spGain: 2 };
            }
          }
        ]
      },
      {
        id: 'synergy_camp',
        title: '「' + topTag.tagName + '」シナジー合宿',
        desc: '最多タグ（現在' + topTag.count + '名）の選手を集中的に強化＆タグ追加チャンス',
        badge: 'シナジー',
        risk: false,
        needsTarget: false,
        buildSegments: () => buildSynergySegments(topTag, false)
      }
    ];

    // 赤特があるときは「名医・弱点克服クリニック」を候補に混ぜる
    if (hasRedTraits) {
      pool.push({
        id: 'clinic_camp',
        title: '名医・弱点克服キャンプ',
        desc: '赤特を完全治療しつつチーム全体を底上げ。作戦SPも稼ぎやすい',
        badge: '治療＆SP',
        risk: false,
        needsTarget: false,
        buildSegments: () => [
          {
            id: 'cl_jp', label: '完全治癒＆覚醒', shortLabel: '全治＆UP', tier: 'jackpot', weight: 20, color: COLORS.jackpot,
            apply: (team, m) => {
              team.forEach((p) => {
                p.traits = p.traits.filter((tid) => !GR.TRAITS[tid] || GR.TRAITS[tid].type !== 'red');
                if (p.role === 'batter') boostBatter(p, Math.round(5 * m), Math.round(5 * m), 3, 3, 105);
                else boostPitcher(p, Math.round(5 * m), Math.round(5 * m), Math.round(5 * m), 105);
              });
              return { headline: 'すべての赤特を完全浄化し全員好調！', spGain: 1 };
            }
          },
          {
            id: 'cl_gr', label: '赤特解消', shortLabel: '赤特治療', tier: 'great', weight: 32, color: COLORS.great,
            apply: (team, m) => {
              team.forEach((p) => {
                p.traits = p.traits.filter((tid) => !GR.TRAITS[tid] || GR.TRAITS[tid].type !== 'red');
                if (p.role === 'batter') boostBatter(p, Math.round(3 * m), Math.round(3 * m), 2, 2, 102);
                else boostPitcher(p, Math.round(3 * m), Math.round(3 * m), Math.round(3 * m), 102);
              });
              return { headline: 'チームの懸念材料（赤特）をすべて一掃！', spGain: 0 };
            }
          },
          {
            id: 'cl_gd', label: '休養＆作戦会議', shortLabel: 'UP＋SP2', tier: 'good', weight: 28, color: COLORS.good,
            apply: (team) => {
              team.forEach((p) => {
                if (p.role === 'batter') boostBatter(p, 2, 2, 2, 2, 100);
                else boostPitcher(p, 2, 3, 2, 100);
              });
              return { headline: '心身リフレッシュ＆作戦SPを+2獲得！', spGain: 2 };
            }
          },
          {
            id: 'cl_nt', label: '軽い調整', shortLabel: '小UP+SP', tier: 'neutral', weight: 20, color: COLORS.neutral,
            apply: (team) => {
              team.forEach((p) => {
                if (p.role === 'batter') boostBatter(p, 1, 1, 1, 1, 100);
                else boostPitcher(p, 1, 1, 1, 100);
              });
              return { headline: '無理せず調整しSPを+1確保', spGain: 1 };
            }
          }
        ]
      });
    }

    // 毎ターン「個人特訓or魔改造」が最低1つは混ざるようバランスよく3択を抽出
    const highImpact = pool.filter((x) => x.id === 'single_focus' || x.id === 'forbidden_mod');
    const others = GR.shuffle(pool.filter((x) => x.id !== 'single_focus' && x.id !== 'forbidden_mod'));
    const chosen = [others[0], others[1], GR.pick(highImpact)];
    return chosen;
  };

  function buildSynergySegments(topTag, isFinal) {
    const scale = isFinal ? 1.35 : 1.0;
    const cap = isFinal ? 116 : 106;
    return [
      {
        id: 'sy_jp', label: '極意会得', shortLabel: '超共鳴', tier: 'jackpot', weight: 16, color: COLORS.jackpot,
        apply: (team, m) => {
          const targets = team.filter((p) => p.tags.includes(topTag.tagId));
          const d = Math.round(7 * scale * m);
          targets.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, d, d, Math.round(5 * m), Math.round(4 * m), cap);
            else boostPitcher(p, d + 1, d, d + 1, cap);
          });
          if (isFinal && targets.length > 0) {
            const star = GR.pick(targets);
            const gtr = pickNewTrait(star, star.role === 'batter' ? GR.GOLD_BATTER_TRAITS : GR.GOLD_PITCHER_TRAITS);
            if (gtr) addTrait(star, gtr);
            star.awakened = true;
          }
          return { headline: '「' + topTag.tagName + '」派閥が圧倒的共鳴！', spGain: 1 };
        }
      },
      {
        id: 'sy_gr', label: '合宿大成功', shortLabel: '対象大UP', tier: 'great', weight: 24, color: COLORS.great,
        apply: (team, m) => {
          const targets = team.filter((p) => p.tags.includes(topTag.tagId));
          const d = Math.round(5 * scale * m);
          targets.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, d, d, Math.round(3 * m), Math.round(3 * m), cap - 3);
            else boostPitcher(p, d + 1, d, d + 1, cap - 3);
          });
          return { headline: '「' + topTag.tagName + '」メンバーが一斉強化！', spGain: 0 };
        }
      },
      {
        id: 'sy_gd', label: 'タグ覚醒', shortLabel: 'タグ追加', tier: 'good', weight: 22, color: COLORS.good,
        apply: (team, m) => {
          const nonTag = team.filter((p) => !p.tags.includes(topTag.tagId));
          const picked = nonTag.length > 0 ? GR.pick(nonTag) : GR.pick(team);
          if (!picked.tags.includes(topTag.tagId)) picked.tags.push(topTag.tagId);
          const d = Math.round(5 * scale * m);
          if (picked.role === 'batter') boostBatter(picked, d, d, 3, 3, cap - 2);
          else boostPitcher(picked, d, d, d, cap - 2);
          return { headline: picked.name + 'が「' + topTag.tagName + '」に目覚めた！', spGain: 0 };
        }
      },
      {
        id: 'sy_mid', label: '波及効果', shortLabel: '全員+3', tier: 'mid', weight: 20, color: COLORS.mid,
        apply: (team, m) => {
          const d = Math.round(3 * scale * m);
          team.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, d, d, 2, 2, 102);
            else boostPitcher(p, d, d, d, 102);
          });
          return { headline: '合宿の熱気がチーム全体に波及！', spGain: 0 };
        }
      },
      {
        id: 'sy_nt', label: '基礎練習', shortLabel: '小UP+SP', tier: 'neutral', weight: 12, color: COLORS.neutral,
        apply: (team) => {
          team.filter((p) => p.tags.includes(topTag.tagId)).forEach((p) => {
            if (p.role === 'batter') boostBatter(p, 2, 2, 1, 1, 100);
            else boostPitcher(p, 3, 2, 3, 100);
          });
          return { headline: '着実な強化＆SPを+1確保', spGain: 1 };
        }
      },
      {
        id: 'sy_bd', label: '空回り', shortLabel: '空振り', tier: 'bad', weight: 6, color: COLORS.bad,
        apply: (team) => {
          team.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, 1, 0, 0, 1, 99);
            else boostPitcher(p, 1, 1, 0, 99);
          });
          return { headline: '少し空回り気味…（SP+1補償）', spGain: 1 };
        }
      }
    ];
  }

  function buildSingleAwakenSegments(targetPlayer, isFinal) {
    const scale = isFinal ? 1.32 : 0.85;
    const maxCap = isFinal ? MAX_CAP : 114;
    return [
      {
        id: 'sa_jp', label: isFinal ? '伝説の怪物誕生' : '超覚醒', shortLabel: isFinal ? '伝説覚醒' : '超覚醒', tier: 'jackpot', weight: 16, color: COLORS.jackpot,
        apply: (team, m) => {
          const p = team.find((x) => x.id === targetPlayer.id) || team[0];
          p.awakened = true;
          p.traits = p.traits.filter((tid) => !GR.TRAITS[tid] || GR.TRAITS[tid].type !== 'red');
          const gPool = p.role === 'batter' ? GR.GOLD_BATTER_TRAITS : GR.GOLD_PITCHER_TRAITS;
          const g1 = pickNewTrait(p, gPool);
          if (g1) addTrait(p, g1);
          if (isFinal && Math.random() < 0.45) {
            const g2 = pickNewTrait(p, gPool);
            if (g2) addTrait(p, g2);
          }
          if (p.role === 'batter') {
            boostBatter(p, Math.round(16 * scale * m), Math.round(19 * scale * m), Math.round(10 * scale * m), Math.round(6 * m), maxCap);
          } else {
            boostPitcher(p, Math.round(18 * scale * m), Math.round(15 * scale * m), Math.round(18 * scale * m), maxCap);
          }
          return { headline: p.name + 'が異次元の怪物へと覚醒！！', spGain: 1 };
        }
      },
      {
        id: 'sa_gr', label: '主力昇華', shortLabel: '大幅UP', tier: 'great', weight: 24, color: COLORS.great,
        apply: (team, m) => {
          const p = team.find((x) => x.id === targetPlayer.id) || team[0];
          if (isFinal) {
            p.awakened = true;
            const gtr = pickNewTrait(p, p.role === 'batter' ? GR.GOLD_BATTER_TRAITS : GR.GOLD_PITCHER_TRAITS);
            if (gtr) addTrait(p, gtr);
          } else {
            const btr = pickNewTrait(p, p.role === 'batter' ? GR.BLUE_BATTER_TRAITS : GR.BLUE_PITCHER_TRAITS);
            if (btr) addTrait(p, btr);
          }
          if (p.role === 'batter') {
            boostBatter(p, Math.round(11 * scale * m), Math.round(13 * scale * m), Math.round(7 * m), Math.round(4 * m), maxCap - 4);
          } else {
            boostPitcher(p, Math.round(12 * scale * m), Math.round(10 * scale * m), Math.round(12 * scale * m), maxCap - 4);
          }
          return { headline: p.name + 'が一気に球界屈指の実力へ！', spGain: 0 };
        }
      },
      {
        id: 'sa_gd', label: '特能開眼', shortLabel: '強化+青特', tier: 'good', weight: 25, color: COLORS.good,
        apply: (team, m) => {
          const p = team.find((x) => x.id === targetPlayer.id) || team[0];
          const btr = pickNewTrait(p, p.role === 'batter' ? GR.BLUE_BATTER_TRAITS : GR.BLUE_PITCHER_TRAITS);
          if (btr) addTrait(p, btr);
          if (p.role === 'batter') boostBatter(p, Math.round(7 * scale * m), Math.round(8 * scale * m), Math.round(5 * m), Math.round(3 * m), 108);
          else boostPitcher(p, Math.round(8 * scale * m), Math.round(7 * scale * m), Math.round(8 * scale * m), 108);
          return { headline: p.name + 'が新たな武器を手に入れた！', spGain: 0 };
        }
      },
      {
        id: 'sa_mid', label: '順調強化', shortLabel: '堅実UP', tier: 'mid', weight: 21, color: COLORS.mid,
        apply: (team, m) => {
          const p = team.find((x) => x.id === targetPlayer.id) || team[0];
          if (p.role === 'batter') boostBatter(p, Math.round(5 * scale * m), Math.round(6 * scale * m), 3, 2, 104);
          else boostPitcher(p, Math.round(6 * scale * m), Math.round(5 * scale * m), Math.round(6 * scale * m), 104);
          return { headline: p.name + 'が着実に能力を伸ばした', spGain: 0 };
        }
      },
      {
        id: 'sa_bd', label: '力み過ぎ', shortLabel: '空回り', tier: 'bad', weight: 14, color: COLORS.bad,
        apply: (team) => {
          const p = team.find((x) => x.id === targetPlayer.id) || team[0];
          if (p.role === 'batter') boostBatter(p, 1, 2, 0, 0, 102);
          else boostPitcher(p, 2, -1, 1, 102);
          return { headline: p.name + 'は気合が空回り…（SP+1補償）', spGain: 1 };
        }
      }
    ];
  }

  function buildTeamRallySegments() {
    return [
      {
        id: 'tr_jp', label: '黄金時代の幕開け', shortLabel: '全員覚醒', tier: 'jackpot', weight: 17, color: COLORS.jackpot,
        apply: (team, m) => {
          const d = Math.round(8 * m);
          team.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, d, d, Math.round(5 * m), Math.round(5 * m), 112);
            else boostPitcher(p, d + 1, d, d + 1, 112);
          });
          const hero = GR.pick(team);
          const gtr = pickNewTrait(hero, hero.role === 'batter' ? GR.GOLD_BATTER_TRAITS : GR.GOLD_PITCHER_TRAITS);
          if (gtr) addTrait(hero, gtr);
          hero.awakened = true;
          return { headline: 'チーム全員が最高潮！' + hero.name + 'も覚醒！', spGain: 0 };
        }
      },
      {
        id: 'tr_gr', label: '結束の爆発', shortLabel: '全体大UP', tier: 'great', weight: 25, color: COLORS.great,
        apply: (team, m) => {
          const d = Math.round(6 * m);
          team.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, d, d, 4, 4, 107);
            else boostPitcher(p, d, d, d, 107);
          });
          return { headline: 'チーム一丸の結束力が大爆発！', spGain: 0 };
        }
      },
      {
        id: 'tr_gd', label: '赤特浄化＆UP', shortLabel: '弱点克服', tier: 'good', weight: 24, color: COLORS.good,
        apply: (team, m) => {
          const d = Math.round(4 * m);
          team.forEach((p) => {
            p.traits = p.traits.filter((tid) => !GR.TRAITS[tid] || GR.TRAITS[tid].type !== 'red');
            if (p.role === 'batter') boostBatter(p, d, d, 3, 3, 104);
            else boostPitcher(p, d, d + 1, d, 104);
          });
          return { headline: '弱点を完全に一掃して開幕へ！', spGain: 0 };
        }
      },
      {
        id: 'tr_mid', label: '準備万端', shortLabel: '全員+3', tier: 'mid', weight: 22, color: COLORS.mid,
        apply: (team, m) => {
          const d = Math.round(3 * m);
          team.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, d, d, 2, 2, 102);
            else boostPitcher(p, d, d, d, 102);
          });
          return { headline: '万全の状態でシーズンへ挑む', spGain: 0 };
        }
      },
      {
        id: 'tr_nt', label: '微調整', shortLabel: '小UP', tier: 'neutral', weight: 12, color: COLORS.neutral,
        apply: (team) => {
          team.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, 2, 2, 1, 1, 100);
            else boostPitcher(p, 2, 2, 2, 100);
          });
          return { headline: '軽めの最終確認を終えた', spGain: 0 };
        }
      }
    ];
  }

  // =========================================================
  // 盤面リアルタイム改造アクション（作戦SPを消費して自由にいじれる！）
  // =========================================================
  GR.BOARD_ACTIONS = [
    { id: 'widen',  name: '当たり拡大', cost: 1, desc: '上位2枠の確率面積を+45%広げる' },
    { id: 'amp',    name: '効果増幅',   cost: 1, desc: '全マスの能力上昇倍率を+35%' },
    { id: 'erase',  name: 'ハズレ封印', cost: 1, desc: '最悪のマス1つを「堅実UP」に書換' },
    { id: 'gambit', name: '背水の賭け', cost: 0, desc: '大ハズレを1枠増やす代わりにSP+2＆大当たり倍率UP' }
  ];

  GR.prepareBoard = function (rawSegments, isFever) {
    const segs = rawSegments.map((s) => Object.assign({}, s, { effectMult: 1 }));
    if (isFever) {
      // FEVER状態：ハズレ全消去＆大当たり枠拡大＆全体1.35倍！
      for (let i = 0; i < segs.length; i++) {
        segs[i].effectMult = 1.35;
        if (segs[i].tier === 'bad' || segs[i].tier === 'neutral') {
          segs[i] = {
            id: 'fever_good_' + i,
            label: 'FEVER堅実UP',
            shortLabel: 'FEVER+4',
            tier: 'good',
            weight: segs[i].weight,
            color: COLORS.good,
            effectMult: 1.35,
            apply: (team, m) => {
              const d = Math.round(3.5 * m);
              team.forEach((p) => {
                if (p.role === 'batter') boostBatter(p, d, d, 2, 2, 106);
                else boostPitcher(p, d, d, d, 106);
              });
              return { headline: 'FEVERの勢いで全員が大きく成長！', spGain: 0 };
            }
          };
        } else if (segs[i].tier === 'jackpot') {
          segs[i].weight = Math.round(segs[i].weight * 1.35);
        }
      }
    }
    return segs;
  };

  GR.applyBoardAction = function (segments, actionId) {
    const cloned = segments.map((s) => Object.assign({}, s));
    let spDelta = 0;
    let message = '';

    if (actionId === 'widen') {
      spDelta = -1;
      cloned.forEach((s) => {
        if (s.tier === 'jackpot' || s.tier === 'great') {
          s.weight = Math.round(s.weight * 1.45);
        }
      });
      message = '上位マスの面積を拡大！';
    } else if (actionId === 'amp') {
      spDelta = -1;
      cloned.forEach((s) => {
        s.effectMult = Math.min(2.6, (s.effectMult || 1) + 0.35);
      });
      message = '盤面の強化倍率を+35%増幅！';
    } else if (actionId === 'erase') {
      spDelta = -1;
      let idx = -1;
      for (let i = cloned.length - 1; i >= 0; i--) {
        if (cloned[i].tier === 'bad') { idx = i; break; }
      }
      if (idx === -1) {
        for (let i = cloned.length - 1; i >= 0; i--) {
          if (cloned[i].tier === 'neutral') { idx = i; break; }
        }
      }
      if (idx === -1) return null; // 消せるハズレがない
      cloned[idx] = {
        id: 'mod_sealed_' + Date.now(),
        label: '封印済：堅実UP',
        shortLabel: '堅実UP',
        tier: 'good',
        weight: cloned[idx].weight,
        color: COLORS.good,
        effectMult: cloned[idx].effectMult || 1,
        apply: (team, m) => {
          const d = Math.round(4 * m);
          team.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, d, d, 2, 2, 105);
            else boostPitcher(p, d, d, d, 105);
          });
          return { headline: '封印改修が的中！全員が堅実に成長', spGain: 0 };
        }
      };
      message = '最悪のマスを封印し堅実UPへ書換！';
    } else if (actionId === 'gambit') {
      // ハズレを追加して SP+2 ＆ 大当たりを強化
      spDelta = 2;
      cloned.forEach((s) => {
        if (s.tier === 'jackpot') {
          s.effectMult = Math.min(2.8, (s.effectMult || 1) + 0.5);
        }
      });
      cloned.push({
        id: 'gambit_curse_' + Date.now(),
        label: '背水の代償',
        shortLabel: '大惨事',
        tier: 'bad',
        weight: 22,
        color: '#221E1C',
        effectMult: 1,
        apply: (team) => {
          const victim = GR.pick(team);
          const rtr = pickNewTrait(victim, victim.role === 'batter' ? GR.RED_BATTER_TRAITS : GR.RED_PITCHER_TRAITS);
          if (rtr) addTrait(victim, rtr);
          team.forEach((p) => {
            if (p.role === 'batter') boostBatter(p, -2, -2, -1, -1, 100);
            else boostPitcher(p, -2, -2, -2, 100);
          });
          return { headline: '背水の賭けが裏目に…代償を払った', spGain: 0 };
        }
      });
      message = '大惨事マスを追加！SP+2＆大当たり超強化！';
    }

    return { segments: cloned, spDelta: spDelta, message: message };
  };

  // ダブルアップ挑戦（成功55%：もう1回同効果を重ねがけ＋金特チャンス ／ 失敗45%：今回の上昇分没収）
  GR.executeDoubleUp = function (roster, beforeSnap, segment) {
    const success = Math.random() < 0.55;
    if (success) {
      segment.apply(roster, Math.max(0.85, (segment.effectMult || 1) * 0.9));
      // 35%でさらに誰か1名に金特ボーナス
      let bonusMsg = '効果2倍の大成功！！';
      if (Math.random() < 0.35) {
        const star = roster.slice().sort((a, b) => GR.playerOverall(b) - GR.playerOverall(a))[0];
        const gtr = pickNewTrait(star, star.role === 'batter' ? GR.GOLD_BATTER_TRAITS : GR.GOLD_PITCHER_TRAITS);
        if (gtr) {
          addTrait(star, gtr);
          bonusMsg = '大成功！さらに' + star.name + 'が金特「' + GR.TRAITS[gtr].name + '」を会得！';
        }
      }
      return { success: true, headline: bonusMsg };
    } else {
      GR.restoreRoster(roster, beforeSnap);
      return { success: false, headline: '欲張りすぎた…今回の特訓成果がすべて霧散！' };
    }
  };

  // 重み付きランダム抽選
  GR.rollSegmentIndex = function (segments) {
    const total = segments.reduce((sum, s) => sum + s.weight, 0);
    let r = Math.random() * total;
    for (let i = 0; i < segments.length; i++) {
      r -= segments[i].weight;
      if (r <= 0) return i;
    }
    return segments.length - 1;
  };
})(window);
