// 다국어: 원문(한국어)을 키로 영어·일본어로 바꿔 보여 주는 번역 층. 기본값 = 영어(goo.lang).
// 화면의 글자(텍스트 노드)·aria-label·alt를 감시해서 바뀔 때마다 번역 → 게임 코드는 한국어 원문 그대로 둠.
// 새 문구를 추가하면 D(정확히 같은 문장) 또는 RULES(숫자·이름이 들어가는 문장)에 영어·일본어를 넣는다. Unity: LocalizationTable
export const LANGS = { en: "English", ko: "한국어", ja: "日本語" };
let lang = "en"; try { lang = LANGS[localStorage.getItem("goo.lang")] ? localStorage.getItem("goo.lang") : "en"; } catch {}
export const getLang = () => lang;

// [영어, 일본어]
const D = {
  // 난이도
  "쉬움": ["Easy", "かんたん"], "보통": ["Normal", "ふつう"], "어려움": ["Hard", "むずかしい"], "기준 난이도": ["Standard difficulty", "標準の難易度"],
  "적 체력 70% · 적이 천천히 늘어남 · 하트 +2": ["Enemy HP 70% · Fewer enemies · +2 hearts", "敵HP70%・敵がゆっくり増える・ハート+2"],
  "적 체력 140% · 적이 빨리 늘어남 · 엘리트 자주": ["Enemy HP 140% · More enemies · Frequent elites", "敵HP140%・敵が早く増える・エリート多め"],
  // 스킨
  "말랑 초록": ["Squishy Green", "ぷにグリーン"], "딸기": ["Strawberry", "いちご"], "하늘": ["Sky", "そら"], "해바라기": ["Sunflower", "ひまわり"], "라벤더": ["Lavender", "ラベンダー"],
  "청록": ["Teal", "ティール"], "용사": ["Hero", "勇者"], "복숭아": ["Peach", "もも"], "밤하늘": ["Night Sky", "よぞら"], "레몬": ["Lemon", "レモン"],
  // 업데이트 안내
  "산성액 오류(화면이 초록색만 보이던 문제) · 돌진이 두 번 나가던 문제 수정 · 프레임 안정화": ["Fixed acid crash (all-green screen) · Fixed double dash · Smoother frame rate", "酸の不具合(画面が緑だけ)・ダッシュ2回発動を修正・フレーム安定化"],
  "진행도 자동 저장 + 클라우드 저장(다른 기기에서도 이어서)": ["Auto-save + cloud save (continue on other devices)", "自動セーブ+クラウドセーブ(他の端末でも続きから)"],
  "체력이 가득할 때 하트 = 10초 임시 하트 · 하트 표시 오류 수정": ["Hearts at full HP give a 10s bonus heart · Heart display fix", "HP満タンでハート=10秒の追加ハート・ハート表示を修正"],
  "결과 화면 아이템 결산 · 은은한 조명 · 마나석 결정 그림": ["Loot summary on results · Soft lighting · New mana crystal art", "リザルトの戦利品表示・やわらかな光・マナ石の新グラフィック"],
  "마나석: 필드 곳곳 돌더미를 공격해 캐고 F(줍기)로 주워요": ["Mana stones: break rock piles in the field and pick them up with F", "マナ石:フィールドの岩を攻撃して掘り、F(拾う)で拾おう"],
  "떠돌이 상인: 매일 바뀌는 치장 3개 · 마나석 5개로 즉시 새로고침": ["Wandering Merchant: 3 daily cosmetics · Refresh for 5 mana", "旅の商人:毎日変わる3つの装飾・マナ石5個で即更新"],
  "치장 12종 추가(왕관·티아라·털모자·캡모자 등) · 마나석 스킨 3종": ["12 new hats (crown, tiara, ushanka, cap…) · 3 mana skins", "帽子12種追加(王冠・ティアラ・ウシャンカ・キャップなど)・マナ石スキン3種"],
  "로비 새 배치 · 명예의 전당 황금 트로피 · 숲과 풀 색 정리": ["New lobby layout · Golden trophy in the Hall of Fame · Refreshed forest colors", "ロビーの新配置・殿堂の黄金トロフィー・森と草の色を調整"],
  "적 등장 곡선 완화: 초반 더 많이, 후반 동시 공격 줄임": ["Smoother enemy pacing: more early, fewer late swarms", "敵の出現を調整:序盤は多め、終盤の同時攻撃は控えめ"],
  // 치장
  "밀짚모자": ["Straw Hat", "麦わら帽子"], "왕관": ["Crown", "王冠"], "티아라": ["Tiara", "ティアラ"], "털모자": ["Ushanka", "ウシャンカ"], "캡모자": ["Cap", "キャップ"],
  "베레모": ["Beret", "ベレー帽"], "마법사 모자": ["Wizard Hat", "魔法使いの帽子"], "꽃 머리띠": ["Flower Crown", "花かんむり"], "해적 모자": ["Pirate Hat", "海賊帽"],
  "리본": ["Bow", "リボン"], "바이킹 투구": ["Viking Helm", "バイキングの兜"], "요리사 모자": ["Chef Hat", "コック帽"], "개구리 모자": ["Frog Hat", "カエル帽子"],
  // 로비·마나석
  "떠돌이 상인": ["Wandering Merchant", "旅の商人"], "광부의 곡괭이": ["Miner's Pickaxe", "鉱夫のつるはし"], "돌더미를 칠 때 마나석 2개씩 튀어나옴": ["Rock piles drop 2 mana per hit", "岩を叩くとマナ石が2個ずつ出る"],
  "마나 자석": ["Mana Magnet", "マナマグネット"], "가까운 마나석을 자동으로 주움": ["Auto-collect nearby mana stones", "近くのマナ石を自動で拾う"],
  "워프 게이트": ["Warp Gate", "ワープゲート"], "명예의 전당": ["Hall of Fame", "殿堂"], "점액 제단": ["Slime Altar", "スライムの祭壇"], "슬라임 연못": ["Slime Pond", "スライムの池"],
  "젤리": ["Jelly", "ゼリー"], "마나석": ["Mana", "マナ石"],
  // 영구 강화
  "말랑 체력": ["Squishy Vitality", "ぷにぷに体力"], "최대 하트 +1": ["Max hearts +1", "最大ハート+1"], "단단한 점액": ["Tough Goo", "かたいスライム"], "공격력 +6%": ["Attack +6%", "攻撃力+6%"],
  "미끄러운 발": ["Slippery Feet", "すべる足"], "돌진 2회 충전(연속 돌진)": ["Dash gets 2 charges", "ダッシュ2回チャージ(連続ダッシュ)"],
  "강화석 주머니": ["Gem Pouch", "強化石ぶくろ"], "시작 강화석 +5": ["+5 starting gems", "開始時の強化石+5"], "흡수 체질": ["Absorbent Body", "吸収体質"], "웅덩이 충전량 +20%": ["Puddle charge +20%", "水たまりのチャージ量+20%"],
  "끈끈한 혀": ["Sticky Tongue", "ねばねば舌"], "강화석·웅덩이 끌어오는 범위 +15%": ["Gem & puddle pickup range +15%", "強化石・水たまりの吸い寄せ範囲+15%"],
  "반짝 행운": ["Shiny Luck", "きらきら幸運"], "희귀·영웅 카드 확률 +15%": ["Rare & Epic card chance +15%", "レア・エピックカード確率+15%"],
  "왕 사냥꾼": ["King Hunter", "王狩り"], "보스에게 주는 피해 +10%": ["Damage to bosses +10%", "ボスへのダメージ+10%"],
  "젤리 저금통": ["Jelly Piggy Bank", "ゼリー貯金箱"], "판을 마칠 때 받는 젤리 10% 더 받기": ["+10% jelly at the end of a run", "プレイ終了時のゼリー+10%"],
  "다시 말랑": ["Squish Again", "もういちどぷに"], "쓰러지면 한 번 하트 절반으로 부활": ["Revive once with half hearts", "倒れたら一度だけハート半分で復活"],
  // 도전 과제
  "첫 걸음": ["First Steps", "はじめの一歩"], "판 하나 끝내기": ["Finish a run", "1プレイ終える"], "벌레 왕 퇴치": ["Bug King Down", "虫の王を退治"], "3단계 왕딱정벌레 처치": ["Defeat the King Beetle (Stage 3)", "ステージ3のキングカブトを倒す"],
  "여왕의 몰락": ["Fall of the Queen", "女王の失墜"], "4단계 독침 여왕 처치": ["Defeat the Venom Queen (Stage 4)", "ステージ4の毒針女王を倒す"], "프리즘 정복": ["Prism Conquered", "プリズム制覇"],
  "프리즘 킹 처치(클리어)": ["Defeat the Prism King (clear)", "プリズムキングを倒す(クリア)"], "웅덩이 미식가": ["Puddle Gourmet", "水たまりグルメ"], "웅덩이 누적 100개 흡수": ["Absorb 100 puddles total", "水たまりを累計100個吸収"],
  "대청소": ["Big Cleanup", "大掃除"], "한 판에 300마리 처치": ["Defeat 300 enemies in one run", "1プレイで300体撃破"], "도미노": ["Domino", "ドミノ"], "연쇄 ×8 달성": ["Reach a ×8 chain", "連鎖×8を達成"],
  "멈추지 않는 손": ["Unstoppable", "止まらない手"], "콤보 100 달성": ["Reach a 100 combo", "コンボ100達成"], "단단한 각오": ["Iron Resolve", "かたい決意"], "어려움에서 왕딱정벌레 처치": ["Defeat the King Beetle on Hard", "むずかしいでキングカブトを倒す"],
  // 명예
  "어려움 난이도 첫 클리어": ["First clear on Hard", "むずかしい初クリア"], "용사 슬라임 스킨(슬라임 연못)": ["Hero slime skin (Slime Pond)", "勇者スライムスキン(スライムの池)"],
  "기사": ["Knight", "騎士"], "보통 난이도 첫 클리어": ["First clear on Normal", "ふつう初クリア"], "영구 패시브: 포위당하면 기사가 나와 크게 휘두르기": ["Passive: when surrounded, a knight appears and sweeps", "永久パッシブ:囲まれると騎士が現れて大きく斬る"],
  "모험가": ["Adventurer", "冒険者"], "쉬움 난이도 첫 클리어": ["First clear on Easy", "かんたん初クリア"], "치장: 밀짚모자(기본 슬라임 전용)": ["Hat: Straw Hat (default slime only)", "帽子:麦わら帽子(基本スライム専用)"],
  // 단계·적
  "말랑 들판": ["Squishy Fields", "ぷにぷに草原"], "웅덩이 언덕": ["Puddle Hills", "水たまりの丘"], "끈적 숲": ["Sticky Forest", "ねばねばの森"], "끈적 늪": ["Sticky Swamp", "ねばねば沼"], "산성 동굴": ["Acid Cave", "酸の洞窟"],
  "벌레": ["Bug", "ムシ"], "딱정벌레": ["Beetle", "カブト"], "침뱉이": ["Spitter", "ツバハキ"], "돌격개미": ["Rush Ant", "突撃アリ"], "독달팽이": ["Venom Snail", "毒カタツムリ"],
  "대왕벌레": ["Giant Bug", "大王ムシ"], "도둑 대장": ["Thief Boss", "盗賊の親分"], "왕딱정벌레": ["King Beetle", "キングカブト"], "독침 여왕": ["Venom Queen", "毒針女王"], "프리즘 킹": ["Prism King", "プリズムキング"],
  "점프개구리": ["Jump Frog", "ジャンプガエル"], "폭탄버섯": ["Bomb Shroom", "バクダンキノコ"], "웅덩이 도둑": ["Puddle Thief", "水たまり泥棒"],
  // 스킬
  "돌진": ["Dash", "ダッシュ"], "근접 돌파·카운터": ["Melee breakthrough · Counter", "近接突破・カウンター"],
  "바라보는 방향(마우스는 커서 방향)으로 몸통 박치기 · 예고 중인 적은 카운터 2배": ["Body slam where you face (mouse: toward cursor) · ×2 counter on winding-up enemies", "向いている方向(マウスはカーソル)へ体当たり・予告中の敵はカウンター2倍"],
  "쿨타임 20% 감소": ["Cooldown −20%", "クールタイム20%減少"], "피해 50% 증가": ["Damage +50%", "ダメージ50%増加"], "돌진 끝에 작은 충격파": ["Small shockwave at dash end", "ダッシュの最後に小さな衝撃波"],
  "돌진 후 무적 시간 증가 · 돌진하는 적도 카운터": ["Longer i-frames after dash · Counter charging enemies too", "ダッシュ後の無敵時間増加・突進する敵もカウンター"],
  "연속 돌진": ["Double Dash", "連続ダッシュ"], "돌진 2회 충전(연달아 사용)": ["2 dash charges (back to back)", "ダッシュ2回チャージ(連続使用)"], "충격파 돌진": ["Shockwave Dash", "衝撃波ダッシュ"],
  "넉백 2배 · 끝 충격파 대폭 강화 + 둔화": ["×2 knockback · Much stronger end shockwave + slow", "ノックバック2倍・最後の衝撃波を大幅強化+鈍化"],
  "점액탄": ["Goo Shot", "スライム弾"], "원거리 연사·관통": ["Ranged rapid fire · Pierce", "遠距離連射・貫通"], "가장 가까운 적에게 점액 방울 발사": ["Fires goo drops at the nearest enemy", "一番近い敵にスライム弾を発射"],
  "발사 속도·탄속 증가": ["Faster fire rate & bullets", "発射速度・弾速アップ"], "1회 관통(두 번째 적 70%)": ["Pierces once (70% on 2nd enemy)", "1回貫通(2体目は70%)"], "3발 부채꼴 발사": ["3-way spread shot", "3発扇状に発射"],
  "적중·사거리 끝에서 작게 폭발 + 1초 둔화": ["Small blast on hit/at max range + 1s slow", "命中・射程の端で小爆発+1秒鈍化"], "기관총 모드": ["Machine Gun", "マシンガンモード"],
  "연사력 폭증·무제한 관통, 탄 데미지·크기 감소": ["Huge fire rate · Unlimited pierce, smaller weaker shots", "連射力大幅アップ・無制限貫通、弾の威力・サイズ減少"], "거대 점액포": ["Mega Goo Cannon", "巨大スライム砲"],
  "연사력 감소, 거대 탄이 경로의 모든 적을 밀치며 큰 피해": ["Slower fire, giant shots push and crush everything in their path", "連射力低下、巨大弾が進路の敵をすべて押しのけ大ダメージ"],
  "포식": ["Devour", "捕食"], "근접 처치·스택 회복": ["Melee finisher · Stack healing", "近接撃破・スタック回復"],
  "근처 일반 적 1마리에게 짧게 돌진해 삼킴 + 주변 적 모두 피해 · 3스택마다 하트 1 회복 · 삼킬 때마다 공격력 영구 +3% · 근처에 적이 없으면 삼킨 적을 뱉어 공격(최대 3)": ["Lunge and swallow a nearby normal enemy + damage around · Heal 1 heart every 3 stacks · +3% attack per swallow · Spit swallowed enemies when none are near (max 3)", "近くの通常の敵1体へ短く突進して丸のみ+周囲にダメージ・3スタックごとにハート1回復・丸のみごとに攻撃力+3%・近くに敵がいなければ飲んだ敵を吐いて攻撃(最大3)"],
  "사거리·주변 피해 범위 증가 · 시전 중 피해 50% 감소": ["Longer reach & bigger splash · −50% damage taken while casting", "射程・周囲ダメージ範囲アップ・発動中の被ダメージ50%減"],
  "포식 시 소화액: 주변 약한 피해 + 1.5초 둔화": ["Digestive spray: light damage around + 1.5s slow", "捕食時の消化液:周囲に弱いダメージ+1.5秒鈍化"], "체력 20% 이하 엘리트도 포식(2스택)": ["Devour elites under 20% HP (2 stacks)", "HP20%以下のエリートも捕食(2スタック)"],
  "회복 시 3초 '포만감': 이동·공격 속도 증가": ["On heal: 3s 'Full' – faster move & attack", "回復時に3秒の『満腹』:移動・攻撃速度アップ"], "폭식": ["Gluttony", "暴食"], "회복 요구 2스택 · 포식 쿨타임 감소": ["Heal every 2 stacks · Shorter cooldown", "回復に必要なスタック2・捕食のクールタイム減少"],
  "특수 소화": ["Special Digestion", "特殊消化"], "회복 시 5초 방어막 + 방사능 오라 지속 피해": ["On heal: 5s shield + radioactive aura", "回復時に5秒バリア+放射能オーラの継続ダメージ"],
  "분열": ["Split", "分裂"], "고기방패·견제": ["Meat shield · Harass", "肉の盾・けん制"],
  "미니 2마리로 분열(6초) · 다시 누르면 2배로 분열(최대 3번) · 미니마다 스킬을 따로 시전 · 적 공격을 1대씩 대신 맞는 고기방패": ["Split into 2 minis (6s) · Press again to double (up to 3 times) · Each mini casts your skills · Minis take hits for you", "ミニ2体に分裂(6秒)・もう一度押すと2倍に分裂(最大3回)・ミニごとにスキルを発動・敵の攻撃を1回ずつ肩代わり"],
  "첫 분열 3마리": ["First split: 3 minis", "最初の分裂3体"], "첫 분열 4마리 · 미니가 소멸할 때 작은 폭발": ["First split: 4 · Minis pop with a small blast", "最初の分裂4体・ミニが消えるとき小爆発"],
  "첫 분열 5마리 · 미니 점액탄 연사 증가": ["First split: 5 · Minis shoot faster", "最初の分裂5体・ミニのスライム弾連射アップ"], "첫 분열 6마리 · 분열 시간 +3초": ["First split: 6 · Split lasts +3s", "最初の分裂6体・分裂時間+3秒"],
  "군단화": ["Legion", "軍団化"], "분열 시간 2배 · 미니 점액탄 2회 관통": ["×2 split time · Mini shots pierce twice", "分裂時間2倍・ミニのスライム弾2回貫通"], "변이 융합": ["Mutant Fusion", "変異融合"],
  "분열 대신 거대 킹 슬라임 동료: 어그로 + 광역 내려찍기": ["Instead of splitting, summon a giant King Slime ally: taunt + area slam", "分裂の代わりに巨大キングスライムの仲間:挑発+範囲たたきつけ"],
  "점액질 폭탄": ["Goo Bomb", "スライム爆弾"], "광역 폭발·군중 제어": ["Area blast · Crowd control", "範囲爆発・群衆制御"],
  "전방 목표 지점에 묵직한 점액 덩어리를 포물선 투척 · 넓은 범위 폭발": ["Lob a heavy goo glob ahead · Wide explosion", "前方の目標地点に重いスライムの塊を放物線で投げる・広範囲爆発"],
  "폭발 범위 +25% · 휘말린 적 2초간 30% 둔화": ["Blast radius +25% · 30% slow for 2s", "爆発範囲+25%・巻き込んだ敵を2秒間30%鈍化"], "착탄 시 사방으로 작은 점액 방울 4개": ["Splashes 4 small goo drops on impact", "着弾時に四方へ小さなスライム玉4個"],
  "폭발 중심부의 적은 1초 '속박'(이동·공격 불가)": ["Enemies at the center are rooted for 1s", "爆発の中心の敵は1秒『拘束』(移動・攻撃不可)"], "둔화·속박 상태의 적에게 치명타 1.5배": ["×1.5 crit on slowed or rooted enemies", "鈍化・拘束中の敵にクリティカル1.5倍"],
  "집속탄": ["Cluster Bomb", "クラスター弾"], "한 번에 3발 부채꼴 투척 (탄당 피해 소폭 감소)": ["Throw 3 in a spread (slightly less damage each)", "一度に3発扇状に投げる(1発の威力は少し減少)"], "메가톤 점액탄": ["Megaton Goo", "メガトンスライム弾"],
  "거대 투사체 · 범위와 피해 2배 · 폭발 지점으로 강하게 끌어당김 · 쿨타임 소폭 증가": ["Giant projectile · ×2 area & damage · Pulls enemies in · Slightly longer cooldown", "巨大な弾・範囲とダメージ2倍・爆発地点へ強く引き寄せる・クールタイム少し増加"],
  "산성액": ["Acid", "酸"], "장판·투척": ["Puddles · Throw", "床・投てき"], "이동 경로에 산성 장판(지속 피해) + 주기적 산성 폭탄 투척": ["Leave acid puddles as you move + throw acid bombs", "移動経路に酸の床(継続ダメージ)+定期的に酸の爆弾を投げる"],
  "장판 지속시간·크기 증가": ["Longer, larger puddles", "床の持続時間・サイズアップ"], "장판 위 적이 받는 피해 20% 증가": ["+20% damage to enemies on puddles", "床の上の敵への被ダメージ20%増加"],
  "폭탄 2연속 + 착탄 시 산성 방울 튐": ["Double bombs + acid splash", "爆弾2連続+着弾時に酸のしずく"], "장판 위에서 죽은 적 자리에 새 장판(연쇄 확장)": ["Enemies dying on puddles leave new ones", "床の上で倒れた敵の場所に新しい床(連鎖拡大)"],
  "맹독성 부식": ["Toxic Corrosion", "猛毒の腐食"], "장판 피해·주기 대폭 증가 + 강한 둔화": ["Much stronger puddles + heavy slow", "床のダメージ・頻度を大幅アップ+強い鈍化"], "산성 유탄 발사기": ["Acid Launcher", "酸のグレネードランチャー"],
  "투척 주기 대폭 단축·사거리 증가, 직격 시 큰 폭발": ["Much faster throws & range, big blast on direct hit", "投てき間隔を大幅短縮・射程アップ、直撃で大爆発"],
  // 카드
  "일반": ["Common", "コモン"], "희귀": ["Rare", "レア"], "영웅": ["Epic", "エピック"], "전설": ["Legendary", "レジェンド"],
  "말랑 심장": ["Squishy Heart", "ぷにぷにハート"], "최대 하트 +1, 하트 1 회복": ["Max hearts +1, heal 1", "最大ハート+1、ハート1回復"], "젤리 간식": ["Jelly Snack", "ゼリーおやつ"], "하트 2 회복": ["Heal 2 hearts", "ハート2回復"],
  "미끄덩": ["Slick", "つるん"], "이동 속도 +8%": ["Move speed +8%", "移動速度+8%"], "단단해짐": ["Harden", "かたくなる"], "모든 피해 +10%": ["All damage +10%", "全ダメージ+10%"],
  "빠른 반죽": ["Quick Dough", "はやいこね"], "모든 쿨타임 8% 빨리 참": ["All cooldowns 8% faster", "全クールタイム8%短縮"], "끈끈 자석": ["Sticky Magnet", "ねばねば磁石"], "강화석·웅덩이 흡수 범위 +60%": ["Gem & puddle pickup range +60%", "強化石・水たまりの吸収範囲+60%"],
  "불타는 점액": ["Burning Goo", "燃えるスライム"], "빨강 효과: 화상 피해 +60%": ["Red: burn damage +60%", "赤の効果:やけどダメージ+60%"], "차가운 점액": ["Chilly Goo", "冷たいスライム"], "파랑 효과: 둔화 더 강하고 길게": ["Blue: stronger, longer slow", "青の効果:鈍化をより強く長く"],
  "번쩍 점액": ["Flash Goo", "ピカッとスライム"], "노랑 효과: 쿨타임 가속 +15%": ["Yellow: cooldown boost +15%", "黄の効果:クール加速+15%"], "예민한 혀": ["Keen Tongue", "敏感な舌"], "색 효과가 켜지는 칸 -1": ["Color effects need 1 less", "色効果の発動ラインー1"],
  "오래 머금기": ["Hold It In", "長く含む"], "색 게이지가 35% 천천히 줄어듦": ["Color gauges drain 35% slower", "色ゲージの減りが35%遅い"], "큰 입": ["Big Mouth", "大きな口"], "웅덩이 1개당 충전 +30%": ["+30% charge per puddle", "水たまり1個のチャージ+30%"],
  "화염 터짐": ["Burn Burst", "炎の破裂"], "화상 중인 적이 쓰러지면 폭발": ["Burning enemies explode on death", "やけど中の敵が倒れると爆発"], "얼음 깨기": ["Ice Breaker", "アイスブレイク"], "둔화된 적이 받는 피해 +30%": ["+30% damage to slowed enemies", "鈍化した敵への被ダメージ+30%"],
  "과충전": ["Overcharge", "過充電"], "노랑이 켜져 있으면 이동 +15%·피해 +15%": ["With yellow on: move +15%, damage +15%", "黄が点灯中は移動+15%・ダメージ+15%"], "무지개 점액": ["Rainbow Goo", "虹色スライム"], "세 색이 모두 켜지면 피해 +40%": ["All three colors on: damage +40%", "3色すべて点灯でダメージ+40%"],
  "맛있는 웅덩이": ["Tasty Puddle", "おいしい水たまり"], "포식하면 삼킨 적 색 게이지 +2": ["Devouring adds +2 to that enemy's color", "捕食すると飲んだ敵の色ゲージ+2"], "물보라 돌진": ["Splash Dash", "しぶきダッシュ"], "돌진 중엔 웅덩이를 3배 넓게 흡수": ["Absorb puddles 3× wider while dashing", "ダッシュ中は水たまりを3倍広く吸収"],
  "탱탱한 껍질": ["Bouncy Skin", "ぷるぷるの皮"], "최대 하트 +1 · 모든 피해 +8%": ["Max hearts +1 · All damage +8%", "最大ハート+1・全ダメージ+8%"], "번개 점액": ["Lightning Goo", "いなずまスライム"], "이동 +10% · 쿨타임 10% 빨리 참": ["Move +10% · Cooldowns 10% faster", "移動+10%・クールタイム10%短縮"],
  "왕의 점액": ["Royal Goo", "王のスライム"], "모든 피해 +35%": ["All damage +35%", "全ダメージ+35%"], "폭주 반죽": ["Rampage Dough", "暴走こね"], "모든 쿨타임 30% 빨리 참": ["All cooldowns 30% faster", "全クールタイム30%短縮"],
  "불사의 젤리": ["Undying Jelly", "不死のゼリー"], "황금 심장": ["Golden Heart", "黄金のハート"], "최대 하트 +2, 하트 모두 회복": ["Max hearts +2, full heal", "最大ハート+2、ハート全回復"],
  "삼원색 폭주": ["Tricolor Frenzy", "三原色の暴走"], "세 색 게이지 즉시 가득 · 줄어드는 속도 절반": ["All three gauges full · Drain halved", "3色ゲージを即満タン・減る速さ半分"],
  "점액 덩어리": ["Goo Lump", "スライムの塊"], "모든 피해 +4%": ["All damage +4%", "全ダメージ+4%"],
  // 색
  "빨강": ["Red", "赤"], "화상": ["Burn", "やけど"], "파랑": ["Blue", "青"], "둔화": ["Slow", "鈍化"], "노랑": ["Yellow", "黄"], "공속": ["Haste", "加速"], "가속": ["Haste", "加速"], "보라": ["Purple", "紫"], "전체": ["All", "全色"],
  // 연출 토글(디버그)
  "히트 스톱": ["Hit stop", "ヒットストップ"], "흰 번쩍임": ["White flash", "白フラッシュ"], "넉백": ["Knockback", "ノックバック"], "효과음 피치·합치기": ["SFX pitch & merge", "効果音ピッチ・まとめ"],
  "화면 흔들림": ["Screen shake", "画面の揺れ"], "파편·숫자": ["Debris & numbers", "破片・数字"], "쇼크웨이브·슬로": ["Shockwave & slow-mo", "衝撃波・スロー"],
  // 설정·안내
  "자동": ["Auto", "自動"], "가로 고정": ["Landscape", "横固定"], "세로 고정": ["Portrait", "縦固定"],
  "점액 제단이 열렸어요!": ["The Slime Altar is open!", "スライムの祭壇が開いた!"], "젤리로 영구 강화 · 로비 오른쪽": ["Permanent upgrades with jelly · Right side of the lobby", "ゼリーで永久強化・ロビーの右側"],
  "웅덩이 색이 열렸어요!": ["Puddle colors unlocked!", "水たまりの色が解放!"], "같은 색을 모으면 모든 공격에 효과": ["Collect a color to power up every attack", "同じ色を集めると全攻撃に効果"],
  "도전 과제가 열렸어요!": ["Achievements unlocked!", "チャレンジが解放!"], "점액 제단에서 확인": ["Check them at the Slime Altar", "スライムの祭壇で確認"], "보스 처치 시 기술 해금": ["Defeat bosses to unlock skills", "ボス撃破でスキル解放"],
  "시작": ["Start", "スタート"], "켬": ["On", "オン"], "끔": ["Off", "オフ"], "개발자 옵션이 설정에 나타났어요": ["Developer options now in Settings", "開発者オプションが設定に表示されました"],
  "기록된 에러가 없어요": ["No errors logged", "記録されたエラーはありません"], "모두 해금 + 젤리·마나석 무제한": ["Everything unlocked + unlimited jelly & mana", "すべて解放+ゼリー・マナ石無制限"],
  "진행도 자동 저장: 클라우드 연결됨": ["Auto-save: cloud connected", "自動セーブ:クラウド接続中"], "진행도 자동 저장: 이 기기(클라우드 연결 실패)": ["Auto-save: this device (cloud failed)", "自動セーブ:この端末(クラウド接続失敗)"],
  "진행도 자동 저장: 이 기기": ["Auto-save: this device", "自動セーブ:この端末"], "클라우드 저장을 불러왔어요": ["Cloud save loaded", "クラウドセーブを読み込みました"],
  "완료": ["Done", "完了"], "마나석은 필드의 파란 돌더미를 공격해서 캐요 · 스킨은 슬라임 연못, 치장은 떠돌이 상인": ["Mine mana from blue rock piles in the field · Skins at the Slime Pond, hats at the Merchant", "マナ石はフィールドの青い岩を攻撃して掘ろう・スキンはスライムの池、帽子は旅の商人"],
  "구매함": ["Owned", "購入済み"], "오늘 물건은 다 팔렸어요. 내일 다시 와요!": ["Sold out for today. Come back tomorrow!", "今日の品物は売り切れ。また明日!"],
  "일시정지": ["Paused", "一時停止"], "설정": ["Settings", "設定"], "보스 보상! 전설 카드": ["Boss reward! Legendary card", "ボス報酬!レジェンドカード"], "강화 카드!": ["Upgrade cards!", "強化カード!"],
  "전설 1장 확정 · 한 장을 골라요": ["1 Legendary guaranteed · Pick one", "レジェンド1枚確定・1枚選ぼう"], "한 장을 골라요 · 강화석이 모일 때마다 나와요": ["Pick one · Appears whenever you collect enough gems", "1枚選ぼう・強化石が貯まるたびに出る"],
  "스킬": ["Skill", "スキル"], "웅덩이": ["Puddles", "水たまり"], "시너지": ["Synergy", "シナジー"], "패시브": ["Passive", "パッシブ"], "치장": ["Hats", "帽子"],
  "다음: 진화 분기 선택": ["Next: choose an evolution", "次:進化の分岐を選ぶ"], "최종 진화": ["Final evolution", "最終進化"], "강화석이 모이면 나오는 카드에서 강화돼요": ["Upgraded through cards you get from gems", "強化石で出るカードで強化されます"],
  "보스전": ["Boss fight", "ボス戦"], "클리어!": ["Clear!", "クリア!"], "녹아내렸다": ["Melted…", "とけちゃった"], "다시 하기": ["Retry", "もう一度"],
  "처치": ["Kills", "撃破"], "보스": ["Boss", "ボス"], "최대 콤보": ["Max combo", "最大コンボ"], "최대 연쇄": ["Max chain", "最大連鎖"], "달성": ["Done", "達成"], "명예": ["Honor", "名誉"], "더 있음": ["more", "ほか"],
  "웅덩이를 밟으면 그 색 게이지가 차요.": ["Step on puddles to fill that color's gauge.", "水たまりを踏むとその色のゲージがたまる。"], "흰 눈금": ["white mark", "白い目盛り"],
  "을 넘기면 모든 공격에 효과! (게이지를 누르면 설명)": [" – pass it to power up every attack! (Tap the gauge for info)", "を超えると全攻撃に効果!(ゲージを押すと説明)"],
  "새 기술!": ["New skill!", "新スキル!"], "웅덩이를 훔쳤다!": ["Puddle stolen!", "水たまりを盗まれた!"], "기사의 일격!": ["Knight's strike!", "騎士の一撃!"], "다시 말랑!": ["Squish again!", "もういちどぷに!"], "+1 임시": ["+1 bonus", "+1 一時"],
  "보스 등장!": ["Boss incoming!", "ボス出現!"], "분노!": ["Enraged!", "怒り!"], "멋져요!": ["Nice!", "ナイス!"], "굉장해요!": ["Great!", "すごい!"], "미쳤다!": ["Insane!", "ヤバい!"], "전설!": ["Legendary!", "伝説!"], "최고!": ["Awesome!", "最高!"],
  "트리플!": ["Triple!", "トリプル!"], "쿼드라!": ["Quadra!", "クアドラ!"], "스킨": ["Skins", "スキン"], "퍼펙트!": ["Perfect!", "パーフェクト!"], "카운터!": ["Counter!", "カウンター!"],
  "상호작용": ["Interact", "調べる"], "줍기": ["Pick up", "拾う"], "계속하기": ["Resume", "つづける"], "다시 시작": ["Restart", "やり直す"], "배경음악": ["Music", "BGM"], "효과음": ["Sound", "効果音"],
  "화면 방향": ["Orientation", "画面の向き"], "로비로 (도망가기)": ["Back to lobby (Flee)", "ロビーへ(逃げる)"], "조작 가이드": ["Controls", "操作ガイド"],
  "개발자: 모두 해금": ["Dev: Unlock all", "開発者:すべて解放"], "개발자: 에러 로그": ["Dev: Error log", "開発者:エラーログ"], "개발자: 강화 창 무료 강화": ["Dev: Free upgrades", "開発者:強化無料"],
  "모바일": ["Mobile", "モバイル"], "이동": ["Move", "移動"], "공격 스킬 (버튼 3개)": ["Attack skills (3 buttons)", "攻撃スキル(ボタン3つ)"], "스킬 1 (처음엔 돌진)": ["Skill 1 (Dash at first)", "スキル1(最初はダッシュ)"],
  "엔터": ["Enter", "Enter"], "좌클릭": ["Left click", "左クリック"], "스킬 2": ["Skill 2", "スキル2"], "스킬 3": ["Skill 3", "スキル3"], "로비 오브젝트 상호작용": ["Interact in lobby / pick up", "ロビーで調べる・拾う"],
  "슬라임 강화 창": ["Slime upgrades", "スライム強化"], "설정 · 창 닫기": ["Settings · Close", "設定・閉じる"],
  "웅덩이: 같은 색을 흰 눈금까지 모으면 모든 공격에 효과(빨강 화상 · 파랑 둔화 · 노랑 쿨타임 가속). 게이지를 누르면 설명.": ["Puddles: fill a color to the white mark to power up every attack (red burn · blue slow · yellow haste). Tap the gauge for info.", "水たまり:同じ色を白い目盛りまで集めると全攻撃に効果(赤やけど・青鈍化・黄クール加速)。ゲージを押すと説明。"],
  "빈 칸의 키를 누르면 강화 창이 열려요. 누르고 있으면 준비될 때마다 사용돼요. 숫자 1~7 = 연출 켜고 끄기(디버그).": ["Press an empty slot's key to open upgrades. Hold to use whenever ready. Keys 1–7 toggle effects (debug).", "空き枠のキーで強化画面。押しっぱなしで準備でき次第使用。数字1〜7=演出の切り替え(デバッグ)。"],
  "왼쪽 아무 곳: 조이스틱": ["Anywhere on the left: joystick", "左側どこでも:ジョイスティック"], "오른쪽 아래: 스킬 3개": ["Bottom right: 3 skills", "右下:スキル3つ"], "드래그": ["Drag", "ドラッグ"],
  "화면 왼쪽 절반 어디서든 끌면 원형 조이스틱으로 이동": ["Drag anywhere on the left half to move", "画面左半分のどこでもドラッグで移動"], "위 원": ["Top circle", "上の丸"], "슬롯 1 (처음엔 돌진)": ["Slot 1 (Dash at first)", "スロット1(最初はダッシュ)"],
  "아래 두 원": ["Bottom circles", "下の2つの丸"], "슬롯 2 · 3 (적을 처치하면 열려요)": ["Slots 2 · 3 (unlock by defeating enemies)", "スロット2・3(敵を倒すと開く)"], "로비에서 오브젝트 가까이 가면 나타나요": ["Appears near lobby objects", "ロビーでオブジェクトに近づくと表示"],
  "스킬은 화면 안의 가장 가까운 적을 자동으로 노려요.": ["Skills auto-aim at the nearest on-screen enemy.", "スキルは画面内の一番近い敵を自動で狙います。"],
  "웅덩이: 같은 색을 흰 눈금까지 모으면 모든 공격에 효과(빨강 화상 · 파랑 둔화 · 노랑 쿨타임 가속). 왼쪽 위 게이지를 누르면 설명.": ["Puddles: fill a color to the white mark to power up every attack (red burn · blue slow · yellow haste). Tap the top-left gauge for info.", "水たまり:同じ色を白い目盛りまで集めると全攻撃に効果(赤やけど・青鈍化・黄クール加速)。左上のゲージを押すと説明。"],
  "장착 슬롯": ["Equipped", "装備スロット"], "스킬 목록": ["Skills", "スキル一覧"], "한 번 누르면 장착 · 슬롯으로 끌어다 놓기 · 길게 누르면 설명 · 장착된 슬롯을 누르면 설명 · 강화는 카드로": ["Tap to equip · Drag to a slot · Hold for info · Tap an equipped slot for info · Upgrade with cards", "タップで装備・スロットへドラッグ・長押しで説明・装備中のスロットを押すと説明・強化はカードで"],
  "업데이트": ["Update", "アップデート"], "확인": ["OK", "OK"], "개발자 옵션": ["Developer options", "開発者オプション"], "숨겨진 개발자 옵션을 켤까요? 설정 창에 나타나요.": ["Turn on hidden developer options? They'll appear in Settings.", "隠し開発者オプションをオンにしますか?設定に表示されます。"],
  "켜기": ["Turn on", "オンにする"], "그만두기": ["Cancel", "やめる"], "영구 강화": ["Upgrades", "永久強化"], "스킬 해금": ["Skills", "スキル解放"], "도전 과제": ["Achievements", "チャレンジ"],
  "에러 로그": ["Error log", "エラーログ"], "로그 지우기": ["Clear log", "ログを消す"], "오늘의 치장 · 매일 바뀌어요": ["Today's hats · Changes daily", "今日の帽子・毎日変わります"], "마나석 5 · 지금 새로고침": ["5 mana · Refresh now", "マナ石5・今すぐ更新"],
  "출발 준비": ["Get Ready", "出発準備"], "시작 기술 하나 · 보스를 잡을 때마다 기술이 하나씩 늘어나요": ["Pick 1 starting skill · Gain a skill per boss", "開始スキル1つ・ボスを倒すたびにスキルが増える"],
  "난이도를 누르면 출발": ["Pick a difficulty to start", "難易度を押すと出発"], "돌아가기": ["Back", "もどる"], "웅덩이 색": ["Puddle colors", "水たまりの色"],
  "적을 쓰러뜨린 자리에 그 적 색 웅덩이가 생겨요. 밟으면 그 색 게이지가 차고,": ["Defeated enemies leave puddles of their color. Step on them to fill that gauge;", "倒した敵の場所にその色の水たまりができる。踏むとその色のゲージがたまり、"],
  "을 넘기면 그 색 효과가": [" – past it, that color's effect powers", "を超えるとその色の効果が"], "모든 공격": ["every attack", "すべての攻撃"],
  "에 붙어요. 게이지는 천천히 줄어서 계속 밟아야 유지돼요.": [". Gauges drain slowly, so keep stepping on puddles.", "に付く。ゲージはゆっくり減るので踏み続けよう。"],
  "보라 웅덩이(엘리트·보스) = 세 색 모두 충전. 색을 바꾸는 보스는": ["Purple puddles (elites & bosses) charge all three. Color-shifting bosses take far more damage when the", "紫の水たまり(エリート・ボス)=3色すべてチャージ。色が変わるボスは"],
  "같은 색": ["same color", "同じ色"], "이 켜져 있을 때 훨씬 아프게 맞아요. 강화 카드로 색 효과를 키울 수 있어요.": [" is on. Cards can boost color effects.", "が点灯中だと大ダメージ。強化カードで色効果を伸ばせます。"],
  "가로 화면을 추천해요": ["Landscape recommended", "横画面がおすすめ"], "폰을 가로로 돌리면 더 넓게 보여요.": ["Turn your phone sideways for a wider view.", "スマホを横にすると広く見えます。"], "설정에서 언제든 바꿀 수 있어요.": ["You can change this anytime in Settings.", "設定でいつでも変更できます。"],
  "가로 화면으로 고정": ["Lock landscape", "横画面に固定"], "세로 그대로": ["Keep portrait", "縦のまま"], "이어하기": ["Continue", "つづきから"], "로비로": ["To lobby", "ロビーへ"], "강화석": ["Gems", "強化石"],
  "웅덩이 색 게이지 (누르면 설명)": ["Puddle gauges (tap for info)", "水たまりゲージ(押すと説明)"], "설정 (Esc)": ["Settings (Esc)", "設定(Esc)"], "슬라임 강화 (R)": ["Slime upgrades (R)", "スライム強化(R)"],
  "시작 (난이도 선택)": ["Start (choose difficulty)", "スタート(難易度選択)"], "마나석 줍기": ["Pick up mana", "マナ石を拾う"], "스킬 1": ["Skill 1", "スキル1"], "닫기": ["Close", "閉じる"], "배경음악 음량": ["Music volume", "BGM音量"],
  "효과음 음량": ["Sound volume", "効果音音量"], "배경음악 음소거": ["Mute music", "BGMミュート"], "효과음 음소거": ["Mute sound", "効果音ミュート"], "상호작용 버튼": ["Interact", "調べる"],
  "잠김": ["Locked", "ロック"], "모든 스킨": ["All skins", "全スキン"], "일반 · 머리 치장 · 모든 스킨": ["Common · Hat · All skins", "コモン・帽子・全スキン"], "최대": ["MAX", "MAX"],
  "보스 보상": ["Boss reward", "ボス報酬"], "처음부터 사용": ["Available from the start", "最初から使える"], "모든 단계 클리어": ["All stages cleared", "全ステージクリア"],
  "언어": ["Language", "言語"], "Language": ["Language", "Language"],
  "언어 선택: 영어(기본)·한국어·일본어 · 도트 글꼴 내장 · 새 타이틀 화면": ["Languages: English (default), Korean, Japanese · Built-in pixel font · New title screen", "言語選択:英語(標準)・韓国語・日本語・ドットフォント内蔵・新タイトル画面"],
  "도망가도 젤리·마나석은 모두 정산(진행도만 잃음) · 게임 아이콘": ["Fleeing keeps all jelly & mana (only the run is lost) · Game icon", "逃げてもゼリー・マナ石はすべて精算(進行だけ失う)・ゲームアイコン"],
  "점액 묻히기·연쇄 폭발": ["Goop · Chain blasts", "粘液付着・連鎖爆発"],
  "가장 가까운 적에게 점액탄 · 적중 시 2초간 이동 속도 20% 감소": ["Fires goo at the nearest enemy · hit slows it 20% for 2s", "一番近い敵へ粘液弾・命中で2秒間移動速度20%低下"],
  "적중한 적에게 점액이 묻음 · 점액 묻은 적이 죽으면 주변 적 2마리에게 튐": ["Hits coat enemies in goop · when a gooped enemy dies, goop splashes to 2 nearby", "命中した敵に粘液が付く・付いた敵が倒れると周りの2体に飛び散る"],
  "점액 묻은 적은 3초 뒤 폭발 · 주변 피해 + 점액 확산": ["Gooped enemies burst after 3s · area damage + goop spreads", "粘液が付いた敵は3秒後に爆発・周囲にダメージ+粘液拡散"],
  "적중 지점에 작은 점액 웅덩이(둔화·지속 피해)": ["Leaves a small goo puddle on hit (slow · damage over time)", "命中地点に小さな粘液だまり(鈍化・継続ダメージ)"],
  "점액 재앙": ["Goo Plague", "粘液災厄"],
  "감염: 닿은 적에게 전염 · 감염된 적이 죽으면 대폭발(감염 수만큼 강해짐) · 8연쇄면 거대 폭발": ["Infection spreads by touch · infected deaths explode (stronger per infected) · 8-chain = giant blast", "感染:触れた敵にうつる・感染した敵が倒れると大爆発(感染数で強化)・8連鎖で巨大爆発"],
  "점액 폭군": ["Goo Tyrant", "粘液暴君"],
  "응축: 맞을수록 느려짐 · 5중첩이면 점액 구체에 가뒀다가 압축 폭발 + 주변 끌어당김": ["Condense: each hit slows more · at 5 stacks, traps in a goo sphere that implodes + pulls in", "凝縮:当たるほど鈍化・5重で粘液球に閉じ込め圧縮爆発+引き寄せ"],
  "분열체 소환·물량": ["Summon splits · Swarm", "分裂体召喚・物量"],
  "분열체 2마리 소환 · 가까운 적에게 돌진해 접촉 피해(본체 공격력 30%)": ["Summons 2 splits that ram nearby enemies (30% of your attack)", "分裂体2体を召喚・近くの敵に突進して接触ダメージ(本体攻撃力30%)"],
  "분열체가 적을 처치하면 확률로 새 분열체 · 최대 4마리 · 지속시간 증가": ["Split kills may spawn a new split · up to 4 · longer duration", "分裂体が倒すと確率で新たな分裂体・最大4体・持続時間増加"],
  "본체가 공격하면 분열체도 같은 대상을 공격 · 피해 40%": ["Splits strike whatever you attack · 40% damage", "本体が攻撃すると分裂体も同じ対象を攻撃・ダメージ40%"],
  "분열체끼리 가까우면 공격 속도 증가 · 적에게 달라붙어 지속 피해 · 사라질 때 작은 폭발": ["Clustered splits attack faster · they latch on for damage over time · pop when they vanish", "分裂体同士が近いと攻撃速度アップ・敵に張り付き継続ダメージ・消える時に小爆発"],
  "무한 증식": ["Endless Brood", "無限増殖"],
  "최대 8마리 · 처치 시 확률로 2마리 · 처치할수록 공격력 증가 · 6마리 이상이면 동시 돌진": ["Up to 8 · kills may spawn 2 · stronger with each kill · 6+ splits rush together", "最大8体・撃破で確率で2体・倒すほど攻撃力アップ・6体以上で一斉突進"],
  "완전체 복제": ["Perfect Clone", "完全体複製"],
  "최대 2마리 · 본체 스킬을 똑같이 복제해 사용 · 공격력·체력 대폭 증가 · 사라질 때 강력한 폭발": ["Up to 2 · they copy your skills · much more attack and HP · big blast when they vanish", "最大2体・本体のスキルをそのまま複製・攻撃力と体力が大幅アップ・消える時に強力な爆発"],
  "점액 폭탄": ["Goo Bomb", "スライム爆弾"],
  "시한 폭발·군중 제어": ["Timed blast · Crowd control", "時限爆発・群衆制御"],
  "착탄 1.5초 뒤 폭발 · 주변 피해 + 둔화": ["Explodes 1.5s after landing · area damage + slow", "着弾1.5秒後に爆発・周囲にダメージ+鈍化"],
  "폭발과 함께 점액 파편 4개가 사방으로 튀어 추가 피해": ["The blast flings 4 goo shards for extra damage", "爆発と同時に粘液の破片4つが四方に飛び追加ダメージ"],
  "폭발 지점에 5초간 점액 웅덩이(이동 속도 40% 감소·지속 피해)": ["Leaves a goo puddle for 5s (40% slow · damage over time)", "爆発地点に5秒間粘液だまり(移動速度40%低下・継続ダメージ)"],
  "폭발 지점에서 작은 점액 폭탄 3개가 적을 추적해 폭발": ["3 mini goo bombs chase enemies and explode", "爆発地点から小さな粘液爆弾3つが敵を追って爆発"],
  "점액 블랙홀": ["Goo Black Hole", "粘液ブラックホール"],
  "폭발하면 소용돌이가 적을 끌어당기며 지속 피해 · 3초 뒤 흡수한 적 수만큼 강한 대폭발": ["The blast opens a vortex that pulls and hurts · after 3s, a huge blast scaled by enemies caught", "爆発すると渦が敵を引き寄せ継続ダメージ・3秒後に吸い込んだ数だけ強い大爆発"],
  "점액 군락": ["Goo Colony", "粘液コロニー"],
  "폭발 지점에서 작은 슬라임 3마리 탄생 · 적을 쫓아가 자폭 · 처치 시 확률로 증식(최대 8)": ["3 little slimes hatch from the blast · they chase and self-destruct · kills may breed more (max 8)", "爆発地点から小さなスライム3体誕生・敵を追って自爆・倒すと確率で増殖(最大8)"],
  "부식·지속 피해·보스 공략": ["Corrosion · DoT · Boss killer", "腐食・継続ダメージ・ボス攻略"],
  "전방으로 산성액 발사 · 적중한 적에게 피해 + 3초 지속 피해(본체 공격력 40%)": ["Fires acid forward · hit + 3s damage over time (40% of your attack)", "前方へ酸液を発射・命中ダメージ+3秒継続ダメージ(本体攻撃力40%)"],
  "산성에 걸린 적의 방어력 15% 감소 · 지속시간 +2초 · 다시 맞히면 갱신": ["Acid lowers armor 15% · +2s duration · re-hits refresh it", "酸を浴びた敵の防御力15%低下・持続時間+2秒・再命中で更新"],
  "산성이 끝나면 작은 폭발 · 주변 적에게 산성 전염(지속 피해의 50%)": ["When acid ends it pops · spreads acid nearby (50% of its DoT)", "酸が切れると小爆発・周囲の敵に酸が感染(継続ダメージの50%)"],
  "산성액이 바닥에 5초간 고임 · 지대 안 적 지속 피해 + 방어력 감소 · 겹치면 피해 증가": ["Acid pools for 5s · damage + armor down inside · overlapping pools stack", "酸液が床に5秒たまる・範囲内の敵に継続ダメージ+防御力低下・重なるとダメージ増加"],
  "부식성 재앙": ["Corrosive Plague", "腐食災厄"],
  "산성 지대 대폭 확대 · 주변에 자동 전염 · 산성 걸린 적이 죽으면 산성 폭발 · 10연쇄면 거대 폭발": ["Much bigger acid pools · acid spreads on its own · acid deaths explode · 10-chain = giant blast", "酸の範囲が大幅拡大・周囲へ自動感染・酸の敵が倒れると酸爆発・10連鎖で巨大爆発"],
  "절대 용해": ["Total Dissolve", "絶対溶解"],
  "맞힐수록 산성 중첩(방어력 감소 증가, 최대 30%) · 최대 중첩이면 몸을 녹이는 폭발(보스 추가 피해)": ["Hits stack acid (more armor down, max 30%) · at max, a melting blast (bonus vs bosses)", "当てるほど酸が重なる(防御低下増加・最大30%)・最大で体を溶かす爆発(ボスに追加ダメージ)"],
  "내려찍기": ["Ground Slam", "叩きつけ"],
  "도약·충격파·마무리": ["Leap · Shockwave · Finisher", "跳躍・衝撃波・とどめ"],
  "균열 강타: 도약 후 내려찍어 작은 충격파 · 주변 적 피해": ["Crack Strike: leap and slam for a small shockwave · hits nearby enemies", "亀裂強打:跳んで叩きつけ小さな衝撃波・周囲の敵にダメージ"],
  "지진의 파동: 충격파 범위 증가 · 균열이 퍼져 경로의 적도 피해": ["Quake Wave: bigger shockwave · cracks spread and hit enemies in their path", "地震の波動:衝撃波拡大・亀裂が広がり経路上の敵にもダメージ"],
  "운석 낙하: 더 높이 도약 · 낙하 피해 증가 · 착지 지점에 바위 파편": ["Meteor Drop: higher leap · more impact damage · rock shards fly from the landing", "隕石落下:より高く跳躍・落下ダメージ増加・着地点に岩の破片"],
  "대지의 분노: 십자형 지진파 · 지나간 자리에 추가 폭발": ["Earth's Fury: cross-shaped quake waves · blasts erupt along their path", "大地の怒り:十字の地震波・通った跡に追加爆発"],
  "종말의 심판": ["Doomsday", "終末の審判"],
  "화면 끝까지 퍼지는 거대 충격파 · 지나간 자리에 지진 지속 · 일반 몬스터는 공중으로 · 보스 추가 피해": ["A huge shockwave to the screen's edge · lingering quake · normal monsters launched · bonus vs bosses", "画面端まで広がる巨大衝撃波・通った跡に地震が続く・通常モンスターは宙へ・ボスに追加ダメージ"],
  "천공의 쐐기": ["Sky Piercer", "天穿の楔"],
  "거대 암석 기둥: 좁은 범위 큰 단일 피해 + 속박 · 속박된 적을 때리면 기둥 폭발 · 보스는 기둥이 부서지며 대폭발": ["Giant rock pillar: big single-target hit + pin · hit a pinned enemy to blow the pillar · bosses shatter it for a huge blast", "巨大岩柱:狭い範囲の大ダメージ+拘束・拘束中の敵を攻撃すると柱が爆発・ボスは柱が砕けて大爆発"],
  "새 기술: 내려찍기": ["New skill: Ground Slam", "新技:叩きつけ"],
  "도약해 땅을 내려찍는 기술 · 출발 준비에서 시작 기술로 고를 수 있음": ["Leap and slam the ground · pick it as your starting skill", "跳んで地面を叩きつける技・出発準備で開始スキルに選べる"],
  "점액 제단 마나석 탭에서 해금": ["Unlock in the Goo Altar's Mana tab", "粘液の祭壇のマナ石タブで解放"],
  "해금됨 · 마나석": ["Unlocked · Mana", "解放済み・マナ石"],
  "점액 재앙!": ["Goo Plague!", "粘液災厄!"],
  "부식성 재앙!": ["Corrosive Plague!", "腐食災厄!"],
  "새 기술 내려찍기(마나석 해금) · 점액탄·점액 폭탄·분열·산성액 5단계 트리 리워크 · 포식·내려찍기 애니메이션": ["New skill Ground Slam (mana unlock) · Goo Shot, Goo Bomb, Split, Acid reworked into 5-step trees · Devour & Slam animations", "新技・叩きつけ(マナ石で解放)・粘液弾・スライム爆弾・分裂・酸液を5段階ツリーに一新・捕食と叩きつけのアニメ"],
  "돌진 잔상 = 그림자 색 · 언어 선택 창이 안 뜨던 문제 수정 · 4~5단계 난이도 강화": ["Dash trail matches your shadow · fixed the language window not opening · stages 4–5 tougher", "ダッシュ残像を影の色に・言語選択が開かない問題を修正・4〜5面の難易度アップ"],
  "꾹 눌러서 장착해요": ["Press and hold to equip", "長押しで装備"],
  "몬스터가 웅덩이를 먹고 있어요! 4번 먹으면 엘리트로 진화해요 · 먼저 흡수하거나 처치하세요": ["A monster is eating puddles! After 4 it evolves into an elite · absorb them first or take it out", "モンスターが水たまりを食べています!4回でエリートに進化・先に吸収するか倒そう"],
  "엘리트 진화!": ["Evolved into an elite!", "エリートに進化!"],
  "진화 저지! +강화석": ["Evolution stopped! +gems", "進化阻止!+強化石"],
  "웅덩이를 방치하면 몬스터가 먹고 엘리트로 진화 · 포식하면 몸집이 커짐(최대 2배) · 최대 하트 10칸·임시 하트 3칸 · 화면 멈춤 연출 제거 · 해금한 기술은 판 중에도 교체": ["Unattended puddles get eaten by monsters that evolve into elites · Devour makes you grow (up to 2×) · max 10 hearts, up to 3 temp hearts · no more freeze-frame hits · swap unlocked skills mid-run", "放置した水たまりはモンスターが食べてエリートに進化・捕食で体が大きく(最大2倍)・最大ハート10・一時ハート3つまで・画面停止演出を削除・解放した技は途中でも交換可"],
  "진행도 초기화": ["Reset progress", "進行度リセット"],
  "정말 초기화할까요? 한 번 더 누르기": ["Really reset? Tap again", "本当にリセット?もう一度押す"],
  "진행도를 초기화했어요": ["Progress reset", "進行度をリセットしました"],
  "난이도 조정: 첫 보스·1단계가 쉬워지고 3단계가 더 매서워요": ["Balance: first boss and stage 1 are gentler, stage 3 bites harder", "難易度調整：最初のボスと1面がやさしく、3面はより手強く"],
  "돌진 잔상이 슬라임 스킨 색을 따라가요 · 타이틀 글씨 정리": ["Dash trails now match your slime skin · Title text polish", "ダッシュの残像がスキンの色に・タイトル文字を調整"],
  "로비로 돌아왔어요": ["Back in the lobby", "ロビーに戻った"], "언어 · Language": ["Language", "言語 · Language"], "베타": ["beta", "ベータ"],
};
// 숫자·이름이 들어가는 문장: [정규식, 영어, 일본어] ($1·$2 = 잡은 값, 이름은 다시 번역)
const RULES = [
  [/^(.+): 점액 제단 마나석 탭에서 해금$/, "$1: unlock in the Goo Altar's Mana tab", "$1:粘液の祭壇のマナ石タブで解放"],
  [/^젤리 (\d+)$/, "Jelly $1", "ゼリー $1"], [/^마나석 (\d+)$/, "Mana $1", "マナ石 $1"], [/^\+(\d+) 마나석$/, "+$1 mana", "+$1 マナ石"], [/^\+(\d+)개$/, "+$1", "+$1"],
  [/^(\d+)단계$/, "Stage $1", "ステージ$1"], [/^(\d+)단계 보스$/, "Stage $1 boss", "ステージ$1ボス"], [/^(\d+)단계 (.+)$/, "Stage $1 · $2", "ステージ$1 $2"], [/^(\d+)단계 클리어!$/, "Stage $1 clear!", "ステージ$1クリア!"],
  [/^(\d+)연속 처치!$/, "$1-kill streak!", "$1連続撃破!"], [/^연쇄 ×(\d+)$/, "Chain ×$1", "連鎖×$1"], [/^분열 ×(\d+)!$/, "Split ×$1!", "分裂×$1!"], [/^포식 (\d+)\/(\d+)$/, "Devour $1/$2", "捕食 $1/$2"],
  [/^공격 \+(\d+)%$/, "ATK +$1%", "攻撃+$1%"], [/^공격력 \+(\d+)%$/, "Attack +$1%", "攻撃力+$1%"], [/^빈 슬롯 (\d+)$/, "Empty slot $1", "空きスロット$1"], [/^잠긴 슬롯 (\d+)$/, "Locked slot $1", "ロック中のスロット$1"],
  [/^강화 ◆(\d+)$/, "Upgrade ◆$1", "強化 ◆$1"], [/^마나석 (\d+)개가 필요해요$/, "Need $1 mana", "マナ石が$1個必要です"], [/^마나석 (\d+)개가 필요해요 \(보유 (\d+)\)$/, "Need $1 mana (have $2)", "マナ石が$1個必要(所持$2)"],
  [/^마나석 (\d+) · 지금 새로고침$/, "$1 mana · Refresh now", "マナ石$1・今すぐ更新"], [/^도전 과제 (\d+)\/(\d+)$/, "Achievements $1/$2", "チャレンジ $1/$2"],
  [/^누적: (\d+)판 · 처치 (\d+) · 웅덩이 (\d+) · 클리어 (\d+)$/, "Total: $1 runs · $2 kills · $3 puddles · $4 clears", "累計:$1プレイ・撃破$2・水たまり$3・クリア$4"],
  [/^(.+) 처치$/, "$1 defeated", "$1を撃破"], [/^(.+)가 빨라졌어요$/, "$1 got faster", "$1が速くなった"], [/^(.+) 스킨을 샀어요$/, "Bought the $1 skin", "$1スキンを購入"],
  [/^(.+): 슬라임 연못에서 써 보세요$/, "$1: try it on at the Slime Pond", "$1:スライムの池でかぶってみよう"], [/^(.+) 해금$/, "$1 unlocked", "$1解放"], [/^(.+) 켜짐$/, "$1 on", "$1オン"],
  [/^(.+) 진화: (.+)$/, "$1 evolved: $2", "$1進化:$2"], [/^다음: (.+)$/, "Next: $1", "次:$1"], [/^(.+) \(슬롯 (\d+)\)$/, "$1 (slot $2)", "$1(スロット$2)"],
  [/^(.+): (\d+)단계 보스를 처음 잡으면 해금$/, "$1: unlocks on first Stage $2 boss kill", "$1:ステージ$2ボス初撃破で解放"], [/^(.+): (\d+)단계 보스 처치 시 해금$/, "$1: unlocks on Stage $2 boss kill", "$1:ステージ$2ボス撃破で解放"],
  [/^(\d+)단계 보스 「(.+)」 처치 시 해금$/, "Defeat the Stage $1 boss “$2” to unlock", "ステージ$1ボス「$2」撃破で解放"], [/^해금됨 · (\d+)단계 보스 보상$/, "Unlocked · Stage $1 boss reward", "解放済み・ステージ$1ボス報酬"],
  [/^(.+) · 보상: (.+)$/, "$1 · Reward: $2", "$1・報酬:$2"], [/^보상: (.+)$/, "Reward: $1", "報酬:$1"], [/^(.+) 전용$/, "$1 only", "$1専用"], [/^(.+) ★$/, "$1 ★", "$1 ★"],
  [/^(.+) · (\d+)단계 (.+) · (\d+:\d+)$/, "$1 · Stage $2 $3 · $4", "$1・ステージ$2 $3・$4"], [/^(.+) · 모든 단계 클리어 · (\d+:\d+)$/, "$1 · All stages cleared · $2", "$1・全ステージクリア・$2"],
  [/^도망: (.+)$/, "Fled: $1", "逃走:$1"], [/^(.+)는 (.+) 슬라임만 쓸 수 있어요$/, "$1 is for $2 slime only", "$1は$2スライム専用です"], [/^(.+)는 (.+) 슬라임만 쓸 수 있어 벗었어요$/, "$1 is for $2 slime only, so it came off", "$1は$2スライム専用なので外しました"],
  [/^정보: (.+)$/, "Info: $1", "情報:$1"], [/^보상 (.+)$/, "Reward: $1", "報酬:$1"], [/^(.+) \(잠김\)$/, "$1 (locked)", "$1(ロック)"], [/^(.+) · 버튼 (\d+)에 장착$/, "$1 · equipped to button $2", "$1・ボタン$2に装備"],
];
const tr1 = s => { const e = D[s]; return e ? e[lang === "ja" ? 1 : 0] : null; };
// 원문 → 현재 언어. 못 찾으면 원문 그대로(한국어)
export function tr(src) {
  if (lang === "ko" || !src || !/[가-힣]/.test(src)) return src;
  const lead = src.match(/^\s*/)[0], tail = src.match(/\s*$/)[0], s = src.trim();
  let o = tr1(s);
  if (o == null) for (const [re, en, ja] of RULES) { const m = s.match(re); if (m) { o = (lang === "ja" ? ja : en).replace(/\$(\d)/g, (_, i) => tr(m[+i]) || m[+i]); break; } }
  if (o == null && s.includes(" · ")) { const parts = s.split(" · ").map(p => tr(p)); if (parts.every(p => !/[가-힣]/.test(p))) o = parts.join(lang === "ja" ? "・" : " · "); }
  return o == null ? src : lead + o + tail;
}
// 화면 자동 번역: 텍스트 노드·aria-label·alt. 원문은 노드에 보관(__ko) → 언어를 바꾸면 원문에서 다시 번역
const ATTRS = ["aria-label", "alt"];
function doText(n) {
  if (n.__busy) return; const cur = n.data;
  if (n.__tr !== cur) n.__ko = cur;                                    // 게임이 글자를 바꿨으면 새 원문
  const out = tr(n.__ko); if (out !== cur) { n.__busy = true; n.data = out; n.__busy = false; } n.__tr = n.data;
}
function doAttr(el) {
  for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v == null) continue; const key = "__ko_" + a, tk = "__tr_" + a;
    if (el[tk] !== v) el[key] = v; const out = tr(el[key]); el[tk] = out; if (out !== v) el.setAttribute(a, out); }
}
function walk(root) {
  if (root.nodeType === 3) { doText(root); return; }
  if (root.nodeType !== 1 || root.tagName === "SCRIPT" || root.tagName === "STYLE") return;
  doAttr(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n) : doAttr(n);
}
let obs = null;
export function installI18n() {
  document.documentElement.lang = lang;
  walk(document.body);
  obs = new MutationObserver(ms => { for (const m of ms) {
    if (m.type === "characterData") { if (!m.target.__busy) doText(m.target); }
    else if (m.type === "attributes") doAttr(m.target);
    else for (const n of m.addedNodes) walk(n);
  } });
  obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
export function setLang(l) {
  if (!LANGS[l]) return; lang = l; try { localStorage.setItem("goo.lang", l); } catch {}
  document.documentElement.lang = l; walk(document.body);
}
