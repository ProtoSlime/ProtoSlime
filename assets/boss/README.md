# ProtoSlime 1.08 보스 시트

행은 위에서부터 화산거북, 심해아귀, 고대 사슴이다.

- shots.png는 24×16 셀 4열, 초당 10프레임이다. 오른쪽을 향하는 원화의 탄 중심은 셀 안의 (16, 8)이다. 게임에서 15×10 크기로 표시하며 꼬리에는 별도 충돌 판정이 없다.
- fx.png는 32×32 셀 4열이다. 왼쪽부터 체력바 초상, 예고, 근접 공격, 피격과 소멸에 사용하는 파편이다.
- 개별 bp_ 파일은 투명 PNG다. source 파일은 원본 제작 시트다. 게임에는 팔레트를 정리한 js/bossArt.js가 포함된다.
- 기존 이동과 공격 동작은 assets/reboot/ProtoSlime_Bosses_V2에 있다. 전기와 한기 보스는 비활성 상태다.
- 프로젝트 루트에서 @napi-rs/canvas 설치 후 node tools/pack_boss.cjs와 node tools/build.mjs로 다시 패킹할 수 있다.
