import {CFG,EXPLORE as X} from "./data.js";
import {field} from "./elements.js";
import {give} from "./forage.js";

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const notice=(s,key)=>s.ev.push({type:"explore",key});
const prize=(s,what,n)=>give(s,what,n,s.p.x,s.p.y-12,{kind:"explore"});
function place(s,kind,x,y,placeOre){
  for(let j=0;j<24;j++){
    const a=j*2.4,r=Math.sqrt(j)*11;
    const o={id:"site"+kind,site:kind,x:Math.round(x+r*Math.cos(a)),y:Math.round(y+r*Math.sin(a)),cd:0,n:kind==="crystal"?X.hits:1};
    placeOre(s,o);
    if(distance(o,s.p)<50||s.ores.some(v=>distance(o,v)<38)||s.forage.chests.some(v=>distance(o,v)<34)||s.forage.plants.some(v=>distance(o,v)<28))continue;
    s.ores.push(o);
    return o;
  }
}
export function clearSites(s){
  s.ores=s.ores.filter(o=>!o.site);
  if(s.forage)s.forage.chests=s.forage.chests.filter(c=>!c.cache111);
  delete s.explore;
}
export function siteHit(s,o){
  if(o.site!=="crystal"||!s.explore||o.dead||o.cd>0)return false;
  o.cd=X.hitCd;
  o.n-=s.p.dashT>0?X.hits:1;
  s.ev.push({type:"oreHit",id:o.id,x:o.x,y:o.y,left:Math.max(0,o.n),nx:0,ny:-1});
  if(o.n<=0){
    o.dead=true;
    s.ev.push({type:"oreBreak",id:o.id,x:o.x,y:o.y});
    prize(s,"stones",X.crystalStones);
    const hide=s.ores.find(q=>q.site==="cache"&&!q.dead)||o;
    hide.dead=true;
    const f=s.forage;
    f.chests.push({id:f.nid++,cache111:true,x:hide.x,y:hide.y,rar:X.rarity,state:"spawn",t:0,prog:0});
    notice(s,"숨은 상자 발견!");
  }
  return true;
}
export function bountyKill(s,e){
  if(!CFG.explore111||!e.bounty111||s.explore?.target!==e.id)return;
  delete s.explore.target;
  prize(s,"jelly",X.jelly);
  prize(s,"stones",X.huntStones);
  notice(s,"정예 토벌 성공!");
}
export function exploreStep(s,inp,placeOre,spawnElite,gooAdd,bossIn){
  if(!CFG.explore111||!s.el||!s.forage||s.lobby){
    if(s.explore)clearSites(s);
    return;
  }
  if(s.mode!=="play")return;
  const key=[s.loop,s.stage,s.el.field].join("/");
  if(s.explore&&s.explore.key!==key)clearSites(s);
  if(!s.explore){
    if(s.stageT<X.start||s.boss||bossIn<X.lock)return;
    const angle=((s.forage.rs>>>0)%360)*Math.PI/180;
    s.explore={key,element:field(s).affinity};
    for(const [kind,offset,r] of X.layout){
      const a=angle+offset;
      place(s,kind,s.p.x+r*Math.cos(a),s.p.y+r*Math.sin(a),placeOre);
    }
  }
  const state=s.explore;
  const prev=state.near;
  state.near=null;
  if(s.boss||bossIn<=0){
    if(state.target){delete state.target;notice(s,"보스 등장 · 토벌 종료");}
    return;
  }
  if(state.target&&!s.en.some(e=>e.id===state.target&&!e.dead)){
    delete state.target;notice(s,"토벌 종료");
  }
  for(const o of s.ores){
    if(!o.site||o.dead||o.site==="cache")continue;
    const d=distance(s.p,o);
    if(o.site==="pool"&&d<X.poolReach){
      o.dead=true;
      gooAdd(s,X.colors[state.element],X.poolGain,o.x,o.y,false,state.element);
      prize(s,"heal",1);
      notice(s,"희귀 웅덩이 흡수!");
    }else if(o.site==="crystal"){
      if(d<38&&!o.hint){o.hint=true;notice(s,"결정에 돌진하면 상자가 드러나요");}
    }else if(o.site==="altar"||o.site==="hunt"){
      if(o.site==="hunt"&&bossIn<=X.lock){o.dead=true;continue;}
      if(d>X.reach)continue;
      state.near=o.site;
      if(!(inp.interact||inp.siteTap===o.site)||prev!==o.site||s.offer||s.bossOffer||s.chestNear)continue;
      if(o.site==="altar"){
        if(s.p.hp<=X.cost){notice(s,"하트가 부족해요");continue;}
        s.p.hp-=X.cost;
        prize(s,"stones",X.stones);
        notice(s,"제단에 하트를 바쳤어요");
      }else{
        const a=Math.atan2(o.y-s.p.y,o.x-s.p.x);
        spawnElite(s,s.p.x+Math.cos(a)*X.spawn,s.p.y+Math.sin(a)*X.spawn);
        const e=s.en[s.en.length-1];
        e.bounty111=true;e.provoked=true;state.target=e.id;
        notice(s,"보스 등장 전에 정예를 처치하세요");
      }
      o.dead=true;
      state.near=null;
      break;
    }
  }
}
