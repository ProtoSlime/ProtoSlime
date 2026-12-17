# ProtoSlime 1.0 — 신규 스프라이트 에셋 주문서

아래 요청문을 에셋 제작 담당 AI/작업자에게 그대로 전달한다. 일반·정예 몬스터, 보스 5종, 기존 불·물·풀 원소 아이콘 및 제공된 ElementFX는 이미 보유하므로 다시 생성하지 않는다.

## 공통 프롬프트

너는 ProtoSlime 1.0 전담 픽셀아트 제작자다. 밝은 파스텔 톤, 귀엽고 명료한 중세 판타지 원소 성소와 2D 탑다운 액션 로그라이크 스타일로 아래 스프라이트 세트를 만들어라. 기존 첨부 일반/정예/보스 몬스터의 저해상도 손도트 화풍을 유지한다.

- 투명 PNG, 안티앨리어싱 금지, 부분 투명도 금지(알파 0/255), 1px 짙은 색 외곽선, 왼쪽 위 광원, 자체 팔레트 최대 15색.
- 고해상도 그림을 축소한 흐릿한 형태, 텍스트, 워터마크, 바닥 배경, 과한 광채, 격자 분할선 금지. 타일만 불투명 바닥 허용.
- 화염은 주황·코랄과 상승하는 불꽃, 물은 하늘·청록과 물방울, 풀은 새싹·잎·연두. 세 원소의 형태로도 식별 가능해야 한다.
- 각 프레임의 크기와 피벗을 고정하고 1px 단위로 작업한다. 모든 개별 PNG, 스프라이트시트, 확대 GIF 미리보기, JSON 메타데이터, README를 ZIP으로 납품한다.
- JSON에는 파일명, 프레임 폭·높이, pivotPixels, animation 이름, fps/각 프레임 시간, loop 여부, 방향, 팔레트 등을 포함한다.
- 동일한 아트 지시로 세트를 생성하되 순차 제작하고 개별 이미지가 실제로 읽히는지 확인한다.

## 주문 A — UI / 버튼 (최우선)

기본 캔버스 24×24px, 중심 피벗 (12,12), 2px 이상 투명 여백. UI 아이콘은 정방형 배경판 없이 기호만. 버튼 테두리는 게임 CSS에서 상태를 바꾼다.

파일명:
- ui_start, ui_resume, ui_restart, ui_exit, ui_pause, ui_settings, ui_close, ui_back, ui_confirm
- ui_sound, ui_mute, ui_music, ui_language, ui_keyboard, ui_mouse, ui_mobile, ui_orientation, ui_help, ui_save, ui_load
- ui_heart_full, ui_heart_empty, ui_heart_temp, ui_jelly, ui_upgrade_stone, ui_mana_stone, ui_trophy, ui_lock, ui_shop, ui_refresh
- ui_atk, ui_speed, ui_cooldown, ui_defense, ui_magnet, ui_recovery, ui_luck, ui_charge
- ui_common, ui_rare, ui_epic, ui_legend (등급 문양; 글자 없이 색과 형태로 구분)
- ui_target_arrow, ui_treasure_arrow, ui_boss_arrow (방향 기준 오른쪽)

형태 예: 재시작은 회전 화살표, 공격은 뾰족한 원소 조각, 젤리는 부드러운 점액 덩어리, 마나석은 보라 결정, 강화석은 금빛 육각 결정. 작은 크기에서도 실루엣이 분명해야 한다.

## 주문 B — 원소 기술·카드 아이콘 (최우선)

32×32px, 중심 (16,16). 불/물/풀 × 기술 3개 × 기본/분기 A/분기 B = 27개. 기존 원소 아이콘 자체는 그대로 사용한다.

파일 규칙: skill_{fire|water|grass}_{shot|dash|burst}_{base|a|b}.png
- shot base: 짧은 꼬리 투사체, A: 작은 파편이 갈라지는 넓은 충돌, B: 길고 정밀한 관통탄.
- dash base: 슬라임 모양 + 진행 방향 잔상, A: 뿌리/물고리/불꽃 사슬로 속박, B: 원소 자국과 둔화 기호.
- burst base: 중심 슬라임에게서 원소 분출, A: 자체 주변을 덮는 다방향 분출, B: 슬라임보다 큰 단일 원소 구체.
- 별도 환경 속성 내성 아이콘: affinity_electric.png, affinity_ice.png (16×16; 기존 불/물/풀 아이콘과 같은 화풍). 플레이어 전환 아이콘은 추가하지 않는다.

## 주문 C — 원소 성소 로비 시설 (최우선)

기존 베타 시설과 외형을 다르게 한다. 현재 1.0은 아래 프로토타입 도트 자산을 사용 중이다. 64×64px, 몸체 폭 44~56px, 피벗 (32,56), 그림자 제외(게임에서 별도 렌더). 4프레임 idle 루프, 5fps. 장식과 빛은 절제한다.
- sanctuary_gate: 세 원소 수정이 박힌 마름모·아치형 출발 관문, 안쪽 원소 흐름.
- sanctuary_archive: 돌과 책, 지도, 금빛 기록판을 갖춘 탐험 기록관.
- sanctuary_altar: 세 개의 소형 크리스탈과 가운데 원소핵이 있는 공명 제단.
- sanctuary_exchange: 파스텔 천막 대신 원소 결정과 작은 저울이 있는 교환소.
- sanctuary_workshop: 반사 수면과 도구가 있는 형상 공방, 회색 석재·물빛 강조.
- sanctuary_lab: 투명 배양 수정과 새싹이 있는 슬라임 연구소, 내부 방울만 움직임.
- sanctuary_spawn: 64×32px, 피벗 (32,16), 바닥과 분리되는 3색 원소 문양 발판, 4프레임.
- sanctuary_crystal_{fire,water,grass}, lantern, banner: 24×32px, 피벗 (12,28), 충돌 없는 장식.

로비 바닥: sanctuary_tiles.png 16×16px 단위. 중앙 흰 석재 4종, 모서리/가장자리/교차로를 위한 길 16종, 벽·기둥·문턱 각 4종. 접합 시 이음매가 없어야 함. 세로/가로 배치 둘 다 가능하게 단일 시설 단위로 제작.

## 주문 D — 필드별 지형 및 장식 (권장)

현재 필드는 절차적 파스텔 땅 색을 사용하므로 지형의 시각적 개성이 더 필요하다. 32×32px 무한 연결 바닥 타일 4종 + 전환 가장자리 16종, 각 필드당 소형 장식 4종(24×24 또는 32×32, 하단 중앙 앵커), 장애물 2종, 바닥 웅덩이 3색.
- lava: 살구빛 화산암, 작은 용암 균열·흑요석.
- abyss: 연한 청록 모래, 조개·산호·수초.
- rainforest: 연두 이끼, 뿌리·꽃잎·고대 잔해.
- thunder: 연보라 구름 돌, 금빛 번개 수정, 낮은 능선.
- frost: 옅은 하늘 눈·얼음층, 얼음 결정과 눈 쌓인 바위.
장애물의 발밑은 실제 충돌 범위와 일치, 시각 장식과 장애물은 분리.

## 주문 E — 선택적 보완 (후순위)

- 기본 슬라임 자체의 새 공통 몸체 24×24px: idle 4, move 6, dash 4, hurt 2, burst_cast 4. (12,20) 앵커. 표현 가능한 외곽/표면/중간톤/코어/광택 5개 컬러 슬롯을 JSON에 표기. 기존 몸체 유지 중이므로 우선순위 낮음.
- 단일 원소폭발 구체: 48×48px, 중심 피벗 (24,24), 각각 4프레임 회전 루프, 이동 방향 없는 명확한 원소 덩어리. 현재 첨부 ultimate_single 이펙트를 사용하므로 새 구체가 필요할 때만 주문.
- 보스 5종의 실제 공격 경로가 더 잘 보이게 하는 별도 공격 FX 10개: jaw_slam, eruption, abyssal_snap, pressure_jet, antler_charge, root_burst, talon_strike, lightning_discharge, glacier_stomp, frost_breath. 현재는 제공된 공격 애니메이션과 위험범위 경고를 사용하며 별도 projectile/방출 스프라이트가 없으므로 선택 보완.
- 게임 타이틀 로고: ProtoSlime 텍스트는 편집 가능하게 별도 레이어; 160×64 그림 로고(텍스트 없이 세 원소 슬라임 실루엣), 64×64 홈 화면 아이콘 PNG. 현재는 임시 신규 아이콘 사용.

## 파일 구조
ProtoSlime_1_Assets/{ui,skills,lobby,tiles,player,boss_fx}/개별 PNG + atlas.png + atlas.json + preview.gif + README.md. 기존 몬스터 및 보스 에셋은 중복 납품 금지.
