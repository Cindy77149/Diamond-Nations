let selEraIdx=5;
let selMatchMode=null;
let selJourneyView='eras'; // 'eras' | 'opps'
let expandedMatchRosterKey=null;

function resetMatchSetupView(){
  selMatchMode=null;
  selJourneyView='eras';
  expandedMatchRosterKey=null;
}
function openJourneyEra(eraIdx){
  selEraIdx=eraIdx;
  selJourneyView='opps';
  renderMatchSetup();
}
function backToJourneyEras(){
  selJourneyView='eras';
  expandedMatchRosterKey=null;
  renderMatchSetup();
}

function getDynastyKey(opp){
  return `${opp._eraYear||opp.era||'na'}|${opp.name}`;
}
// ── 王朝連闖：六隊由弱到強，過一關選一個強化，輸了從第 1 關重來 ──
const DYNASTY_PRIZES=[50,100,150,200,300,500]; // 每一輪的每一關只給一次
const DYNASTY_ROUND=2,DYNASTY_ROUNDS=6;        // 每全破一輪對手 +2，第 6 輪封頂
const RUN_STEP=8;                              // 打線／投手每選一次加多少
const RUN_EDGE=.64;                            // 能力值對打席結果的總權重（calcMatchSig 各項相加）
const RUN_PICKS=[['bat','打線','+'+RUN_STEP],['pit','投手','+'+RUN_STEP],['life','保險','下關可重打']];
let dynastyOrder=null,dynastyBoosted={};
function dynastyLadder(){
  dynastyOrder??=dynastyOpponents()
    .map(opp=>({opp:{...opp,_challengeType:'dynasty',_dynastyKey:getDynastyKey(opp)},str:getOpponentMatchPreviewRatings(opp).overall}))
    .sort((a,b)=>a.str-b.str);
  const boost=Math.min(dynastyRun().clears,DYNASTY_ROUNDS-1)*DYNASTY_ROUND;
  return dynastyBoosted[boost]??=dynastyOrder.map(({opp})=>{
    const stronger={...opp,_boost:boost};
    return {opp:stronger,str:getOpponentMatchPreviewRatings(stronger).overall};
  });
}
// 這一關還能領多少。第 1 輪看以前有沒有贏過；之後每輪重新算、獎金多 20%；封頂後只有全破有 500，不能一直刷
function dynastyPrize(step){
  const run=dynastyRun(),round=run.clears+1,base=DYNASTY_PRIZES[step];
  if(round===1)return clearedDynasties.includes(dynastyLadder()[step].opp._dynastyKey)?0:base;
  if(step<run.paid)return 0;
  if(round>DYNASTY_ROUNDS)return step===5?base:0;
  return Math.round(base*(1+.2*(round-1)));
}
function dynastyRun(){
  return GameState.run??=sanitizeRun(null);
}
function recordDynasty(opp,win){
  const run=dynastyRun(),step=run.step;
  if(run.pick||dynastyLadder()[step].opp._dynastyKey!==opp._dynastyKey)return null;
  const prize=win?dynastyPrize(step):0;
  if(win&&!clearedDynasties.includes(opp._dynastyKey))clearedDynasties=[...clearedDynasties,opp._dynastyKey];
  const clear=win&&step===5;
  let usedLife=false;
  if(win){
    run.step++;run.life=0;run.best=Math.max(run.best,run.step);run.pick=true;
    run.paid=Math.max(run.paid,run.step);
    if(clear){run.clears++;run.paid=0;}
  }else if(run.life){run.life=0;usedLife=true;} // 保險只保選了之後的那一關
  if(clear||!win&&!usedLife)Object.assign(run,{step:0,bat:0,pit:0,life:0,pick:false});
  return {step,clear,usedLife,prize};
}
function pickDynasty(key){
  const run=dynastyRun();
  if(!run.pick||!RUN_PICKS.some(([k])=>k===key))return;
  run[key]++;run.pick=false;
  autoSave();
  renderMatchSetup();
  if(gs?.done)renderDynastyNext();
}
function playDynasty(){
  if(gs&&!gs.done||dynastyRun().pick)return;
  startGame({...dynastyLadder()[dynastyRun().step].opp});
}
const runPicksHTML=()=>`<div class="run-picks">${RUN_PICKS.map(([key,label,note])=>`<button type="button" onclick="pickDynasty('${key}')"><b>${label}</b><small>${note}</small></button>`).join('')}</div>`;
function runStatusHTML(run){
  const own=[run.bat&&'打線 +'+run.bat*RUN_STEP,run.pit&&'投手 +'+run.pit*RUN_STEP,run.life&&'這關可重打一次'].filter(Boolean);
  return own.length?`<div class="run-own">${own.map(t=>`<span>${t}</span>`).join('')}</div>`:'';
}
function renderDynastyRun(){
  const box=document.getElementById('dynasty-run');
  if(!box)return;
  const run=dynastyRun(),ladder=dynastyLadder();
  document.getElementById('run-best').innerHTML=run.clears?`第 ${run.clears+1} 輪`:run.best?`最佳 ${run.best} 關`:'';
  const gem=uiIcon('gem',{className:'currency-icon'});
  const rows=ladder.map(({opp,str},i)=>{
    const prize=dynastyPrize(i);
    const key=getMatchRosterKey(opp),open=expandedMatchRosterKey===key;
    const state=i<run.step?'done':i===run.step?'now':'';
    return `<button type="button" class="run-row ${state}" aria-expanded="${open}" onclick="toggleMatchRoster('${key}')">
      <i>${i+1}</i>${flagIcon(opp.flag,{width:26})}<span>${opp.name.replace(/ \d{4}$/,'')} ${opp._eraYear}</span>
      ${prize?`<em>${gem} ${prize}</em>`:''}<b>${state==='done'?'✓':str}</b></button>
      ${open?rosterDetailHTML(getOpponentMatchPreviewRatings(opp).roster):''}`;
  }).reverse().join('');
  box.innerHTML=runStatusHTML(run)+
    (run.pick?`<div class="run-ask">第 ${run.step} 關過關，選一個</div>${runPicksHTML()}`:
      `<button type="button" class="run-go" onclick="playDynasty()">挑戰第 ${run.step+1} 關</button>`)+
    `<div class="run-list">${rows}</div>`;
}
// 賽後畫面：先選強化，選完才出現下一關
function renderDynastyNext(result=null){
  const run=dynastyRun(),box=document.getElementById('gr-pick'),again=document.getElementById('gr-again');
  box.hidden=!run.pick;
  box.innerHTML=run.pick?`<div class="run-ask">選一個強化</div>${runPicksHTML()}`:'';
  again.hidden=run.pick;
  again.textContent=result?.clear?'挑戰第 '+(run.clears+1)+' 輪':result?.usedLife?'再戰':run.step?'下一關':'從頭挑戰';
  const next=dynastyLadder()[run.step].opp,name=document.createElement('small');
  name.innerHTML=`第 ${run.step+1} 關 ${flagIcon(next.flag,{width:16})} ${next.name.replace(/ \d{4}$/,'')}`; // 隊名是程式內的固定資料
  again.appendChild(name);
}
function getMatchRosterKey(opp){
  return `${opp._challengeType||'journey'}|${opp._eraYear||opp.era||'na'}|${opp.name}`;
}
function getJourneyStars(opp){
  return journeyProgress?.[getJourneyKey(opp)]||0;
}
function calcJourneyStars({win,margin,runsAllowed}){
  if(!win)return 0;
  let stars=1;
  if(margin>=3)stars++;
  if(runsAllowed===0||margin>=5)stars++;
  return Math.min(3,stars);
}
function buildJourneyStarsMarkup(stars){
  if(!stars)return '<span class="journey-stars pending">未擊敗</span>';
  const filled='★'.repeat(stars);
  const empty='☆'.repeat(Math.max(0,3-stars));
  return `<span class="journey-stars cleared">${filled}${empty}</span>`;
}
function toggleMatchRoster(key){
  expandedMatchRosterKey=expandedMatchRosterKey===key?null:key;
  renderMatchSetup();
}
function setMatchMode(mode){
  selMatchMode=selMatchMode===mode?null:mode;
  if(mode==='wbc')WBC2026.resetView();
  if(!selMatchMode)expandedMatchRosterKey=null;
  renderMatchSetup();
}
// 國家與組合加成（百分比）。relief：這場以後援登板（牛棚或長中繼）。
function matchPlayerBonus(player,type,{relief=type==='bullpen',combo=comboEffects(),perks=getCoachPerks()}={}){
  const team=NATION_EFFECTS[myNation]||{};
  const local=player.nat===getNationConfig(myNation)?.flag;
  return (local?team.home||0:0)+(player.nat==='🇹🇼'?perks.taiwan||0:0)+(relief?perks.relief||0:0)+
    (relief?team.relief||0:!isPitcherPlayer(player)?team.bat||0:0)+
    combo.all+(!isPitcherPlayer(player)||type==='lineup'||type==='bench'?combo.bat:0);
}
function matchPlayerOvr(player,type,index,coachPercent=0,opts){
  return applyCoachRating(getEffectiveOvr(player,type,index),coachPercent+matchPlayerBonus(player,type,opts));
}
// 個別能力值也吃國家與組合加成，不然加成只改 OVR、打席結算卻看不到。
// 打席結算對能力值很敏感：全額套用勝率高 7–21 個百分點、三分之一約 +6，六分之一約 +2，採六分之一。
const ABILITY_BONUS_SHARE=1/6;
function boostAbility(value,percent){
  return percent?applyCoachRating(value,percent*ABILITY_BONUS_SHARE):value;
}

// type 是結算事件，值為相對權重百分比。原本沒有量化的傳奇技能使用有限值。
const MATCH_SKILLS={
  '精準打擊':['hit'], '速度型球員':['steal'], '長打砲火':['hr'], '選球高手':['reach'],
  '中繼橋樑':['reliefFit'], '穩定出賽':['fit'], '先發王牌':['ace'],
  '精密控球':['control',10], '三振利器':['k'], '壓制型投球':['suppress'], '終結者':['save'],
  '復古印記':['retro',30], '鐵血隊長':['defense',20], '護國神柱':['hit',18],
  '伸卡地獄':['ground',40], '台灣驕傲':['suppress',8], '安打之神':['hit',22],
  '大心臟':['behind',24], '安打紀錄':['hit',22], '超音速跑壘':['steal',25],
  '螺旋球':['k',24], 'WBC MVP':['latePitch',25], '二刀流':['twoWay',15],
  '決賽終結者':['latePitch',30], '全壘打王':['hr',40], '韓國英雄':['spirit',20],
  '旅美先驅':['suppress',10], '壓制力':['k',40], '精準控球':['control',30],
  '變化球大師':['k',40], '洋基隊長':['captain',15], '黃金手套':['defense',18],
  '完美揮棒':['hr',35], '中外野霸主':['fieldSpeed',16], '鬥士精神':['latePitch',25],
  '地滾球製造機':['dp',40], '機器人':['risp',25], '長打之王':['hr',40],
  'Big Papi':['risp',25], '逆境英雄':['behind',30], '支配者':['suppress',15],
  '三振藝術':['k',40], '三冠王':['reach',18], '右打之神':['hr',35],
  '守備藝術':['defense',20], '黃金手套之神':['ground',20], '委內瑞拉之王':['suppress',12],
  'Cy Young 等級':['control',25], '古巴之鷹':['hit',18], '三屆老將':['lateBat',40],
  '工具型天才':['powerSpeed',18], '砲轟外野':['hr',40], '古巴傳承':['extra',25],
  '新人王':['hit',15], '五工具球員':['powerSpeed',20], '波多黎各隊長':['captain',15],
  '左打大砲':['hr',40], '波多黎各砲手':['risp',40], '本壘守護神':['arm',25],
  '捕手之王':['catch',8],
};
const SKILL_LABELS={
  hit:'安打',steal:'盜壘成功',hr:'全壘打',reach:'安打與保送',reliefFit:'後援體力消耗',
  fit:'體力消耗',ace:'先發投球威力',control:'對手保送',k:'三振',suppress:'對手安打與保送',
  save:'第九局起領先 1–3 分時壓制',retro:'同屆對戰時安打或三振',defense:'全隊守備',
  ground:'製造滾地球',behind:'落後時安打',latePitch:'七局起分差兩分內壓制',
  twoWay:'投球三振或打擊安打',spirit:'七局起分差兩分內全隊安打',captain:'全隊安打',
  fieldSpeed:'守備及盜壘成功',dp:'雙殺',risp:'得點圈安打',lateBat:'七局起分差兩分內安打',
  powerSpeed:'長打及盜壘成功',extra:'長打',arm:'對手盜壘成功',catch:'對手安打與保送',
};
function skillRule(skill){
  const rule=MATCH_SKILLS[skill.n];
  if(!rule)return null;
  return [rule[0],rule[1]??(Number(skill.d.match(/(\d+)%/)?.[1])||0)];
}
function matchSkillText(skill,stars=0){
  const rule=skillRule(skill);
  if(!rule){
    const nation=NATIONS.find(n=>n.name===skill.n);
    return nation?'國家加成':skill.d;
  }
  const [key,raw]=rule;
  const value=Math.round(raw*(1+stars*BREAKTHROUGH.skillPerStar/100)*10)/10;
  const lower=['control','suppress','arm','catch','fit','reliefFit'].includes(key);
  const unit=['fit','reliefFit','defense','ace'].includes(key)?'':'權重';
  return SKILL_LABELS[key]+unit+' '+(lower?'−':'+')+value+'%';
}
// 突破每星讓技能效果 +10%（相對值，四捨五入到 0.1）。對手使用卡庫原卡，沒有星級。
function playerSkills(player){
  const skills={};
  const scale=1+cardStars(player)*BREAKTHROUGH.skillPerStar/100;
  for(const item of player?.skills||[]){
    const rule=skillRule(item);
    if(rule)skills[rule[0]]=Math.round(rule[1]*scale*10)/10;
  }
  return skills;
}
function fieldSkills(players){
  // 同類光環僅取場上最強者。代打換人後同步更新。
  const result={};
  for(const {skills:s={}} of players){
    for(const k of ['defense','arm','catch','captain','spirit','ground']){
      result[k]=Math.max(result[k]||0,s[k]||0,k==='defense'?s.fieldSpeed||0:0);
    }
  }
  return result;
}
function matchupContext(){
  const top=myTurn();
  const isLate=gs.inning>=7&&Math.abs(gs.scores[0]-gs.scores[1])<=2;
  const offense=top?gs.myField:gs.oppField;
  const defense=top?gs.oppField:gs.myField;
  return {top,isLate,offense,defense};
}
const HIT_TYPES=['h1','h2','h3','hr'];
// 教練專長對打席結果的影響。top：我方打擊中。只調整原本就可能發生的事件。
function applyCoachPerks(weights,top,pitcher){
  const fx=gs.perks||{};
  const scale=(types,percent)=>{if(percent)for(const t of types)weights[t]*=1+percent/100;};
  const scoring=!!(gs.bases[1]||gs.bases[2]);
  if(top){
    const hits=(scoring?fx.risp||0:0)+(gs.scores[0]<gs.scores[1]?fx.behind||0:0)+
      (gs.inning>=7?fx.lateBat||0:0)+(gs.inning>=9?fx.finale||0:0);
    scale(HIT_TYPES,hits);
    scale(['hr'],fx.homer);scale(['bb'],fx.walk);scale(['k'],-(fx.lessK||0));
    return;
  }
  const hits=(scoring?fx.rispPitch||0:0)+(gs.conceded?fx.rebound||0:0)+
    (gs.inning>=9?(fx.finale||0)+(gs.scores[0]>gs.scores[1]?fx.close||0:0):0);
  scale(HIT_TYPES,-hits);
  scale(['h1'],-(fx.infield||0));scale(['h2','h3'],-(fx.outfield||0));
  scale(['k'],fx.strikeout);scale(['go','dp'],fx.ground);scale(['dp'],fx.doublePlay);
  if(pitcher.type==='SP')scale(['bb'],-(fx.starterWalk||0));
}
// 我方投手體力消耗再減少的百分比
function perkStamina(pitcher){
  const fx=gs.perks||{};
  return (fx.stamina||0)+(pitcher.type==='SP'?fx.starterStamina||0:fx.reliefStamina||0)+
    (gs.inning>=7?fx.lateStamina||0:0)+
    (fx.taiwanStamina&&PLAYER_ID_MAP.get(pitcher.cardId)?.nat==='🇹🇼'?fx.taiwanStamina:0);
}
function adjustedWeights(weights,batter,pitcher,action,hitRun=action==='hitrun'){
  const {top,isLate,offense,defense}=matchupContext();
  const b=batter.skills||{},p=pitcher.skills||{};
  const historical=year=>year&&Number(year)===Number(gs.opp._eraYear??gs.opp.era??gs.opp.year);
  const trailing=getOffenseScore(top)<getDefenseScore(top);
  const lead=getDefenseScore(top)-getOffenseScore(top);
  const saveSituation=gs.inning>=9&&lead>0&&lead<=3;
  const team=NATION_EFFECTS[myNation]||{};
  const hit=(b.hit||0)+(b.twoWay||0)+(trailing?b.behind||0:0)+
    (gs.bases[1]||gs.bases[2]?b.risp||0:0)+(historical(batter.year)?b.retro||0:0)+
    (isLate?(b.lateBat||0)+(offense.spirit||0)+(top?gs.comboFx?.clutch||0:0):0)+(offense.captain||0);
  const pressure=(p.suppress||0)+(defense.catch||0)+(top?0:team.suppress||0);
  const extra=(top?team.extra||0:0)+(b.extra||0)+(b.powerSpeed||0);
  const pitching=(isLate?(p.latePitch||0)+(top?0:gs.comboFx?.clutch||0):0)+(saveSituation?p.save||0:0);
  const boost=n=>1+Math.min(n,100)/100;
  const suppress=n=>1-Math.min(n,60)/100;
  const onBase=boost(b.reach||0)*suppress(pressure);
  // 不創造原本機率為零的事件，例如空壘雙殺。
  for(const t of ['h1','h2','h3','hr'])weights[t]*=boost(hit)*onBase;
  for(const t of ['h2','h3','hr'])weights[t]*=boost(extra);
  weights.hr*=boost(b.hr||0);
  weights.bb*=onBase*suppress(p.control||0);
  weights.k*=boost((p.k||0)+(p.twoWay||0)+(historical(pitcher.year)?p.retro||0:0));
  const ground=boost((p.ground||0)+(defense.ground||0));
  weights.go*=ground;
  weights.dp*=ground*boost(p.dp||0);
  for(const t of ['go','fo','dp','k'])weights[t]*=boost(pitching);
  applyCoachPerks(weights,top,pitcher);
  // 打帶跑：打者只求碰到球，三振與雙殺變少，長打也變少。對手打帶跑時，可能同時有我方的防守戰術。
  if(hitRun){
    weights.k*=.84;weights.dp*=.3;weights.go*=1.08;weights.hr*=.7;weights.h2*=.88;weights.bb*=.8;
  }
  if(action==='power'){
    weights.hr*=1.65;weights.h2*=1.25;weights.k*=1.32;weights.h1*=.82;
  }else if(action==='attack'){
    weights.bb*=.5;weights.k*=1.25;weights.hr*=1.35;weights.h2*=1.15;
  }else if(action==='infield'){
    weights.go*=1.30;weights.h1*=1.20;weights.dp*=.6;
  }else if(action==='shift'||action==='deep'){
    // 佈陣的效果看打者類型：力量型（力量高於擊球）吃虧，擊球型反而佔便宜
    const pull=Math.max(-1,Math.min(1,((batter?.power??70)-(batter?.contact??70))/15));
    const slug=Math.max(-1,Math.min(1,((batter?.power??70)-72)/15));
    if(action==='shift'){
      // 拉打佈陣：拉打方向的滾地球多半被吃掉，反方向會漏出安打
      weights.h1*=1-.22*pull;weights.go*=1+.18*pull;weights.h2*=1.04+.04*Math.max(0,-pull);
    }else{
      // 外野後退：長打變少，但外野前方的安打變多
      weights.h2*=.86-.1*slug;weights.h3*=.6;weights.h1*=1.2-.06*slug;weights.fo*=1.03;
    }
  }
  return weights;
}

// ── 先發輪值與跨場疲勞 ──
// 每場結束：所有投手先恢復 recover 點，有登板的再加上「這場用掉的體力 × carry」；
// 後援連續兩場登板再多 backToBack。疲勞 f 的投手下一場從 100−f 的體力開始。
const PITCH_FATIGUE={recover:20,carry:0.8,backToBack:12,max:80,restedAt:40};
function pitcherFatigue(player){
  const st=GameState.pitching||{};
  return player?(st.fatigue?.[getPlayerKey(player)]||0):0;
}
// 今天的先發：從輪值的下一位開始找，跳過疲勞超過 restedAt 的；都很累就挑最不累的。
let fixedStarter=false; // 每週挑戰指定輪值第一位先發，不看平常的輪值
function todayStarter(){
  if(fixedStarter&&rotation[0])return {player:rotation[0],index:0};
  const slots=rotation.map((p,i)=>p?{player:p,index:i}:null).filter(Boolean);
  if(!slots.length)return null;
  const next=(GameState.pitching?.next||0)%rotation.length;
  const ordered=[...slots.filter(s=>s.index>=next),...slots.filter(s=>s.index<next)];
  return ordered.find(s=>pitcherFatigue(s.player)<=PITCH_FATIGUE.restedAt)
    ||[...ordered].sort((a,b)=>pitcherFatigue(a.player)-pitcherFatigue(b.player))[0];
}
function applyPitchingFatigue(game){
  const st=sanitizePitching(GameState.pitching);
  const lastSet=new Set(st.last);
  // 每位有疲勞的投手都恢復一次，不管這場在不在名單上（移到板凳不會直接清掉疲勞）
  const owned=new Set(collection.filter(Boolean).map(getPlayerKey));
  const starters=new Set(rotation.filter(Boolean).map(getPlayerKey));
  const fatigue={};
  for(const [id,n] of Object.entries(st.fatigue)){
    const f=Math.max(0,n-PITCH_FATIGUE.recover-(game.perks?.rest||0)-(starters.has(id)?game.perks?.starterRest||0:0));
    if(f>0&&owned.has(id))fatigue[id]=f;
  }
  const pitched=game.myPitchers.filter(p=>p.faced>0&&p.cardId);
  for(const p of pitched){
    const used=Math.max(0,(p.startStamina??100)-p.stamina);
    const extra=p.type!=='SP'&&lastSet.has(p.cardId)?PITCH_FATIGUE.backToBack:0;
    const f=Math.min(PITCH_FATIGUE.max,Math.round((fatigue[p.cardId]||0)+used*PITCH_FATIGUE.carry+extra));
    if(f>0)fatigue[p.cardId]=f;else delete fatigue[p.cardId];
  }
  const next=game.starterIndex==null?st.next:(game.starterIndex+1)%Math.max(1,rotation.length);
  GameState.pitching={next,fatigue,last:pitched.map(p=>p.cardId)};
}

// 只在特定模式生效的總教練專長
function coachModeBonus(opp){
  const perks=getCoachPerks();
  return (opp?._challengeType==='wbc'?perks.wbcAll||0:0)+(opp?._challengeType==='dynasty'?perks.dynastyAll||0:0);
}
function getMyMatchPreviewRatings(opp=null){
  const {batBonus,pitBonus,mgrBonus:baseMgr}=getCoachBonus();
  const mgrBonus=baseMgr+coachModeBonus(opp);
  const slots=battingOrder.map(idx=>({player:lineup[idx],idx})).filter(s=>s.player);
  const bats=slots.map(({player,idx})=>matchPlayerOvr(player,'lineup',idx,batBonus+mgrBonus));
  const batOvr=bats.length?Math.round(bats.reduce((sum,v)=>sum+v,0)/bats.length):0;
  const starter=todayStarter();
  const pitOvr=starter?matchPlayerOvr(starter.player,'rotation',starter.index,pitBonus+mgrBonus):0;
  return {batOvr,pitOvr,overall:clampRating(batOvr*.56+pitOvr*.44)};
}
function getOpponentMatchPreviewRatings(opp){
  const roster=buildOpponentTeamFromYear(opp);
  const batBase=roster.starters.length
    ?Math.round(roster.starters.reduce((sum,player)=>sum+player.ovr,0)/roster.starters.length)
    :opp.str;
  const pitPool=[...roster.rotation,...roster.bullpen];
  const pitBase=pitPool.length
    ?Math.round(pitPool.reduce((sum,player)=>sum+player.ovr,0)/pitPool.length)
    :opp.str;
  const boost=opp._boost||0;
  const batOvr=clampRating(batBase*.82+opp.str*.18+boost);
  const pitOvr=clampRating(pitBase*.82+opp.str*.18+boost);
  const starterPitOvr=roster.rotation[0]
    ?clampRating((roster.rotation[0].ovr+boost)*.72+pitOvr*.28)
    :pitOvr;
  return {
    roster,
    batOvr,
    pitOvr:starterPitOvr,
    overall:clampRating(batOvr*.56+starterPitOvr*.44),
  };
}
// 賽前投手狀態：今天的先發，以及還在疲勞中的投手（體力會從較低的值開始）
function renderMatchStaff(){
  const box=document.getElementById('match-staff');
  if(!box)return;
  const starter=todayStarter();
  box.hidden=!starter;
  box.replaceChildren();
  if(!starter)return;
  const head=document.createElement('div');head.className='ms-head';
  const lbl=document.createElement('span');lbl.textContent='今日先發';
  const name=document.createElement('b');name.textContent=cardLabel(starter.player);
  const tag=document.createElement('em');
  const f=pitcherFatigue(starter.player);
  tag.textContent=f?'體力 '+(100-f):'體力充足';
  head.append(lbl,name,tag);
  box.appendChild(head);
  const tired=[...rotation,...getActiveBullpen()].filter(p=>p&&p!==starter.player&&pitcherFatigue(p)>0)
    .sort((a,b)=>pitcherFatigue(b)-pitcherFatigue(a));
  if(tired.length){
    const row=document.createElement('details');row.className='ms-tired';
    const count=document.createElement('summary');count.textContent=tired.length+' 名投手疲勞';
    row.appendChild(count);
    for(const p of tired){
      const line=document.createElement('div');
      const who=document.createElement('span');who.textContent=cardLabel(p);
      const left=document.createElement('b');left.textContent='體力 '+(100-pitcherFatigue(p));
      line.append(who,left);
      row.appendChild(line);
    }
    box.appendChild(row);
  }
}
function journeyOpponents(){
  const flag=getNationConfig(myNation)?.flag;
  return PLAYABLE_WBC_ERAS.flatMap(era=>era.teams.filter(t=>t.flag!==flag));
}
function dynastyOpponents(){
  return PLAYABLE_WBC_ERAS
    .map(era=>{
      const top=era.teams.find(t=>t.champion)||[...era.teams].sort((a,b)=>b.str-a.str)[0];
      return top?{...top,_eraLabel:era.label,_eraYear:era.year}:null;
    })
    .filter(Boolean)
    .sort((a,b)=>b.str-a.str||b._eraYear-a._eraYear)
    .slice(0,6);
}
// 模擬結果：我方戰力高 6 左右時勝率約五到七成。挑還沒贏過、又打得贏的隊伍裡最強的；
// 全部贏過後改挑還沒滿 3 星的。fair=false 代表剩下的都比較難，給最弱的一隊。
const FAIR_EDGE=6;
let lastBeatenFlag=null; // 剛贏過的國家先不連續推薦
function suggestJourney(teams,mine){
  const fresh=teams.filter(t=>!getJourneyStars(t));
  const rows=(fresh.length?fresh:teams.filter(t=>getJourneyStars(t)<3))
    .map(opp=>({opp,power:getOpponentMatchPreviewRatings(opp).overall}))
    .sort((a,b)=>a.power-b.power);
  const fair=rows.filter(row=>mine-row.power>=FAIR_EDGE);
  return rows.length?{...(fair.findLast(row=>row.opp.flag!==lastBeatenFlag)||fair.at(-1)||rows[0]),fair:fair.length>0}:null;
}
function suggestedCardHTML(pick){
  if(!pick)return '';
  return `<button type="button" class="next-opp" onclick="playSuggested()">
    <span class="opp-flag">${flagIcon(pick.opp.flag,{width:34})}</span>
    <span class="opp-inf"><small>推薦對手</small><b>${pick.opp.name}</b></span>
    <span class="opp-str">${pick.power}</span><span class="next-go">開打</span></button>`;
}
function playSuggested(){
  const pick=suggestJourney(journeyOpponents(),getMyMatchPreviewRatings().overall);
  if(pick)startGame({...pick.opp});
}
function renderMatchSetup(){
  renderMatchStaff();
  const myPreview=getMyMatchPreviewRatings();
  const n=getNationConfig(myNation);
  const summary=document.getElementById('match-effects');
  if(summary)summary.textContent=n?matchNationLabel(n)+'　打線 '+myPreview.batOvr+'／先發 '+myPreview.pitOvr:'';
  document.getElementById('match-mode-grid')?.classList.toggle('collapsed',!!selMatchMode);
  const journeyTeams=journeyOpponents();
  const hints={
    'jr-hint':'★ '+journeyTeams.reduce((sum,t)=>sum+getJourneyStars(t),0)+' / '+journeyTeams.length*3+'　已勝 '+journeyTeams.filter(t=>getJourneyStars(t)).length+' 隊',
    'dy-hint':dynastyRun().step?'進行中　第 '+(dynastyRun().step+1)+' 關':dynastyRun().clears?'第 '+(dynastyRun().clears+1)+' 輪':dynastyRun().best?'最佳 '+dynastyRun().best+' / 6 關':'連闖 6 關',
    'wc-hint':WBC2026.headline(),
    'wk-hint':Weekly.headline(),
  };
  for(const [id,text] of Object.entries(hints)){
    const hint=document.getElementById(id);
    if(hint)hint.textContent=text;
  }
  ['journey','dynasty','wbc','weekly'].forEach(mode=>{
    document.getElementById('match-mode-'+mode)?.classList.toggle('active',selMatchMode===mode);
  });
  const detail=document.getElementById('match-detail');
  if(detail){
    detail.classList.toggle('has-mode',!!selMatchMode);
    if(selMatchMode==='journey'){
      if(selJourneyView==='eras'){
        const myNatFlagJ=n?n.flag:null;
        const eraCards=PLAYABLE_WBC_ERAS.slice().sort((a,b)=>b.year-a.year).map((era,_si)=>{
          const origIdx=PLAYABLE_WBC_ERAS.indexOf(era);
          const allOpps=era.teams.filter(t=>!(myNatFlagJ&&t.flag===myNatFlagJ));
          const total=allOpps.length;
          const cleared=allOpps.filter(t=>getJourneyStars(t)>0).length;
          const champTeam=era.teams.find(t=>t.champion);
          const pct=total?Math.round(cleared/total*100):0;
          const done=cleared===total&&total>0;
          return `<button class="jec${done?' done':''}" type="button" onclick="openJourneyEra(${origIdx})">
            <div class="jec-top">
              <div class="jec-year">${era.year}</div>
              <div class="jec-champ">${champTeam?flagIcon(champTeam.flag,{width:24}):uiIcon('trophy',{className:'trophy-icon'})}</div>
            </div>
            <div class="jec-body">
              <div class="jec-label">${era.label.replace(/^\d{4}\s*/,'')}</div>
              <div class="jec-prog-row">
                <div class="jec-prog-bar"><div class="jec-prog-fill" style="width:${pct}%"></div></div>
                <div class="jec-prog-txt">${cleared}/${total} 隊</div>
              </div>
            </div>
            <div class="jec-arr">›</div>
          </button>`;
        }).join('');
        detail.innerHTML=`
          <div class="match-detail-card">
            <div class="match-detail-top">
              <div>
                <div class="match-detail-title">經典賽征途</div>
              </div>
              <button class="match-detail-close" type="button" onclick="setMatchMode('journey')" aria-label="關閉征途詳情">×</button>
            </div>
            ${suggestedCardHTML(suggestJourney(journeyTeams,myPreview.overall))}
            <div class="journey-era-grid">${eraCards}</div>
          </div>`;
      }else{
        detail.innerHTML=`
          <div class="match-detail-card">
            <div class="match-detail-top">
              <button class="jec-back" type="button" onclick="backToJourneyEras()">‹ 年份</button>
              <button class="match-detail-close" type="button" onclick="setMatchMode('journey')" aria-label="關閉征途詳情">×</button>
            </div>
            <div id="era-header"></div>
            <div class="match-section-head">
              <span>本屆強敵</span>
              <span class="match-section-note" id="match-stage-note"></span>
            </div>
            <div class="opp-list" id="opp-list"></div>
          </div>`;
      }
    }else if(selMatchMode==='dynasty'){
      detail.innerHTML=`
        <div class="match-detail-card run-card">
          <div class="match-detail-top">
            <div>
              <div class="match-detail-title">王朝挑戰 <span id="run-best" class="icon-label"></span></div>
            </div>
            <button class="match-detail-close" type="button" onclick="setMatchMode('dynasty')" aria-label="關閉王朝挑戰詳情">×</button>
          </div>
          <div id="dynasty-run"></div>
        </div>`;
    }else if(selMatchMode==='wbc'){
      WBC2026.render(detail);
    }else if(selMatchMode==='weekly'){
      Weekly.render(detail);
    }else{
      detail.innerHTML='';
    }
  }
  if(selEraIdx>=PLAYABLE_WBC_ERAS.length)selEraIdx=0;
  const curEra=PLAYABLE_WBC_ERAS[selEraIdx];
  const champTeam=curEra?.teams.find(t=>t.champion);
  // 只在 journey opps 視圖才渲染 era-header / stage-note
  if(selMatchMode==='journey'&&selJourneyView==='opps'){
    const ehdr=document.getElementById('era-header');
    if(ehdr&&curEra)ehdr.innerHTML=`<div class="era-header"><div class="era-champ-flag">${champTeam?flagIcon(champTeam.flag,{width:34}):uiIcon('trophy',{className:'trophy-icon'})}</div><div class="era-info"><div class="era-title">${curEra.label}</div>${champTeam&&champTeam.mvp?`<div class="era-mvp icon-label">${uiIcon('medal')}當屆 MVP：${champTeam.mvp}</div>`:''}</div></div>`;
    const stageNote=document.getElementById('match-stage-note');
    if(stageNote&&curEra)stageNote.innerHTML=`每隊首勝 ${uiIcon('gem',{className:'currency-icon'})} ${FIRST_CLEAR_GEMS}`;
  }

  const ol=document.getElementById('opp-list');
  if(ol&&curEra){
    ol.innerHTML='';
    const myStr=myPreview.overall||75;
    const myNatFlag=n?n.flag:'';
    // 由弱到強排，先看得到打得贏的隊伍
    const rivals=curEra.teams.filter(opp=>!(myNatFlag&&opp.flag===myNatFlag))
      .sort((a,b)=>getOpponentMatchPreviewRatings(a).overall-getOpponentMatchPreviewRatings(b).overall);
    const pick=suggestJourney(rivals,myStr);
    rivals.forEach(opp=>{
      const oppPreview=getOpponentMatchPreviewRatings(opp);
      const diff=myStr-oppPreview.overall;
      const dc=diff>=0?'var(--hm-title-accent)':'#d84a58';
      const diffTxt=diff>0?`+${diff}`:diff===0?'±0':`${diff}`;
      const bestStars=getJourneyStars(opp);
      const cleared=bestStars>0;
      const oppRoster=oppPreview.roster;
      const rosterKey=getMatchRosterKey(opp);
      const expanded=expandedMatchRosterKey===rosterKey;
      const row=document.createElement('div');
      row.className='opp-row'+(cleared?' cleared':'');
      row.innerHTML=`<div class="opp-flag">${flagIcon(opp.flag,{width:34})}</div>
        <div class="opp-inf">
          <div class="opp-top"><span class="opp-nm">${opp.name}</span>${opp.champion?`<span class="champ-tag icon-label">${uiIcon('trophy')}冠軍</span>`:''}${opp===pick?.opp&&pick.fair?'<span class="opp-pick">推薦</span>':''}${cleared?buildJourneyStarsMarkup(bestStars):''}</div>
          <div class="opp-sb">打線 ${oppPreview.batOvr}　先發 ${oppPreview.pitOvr}</div>
        </div>
        <button class="opp-roster-toggle" type="button" aria-expanded="${expanded}">${expanded?'收起':'名單'}</button>
        <div class="opp-power" style="color:${dc}"><b class="opp-str">${oppPreview.overall}</b><small>${diffTxt}</small></div>
        ${expanded?rosterDetailHTML(oppRoster):''}`;
      row.querySelector('.opp-roster-toggle')?.addEventListener('click',e=>{
        e.stopPropagation();
        toggleMatchRoster(rosterKey);
      });
      row.onclick=()=>startGame({...opp});
      ol.appendChild(row);
    });
  }

  renderDynastyRun();
}
function rosterDetailHTML(roster){
  return '<div class="opp-roster-detail">'+[['先發',roster.starters],['替補',roster.bench],['輪值',roster.rotation],['牛棚',roster.bullpen]]
    .filter(([,players])=>players.length)
    .map(([title,players])=>`<div><b>${title}</b><span>${players.map(player=>cleanName(player.name)).join('、')}</span></div>`).join('')+'</div>';
}
function startGame(opp){
  if(opp._challengeType==='wbc'&&!WBC2026.matches(opp))return;
  if(gs&&!gs.done)return;
  if(battingOrder.length!==9||new Set(battingOrder).size!==9||
     Array.from(battingOrder).some(i=>!Number.isInteger(i)||i<0||i>8||!lineup[i]||isPitcherPlayer(lineup[i]))){
    showSaveToast('請先在組隊排好 9 位野手與打序');return;
  }
  if(!rotation[0]||!isPitcherPlayer(rotation[0])){
    showSaveToast('請先在輪值第一格安排先發投手');return;
  }
  if(getActiveBench().some(p=>p&&isPitcherPlayer(p))||
     [...rotation,...getActiveBullpen()].some(p=>p&&!isPitcherPlayer(p))){
    showSaveToast('請檢查投手與野手的配置');return;
  }
  const teamKeys=[...lineup,...bench,...rotation,...bullpen].filter(Boolean).map(getPlayerKey);
  const ownedKeys=new Set(collection.map(getPlayerKey));
  if(new Set(teamKeys).size!==teamKeys.length||teamKeys.some(key=>!ownedKeys.has(key))){
    showSaveToast('陣容有重複或未收藏的球員，請重新編排');
    return;
  }
  const n=getNationConfig(myNation);
  const myFlag=n?n.flag:'tw';
  document.getElementById('gs-my-flag').innerHTML=flagIcon(myFlag,{width:26});
  document.getElementById('gs-opp-flag').innerHTML=flagIcon(opp.flag,{width:26});
  document.getElementById('gs-my-nm').textContent=n?n.name:'我的球隊';
  document.getElementById('gs-opp-nm').textContent=opp.name.replace(/ \d{4}$/,'');
  ['gs-s1','gs-s2'].forEach(id=>document.getElementById(id).textContent='0');
  document.getElementById('gs-inn').textContent='1局上';
  document.getElementById('gs-log').innerHTML='';

  document.getElementById('game-result').classList.remove('show');
  const grBox=document.getElementById('gr-box');
  if(grBox)grBox.innerHTML='';
  const coachBonuses=getCoachBonus();
  const {batBonus,pitBonus}=coachBonuses;
  const mgrBonus=coachBonuses.mgrBonus+coachModeBonus(opp);

  const {batOvr:myBatOvr,pitOvr:myPitOvr}=getMyMatchPreviewRatings(opp);
  const myBatters=battingOrder.map((idx,orderIdx)=>{
    const player=lineup[idx];
    return buildBatterProfile({name:player.name,pos:player.pos,
      ovr:matchPlayerOvr(player,'lineup',idx,batBonus+mgrBonus),player,slotIndex:orderIdx,
      boost:matchPlayerBonus(player,'lineup')});
  });
  const myBenchProfiles=getActiveBench()
    .filter(Boolean)
    .map((player,i)=>buildBatterProfile({
      name:player.name,
      pos:player.pos,
      ovr:matchPlayerOvr(player,'bench',i,batBonus+mgrBonus),
      player,
      slotIndex:9+i,
      boost:matchPlayerBonus(player,'bench'),
    }));
  // 輪值輪到的先發投手先發；其餘先發投手這場當長中繼，吃牛棚加成。體力從上一場留下的疲勞扣起。
  const starter=todayStarter();
  const rested=(profile,player)=>{
    profile.stamina=profile.startStamina=100-pitcherFatigue(player);
    return profile;
  };
  const mySP=rotation.map((p,i)=>{
    if(!p)return null;
    const relief=i!==starter?.index;
    return rested(buildPitcherProfile({name:p.name,ovr:matchPlayerOvr(p,'rotation',i,pitBonus+mgrBonus,{relief}),
      type:relief?'LR':'SP',player:p,boost:matchPlayerBonus(p,'rotation',{relief})}),p);
  });
  const myRP=getActiveBullpen().map((p,i)=>p?rested(buildPitcherProfile({name:p.name,ovr:matchPlayerOvr(p,'bullpen',i,pitBonus+mgrBonus),type:hasPos(p,'CP')?'CP':'RP',player:p,boost:matchPlayerBonus(p,'bullpen')}),p):null).filter(Boolean);
  const myPitchers=[
    ...(starter?[mySP[starter.index]]:[]),
    ...myRP,
    ...mySP.filter((p,i)=>p&&i!==starter?.index),
  ];

  const oppRoster=buildOpponentTeamFromYear(opp);
  const oppBatBase=oppRoster.starters.length
    ?Math.round(oppRoster.starters.reduce((sum,player)=>sum+player.ovr,0)/oppRoster.starters.length)
    :opp.str;
  const oppPitPool=[...oppRoster.rotation,...oppRoster.bullpen];
  const oppPitBase=oppPitPool.length
    ?Math.round(oppPitPool.reduce((sum,player)=>sum+player.ovr,0)/oppPitPool.length)
    :opp.str;
  const boost=opp._boost||0; // 賽季奪冠後，下一屆的對手全隊加這麼多
  const oppBatOvr=clampRating(oppBatBase*.82+opp.str*.18+boost);
  const oppPitOvr=clampRating(oppPitBase*.82+opp.str*.18+boost);
  const oppBatters=oppRoster.starters.length
    ?oppRoster.starters.map((player,i)=>buildBatterProfile({
      name:player.name,
      pos:player.pos||'',
      ovr:clampRating((player.ovr+boost)*.72+oppBatOvr*.28),
      player,boost,
      slotIndex:i,
    }))
    :Array.from({length:9},(_,i)=>buildBatterProfile({name:opp.roster?.batters[i][0]||`${opp.name} ${i+1}番`,pos:opp.roster?.batters[i][1]||'',ovr:oppBatOvr,slotIndex:i}));
  const oppBenchProfiles=oppRoster.bench.map((player,i)=>buildBatterProfile({
    name:player.name,
    pos:player.pos||'',
    ovr:clampRating((player.ovr+boost)*.72+oppBatOvr*.28),
    player,boost,
    slotIndex:9+i,
  }));
  while(oppBatters.length<9)oppBatters.push(buildBatterProfile({name:`${opp.name} ${oppBatters.length+1}番`,pos:'',ovr:oppBatOvr,slotIndex:oppBatters.length}));

  const oppPitchers=[...oppRoster.rotation,...oppRoster.bullpen].length
    ?[
      ...(oppRoster.rotation[0]?[oppRoster.rotation[0]]:[]),
      ...oppRoster.bullpen,
      ...oppRoster.rotation.slice(1),
    ].map((player,i)=>buildPitcherProfile({
      name:player.name,
      ovr:clampRating((player.ovr+boost)*.72+oppPitOvr*.28-(i===1?1:0)+(i===2?-1:0)),
      type:i===0?'SP':hasPos(player,'CP')?'CP':(hasPos(player,'RP')?'RP':'LR'),
      player,boost,
    }))
    :opp.roster?opp.roster.pitchers.map((name,i,all)=>buildPitcherProfile({
      name,type:i===0?'SP':i===all.length-1?'CP':'RP',
      ovr:Math.round(oppPitOvr*(i===0?1:i===all.length-1?.98:.97)),
    }))
    :[
      buildPitcherProfile({name:opp.name+' 先發',ovr:oppPitOvr,type:'SP'}),
      buildPitcherProfile({name:opp.name+' 中繼',ovr:Math.round(oppPitOvr*0.97),type:'RP'}),
      buildPitcherProfile({name:opp.name+' 終結',ovr:Math.round(oppPitOvr*0.98),type:'CP'}),
    ];

  const displayMyPitOvr=myPitchers[0]?.ovr??myPitOvr;
  const displayOppPitOvr=oppPitchers[0]?.ovr??oppPitOvr;
  const myTeamOvr=clampRating(myBatOvr*.56+displayMyPitOvr*.44);
  const oppTeamOvr=clampRating(oppBatOvr*.56+displayOppPitOvr*.44);

  gs={inning:1,half:'top',
    home:opp._home??matchCount%2===1, // 賽季照賽程，其他模式每打完一場輪流先攻後攻
    outs:0,bases:[null,null,null],scores:[0,0],defensiveOuts:[0,0],done:false,opp,
    myStr:Math.min(99,myBatOvr),
    myPitStr:Math.min(99,displayMyPitOvr),
    coachBonuses,
    perks:getCoachPerks(),conceded:false, // conceded：上一個打席剛失分
    comboFx:comboEffects(),comboList:teamCombos(),
    myTeamOvr,
    oppBatOvr,
    oppPitOvr:Math.min(99,displayOppPitOvr),
    oppTeamOvr,
    myField:fieldSkills(myBatters),oppField:fieldSkills(oppBatters),
    myBox:[...myBatters],oppBox:[...oppBatters],
    decision:null,lastDecision:null,keyStops:0,
    run:opp._challengeType==='dynasty'?{...dynastyRun()}:null, // 王朝連闖選過的強化
   manualBatter:false,manualPitcher:false,
    myBatters,myBatterIdx:0,
    oppBatters,oppBatterIdx:0,
    myBench:myBenchProfiles,
    oppBench:oppBenchProfiles,
    oppRotation:oppRoster.rotation,
    oppBullpen:oppRoster.bullpen,
    myPitchers,myPitIdx:0,starterIndex:starter?starter.index:null,pitchPlan:GameState.pitchPlan,
    oppPitchers,oppPitIdx:0,
    lineScore:[[],[]], // 每局得分：[我方, 對方]；沒打的半局留空
    stats:{myH:0,myHR:0,myK:0,myBB:0,oppH:0,oppHR:0,oppK:0,oppBB:0}};
  document.getElementById('game-screen').classList.add('show');
  hideTactics();
  setGameControls(false);
  updateGameUI();
}
// 現在是不是我方打擊。gs.home 為 true 時我方後攻，在下半局打擊。
// 下面各函式的 isTop／top 參數都是「我方打擊中」，不是上半局。
function myTurn(game=gs){return (game.half==='top')!==!!game.home;}
function getCurPitcher(isTop){return isTop?(gs.oppPitchers[gs.oppPitIdx]||gs.oppPitchers[0]):(gs.myPitchers[gs.myPitIdx]||gs.myPitchers[0]);}
function getCurBatter(isTop){if(isTop){if(!gs.myBatters.length)return null;return gs.myBatters[gs.myBatterIdx%gs.myBatters.length];}if(!gs.oppBatters.length)return null;return gs.oppBatters[gs.oppBatterIdx%gs.oppBatters.length];}
function clampRating(val,min=40,max=99){
  return Math.max(min,Math.min(max,Math.round(val)));
}
function getOpponentYearPool(opp){
  const exact=ALL_PLAYERS.filter(player=>player.nat===opp.flag&&player.year===opp.era);
  if(exact.length)return exact;
  const sameNation=ALL_PLAYERS
    .filter(player=>player.nat===opp.flag)
    .sort((a,b)=>Math.abs((a.year??opp.era)-opp.era)-Math.abs((b.year??opp.era)-opp.era)||b.ovr-a.ovr);
  const fallbackYear=sameNation[0]?.year;
  return fallbackYear==null?sameNation:sameNation.filter(player=>player.year===fallbackYear);
}
function buildBatterProfile({name,pos='',ovr=72,player=null,slotIndex=0,boost=0}){
  if(player){
    const contact=boostAbility(getAbilityValue(player,0)||ovr,boost);
    const power=boostAbility(getAbilityValue(player,1)||ovr,boost);
    const eye=boostAbility(getAbilityValue(player,2)||ovr,boost);
    const speed=boostAbility(getAbilityValue(player,3)||ovr,boost);
    const mental=boostAbility(getAbilityValue(player,5)||ovr,boost);
    return {
      name,pos,ovr,cardId:getPlayerKey(player),year:player.year,skills:playerSkills(player),
      contact,power,eye,speed,mental,
      atBatOvr:clampRating(ovr*.58+contact*.2+power*.08+eye*.08+mental*.06),
      ab:0,h:0,hr:0,rbi:0,
    };
  }
  const slotMods=[
    {contact:4,power:2,eye:4,speed:3,mental:2},
    {contact:3,power:1,eye:2,speed:4,mental:1},
    {contact:5,power:5,eye:2,speed:0,mental:3},
    {contact:2,power:7,eye:1,speed:-1,mental:3},
    {contact:1,power:4,eye:0,speed:-1,mental:1},
    {contact:0,power:1,eye:0,speed:0,mental:0},
    {contact:-1,power:0,eye:-1,speed:1,mental:0},
    {contact:-2,power:-1,eye:-1,speed:1,mental:-1},
    {contact:-3,power:-2,eye:-2,speed:0,mental:-1},
  ][slotIndex]||{contact:0,power:0,eye:0,speed:0,mental:0};
  const contact=clampRating(ovr+slotMods.contact);
  const power=clampRating(ovr+slotMods.power);
  const eye=clampRating(ovr+slotMods.eye);
  const speed=clampRating(ovr+slotMods.speed);
  const mental=clampRating(ovr+slotMods.mental);
  return {
    name,pos,ovr,
    contact,power,eye,speed,mental,
    atBatOvr:clampRating(ovr*.64+contact*.16+power*.08+eye*.07+mental*.05),
    ab:0,h:0,hr:0,rbi:0,
  };
}
function buildPitcherProfile({name,ovr=75,type='SP',player=null,boost=0}){
  const stuff=player?boostAbility(getAbilityValue(player,0)||ovr,boost):clampRating(ovr+3);
  const control=player?boostAbility(getAbilityValue(player,1)||ovr,boost):clampRating(ovr);
  const breakBall=player?boostAbility(getAbilityValue(player,2)||ovr,boost):clampRating(ovr+1);
  const endurance=player?(getAbilityValue(player,3)||ovr):clampRating(ovr);
  const mental=player?boostAbility(getAbilityValue(player,4)||ovr,boost):clampRating(ovr);
  return {
    name,ovr,stamina:100,type,cardId:player?getPlayerKey(player):null,faced:0,year:player?.year,skills:playerSkills(player),
    stuff,control,breakBall,endurance,mental,
  };
}
// 個人體力：75 為基準，每高 1 點消耗少 1.5%，範圍 0.7–1.4 倍。
// 後援投手一次登板的打者數上限：一般後援約一局、長中繼約三局，個人體力越高可以投越久。
function reliefOutingLimit(pitcher){
  const endurance=Number(pitcher?.endurance)||75;
  const base=pitcher?.type==='LR'?9:3;
  return Math.max(3,Math.round(base+(endurance-75)/8));
}
function reliefOutingDone(pitcher){
  return !!pitcher&&pitcher.type!=='SP'&&gs.outs>=3&&pitcher.faced>=reliefOutingLimit(pitcher);
}
function pitcherDone(pitcher,plan){
  if(pitcher.type!=='SP')return pitcher.stamina<=15||reliefOutingDone(pitcher);
  const p=PITCH_PLANS[plan]||PITCH_PLANS.normal;
  return pitcher.stamina<=p.pull||(gs.inning>=p.late&&pitcher.stamina<p.lateAt)||gs.inning>=p.last;
}
function pitcherStaminaFactor(pitcher){
  const endurance=Number(pitcher?.endurance)||75;
  return Math.max(0.7,Math.min(1.4,1-(endurance-75)*0.015));
}
function buildOpponentTeamFromYear(opp){
  const pool=getOpponentYearPool(opp);
  const batters=pool
    .filter(player=>!isPitcherPlayer(player))
    .sort((a,b)=>b.ovr-a.ovr||cleanName(a.name).localeCompare(cleanName(b.name),'zh-Hant'));
  const pitchers=pool
    .filter(player=>isPitcherPlayer(player))
    .sort((a,b)=>b.ovr-a.ovr||cleanName(a.name).localeCompare(cleanName(b.name),'zh-Hant'));
  const starters=Array(9).fill(null);
  const bench=[];
  const usedBatters=new Set();
  const desiredStarterSlots=['C','1B','2B','3B','SS','LF','CF','RF','DH'];
  const getDefenseFitScore=(player,slotPos)=>{
    if(slotPos==='DH')return hasPos(player,'DH')?3:1;
    if(hasPos(player,slotPos))return 4;
    if(['LF','CF','RF'].includes(slotPos)&&hasPos(player,'OF'))return 3;
    if(['LF','RF'].includes(slotPos)&&['LF','RF'].some(pos=>hasPos(player,pos)))return 2;
    if(slotPos==='CF'&&['LF','RF'].some(pos=>hasPos(player,pos)))return 1;
    return 0;
  };
  const takeBatter=(predicate,slotPos=null)=>{
    const candidate=batters
      .filter(player=>!usedBatters.has(getPlayerKey(player)))
      .filter(predicate)
      .sort((a,b)=>{
        const fitDiff=slotPos?getDefenseFitScore(b,slotPos)-getDefenseFitScore(a,slotPos):0;
        if(fitDiff!==0)return fitDiff;
        const versatilityDiff=posArr(a).length-posArr(b).length;
        if(versatilityDiff!==0)return versatilityDiff;
        return b.ovr-a.ovr;
      })[0];
    if(candidate)usedBatters.add(getPlayerKey(candidate));
    return candidate||null;
  };
  const fillStarterSlot=(slotPos)=>{
    if(slotPos==='DH'){
      return takeBatter(player=>hasPos(player,'DH'),slotPos)
        || takeBatter(player=>['1B','LF','RF','OF'].some(pos=>hasPos(player,pos)),slotPos)
        || takeBatter(()=>true,slotPos);
    }
    if(['LF','CF','RF'].includes(slotPos)){
      return takeBatter(player=>hasPos(player,slotPos),slotPos)
        || takeBatter(player=>hasPos(player,'OF'),slotPos)
        || takeBatter(player=>['LF','CF','RF'].some(pos=>hasPos(player,pos)),slotPos)
        || takeBatter(()=>true,slotPos);
    }
    return takeBatter(player=>hasPos(player,slotPos),slotPos)
      || takeBatter(()=>true,slotPos);
  };
  desiredStarterSlots.forEach((slotPos,i)=>{starters[i]=fillStarterSlot(slotPos);});
  batters.filter(player=>!usedBatters.has(getPlayerKey(player))).forEach(player=>bench.push(player));

  const rotation=[];
  const bullpen=[];
  const cps=pitchers.filter(player=>hasPos(player,'CP'));
  const rps=pitchers.filter(player=>hasPos(player,'RP'));
  const sps=pitchers.filter(player=>hasPos(player,'SP')||(!hasPos(player,'RP')&&!hasPos(player,'CP')&&player.pit));
  const otherPitchers=pitchers.filter(player=>!hasPos(player,'SP')&&!hasPos(player,'RP')&&!hasPos(player,'CP'));
  const usedPitchers=new Set();
  const addPitcher=(list,player)=>{
    if(!player)return false;
    const key=getPlayerKey(player);
    if(usedPitchers.has(key))return false;
    usedPitchers.add(key);
    list.push(player);
    return true;
  };
  sps.forEach(player=>{ if(rotation.length<5)addPitcher(rotation,player); });
  otherPitchers.forEach(player=>{ if(rotation.length<5)addPitcher(rotation,player); });
  cps.forEach(player=>{ if(bullpen.length<9)addPitcher(bullpen,player); });
  rps.forEach(player=>{ if(bullpen.length<9)addPitcher(bullpen,player); });
  otherPitchers.forEach(player=>{ if(bullpen.length<9)addPitcher(bullpen,player); });
  sps.forEach(player=>{ if(bullpen.length<9)addPitcher(bullpen,player); });
  pitchers.forEach(player=>{
    if(rotation.length<5)addPitcher(rotation,player);
    else if(bullpen.length<9)addPitcher(bullpen,player);
  });
  return {
    starters:starters.filter(Boolean),
    bench,
    rotation,
    bullpen,
    batters,
    pitchers,
  };
}
// 揭曉關鍵打席時，先留住剛才的對決，不換成下一位打者
let holdDuel=false;
const battingOrderOf=game=>game.home?[1,0]:[0,1]; // 先攻的隊排上面
function renderScoreboard(){
  const played=Math.max(gs.inning,9);
  const innings=[...Array(9)].map((_,i)=>played-9+i);
  const now=myTurn()?0:1;
  const row=(name,side)=>`<tr><th scope="row">${name}</th>${innings.map(i=>
    side===now&&i===gs.inning-1&&!gs.done?`<td class="on">${gs.lineScore[side][i]??0}</td>`:`<td>${gs.lineScore[side][i]??''}</td>`).join('')}<td class="r">${gs.scores[side]}</td></tr>`;
  document.getElementById('gs-line').innerHTML=`<tr><td></td>${innings.map(i=>`<th scope="col">${i+1}</th>`).join('')}<th scope="col">分</th></tr>`+
    battingOrderOf(gs).map(side=>row(side?gs.opp.name.replace(/ \d{4}$/,''):getNationConfig(myNation)?.name||'我方',side)).join('');
}
function updateGameUI(){
  markLive();
  const isTop=myTurn();
  ['base1','base2','base3'].forEach((id,i)=>{document.getElementById(id).className=gs.bases[i]?'on':'';});
  document.getElementById('gs-outs').innerHTML=[0,1,2].map(i=>`<u${i<gs.outs?' class="on"':''}></u>`).join('');
  document.getElementById('gs-outs').setAttribute('aria-label',gs.outs+' 出局');
  renderScoreboard();
  if(holdDuel)return;
  const pitcher=getCurPitcher(isTop);
  document.getElementById('gs-now').className='gs-now'+(isTop?' mine':'');
  document.getElementById('gs-batter-name').textContent=cleanName(getCurBatter(isTop).name);
  document.getElementById('gs-pitcher-name').textContent='對 '+cleanName(pitcher.name);
  document.getElementById('gs-stamina').textContent='體力 '+Math.max(0,Math.round(pitcher.stamina))+'%';
  updateFormula();
}
function calcMatchSig(){
  const isTop=myTurn();
  const pitcher=getCurPitcher(isTop);
  const batter=getCurBatter(isTop);
  const batOvr=batter?.atBatOvr??(isTop?gs.myStr:gs.oppBatOvr);
  const pitOvr=pitcher.ovr;
  const offenseTeamOvr=isTop?(gs.myTeamOvr??gs.myStr):(gs.oppTeamOvr??gs.oppBatOvr);
  const baseDefenseTeamOvr=isTop?(gs.oppTeamOvr??gs.oppPitOvr):(gs.myTeamOvr??gs.myPitStr);
  const field=isTop?gs.oppField:gs.myField;
  const defBonus=(isTop?0:(gs.coachBonuses?.defBonus||0)+(NATION_EFFECTS[myNation]?.defense||0)+(gs.comboFx?.def||0))+(field.defense||0);
  const defenseTeamOvr=applyCoachRating(baseDefenseTeamOvr,defBonus,130);
  const closeGame=Math.abs(getOffenseScore(isTop)-getDefenseScore(isTop))<=2;
  const clutchBonus=(gs.inning>=7&&closeGame)?(gs.coachBonuses?.psyBonus||0):0;
  const batterMental=isTop?applyCoachRating(batter?.mental??batOvr,clutchBonus):(batter?.mental??batOvr);
  const pitcherMental=!isTop?applyCoachRating(pitcher?.mental??pitOvr,clutchBonus):(pitcher?.mental??pitOvr);
  const ace=pitcher.type==='SP'?pitcher.skills?.ace||0:0;
  const directOvrEdge=(batOvr-pitOvr*(1+ace/100))*.22;
  const contactEdge=((batter?.contact??batOvr)-(pitcher?.stuff??pitOvr))*0.12;
  // 變化球：對上打者的擊球與選球判斷。
  const breakEdge=(((batter?.contact??batOvr)+(batter?.eye??batOvr))/2-(pitcher?.breakBall??pitOvr))*0.10;
  const disciplineEdge=((batter?.eye??batOvr)-(pitcher?.control??pitOvr))*0.13;
  const mentalEdge=(batterMental-pitcherMental)*0.07;
  const teamEdge=(offenseTeamOvr-defenseTeamOvr)*0.24;
  const scorePressure=(getOffenseScore(isTop)-getDefenseScore(isTop))*0.06;
  const staminaBonus=(100-pitcher.stamina)*0.22;
  const runEdge=(isTop?gs.run?.bat||0:-(gs.run?.pit||0))*RUN_STEP*RUN_EDGE;
  const rawDiff=(runEdge+directOvrEdge+contactEdge+breakEdge+disciplineEdge+mentalEdge+teamEdge+scorePressure+staminaBonus)/100;
  const sig=Math.max(0.20,Math.min(0.80,1/(1+Math.exp(-rawDiff*2.85))));
  return {sig,batOvr,pitOvr,pitcher,batter};
}
function updateFormula(){
  const duel=calcMatchSig();
  const odds=playProbabilities('auto',duel);
  const hitRate=Math.round((odds.hr+odds.h3+odds.h2+odds.h1)*100);
  const hrRate=Math.round(odds.hr*100);
  const kRate=Math.round(odds.k*100);
  const f=document.getElementById('gs-formula');
  if(!f)return;
  f.innerHTML=[['安打',hitRate],['全壘打',hrRate],['三振',kRate]].map(([label,rate])=>`<span>${label} ${rate}%</span>`).join('');
}
function getOffenseBench(isTop){return isTop?gs.myBench:gs.oppBench;}
function getOffenseBatters(isTop){return isTop?gs.myBatters:gs.oppBatters;}
function getOffenseScore(isTop){return gs.scores[isTop?0:1];}
function getDefenseScore(isTop){return gs.scores[isTop?1:0];}
function advanceRunnersOnOut({allowSecondToThird=false,allowThirdToHome=false}={}){
  const nextBases=[null,null,null];
  let scored=0;
  if(gs.bases[2]){
    if(allowThirdToHome)scored++;
    else nextBases[2]=gs.bases[2];
  }
  if(gs.bases[1]){
    if(!nextBases[2]&&allowSecondToThird)nextBases[2]=gs.bases[1];
    else nextBases[1]=gs.bases[1];
  }
  if(gs.bases[0])nextBases[0]=gs.bases[0];
  gs.bases=nextBases;
  return scored;
}
function resolveGroundOut(infield=false){
  gs.outs++;
  if(gs.outs===3)return {scored:0};
  // 先處理前方跑者，不讓後方跑者越位或消失。
  let scored=0;
  const [first,second,third]=gs.bases;
  if(third&&!infield&&Math.random()<.12){scored=1;gs.bases[2]=null;}
  if(second&&!gs.bases[2]&&Math.random()<.35){gs.bases[2]=second;gs.bases[1]=null;}
  if(first&&!gs.bases[1]){gs.bases[1]=first;gs.bases[0]=null;}
  return {scored};
}
function resolveDoublePlay(infield=false){
  if(!gs.bases[0]||gs.outs>=2)return resolveGroundOut();
  gs.outs+=2;
  gs.bases[0]=null;
  // 封殺形成第三出局時不計分。雙殺打不記打點。
  if(gs.outs===3)return {scored:0};
  const scored=gs.bases[2]&&!infield&&Math.random()<.18?1:0;
  if(scored)gs.bases[2]=null;
  if(!gs.bases[2]){gs.bases[2]=gs.bases[1];gs.bases[1]=null;}
  return {scored};
}
// 安打時跑者能不能比基本推進多跑一個壘包：看速度，兩出局時提早起跑所以更容易。
// 基準（速度 70）接近真實棒球：一安二壘回本壘 55%、一安一壘上三壘 25%、二安一壘回本壘 40%。
const EXTRA_BASE={secondHome:.55,firstThird:.25,firstHome:.40,perSpeed:.01,twoOuts:.12};
function extraBaseChance(kind,runner){
  const p=EXTRA_BASE[kind]+((runner?.speed??70)-70)*EXTRA_BASE.perSpeed+(gs.outs===2?EXTRA_BASE.twoOuts:0)+
    (kind==='secondHome'&&gs.perks?.thirdCoach&&myTurn()?gs.perks.thirdCoach/100:0);
  return Math.max(.05,Math.min(.95,p));
}
// 一到三壘安打的跑壘。由前往後處理，後方跑者不會超過前方跑者。回傳得分數與多跑一壘得分的跑者。
// running：打帶跑，一壘跑者已經起跑，一安必上三壘、二安必回本壘（前方有人擋住時除外）。
function advanceOnHit(bases,batter,running=false){
  const [first,second,third]=gs.bases;
  const next=[null,null,null];
  const hustle=[];
  let scored=third?1:0;
  if(second){
    if(bases>=2)scored++;
    else if(Math.random()<extraBaseChance('secondHome',second)){scored++;hustle.push(second.name);}
    else next[2]=second;
  }
  if(first){
    if(bases===3)scored++;
    else if(bases===2){
      if(running||Math.random()<extraBaseChance('firstHome',first)){scored++;hustle.push(first.name);}
      else next[2]=first;
    }else if(!next[2]&&(running||Math.random()<extraBaseChance('firstThird',first)))next[2]=first;
    else next[1]=first;
  }
  next[bases-1]={...batter};
  gs.bases=next;
  return {scored,hustle};
}
function resolveSacrificeBunt(){
  gs.outs++;
  const [first,second]=gs.bases;
  gs.bases=[null,first,second];
  return {scored:0};
}
function maybePinchHit(isTop){
  if(gs.inning<8)return null;
  const bench=getOffenseBench(isTop);
  if(!bench?.length)return null;
  const batters=getOffenseBatters(isTop);
  const idx=isTop?(gs.myBatterIdx%batters.length):(gs.oppBatterIdx%batters.length);
  const current=batters[idx];
  if(!current)return null;
  const scoreDiff=getOffenseScore(isTop)-getDefenseScore(isTop);
  const lateCloseGame=Math.abs(scoreDiff)<=2;
  const tyingOrGoAheadChance=(scoreDiff<=0)&&!!(gs.bases[1]||gs.bases[2]);
  const lastCall=gs.inning>=9&&scoreDiff<0;
  if(!lateCloseGame)return null;
  if(!tyingOrGoAheadChance&&!lastCall)return null;
  if(gs.outs===2&&!gs.bases[0]&&!gs.bases[1]&&!gs.bases[2])return null;
  const candidate=bench
    .filter(player=>player.atBatOvr>current.atBatOvr+5)
    .sort((a,b)=>(b.atBatOvr-a.atBatOvr)||((b.power+b.contact)-(a.power+a.contact)))[0];
  if(!candidate)return null;
  return replaceBatter(isTop,bench.indexOf(candidate));
}
function replaceBatter(isTop,benchIdx){
  const bench=getOffenseBench(isTop);
  const batters=getOffenseBatters(isTop);
  const idx=(isTop?gs.myBatterIdx:gs.oppBatterIdx)%batters.length;
  if(!bench[benchIdx])return null;
  const [candidate]=bench.splice(benchIdx,1);
  candidate._pinchHit=true;
  batters[idx]=candidate;
  (isTop?gs.myBox:gs.oppBox).push(candidate);
  gs[isTop?'myField':'oppField']=fieldSkills(batters);
  addGameLog(`${isTop?'我方':'對方'}代打：${candidate.name} 上場`, 'sys');
  return candidate;
}
// 代跑：板凳球員換下最前面的跑者，並接手他的棒次
function leadRunnerBase(){
  for(let i=2;i>=0;i--)if(gs.bases[i])return i;
  return -1;
}
function replaceRunner(benchIdx,isTop=true){
  const base=leadRunnerBase();
  const bench=getOffenseBench(isTop);
  const batters=getOffenseBatters(isTop);
  if(base<0||!bench[benchIdx])return null;
  const runner=gs.bases[base];
  // 同一位球員可能有不同年份的卡同時上場，只能用卡片 id 比對；沒有 id 才退回用名字
  const slot=batters.findIndex(b=>runner.cardId?b.cardId===runner.cardId:b.name===runner.name);
  if(slot<0)return null;
  const [candidate]=bench.splice(benchIdx,1);
  candidate._pinchRun=true;
  batters[slot]=candidate;
  gs.bases[base]={...candidate};
  (isTop?gs.myBox:gs.oppBox).push(candidate);
  gs[isTop?'myField':'oppField']=fieldSkills(batters);
  addGameLog(`${isTop?'我方':'對方'}代跑：${candidate.name} 換下 ${runner.name}`,'sys');
  return candidate;
}
// 強迫取分：三壘跑者起跑，打者觸擊。成功率看打者的擊球能力
function squeezeChance(batter){
  return Math.max(.42,Math.min(.72,.56+((batter?.contact??70)-70)*.005));
}
// 內野趨前能提早處理觸擊，成功率下降。
const INFIELD_VS_SQUEEZE=.2;
function resolveSqueeze(batter,infield=false){
  const runner=gs.bases[2];
  if(Math.random()<squeezeChance(batter)-(infield?INFIELD_VS_SQUEEZE:0)){
    gs.outs++;
    const [first,second]=gs.bases;
    gs.bases=[null,first,second];
    return {play:'sq',scored:1};
  }
  // 失敗：三壘跑者在本壘前被觸殺，打者靠野手選擇上一壘
  gs.outs++;
  const [first,second]=gs.bases;
  // 打者上一壘；一壘跑者被迫上二壘，二壘跑者只有在一壘有人時才被迫上三壘
  gs.bases=first
    ?[{...batter},first,second||null]
    :[{...batter},second||null,null];
  addGameLog(`${runner.name} 本壘前被觸殺`,'out');
  return {play:'fc',scored:0};
}

// ── 對手戰術 ── 只在後段、對手平手或小幅落後時使用；用期望得分接近持平的情況，不會每次都用。
const OPP_TACTICS={squeezeInning:7,squeeze:.5,walkoffSqueeze:.8,hitRunInning:5,hitRun:.45,runnerInning:8,runnerSpeedGain:12};
function opponentPinchRun(){
  const diff=gs.scores[1]-gs.scores[0];
  if(gs.oppPinchRan||gs.inning<OPP_TACTICS.runnerInning||gs.outs>1||diff>0||diff<-1)return null;
  const base=leadRunnerBase();
  if(base<0||base===2)return null;
  const speed=gs.bases[base].speed??70;
  let best=-1;
  gs.oppBench.forEach((p,i)=>{if((p.speed??0)>=speed+OPP_TACTICS.runnerSpeedGain&&(best<0||p.speed>gs.oppBench[best].speed))best=i;});
  if(best<0)return null;
  const runner=replaceRunner(best,false);
  if(runner)gs.oppPinchRan=true;
  return runner;
}
function opponentTactic(){
  const diff=gs.scores[1]-gs.scores[0];
  if(gs.outs>1||diff>0||diff<-2)return null;
  if(gs.outs===1&&gs.bases[2]&&diff>=-1&&gs.inning>=OPP_TACTICS.squeezeInning){
    const walkoff=diff===0&&gs.inning>=9&&gs.half==='bottom'; // 對手先攻時九局上得分不是再見
    if(Math.random()<(walkoff?OPP_TACTICS.walkoffSqueeze:OPP_TACTICS.squeeze))return 'squeeze';
  }
  if(gs.bases[0]&&!gs.bases[1]&&gs.inning>=OPP_TACTICS.hitRunInning&&(getCurBatter(false).contact??70)>=70&&
     Math.random()<OPP_TACTICS.hitRun)return 'hitrun';
  return null;
}
function stealTarget(){
  if(gs.outs>=2)return null;
  const [first,second,third]=gs.bases;
  if(second&&!third)return {runner:second,from:1,to:2};
  return first&&!second?{runner:first,from:0,to:1}:null;
}
function stealProbability(runner,isTop){
  const skill=runner.skills||{};
  const arm=(isTop?gs.oppField:gs.myField).arm||0;
  const speedBonus=(skill.steal||0)+(skill.fieldSpeed||0)+(skill.powerSpeed||0);
  const base=Math.max(.52,Math.min(.86,.62+((runner.speed??70)-70)*.0045));
  const perk=1+(isTop?gs.perks?.steal||0:-(gs.perks?.throwOut||0))/100;
  return Math.min(.95,base*(1+speedBonus/100)*(1-arm/100)*perk);
}
function attemptSteal(isTop,force=false){
  const tryRunner=stealTarget();
  if(!tryRunner)return false;
  const speed=tryRunner.runner.speed??70;
  const closeGame=Math.abs(getOffenseScore(isTop)-getDefenseScore(isTop))<=2;
  const pressureBonus=closeGame?0.01:0;
  const stealChance=Math.max(0.01,Math.min(0.16,0.025+(speed-70)*0.0022+pressureBonus));
  if(!force&&Math.random()>=stealChance)return false;
  const successRate=stealProbability(tryRunner.runner,isTop);
  if(Math.random()<successRate){
    gs.bases[tryRunner.to]=tryRunner.runner;
    gs.bases[tryRunner.from]=null;
    addGameLog(`${tryRunner.runner.name} 盜壘成功！`, 'hit');
  }else{
    gs.bases[tryRunner.from]=null;
    gs.outs++;
    addGameLog(`${tryRunner.runner.name} 盜壘失敗`, 'out');
  }
  return true;
}
function playProbabilities(action='auto',duel=calcMatchSig(),hitRun=action==='hitrun'){
  const {sig,batter,pitcher}=duel;
  const powerAdj=((batter?.power??70)-(pitcher?.stuff??70))*0.0007;
  const eyeAdj=((batter?.eye??70)-(pitcher?.control??70))*0.00055;
  const speedAdj=((batter?.speed??70)-70)*0.00045;
  const contactAdj=((batter?.contact??70)-70)*0.00065;
  const mentalAdj=((batter?.mental??70)-(pitcher?.mental??70))*0.00025;
  const breakAdj=((batter?.contact??70)-(pitcher?.breakBall??70))*0.0006;
  const shW=gs.outs<2&&!!gs.bases[0]&&!gs.bases[2]?Math.max(0.0015,(1-sig)*0.011+0.0012-contactAdj*0.12):0;
  const sfW=gs.outs<2&&!!gs.bases[2]?Math.max(0.004,sig*0.016+0.0025+powerAdj*0.18):0;
  const hrW=Math.max(0.003,sig*0.060-0.006+powerAdj*0.9+mentalAdj);
  const h3W=Math.max(0.002,sig*0.018-0.003+speedAdj+contactAdj*0.22);
  const h2W=Math.max(0.016,sig*0.092+0.008+contactAdj*0.8+powerAdj*0.45+speedAdj*0.25);
  const h1W=Math.max(0.052,sig*0.182+0.022+contactAdj+speedAdj*0.32);
  const bbW=Math.max(0.022,sig*0.066+0.010+eyeAdj*0.95);
  const kW=Math.max(0.075,(1-sig)*0.355+0.072-eyeAdj-contactAdj*0.28-breakAdj);
  const goW=Math.max(0.052,(1-sig)*0.315+0.066-speedAdj*0.22-breakAdj*0.4);
  const foW=Math.max(0.048,(1-sig)*0.270+0.050-powerAdj*0.12);
  const dpW=gs.bases[0]&&gs.outs<2?Math.max(0.003,(1-sig)*0.038+0.0035-speedAdj*0.45):0;
  const weights=adjustedWeights({sh:shW,sf:sfW,hr:hrW,h3:h3W,h2:h2W,h1:h1W,bb:bbW,k:kW,go:goW,fo:foW,dp:dpW},batter,pitcher,action,hitRun);
  if(action==='power'||hitRun||(action==='normal'&&myTurn()))weights.sh=0;
  const total=Object.values(weights).reduce((sum,w)=>sum+w,0);
  for(const type in weights)weights[type]/=total;
  return weights;
}
function pickPlayAdvanced(action,hitRun=action==='hitrun'){
  let roll=Math.random();
  for(const [type,prob] of Object.entries(playProbabilities(action,undefined,hitRun))){
    roll-=prob;
    if(roll<0)return type;
  }
  return 'go';
}
// 快轉時不出聲；自己按、慢速播放和關鍵打席才有音效
function playSound(code,isTop,isOut,scored){
  if(simTimer!==null&&!simSlow)return;
  globalThis.Sfx?.playResult(code,{good:isTop?!isOut||scored>0:isOut&&!scored,scored});
}
function simNext(action='auto'){
  if(!gs||gs.done||gs.decision)return;
  const isTop=myTurn();
  const outsBefore=gs.outs;
  const line=gs.lineScore[isTop?0:1];
  line[gs.inning-1]??=0;
  if(action==='auto'&&(!isTop||!gs.manualBatter))maybePinchHit(isTop);
  if(!isTop&&action!=='walk')opponentPinchRun();
  if(action==='steal'||(action==='auto'&&!gs.manualBatter)){
    if(attemptSteal(isTop,action==='steal')){
      const stealPitcher=getCurPitcher(isTop);
      if(stealPitcher)stealPitcher.outsRec=(stealPitcher.outsRec||0)+gs.outs-outsBefore;
      gs.defensiveOuts[isTop?1:0]+=gs.outs-outsBefore;
      playSound('steal',isTop,gs.outs>outsBefore,0);
      updateGameUI();return;
    }
  }
  const batter=getCurBatter(isTop);
  // 我方選防守戰術時，對手仍可能用自己的進攻戰術；故意四壞除外。
  const rival=!isTop&&action!=='walk'?opponentTactic():null;
  const hitRun=(isTop?action:rival)==='hitrun';
  if(rival)addGameLog('對方戰術 · '+(rival==='squeeze'?'強迫取分':'打帶跑'),'sys');
  const squeeze=(isTop?action:rival)==='squeeze'&&gs.bases[2]?resolveSqueeze(batter,action==='infield'):null;
  const t=squeeze?squeeze.play:action==='walk'?'bb':action==='bunt'?(Math.random()<BUNT_CHANCE?'sh':'k'):pickPlayAdvanced(action,hitRun);
  const isOut=['k','go','fo','dp','sh','sf','sq','fc'].includes(t);
  const pitcher=getCurPitcher(isTop);
  let scored=0;
  let hustle=[];
  const countsAsAtBat=!['bb','sh','sf','sq'].includes(t);
  batter.pa=(batter.pa||0)+1;
  pitcher.faced++;
  if(countsAsAtBat)batter.ab++;
  gs.manualBatter=false;
  gs.manualPitcher=false;
  const fitBonus=!isTop?(gs.coachBonuses?.fitBonus||0)+perkStamina(pitcher):0;
  const skillFit=(pitcher.skills?.fit||0)+(pitcher.type==='SP'?0:pitcher.skills?.reliefFit||0);
  const used=action==='walk'?0:getCoachStaminaCost((isOut?2:5)*pitcherStaminaFactor(pitcher),fitBonus+skillFit);
  pitcher.stamina=Math.max(0,pitcher.stamina-used);
  const TXTS={sq:'強迫取分成功',fc:'強迫取分失敗・野手選擇上一壘',sh:'犧牲短打',sf:'高飛犧牲打',hr:'全壘打！',h3:'三壘安打',h2:'二壘安打',h1:'一壘安打',bb:'四壞球',k:'三振出局',go:'地滾出局',fo:'飛球出局',dp:'雙殺打'};
  if(squeeze){
    scored=squeeze.scored;
    batter.rbi+=scored;
  }else if(t==='k'){
    gs.outs++;
    if(isTop)gs.stats.oppK++;else gs.stats.myK++;
    // 打帶跑遇到三振：一壘跑者已經起跑，可能被傳殺
    if(hitRun&&gs.outs<3&&gs.bases[0]&&!gs.bases[1]){
      const runner=gs.bases[0];
      gs.bases[0]=null;
      if(Math.random()<stealProbability(runner,isTop))gs.bases[1]=runner;
      else{gs.outs++;addGameLog(`${runner.name} 起跑後被阻殺`,'out');}
    }
  }else if(t==='sh'){
    const result=resolveSacrificeBunt();
    scored=result.scored;
    batter.rbi+=scored;
  }else if(t==='sf'){
    gs.outs++;
    if(gs.bases[2]){
      scored++;
      gs.bases[2]=null;
    }
    if(gs.bases[1]&&Math.random()<0.35){
      gs.bases[2]=gs.bases[1];
      gs.bases[1]=null;
    }
    batter.rbi+=scored;
  }else if(t==='go'){
    const result=resolveGroundOut(action==='infield');
    scored=result.scored;
    batter.rbi+=scored;
  }else if(t==='fo'){
    gs.outs++;
    scored=advanceRunnersOnOut({allowSecondToThird:Math.random()<0.28});
    batter.rbi+=scored;
  }else if(t==='dp'){
    scored=resolveDoublePlay(action==='infield').scored;
  }else if(t==='bb'){
    if(isTop)gs.stats.myBB++;else gs.stats.oppBB++;
    if(gs.bases[0]&&gs.bases[1]&&gs.bases[2])scored=1;
    if(gs.bases[1]&&gs.bases[0])gs.bases[2]=gs.bases[1];
    if(gs.bases[0])gs.bases[1]=gs.bases[0];
    gs.bases[0]={...batter};
    batter.rbi+=scored;
  }else{
    batter.h++;
    if(isTop)gs.stats.myH++;else gs.stats.oppH++;
    if(t==='hr'){
      scored=1+gs.bases.filter(Boolean).length;
      gs.bases=[null,null,null];
      batter.hr++;
      if(isTop)gs.stats.myHR++;else gs.stats.oppHR++;
    }else{
      const run=advanceOnHit(t==='h3'?3:t==='h2'?2:1,batter,hitRun);
      scored=run.scored;
      hustle=run.hustle;
    }
    batter.rbi+=scored;
  }
  gs.defensiveOuts[isTop?1:0]+=gs.outs-outsBefore;
  gs.scores[isTop?0:1]+=scored;
  gs.conceded=!isTop&&scored>0;
  line[gs.inning-1]+=scored;
  pitcher.outsRec=(pitcher.outsRec||0)+gs.outs-outsBefore;
  pitcher.ra=(pitcher.ra||0)+scored;
  if(t==='k')pitcher.k=(pitcher.k||0)+1;
  if(t==='bb')pitcher.bb=(pitcher.bb||0)+1;
  if(['h1','h2','h3','hr'].includes(t))pitcher.hitsAllowed=(pitcher.hitsAllowed||0)+1;
  let logTxt=`${batter.name} ${TXTS[t]}`;
  if(scored>0)logTxt+=`・${scored}分得分！`;
  if(hustle.length)logTxt+=`（${hustle.map(cleanName).join('、')} 多跑一壘得分）`;
  addGameLog(logTxt,t==='hr'?'hr':isOut?'out':'hit');
  gs.lastPlay={name:batter.name,title:TXTS[t],cls:gs.lastPlay.cls,scored};
  document.getElementById('gs-s1').textContent=gs.scores[0];
  document.getElementById('gs-s2').textContent=gs.scores[1];
  playSound(t,isTop,isOut,scored);
  const limit=gs.opp._challengeType==='wbc'?WBC2026.mercy(gs.opp.stage,gs.inning):Infinity;
  // 後攻方領先幾分：下半局超前就是再見，九局上打完領先也不用再打
  const homeLead=()=>gs.home?gs.scores[0]-gs.scores[1]:gs.scores[1]-gs.scores[0];
  if(gs.half==='bottom'&&(homeLead()>=limit||(gs.inning>=9&&homeLead()>0))){
    gs.walkOff=gs.inning>=9;
    endGame();
    return;
  }
  if(isTop)gs.myBatterIdx++;else gs.oppBatterIdx++;
  const pitArr=isTop?gs.oppPitchers:gs.myPitchers;
  const pitIdxKey=isTop?'oppPitIdx':'myPitIdx';
  if(pitcherDone(pitcher,isTop?'normal':gs.pitchPlan)){
    if(gs[pitIdxKey]<pitArr.length-1){
      gs[pitIdxKey]++;
      const next=pitArr[gs[pitIdxKey]];
      addGameLog(`${isTop?'對方':'我方'}換投：${next.name}（${next.type}）`,'sys');
    }
  }
  if(gs.outs>=3){
    gs.outs=0;
    gs.bases=[null,null,null];
    if(gs.half==='top'){
      gs.half='bottom';
      if(homeLead()>=limit||(gs.inning>=9&&homeLead()>0)){endGame();return;}
    }else{
      if(Math.abs(homeLead())>=limit||(gs.inning>=9&&homeLead()!==0)){endGame();return;}
      gs.inning++;
      gs.half='top';
    }
    if(gs.inning>=10){
      const top=myTurn(),batters=getOffenseBatters(top);
      const idx=top?gs.myBatterIdx:gs.oppBatterIdx;
      const runner=batters[(idx+batters.length-1)%batters.length];
      gs.bases[1]={...runner};
      addGameLog('突破僵局 · '+runner.name+' 從二壘起跑','sys');
    }
  }
  document.getElementById('gs-inn').textContent=gs.inning+'局'+(gs.half==='top'?'上':'下');
  updateGameUI();
}
// 每個半局一組，最新的在最上面。我方打擊分綠紅，對方只標出上壘。
function addGameLog(txt,cls){
  if(cls!=='sys')gs.lastPlay={title:txt,cls};
  const log=document.getElementById('gs-log');
  const half=gs.inning+' 局'+(gs.half==='top'?'上':'下');
  if(gs.logHalf!==half){
    gs.logHalf=half;
    const group=document.createElement('section');
    const title=document.createElement('h4');
    title.textContent=half;
    gs.logList=document.createElement('div');
    group.append(title,gs.logList);
    log.prepend(group);
  }
  const row=document.createElement('div');
  row.className='gl-e gl-'+cls+(myTurn()?' mine':'');
  row.textContent=txt.replace(/\s*\[[^\]]*\]/g,'');
  gs.logList.prepend(row);
  document.getElementById('gs-mid').scrollTop=0;
}
// 「快速」不中斷。「關鍵」每半局最多提示一次，使用者也能隨時手動開戰術。
function setGameControls(disabled){
  for(const id of ['gb-next','gb-auto','gb-key','gb-manage']){
    const button=document.getElementById(id);
    if(button)button.disabled=disabled;
  }
}
function stopSimulation(){
  if(simTimer!==null)clearInterval(simTimer);
  simTimer=null;
}
// 關鍵打席：先看到對決，停一下再揭曉結果，然後用慢一點的速度打完這半局。
let revealStep=null;
function hideReveal(){
  revealStep=null;
  holdDuel=false;
  document.getElementById('gs-reveal').hidden=true;
  document.getElementById('game-screen').classList.remove('revealing');
}
function playKeyMoment(action){
  const game=gs;
  const top=myTurn();
  const box=document.getElementById('gs-reveal');
  const show=(cls,lines)=>{
    box.className=cls;
    box.replaceChildren(...lines.filter(([,text])=>text).map(([name,text])=>{
      const el=document.createElement('span');
      el.className=name;el.textContent=text;
      return el;
    }));
    box.hidden=false;
    document.getElementById('game-screen').classList.add('revealing');
  };
  const wait=(ms,next)=>{
    revealStep=()=>{
      stopSimulation();
      revealStep=null;
      if(gs===game)next();
    };
    simTimer=setInterval(revealStep,ms);
  };
  setGameControls(true);
  show('',[['rv-dots','•••']]);
  globalThis.Sfx?.play('beat');
  wait(1100,()=>{
    holdDuel=true;
    simNext(action);
    renderScoreboard();
    const {name,title,cls,scored}=game.lastPlay;
    const switched=game.done||myTurn(game)!==top;
    // 顏色看對我方好不好：進攻上壘或得分、防守抓到出局
    const good=top?cls!=='out'||scored>0:cls==='out'&&!scored;
    show('done '+(good?'good':'bad'),[['rv-sub',name&&cleanName(name)],['rv-title',title],
      ['rv-run',scored>0?'+'+scored+' 分':''],['rv-sub',game.done?(game.walkOff&&game.scores[0]>game.scores[1]?'再見勝利':'比賽結束'):switched?'攻守交換':'']]);
    wait(2200,()=>{
      hideReveal();
      if(game.done)return;
      updateGameUI();
      setGameControls(false);
      simAuto(true,true);
    });
  });
}
function hideTactics(){
  const sheet=document.getElementById('gs-tactics');
  sheet.hidden=true;
  document.getElementById('gs-options').innerHTML='';
  if(gs)gs.decision=null;
}
// 這個打席有多關鍵：比分越近、局數越晚、壘上越有威脅就越高（約 0～2）
function keyWeight(){
  const [first,second,third]=gs.bases;
  const close=[1,.95,.7,.45,.25][Math.abs(gs.scores[0]-gs.scores[1])]??0;
  const late=[.7,.8,.9,1,1.15][Math.max(0,Math.min(4,gs.inning-5))];
  const threat=.55+(first?.12:0)+(second?.35:0)+(third?gs.outs<2?.5:.35:0);
  return close*late*threat+(!myTurn()&&getCurPitcher(false).stamina<=30?.12*close:0);
}
// 一場停 2～5 次，只挑最關鍵的；越早停越嚴，把次數留給後面
function keySituation(){
  if(gs.inning<5||gs.lastDecision===gs.inning+gs.half)return false;
  const stops=gs.keyStops;
  // 還沒停夠兩次：五局起得點圈有人就停，最晚七局、九局各補一次
  if(!stops&&(gs.inning>=7||gs.bases[1]||gs.bases[2]))return true;
  if(stops===1&&(gs.inning>=9||gs.inning>=7&&(gs.bases[1]||gs.bases[2])))return true;
  if(stops>=(gs.inning<9?3:gs.inning<10?4:5))return false;
  return keyWeight()>=(gs.inning<9?.75:.6);
}
const BUNT_CHANCE=.78;
function tacticOptions(){
  const top=myTurn();
  const options=[];
  const option=(key,label,detail)=>options.push({key,label,detail});
  const odds=playProbabilities('normal');
  const pct=p=>(100*p).toFixed(1)+'%';
  if(top){
    option('normal','正常打擊','安打 '+pct(odds.hr+odds.h3+odds.h2+odds.h1));
    const power=playProbabilities('power');
    option('power','積極強攻','全壘打 '+pct(power.hr)+' · 三振 '+pct(power.k));
    if(gs.outs<2&&(gs.bases[0]||gs.bases[1])&&!gs.bases[2]){
      option('bunt','犧牲觸擊',Math.round(BUNT_CHANCE*100)+'% 推進 · 失敗三振');
    }
    const target=stealTarget();
    if(target)option('steal',target.to===2?'盜三壘':'盜二壘',cleanName(target.runner.name)+' · '+pct(stealProbability(target.runner,true)));
    if(gs.outs<2&&gs.bases[0]&&!gs.bases[1]){
      const hr=playProbabilities('hitrun');
      option('hitrun','打帶跑','三振 '+pct(hr.k)+' · 雙殺 '+pct(hr.dp)+' · 一安上三壘');
    }
    if(gs.outs<2&&gs.bases[2])option('squeeze','強迫取分',Math.round(squeezeChance(getCurBatter(true))*100)+'% 得 1 分 · 失敗跑者出局');
    if(!gs.manualBatter&&gs.myBench.length)option('pinch','換代打','從 '+gs.myBench.length+' 位替補選擇');
    if(gs.myBench.length&&leadRunnerBase()>=0){
      const r=gs.bases[leadRunnerBase()];
      option('pinchrun','換代跑',['一','二','三'][leadRunnerBase()]+'壘 '+cleanName(r.name)+' · 速度 '+(r.speed??'--'));
    }
  }else{
    option('normal','正常投球','三振 '+pct(odds.k)+' · 一安 '+pct(odds.h1)+' · 長打 '+pct(odds.h2+odds.h3));
    const attack=playProbabilities('attack');
    option('attack','搶好球','三振 '+pct(attack.k)+' · 被轟 '+pct(attack.hr));
    if(!gs.bases[0])option('walk','故意四壞','讓打者上一壘');
    if(gs.bases[2]&&gs.outs<2)option('infield','內野趨前','防滾地回壘與強迫取分 · 一安機會增加');
    const shift=playProbabilities('shift');
    option('shift','拉打佈陣','一安 '+pct(shift.h1)+' · 長打 '+pct(shift.h2+shift.h3)+' · 適合力量型');
    const deep=playProbabilities('deep');
    option('deep','外野後退','一安 '+pct(deep.h1)+' · 長打 '+pct(deep.h2+deep.h3));
    if(!gs.manualPitcher&&gs.myPitIdx+1<gs.myPitchers.length)option('relieve','換投','目前體力 '+Math.round(getCurPitcher(false).stamina)+'%');
  }
  return options;
}
function openTactics(resume=false){
  if(!gs||gs.done||gs.decision)return;
  stopSimulation();
  gs.decision={resume};
  setGameControls(true);
  renderTactics();
}
function renderTactics(group=''){
  const top=myTurn();
  const current=gs.decision;
  const header=document.getElementById('gs-tactic-title');
  const options=document.getElementById('gs-options');
  const sheet=document.getElementById('gs-tactics');
  sheet.hidden=false;
  header.textContent=group==='pinch'?'選擇代打':group==='pinchrun'?'選擇代跑':group==='relieve'?'選擇接替投手':
    (current.resume?'關鍵時刻 · ':'')+(top?'我方進攻':'我方防守');
  options.innerHTML='';
  const add=(title,hint,fn)=>{
    const button=document.createElement('button');
    button.type='button';
    const description=document.createElement('small');
    button.textContent=title;
    description.textContent=hint;
    button.appendChild(description);
    button.onclick=()=>{if(gs?.decision===current)fn();};
    options.appendChild(button);
  };
  if(group==='pinch'){
    gs.myBench.forEach((p,i)=>add(cleanName(p.name),'打擊 '+p.atBatOvr+' · 力量 '+p.power,()=>chooseTactic(group,i)));
  }else if(group==='pinchrun'){
    gs.myBench.map((p,i)=>({p,i})).sort((a,b)=>(b.p.speed??0)-(a.p.speed??0))
      .forEach(({p,i})=>add(cleanName(p.name),'速度 '+(p.speed??'--')+' · 打擊 '+p.atBatOvr,()=>chooseTactic(group,i)));
  }else if(group==='relieve'){
    gs.myPitchers.forEach((p,i)=>{
      if(i>gs.myPitIdx)add(cleanName(p.name),p.type+' · OVR '+p.ovr+' · 體力 '+Math.round(p.stamina)+'%',()=>chooseTactic(group,i));
    });
  }else{
    for(const {key,label,detail} of tacticOptions())add(label,detail,()=>{
      if(key==='pinch'||key==='pinchrun'||key==='relieve')renderTactics(key);
      else chooseTactic(key);
    });
  }
  const cancel=document.getElementById('gs-tactic-close');
  cancel.textContent=group?'返回戰術':current.resume?'交給教練':'返回比賽';
  cancel.onclick=()=>{
    if(gs?.decision!==current)return;
    if(group){renderTactics();return;}
    if(current.resume)gs.lastDecision=gs.inning+gs.half;
    hideTactics();
    if(current.resume)playKeyMoment('auto');
    else setGameControls(false);
  };
  options.scrollTop=0;
  options.querySelector('button')?.focus?.();
}
function chooseTactic(action,index){
  if(!gs?.decision||gs.done)return;
  const selection=tacticOptions().find(o=>o.key===action);
  if(!selection)return;
  const {resume}=gs.decision;
  if(action==='pinch'||action==='pinchrun'||action==='relieve'){
    if(!Number.isInteger(index))return;
    if(action==='pinch'){
      if(!replaceBatter(true,index))return;
      gs.manualBatter=true;
    }else if(action==='pinchrun'){
      if(!replaceRunner(index))return;
    }else{
      if(index<=gs.myPitIdx||index>=gs.myPitchers.length)return;
      // 只把選定的投手移到下一順位，未使用的牛棚仍可上場。
      const [next]=gs.myPitchers.splice(index,1);
      gs.myPitchers.splice(++gs.myPitIdx,0,next);
      gs.manualPitcher=true;
      addGameLog('我方換投：'+next.name+'（'+next.type+'）','sys');
    }
    gs.decision={resume};
    updateGameUI();
    renderTactics();
    return;
  }
  gs.lastDecision=gs.inning+gs.half;
  hideTactics();
  setGameControls(false);
  addGameLog('戰術 · '+selection.label,'sys');
  if(resume)playKeyMoment(action);
  else simNext(action);
}
let simKeyOnly=false,simSlow=false;
function simAuto(keyOnly=false,slow=false){
  if(!gs||gs.done||gs.decision||simTimer!==null)return;
  simKeyOnly=keyOnly;
  simSlow=slow;
  setGameControls(true);
  const game=gs;
  const half=game.inning+game.half;
  const tick=()=>{
    if(gs!==game||game.done||game.decision||simTimer!==timer)return;
    if(slow&&game.inning+game.half!==half){stopSimulation();simAuto(keyOnly);return;}
    if(keyOnly&&keySituation()){gs.keyStops++;openTactics(true);return;}
    simNext();
  };
  const timer=setInterval(tick,slow?700:keyOnly?100:60);
  simTimer=timer;
}
function awardMatchXP(win){
  const participants=new Set([
    ...gs.myBox.filter(b=>b.pa>0||b._pinchRun),
    ...gs.myPitchers.filter(p=>p.faced>0),
  ].map(profile=>profile.cardId));
  const updates=new Map();
  const results=[];
  const base=TRAINING.appearance+(win?TRAINING.win:0);
  for(const card of collection){
    const id=getPlayerKey(card);
    const focus=id===GameState.focusId;
    const gain=(participants.has(id)?base:0)+(focus?TRAINING.focus:0);
    if(!gain||updates.has(id))continue;
    const before=cardGrowth(card);
    if(before.max)continue;
    const updated=trainedCard(card,before.xp+gain);
    const after=cardGrowth(updated);
    updates.set(id,updated);
    results.push({card:updated,gain:after.xp-before.xp,focus,up:after.level>before.level,after});
    if(focus&&after.max)GameState.focusId=null;
  }
  // Keep the same owned object in collection and every roster view.
  for(const slots of [collection,lineup,rotation,bench,bullpen]){
    slots.forEach((card,i)=>{
      if(card&&updates.has(getPlayerKey(card)))slots[i]=updates.get(getPlayerKey(card));
    });
  }
  return results;
}
function recordCareer(){
  const career=GameState.career??={},played=new Set();
  const add=(id,values)=>{
    if(!id)return;
    const total=career[id]??={};
    if(!played.has(id)){played.add(id);total.g=(total.g||0)+1;}
    for(const [field,n] of Object.entries(values))if(n)total[field]=(total[field]||0)+n;
  };
  gs.myBox.filter(b=>b.pa>0||b._pinchRun).forEach(b=>add(b.cardId,{ab:b.ab,h:b.h,hr:b.hr,rbi:b.rbi}));
  gs.myPitchers.filter(p=>p.faced>0).forEach(p=>add(p.cardId,{outs:p.outsRec,ra:p.ra,k:p.k}));
  add(matchMvp()?.cardId,{mvp:1});
}
// 賽後 MVP：打者看安打、全壘打、打點；投手看投球局數、三振、失分。
function matchMvp(){
  if(!gs)return null;
  const batters=gs.myBox.filter(b=>b.pa>0).map(b=>({
    name:b.name,cardId:b.cardId,score:b.h+b.hr*2+b.rbi*1.2,
    line:[b.h&&b.h+' 安',b.hr&&b.hr+' 轟',b.rbi&&b.rbi+' 打點'].filter(Boolean).join(' ')||b.pa+' 打席',
  }));
  const pitchers=gs.myPitchers.filter(p=>p.faced>0).map(p=>{
    const outs=p.outsRec||0;
    return {name:p.name,cardId:p.cardId,score:outs/3+(p.k||0)*0.5-(p.ra||0)*1.2,
      line:inningsPitched(outs)+' 局 '+(p.k||0)+' K '+(p.ra||0)+' 失分'};
  });
  const best=[...batters,...pitchers].sort((a,b)=>b.score-a.score)[0];
  return best&&best.score>0?best:null;
}
function inningsPitched(outs=0){return Math.floor(outs/3)+'.'+outs%3;}
function statTable(caption,head,rows){
  const table=document.createElement('table');
  if(caption){
    const title=document.createElement('caption');title.textContent=caption;
    table.append(title);
  }
  for(const [i,cells] of [head,...rows].entries()){
    const tr=document.createElement('tr');
    cells.forEach((value,c)=>{
      const cell=document.createElement(i&&c?'td':'th');
      cell.textContent=value;
      if(!i||!c)cell.setAttribute('scope',i?'row':'col');
      tr.append(cell);
    });
    table.append(tr);
  }
  return table;
}
// 每局比分。至少列出 9 局；沒打的半局：已分出勝負的下半局記 X，其餘記 –。
function renderLineScore(){
  const box=document.getElementById('gr-line');
  if(!box)return;
  const played=Math.max(gs.lineScore[0].length,gs.lineScore[1].length);
  const innings=Array.from({length:Math.max(9,played)},(_,i)=>i);
  const row=(name,side,hits)=>[name,
    ...innings.map(i=>gs.lineScore[side][i]??(side===(gs.home?0:1)&&i===played-1?'X':'–')),gs.scores[side],hits];
  box.replaceChildren(statTable('',['',...innings.map(i=>i+1),'分','安'],[
    ...battingOrderOf(gs).map(side=>side?row(gs.opp.name.replace(/ \d{4}$/,''),1,gs.stats.oppH):row(getNationConfig(myNation)?.name||'我方',0,gs.stats.myH)),
  ]));
}
function renderPitchingLines(){
  const box=document.getElementById('gr-pitching');
  if(!box)return;
  const rows=gs.myPitchers.filter(p=>p.faced>0).map(p=>
    [cleanName(p.name),inningsPitched(p.outsRec),p.hitsAllowed||0,p.ra||0,p.bb||0,p.k||0]);
  box.replaceChildren(statTable('投手成績',['投手','局','安','失分','保送','三振'],rows));
}
function renderMatchMvp(){
  const box=document.getElementById('gr-mvp');
  if(!box)return;
  const mvp=matchMvp();
  box.hidden=!mvp;
  box.replaceChildren();
  if(!mvp)return;
  const tag=document.createElement('span');tag.className='mvp-tag';tag.textContent='MVP';
  const name=document.createElement('b');name.textContent=cleanName(mvp.name);
  const line=document.createElement('span');line.className='mvp-line';line.textContent=mvp.line;
  box.append(tag,name,line);
}
// 賽後組合：列出這場有效的組合，以及最接近下一階的一個
function renderMatchCombos(){
  const box=document.getElementById('gr-combos');
  if(!box||typeof teamCombos!=='function')return;
  const combos=gs?.opp?._challengeType==='weekly'?gs.comboList:teamCombos();
  const active=combos.filter(c=>c.active);
  const next=combos.filter(c=>c.need).sort((a,b)=>(a.need-a.count)-(b.need-b.count))[0];
  box.replaceChildren();
  box.hidden=!active.length&&!next;
  if(box.hidden)return;
  const add=(label,text,cls)=>{
    const row=document.createElement('div');row.className='gr-row'+(cls?' '+cls:'');
    const a=document.createElement('span');a.textContent=label;
    const b=document.createElement('span');b.className='gr-val';b.textContent=text;
    row.append(a,b);box.appendChild(row);
  };
  if(active.length)add('組合加成',active.map(c=>c.name).join('、')+' · +'+comboEffects(combos).total+'%');
  if(next)add('下一個組合',next.name+' '+next.count+'/'+next.need+' · '+comboEffectText(next.nextEffect),'muted');
}

function renderMatchGrowth(results){
  const target=document.getElementById('gr-growth');
  target.innerHTML='';
  target.hidden=!results.length;
  if(!results.length)return;
  const levels=results.filter(r=>r.up).length;
  const details=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent='球員成長 · '+results.length+' 人獲得經驗'+(levels?' · '+levels+' 人升級':'');
  details.appendChild(summary);
  results.sort((a,b)=>Number(b.focus)-Number(a.focus)||Number(b.up)-Number(a.up));
  for(const {card,gain,focus,up,after} of results){
    const row=document.createElement('div');
    row.className='xp-result'+(up?' upgraded':'');
    const title=document.createElement('span');
    title.textContent=(focus?'重點 · ':'')+cardLabel(card)+(card.year?' '+card.year:'');
    const xp=document.createElement('span');
    xp.textContent='+'+gain+' XP';
    const level=document.createElement('b');
    const stars=cardStars(card);
    const cost=after.needsBreak?breakthroughCost(card):null;
    level.textContent=(up?'↑ ':'')+'Lv.'+after.level+(after.complete?' 滿級':'');
    title.textContent+=stars?' '+'★'.repeat(stars):'';
    if(cost){
      const have=shardCount(card.rar);
      const note=document.createElement('small');
      note.className='xp-break'+(have>=cost?' ready':'');
      note.textContent=have>=cost?'可突破（碎片 '+have+'/'+cost+'）':'需突破 · 碎片 '+have+'/'+cost;
      title.appendChild(note);
    }
    row.appendChild(title);row.appendChild(xp);row.appendChild(level);
    details.appendChild(row);
  }
  target.appendChild(details);
}

const LOSS_REWARD=20; // 打完但輸球；中途離開走 forfeitMatch，不給
function endGame(){
  if(!gs||gs.done)return;
  hideTactics();
  const paced=simTimer===null||simSlow; // 最後一球有聲音時，結束音樂晚一點再放
  stopSimulation();
  gs.done=true;
  setGameControls(true);
  const s1=gs.scores[0],s2=gs.scores[1];
  const win=s1>s2;
  const winReward=win?100:0;
  const playedReward=win?0:LOSS_REWARD;
  const shutoutBonus=(win&&s2===0)?50:0;
  const hrReward=gs.stats.myHR*10;
  const isJourney=gs.opp&&(!gs.opp._challengeType||gs.opp._challengeType==='journey');
  const season=gs.opp._challengeType==='wbc'?WBC2026.record(gs):null;
  const journeyStars=calcJourneyStars({win,margin:s1-s2,runsAllowed:s2});
  const journeyKey=isJourney?getJourneyKey(gs.opp):null;
  const bestJourneyStars=journeyKey?Math.max(journeyProgress?.[journeyKey]||0,journeyStars):0;
  const dynasty=gs.opp._challengeType==='dynasty'?recordDynasty(gs.opp,win):null;
  const dynastyReward=dynasty?.prize||0;
  const weekly=gs.opp._challengeType==='weekly'?Weekly.record(gs.opp,win):null;
  const weeklyReward=weekly?.prize||0;
  if(journeyKey&&win){
    journeyProgress={...(journeyProgress||{}),[journeyKey]:bestJourneyStars};
  }
  const next=season?WBC2026.result(season):!dynasty?'':dynasty.clear?'進入第 '+(dynastyRun().clears+1)+' 輪'+(dynastyRun().clears<DYNASTY_ROUNDS?'，對手 +'+DYNASTY_ROUND:''):win?'':dynasty.usedLife?'保險用掉了':'止步第 '+(dynasty.step+1)+' 關';
  const result=document.getElementById('wc-result');
  result.hidden=!next;
  result.innerHTML=next; // 內含國旗 SVG，隊名都是程式內的固定資料
  const again=document.getElementById('gr-again');
  again.hidden=!!season?.finish;
  const firstReward=recordMatchRewards(win,journeyKey);
  const seasonPrize=WBC2026.prize(season);
  const champion=season?.finish==='世界冠軍'||!!dynasty?.clear||!!weekly?.clear;
  const totalReward=winReward+playedReward+shutoutBonus+hrReward+dynastyReward+firstReward+seasonPrize+weeklyReward;
  document.getElementById('gr-banner').innerHTML=win?`${uiIcon('trophy',{className:'trophy-icon'})} ${dynasty?.clear?'六關全破':weekly?.clear?'挑戰完成':champion?'世界冠軍':'勝利！'}`:'敗北';
  globalThis.Sfx?.play(champion?'champ':win?'win':'loss',{good:win,delay:paced?1:0});
  document.getElementById('gr-banner').className='gr-banner '+(win?'win':'loss');
  document.getElementById('game-result').classList.toggle('champ',champion);
  document.getElementById('gr-confetti').innerHTML=champion?Array.from({length:28},(_,i)=>`<i style="left:${(i*37)%100}%;animation-delay:${(i%9)*.22}s;background:${['#f8d57d','#bdf469','#ff8090','#7aaaff'][i%4]}"></i>`).join(''):'';
  document.getElementById('gr-score').textContent=s1+' : '+s2;
  const coachBonusSummary=formatCoachBonusSummary(gs.coachBonuses);
  const gem=uiIcon('gem',{className:'currency-icon'});
  const earned=[['勝利',winReward],['參賽',playedReward],['完封',shutoutBonus],['全壘打',hrReward],['征途首勝',firstReward],
    ['過關獎金',dynastyReward],['賽季獎金',seasonPrize],['挑戰獎金',weeklyReward]].filter(([,n])=>n);
  const reward=document.getElementById('gr-reward');
  reward.hidden=!earned.length&&!journeyStars;
  reward.innerHTML=(isJourney&&win?`<div class="gr-stars">${'★'.repeat(journeyStars)}<i>${'★'.repeat(3-journeyStars)}</i></div>`:'')+
    (earned.length?`<div class="gr-total">+${totalReward} ${gem}</div>`:'')+
    (earned.length?`<div class="gr-earned">${earned.map(([label,n])=>`<span>${label} ${n}</span>`).join('')}</div>`:'');
  document.getElementById('gr-more').open=false;
  const statRow=(label,value)=>`<div class="gr-row"><span>${label}</span><span class="gr-val">${value}</span></div>`;
  document.getElementById('gr-stats').innerHTML=statRow('全壘打',gs.stats.myHR+' : '+gs.stats.oppHR)+
    statRow('奪三振',gs.stats.myK+' : '+gs.stats.oppK)+statRow('保送',gs.stats.myBB+' : '+gs.stats.oppBB)+
    (coachBonusSummary?statRow('教練加成',coachBonusSummary):'');
  const box=document.getElementById('gr-box');
  if(box&&gs.myBatters){
    const rows=gs.myBox.filter(b=>b.pa>0).map(b=>{
      const avg=b.ab>0?(b.h/b.ab).toFixed(3).replace('0.','.'):'—';
      return '<div style="display:flex;gap:6px;font-size:12px;padding:3px 0;border-bottom:.5px solid #1a4a2a;align-items:center"><span style="flex:1;color:white;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+(b._pinchHit?'代打 · ':'')+b.name+'</span><span style="color:rgba(255,255,255,.5);width:20px;text-align:right">'+b.ab+'</span><span style="color:#4adb6a;width:18px;text-align:right">'+b.h+'</span><span style="color:#f0c030;width:18px;text-align:right">'+b.hr+'</span><span style="color:#cc88ff;width:18px;text-align:right">'+b.rbi+'</span><span style="color:rgba(255,255,255,.4);width:30px;text-align:right">'+avg+'</span></div>';
    }).join('');
    box.innerHTML='<div style="display:flex;gap:6px;font-size:12px;padding:2px 0 4px;border-bottom:.5px solid #2a6a3a;color:rgba(74,219,106,.7)"><span style="flex:1">打者</span><span style="width:20px;text-align:right">打</span><span style="width:18px;text-align:right">安</span><span style="width:18px;text-align:right">轟</span><span style="width:18px;text-align:right">點</span><span style="width:30px;text-align:right">打率</span></div>'+rows;
  }
  if(totalReward>0){
    gems+=totalReward;
    updateGemDisp();
  }
  addActivity(
    win?'trophy':'heart',
    win?`${gs.opp.name} ${dynasty?.clear?'王朝六關全破':isJourney?`征途 ${journeyStars}★ 擊敗`:'擊敗'} (${s1}:${s2})`:`不敵 ${gs.opp.name} (${s1}:${s2})`,
    totalReward>0?`+${totalReward} 寶石`:'繼續加油！'
  );
  applyPitchingFatigue(gs);
  renderLineScore();
  renderPitchingLines();
  recordCareer();
  renderMatchMvp();
  renderMatchCombos();
  renderMatchGrowth(awardMatchXP(win));
  // 征途贏了就接推薦的下一隊；輸了留在原隊再戰。經驗和疲勞都算完才選，和比賽頁的推薦一致
  if(isJourney&&win)lastBeatenFlag=gs.opp.flag;
  gs.nextOpp=isJourney&&win?suggestJourney(journeyOpponents(),getMyMatchPreviewRatings().overall)?.opp||null:null;
  again.textContent=season?'下一場':gs.nextOpp?'下一隊':'再戰';
  const nextName=season?WBC2026.nextGame(season):gs.nextOpp?flagIcon(gs.nextOpp.flag,{width:16})+' '+gs.nextOpp.name:'';
  if(nextName){
    const name=document.createElement('small');
    name.innerHTML=nextName; // 隊名是程式內的固定資料
    again.appendChild(name);
  }
  if(dynasty)renderDynastyNext(dynasty);
  else document.getElementById('gr-pick').hidden=true;
  if(weekly)Weekly.renderNext();
  const others=document.getElementById('gr-others');
  others.innerHTML=WBC2026.othersHTML(season);
  others.hidden=!others.innerHTML;
  document.getElementById('game-result').scrollTop=0;
  document.getElementById('game-result').classList.add('show');
  renderMatchSetup();
  tickScouts();
  if(!saveToSlot(AUTO_SLOT))showSaveToast('存檔失敗，重開後這場不會保留');
  clearLive();
}
// 離開前先確認，避免誤觸。快速模擬會先暫停，選「繼續比賽」後接著跑。
let leaveResume=null;
function leaveGame(){
  if(!gs||gs.done||![...gs.myPitchers,...gs.oppPitchers].some(p=>p.faced>0)){closeGame();return;}
  const sheet=document.getElementById('gs-leave');
  if(!sheet.hidden)return;
  leaveResume=simTimer===null?null:{keyOnly:simKeyOnly,slow:simSlow};
  stopSimulation();
  document.getElementById('gs-leave-text').textContent=
    (gs.opp._challengeType==='wbc'?'現在離開算 0:9 落敗'+(gs.opp.stage?'，本屆就此結束。':'。'):
      gs.opp._challengeType==='dynasty'?'現在離開算落敗，'+(dynastyRun().life?'會用掉保險。':'要從第 1 關重來。'):'這場不算成績，也沒有獎勵。')+
    (gs.myPitchers.some(p=>p.faced>0)?'已上場的投手仍會消耗體力。':'');
  sheet.hidden=false;
  document.getElementById('gs-leave-stay').focus?.();
}
function stayInGame(){
  document.getElementById('gs-leave').hidden=true;
  const resume=leaveResume;
  leaveResume=null;
  if(revealStep)simTimer=setInterval(revealStep,900); // 揭曉到一半：接著揭曉，不跳過這個打席
  else if(resume)simAuto(resume.keyOnly,resume.slow);
}
// 打到一半的比賽另外記一筆，不放進存檔：打完時存檔就算失敗，這筆也刪得掉，贏球才不會變落敗。
// stamp 是開打時的進度；和現在的存檔對不上，代表那場已經算過了。
const LIVE_KEY='dn_live';
const liveStamp=()=>JSON.stringify([sanitizePitching(GameState.pitching),GameState.wbc?.seed,GameState.wbc?.results?.length,sanitizeRun(GameState.run)]);
function markLive(){
  if(!gs||gs.done||![...gs.myPitchers,...gs.oppPitchers].some(p=>p.faced>0))return;
  try{
    localStorage.setItem(LIVE_KEY,JSON.stringify({type:gs.opp._challengeType||'journey',stamp:liveStamp(),starterIndex:gs.starterIndex,
      pitchers:gs.myPitchers.filter(p=>p.faced>0).map(({cardId,type,startStamina,stamina,faced})=>({cardId,type,startStamina,stamina,faced}))}));
  }catch(e){} // 記不進去就當沒這回事，不影響比賽
}
function clearLive(){try{localStorage.removeItem(LIVE_KEY);}catch(e){}}
// 開啟遊戲時，上次打到一半就關掉的比賽和中途離開一樣：投手照算疲勞，賽季／王朝算落敗
function settleAbandoned(){
  let live=null;
  try{live=JSON.parse(localStorage.getItem(LIVE_KEY));}catch(e){}
  if(!live)return;
  if(!myNation||live.stamp!==liveStamp()||!Array.isArray(live.pitchers)){clearLive();return;}
  const opp=live.type==='wbc'?WBC2026.opponent():live.type==='dynasty'?dynastyLadder()[dynastyRun().step].opp:{_challengeType:'journey'};
  if(!opp){clearLive();return;}
  gs={opp,done:false,myPitchers:live.pitchers,starterIndex:live.starterIndex};
  forfeitMatch(gs);
}
function confirmLeave(){forfeitMatch(gs);}
function forfeitMatch(game){
  const season=game&&!game.done&&game.opp._challengeType==='wbc'?WBC2026.forfeit(game):null;
  const dynasty=game&&!game.done&&game.opp._challengeType==='dynasty'?recordDynasty(game.opp,false):null;
  const prize=WBC2026.prize(season);
  gems+=prize;
  closeGame();
  if(dynasty){
    renderMatchSetup();
    autoSave();
    showSaveToast(dynasty.usedLife?'中途離開，用掉保險':'中途離開，從第 1 關重來');
  }
  if(!season)return;
  if(prize)updateGemDisp();
  addActivity('heart','中途離開 · 不敵 '+game.opp.name+' (0:9)',prize?'+'+prize+' 寶石':'');
  WBC2026.resetView();
  renderMatchSetup();
  if(!saveToSlot(AUTO_SLOT))showSaveToast('存檔失敗，請清出手機空間');
  else showSaveToast('中途離開，0:9 落敗'+(prize?' · 賽季獎金 +'+prize+' 寶石':''));
}
function closeGame(){
  hideReveal();
  document.getElementById('gs-leave').hidden=true;
  leaveResume=null;
  hideTactics();
  stopSimulation();
  // 比賽中途離開：已經投的球還是算疲勞，輪值也往下走；一球都沒投就不算
  // 存檔成功才刪掉進行中的紀錄，存不進去的話下次開啟會再算一次
  if(gs&&!gs.done){
    if(gs.myPitchers?.some(p=>p.faced>0))applyPitchingFatigue(gs);
    if(saveToSlot(AUTO_SLOT))clearLive();
  }
  gs=null;
  document.getElementById('game-result').classList.remove('show');
  document.getElementById('gr-box').innerHTML='';
  document.getElementById('gr-stats').innerHTML='';
  document.getElementById('gs-log').innerHTML='';
  document.getElementById('gs-s1').textContent='0';
  document.getElementById('gs-s2').textContent='0';
  document.getElementById('gs-inn').textContent='準備中';
  document.getElementById('game-screen').classList.remove('show');
}
function resetGame(){
  if(!gs?.done)return;
  const opp=gs.nextOpp?{...gs.nextOpp}:gs.opp?{...gs.opp}:null;
  document.getElementById('game-result').classList.remove('show');
  document.getElementById('gr-box').innerHTML='';
  if(!opp)return;
  if(['wbc','dynasty','weekly'].includes(opp._challengeType)){
    closeGame();
    if(opp._challengeType==='wbc')WBC2026.play();
    else if(opp._challengeType==='weekly')Weekly.play();
    else playDynasty();
    return;
  }
  startGame(opp);
}

// WBC 2026. Local game mode, independent of the historical journey.
// Pools and bracket: https://www.mlb.com/world-baseball-classic/2026-standings
// https://www.mlb.com/news/how-to-watch-the-2026-world-baseball-classic
const WBC2026=(()=>{
  const pools={
    A:['pr','cu','ca','pa','co'],
    B:['us','mx','it','gb','br'],
    C:['tw','jp','kr','au','cz'],
    D:['do','ve','nl','il','ni'],
  };
  const cities={A:'聖胡安',B:'休士頓',C:'東京',D:'邁阿密'};
  const stages=['分組預賽','八強賽','四強賽','冠軍戰'];
  const TITLE_BOOST=2,TITLE_BOOST_MAX=10; // 每奪冠一次，下一屆對手全隊加多少、最多加到多少
  const prizes={世界冠軍:500,亞軍:200,四強止步:100};
  // Ratings for teams without a card catalog are game balance parameters.
  const guests={
    ca:['加拿大','🇨🇦',80],pa:['巴拿馬','🇵🇦',72],co:['哥倫比亞','🇨🇴',74],
    mx:['墨西哥','🇲🇽',84],it:['義大利','🇮🇹',81],gb:['英國','🇬🇧',71],br:['巴西','🇧🇷',68],
    au:['澳洲','🇦🇺',76],cz:['捷克','🇨🇿',69],nl:['荷蘭','🇳🇱',79],il:['以色列','🇮🇱',75],ni:['尼加拉瓜','🇳🇮',69],
  };
  const teams={};
  for(const n of NATIONS){
    const opponent=WBC_ERAS.find(e=>e.year===2026)?.teams.find(t=>t.flag===n.flag);
    teams[n.id]={...opponent,name:n.name,flag:n.flag,str:opponent?.str??78,era:2026};
  }
  for(const [id,[name,flag,str]] of Object.entries(guests))teams[id]={name,flag,str,era:2026,roster:WBC_ERAS.find(e=>e.year===2026)?.guests?.[id]};
  const letters=Object.keys(pools);
  const poolOf=id=>letters.find(k=>pools[k].includes(id));
  const fixtures={
    A:'cu-pa pr-co ca-co pr-pa cu-co ca-pa co-pa pr-cu ca-pr ca-cu',
    B:'mx-gb us-br it-br us-gb it-gb mx-br gb-br us-mx it-us it-mx',
    C:'tw-au kr-cz au-cz jp-tw tw-cz jp-kr tw-kr jp-au kr-au jp-cz',
    D:'ve-nl do-ni nl-ni ve-il do-nl il-ni do-il ve-ni il-nl do-ve',
  };
  const rounds=letters.flatMap(pool=>fixtures[pool].split(' ').map((pair,i)=>{
    const [a,b]=pair.split('-');
    return {id:pool+i,pool,i,stage:0,a,b};
  })).sort((a,b)=>a.i-b.i);
  const involves=(g,id)=>g.a===id||g.b===id;
  const other=(g,id)=>g.a===id?g.b:g.a;
  const winner=g=>g.x>g.y?g.a:g.b;
  // titles：開打前已經拿過幾次冠軍
  function makeSeason(nation,seed=Math.floor(Math.random()*4294967296),titles=0){
    return {nation,seed,results:[],titles};
  }
  const pastTitles=()=>{
    const n=GameState.wbc?.titles;
    return Number.isSafeInteger(n)&&n>0?n:0;
  };
  const titles=v=>pastTitles()+(v?.champion===myNation?1:0);
  const boost=()=>Math.min(TITLE_BOOST_MAX,pastTitles()*TITLE_BOOST);
  // Replaying a save or opening another pool never rerolls computer games.
  function randomFor(seed,key){
    let n=seed;
    for(const c of key)n=Math.imul(n^c.charCodeAt(0),16777619);
    return ()=>{
      n=(n+0x6d2b79f5)|0;
      let x=Math.imul(n^(n>>>15),1|n);
      x^=x+Math.imul(x^(x>>>7),61|x);
      return ((x^(x>>>14))>>>0)/4294967296;
    };
  }
  function mercy(stage,inning){
    if(stage>1||inning<5)return Infinity;
    return inning>=7?10:15;
  }
  function simulate(g,seed){
    const random=randomFor(seed,g.id);
    const diff=(teams[g.a].str-teams[g.b].str)*.004;
    const runs=chance=>{
      let n=0;
      while(n<20&&random()<chance)n++;
      return n;
    };
    let x=0,y=0,oa=0,ob=0;
    for(let inning=1;inning<=30;inning++){
      const bonus=inning>9?.15:0;
      const limit=inning>=9?1:mercy(g.stage,inning);
      x+=runs(.34+diff+bonus);ob+=3;
      if(y-x>=limit)break;
      y+=runs(.34-diff+bonus);
      if(y-x>=limit){oa+=Math.floor(random()*3);break;}
      oa+=3;
      if(x-y>=limit)break;
    }
    if(x===y){if(random()<.5)x++;else y++;}
    return {...g,x,y,oa,ob};
  }
  function stats(id,games){
    let w=0,l=0,rf=0,ra=0,outs=0;
    for(const g of games){
      if(!involves(g,id))continue;
      const a=g.a===id;
      if(winner(g)===id)w++;else l++;
      rf+=a?g.x:g.y;ra+=a?g.y:g.x;outs+=a?g.oa:g.ob;
    }
    return {id,w,l,rf,ra,outs};
  }
  function rankings(pool,games,seed){
    const group=games.filter(g=>g.pool===pool);
    const rows=pools[pool].map(id=>stats(id,group));
    // While the pool is still in play, order by winning percentage and wins.
    const completed=group.length===10;
    for(const entry of rows){
      const tied=rows.filter(t=>t.w===entry.w&&t.l===entry.l).map(t=>t.id);
      const mini=stats(entry.id,group.filter(g=>tied.includes(g.a)&&tied.includes(g.b)));
      entry.direct=mini.w;
      entry.rate=mini.ra/Math.max(1,mini.outs);
      entry.lot=randomFor(seed,'lot'+entry.id)();
      entry.tied=completed&&tied.length>1;
    }
    const pct=t=>t.w/Math.max(1,t.w+t.l);
    return rows.sort((a,b)=>pct(b)-pct(a)||b.w-a.w||a.l-b.l||
      (completed?(b.direct-a.direct||a.rate-b.rate):0)||
      (b.rf-b.ra)-(a.rf-a.ra)||(completed?a.lot-b.lot:0));
  }
  function knockout(stage,pairs){
    return pairs.map(([a,b],i)=>({id:'K'+stage+i,stage,a,b}));
  }
  // A season only needs the human scorecards and a seed. Derive every matchup
  // in order, stopping before the next human game, even if a save was edited.
  function project(season){
    const {nation,seed,results}=season;
    const games=[],mine=[],bracket=[];
    let next=null,champion=null;
    const complete=fixture=>{
      let result;
      if(involves(fixture,nation)){
        const answer=results[mine.length];
        if(!answer){next=fixture;return false;}
        if(answer.id!==fixture.id||answer.rival!==other(fixture,nation)||
          ![answer.x,answer.y,answer.oa,answer.ob].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=100000)||
          answer.x===answer.y||!answer.oa||!answer.ob)throw Error('無效賽果');
        result={...fixture,x:answer.x,y:answer.y,oa:answer.oa,ob:answer.ob};
        mine.push(result);
      }else result=simulate(fixture,seed);
      games.push(result);
      return true;
    };
    for(const fixture of rounds){
      if(!complete(fixture))break;
    }
    const tables=Object.fromEntries(letters.map(p=>[p,rankings(p,games,seed)]));
    if(!next){
      const [a,b,c,d]=letters.map(k=>tables[k].map(t=>t.id));
      let pairs=[[a[0],b[1]],[d[0],c[1]],[b[0],a[1]],[c[0],d[1]]];
      for(let stage=1;stage<=3;stage++){
        const group=knockout(stage,pairs);
        bracket.push(...group);
        if(!group.every(complete))break;
        const wins=games.slice(-group.length).map(winner);
        if(stage===3)champion=wins[0];
        else pairs=stage===1?[[wins[0],wins[1]],[wins[2],wins[3]]]:[[wins[0],wins[1]]];
      }
    }
    if(mine.length!==results.length)throw Error('多餘的賽果');
    const last=mine[mine.length-1];
    const finish=!champion?'':champion===nation?'世界冠軍':['預賽止步','八強止步','四強止步','亞軍'][last.stage];
    return {games,mine,tables,bracket,next,champion,finish};
  }
  function current(){
    const s=GameState.wbc;
    if(!s)return null;
    if(s.nation!==myNation||!poolOf(s.nation)||!Number.isInteger(s.seed)||s.seed<0||s.seed>=4294967296||
      !Array.isArray(s.results)||s.results.length>7)return null;
    try{return project(s);}catch{return null;}
  }
  function opponent(){
    const view=current();
    if(!view?.next)return null;
    const id=other(view.next,myNation);
    return {...teams[id],_challengeType:'wbc',rival:id,fixture:view.next.id,stage:view.next.stage,season:GameState.wbc.seed,_boost:boost(),_home:view.next.b===myNation};
  }
  function matches(opp){
    const expected=opponent();
    return !!expected&&expected.season===opp.season&&expected.fixture===opp.fixture&&expected.rival===opp.rival;
  }
  function record(game){
    if(!matches(game.opp)||game.scores[0]===game.scores[1])return null;
    const s=GameState.wbc;
    const before=current();
    const g=before.next;
    const [x,y]=game.scores;
    const [oa,ob]=game.defensiveOuts.map(n=>Math.max(1,n));
    const scores=g.a===myNation?{x,y,oa,ob}:{x:y,y:x,oa:ob,ob:oa};
    s.results.push({id:g.id,rival:game.opp.rival,...scores});
    const view=project(s);
    // 賽後順便看其他隊：預賽是同組剛打完的，淘汰賽是同一輪全部
    view.others=view.games.filter(t=>!involves(t,myNation)&&
      (g.stage?t.stage===g.stage:t.pool===g.pool&&!before.games.some(o=>o.id===t.id)));
    return view;
  }
  const name=id=>flagIcon(teams[id].flag,{width:16})+' '+teams[id].name;
  const nextLabel=v=>v.next.stage?stages[v.next.stage]:'預賽第 '+(v.mine.length+1)+' 場';
  let tab='',pool='';
  function scoreboard(v,p){
    const table=v.tables[p];
    const final=table.every(t=>t.w+t.l===4);
    const rows=table.map((r,i)=>`
      <tr class="${r.id===myNation?'me':''}"><td><span class="${final&&i<2?'qualified':''}">${i+1}</span> ${name(r.id)}</td>
      <td>${r.w}</td><td>${r.l}</td><td>${r.rf}</td><td>${r.ra}</td></tr>`).join('');
    const poolGames=rounds.filter(g=>g.pool===p);
    return `<div class="wc-pools">${letters.map(k=>`<button type="button" onclick="WBC2026.select('pool','${k}')" aria-pressed="${k===p}">${k} 組</button>`).join('')}</div>
      <div class="wc-hd"><b>${cities[p]}</b><span>${final?'前兩名晉級':'暫列名次 · 前兩名晉級'}</span></div>
      <table><thead><tr><th>隊伍</th><th>勝</th><th>敗</th><th>得</th><th>失</th></tr></thead><tbody>${rows}</tbody></table>
      ${table.some(r=>r.tied)?`<p>同戰績球隊的相互對戰勝場及每出局失分</p>${table.filter(r=>r.tied).map(r=>`<div class="wc-tie">${teams[r.id].name}　${r.direct} 勝 · ${r.rate.toFixed(3)}</div>`).join('')}`:''}
      <details><summary>全組賽程與比分</summary>${poolGames.map(g=>scoreLine(g,v)).join('')}</details>`;
  }
  function scoreLine(g,v){
    const result=v.games.find(t=>t.id===g.id);
    const score=result?result.x+' : '+result.y:g.id===v.next?.id?'下一場':'VS';
    return `<div class="wc-line ${involves(g,myNation)?'me':''}"><span>${name(g.a)}</span><b>${score}</b><span>${teams[g.b].name} ${flagIcon(teams[g.b].flag,{width:16})}</span></div>`;
  }
  function schedule(v){
    const games=rounds.filter(g=>involves(g,myNation)).concat(v.bracket.filter(g=>involves(g,myNation)));
    return games.map((g,i)=>`<div class="wc-caption">${g.stage?stages[g.stage]:'預賽 '+(i+1)}</div>${scoreLine(g,v)}`).join('');
  }
  function ladder(v){
    const later=[[],['A1 對 B2','D1 對 C2','B1 對 A2','C1 對 D2'],['八強第 1、2 場勝隊','八強第 3、4 場勝隊'],['四強兩場勝隊']];
    return [1,2,3].map(stage=>{
      const games=v.bracket.filter(g=>g.stage===stage);
      return `<div class="wc-caption">${stages[stage]}</div>`+(games.length?games.map(g=>scoreLine(g,v)).join(''):
        later[stage].map(t=>`<div class="wc-pending">${t}</div>`).join(''));
    }).join('');
  }
  function render(target){
    const own=poolOf(myNation);
    const state=current();
    const v=state||{mine:[],games:[],bracket:[],tables:Object.fromEntries(letters.map(k=>[k,rankings(k,[],0)])),
      next:rounds.find(g=>involves(g,myNation))};
    const active=tab||(!v.next||v.next.stage?'ko':'pool');
    const rival=v.next&&other(v.next,myNation);
    const wins=v.mine.filter(g=>winner(g)===myNation).length;
    const intro=v.next?`
      <div class="wc-meta">${v.next.stage?'單敗淘汰':own+' 組'} · ${nextLabel(v)} · ${v.next.b===myNation?'後攻':'先攻'}</div>
      <div class="wc-duel"><div>${flagIcon(teams[myNation].flag,{width:24})}<strong>${teams[myNation].name}</strong></div><b>VS</b><div>${flagIcon(teams[rival].flag,{width:24})}<strong>${teams[rival].name}</strong></div></div>
      <div class="wc-record">${v.mine.length?`${wins} 勝 ${v.mine.length-wins} 敗 · `:''}對手戰力 ${getOpponentMatchPreviewRatings({...teams[rival],_boost:boost()}).overall}</div>
      <button type="button" class="wc-play" onclick="WBC2026.play()">${state?'開始'+nextLabel(v):'開始首戰'}</button>`:`
      <div class="wc-meta">本屆 ${wins} 勝 ${v.mine.length-wins} 敗</div>
      <div class="wc-finish">${name(myNation)} · ${v.finish}</div>
      ${prize(v)?`<div class="wc-prize icon-label">獎金 ${uiIcon('gem',{className:'currency-icon'})} ${prize(v)}</div>`:''}
      ${v.champion===myNation?'':`<div class="wc-record">${uiIcon('trophy')} 本屆冠軍　${name(v.champion)}</div>`}
      <button type="button" class="wc-play" onclick="WBC2026.again()">挑戰新一屆</button>`;
    target.innerHTML=`<section class="wc">
      <div class="wc-top"><b>WBC 2026</b>${titles(v)?`<span class="wc-titles icon-label" aria-label="冠軍 ${titles(v)} 次">${uiIcon('trophy',{className:'trophy-icon'})} ${titles(v)}</span>`:''}<button type="button" aria-label="關閉經典賽賽季" onclick="setMatchMode('wbc')">×</button></div>
      <div class="wc-hero${v.champion===myNation?' champ':''}">${intro}</div>
      <div class="wc-tabs">${[['pool','分組排名'],['mine','我的賽程'],['ko','淘汰賽']].map(([key,label])=>`<button type="button" aria-pressed="${key===active}" onclick="WBC2026.select('${key}')">${label}</button>`).join('')}</div>
      ${active==='pool'?scoreboard(v,pool||own):active==='mine'?schedule(v):ladder(v)}
      <details class="wc-rules"><summary>賽制與存檔</summary>
        <ul>
          <li>每組前兩名晉級，八強起單敗淘汰</li>
          <li>同戰績：對戰勝場 → 每出局失分 → 得失分差 → 抽籤</li>
          <li>提前結束：5 局差 15 分、7 局差 10 分（四強前）</li>
          <li>賽程排前面的隊先攻，延長賽從二壘有人開始</li>
          <li>中途離開算 0:9 落敗</li>
          <li>每次奪冠，下一屆對手更強</li>
          <li>獎金：冠軍 ${prizes.世界冠軍}、亞軍 ${prizes.亞軍}、四強 ${prizes.四強止步} 寶石</li>
        </ul>
      </details></section>`;
  }
  function select(key,p){
    tab=key;pool=p||'';
    render(document.getElementById('match-detail'));
  }
  function resetView(){tab='';pool='';}
  function begin(){
    const previous=GameState.wbc;
    GameState.wbc=makeSeason(myNation,undefined,titles(current()));
    if(!saveToSlot(AUTO_SLOT)){
      GameState.wbc=previous;
      showSaveToast('無法建立賽季存檔，請稍後再試');
      return false;
    }
    resetView();
    renderMatchSetup();
    return true;
  }
  function play(){
    if(gs||selMatchMode!=='wbc')return;
    if(!current()&&!begin())return;
    const opp=opponent();
    if(opp)startGame(opp);
  }
  function again(){
    if(gs||selMatchMode!=='wbc'||!current()?.champion)return;
    if(begin())document.querySelector('#sc-match .scroll').scrollTop=0;
  }
  function result(v){
    resetView();
    return !v.finish||v.champion===myNation?'':v.finish+' · 冠軍 '+name(v.champion);
  }
  const nextGame=v=>v.next?nextLabel(v)+' '+name(other(v.next,myNation)):'';
  function othersHTML(v){
    if(!v)return '';
    const last=v.mine[v.mine.length-1];
    if(last.stage&&!v.others.length)return '';
    const table=v.tables[last.pool]||[];
    const place=table.findIndex(t=>t.id===myNation);
    const title=last.stage?stages[last.stage]:last.pool+' 組 · '+(table.every(t=>t.w+t.l===4)?'':'暫列')+'第 '+(place+1)+' 名';
    return `<b>${title}</b>`+v.others.map(g=>scoreLine(g,v)).join('');
  }
  const prize=v=>prizes[v?.finish]||0;
  // 比賽中途離開：記 0:9 落敗，否則快輸就離開等於可以一直重打。
  function forfeit(game){
    return record({opp:game.opp,scores:[0,9],defensiveOuts:[27,27]});
  }
  // 主頁橫幅用：下一場是哪一輪、對誰
  function headline(){
    if(!poolOf(myNation))return '';
    const v=current()||{mine:[],next:rounds.find(g=>involves(g,myNation))};
    return v.next?nextLabel(v)+' · 對戰'+teams[other(v.next,myNation)].name:'本屆'+v.finish+' · 挑戰新一屆';
  }
  const titleCount=()=>titles(current());
  return {titleCount,headline,prize,forfeit,render,select,play,again,resetView,result,nextGame,othersHTML,makeSeason,project,current,record,opponent,matches,mercy,rankings};
})();
settleAbandoned();
