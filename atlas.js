import { BOSS_ART } from "./bossArt.js";
import { FOREST_LOBBY_ART } from "./lobbyArt.js";
import { REBOOT_FRAMES } from "./rebootArt.js";
import { ELITE_FRAMES } from "./eliteArt.js";
import { MOB_FRAMES } from "./elementArt.js";
// 그리드/플레이스홀더 → 런타임 아틀라스. 팔레트 밖 색은 생성 단계에서 차단.
import { FIELD_FLORA, ELEMENTS, PALETTE, SPRITES, SKINS, GOO, ENEMIES, CFG, BOSS_TINT, SPAWN_TINT, WILD_TINT } from "./data.js";
import { PNG_ART } from "./pngArt.js";

const parse = rows => {
  const h = rows.length, w = rows[0].length;
  return { w, h, px: rows.flatMap((r, y) => {
    if (r.length !== w) throw new Error(`스프라이트 행 길이 불일치 y=${y}`);
    return [...r].map(c => (c === "." ? 0 : parseInt(c, 16)));
  }) };
};
const recolor = (s, map) => ({ ...s, px: s.px.map(i => (i in map ? map[i] : i)) });
const allTo = (s, c) => ({ ...s, px: s.px.map(i => (i ? c : 0)) });
const circle = (r, fill, ring) => {
  const d = r * 2 + 1, px = [];
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
    const q = Math.hypot(x - r, y - r);
    px.push(q <= r - 1 ? fill : q <= r + 0.3 ? ring : 0);
  }
  return { w: d, h: d, px };
};
const ellipse = (w, h, c) => {
  const px = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    px.push(((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2 <= 1 ? c : 0);
  return { w, h, px };
};

export function buildAtlas() {
  const face = Object.fromEntries(Object.entries(SPRITES.slimeFace).map(([k, rows]) => [k, SPRITES.slime.map((r, i) => (i === 7 ? rows[0] : i === 8 ? rows[1] : r))]));
  const S = Object.fromEntries(Object.entries(SPRITES).filter(([k]) => k !== "slimeFace").map(([k, v]) => [k, parse(v)]));
  for (const k in face) S["slime" + k] = parse(face[k]);
  const out = {
    ...S,
    slimeW: allTo(S.slime, 12), slimeRW: allTo(S.slime, 12), slimeLW: allTo(S.slime, 12), slimeUW: allTo(S.slime, 12), slimeG: allTo(S.slime, 10), slimeG2: allTo(S.slime, 11),   // 피격 흰색 · 돌진 잔상
    
    miniW: allTo(S.mini, 12),
    heartE: recolor(S.heart, { 3: 14, 12: 13, 2: 15 }),
    heartT: recolor(S.heart, { 3: 17, 2: 18 }),                     // 임시 하트(금빛)
    manaW: allTo(S.mana, 12), manaSW: allTo(S.manaS, 12),          // 맞을 때 흰 번쩍
    shadow16: ellipse(13, 3, 11), shadow8: ellipse(7, 2, 11), shadow12: ellipse(12, 3, 11),   // 그림자 = 라벤더(파스텔)
    // 지형은 render.js 청크 캐시에서 도트 단위로 생성(타일 이음새 없음)
    joyBase: circle(16, 0, 13), joyKnob: circle(6, 14, 12),
  };
  // 슬라임 스킨: 방향별 슬라임을 스킨 색으로 바꿔 "slime{방향}@{스킨}" 이름으로 추가
  // 원본(8·9·10)에서 스킨 색으로 교체 → 기본 슬라임·미니·킹도 슬라임 전용 팔레트 사용(배경과 구분)
  for (const [sk, K] of Object.entries(SKINS)) for (const f of ["", "R", "L", "U", "O", "C"]) if (out["slime" + f]) out[`slime${f}@${sk}`] = recolor(out["slime" + f], K.map);
  // (0.9) PNG 엔티티 에셋(CFG.pngArt): 자체 색을 팔레트 뒤에 덧붙인 번호로 변환 → 기존 흰 실루엣·색 교체 함수가 그대로 동작. false면 이 블록을 건너뜀(롤백)
  if(CFG.elements) for(const [id,E] of Object.entries(ELEMENTS)) {
    const [edge,light,base,shade,core]=E.pal;
    for(const f of ["","R","L","U"]) {
      const body=recolor(out["slime"+f],{1:edge,8:light,9:base,10:shade});
      for(const k of [151,166,167,168,183]) if(body.px[k]===base) body.px[k]=core;
      body.px[151]=light;
      out["slime"+f+"@"+id]=body;
    }
    const star=parse([".....1.....","....181....",".11.181.11.",".1918C8191.","..18CCC81..","118CCCCC811","..18CCC81..",".1918C8191.",".11.181.11.","....181....",".....1....."]);
    for(const [skill,art] of Object.entries({dash:S.icoDash,shot:S.icoShot,ult:star}))
      out["action_"+skill+"@"+id]=recolor(art,{1:edge,8:light,9:base,10:shade,12:core,13:edge});
    out["slimeG@"+id]=allTo(S.slime,base);
    out["slimeG2@"+id]=allTo(S.slime,shade);
  }
  const EXT = []; if (CFG.pngArt) {
    const ix = new Map(), idx = h => { if (!ix.has(h)) { ix.set(h, PALETTE.length + EXT.length); EXT.push(h); } return ix.get(h); };
    // (0.915) 보스 색: 그림 id에서 프레임 글자(0·1·T)를 떼면 BOSS_TINT 이름
    const spawnTint = (d, h, x, y) => { const T = SPAWN_TINT, on = (a, b) => a >= 0 && b >= 0 && a < d.w && b < d.h && d.px[b * d.w + a] !== "0";
      if (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)) return T.edge;
      const [cx, cy, rx, ry, m] = T.oval; return (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1 && m[h]) || T.map[h] || h; };
    const tint = (id, h, x, y) => { if (CFG.spawnTint && id.startsWith("lob_spawn")) return spawnTint(PNG_ART[id], h, x, y); const T = CFG.bossTint && BOSS_TINT[id.slice(0, -1)]; if (!T) return h;
      const A = (T.area?.[id] || []).find(([x0, y0, x1, y1, m]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && m[h]); return A ? A[4][h] : T.map[h] || h; };
    for (const [id, d] of Object.entries(PNG_ART)) if (CFG.pngSlime || !id.startsWith("slime")) out[id] = { w: d.w, h: d.h, px: [...d.px].map((c, k) => { const v = parseInt(c, 16); return v ? idx(tint(id, d.pal[v - 1], k % d.w, (k / d.w) | 0)) : 0; }) };
    if (!CFG.minionCrown) { const M = Object.fromEntries(Object.entries(WILD_TINT).map(([a, b]) => [idx(a), idx(b)]));   // 정예 = 보라 몸
      for (const K of Object.values(ENEMIES)) if (K.colored && K.tier !== "boss") for (const id of K.frames) if (PNG_ART[id] && !PNG_ART[id + "@wild"]) out[id + "S@wild"] = out[id + "@wild"] = recolor(out[id], M); }
    if (CFG.pngSlime) for (const sk in SKINS) if (PNG_ART["slime@" + sk]) { out[`slimeG@${sk}`] = allTo(out["slime@" + sk], SKINS[sk].idx[2]); out[`slimeG2@${sk}`] = out[`slimeG@${sk}`]; }
    if (CFG.pngSlime) for (const k of ["slimeW", "slimeRW", "slimeLW", "slimeUW"]) out[k] = allTo(out["slime@base"], 12);
  }
  for (const f of ["", "R", "L", "U", "O", "C"]) out["slime" + f] = out[`slime${f}@base`];
  for (const [sk, K] of Object.entries(SKINS)) { out[`slimeG@${sk}`] = allTo(S.slime, K.idx[2]); out[`slimeG2@${sk}`] = allTo(S.slime, K.idx[2]); }   // 돌진 잔상 = 슬라임 그림자 색(스킨의 가장 어두운 색)
  out.blob = { ...out.mini, px: [...out.mini.px] };                    // 점액 군락 슬라임 = 초록 점액색(스킨과 무관)
  for (const f of ["mini", "mini1", "mini2"]) { out[f + "W"] = allTo(out[f], 12); for (const [sk, K] of Object.entries(SKINS)) out[`${f}@${sk}`] = recolor(out[f], K.map); }   // 분열체 = 지금 스킨 색 · 이동 3프레임
  out.mini = recolor(out.mini, SKINS.base.map);
  // 슬라임 강화 버튼 아이콘: 슬라임 + 오른쪽 위 노란 위 화살표(외곽선 = 게임 외곽선색)
  { const A = ["..11..", ".1771.", "177771", "117711", ".1771.", ".1111."], up = { ...out.slime, px: [...out.slime.px] };
    A.forEach((r, y) => [...r].forEach((c, x) => { if (c !== ".") up.px[y * 16 + 10 + x] = c === "1" ? 1 : 17; })); out.slimeUp = up; }
  // 적 색(웅덩이 흡수 시스템): 벌레를 색별로 교체 → "bug0@blue" 등
  // 적: 프레임마다 흰 실루엣(W) · 삼켜지는 모습(S) · 색 교체(@색)
  for (const K of Object.values(ENEMIES)) for (const id of new Set([...K.frames, K.teleFrame, K.hurtFrame].filter(Boolean))) {
    out[id + "W"] = allTo(out[id], 12); out[id + "S"] = recolor(out[id], { 2: 1 });
    if (K.colored) for (const [c, map] of Object.entries(GOO.sprite)) if (Object.keys(map).length && !(out[`${id}@${c}`] && out[id].px.some(i => i >= PALETTE.length))) { out[`${id}@${c}`] = recolor(out[id], map); out[`${id}S@${c}`] = recolor(out[id + "S"], map); }
  }
  // 카드 물방울: 웅덩이 색별(@red 원본 · @blue · @yellow · @wild = 보라)
  out["drop@red"] = out.drop; out["drop@blue"] = recolor(out.drop, GOO.sprite.blue); out["drop@yellow"] = recolor(out.drop, GOO.sprite.yellow); out["drop@wild"] = recolor(out.drop, { 3: 14, 2: 15 });
  out.phoneH = { w: out.phoneV.h, h: out.phoneV.w, px: Array.from({ length: out.phoneV.w * out.phoneV.h }, (_, k) => { const x = k % out.phoneV.h, y = (k / out.phoneV.h) | 0; return out.phoneV.px[(out.phoneV.h - 1 - x) * out.phoneV.w + y]; }) };   // 가로 폰 = 세로 폰 90° 회전(도트 그대로)
  if((CFG.elements && CFG.elementMobs) || CFG.eliteMobs) {
    const indices=new Map();
    for(const [name,d] of Object.entries({...BOSS_ART,...((CFG.elements && CFG.elementMobs)?MOB_FRAMES:{}),...(CFG.eliteMobs?ELITE_FRAMES:{}),...(CFG.rebootUi?REBOOT_FRAMES:Object.fromEntries(Object.entries(REBOOT_FRAMES).filter(([name])=>/^(boss_|fx_(fire|water|grass)_|element_|affinity_|sanct_|ab_)/.test(name))))})) {
      const lut=[0,...d.pal.map(color=>{
        if(/^bp_grass_|^fx_grass_|^atk_.*_grass/.test(name))color=({"#ffea36":"#c6f56b","#aff008":"#7fd847"})[color]||color;   // (1.13) 풀 원소 탄·효과의 노랑 → 초록
        if(!indices.has(color)) indices.set(color,PALETTE.length+EXT.push(color)-1);
        return indices.get(color);
      })];
      out[name]={w:d.w,h:d.h||d.w,px:Array.from(d.px,c=>lut[parseInt(c,16)])};
      out[name+"W"]=allTo(out[name],12);
    }
  }
  if(CFG.forestLobby || CFG.legacyLobby) {
    const ix=new Map();
    for(const [name,d] of Object.entries(FOREST_LOBBY_ART)){
      if(!CFG.forestLobby&&!/^forest_(gate|hall|altar|cart|pond|hatch)(_anim[1-7])?$/.test(name))continue;
      const lut=[0,...d.pal.map(c=>{if(!ix.has(c))ix.set(c,PALETTE.length+EXT.push(c)-1);return ix.get(c);})];
      out[name]={w:d.w,h:d.h,px:Array.from(d.px,c=>lut[parseInt(c,16)])};
    }
  }
  // Compact masks on transparent 16px cells. One pixel of contour, upper left glint.
  const masks={
    fang:["....22.","...142.","..1442.",".14442.","14442..","2332...","32....."],
    horn:["...1...","..142..","..142..",".11442.",".14232.","142.232","32...33"],
    wave:[".11...1","142..14","142.142",".24242.","..232..","...3..."],
    drop:["...1...","..14...","..142..",".11442.","1144422","1444232","2442233",".23333."],
    shell:["..111..",".14442.","1423342","1431432","1433232",".14422.","..333.."],
    blade:["..12...","..12..2","2.14422","2143122","22412.3","2..32..","...32.."],
    spore:["..111..",".14442.","1141442","1444442","2333333","..14...","..23..."],
    coin:["..111..",".14442.","1421242","1421242","1421242",".24423.","..333.."],
    flare:["...12...","..142.1.","1.142.42","14114442","14111442","24141423",".244423.", "..3333.."],
    bud:["11....1.","141..142","14421442",".2324423","...2233.","...12...","...23..."]
  };
  for(const [name,mask] of Object.entries(masks))for(const [id,E] of Object.entries(ELEMENTS)){
    const px=new Array(256).fill(0),p=name==="coin"?ELEMENTS.fire.pal:E.pal;
    const off=16*Math.floor((16-mask.length)/2)+Math.floor((16-mask[0].length)/2);
    mask.forEach((row,y)=>[...row].forEach((v,x)=>{
      if(v===".")return;
      const i=off+16*y+x;
      for(const k of [-16,16,-1,1])if(!px[i+k])px[i+k]=p[0];
      px[i]=p[+v];
    }));
    out["atk_"+name+"_"+id]={w:16,h:16,px};
  }
  const rewards={
    sunWing:[".......11.......","11....1771....11","171..179971..171","1871179449711781",".17711944911771.","..197719917791..","...1117777111...","......1111......"],
    shellPearl:[".....11..11.....","..111381183111..",".18381333318381.",".13231888813231.","..132188831231..","..122133331221..","...1132222311...",".....111111....."],
    forestCap:[".........11.....","......11165111..",".....176615661..","....177996111...","....1799941.....","...166666661....","...155655651....","....1111111....."],
    starOrbit:[".......11.......","......1781...11.","..11.177771.131.",".1311178871131..","..13217777131...","...113377131....","..16661111991...",".11111....111..."],
    sproutGem:["..111.....111...",".14661...16441..",".156661.166651..","..15551115551...","...111171111....","......141.......","...1111411111...","..177747477771..","...1111111111..."],
    tideCrown:[".......11.......","......1821......",".11..184321..11.",".181..1231..181.",".18311122111321.","..128822228321..","..133338833331..","..188888888881..","...1111111111..."],
    emberHorns:["..11........11..",".171........171.",".1941......1491.",".19441.11.14491.","..194117711491..","...1997474991...","....17777771....",".....111111....."],
    aurora:[".......11.......","..11..1771..11..",".14111788711141.",".17497188176571.","..197177771761..","..117738837711..","...1777777771...","....11111111...."]
  };
  const palette=[0,1,ELEMENTS.water.pal[2],ELEMENTS.water.pal[3],ELEMENTS.fire.pal[1],ELEMENTS.grass.pal[3],ELEMENTS.grass.pal[2],ELEMENTS.fire.pal[4],12,ELEMENTS.fire.pal[3]];
  for(const [key,rows] of Object.entries(rewards)){
    const px=Array(256).fill(0);
    rows.forEach((line,y)=>[...line].forEach((v,x)=>{if(v!==".")px[(16-rows.length+y)*16+x]=palette[+v];}));
    out["hat_"+key]={w:16,h:16,px};
  }
  if(CFG.livingWorld){
    for(const [field,style] of Object.entries(FIELD_FLORA)){
      const tones=style.tones.map(hex=>PALETTE.length+EXT.push("#"+hex)-1);
      for(const plant of new Set(style.plants)){
        const d=FOREST_LOBBY_ART["forest_"+plant];
        const lut=[0,...d.pal.map(c=>{
          const rgb=parseInt(c.slice(1),16);
          const lum=((rgb>>16)*3+((rgb>>8)&255)*6+(rgb&255))/10;
          return tones[Math.min(4,Math.floor(lum/49))];
        })];
        out[field+"_"+plant]={w:d.w,h:d.h,px:Array.from(d.px,c=>lut[parseInt(c,16)])};
      }
    }
  }
  const rgb = [...PALETTE, ...EXT].map(h => [1, 3, 5, 7].map(i => parseInt(h.slice(i, i + 2), 16)));
  const W = 512, pad = 2, rects = {};
  let x = pad, y = pad, rowH = 0;
  const list = Object.entries(out).sort((a, b) => b[1].h - a[1].h);
  list.forEach(([id, s]) => {
    if (x + s.w + pad > W) { x = pad; y += rowH + pad; rowH = 0; }
    const first=s.px.findIndex(i=>i!==0);
    rects[id] = { x, y, w: s.w, h: s.h, top:first<0?s.h:Math.floor(first/s.w) }; x += s.w + pad; rowH = Math.max(rowH, s.h);
  });
  const H = y + rowH + pad;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d"), img = ctx.createImageData(W, H);
  list.forEach(([id, s]) => {
    const r = rects[id];
    s.px.forEach((i, k) => {
      if (!(i >= 0 && i < rgb.length)) throw new Error(`팔레트 밖 색 ${id}:${i}`);
      if (!i) return;
      const o = ((r.y + ((k / s.w) | 0)) * W + r.x + (k % s.w)) * 4;
      const c=rgb[i]; img.data[o]=c[0]; img.data[o+1]=c[1]; img.data[o+2]=c[2]; img.data[o+3]=255;
    });
  });
  ctx.putImageData(img, 0, 0);
  return { canvas: cv, rects };   // rects = Unity Sprite Editor 슬라이스 좌표와 동일
}
