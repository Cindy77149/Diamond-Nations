/* ============================================================
   Diamond Nations — game-core.js
   核心狀態 / 存檔 / 共用工具
   ============================================================ */

/* ═══ STATE ═══ */
if(typeof globalThis.flagIcon!=='function')globalThis.flagIcon=f=>f||'';
/* ═══ GAMESTATE - Centralized State Management ═══ */
const GameState={
  gems:3000,pity:0,
  myNation:null,myLegend:null,
  collection:[],
  lineup:Array(9).fill(null),
  battingOrder:[0,1,2,3,4,5,6,7,8],
  bench:Array(16).fill(null),
  benchSlots:7,
  rotation:Array(5).fill(null),
  bullpen:Array(16).fill(null),
  bullpenSlots:9,
  teamViewMode:'standard',
  teamSortMode:'ovr',
  positionPenaltyEnabled:false,
  ownedCoaches:['mgr1','bat1','pit1','def1','fit1','psy1'],
  equippedCoaches:{},
  coachLevels:{},
  matchCount:0,
  clearedDynasties:[],
  journeyProgress:{},
  rewards:null,
  focusId:null,
  shards:{},
  pitching:{next:0,fatigue:{},last:[]},
  pitchPlan:'normal', // 先發多早換下來：early／normal／long
  wbc:null,
  run:null,
  scoutCandidates:[],
  naturalizedPlayers:[],
  scoutLevels:{s1:1,s2:1,s3:1},
  scoutDispatched:{},
  playerLooks:{},
};
// Proxy shortcuts for backward compatibility
const APP_VERSION='v223'; // 顯示在設定頁；發版時和 sw.js 的版本號一起改
let gems,pity,myNation,myLegend,collection,lineup,battingOrder,bench,benchSlots,rotation,bullpen,bullpenSlots,ownedCoaches,equippedCoaches,coachLevels,matchCount,scoutCandidates,naturalizedPlayers,clearedDynasties,journeyProgress,playerLooks;
let teamViewMode,teamSortMode,positionPenaltyEnabled;
function syncFromState(){
  gems=GameState.gems;pity=GameState.pity;
  myNation=GameState.myNation;myLegend=GameState.myLegend;
  collection=GameState.collection;
  lineup=GameState.lineup;battingOrder=GameState.battingOrder||[0,1,2,3,4,5,6,7,8];bench=GameState.bench||Array(16).fill(null);benchSlots=GameState.benchSlots||7;rotation=GameState.rotation;bullpen=GameState.bullpen||Array(16).fill(null);bullpenSlots=GameState.bullpenSlots||9;
  teamViewMode=GameState.teamViewMode||'standard';
  teamSortMode=GameState.teamSortMode||'ovr';
  positionPenaltyEnabled=GameState.positionPenaltyEnabled===true;
  ownedCoaches=Array.isArray(GameState.ownedCoaches)?GameState.ownedCoaches:['mgr1','bat1','pit1','def1','fit1','psy1'];
  equippedCoaches=GameState.equippedCoaches;
  coachLevels=GameState.coachLevels||{};
  matchCount=GameState.matchCount;
  clearedDynasties=GameState.clearedDynasties||[];
  journeyProgress=GameState.journeyProgress||{};
  scoutCandidates=GameState.scoutCandidates;
  naturalizedPlayers=GameState.naturalizedPlayers;
  playerLooks=GameState.playerLooks&&typeof GameState.playerLooks==='object'&&!Array.isArray(GameState.playerLooks)?GameState.playerLooks:{};
  // 恢復各卡包保底計數
  if(GameState.packPity) Object.assign(packPity,GameState.packPity);
  if(GameState.pullHistory) pullHistory=GameState.pullHistory;
}
function syncToState(){
  GameState.gems=gems;GameState.pity=pity;
  GameState.myNation=myNation;GameState.myLegend=myLegend;
  GameState.collection=collection;
  GameState.lineup=lineup;GameState.battingOrder=battingOrder;GameState.bench=bench;GameState.benchSlots=benchSlots;GameState.rotation=rotation;GameState.bullpen=bullpen;GameState.bullpenSlots=bullpenSlots;
  GameState.teamViewMode=teamViewMode;
  GameState.teamSortMode=teamSortMode;
  GameState.positionPenaltyEnabled=positionPenaltyEnabled===true;
  GameState.ownedCoaches=ownedCoaches;
  GameState.equippedCoaches=equippedCoaches;
  GameState.coachLevels=coachLevels;
  GameState.matchCount=matchCount;
  GameState.clearedDynasties=clearedDynasties;
  GameState.journeyProgress=journeyProgress;
  GameState.scoutCandidates=scoutCandidates;
  GameState.naturalizedPlayers=naturalizedPlayers;
  GameState.playerLooks=typeof sanitizePlayerLooksMap==='function'?sanitizePlayerLooksMap(playerLooks):(playerLooks&&typeof playerLooks==='object'&&!Array.isArray(playerLooks)?cloneSaveValue(playerLooks):{});
  GameState.packPity={...packPity};
  GameState.pullHistory=pullHistory.slice(0,100);
}
/* ══ 十槽存檔系統 ══ */
const CURRENT_SAVE_VERSION='v7';
const SAVE_PREFIX='dn_save_';
const AUTO_SLOT=0; // slot 0 = 自動存檔

function buildPlayerRef(player,extra={}){
  return player?{id:player.id,name:player.name,year:player.year??null,...extra}:null;
}

function buildSaveable(){
  syncToState();
  const n=NATIONS.find(x=>x.id===GameState.myNation);
  const s={
    _ver:CURRENT_SAVE_VERSION,
    _ts:Date.now(),
    _nation:GameState.myNation,
    _natFlag:n?n.flag:'—',
    _natName:n?n.name:'未知',
    _gems:GameState.gems,
    _collectionCount:GameState.collection.length,
    _ovr:getOvr([...GameState.lineup,...GameState.bench,...GameState.rotation,...GameState.bullpen]),
    gems:GameState.gems,pity:GameState.pity,
    myNation:GameState.myNation,myLegend:GameState.myLegend,
    ownedCoaches:GameState.ownedCoaches,equippedCoaches:GameState.equippedCoaches,coachLevels:{...GameState.coachLevels},matchCount:GameState.matchCount,
    clearedDynasties:GameState.clearedDynasties,
    journeyProgress:GameState.journeyProgress,
    rewards:cloneSaveValue(GameState.rewards),
    focusId:GameState.focusId,
    trainRules:TRAIN_RULES,
    shards:sanitizeShards(GameState.shards),
    pitching:sanitizePitching(GameState.pitching),
    pitchPlan:sanitizePitchPlan(GameState.pitchPlan),
    wbc:cloneSaveValue(GameState.wbc),
    run:sanitizeRun(GameState.run),
    career:sanitizeCareer(GameState.career),
    collection:GameState.collection.map(ownedRef),
    lineup:GameState.lineup.map(p=>buildPlayerRef(p)),
    battingOrder:(GameState.battingOrder||[0,1,2,3,4,5,6,7,8]).slice(0,9),
    bench:GameState.bench.map(p=>buildPlayerRef(p)),
    benchSlots:GameState.benchSlots||7,
    rotation:GameState.rotation.map(p=>buildPlayerRef(p)),
    bullpen:GameState.bullpen.map(p=>buildPlayerRef(p)),
    bullpenSlots:GameState.bullpenSlots||9,
    teamViewMode:GameState.teamViewMode,
    teamSortMode:GameState.teamSortMode,
    positionPenaltyEnabled:GameState.positionPenaltyEnabled===true,
    scoutCandidates:GameState.scoutCandidates.map(p=>buildPlayerRef(p,{_fromScout:p._fromScout,_scoutName:p._scoutName,_region:p._region})),
    naturalizedPlayers:GameState.naturalizedPlayers.map(p=>buildPlayerRef(p,{_origNat:p._origNat})),
    myScoutsState:myScouts.map(s=>({id:s.id,lv:s.lv,dispatched:s.dispatched,region:s.region,doneIn:s.doneIn,doneAt:s.doneAt??0,searchMode:s.searchMode??null,candidateId:s.candidate?.id??null,candidateName:s.candidate?.name??null,candidateYear:s.candidate?.year??null})),
    playerLooks:typeof sanitizePlayerLooksMap==='function'?sanitizePlayerLooksMap(GameState.playerLooks):cloneSaveValue(GameState.playerLooks||{}),
    packPity:{...packPity},
    pullHistory:pullHistory.slice(0,100).map(h=>({name:h.name,nat:h.nat,av:h.av,rar:h.rar,rarlbl:h.rarlbl,rarc:h.rarc,rarbg:h.rarbg})),
  };
  return s;
}

function cloneSaveValue(value){
  if(Array.isArray(value))return value.map(cloneSaveValue);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,cloneSaveValue(item)]));
  return value;
}

function normalizePlayerRef(ref){
  if(!ref)return null;
  const source=typeof ref==='string'?{name:ref}:cloneSaveValue(ref);
  const player=findPlayerCompat(source);
  if(!player){
    if(!source.name)return null;
    return {id:source.id??null,name:source.name,year:source.year??null,...source};
  }
  return {...source,id:player.id,name:player.name,year:player.year??null};
}

function migrateSave(input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new TypeError('存檔格式無效');
  const sourceVersion=input._ver??null;
  if(sourceVersion!==null&&sourceVersion!=='v6'&&sourceVersion!==CURRENT_SAVE_VERSION){
    throw new Error(`不支援的存檔版本：${sourceVersion}`);
  }
  const migrated=cloneSaveValue(input);
  migrated._ver=CURRENT_SAVE_VERSION;
  ['collection','lineup','bench','rotation','bullpen','scoutCandidates','naturalizedPlayers'].forEach(key=>{
    if(Array.isArray(migrated[key]))migrated[key]=migrated[key].map(normalizePlayerRef);
  });
  if(Array.isArray(migrated.myScoutsState)){
    migrated.myScoutsState=migrated.myScoutsState.map(state=>{
      if(!state||typeof state!=='object')return state;
      const next=cloneSaveValue(state);
      const candidate=normalizePlayerRef({
        id:next.candidateId??null,
        name:next.candidateName??null,
        year:next.candidateYear??null,
      });
      next.candidateId=candidate?.id??null;
      next.candidateName=candidate?.name??null;
      next.candidateYear=candidate?.year??null;
      return next;
    });
  }
  return migrated;
}

const DEF_POS=['C','1B','2B','3B','SS','LF','CF','RF','DH'];

// Only XP and stars travel in the save. Always derive ratings from the unmodified catalog.
// Lv.1–6 開放給所有卡；每突破 1 星，等級上限 +2（★5 為 Lv.16）。
const TRAINING={thresholds:[0,40,100,180,280,400,520,650,790,940,1100,1270,1450,1640,1840,2050],
  baseLevels:6,levelsPerStar:2,appearance:20,win:5,focus:10};
// shardCost[i]：從 ★i 升到 ★i+1 需要的同稀有度碎片。skillPerStar：每星技能效果 +%。
const BREAKTHROUGH={maxStars:5,shardCost:[3,6,9,12,15],skillPerStar:10};
const SHARD_RARITIES=['c','r','l','h','x'];
function cardStars(card){
  const stars=card?.stars;
  return Number.isSafeInteger(stars)?Math.min(BREAKTHROUGH.maxStars,Math.max(0,stars)):0;
}
function cardLevelCap(card){
  return TRAINING.baseLevels+cardStars(card)*TRAINING.levelsPerStar;
}
function cardGrowth(card){
  const stars=cardStars(card);
  const maxLevel=cardLevelCap(card);
  const steps=TRAINING.thresholds.slice(0,maxLevel);
  const cap=steps[steps.length-1];
  const xp=Number.isSafeInteger(card?.xp)?Math.min(cap,Math.max(0,card.xp)):0;
  const level=steps.filter(step=>step<=xp).length;
  const start=steps[level-1],next=steps[level]??cap;
  const percent=xp===cap?100:Math.floor(100*(xp-start)/(next-start));
  const max=xp===cap;
  return {xp,level,cap,start,next,percent,max,stars,maxLevel,
    needsBreak:max&&stars<BREAKTHROUGH.maxStars,complete:max&&stars===BREAKTHROUGH.maxStars};
}
// 培養方向：每升 1 級的加點，順序同 getAbilityValue。每個方向的總點數相同（野手 6、投手 5），
// 所以 OVR 照舊每級 +1，只改變能力的分配。
const TRAIN_DIRECTIONS={
  bat:{
    bal:{name:'均衡型',gain:[1,1,1,1,1,1]},
    power:{name:'力量型',gain:[1,3,0,0,1,1]},
    speed:{name:'速度型',gain:[1,0,1,3,1,0]},
  },
  pit:{
    bal:{name:'均衡型',gain:[1,1,1,1,1]},
    power:{name:'威力型',gain:[2,0,3,0,0]},
    control:{name:'控球型',gain:[1,3,1,0,0]},
    stamina:{name:'耐力型',gain:[2,0,0,3,0]},
  },
};
const TRAIN_CHANGE_COST=200;
const TRAIN_RULES=2;
function trainGroup(card){return card?.pit?'pit':'bat';}
function cardTrain(card,train=card?.train){
  return TRAIN_DIRECTIONS[trainGroup(card)][train]?train:'bal';
}
function trainedCard(card,xp,stars=card?.stars,train=card?.train){
  const base=PLAYER_ID_MAP.get(getPlayerKey(card));
  if(!base)return card;
  const starCount=cardStars({stars});
  const growth=cardGrowth({xp,stars:starCount});
  const steps=growth.level-1;
  const direction=cardTrain(base,train);
  const gain=TRAIN_DIRECTIONS[trainGroup(base)][direction].gain;
  const result={...card,xp:growth.xp,stars:starCount,train:direction,ovr:Math.min(99,base.ovr+steps)};
  // 投手 stats 就是能力順序；野手 stats 依序為 打擊、選球、速度、守備、心理，力量另存在 power。
  // 部分傳奇卡沒有 power，畫面與比賽都以打擊力代替；有加點時才存一份自己的力量值。
  if(!base.stats)return result;
  if(!base.pit&&steps===0){
    result.stats=base.stats.slice();
    if(Number.isFinite(base.power))result.power=base.power;else delete result.power;
    return result;
  }
  const values=base.pit?base.stats.slice():[base.stats[0],base.power??base.stats[0],...base.stats.slice(1)];
  for(let n=0;n<steps;n++)addTrainPoints(values,gain);
  if(base.pit)result.stats=values;
  else{
    result.power=values[1];
    result.stats=[values[0],...values.slice(2)];
  }
  return result;
}
// 升 1 級的加點：滿 99 用不到的點數，逐點補給目前最低的能力，不浪費。
function addTrainPoints(values,gain){
  let spare=0;
  values.forEach((value,i)=>{
    const next=Math.min(99,value+(gain[i]||0));
    spare+=value+(gain[i]||0)-next;
    values[i]=next;
  });
  for(;spare>0;spare--){
    const low=Math.min(...values);
    if(low>=99)return;
    values[values.indexOf(low)]++;
  }
}
// 加點規則改版（TRAIN_RULES）前就練過的卡，可以免費改一次方向。
function trainChangeCost(card){
  return cardGrowth(card).level>1&&!card.freeTrain?TRAIN_CHANGE_COST:0;
}
function sanitizeShards(value){
  const shards={};
  for(const rar of SHARD_RARITIES){
    const n=value?.[rar];
    if(Number.isSafeInteger(n)&&n>0)shards[rar]=Math.min(n,99999);
  }
  return shards;
}
// 王朝連闖：step 已過幾關、bat／pit 選過幾次、life 這關有保險、pick 還沒選強化、best 最多過幾關、clears 全破次數、paid 這一輪（第 2 輪起）領過幾關獎金。
function sanitizeRun(raw){
  const src=raw&&typeof raw==='object'?raw:{};
  const int=(key,max)=>Number.isSafeInteger(src[key])&&src[key]>0?Math.min(src[key],max):0;
  const step=int('step',5);
  const run={step,bat:0,pit:0,life:0,pick:step>0&&src.pick===true,best:Math.max(step,int('best',6)),clears:int('clears',9999),paid:int('paid',6)};
  // 每過一關只能選一次，改過的存檔不會多拿
  let left=run.pick?step-1:step;
  for(const key of ['bat','pit','life']){run[key]=Math.min(left,int(key,key==='life'?1:5));left-=run[key];}
  return run;
}
// 每張卡在這支球隊的累積成績：出賽、打數、安打、全壘打、打點、投球出局數、失分、三振、單場 MVP。
const CAREER_FIELDS=['g','ab','h','hr','rbi','outs','ra','k','mvp'];
function sanitizeCareer(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
  return Object.fromEntries(Object.entries(raw).filter(([id,c])=>id.length<=120&&c&&typeof c==='object').map(([id,c])=>[id,
    Object.fromEntries(CAREER_FIELDS.filter(f=>Number.isSafeInteger(c[f])&&c[f]>0).map(f=>[f,Math.min(c[f],999999)]))]).filter(([,c])=>c.g));
}
// 投手跨場狀態：下一位輪值先發的位置、每位投手的疲勞（0–80）、上一場登板的投手。
// 先發什麼時候換下來：體力低於 pull 就換；到第 late 局後低於 lateAt 就換；第 last 局後一定換。
const PITCH_PLANS={
  early:{label:'早點換',note:'適合牛棚比較強',pull:45,late:6,lateAt:55,last:7},
  normal:{label:'正常',note:'適合兩邊差不多',pull:15,late:7,lateAt:35,last:9},
  long:{label:'投久一點',note:'適合先發比較強',pull:5,late:10,lateAt:5,last:10},
};
const sanitizePitchPlan=raw=>typeof raw==='string'&&Object.hasOwn(PITCH_PLANS,raw)?raw:'normal';
function sanitizePitching(raw){
  const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  const next=Number.isSafeInteger(src.next)&&src.next>=0&&src.next<50?src.next:0;
  const fatigue={};
  if(src.fatigue&&typeof src.fatigue==='object'&&!Array.isArray(src.fatigue)){
    for(const [id,n] of Object.entries(src.fatigue)){
      if(typeof id==='string'&&id.length<=120&&Number.isFinite(n)&&n>0)fatigue[id]=Math.min(80,Math.round(n));
    }
  }
  const last=Array.isArray(src.last)?src.last.filter(id=>typeof id==='string'&&id.length<=120).slice(0,20):[];
  return {next,fatigue,last};
}
function shardCount(rar){
  return GameState.shards?.[rar]||0;
}
function breakthroughCost(card){
  const stars=cardStars(card);
  return stars<BREAKTHROUGH.maxStars?BREAKTHROUGH.shardCost[stars]:null;
}
function ownedRef(card){
  return buildPlayerRef(card,{_naturalized:!!card._naturalized,_origNat:card._origNat||null,xp:cardGrowth(card).xp,stars:cardStars(card),train:cardTrain(card),...(card.freeTrain?{freeTrain:true}:{})});
}
function trainingFocus(){
  return collection.find(p=>getPlayerKey(p)===GameState.focusId);
}

// 舊版可能漏發傳奇，或把未持有的卡和兼任投手重複排進名單。
function restoreTeam(saved){
  GameState.collection=[];
  for(const ref of saved.collection||[]){
    const p=findPlayerCompat(ref);
    if(!p)continue;
    const card=trainedCard({...p,_naturalized:!!ref._naturalized,_origNat:ref._origNat||null},ref.xp,ref.stars,ref.train);
    if(ref.freeTrain===true||(saved.trainRules!==TRAIN_RULES&&cardGrowth(card).level>1))card.freeTrain=true;
    GameState.collection.push(card);
  }
  const legend=getNationLegends(NATION_MAP.get(saved.myNation)).find(p=>p.name===saved.myLegend);
  const available=new Map(GameState.collection.map(p=>[getPlayerKey(p),p]));
  if(legend&&!available.has(getPlayerKey(legend))){
    const card={...legend};
    GameState.collection.push(card);
    available.set(getPlayerKey(card),card);
  }
  const vacancies=[];
  // 保留合法的先發與替補，等所有位置讀完再處理問題格，避免搶走其他位置的卡。
  const sizes={lineup:9,rotation:5,bench:16,bullpen:16};
  for(const [group,size] of Object.entries(sizes)){
    GameState[group]=(saved[group]||Array(size).fill(null)).map((ref,i)=>{
      if(!ref)return null;
      const key=getPlayerKey(ref);
      const player=available.get(key);
      if(!player)vacancies.push({group,i});
      available.delete(key);
      return player||null;
    });
  }
  for(const {group,i} of vacancies){
    const pos=group==='lineup'?DEF_POS[i]:group==='rotation'?'SP':
      group==='bullpen'?(i===GameState.bullpenSlots-1?'CP':'RP'):null;
    const replacement=[...available.values()].find(p=>pos?hasPos(p,pos):!p.pit);
    if(!replacement)continue;
    GameState[group][i]=replacement;
    available.delete(getPlayerKey(replacement));
  }
  // 後端讀檔會把回傳值寫進本機，兩邊必須使用同一份修復後的名單。
  saved.collection=GameState.collection.map(ownedRef);
  saved.trainRules=TRAIN_RULES;
  const focus=GameState.collection.find(p=>getPlayerKey(p)===saved.focusId);
  GameState.focusId=focus&&!cardGrowth(focus).max?saved.focusId:null;
  saved.focusId=GameState.focusId;
  GameState.shards=sanitizeShards(saved.shards);
  saved.shards={...GameState.shards};
  GameState.pitching=sanitizePitching(saved.pitching);
  saved.pitching=sanitizePitching(GameState.pitching);
  GameState.pitchPlan=saved.pitchPlan=sanitizePitchPlan(saved.pitchPlan);
  saved._collectionCount=saved.collection.length;
  for(const group of Object.keys(sizes))saved[group]=GameState[group].map(p=>buildPlayerRef(p));
  saved._ovr=getOvr(Object.keys(sizes).flatMap(group=>GameState[group]));
}

function restoreSave(saved){
  saved=migrateSave(saved);
  GameState.gems=saved.gems??3000;GameState.pity=saved.pity??0;
  GameState.myNation=saved.myNation??null;GameState.myLegend=saved.myLegend??null;
  GameState.ownedCoaches=saved.ownedCoaches??['mgr1','bat1','pit1','def1','fit1','psy1'];
  GameState.equippedCoaches=saved.equippedCoaches??{};GameState.matchCount=saved.matchCount??0;
  GameState.coachLevels=Object.fromEntries(Object.entries(saved.coachLevels||{})
    .filter(([id,level])=>id&&level!==null&&level!==''&&Number.isFinite(Number(level))&&Number(level)>=1)
    .map(([id,level])=>[id,Math.max(1,Math.trunc(Number(level)))]));
  Object.values(GameState.equippedCoaches).forEach(cid=>{
    if(cid&&!GameState.ownedCoaches.includes(cid))GameState.ownedCoaches.push(cid);
  });
  GameState.clearedDynasties=saved.clearedDynasties??[];
  GameState.journeyProgress=saved.journeyProgress??{};
  GameState.rewards=cloneSaveValue(saved.rewards??null);
  GameState.wbc=saved.wbc?.nation===GameState.myNation?cloneSaveValue(saved.wbc):null;
  GameState.run=sanitizeRun(saved.run);
  GameState.career=sanitizeCareer(saved.career);
  // 向後相容：支援舊格式（string）和新格式（{name,year}）
  const restoreRef=s=>findPlayerCompat(s);
  GameState.battingOrder=(saved.battingOrder||[0,1,2,3,4,5,6,7,8]).slice(0,9);
  GameState.benchSlots=saved.benchSlots||7;
  GameState.bullpenSlots=saved.bullpenSlots||9;
  restoreTeam(saved);
  GameState.teamViewMode=saved.teamViewMode||'standard';
  GameState.teamSortMode=saved.teamSortMode||'ovr';
  GameState.positionPenaltyEnabled=saved.positionPenaltyEnabled===true;
  GameState.scoutCandidates=(saved.scoutCandidates||[]).map(s=>{const p=restoreRef(s);return p?{...p,_fromScout:s._fromScout,_scoutName:s._scoutName,_region:s._region}:null;}).filter(Boolean);
  GameState.naturalizedPlayers=(saved.naturalizedPlayers||[]).map(s=>{const p=restoreRef(s);return p?{...p,_naturalized:true,_origNat:s._origNat}:null;}).filter(Boolean);
  GameState.playerLooks=typeof sanitizePlayerLooksMap==='function'?sanitizePlayerLooksMap(saved.playerLooks):(saved.playerLooks&&typeof saved.playerLooks==='object'&&!Array.isArray(saved.playerLooks)?cloneSaveValue(saved.playerLooks):{});
  if(saved.myScoutsState){saved.myScoutsState.forEach(ss=>{const scout=myScouts.find(s=>s.id===ss.id);if(!scout)return;scout.lv=ss.lv??1;scout.dispatched=ss.dispatched??false;scout.region=ss.region==='eu'?'global':ss.region??null;scout.doneIn=ss.doneIn??0;scout.doneAt=ss.doneAt??0;scout.searchMode=ss.searchMode??null;scout.candidate=findPlayerCompat(ss.candidateId??ss.candidateName,ss.candidateYear)||null;});}
  // 恢復各卡包保底計數
  if(saved.packPity)Object.assign(packPity,saved.packPity);
  // 恢復抽卡歷史
  if(saved.pullHistory)pullHistory=saved.pullHistory;
  syncFromState();
  return saved;
}

function saveToSlot(slot,{syncBackend=true}={}){
  try{
    const s=buildSaveable();
    if(slot===AUTO_SLOT)s._label='自動存檔';
    localStorage.setItem(SAVE_PREFIX+slot,JSON.stringify(s));
    if(syncBackend&&typeof queueBackendAutoSync==='function')queueBackendAutoSync(slot,s);
    return true;
  }catch(e){console.warn('Save failed:',e);return false;}
}

function loadFromSlot(slot){
  try{
    const raw=localStorage.getItem(SAVE_PREFIX+slot);
    if(!raw)return false;
    restoreSave(JSON.parse(raw));
    return true;
  }catch(e){console.warn('Load failed:',e);return false;}
}

function deleteSlot(slot){
  localStorage.removeItem(SAVE_PREFIX+slot);
}

function getSlotMeta(slot){
  try{
    const raw=localStorage.getItem(SAVE_PREFIX+slot);
    if(!raw)return null;
    return JSON.parse(raw);
  }catch(e){return null;}
}

// ── 向後相容（autoSave 用 slot 0）──
function saveGame(){saveToSlot(AUTO_SLOT);}
function loadGame(){
  // 嘗試新格式 slot0，失敗則嘗試舊 SAVE_KEY
  if(loadFromSlot(AUTO_SLOT))return true;
  try{
    const old=localStorage.getItem('diamond_nations_save_v1');
    if(!old)return false;
    restoreSave(JSON.parse(old));
    // 遷移到新格式
    saveToSlot(AUTO_SLOT);
    return true;
  }catch(e){return false;}
}
function autoSave(){saveToSlot(AUTO_SLOT);}


function showSaveToast(msg){
  let t=document.getElementById('save-toast');
  if(!t){t=document.createElement('div');t.id='save-toast';t.style.cssText='position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#1a1a1a;color:white;padding:8px 18px;border-radius:20px;font-size:14px;font-weight:700;z-index:9999;pointer-events:none;border:.5px solid rgba(255,255,255,.15);box-shadow:0 4px 16px rgba(0,0,0,.4)';document.body.appendChild(t);}
  t.textContent=msg;t.style.opacity='1';
  clearTimeout(t._timer);t._timer=setTimeout(()=>{t.style.opacity='0';},2000);
}

/* ═══ UTILS ═══ */
// players-data.js 會先正規化 id/year/pos
// player.id 是主鍵；name+year 僅供舊存檔 fallback。
const NATION_MAP=new Map(NATIONS.map(n=>[n.id,n]));
const PLAYER_ID_MAP=new Map(ALL_PLAYERS.map(p=>[p.id,p]));
const PLAYER_MAP=new Map(ALL_PLAYERS.map(p=>[p.name+'|'+(p.year??''),p]));
// 名字備查表（name-only fallback，同名取最後一個）
const PLAYER_NAME_MAP=new Map();
ALL_PLAYERS.forEach(p=>PLAYER_NAME_MAP.set(p.name,p));
function getPlayerKey(player){
  return player?.id??`${player?.name??''}|${player?.year??''}`;
}
function getNationLegends(nation){
  return (nation?.legends||[]).map(name=>findPlayer(name))
    .filter(p=>p&&p.nat===nation.flag&&p.rar==='x'&&p.ovr===99);
}
function findPlayer(identity,year){
  if(identity&&typeof identity==='object')return findPlayerCompat(identity);
  if(PLAYER_ID_MAP.has(identity))return PLAYER_ID_MAP.get(identity);
  if(year!==undefined&&year!==null)return PLAYER_MAP.get(identity+'|'+year)??null;
  return PLAYER_NAME_MAP.get(identity)??null;
}
const posArr=p=>Array.isArray(p.pos)?p.pos:[p.pos];
const hasPos=(p,pos)=>posArr(p).includes(pos);
const posStr=p=>posArr(p).join('/');
const cleanName=n=>n.replace(/ \[\d{4} 傳奇\]/,'').replace(/ \[\d{4}\]/,'').replace(' [RETRO]','');
// 卡牌顯示名稱：只顯示名字，年份另外顯示
const cardLabel=p=>cleanName(p.name);
// 列表第二行：英文名和名字相同時只顯示年份
const nameKey=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const playerSubLabel=p=>[p.year,nameKey(p.en)===nameKey(cardLabel(p))?'':p.en].filter(Boolean).join('・');
// 卡片兩行名字：中文名配英文姓；外文名拆成姓和名，才不會被切掉
function cardNameParts(p){
  const name=cleanName(p.name);
  const words=name.split(/\s+/);
  if(/^[A-Za-z\u00c0-\u024f]/.test(name)&&words.length>1)return [words.slice(1).join(' '),words[0]];
  return [name,p.en?String(p.en).trim().split(/\s+/).pop():''];
}
const PLAYER_CLEAN_NAME_MAP=new Map();
ALL_PLAYERS.forEach(p=>{
  const cleaned=cleanName(p.name);
  if(!PLAYER_CLEAN_NAME_MAP.has(cleaned))PLAYER_CLEAN_NAME_MAP.set(cleaned,p);
});
// 統一寫法前的舊名字；較早的存檔只記名字和年份，靠這裡找回同一張卡
const RENAMED_PLAYERS={'胡智為':'胡智爲','藤川球児':'藤川球兒','鄭大鉉':'鄭大炫'};
// 向後相容：舊存檔名稱沒有年份標籤時，嘗試用 cleanName 或 name+year 匹配
const findPlayerCompat=(identity,year)=>{
  const ref=identity&&typeof identity==='object'?identity:null;
  const id=ref?.id??(typeof identity==='string'?identity:null);
  if(id&&PLAYER_ID_MAP.has(id))return PLAYER_ID_MAP.get(id);
  const oldName=ref?.name??(typeof identity==='string'?identity:null);
  const name=RENAMED_PLAYERS[oldName]??oldName;
  const refYear=ref?.year??year;
  if(!name)return null;
  const direct=refYear!==undefined&&refYear!==null?PLAYER_MAP.get(name+'|'+refYear):PLAYER_NAME_MAP.get(name);
  if(direct)return direct;
  if(refYear!==undefined&&refYear!==null&&PLAYER_NAME_MAP.has(name))return PLAYER_NAME_MAP.get(name);
  const base=cleanName(name);
  // 舊格式：name 內嵌年份，如「大谷翔平 (2023)」
  return PLAYER_CLEAN_NAME_MAP.get(base)
    ??PLAYER_NAME_MAP.get(base)
    ??ALL_PLAYERS.find(p=>p.name.startsWith(base+' ['))
    ??null;
};
/* 快取常用 DOM + 共用 helper */
const _pullOverlay=document.getElementById('pull-anim-overlay');
const _pullSingle=document.getElementById('pull-single-stage');
const _pullTen=document.getElementById('pull-ten-stage');
const _detailOverlay=document.getElementById('detail-overlay');
function hideAllScreens(){document.querySelectorAll('.screen').forEach(s=>s.classList.remove('show'));}
