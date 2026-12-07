// GoldenRight マイ選手：才能リセマラ＆小1〜高3「各ステータス伸び値スロット」育成ロジック
(function (global) {
  'use strict';

  const GR = (global.GR = global.GR || {});

  // ポジション選択肢（全12ポジション：野手9＋先発・中継ぎ・抑え）
  GR.CREATE_POSITIONS = GR.PLAYER_POSITIONS.map((s) => ({
    id: s.id,
    label: s.label,
    name: s.name,
    role: s.role
  }));

  // 小1〜高3の全12学年定義
  GR.GRADES_TIMELINE = [
    { year: 1,  grade: '小1', age: 7,  era: 'elem', eraName: '少年野球時代', title: '野球との出会い' },
    { year: 2,  grade: '小2', age: 8,  era: 'elem', eraName: '少年野球時代', title: 'はじめての試合' },
    { year: 3,  grade: '小3', age: 9,  era: 'elem', eraName: '少年野球時代', title: '基礎を磨く日々' },
    { year: 4,  grade: '小4', age: 10, era: 'elem', eraName: '少年野球時代', title: 'レギュラー奪取' },
    { year: 5,  grade: '小5', age: 11, era: 'elem', eraName: '少年野球時代', title: '地区大会の主役' },
    { year: 6,  grade: '小6', age: 12, era: 'elem', eraName: '少年野球時代', title: 'リトル全国大会' },
    { year: 7,  grade: '中1', age: 13, era: 'jr',   eraName: '中学・シニア時代', title: '硬式球への挑戦' },
    { year: 8,  grade: '中2', age: 14, era: 'jr',   eraName: '中学・シニア時代', title: '成長期の覚醒' },
    { year: 9,  grade: '中3', age: 15, era: 'jr',   eraName: '中学・シニア時代', title: '全国中学選手権' },
    { year: 10, grade: '高1', age: 16, era: 'high', eraName: '高校野球・甲子園', title: '名門校デビュー' },
    { year: 11, grade: '高2', age: 17, era: 'high', eraName: '高校野球・甲子園', title: 'スカウト注目の夏' },
    { year: 12, grade: '高3', age: 18, era: 'high', eraName: '高校野球・甲子園', title: '運命の甲子園・最終夏' }
  ];

  // =========================================================
  // 特別な名前の選手（大谷翔平・ベーブ・ルースの2名限定）
  // =========================================================
  const LEGEND_PROFILES = [
    {
      keys: ['大谷翔平', 'おおたにしょうへい', 'オオタニショウヘイ', '大谷', 'shoheiohtani', 'ohtani'],
      talentName: '伝説の二刀流（ユニコーン）',
      rarity: 'legend',
      rarityLabel: 'LEGEND',
      banner: '投打ともに規格外！100年に一人の「二刀流」が宿っている…！',
      twoWay: true,
      growth: 'S',
      slotMult: 1.26,
      capBonus: 18,
      jersey: '17',
      tags: ['SLUGGER', 'PITCHING'],
      initTraits: ['ARCHIST', 'MAGIC_BALL'],
      initBonus: { meet: 10, power: 14, speed: 9, field: 7, stuff: 14, control: 9, breakBall: 13 }
    },
    {
      keys: ['ベーブ・ルース', 'ベーブルース', 'べーぶるーす', 'baberuth', 'ルース'],
      talentName: '伝説の二刀流（野球の神様）',
      rarity: 'legend',
      rarityLabel: 'LEGEND',
      banner: '歴史を塗り替える規格外の「二刀流スラッガー」が降臨…！',
      twoWay: true,
      growth: 'S',
      slotMult: 1.26,
      capBonus: 18,
      jersey: '3',
      tags: ['SLUGGER', 'PITCHING'],
      initTraits: ['ARCHIST', 'INTIMIDATE'],
      initBonus: { meet: 12, power: 16, speed: 5, field: 5, stuff: 12, control: 9, breakBall: 10 }
    }
  ];

  function normalizeName(str) {
    return String(str || '').replace(/[\s　・･\-\.．=＝]/g, '').toLowerCase();
  }

  GR.detectLegendProfile = function (name) {
    const norm = normalizeName(name);
    if (!norm) return null;
    for (let i = 0; i < LEGEND_PROFILES.length; i++) {
      const lp = LEGEND_PROFILES[i];
      for (let j = 0; j < lp.keys.length; j++) {
        if (norm === normalizeName(lp.keys[j])) return lp;
      }
    }
    return null;
  };

  // =========================================================
  // 有名選手のユニーク才能（ステータス上昇なし・フレーバー＆特徴タグ＆背番号）
  // =========================================================
  const UNIQUE_PLAYER_PROFILES = [
    // --- NPB 現役・近年のスター野手 ---
    {
      id: 'yamada_tetsuto',
      keys: ['山田哲人', 'やまだてつと', 'ヤマダテツト', 'tetsutoyamada'],
      talentName: 'トリプルスリーの申し子',
      desc: '打率・本塁打・盗塁のすべてを高次元で狙う万能のスーパースター。',
      tags: ['SLUGGER', 'SPEED'],
      jersey: '1'
    },
    {
      id: 'murakami_munetaka',
      keys: ['村上宗隆', 'むらかみむねたか', 'ムラカミムネタカ', 'munetakamurakami', '村神様'],
      talentName: '村神様のアーチ',
      desc: '令和最年少三冠王を彷彿とさせる、規格外の飛距離を誇る若き大砲。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '55'
    },
    {
      id: 'yanagita_yuki',
      keys: ['柳田悠岐', 'やなぎたゆうき', 'ヤナギタユウキ', 'yukiyanagita', 'ギータ'],
      talentName: 'フルスイングの怪物',
      desc: '規格外のフルスイングと俊足を併せ持つ、記憶にも記録にも残る超人。',
      tags: ['SLUGGER', 'SPEED'],
      jersey: '9'
    },
    {
      id: 'sakamoto_hayato',
      keys: ['坂本勇人', 'さかもとはやと', 'サカモトハヤト', 'hayatosakamoto'],
      talentName: '華麗なる遊撃の指揮官',
      desc: '巧みな内角捌きと広い守備範囲で長年チームを牽引する名ショート。',
      tags: ['CONTACT', 'DEFENSE'],
      jersey: '6'
    },
    {
      id: 'suzuki_seiya',
      keys: ['鈴木誠也', 'すずきせいや', 'スズキセイヤ', 'seiyasuzuki'],
      talentName: '神ってる打撃センス',
      desc: '勝負どころで放つ劇的な一撃と走攻守の完成度が光るスラッガー。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '51'
    },
    {
      id: 'yoshida_masataka',
      keys: ['吉田正尚', 'よしだまさたか', 'ヨシダマサタカ', 'masatakayoshida'],
      talentName: 'マッチョマンの極意',
      desc: '空振り知らずの選球眼と力強いフルスイングを両立する安打の職人。',
      tags: ['CONTACT', 'SLUGGER'],
      jersey: '7'
    },
    {
      id: 'okamoto_kazuma',
      keys: ['岡本和真', 'おかもとかずま', 'オカモトカズマ', 'kazumaokamoto'],
      talentName: '若大将の弾道',
      desc: '重圧を跳ね除け毎年アーチを量産する、勝負強い主砲の風格。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '25'
    },
    {
      id: 'kondo_kensuke',
      keys: ['近藤健介', 'こんどうけんすけ', 'コンドウケンスケ', 'kensukekondo'],
      talentName: '球界最高峰の選球眼',
      desc: '驚異の出塁率と卓越したバットコントロールを誇る希代のヒットメーカー。',
      tags: ['CONTACT'],
      jersey: '3'
    },
    {
      id: 'chikamoto_koji',
      keys: ['近本光司', 'ちかもとこうじ', 'チカモトコウジ', 'kojichikamoto'],
      talentName: '虎の韋駄天リードオフ',
      desc: '盗塁王常連のスピードと広い中堅守備で攻撃の起点となる切り込み隊長。',
      tags: ['SPEED', 'CONTACT'],
      jersey: '5'
    },
    {
      id: 'shuto_ukyo',
      keys: ['周東佑京', 'しゅうとううきょう', 'シュウトウウキョウ', 'ukyoshuto'],
      talentName: '異次元のスピードスター',
      desc: '一塁から一気にホームを陥れる、球界最速クラスの韋駄天。',
      tags: ['SPEED'],
      jersey: '23'
    },
    {
      id: 'genda_sosuke',
      keys: ['源田壮亮', 'げんだそうすけ', 'ゲンダソウスケ', 'sosukegenda'],
      talentName: 'たまらん遊撃守備',
      desc: '異次元のグラブ捌きと球際の強さで安打を奪い取る鉄壁のショート。',
      tags: ['DEFENSE', 'SPEED'],
      jersey: '6'
    },
    {
      id: 'kikuchi_ryosuke',
      keys: ['菊池涼介', 'きくちりょうすけ', 'キクチリョウスケ', 'ryosukekikuchi'],
      talentName: '異次元の赤忍者',
      desc: '常識外の守備範囲とアクロバティックな送球で投手を救う名二塁手。',
      tags: ['DEFENSE'],
      jersey: '33'
    },
    {
      id: 'maki_shugo',
      keys: ['牧秀悟', 'まきしゅうご', 'マキシュウゴ', 'shugomaki'],
      talentName: 'デスターシャの主砲',
      desc: '広角に長打を打ち分け、勝負強さと明るさで打線を鼓舞する二塁手。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '2'
    },
    {
      id: 'mori_tomoya',
      keys: ['森友哉', 'もりともや', 'モリトモヤ', 'tomoyamori'],
      talentName: '強打の司令塔',
      desc: '豪快なフルスイングで首位打者も狙える、打てるキャッチャー。',
      tags: ['CONTACT', 'SLUGGER'],
      jersey: '4'
    },
    {
      id: 'kai_takuya',
      keys: ['甲斐拓也', 'かいたくや', 'カイタクヤ', 'takuyakai'],
      talentName: '甲斐キャノン',
      desc: '電光石火の強肩スローイングで走者の企みを封じる扇の要。',
      tags: ['DEFENSE'],
      jersey: '19'
    },
    {
      id: 'sato_teruaki',
      keys: ['佐藤輝明', 'さとうてるあき', 'サトウテルアキ', 'teruakisato', 'サトテル'],
      talentName: '規格外の左の大砲',
      desc: '軽々とスタンド上段へ運ぶ天性のパワーを秘めたスラッガー。',
      tags: ['SLUGGER'],
      jersey: '8'
    },
    {
      id: 'mannami_chusei',
      keys: ['万波中正', 'まんなみちゅうせい', 'マンナミチュウセイ', 'chuseimannami'],
      talentName: 'レーザービームの大砲',
      desc: '規格外の強肩送球と豪快な一発で球場を沸かせる外野手。',
      tags: ['SLUGGER', 'DEFENSE'],
      jersey: '66'
    },
    {
      id: 'yamakawa_hotaka',
      keys: ['山川穂高', 'やまかわほたか', 'ヤマカワホタカ', 'hotakayamakawa'],
      talentName: 'どすこいアーチスト',
      desc: '高々と舞い上がる特大放物線で本塁打王を狙う生粋のパワーヒッター。',
      tags: ['SLUGGER'],
      jersey: '25'
    },
    {
      id: 'nakata_sho',
      keys: ['中田翔', 'なかたしょう', 'ナカタショウ', 'shonakata'],
      talentName: '勝負強き大将の四番',
      desc: 'チャンスで無類の強さを発揮する、打点王常連の頼れる主砲。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '6'
    },
    {
      id: 'maru_yoshihiro',
      keys: ['丸佳浩', 'まるよしひろ', 'マルヨシヒロ', 'yoshihiromaru'],
      talentName: '選球眼と走攻守のMVP',
      desc: '緻密な選球眼・長打力・中堅守備を高水準で備えた優勝請負人。',
      tags: ['CONTACT', 'DEFENSE'],
      jersey: '8'
    },

    // --- NPB レジェンド野手 ---
    {
      id: 'ichiro',
      keys: ['イチロー', 'いちろー', '鈴木一朗', 'すずきいちろう', 'スズキイチロウ', 'ichiro', 'ichirosuzuki'],
      talentName: 'エリア51の安打製造機',
      desc: 'レーザービームと変幻自在の振り子打法で世界を制した希代の天才。',
      tags: ['CONTACT', 'SPEED'],
      jersey: '51'
    },
    {
      id: 'oh_sadaharu',
      keys: ['王貞治', 'おうさだはる', 'オウサダハル', 'sadaharuoh'],
      talentName: '世界のフラミンゴ',
      desc: '一本足打法から世界最多アーチを刻んだ、野球史に輝く不世出の大砲。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '1'
    },
    {
      id: 'nagashima_shigeo',
      keys: ['長嶋茂雄', 'ながしましげお', 'ナガシマシゲオ', 'shigeonagashima'],
      talentName: 'ミスタープロ野球',
      desc: '天覧試合の一撃のように、記憶に刻まれる劇的な活躍を見せる天性のスター。',
      tags: ['CLUTCH', 'SLUGGER'],
      jersey: '3'
    },
    {
      id: 'ochiai_hiromitsu',
      keys: ['落合博満', 'おちあいひろみつ', 'オチアイヒロミツ', 'hiromitsuochiai'],
      talentName: 'オレ流・三冠王',
      desc: '神主打法で打撃の極意を体現し、三度の三冠王に輝いた孤高の天才。',
      tags: ['CONTACT', 'SLUGGER'],
      jersey: '6'
    },
    {
      id: 'matsui_hideki',
      keys: ['松井秀喜', 'まついひでき', 'マツイヒデキ', 'hidekimatsui', 'ゴジラ松井'],
      talentName: 'ゴジラの衝撃',
      desc: '大舞台のシリーズで無双する、日本と世界を沸かせた怪力スラッガー。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '55'
    },
    {
      id: 'matsui_kazuo',
      keys: ['松井稼頭央', 'まついかずお', 'マツイカズオ', 'kazuomatsui'],
      talentName: 'スイッチのトリプルスリー',
      desc: '左右どちらの打席からも長打と俊足で圧倒する最強遊撃手。',
      tags: ['SPEED', 'SLUGGER'],
      jersey: '7'
    },
    {
      id: 'nomura_katsuya',
      keys: ['野村克也', 'のむらかつや', 'ノムラカツヤ', 'katsuyanomura'],
      talentName: 'ID野球の頭脳',
      desc: '緻密な配球と強打で戦後初の三冠王に輝いた月見草の名捕手。',
      tags: ['CLUTCH', 'SLUGGER'],
      jersey: '19'
    },
    {
      id: 'furuta_atsuya',
      keys: ['古田敦也', 'ふるたあつや', 'フルタアツヤ', 'atsuyafuruta'],
      talentName: '頭脳派の絶対司令塔',
      desc: '圧倒的な盗塁阻止率と巧打で黄金時代を築いた名キャッチャー。',
      tags: ['DEFENSE', 'CONTACT'],
      jersey: '27'
    },
    {
      id: 'abe_shinnosuke',
      keys: ['阿部慎之助', 'あべしんのすけ', 'アベシンノスケ', 'shinnosukeabe'],
      talentName: '最高です！の打てる捕手',
      desc: '強打と熱いリーダーシップで常勝軍団を率いた最強捕手。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '10'
    },
    {
      id: 'kanemoto_tomoaki',
      keys: ['金本知憲', 'かねもとともあき', 'カネモトトモアキ', 'tomoakikanemoto'],
      talentName: '鉄人のフルイニング魂',
      desc: '不屈の闘志と勝負強い長打で連続試合出場記録を打ち立てた鉄人。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '6'
    },
    {
      id: 'kiyohara_kazuhiro',
      keys: ['清原和博', 'きよはらかずひろ', 'キヨハラカズヒロ', 'kazuhirokiyohara'],
      talentName: '番長の特大アーチ',
      desc: '甲子園からプロまで規格外のパワーで球界を席巻した豪傑。',
      tags: ['SLUGGER'],
      jersey: '3'
    },
    {
      id: 'nakamura_norihiro',
      keys: ['中村紀洋', 'なかむらのりひろ', 'ナカムラノリヒロ', 'norihironakamura'],
      talentName: 'いてまえフルスイング',
      desc: '豪快な構えと堅守三塁でファンを魅了する生粋のアーチスト。',
      tags: ['SLUGGER', 'DEFENSE'],
      jersey: '5'
    },
    {
      id: 'fukumoto_yutaka',
      keys: ['福本豊', 'ふくもとゆたか', 'フクモトユタカ', 'yutakafukumoto'],
      talentName: '世界の盗塁王',
      desc: '1065盗塁という前人未到の快足で相手バッテリーを翻弄する伝説。',
      tags: ['SPEED'],
      jersey: '7'
    },
    {
      id: 'kakefu_masayuki',
      keys: ['掛布雅之', 'かけふまさゆき', 'カケフマサユキ', 'masayukikakefu'],
      talentName: 'ミスタータイガース',
      desc: 'バックスクリーン連発の象徴、美しい放物線を描く伝説の4番。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '31'
    },
    {
      id: 'randy_bass',
      keys: ['ランディバース', 'らんでぃばーす', 'バース', 'randybass'],
      talentName: '最強助っ人の三冠王',
      desc: '打率.389と2年連続三冠王を刻んだ、球史に残る最強助っ人。',
      tags: ['CONTACT', 'SLUGGER'],
      jersey: '44'
    },
    {
      id: 'akiyama_koji',
      keys: ['秋山幸二', 'あきやまこうじ', 'アキヤマコウジ', 'kojiakiyama'],
      talentName: 'バック宙の万能超人',
      desc: '驚異の身体能力でトリプルスリーと黄金守備を体現した超人外野手。',
      tags: ['SLUGGER', 'SPEED'],
      jersey: '1'
    },
    {
      id: 'ogasawara_michihiro',
      keys: ['小笠原道大', 'おがさわらみちひろ', 'オガサワラミチヒロ', 'michihiroogasawara'],
      talentName: 'ガッツのフルスイング',
      desc: '闘志あふれるフルスイングで両リーグMVPに輝いた侍スラッガー。',
      tags: ['CONTACT', 'SLUGGER'],
      jersey: '2'
    },
    {
      id: 'takahashi_yoshinobu',
      keys: ['高橋由伸', 'たかはしよしのぶ', 'タカハシヨシノブ', 'yoshinobutakahashi'],
      talentName: 'ウルフの天才打撃',
      desc: '天性のバットコントロールと美技外野守備で魅せた孤高の天才。',
      tags: ['CONTACT', 'DEFENSE'],
      jersey: '24'
    },
    {
      id: 'aoki_norichika',
      keys: ['青木宣親', 'あおきのりちか', 'アオキノリチカ', 'norichikaaoki'],
      talentName: '日米安打の巧打職人',
      desc: 'シーズン200安打を2度達成した、天性のミート力と俊足の持ち主。',
      tags: ['CONTACT', 'SPEED'],
      jersey: '23'
    },
    {
      id: 'uchikawa_seiichi',
      keys: ['内川聖一', 'うちかわせいいち', 'ウチカワセイイチ', 'seiichiuchikawa'],
      talentName: '右打者最強のアベレージ',
      desc: '右打者史上最高打率.378を叩き出した、極上のミート技術。',
      tags: ['CONTACT', 'CLUTCH'],
      jersey: '1'
    },
    {
      id: 'shinjo_tsuyoshi',
      keys: ['新庄剛志', 'しんじょうつよし', 'シンジョウツヨシ', 'tsuyoshishinjo', 'ビッグボス', 'bigboss'],
      talentName: '記憶に残るビッグボス',
      desc: '敬遠球サヨナラ打と異次元の強肩守備で常識を覆すエンターテイナー。',
      tags: ['DEFENSE', 'CLUTCH'],
      jersey: '1'
    },
    {
      id: 'nakamura_takeya',
      keys: ['中村剛也', 'なかむらたけや', 'ナカムラタケヤ', 'takeyanakamura', 'おかわり君'],
      talentName: 'おかわり君の美しい放物線',
      desc: '軽やかなスイングから満塁弾とアーチを量産する天性のホームラン打者。',
      tags: ['SLUGGER'],
      jersey: '60'
    },

    // --- NPB 現役・伝説の投手 ---
    {
      id: 'darvish_yu',
      keys: ['ダルビッシュ有', 'だるびっしゅゆう', 'ダルビッシュ', 'yudarvish', 'darvish'],
      talentName: '七色の変化球マエストロ',
      desc: '10種類を超える変化球と規格外の球威を操る球界の求道者。',
      tags: ['PITCHING'],
      jersey: '11'
    },
    {
      id: 'yamamoto_yoshinobu',
      keys: ['山本由伸', 'やまもとよしのぶ', 'ヤマモトヨシノブ', 'yoshinobuyamamoto'],
      talentName: '3年連続投手四冠の至宝',
      desc: '美しいフォームから剛速球と落差抜群のカーブを繰り出す絶対エース。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '18'
    },
    {
      id: 'sasaki_roki',
      keys: ['佐々木朗希', 'ささきろうき', 'ササキロウキ', 'rokisasaki'],
      talentName: '令和の怪物・完全試合',
      desc: '165キロの剛速球と落差抜群のフォークで三振の山を築く怪物右腕。',
      tags: ['PITCHING'],
      jersey: '17'
    },
    {
      id: 'tanaka_masahiro',
      keys: ['田中将大', 'たなかまさひろ', 'タナカマサヒロ', 'masahirotanaka', 'マー君'],
      talentName: '神の子・24連勝の気迫',
      desc: '無敗のシーズン24連勝を成し遂げた、大一番に無類の強さを誇る右腕。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '18'
    },
    {
      id: 'imanaga_shota',
      keys: ['今永昇太', 'いまながしょうた', 'イマナガショウタ', 'shotaimanaga'],
      talentName: '投げる哲学者',
      desc: '高めの伸びる直球と緻密な配球で打者を翻弄する左のエース。',
      tags: ['PITCHING'],
      jersey: '21'
    },
    {
      id: 'senga_kodai',
      keys: ['千賀滉大', 'せんがこうだい', 'センガコウダイ', 'kodaisenga'],
      talentName: 'お化けフォークの使い手',
      desc: '育成から世界へ羽ばたいた、消える魔球フォークを操る剛腕。',
      tags: ['PITCHING'],
      jersey: '41'
    },
    {
      id: 'sugano_tomoyuki',
      keys: ['菅野智之', 'すがのともゆき', 'スガノトモユキ', 'tomoyukisugano'],
      talentName: '精密機械のエース',
      desc: '針の穴を通す制球力と多彩な球種で沢村賞に輝いた完成型右腕。',
      tags: ['PITCHING', 'DEFENSE'],
      jersey: '18'
    },
    {
      id: 'miyagi_hiroya',
      keys: ['宮城大弥', 'みやぎひろや', 'ミヤギヒロヤ', 'hiroyamiyagi'],
      talentName: '緩急自在の左腕エース',
      desc: 'スローカーブとキレ抜群の直球で打者のタイミングを外す若き左腕。',
      tags: ['PITCHING'],
      jersey: '13'
    },
    {
      id: 'togo_shosei',
      keys: ['戸郷翔征', 'とごうしょうせい', 'トゴウショウセイ', 'shoseitogo'],
      talentName: '無尽蔵スタミナの若きエース',
      desc: '落差の大きいフォークと粘り強い投球でイニングを喰う大黒柱。',
      tags: ['PITCHING'],
      jersey: '20'
    },
    {
      id: 'matsuzaka_daisuke',
      keys: ['松坂大輔', 'まつざかだいすけ', 'マツザカダイスケ', 'daisukematsuzaka'],
      talentName: '平成の怪物',
      desc: '甲子園春夏連覇とWBC連続MVP、魂の投球で時代を象徴した怪物。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '18'
    },
    {
      id: 'nomo_hideo',
      keys: ['野茂英雄', 'のもひでお', 'ノモヒデオ', 'hideonomo'],
      talentName: 'トルネードの開拓者',
      desc: '独創のトルネード投法とフォークで海を渡り道を切り拓いた奪三振王。',
      tags: ['PITCHING'],
      jersey: '16'
    },
    {
      id: 'kuroda_hiroki',
      keys: ['黒田博樹', 'くろだひろき', 'クロダヒロキ', 'hirokikuroda'],
      talentName: '男気のツーシーム',
      desc: '打者の手元で鋭く沈むツーシームと不屈の闘志でチームを導く漢。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '15'
    },
    {
      id: 'uehara_koji',
      keys: ['上原浩治', 'うえはらこうじ', 'ウエハラコウジ', 'kojiuehara'],
      talentName: '雑草魂の精密スプリット',
      desc: '驚異の制球力とスプリットで先発も守護神も極めた世界一の右腕。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '19'
    },
    {
      id: 'fujikawa_kyuji',
      keys: ['藤川球児', 'ふじかわきゅうじ', 'フジカワキュウジ', 'kyujifujikawa'],
      talentName: '火の玉ストレート',
      desc: 'わかっていても打てない、浮き上がるような伝説の直球を操る守護神。',
      tags: ['PITCHING'],
      jersey: '22'
    },
    {
      id: 'sasaki_kazuhiro',
      keys: ['佐々木主浩', 'ささきかずひろ', 'ササキカズヒロ', 'kazuhirosasaki', '大魔神'],
      talentName: '大魔神のフォーク',
      desc: '9回のマウンドに降臨し、落差抜群のフォークで試合を終わらせる守護神。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '22'
    },
    {
      id: 'iwase_hitoki',
      keys: ['岩瀬仁紀', 'いわせひとき', 'イワセヒトキ', 'hitokiiwase'],
      talentName: '死神のスライダー',
      desc: '通算1000登板・407セーブ、鉄壁の左腕クローザー。',
      tags: ['PITCHING'],
      jersey: '13'
    },
    {
      id: 'matsui_yuki',
      keys: ['松井裕樹', 'まついゆうき', 'マツイユウキ', 'yukimatsui'],
      talentName: '奪三振の若き守護神',
      desc: '鋭いスライダーと気迫の投球で三振を奪い続ける左のクローザー。',
      tags: ['PITCHING'],
      jersey: '1'
    },
    {
      id: 'taisei',
      keys: ['大勢', 'たいせい', 'タイセイ', '翁田大勢', 'おうたたいせい', 'taisei'],
      talentName: '大勢はガチ！剛腕サイド',
      desc: 'サイドスローから155キロ超を投げ込む新世代の剛腕クローザー。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '15'
    },
    {
      id: 'enatsu_yutaka',
      keys: ['江夏豊', 'えなつゆたか', 'エナツユタカ', 'yutakaenatsu'],
      talentName: '江夏の21球・伝説の左腕',
      desc: '9連続奪三振と抑えの革命を起こした、勝負師の極致たる天才左腕。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '28'
    },
    {
      id: 'kaneda_masaichi',
      keys: ['金田正一', 'かねだまさいち', 'カネダマサイチ', 'masaichikaneda'],
      talentName: '400勝の天皇',
      desc: '前人未到の通算400勝・4490奪三振を刻んだ不滅の大投手。',
      tags: ['PITCHING'],
      jersey: '34'
    },
    {
      id: 'saito_masaki',
      keys: ['斎藤雅樹', 'さいとうまさき', 'サイトウマサキ', 'masakisaito'],
      talentName: '平成の大エース',
      desc: '11試合連続完投勝利を成し遂げた、圧倒的安定感を誇る右の横手エース。',
      tags: ['PITCHING'],
      jersey: '11'
    },
    {
      id: 'kudo_kimiyasu',
      keys: ['工藤公康', 'くどうきみやす', 'クドウキミヤス', 'kimiyasukudo'],
      talentName: '優勝請負人のカーブ',
      desc: '切れ味鋭い縦カーブで数々の日本一を導いた名左腕。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '47'
    },
    {
      id: 'kuwata_masumi',
      keys: ['桑田真澄', 'くわたますみ', 'クワタマスミ', 'masumikuwata'],
      talentName: '技巧と守備の申し子',
      desc: '抜群の制球力・フィールディング・打撃センスまで兼ね備えた万能投手。',
      tags: ['PITCHING', 'DEFENSE'],
      jersey: '18'
    },
    {
      id: 'yamamoto_masa',
      keys: ['山本昌', 'やまもとまさ', 'ヤマモトマサ', 'masayamamoto'],
      talentName: '50歳まで舞うスクリュー',
      desc: '伝家の宝刀スクリューボールで半世紀を投げ抜いた不屈のレジェンド左腕。',
      tags: ['PITCHING'],
      jersey: '34'
    },
    {
      id: 'asao_takuya',
      keys: ['浅尾拓也', 'あさおたくや', 'アサオタクヤ', 'takuyaasao'],
      talentName: '史上最強のセットアッパー',
      desc: '中継ぎとしてMVPに輝いた、球界屈指のスピードと度胸を持つ鉄腕中継ぎ。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '41'
    },
    {
      id: 'miyanishi_naoki',
      keys: ['宮西尚生', 'みやにしなおき', 'ミヤニシナオキ', 'naokimiyanishi'],
      talentName: '鉄腕のホールド王',
      desc: '通算400ホールド超を積み上げた、左の鉄人セットアッパー。',
      tags: ['PITCHING'],
      jersey: '25'
    },

    // --- MLB・世界のスター選手 ---
    {
      id: 'aaron_judge',
      keys: ['アーロンジャッジ', 'あーろんじゃっじ', 'ジャッジ', 'aaronjudge', 'judge'],
      talentName: 'オールライズ・特大弾',
      desc: '2メートル超の巨体から歴史的アーチを連発する現代最強スラッガー。',
      tags: ['SLUGGER'],
      jersey: '99'
    },
    {
      id: 'mike_trout',
      keys: ['マイクトラウト', 'まいくとらうと', 'トラウト', 'miketrout', 'trout'],
      talentName: 'パーフェクト・ファイブツール',
      desc: '打撃・長打・走塁・守備・肩のすべてが最高峰の完全無欠な中堅手。',
      tags: ['SLUGGER', 'SPEED'],
      jersey: '27'
    },
    {
      id: 'mookie_betts',
      keys: ['ムーキーベッツ', 'むーきーべっつ', 'ベッツ', 'mookiebetts', 'betts'],
      talentName: '万能のスーパーアスリート',
      desc: '小柄な体躯からMVP級の打撃と超一流の守備を両立する万能スター。',
      tags: ['CONTACT', 'DEFENSE'],
      jersey: '50'
    },
    {
      id: 'freddie_freeman',
      keys: ['フレディフリーマン', 'ふれでぃふりーまん', 'フリーマン', 'freddiefreeman', 'freeman'],
      talentName: 'クラッチの安打職人',
      desc: '美しい左スイングと大舞台での劇的一発が光る頼れる一塁手。',
      tags: ['CONTACT', 'CLUTCH'],
      jersey: '5'
    },
    {
      id: 'barry_bonds',
      keys: ['バリーボンズ', 'ばりーぼんず', 'ボンズ', 'barrybonds', 'bonds'],
      talentName: '762発の異次元スラッガー',
      desc: '敬遠すら恐れさせる圧倒的威圧感で野球史を塗り替えた伝説の大砲。',
      tags: ['SLUGGER', 'CLUTCH'],
      jersey: '25'
    },
    {
      id: 'ken_griffey_jr',
      keys: ['ケングリフィージュニア', 'ケングリフィー', 'けんぐりふぃー', 'kengriffeyjr', 'kengriffey'],
      talentName: '史上最も美しいスイング',
      desc: '華麗な左スイングとフェンス際の超美技で時代を魅了したザ・キッド。',
      tags: ['SLUGGER', 'DEFENSE'],
      jersey: '24'
    },
    {
      id: 'derek_jeter',
      keys: ['デレクジーター', 'でれくじーたー', 'ジーター', 'derekjeter', 'jeter'],
      talentName: 'ザ・キャプテン',
      desc: '大舞台の勝負強さとジャンピングスローで象徴される名遊撃手。',
      tags: ['CLUTCH', 'CONTACT'],
      jersey: '2'
    },
    {
      id: 'mariano_rivera',
      keys: ['マリアノリベラ', 'まりあのりべら', 'リベラ', 'marianorivera', 'rivera'],
      talentName: '伝説のカッター',
      desc: 'たった1球種カットボールで652セーブを築いた史上最高の守護神。',
      tags: ['PITCHING', 'CLUTCH'],
      jersey: '42'
    },
    {
      id: 'pedro_martinez',
      keys: ['ペドロマルティネス', 'ぺどろまるてぃねす', 'pedromartinez'],
      talentName: '魔球チェンジアップの支配者',
      desc: '打高投低の時代を異次元の防御率で制圧した史上最高峰の右腕。',
      tags: ['PITCHING'],
      jersey: '45'
    },
    {
      id: 'randy_johnson',
      keys: ['ランディジョンソン', 'らんでぃじょんそん', 'ビッグユニット', 'randyjohnson'],
      talentName: 'ビッグユニットの豪速球',
      desc: '208cmの長身から放たれる剛速球とスライダーで打者を凍らせる左の怪物。',
      tags: ['PITCHING'],
      jersey: '51'
    },
    {
      id: 'greg_maddux',
      keys: ['グレッグマダックス', 'ぐれっぐまだっくす', 'マダックス', 'gregmaddux', 'maddux'],
      talentName: '100球未満完封の精密機械',
      desc: '完璧な制球と頭脳でサイ・ヤング賞4連覇を成し遂げた投球の教授。',
      tags: ['PITCHING', 'DEFENSE'],
      jersey: '31'
    },
    {
      id: 'clayton_kershaw',
      keys: ['クレイトンカーショウ', 'くれいとんかーしょう', 'カーショウ', 'クレイトンカーショー', 'カーショー', 'claytonkershaw', 'kershaw'],
      talentName: '伝説の12-6カーブ',
      desc: '真っ逆さまに落ちるカーブとスライダーで時代を支配した左のエース。',
      tags: ['PITCHING'],
      jersey: '22'
    }
  ];

  GR.detectUniqueProfile = function (name) {
    const norm = normalizeName(name);
    if (!norm) return null;
    for (let i = 0; i < UNIQUE_PLAYER_PROFILES.length; i++) {
      const up = UNIQUE_PLAYER_PROFILES[i];
      for (let j = 0; j < up.keys.length; j++) {
        if (norm === normalizeName(up.keys[j])) return up;
      }
    }
    return null;
  };

  // UNIQUE才能をSSR同等（成長S・倍率1.13〜1.14・上限+10・金特1個・初期ステ加算）へマッピング
  const CLOSER_UNIQUE_IDS = [
    'fujikawa_kyuji', 'sasaki_kazuhiro', 'iwase_hitoki',
    'matsui_yuki', 'taisei', 'enatsu_yutaka', 'mariano_rivera'
  ];
  const INTIMIDATE_UNIQUE_IDS = ['barry_bonds', 'oh_sadaharu', 'aaron_judge'];

  function buildUniqueSsrSpec(uniqueProf, slot) {
    const isP = slot.role === 'pitcher';
    const tags = uniqueProf.tags || [];
    const primary = tags[0] || '';
    const has = (t) => tags.includes(t);

    if (isP) {
      if (slot.id === 'RP' || CLOSER_UNIQUE_IDS.includes(uniqueProf.id)) {
        return {
          growth: 'S', slotMult: 1.13, capBonus: 10,
          initTraits: ['FINAL_BOSS'],
          initBonus: { stuff: 7, control: 5, breakBall: 6 }
        };
      }
      if (has('DEFENSE')) {
        return {
          growth: 'S', slotMult: 1.13, capBonus: 10,
          initTraits: ['IRON_ARM'],
          initBonus: { stuff: 5, control: 8, breakBall: 5 }
        };
      }
      if (has('CLUTCH')) {
        return {
          growth: 'S', slotMult: 1.13, capBonus: 10,
          initTraits: ['IRON_ARM'],
          initBonus: { stuff: 6, control: 6, breakBall: 6 }
        };
      }
      return {
        growth: 'S', slotMult: 1.14, capBonus: 10,
        initTraits: ['MAGIC_BALL'],
        initBonus: { stuff: 7, control: 4, breakBall: 7 }
      };
    }

    // 野手：タグ構成に応じてSSR同等（合計+19〜22・金特1個）を配分
    if (INTIMIDATE_UNIQUE_IDS.includes(uniqueProf.id)) {
      return {
        growth: 'S', slotMult: 1.14, capBonus: 10,
        initTraits: ['INTIMIDATE'],
        initBonus: { meet: 6, power: 9, speed: 2, field: 2 }
      };
    }
    if (has('SLUGGER') && has('SPEED')) {
      // 山田哲人・柳田・松井稼頭央・秋山・トラウトなどトリプルスリー／万能型
      return {
        growth: 'S', slotMult: 1.14, capBonus: 10,
        initTraits: ['ARCHIST'],
        initBonus: { meet: 5, power: 7, speed: 6, field: 3 }
      };
    }
    if (primary === 'SPEED') {
      // 周東・近本・福本など俊足型
      return {
        growth: 'S', slotMult: 1.13, capBonus: 10,
        initTraits: ['GOD_SPEED'],
        initBonus: { meet: 6, power: 2, speed: 9, field: 4 }
      };
    }
    if (primary === 'CONTACT') {
      const bonus = has('SLUGGER')
        ? { meet: 8, power: 6, speed: 3, field: 3 }
        : (has('SPEED')
            ? { meet: 8, power: 3, speed: 7, field: 4 }
            : { meet: 8, power: 4, speed: 4, field: 5 });
      return {
        growth: 'S', slotMult: 1.14, capBonus: 10,
        initTraits: ['HIT_MACHINE'],
        initBonus: bonus
      };
    }
    if (primary === 'DEFENSE') {
      return {
        growth: 'S', slotMult: 1.13, capBonus: 10,
        initTraits: has('CLUTCH') ? ['CLUTCH_GOD'] : ['HIT_MACHINE'],
        initBonus: { meet: 5, power: 3, speed: 5, field: 9 }
      };
    }
    if (primary === 'CLUTCH') {
      return {
        growth: 'S', slotMult: 1.13, capBonus: 10,
        initTraits: ['CLUTCH_GOD'],
        initBonus: { meet: 6, power: 6, speed: 4, field: 4 }
      };
    }
    // SLUGGER主軸（村上・松井秀喜・岡本・鈴木誠也・山川・清原など）
    return {
      growth: 'S', slotMult: 1.14, capBonus: 10,
      initTraits: ['ARCHIST'],
      initBonus: { meet: 5, power: 9, speed: 2, field: 3 }
    };
  }

  // =========================================================
  // ランダム素質（育成タイプ・特性タグ）リセマラ抽選テーブル
  // =========================================================
  GR.rollRandomTalent = function (name, posId) {
    // 大谷翔平・ベーブ・ルースなら確定で「伝説の二刀流」
    const legend = GR.detectLegendProfile(name);
    if (legend) {
      return {
        id: 'legend_twoway',
        name: legend.talentName,
        rarity: 'legend',
        rarityLabel: 'LEGEND',
        desc: legend.banner,
        twoWay: true,
        growth: 'S',
        slotMult: legend.slotMult,
        capBonus: legend.capBonus,
        jersey: legend.jersey,
        tags: legend.tags.slice(),
        initTraits: legend.initTraits.slice(),
        initBonus: Object.assign({}, legend.initBonus)
      };
    }

    const slot = GR.getSlotDef(posId) || GR.getSlotDef('SS');

    // その他の有名選手ならSSR同等の「ユニーク才能」を確定発動
    const uniqueProf = GR.detectUniqueProfile(name);
    if (uniqueProf) {
      const spec = buildUniqueSsrSpec(uniqueProf, slot);
      return {
        id: 'unique_' + uniqueProf.id,
        name: uniqueProf.talentName,
        rarity: 'unique',
        rarityLabel: 'UNIQUE',
        desc: uniqueProf.desc,
        isUniqueName: true,
        twoWay: false,
        growth: spec.growth,
        slotMult: spec.slotMult,
        capBonus: spec.capBonus,
        jersey: uniqueProf.jersey || null,
        tags: uniqueProf.tags.slice(),
        initTraits: spec.initTraits.slice(),
        initBonus: Object.assign({}, spec.initBonus)
      };
    }

    const isP = slot.role === 'pitcher';
    const r = Math.random();

    // 1. 幻のUR特性（約1.5%）：通常名でもごく稀に「二刀流」が出現！
    if (r < 0.015) {
      return {
        id: 'ur_twoway',
        name: '二刀流の申し子',
        rarity: 'ur',
        rarityLabel: 'UR・幻',
        desc: '極めて稀な投打二刀流の才能！投手・野手どちらでも無双可能',
        twoWay: true,
        growth: 'S',
        slotMult: 1.15,
        capBonus: 12,
        jersey: '17',
        tags: ['SLUGGER', 'PITCHING'],
        initTraits: [isP ? 'MAGIC_BALL' : 'ARCHIST'],
        initBonus: { meet: 6, power: 8, speed: 4, field: 4, stuff: 8, control: 5, breakBall: 7 }
      };
    }

    // 2. 超レア特性（約6.5%）：神童・怪物系（金枠）
    if (r < 0.08) {
      if (isP) {
        return GR.pick([
          {
            id: 'ssr_ace', name: '世代No.1の剛腕', rarity: 'ssr', rarityLabel: 'SSR・超稀',
            desc: '成長性S＋初期から魔球の片鱗！スロット伸び率も1.14倍',
            twoWay: false, growth: 'S', slotMult: 1.14, capBonus: 10, jersey: '18',
            tags: ['PITCHING', 'CLUTCH'], initTraits: ['MAGIC_BALL'],
            initBonus: { stuff: 7, control: 4, breakBall: 6 }
          },
          {
            id: 'ssr_iron', name: '鉄腕の申し子', rarity: 'ssr', rarityLabel: 'SSR・超稀',
            desc: '成長性S＋金特「鉄腕エース」持ちの超有望株',
            twoWay: false, growth: 'S', slotMult: 1.12, capBonus: 10, jersey: '18',
            tags: ['PITCHING', 'DEFENSE'], initTraits: ['IRON_ARM'],
            initBonus: { stuff: 6, control: 7, breakBall: 5 }
          }
        ]);
      }
      return GR.pick([
        {
          id: 'ssr_monster', name: '怪物スラッガー', rarity: 'ssr', rarityLabel: 'SSR・超稀',
          desc: '成長性S＋金特「アーチスト」持ち！本塁打王候補の規格外',
          twoWay: false, growth: 'S', slotMult: 1.14, capBonus: 10, jersey: '55',
          tags: ['SLUGGER', 'CLUTCH'], initTraits: ['ARCHIST'],
          initBonus: { meet: 5, power: 9, speed: 2, field: 2 }
        },
        {
          id: 'ssr_genius', name: '野球の神童', rarity: 'ssr', rarityLabel: 'SSR・超稀',
          desc: '成長性S＋金特「安打製造機」！走攻守すべてが超高水準',
          twoWay: false, growth: 'S', slotMult: 1.14, capBonus: 10, jersey: '1',
          tags: ['CONTACT', 'SPEED'], initTraits: ['HIT_MACHINE'],
          initBonus: { meet: 8, power: 4, speed: 6, field: 5 }
        },
        {
          id: 'ssr_clutch', name: '天性の主役（スター）', rarity: 'ssr', rarityLabel: 'SSR・超稀',
          desc: '成長性S＋金特「勝負師の極み」！大舞台で無双する器',
          twoWay: false, growth: 'S', slotMult: 1.12, capBonus: 9, jersey: '3',
          tags: ['CLUTCH', 'SLUGGER'], initTraits: ['CLUTCH_GOD'],
          initBonus: { meet: 6, power: 6, speed: 4, field: 4 }
        }
      ]);
    }

    // 3. レア特性（約22%）：優秀な才能＋成長A＋青特
    if (r < 0.30) {
      if (isP) {
        return GR.pick([
          {
            id: 'sr_k', name: '奪三振の原石', rarity: 'sr', rarityLabel: 'SR・レア',
            desc: '成長性A＋青特「奪三振」＆球威に秀でた才能',
            twoWay: false, growth: 'A', slotMult: 1.03, capBonus: 3, jersey: null,
            tags: ['PITCHING'], initTraits: ['DOCTOR_K'],
            initBonus: { stuff: 4, control: 2, breakBall: 2 }
          },
          {
            id: 'sr_pin', name: '精密コントロール', rarity: 'sr', rarityLabel: 'SR・レア',
            desc: '成長性A＋青特「精密機械」＆抜群の制球センス',
            twoWay: false, growth: 'A', slotMult: 1.03, capBonus: 3, jersey: null,
            tags: ['DEFENSE', 'PITCHING'], initTraits: ['PINPOINT'],
            initBonus: { stuff: 2, control: 5, breakBall: 2 }
          }
        ]);
      }
      return GR.pick([
        {
          id: 'sr_slug', name: '天性の長打センス', rarity: 'sr', rarityLabel: 'SR・レア',
          desc: '成長性A＋青特「パワーヒッター」持ちの大砲候補',
          twoWay: false, growth: 'A', slotMult: 1.03, capBonus: 3, jersey: null,
          tags: ['SLUGGER'], initTraits: ['POWER_HIT'],
          initBonus: { meet: 2, power: 5, speed: 0, field: 1 }
        },
        {
          id: 'sr_hit', name: '天才肌のバット捌き', rarity: 'sr', rarityLabel: 'SR・レア',
          desc: '成長性A＋青特「アベレージ打者」持ちのヒットメーカー',
          twoWay: false, growth: 'A', slotMult: 1.03, capBonus: 3, jersey: null,
          tags: ['CONTACT'], initTraits: ['AVG_HIT'],
          initBonus: { meet: 5, power: 1, speed: 2, field: 2 }
        },
        {
          id: 'sr_spd', name: '天性のスピードスター', rarity: 'sr', rarityLabel: 'SR・レア',
          desc: '成長性A＋青特「盗塁◯」持ちの韋駄天タイプ',
          twoWay: false, growth: 'A', slotMult: 1.03, capBonus: 3, jersey: null,
          tags: ['SPEED', 'DEFENSE'], initTraits: ['STEAL_UP'],
          initBonus: { meet: 2, power: 0, speed: 5, field: 3 }
        }
      ]);
    }

    // 4. 通常素質（約70%：自由な名前ではイマイチ〜普通帯になりやすい設計）
    if (isP) {
      return GR.pick([
        {
          id: 'n_p1', name: '本格派投手', rarity: 'normal', rarityLabel: '通常',
          desc: '伸びのあるストレートを軸にする正統派',
          twoWay: false, growth: 'B', slotMult: 0.90, capBonus: 0, jersey: null,
          tags: ['PITCHING'], initTraits: [], initBonus: { stuff: 3, control: 0, breakBall: 1 }
        },
        {
          id: 'n_p2', name: '技巧派投手', rarity: 'normal', rarityLabel: '通常',
          desc: '制球と変化球で打たせて取るタイプ',
          twoWay: false, growth: 'B', slotMult: 0.90, capBonus: 0, jersey: null,
          tags: ['DEFENSE'], initTraits: [], initBonus: { stuff: 0, control: 3, breakBall: 2 }
        },
        {
          id: 'n_p3', name: '強心臓タイプ', rarity: 'normal', rarityLabel: '通常',
          desc: 'ピンチで踏ん張る勝負師気質',
          twoWay: false, growth: 'B', slotMult: 0.92, capBonus: 0, jersey: null,
          tags: ['CLUTCH'], initTraits: [], initBonus: { stuff: 2, control: 2, breakBall: 1 }
        }
      ]);
    }

    return GR.pick([
      {
        id: 'n_b1', name: 'スラッガー気質', rarity: 'normal', rarityLabel: '通常',
        desc: '長打力が光る攻撃型（タグ：長打砲）',
        twoWay: false, growth: 'B', slotMult: 0.90, capBonus: 0, jersey: null,
        tags: ['SLUGGER'], initTraits: [], initBonus: { meet: 1, power: 4, speed: 0, field: 0 }
      },
      {
        id: 'n_b2', name: '巧打センス', rarity: 'normal', rarityLabel: '通常',
        desc: 'ミート重視のヒットメーカー（タグ：巧打）',
        twoWay: false, growth: 'B', slotMult: 0.90, capBonus: 0, jersey: null,
        tags: ['CONTACT'], initTraits: [], initBonus: { meet: 4, power: 0, speed: 1, field: 1 }
      },
      {
        id: 'n_b3', name: '韋駄天タイプ', rarity: 'normal', rarityLabel: '通常',
        desc: '走力と守備範囲で魅せる機動力型（タグ：機動力）',
        twoWay: false, growth: 'B', slotMult: 0.90, capBonus: 0, jersey: null,
        tags: ['SPEED'], initTraits: [], initBonus: { meet: 1, power: 0, speed: 4, field: 2 }
      },
      {
        id: 'n_b4', name: '守備職人肌', rarity: 'normal', rarityLabel: '通常',
        desc: '堅実な守備が光る職人気質（タグ：鉄壁）',
        twoWay: false, growth: 'B', slotMult: 0.90, capBonus: 0, jersey: null,
        tags: ['DEFENSE'], initTraits: [], initBonus: { meet: 1, power: 0, speed: 1, field: 4 }
      },
      {
        id: 'n_b5', name: '勝負師気質', rarity: 'normal', rarityLabel: '通常',
        desc: 'ここ一番に強いオールラウンダー（タグ：勝負師）',
        twoWay: false, growth: 'B', slotMult: 0.92, capBonus: 0, jersey: null,
        tags: ['CLUTCH'], initTraits: [], initBonus: { meet: 2, power: 2, speed: 1, field: 1 }
      }
    ]);
  };

  // 抽選した素質(talent)から小1スタート時のマイ選手を生成
  GR.createBaseMyPlayer = function (name, posId, talent) {
    const cleanName = (name || '').trim() || '黄金 翼';
    const tl = talent || GR.rollRandomTalent(cleanName, posId);
    const isLegendTwoWay = tl.rarity === 'legend';
    // 大谷翔平・ベーブ・ルースはポジションを「先発(SP)とDH(指)のみ」に固定！
    const slotDef = isLegendTwoWay ? GR.getSlotDef('SP') : (GR.getSlotDef(posId) || GR.getSlotDef('SS'));
    const isTwo = !!tl.twoWay;
    const b = tl.initBonus || {};

    const subPositions = isLegendTwoWay
      ? ['DH']
      : GR.buildSubPositions(slotDef.id, isTwo);

    const player = {
      id: 'p_my_first_pick',
      name: cleanName,
      mainPos: slotDef.id,
      pos: slotDef.id,
      posLabel: slotDef.label,
      posName: isLegendTwoWay ? '先発・DH（二刀流）' : (slotDef.name + (isTwo ? '（二刀流）' : '')),
      subPos: subPositions,
      role: slotDef.role,
      twoWay: isTwo,
      isMyPlayer: true,
      talentName: tl.name,
      talentRarity: tl.rarity,
      talentDesc: tl.desc || null,
      legendTitle: tl.rarity === 'legend' ? tl.name : null,
      legendBanner: tl.rarity === 'legend' ? tl.desc : null,
      legendJersey: tl.jersey || null,
      slotMult: tl.slotMult || 1,
      capBonus: tl.capBonus || 0,
      rarity: 'gem',
      growth: tl.growth || 'B',
      tags: (tl.tags || ['CLUTCH']).slice(),
      traits: (tl.initTraits || []).slice(),
      awakened: tl.rarity === 'legend' || tl.rarity === 'ur',
      // 小学1年生（7歳）の基礎ステータス（ドラフト1位格になるよう少し底上げ）
      meet: 19, power: 18, speed: 20, field: 19,
      stuff: 19, control: 19, breakBall: 18
    };

    if (isTwo) {
      player.meet      = 18 + (b.meet || 0);
      player.power     = 17 + (b.power || 0);
      player.speed     = 17 + (b.speed || 0);
      player.field     = 16 + (b.field || 0);
      player.stuff     = 18 + (b.stuff || 0);
      player.control   = 17 + (b.control || 0);
      player.breakBall = 17 + (b.breakBall || 0);
    } else if (slotDef.role === 'batter') {
      player.meet      = 18 + (b.meet || 0);
      player.power     = 17 + (b.power || 0);
      player.speed     = 18 + (b.speed || 0);
      player.field     = 17 + (b.field || 0);
      player.stuff     = 14;
      player.control   = 14;
      player.breakBall = 13;
    } else {
      player.stuff     = 18 + (b.stuff || 0);
      player.control   = 17 + (b.control || 0);
      player.breakBall = 17 + (b.breakBall || 0);
      player.meet      = 15;
      player.power     = 14;
      player.speed     = 16;
      player.field     = 16;
    }

    return player;
  };

  // =========================================================
  // 小1〜高3：各ステータス「伸び値スロット」定義
  // =========================================================
  GR.getPlayerSlotReels = function (player) {
    if (player.twoWay) {
      return [
        { key: 'meet',      label: 'ミート' },
        { key: 'power',     label: 'パワー' },
        { key: 'stuff',     label: '球威' },
        { key: 'breakBall', label: '変化' }
      ];
    }
    if (player.role === 'pitcher') {
      return [
        { key: 'stuff',     label: '球威' },
        { key: 'control',   label: '制球' },
        { key: 'breakBall', label: '変化' }
      ];
    }
    return [
      { key: 'meet',  label: 'ミート' },
      { key: 'power', label: 'パワー' },
      { key: 'speed', label: '走力' },
      { key: 'field', label: '守備' }
    ];
  };

  // スロットEP消費定数
  GR.SLOT_BOOST_COST = 3;
  GR.SLOT_REROLL_COST = 2;

  // 学年(era)とブースト／FEVER状態に応じた「1リールの出目テーブル」
  // 12年完了時点で「毎年いるドラフト1位（基本SR〜SSR、上振れでUR）」に収まる設計
  GR.getSlotTable = function (era, boosted, isFever) {
    const mode = (boosted && isFever) ? 'super' : (isFever ? 'fever' : (boosted ? 'boost' : 'normal'));

    if (era === 'elem') {
      if (mode === 'super') {
        return [
          { val: 2, weight: 22, tier: 'mid' },
          { val: 4, weight: 34, tier: 'high' },
          { val: 5, weight: 26, tier: 'high' },
          { val: 7, weight: 18, tier: 'gold' }
        ];
      }
      if (mode === 'fever' || mode === 'boost') {
        return [
          { val: 2, weight: 26, tier: 'mid' },
          { val: 3, weight: 30, tier: 'mid' },
          { val: 4, weight: 23, tier: 'high' },
          { val: 5, weight: 13, tier: 'high' },
          { val: 6, weight: 8,  tier: 'gold' }
        ];
      }
      return [
        { val: 1, weight: 34, tier: 'low' },
        { val: 2, weight: 34, tier: 'mid' },
        { val: 3, weight: 20, tier: 'high' },
        { val: 4, weight: 9,  tier: 'high' },
        { val: 5, weight: 3,  tier: 'gold' }
      ];
    }

    if (era === 'jr') {
      if (mode === 'super') {
        return [
          { val: 4,  weight: 22, tier: 'mid' },
          { val: 6,  weight: 34, tier: 'high' },
          { val: 8,  weight: 26, tier: 'high' },
          { val: 10, weight: 18, tier: 'gold' }
        ];
      }
      if (mode === 'fever' || mode === 'boost') {
        return [
          { val: 3, weight: 24, tier: 'mid' },
          { val: 4, weight: 28, tier: 'mid' },
          { val: 5, weight: 25, tier: 'high' },
          { val: 7, weight: 14, tier: 'high' },
          { val: 8, weight: 9,  tier: 'gold' }
        ];
      }
      return [
        { val: 1, weight: 26, tier: 'low' },
        { val: 2, weight: 30, tier: 'mid' },
        { val: 3, weight: 24, tier: 'mid' },
        { val: 5, weight: 12, tier: 'high' },
        { val: 6, weight: 5,  tier: 'high' },
        { val: 8, weight: 3,  tier: 'gold' }
      ];
    }

    // 高校（クライマックス）
    if (mode === 'super') {
      return [
        { val: 5,  weight: 20, tier: 'mid' },
        { val: 7,  weight: 34, tier: 'high' },
        { val: 10, weight: 28, tier: 'high' },
        { val: 13, weight: 18, tier: 'gold' }
      ];
    }
    if (mode === 'fever' || mode === 'boost') {
      return [
        { val: 3,  weight: 22, tier: 'mid' },
        { val: 5,  weight: 28, tier: 'mid' },
        { val: 7,  weight: 26, tier: 'high' },
        { val: 8,  weight: 15, tier: 'high' },
        { val: 11, weight: 9,  tier: 'gold' }
      ];
    }
    return [
      { val: 1, weight: 22, tier: 'low' },
      { val: 3, weight: 30, tier: 'mid' },
      { val: 4, weight: 24, tier: 'mid' },
      { val: 6, weight: 14, tier: 'high' },
      { val: 7, weight: 7,  tier: 'high' },
      { val: 9, weight: 3,  tier: 'gold' }
    ];
  };

  // 才能レアリティ別の金色出現率倍率（通常は控えめ、UNIQUE/SSR以上は大幅UP）
  function getGoldRateMod(player) {
    const r = player && player.talentRarity ? player.talentRarity : 'normal';
    if (r === 'legend' || r === 'ur') return { goldWeightMult: 2.20, fakeoutMult: 1.50 };
    if (r === 'ssr' || r === 'unique') return { goldWeightMult: 1.85, fakeoutMult: 1.35 };
    if (r === 'sr') return { goldWeightMult: 1.00, fakeoutMult: 1.00 };
    return { goldWeightMult: 0.55, fakeoutMult: 0.65 };
  }

  // 止めるタイミングに一切依存しない完全重み付きランダム抽選
  // ごく稀に「+0表示 → 超高数値へ昇格！」の逆転演出（isFakeout: true）が発生する
  GR.rollSlotEntry = function (era, boosted, player, isFever) {
    const mult = (player && player.slotMult) ? player.slotMult : 1;
    const goldMod = getGoldRateMod(player);
    const isSuper = !!(boosted && isFever);
    const baseFakeout = (boosted || isFever) ? 0.032 : 0.022;
    const fakeoutChance = baseFakeout * goldMod.fakeoutMult;

    if (Math.random() < fakeoutChance) {
      let rawVal;
      if (era === 'elem') {
        rawVal = isSuper ? GR.randInt(9, 10) : GR.randInt(8, 9);
      } else if (era === 'jr') {
        rawVal = isSuper ? GR.randInt(13, 14) : GR.randInt(11, 13);
      } else {
        rawVal = isSuper ? GR.randInt(17, 19) : GR.randInt(15, 17);
      }
      return {
        val: Math.max(1, Math.round(rawVal * mult)),
        rawVal: rawVal,
        tier: 'gold',
        isFakeout: true
      };
    }

    const baseTable = GR.getSlotTable(era, boosted, isFever);
    const table = baseTable.map((e) => ({
      val: e.val,
      tier: e.tier,
      weight: e.tier === 'gold' ? (e.weight * goldMod.goldWeightMult) : e.weight
    }));
    const total = table.reduce((s, e) => s + e.weight, 0);
    let r = Math.random() * total;
    let picked = table[table.length - 1];
    for (let i = 0; i < table.length; i++) {
      r -= table[i].weight;
      if (r <= 0) { picked = table[i]; break; }
    }
    return {
      val: Math.max(1, Math.round(picked.val * mult)),
      rawVal: picked.val,
      tier: picked.tier,
      isFakeout: false
    };
  };

  function addTrait(player, traitId) {
    if (traitId && !player.traits.includes(traitId)) {
      player.traits.push(traitId);
      return true;
    }
    return false;
  }

  function pickNewTrait(player, pool) {
    const avail = pool.filter((t) => !player.traits.includes(t));
    return avail.length > 0 ? GR.pick(avail) : null;
  }

  // 確定した全リールの出目を選手へ適用（上限大幅拡張：最大200まで育成可能！）
  GR.applySlotResults = function (player, yearIdx, reelDefs, results, wasFever) {
    const info = GR.GRADES_TIMELINE[yearIdx];
    const era = info.era;
    const baseCap = era === 'elem' ? 92 : (era === 'jr' ? 138 : 178);
    const maxCap = Math.min(200, baseCap + (player.capBonus || 0));

    reelDefs.forEach((rd, idx) => {
      const inc = results[idx].val;
      player[rd.key] = Math.round(GR.clamp(player[rd.key] + inc, 12, Math.max(player[rd.key], maxCap)));
    });

    // 二刀流はリール外の走力・守備・制球も連動してしっかり伸ばす
    if (player.twoWay) {
      const avgInc = Math.round(results.reduce((s, x) => s + x.val, 0) / results.length);
      const subInc = Math.max(1, Math.round(avgInc * 0.72));
      ['speed', 'field', 'control'].forEach((k) => {
        player[k] = Math.round(GR.clamp(player[k] + subInc, 12, Math.max(player[k], maxCap)));
      });
    }

    const bonuses = [];
    let epGain = 0;

    // 1. ゾロ目判定（中目以上の同じ数字が3つ以上揃い）
    const freq = {};
    results.forEach((r) => {
      if (r.tier !== 'low') freq[r.val] = (freq[r.val] || 0) + 1;
    });
    const maxSame = Object.keys(freq).length > 0 ? Math.max.apply(null, Object.values(freq)) : 0;
    const goldCount = results.filter((r) => r.tier === 'gold').length;
    const highCount = results.filter((r) => r.tier === 'high' || r.tier === 'gold').length;
    const lowCount  = results.filter((r) => r.tier === 'low').length;

    const isP = player.role === 'pitcher' && !player.twoWay;
    const goldOwned = player.traits.filter((t) => GR.TRAITS[t] && GR.TRAITS[t].type === 'gold').length;
    const blueOwned = player.traits.filter((t) => GR.TRAITS[t] && GR.TRAITS[t].type === 'blue').length;

    if (maxSame >= 3 || goldCount >= 2) {
      // フィーバー大ボーナス！全ステ+2＋（金特は最大1個まで、あるいは成長S昇格）
      reelDefs.forEach((rd) => {
        player[rd.key] = Math.min(200, player[rd.key] + 2);
      });
      if (player.growth !== 'S') {
        player.growth = 'S';
        bonuses.push('ゾロ目・虹目フィーバー！成長性「S」へ覚醒＆全ステ+2！');
      } else if (goldOwned < 1 && era === 'high') {
        const gtr = pickNewTrait(player, isP ? GR.GOLD_PITCHER_TRAITS : GR.GOLD_BATTER_TRAITS);
        if (gtr) {
          addTrait(player, gtr);
          bonuses.push('大フィーバー！金特「' + GR.TRAITS[gtr].name + '」習得＆全ステ+2！');
        } else {
          bonuses.push('大フィーバー！全ステさらに+2！');
        }
      } else {
        bonuses.push('大フィーバー！全ステさらに+2！');
      }
      epGain += 1;
    } else if (goldCount === 1 || highCount === results.length) {
      // 金目1個 or 全リール赤以上：青特（最大2個まで）or 成長性昇格
      if (blueOwned < 2) {
        const btr = pickNewTrait(player, isP ? GR.BLUE_PITCHER_TRAITS : GR.BLUE_BATTER_TRAITS);
        if (btr) {
          addTrait(player, btr);
          bonuses.push('絶好調ボーナス！青特「' + GR.TRAITS[btr].name + '」を習得！');
        }
      } else if (player.growth === 'B') {
        player.growth = 'A';
        bonuses.push('絶好調ボーナス！成長性が「A（有望）」へ昇格！');
      } else if (player.growth === 'A') {
        player.growth = 'S';
        bonuses.push('絶好調ボーナス！成長性が「S（大器）」へ覚醒！');
      }
      epGain += 1;
    }

    // 2. 低目（悔しさ）補償で努力EPが貯まる（後半のブースト＆引き直し資金）
    if (lowCount >= 2) {
      epGain += 2;
      bonuses.push('悔しさをバネに努力EP +2 獲得！');
    } else if (lowCount === 1) {
      epGain += 1;
    }

    // 3. 節目の年（小6・中3）はEP+1
    if (info.year === 6 || info.year === 9) {
      epGain += 1;
    }

    // 4. FEVER（確変）突入・延長判定（12年間で1〜2回、計2〜3学年爆発するメリハリ設計）
    let feverGain = 0;
    if (yearIdx < GR.GRADES_TIMELINE.length - 1) {
      if (wasFever) {
        // FEVER中は金目2つ以上または高数値ゾロ目でのみ稀に +1ターン延長
        if ((goldCount >= 2 && Math.random() < 0.6) || (maxSame >= 3 && highCount >= 2 && Math.random() < 0.5)) {
          feverGain = 1;
        }
      } else {
        if (goldCount >= 2) {
          feverGain = 2;
        } else if (goldCount === 1 && Math.random() < 0.36) {
          feverGain = GR.randInt(1, 2);
        } else if (maxSame >= 3 && Math.random() < 0.50) {
          feverGain = GR.randInt(1, 2);
        } else if (highCount >= 2 && Math.random() < 0.10) {
          feverGain = 1;
        } else if (Math.random() < 0.03) {
          feverGain = 1;
        }
      }
    }

    const totalGain = results.reduce((s, r) => s + r.val, 0);
    return {
      totalGain: totalGain,
      bonuses: bonuses,
      epGain: epGain,
      feverGain: feverGain,
      isFever: maxSame >= 3 || goldCount >= 2 || goldCount === 1 || feverGain > 0
    };
  };

  // スカウト評価
  GR.getScoutEval = function (player, year) {
    const ovr = GR.playerOverall(player);
    if (ovr >= 106) return { label: '12球団競合・伝説級!!', cls: 'eval-legend', clubs: 12 };
    if (ovr >= 92)  return { label: '複数球団競合・超目玉!', cls: 'eval-top', clubs: GR.clamp(Math.round((ovr - 82) / 3), 4, 9) };
    if (ovr >= 78)  return { label: 'ドラフト1位候補', cls: 'eval-d1', clubs: GR.clamp(Math.round((ovr - 74) / 4) + 1, 1, 4) };
    if (ovr >= 64)  return { label: '上位指名候補', cls: 'eval-upper', clubs: 1 };
    if (ovr >= 50)  return { label: '全国区の有望株', cls: 'eval-mid', clubs: 1 };
    if (year <= 6)  return { label: '地元で話題の野球少年', cls: 'eval-kid', clubs: 1 };
    return { label: 'プロ志望の原石', cls: 'eval-kid', clubs: 1 };
  };

  // ドラフト1位契約＆入団会見情報
  GR.buildDraft1Contract = function (player) {
    const ovr = GR.playerOverall(player);
    const ev = GR.getScoutEval(player, 12);

    let clubs = ev.clubs;
    if (player.legendTitle) clubs = 12;

    let signingBonus = '7,500万円';
    let salary = '1,200万円';
    let comment = '将来の中軸を担う逸材として文句なしの1位指名。';

    if (ovr >= 106 || player.legendTitle) {
      signingBonus = '1億円＋出来高5,000万円（球団最高評価）';
      salary = '1,600万円';
      comment = player.legendTitle
        ? '「' + player.legendTitle + '」の名に違わぬ規格外の怪物。球界の歴史を塗り替える存在！'
        : '球界の勢力図を塗り替える世代No.1の超怪物。開幕一軍・即主役は確実！';
    } else if (ovr >= 90) {
      signingBonus = '1億円＋出来高3,000万円';
      salary = '1,500万円';
      comment = '複数球団が競合した超目玉。1年目からタイトル争いに絡む即戦力スター！';
    } else if (ovr >= 76) {
      signingBonus = '1億円';
      salary = '1,400万円';
      comment = '堂々のドラフト1位評価。チームの中心として黄金時代を築く存在。';
    } else {
      signingBonus = '8,500万円';
      salary = '1,200万円';
      comment = 'ポテンシャルを高く評価しての1位指名。プロ入り後の特訓で大化けに期待！';
    }

    let jersey = player.legendJersey;
    if (!jersey) {
      if (player.twoWay) jersey = '17';
      else if (player.role === 'pitcher') jersey = player.mainPos === 'SP' ? '18' : (player.mainPos === 'MR' ? '17' : '19');
      else jersey = GR.pick(['1', '3', '6', '7', '8', '9', '24', '51']);
    }

    return {
      clubs: clubs,
      isContested: clubs >= 2,
      signingBonus: signingBonus,
      salary: salary,
      jersey: jersey,
      comment: comment
    };
  };
})(window);
