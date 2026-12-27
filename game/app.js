/* ============================================================
   Diamond Nations — game.js
   全部遊戲邏輯：資料、狀態管理、渲染、抽卡、比賽、球探
   Generated: 2026-03-21
   依賴：style.css（外部）, Google Fonts（外部）
   ============================================================ */

/* ═══ DATA ═══ */
const P_STATS=[{zh:'投球力',fill:'#e05060'},{zh:'控球力',fill:'#5a7aee'},{zh:'變化球',fill:'#9a60e8'},{zh:'體　力',fill:'#2a9a5a'},{zh:'心　理',fill:'#e8804a'}];
const B_STATS=[{zh:'打擊力',fill:'#d4a017'},{zh:'力　量',fill:'#d96b2b'},{zh:'選球眼',fill:'#5a7aee'},{zh:'速　度',fill:'#2a9a5a'},{zh:'守備力',fill:'#9a60e8'},{zh:'心　理',fill:'#e8804a'}];
const RAR={
  h:{c:'#f8d050',dk:'#b07800',bg:'#2a1a04',lbl:'HERO',bgC:'#18100a',bd:'#d4a017',stage:'radial-gradient(circle at 50% 34%, #523b12 0%, #1d160a 78%)',pillBg:'linear-gradient(135deg,#3a2404,#5a3a08)',pillC:'#ffe07a'},
  l:{c:'#cc88ff',dk:'#6d28d9',bg:'#1a0a30',lbl:'LEGEND',bgC:'#100c1e',bd:'#8a50d8',stage:'radial-gradient(circle at 50% 34%, #40216e 0%, #160c2b 78%)',pillBg:'linear-gradient(135deg,#2a104f,#451d7a)',pillC:'#e6c7ff'},
  r:{c:'#7aaaff',dk:'#2458c4',bg:'#0e1a38',lbl:'RARE',bgC:'#0c1220',bd:'#4a6acc',stage:'radial-gradient(circle at 50% 34%, #1e4282 0%, #0c1b36 78%)',pillBg:'linear-gradient(135deg,#0f234d,#1a3b7d)',pillC:'#b5d6ff'},
  c:{c:'#6adb6a',dk:'#1f7a3c',bg:'#1a3a1a',lbl:'COM',bgC:'#0f1c0f',bd:'#3a6a3a',stage:'radial-gradient(circle at 50% 34%, #1c4c2e 0%, #0d2416 78%)',pillBg:'linear-gradient(135deg,#12351e,#1d5230)',pillC:'#a6f2ba'},
  x:{c:'#8b4513',dk:'#8b4513',bg:'#f5f0e8',lbl:'RETRO',bgC:'#faf6ee',bd:'#a8642d',stage:'radial-gradient(circle at 50% 34%, #5c3a21 0%, #26160c 80%)',pillBg:'linear-gradient(135deg,#f5ead6,#e7d3b0)',pillC:'#6b3109'},
};

/* ═══ External Data ═══ */
const ALL_PLAYERS=window.ALL_PLAYERS||[];
const NATIONS=window.NATIONS||[];
const PACKS=window.PACKS||[];
// 每個卡包各自的保底計數（FGO 風格：UP 池獨立）
const packPity={std:0,legend:0,limit:0,taiwan:0,retro:0};
// 抽卡歷史（最多100筆）
let pullHistory=[];
const ALL_COACHES=window.ALL_COACHES||[];
const COACH_TYPES=window.COACH_TYPES||[];
const WBC_ERAS=window.WBC_ERAS||[];
const OPPS=window.OPPS||[];
const PLAYS=window.PLAYS||[];
const COACH_MAP=new Map(ALL_COACHES.map(coach=>[coach.id,coach]));
const FALLBACK_WBC_FLAGS=['🇹🇼','🇯🇵','🇰🇷','🇺🇸','🇩🇴','🇻🇪','🇵🇷','🇨🇺'];
const SUPPORTED_WBC_FLAGS=new Set((NATIONS.length?NATIONS.map(n=>n.flag):FALLBACK_WBC_FLAGS).filter(Boolean));
const PLAYABLE_WBC_ERAS=WBC_ERAS
  .map(era=>{
    const teams=(era.teams||[]).filter(team=>SUPPORTED_WBC_FLAGS.has(team.flag));
    return teams.length?{...era,teams}:null;
  })
  .filter(era=>era&&era.teams.length>1);

/* ═══ Runtime UI State ═══ */
let selPack='std';
let pickMode=null,filterPos='全部';
let gs=null,simTimer=null;
let coachTab='bat';
let selNation=null,selLegend=null,lineupSel=[];
let teamPitcherTab='rot';
let lockedFilterPos=null;
let detailContext=null;
let dragSlotContext=null;
let swapSelection=null;
let recruitTab='scout';
let scoutCountdownTimer=null;
let collectionStatusFilter='all';
let collectionNationFilter='all';
let collectionTypeFilter='all';
let collectionRarityFilter='all';
let collectionDropdownOpen=null;
let collectionDropdownOptions={status:[],nation:[],type:[],rarity:[]};
// sync initial state
syncFromState();

/* ═══ Local Helpers ═══ */
function getNationConfig(nationId){
  return NATION_MAP.get(nationId)??null;
}

function isPitcherPlayer(player){
  return player.pit||hasPos(player,'SP')||hasPos(player,'RP')||hasPos(player,'CP');
}

function getPlayerLook(p){
  if(!p)return null;
  const key=getPlayerKey(p);
  const raw=(playerLooks&&playerLooks[key])||null;
  return typeof normalizePlayerLook==='function'?normalizePlayerLook(raw):raw;
}

function getPlayerPoseInfo(p,lookOverride){
  const look=lookOverride!==undefined?lookOverride:getPlayerLook(p);
  if(typeof resolvePlayerPoseInfo==='function'){
    return resolvePlayerPoseInfo(p,look,{nations:NATIONS,isPitcher:isPitcherPlayer,posArr,cleanName});
  }
  const ps=posArr(p);
  const team=NATIONS.find(n=>n.flag===p.nat)?.id;
  let role='batter';
  if(ps.includes('C'))role='catcher';
  else if(isPitcherPlayer(p))role='pitcher';
  else if(ps.some(pos=>['OF','LF','CF','RF'].includes(pos)))role='outfielder';
  else if(ps.some(pos=>['1B','2B','3B','SS','INF'].includes(pos)))role='infielder';
  if(['tw','jp','us','kr','do','ve','cu','pr'].includes(team)){
    const name=cleanName(p.name||'').trim().normalize('NFC');
    let hash=2166136673;
    for(const ch of team+'|'+name)hash=Math.imul(hash^ch.codePointAt(0),16777619);
    const suffix=name?['','_b','_c'][(hash>>>0)%3]:'';
    const spriteKey=team+'_'+role+suffix;
    return {src:'icons/players/'+spriteKey+'.webp',spriteKey,team,role,defaultRole:role,variant:['a','b','c'][(hash>>>0)%3],defaultVar:['a','b','c'][(hash>>>0)%3]};
  }
  return {src:'icons/pose_'+role+'.png',spriteKey:null,team:null,role,defaultRole:role,variant:'a',defaultVar:'a'};
}

function getPlayerPoseSrc(p,lookOverride){
  return getPlayerPoseInfo(p,lookOverride).src;
}

function buildPlayerPortraitHTML(p,{className='',compact=false,lookOverride}={}){
  const look=lookOverride!==undefined?(typeof normalizePlayerLook==='function'?normalizePlayerLook(lookOverride):lookOverride):getPlayerLook(p);
  const info=getPlayerPoseInfo(p,look);
  if(typeof buildPlayerFigureHTML==='function'){
    return buildPlayerFigureHTML(info.src,info.spriteKey,look,{className,compact});
  }
  return `<div class="player-figure ${className}"><img src="${info.src}" alt="" draggable="false"></div>`;
}

function buildPoseMiniCard(p,size='sm'){
  const rs=RAR[p.rar]||RAR.c;
  const isSm=size==='sm';
  const primaryPos=posArr(p)[0]||posStr(p);
  return `<div class="pcard ${size} rar-${p.rar||'c'}" style="--card-bd:${rs.bd};--card-stage:${rs.stage};--card-accent:${rs.dk||rs.c};border-color:${rs.bd}">
    <div class="pcard-art">${buildPlayerPortraitHTML(p,{className:'pcard-fig',compact:true})}</div>
    <div class="pcard-foot">
      ${isSm
        ? `<div class="pcard-foot-sm"><span class="pcard-ovr" style="color:${rs.dk||rs.c}">${p.ovr}</span></div>`
        : `<div class="pcard-foot-row">
             <span class="pcard-ovr" style="color:${rs.dk||rs.c}">${p.ovr}</span>
             <span class="pcard-pos">${primaryPos}</span>
           </div>`
      }
    </div>
  </div>`;
}

function refreshTeamUI({save=false,switchTab=null}={}){
  if(switchTab)switchTeamTab(switchTab);
  applyTeamViewMode();
  renderTeam();
  renderPlayerList();
  if(save)autoSave();
}

function collectUniquePlayers(refs){
  const seen=new Set();
  const unique=[];
  refs.forEach(ref=>{
    const player=findPlayerCompat(ref);
    if(!player)return;
    const key=getPlayerKey(player);
    if(seen.has(key))return;
    seen.add(key);
    unique.push(player);
  });
  return unique;
}

function addUniquePlayer(list, seen, player){
  if(!player)return false;
  const key=getPlayerKey(player);
  if(seen.has(key))return false;
  seen.add(key);
  list.push(player);
  return true;
}

function getStarterUniqueKey(player){
  return cleanName(player.name);
}

function addUniqueStarterPlayer(list, seen, player){
  if(!player)return false;
  const key=getStarterUniqueKey(player);
  if(seen.has(key))return false;
  seen.add(key);
  list.push(player);
  return true;
}

const WBC_ROSTER_TOTAL=30;
const WBC_MIN_PITCHERS=14;
const WBC_MIN_CATCHERS=2;
const WBC_TARGET_SP=5;
const WBC_TARGET_CP=1;
const WBC_TARGET_BATTERS=WBC_ROSTER_TOTAL-WBC_MIN_PITCHERS;
const STARTER_RARITY_QUOTA={c:10,r:8,l:7,h:4,x:1};
function getStarterRarityCounts(players){
  const counts={c:0,r:0,l:0,h:0,x:0};
  players.forEach(player=>{
    if(counts[player.rar]!==undefined)counts[player.rar]++;
  });
  return counts;
}

function pickStarterCandidate(pool, roster, seen, predicate){
  const available=pool.filter(player=>!seen.has(getStarterUniqueKey(player))&&predicate(player));
  if(!available.length)return null;
  const counts=getStarterRarityCounts(roster);
  const quotaCandidates=available
    .map(player=>({player,remaining:(STARTER_RARITY_QUOTA[player.rar]??0)-(counts[player.rar]??0)}))
    .filter(entry=>entry.remaining>0)
    .sort((a,b)=>b.remaining-a.remaining);
  return quotaCandidates[0]?.player??available[0];
}

function getNationLegends(nation){
  return (nation?.legends||[]).map(name=>findPlayer(name))
    .filter(p=>p&&p.nat===nation.flag&&p.rar==='x'&&p.ovr===99);
}

function buildNationStarterRoster(nation, legendName){
  if(!nation)return [];
  const legend=getNationLegends(nation).find(p=>p.name===legendName);
  if(!legend)return [];
  const eligible=p=>p.nat===nation.flag&&p.rar!=='x';
  const starterPool=collectUniquePlayers(nation.starters).filter(eligible);
  const roster=[];
  const seen=new Set();
  addUniqueStarterPlayer(roster,seen,legend);
  const nationPool=ALL_PLAYERS
    .filter(eligible)
    .sort((a,b)=>b.ovr-a.ovr);
  const combinedPool=[...starterPool,...nationPool];
  const rosterBatters=()=>roster.filter(player=>!isPitcherPlayer(player));
  const rosterCatchers=()=>roster.filter(player=>!isPitcherPlayer(player)&&hasPos(player,'C'));
  const rosterPosCount=pos=>roster.filter(player=>!isPitcherPlayer(player)&&hasPos(player,pos)).length;
  const rosterOutfielders=()=>roster.filter(player=>!isPitcherPlayer(player)&&['LF','CF','RF','OF'].some(pos=>hasPos(player,pos)));
  const rosterPitchers=()=>roster.filter(player=>isPitcherPlayer(player));
  const rosterSPs=()=>roster.filter(player=>hasPos(player,'SP')||(!hasPos(player,'RP')&&!hasPos(player,'CP')&&player.pit));
  const rosterCPs=()=>roster.filter(player=>hasPos(player,'CP'));
  const fillRoster=(predicate,targetCount)=>{
    while(!targetCount()){
      const player=pickStarterCandidate(combinedPool,roster,seen,predicate);
      if(!player)break;
      addUniqueStarterPlayer(roster,seen,player);
    }
  };

  fillRoster(player=>!isPitcherPlayer(player)&&hasPos(player,'C'),()=>rosterCatchers().length>=WBC_MIN_CATCHERS);
  fillRoster(player=>!isPitcherPlayer(player)&&hasPos(player,'1B'),()=>rosterPosCount('1B')>=1);
  fillRoster(player=>!isPitcherPlayer(player)&&hasPos(player,'2B'),()=>rosterPosCount('2B')>=1);
  fillRoster(player=>!isPitcherPlayer(player)&&hasPos(player,'3B'),()=>rosterPosCount('3B')>=1);
  fillRoster(player=>!isPitcherPlayer(player)&&hasPos(player,'SS'),()=>rosterPosCount('SS')>=1);
  fillRoster(player=>!isPitcherPlayer(player)&&['LF','CF','RF','OF'].some(pos=>hasPos(player,pos)),()=>rosterOutfielders().length>=4);
  fillRoster(player=>!isPitcherPlayer(player),()=>rosterBatters().length>=WBC_TARGET_BATTERS);
  fillRoster(player=>isPitcherPlayer(player)&&hasPos(player,'SP'),()=>rosterSPs().length>=WBC_TARGET_SP);
  fillRoster(player=>isPitcherPlayer(player)&&hasPos(player,'CP'),()=>rosterCPs().length>=WBC_TARGET_CP);
  fillRoster(player=>isPitcherPlayer(player)&&hasPos(player,'RP'),()=>rosterPitchers().length>=WBC_MIN_PITCHERS);
  fillRoster(player=>isPitcherPlayer(player),()=>rosterPitchers().length>=WBC_MIN_PITCHERS);
  fillRoster(player=>!isPitcherPlayer(player),()=>rosterBatters().length>=WBC_TARGET_BATTERS);
  fillRoster(()=>true,()=>roster.length>=WBC_ROSTER_TOTAL);
  return roster;
}

function getNationStarterPlayers(nationId,legendName){
  const nation=getNationConfig(nationId);
  if(!nation)return [];
  return buildNationStarterRoster(nation,legendName);
}

function applyNationBranding(nation){
  if(!nation)return;
  document.getElementById('home-flag').innerHTML=flagIcon(nation.flag,{width:22});
  document.getElementById('settings-flag').innerHTML=flagIcon(nation.flag,{width:28});
  document.getElementById('settings-nation-name').textContent=nation.name;
}

function renderMainScreens(){
  buildBanner();
  renderHome();
  renderCollection();
  applyRecruitTab();
  buildPacks();
  renderPullHistory();
  renderScoutScreen();
  renderFilterTabs();
  applyTeamViewMode();
  renderPlayerList();
  renderTeam();
  renderCoach();
  updateSettingsStats();
}

/* ═══ STEP 1: 選國家 ═══ */
// 比賽限定加成。卡庫 OVR、存檔及原始球員資料不受影響。
const NATION_EFFECTS={
  tw:{home:5,label:'台灣球員 OVR +5%'},
  jp:{suppress:3,label:'投手壓制 · 對手安打與保送權重 −3%'},
  us:{bat:5,label:'打線 OVR +5%'},
  do:{extra:8,label:'長打權重 +8%'},
  ve:{relief:8,label:'牛棚 OVR +8%'},
  kr:{defense:5,label:'守備 +5%'},
  cu:{extra:6,label:'長打權重 +6%'},
  pr:{relief:6,label:'牛棚 OVR +6%'},
};
function matchNationLabel(nation){
  return NATION_EFFECTS[nation?.id]?.label||nation?.bonus||'';
}
// Team flags remain the data keys for roster and game rules. Only the visual layer uses codes.
const teamCodes={tw:'TPE',jp:'JPN',us:'USA',do:'DOM',ve:'VEN',kr:'KOR',cu:'CUB',pr:'PUR'};
function buildNationScreen(){
  document.getElementById('nation-screen').classList.remove('hide');
  const grid=document.getElementById('nation-grid');
  const btn=document.getElementById('ns-confirm-btn');
  const benefits=document.getElementById('nation-benefit');
  grid.innerHTML='';
  const choices=[];
  function choose(id){
    if(selNation!==id){
      selLegend=null;
      document.getElementById('ls-confirm-btn').disabled=true;
    }
    selNation=id;
    const team=NATIONS.find(n=>n.id===id);
    choices.forEach(({n,card})=>{
      const picked=n.id===id;
      card.classList.toggle('selected',picked);
      card.setAttribute('aria-pressed',String(picked));
    });
    benefits.textContent=team?team.name+'　·　'+team.bonus:'選擇一支代表隊開始比賽';
    btn.textContent=team?'下一步：選擇傳奇球員 →':'請先選擇代表隊';
    btn.disabled=!team;
  }
  NATIONS.forEach(n=>{
    const effect=matchNationLabel(n);
    const value=effect.match(/[+−-]\d+(?:\.\d+)?%?$/)?.[0]||'';
    const stat=effect.slice(0,effect.length-value.length).trim();
    const card=document.createElement('button');
    card.type='button';
    card.className='nation-card';
    card.setAttribute('aria-label',n.name+'，'+effect);
    for(const [key,text] of [['code',teamCodes[n.id]],['name',n.name],['stat',stat],['value',value]]){
      const item=document.createElement('span');
      item.className='nc-'+key;
      item.textContent=text;
      card.appendChild(item);
    }
    card.onclick=()=>choose(n.id);
    choices.push({n,card});
    grid.appendChild(card);
  });
  choose(selNation);
}
function goLegendStep(){
  if(!selNation)return;
  document.getElementById('nation-screen').classList.add('hide');
  buildLegendScreen();
  document.getElementById('legend-screen').classList.add('show');
}

/* ═══ STEP 2: 傳奇三選一 ═══ */
// Artwork bounds measured from the transparent margins on the 120 player sprites.
// The square viewports keep the figures aligned without cropping bats or gloves.
const setupFrames={
  "cu_batter.webp": "-50.146 28.854 607.292 607.292",
  "cu_batter_b.webp": "-14.542 82.958 552.083 552.083",
  "cu_batter_c.webp": "-34.646 53.354 582.292 582.292",
  "cu_catcher.webp": "-8.292 95.208 539.583 539.583",
  "cu_catcher_b.webp": "-10.500 109.500 525.000 525.000",
  "cu_catcher_c.webp": "-6.375 91.125 543.750 543.750",
  "cu_infielder.webp": "-19.875 91.125 543.750 543.750",
  "cu_infielder_b.webp": "-36.083 80.917 554.167 554.167",
  "cu_infielder_c.webp": "-12.896 90.104 544.792 544.792",
  "cu_outfielder.webp": "-37.625 78.875 556.250 556.250",
  "cu_outfielder_b.webp": "-21.688 75.813 559.375 559.375",
  "cu_outfielder_c.webp": "-9.646 102.354 532.292 532.292",
  "cu_pitcher.webp": "-34.583 80.917 554.167 554.167",
  "cu_pitcher_b.webp": "-26.208 74.792 560.417 560.417",
  "cu_pitcher_c.webp": "-34.125 78.875 556.250 556.250",
  "do_batter.webp": "-50.167 27.833 608.333 608.333",
  "do_batter_b.webp": "-16.396 90.104 544.792 544.792",
  "do_batter_c.webp": "-32.958 62.542 572.917 572.917",
  "do_catcher.webp": "-9.313 94.188 540.625 540.625",
  "do_catcher_b.webp": "-8.000 109.500 525.000 525.000",
  "do_catcher_c.webp": "-16.896 90.104 544.792 544.792",
  "do_infielder.webp": "-19.396 90.104 544.792 544.792",
  "do_infielder_b.webp": "-35.583 80.917 554.167 554.167",
  "do_infielder_c.webp": "-13.896 90.104 544.792 544.792",
  "do_outfielder.webp": "-36.625 78.875 556.250 556.250",
  "do_outfielder_b.webp": "-22.708 74.792 560.417 560.417",
  "do_outfielder_c.webp": "-8.063 106.438 528.125 528.125",
  "do_pitcher.webp": "-34.083 80.917 554.167 554.167",
  "do_pitcher_b.webp": "-23.167 76.833 558.333 558.333",
  "do_pitcher_c.webp": "-29.146 77.854 557.292 557.292",
  "jp_batter.webp": "-49.667 27.833 608.333 608.333",
  "jp_batter_b.webp": "-5.500 85.000 550.000 550.000",
  "jp_batter_c.webp": "-47.583 31.917 604.167 604.167",
  "jp_catcher.webp": "-9.833 93.167 541.667 541.667",
  "jp_catcher_b.webp": "-10.063 106.438 528.125 528.125",
  "jp_catcher_c.webp": "-24.813 94.188 540.625 540.625",
  "jp_infielder.webp": "-19.896 90.104 544.792 544.792",
  "jp_infielder_b.webp": "-34.583 80.917 554.167 554.167",
  "jp_infielder_c.webp": "-14.417 89.083 545.833 545.833",
  "jp_outfielder.webp": "-28.729 73.771 561.458 561.458",
  "jp_outfielder_b.webp": "-19.604 79.896 555.208 555.208",
  "jp_outfielder_c.webp": "-34.500 85.000 550.000 550.000",
  "jp_pitcher.webp": "-34.583 80.917 554.167 554.167",
  "jp_pitcher_b.webp": "-22.167 76.833 558.333 558.333",
  "jp_pitcher_c.webp": "-34.146 77.854 557.292 557.292",
  "kr_batter.webp": "-50.646 28.854 607.292 607.292",
  "kr_batter_b.webp": "-3.000 85.000 550.000 550.000",
  "kr_batter_c.webp": "-35.896 41.104 594.792 594.792",
  "kr_catcher.webp": "-9.833 93.167 541.667 541.667",
  "kr_catcher_b.webp": "-5.542 107.458 527.083 527.083",
  "kr_catcher_c.webp": "-20.396 90.104 544.792 544.792",
  "kr_infielder.webp": "-20.396 90.104 544.792 544.792",
  "kr_infielder_b.webp": "-35.583 80.917 554.167 554.167",
  "kr_infielder_c.webp": "-17.396 90.104 544.792 544.792",
  "kr_outfielder.webp": "-36.646 77.854 557.292 557.292",
  "kr_outfielder_b.webp": "-17.667 76.833 558.333 558.333",
  "kr_outfielder_c.webp": "0.271 122.771 511.458 511.458",
  "kr_pitcher.webp": "-34.083 80.917 554.167 554.167",
  "kr_pitcher_b.webp": "-23.667 76.833 558.333 558.333",
  "kr_pitcher_c.webp": "-25.125 78.875 556.250 556.250",
  "pr_batter.webp": "-49.667 27.833 608.333 608.333",
  "pr_batter_b.webp": "-14.021 83.979 551.042 551.042",
  "pr_batter_c.webp": "-37.271 47.229 588.542 588.542",
  "pr_catcher.webp": "-9.813 94.188 540.625 540.625",
  "pr_catcher_b.webp": "-10.500 109.500 525.000 525.000",
  "pr_catcher_c.webp": "-11.896 90.104 544.792 544.792",
  "pr_infielder.webp": "-19.396 90.104 544.792 544.792",
  "pr_infielder_b.webp": "-34.583 80.917 554.167 554.167",
  "pr_infielder_c.webp": "-16.917 89.083 545.833 545.833",
  "pr_outfielder.webp": "-37.167 76.833 558.333 558.333",
  "pr_outfielder_b.webp": "-15.146 77.854 557.292 557.292",
  "pr_outfielder_c.webp": "-20.542 82.958 552.083 552.083",
  "pr_pitcher.webp": "-35.083 80.917 554.167 554.167",
  "pr_pitcher_b.webp": "-26.208 74.792 560.417 560.417",
  "pr_pitcher_c.webp": "-30.125 78.875 556.250 556.250",
  "tw_batter.webp": "-51.188 26.813 609.375 609.375",
  "tw_batter_b.webp": "-16.646 53.354 582.292 582.292",
  "tw_batter_c.webp": "-49.188 26.813 609.375 609.375",
  "tw_catcher.webp": "-9.813 94.188 540.625 540.625",
  "tw_catcher_b.webp": "-6.063 106.438 528.125 528.125",
  "tw_catcher_c.webp": "-18.313 94.188 540.625 540.625",
  "tw_infielder.webp": "-20.396 90.104 544.792 544.792",
  "tw_infielder_b.webp": "-23.604 79.896 555.208 555.208",
  "tw_infielder_c.webp": "1.178 133.458 509.645 427.083",
  "tw_outfielder.webp": "-25.667 76.833 558.333 558.333",
  "tw_outfielder_b.webp": "-20.646 77.854 557.292 557.292",
  "tw_outfielder_c.webp": "-0.250 121.750 512.500 512.500",
  "tw_pitcher.webp": "-34.583 80.917 554.167 554.167",
  "tw_pitcher_b.webp": "-31.688 75.813 559.375 559.375",
  "tw_pitcher_c.webp": "-38.083 80.917 554.167 554.167",
  "us_batter.webp": "-50.667 27.833 608.333 608.333",
  "us_batter_b.webp": "-1.813 118.688 515.625 515.625",
  "us_batter_c.webp": "-29.125 54.375 581.250 581.250",
  "us_catcher.webp": "-9.313 94.188 540.625 540.625",
  "us_catcher_b.webp": "-2.500 109.500 525.000 525.000",
  "us_catcher_c.webp": "-14.896 90.104 544.792 544.792",
  "us_infielder.webp": "-19.396 90.104 544.792 544.792",
  "us_infielder_b.webp": "-35.583 80.917 554.167 554.167",
  "us_infielder_c.webp": "-21.875 91.125 543.750 543.750",
  "us_outfielder.webp": "-37.146 77.854 557.292 557.292",
  "us_outfielder_b.webp": "-20.167 76.833 558.333 558.333",
  "us_outfielder_c.webp": "-19.000 85.000 550.000 550.000",
  "us_pitcher.webp": "-34.083 80.917 554.167 554.167",
  "us_pitcher_b.webp": "-23.646 77.854 557.292 557.292",
  "us_pitcher_c.webp": "-19.000 85.000 550.000 550.000",
  "ve_batter.webp": "-50.646 28.854 607.292 607.292",
  "ve_batter_b.webp": "-11.542 82.958 552.083 552.083",
  "ve_batter_c.webp": "-30.646 53.354 582.292 582.292",
  "ve_catcher.webp": "-9.313 94.188 540.625 540.625",
  "ve_catcher_b.webp": "-8.500 109.500 525.000 525.000",
  "ve_catcher_c.webp": "-9.896 90.104 544.792 544.792",
  "ve_infielder.webp": "-18.375 91.125 543.750 543.750",
  "ve_infielder_b.webp": "-36.083 80.917 554.167 554.167",
  "ve_infielder_c.webp": "-12.375 91.125 543.750 543.750",
  "ve_outfielder.webp": "-36.646 77.854 557.292 557.292",
  "ve_outfielder_b.webp": "-21.708 74.792 560.417 560.417",
  "ve_outfielder_c.webp": "-10.667 101.333 533.333 533.333",
  "ve_pitcher.webp": "-35.083 80.917 554.167 554.167",
  "ve_pitcher_b.webp": "-25.667 76.833 558.333 558.333",
  "ve_pitcher_c.webp": "-19.521 83.979 551.042 551.042"
};
function setupArt(p){
  const src=getPlayerPoseSrc(p);
  const box=setupFrames[src.split('/').pop()]||'0 0 512 640';
  return `<svg class="art" viewBox="${box}" aria-hidden="true" focusable="false"><image href="${src}" width="512" height="640"/></svg>`;
}

function cardSeasonLabel(p){
  if(p.edition==='career')return '經典 '+p.year;
  return p.year?'WBC '+p.year:'WBC';
}

// 詳情頁背景的大字：球員背號，沒有背號才用年份末兩碼
function jerseyWatermark(p){
  if(/^\d{1,2}$/.test(String(p?.jersey??'')))return String(p.jersey);
  return p?.year?String(p.year).slice(-2):String(p?.ovr??'');
}

function setupNumber(p){
  const number=p.jersey;
  return /^\d{1,2}$/.test(String(number))?' #'+number:'';
}

function setupText(value){
  const text=document.createElement('span');
  text.textContent=String(value);
  return text.innerHTML;
}

function buildLegendScreen(){
  const nation=getNationConfig(selNation);
  const legends=getNationLegends(nation);
  const group=document.getElementById('legend-cards');
  const summary=document.getElementById('dn-skipper');
  const next=document.getElementById('ls-confirm-btn');
  document.getElementById('legend-screen-sub').textContent=teamCodes[nation.id]+' · '+nation.name+'隊';
  group.replaceChildren();
  function choose(player){
    selLegend=player.name;
    legends.forEach((p,i)=>group.children[i].setAttribute('aria-pressed',String(p===player)));
    summary.innerHTML=`<span>隊長　<strong>${setupText(cardLabel(player))}</strong></span><span>詳細能力 ›</span>`;
    summary.onclick=()=>openSetupCard([player],0);
    next.disabled=false;
  }
  summary.hidden=!legends.length;
  next.disabled=true;
  for(const p of legends){
    const card=document.createElement('button');
    card.type='button';
    card.className='choice';
    card.setAttribute('aria-haspopup','dialog');
    const name=cardLabel(p);
    card.innerHTML=`
      <span class="pic">${setupArt(p)}</span>
      <span class="bio">
        <span class="meta"><b>${posStr(p)}${setupNumber(p)}</b>　${cardSeasonLabel(p)}</span>
        <span class="name${/[a-z]/i.test(name)?' foreign':''}">${setupText(name)}</span>
        <span class="skill">${setupText(p.skills[0]?.n||'')}</span>
      </span>
      <span class="rate"><b class="num">${p.ovr}</b><small>OVR</small></span>`;
    card.onclick=()=>{choose(p);openSetupCard([p],0);};
    group.appendChild(card);
  }
  if(legends.length)choose(legends.find(p=>p.name===selLegend)||legends[0]);
}

function returnToLegends(){
  document.getElementById('lineup-screen').classList.remove('show');
  document.getElementById('legend-screen').classList.add('show');
}
function returnToNations(){
  document.getElementById('legend-screen').classList.remove('show');
  document.getElementById('nation-screen').classList.remove('hide');
}

function openSetupCard(players,index){
  const profile=document.getElementById('profile');
  const fromRoster=players.length>1;
  const content=document.getElementById('profile-content');
  const actions=profile.querySelector('.profile-bottom');
  const closer=profile.querySelector('.profile-top button');
  const nation=getNationConfig(selNation);
  function renderPlayer(){
    const p=players[index],rs=RAR[p.rar];
    const stats=(p.pit?P_STATS:B_STATS).map((s,i)=>[s.zh.replaceAll('　',''),getAbilityValue(p,i)]);
    const best=Math.max(...stats.map(([,v])=>v));
    const numbers=stats.map(([label,value])=>`
      <div class="metric${value===best?' best':''}"><span>${label}</span>
      <span class="meter" aria-hidden="true"><i style="width:${value}%"></i></span><b>${value}</b></div>`).join('');
    const skills=p.skills.map(skill=>`
      <div class="effect"><b>${setupText(skill.n)}</b><span>${setupText(skill.d)}</span></div>`).join('');
    profile.querySelector('.context').textContent=nation.name+'隊 · '+(p.name===selLegend?'隊長':'球員')+'卡';
    for(const key of ['bd','dk','stage','pillBg','pillC'])profile.style.setProperty('--'+key,rs[key]);
    content.innerHTML=`
      <div class="ballcard">
        <div class="card-field">
          <div class="card-badges"><span>${cardSeasonLabel(p)}</span><b>${rs.lbl}</b></div>
          ${setupArt(p)}
        </div>
        <div class="card-title">
          <div><h2 id="player-title">${setupText(cardLabel(p))}</h2><span>${posStr(p)}${setupNumber(p)}</span></div>
          <div class="card-ovr"><small>OVR</small><b>${p.ovr}</b></div>
        </div>
      </div>
      <section class="numbers"><h3>${p.pit?'投手':'野手'}能力</h3>${numbers}</section>
      ${skills?'<section class="abilities"><h3>技能效果</h3>'+skills+'</section>':''}`;
    if(fromRoster){
      actions.querySelector('span').textContent=(index+1)+' / '+players.length;
      actions.firstElementChild.disabled=index===0;
      actions.lastElementChild.disabled=index===players.length-1;
    }
    content.scrollTop=0;
  }
  function movePlayer(step){
    if(!players[index+step])return;
    index+=step;
    renderPlayer();
  }
  closer.textContent=fromRoster?'返回名單':'返回選擇';
  closer.onclick=()=>profile.close();
  if(fromRoster){
    actions.innerHTML='<button type="button">← 上一位</button><span></span><button type="button">下一位 →</button>';
    actions.firstElementChild.onclick=()=>movePlayer(-1);
    actions.lastElementChild.onclick=()=>movePlayer(1);
  }else{
    actions.innerHTML='<button type="button" class="primary">預覽 30 人名單 →</button>';
    actions.firstElementChild.onclick=()=>{profile.close();goLineupStep()};
  }
  profile.onkeydown=e=>{
    if(fromRoster&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();movePlayer(e.key==='ArrowRight'?1:-1)}
  };
  profile.onclick=e=>{
    if(e.target!==profile)return;
    const b=profile.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)profile.close();
  };
  renderPlayer();profile.showModal();content.scrollTop=0;
}

function goLineupStep(){
  if(!selLegend)return;
  document.getElementById('legend-screen').classList.remove('show');
  buildLineupScreen();
  document.getElementById('lineup-screen').classList.add('show');
}

/* ═══ STEP 3: 預覽 WBC 30 人名單 ═══ */
function buildLineupScreen(){
  const pool=document.getElementById('ls-pool');
  const players=getNationStarterPlayers(selNation,selLegend);
  lineupSel=players.map(p=>buildPlayerRef(p));
  pool.replaceChildren();
  players.forEach((p,index)=>{
    const row=document.createElement('button');
    row.type='button';
    row.className='dn-player';
    row.setAttribute('aria-haspopup','dialog');
    row.innerHTML=`<span>${p.name===selLegend?'<b>隊長</b>':''}${setupText(cardLabel(p))}</span>
      <span>${p.year}</span><span>${posStr(p)}</span><strong>${p.ovr}</strong><span>›</span>`;
    row.onclick=()=>openSetupCard(players,index);
    pool.appendChild(row);
  });
  pool.scrollTop=0;
  document.getElementById('lineup-count').textContent=players.length;
  document.getElementById('ls-footer-info').textContent='點選球員查看能力與技能';
  document.getElementById('ls-start-btn').disabled=players.length!==WBC_ROSTER_TOTAL;
}

function finishSetup(){
  const unique=getNationStarterPlayers(selNation,selLegend);
  if(unique.length!==WBC_ROSTER_TOTAL){showSaveToast("名單不完整，請重新選擇傳奇");return;}
  // 收藏放自己的副本：突破星級寫在持有卡上，不能改到卡庫與對手用的原卡。
  collection=unique.map(p=>({...p}));
  myNation=selNation;myLegend=selLegend;
  GameState.pitching={next:0,fatigue:{},last:[]};GameState.pitchPlan='normal';
  autoSetLineup(collection);
  autoSave(); // 首次選完國家立刻存檔
  document.getElementById('lineup-screen').classList.remove('show');
  enterGame();
}

// 預覽與開局共用分配結果，每張投手卡只取用一次。
function assignPitchers(players){
  const pool=players.filter(isPitcherPlayer);
  const take=predicate=>{
    const i=pool.findIndex(predicate);
    return i<0?null:pool.splice(i,1)[0];
  };
  const closer=take(p=>hasPos(p,'CP'));
  const starters=[];
  for(let i=0;i<WBC_TARGET_SP;i++){
    const p=take(p=>hasPos(p,'SP')&&!hasPos(p,'RP'))||take(p=>hasPos(p,'SP'))||pool.shift();
    if(p)starters.push(p);
  }
  return {starters,closer:closer||pool.pop()||null,relievers:pool};
}

function autoSetLineup(players){
  lineup=Array(9).fill(null);battingOrder=[0,1,2,3,4,5,6,7,8];bench=Array(MAX_RESERVE_SLOTS).fill(null);rotation=Array(5).fill(null);bullpen=Array(MAX_RESERVE_SLOTS).fill(null);
  const batters=players.filter(p=>!isPitcherPlayer(p));
  // 野手優先依守備位置排先發，避免一開始出現重複位置的隨機打線
  const usedBatters=new Set();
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
      .filter(p=>!usedBatters.has(getPlayerKey(p)))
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
  const fillSlot=(slotPos)=>{
    if(slotPos==='DH'){
      return takeBatter(p=>hasPos(p,'DH'),slotPos)
        || takeBatter(p=>['1B','LF','RF','OF'].some(pos=>hasPos(p,pos)),slotPos)
        || takeBatter(()=>true,slotPos);
    }
    if(['LF','CF','RF'].includes(slotPos)){
      return takeBatter(p=>hasPos(p,slotPos),slotPos)
        || takeBatter(p=>hasPos(p,'OF'),slotPos)
        || takeBatter(p=>['LF','CF','RF'].some(pos=>hasPos(p,pos)),slotPos)
        || takeBatter(()=>true,slotPos);
    }
    return takeBatter(p=>hasPos(p,slotPos),slotPos)
      || takeBatter(()=>true,slotPos);
  };
  DEF_POS.forEach((slotPos,i)=>{lineup[i]=fillSlot(slotPos);});
  batters
    .filter(p=>!usedBatters.has(getPlayerKey(p)))
    .sort((a,b)=>b.ovr-a.ovr)
    .slice(0,getBenchSlotCount())
    .forEach((p,i)=>{bench[i]=p;});
  const {starters,relievers,closer}=assignPitchers(players);
  starters.forEach((p,i)=>{rotation[i]=p;});
  bullpen[getCloserIndex()]=closer;
  relievers.slice(0,getCloserIndex()).forEach((p,i)=>{bullpen[i]=p;});
}

function showUnpackAnim(cards,nation){
  const overlay=document.getElementById('unpack-overlay');
  document.getElementById('up-title').innerHTML=`${uiIcon('gift')} ${flagIcon(nation.flag,{width:20})} ${nation.name} WBC 初始名單`;
  document.getElementById('up-sub').textContent=`獲得 ${cards.length} 張起始卡牌（WBC 30 人名單）！`;
  unpackAnimState.cards=cards.slice();
  unpackAnimState.nation={...nation};
  startUnpackAnim(true);
  overlay.classList.add('show');
}

const unpackAnimState={
  cards:[],
  nation:null,
  timer:null,
  completed:false
};

function renderUnpackCards(cards,{animated=true}={}){
  const container=document.getElementById('up-cards');
  container.innerHTML='';
  cards.slice(0,12).forEach((card,i)=>{
    const rs=RAR[card.rar]||RAR.c;const isH=card.rar==='h';
    const outer=document.createElement('div');outer.className='card-outer-sm';
    if(isH){const g=document.createElement('div');g.className='hero-ring';outer.appendChild(g);}
    const c=document.createElement('div');c.className=`rc rar-${card.rar||'c'}`;
    const delay=animated?i*.07:0;
    const animation=animated?`cardIn .35s ease ${delay}s both`:'none';
    const isX2=card.rar==='x';
    c.style.cssText=`--card-bd:${rs.bd};--card-stage:${rs.stage};--card-accent:${rs.dk||rs.c};--card-pill-bg:${rs.pillBg||rs.bg};--card-pill-c:${rs.pillC||rs.c};border:2px solid ${rs.bd};animation:${animation};width:74px;opacity:1;transform:none;box-shadow:${isH?'0 0 12px rgba(212,160,23,.42)':'0 6px 14px rgba(0,0,0,.18)'}`;
    c.innerHTML=`<div class="rc-body"><div class="rc-head-pills"><span class="rc-rar-pill">${isX2?'RTR':rs.lbl}</span></div>${buildPlayerPortraitHTML(card,{className:'rc-fig',compact:true})}</div><div class="rc-bot"><div class="rc-foot-row"><div class="rc-name">${flagIcon(card.nat,{width:12})} ${cleanName(card.name)}</div><span class="rc-ovr" style="color:${rs.dk||rs.c}">${card.ovr}</span></div><div class="rc-pos"><span class="card-dot" style="background:${rs.bd}"></span>${posStr(card)}${card.year?' · '+card.year:''}</div></div>`;
    outer.appendChild(c);container.appendChild(outer);
  });
}

function setUnpackAnimComplete(completed){
  unpackAnimState.completed=completed;
  const skipBtn=document.getElementById('up-skip-btn');
  const replayBtn=document.getElementById('up-replay-btn');
  skipBtn.disabled=completed;
  replayBtn.disabled=!completed;
}

function startUnpackAnim(animated=true){
  clearTimeout(unpackAnimState.timer);
  renderUnpackCards(unpackAnimState.cards,{animated});
  if(!animated){
    setUnpackAnimComplete(true);
    return;
  }
  setUnpackAnimComplete(false);
  const totalCards=Math.min(unpackAnimState.cards.length,12);
  const totalMs=Math.max(550,350+Math.max(0,totalCards-1)*70+220);
  unpackAnimState.timer=setTimeout(()=>{
    unpackAnimState.timer=null;
    setUnpackAnimComplete(true);
  },totalMs);
}

function skipUnpackAnim(){
  if(unpackAnimState.completed)return;
  startUnpackAnim(false);
}

function replayUnpackAnim(){
  if(!unpackAnimState.cards.length)return;
  startUnpackAnim(true);
}

function enterGame(){
  clearTimeout(unpackAnimState.timer);
  unpackAnimState.timer=null;
  document.getElementById('unpack-overlay').classList.remove('show');
  applyNationBranding(getNationConfig(myNation));
  renderMainScreens();
  // 顯示主畫面
  hideAllScreens();
  document.getElementById('sc-home').classList.add('show');
  document.querySelectorAll('.nav-item').forEach(el=>{
    el.classList.toggle('active',el.getAttribute('onclick')==="goScreen('home')");
  });
  if(typeof syncIosTopChrome==='function')syncIosTopChrome('home');
}

/* ═══ SCREEN NAV ═══ */
function goScreen(id){
  const requestedId=id;
  if(id!=='team'&&pickMode){
    pickMode=null;
    lockedFilterPos=null;
    filterPos='全部';
    swapSelection=null;
    teamPitcherTab='rot';
    const banner=document.getElementById('pick-banner');
    if(banner)banner.classList.remove('show');
  }
  if(requestedId==='scout'){
    recruitTab='scout';
    id='gacha';
  }else if(requestedId==='gacha'){
    recruitTab='packs';
  }
  hideAllScreens();
  document.getElementById('sc-'+id)?.classList.add('show');
  if(typeof syncIosTopChrome==='function')syncIosTopChrome(id);
  if(id==='team')refreshTeamUI({switchTab:'bat'});
  if(id==='match'){
    resetMatchSetupView();
    renderMatchSetup();
  }
  if(id==='home')renderHome();
  if(id==='collection')setCollectionTab('players');
  if(id==='coach')renderCoach();
  if(id==='gacha'){
    renderRewards();
    applyRecruitTab();
    if(recruitTab==='scout')renderScoutScreen();
    else {buildPacks();renderPullHistory();}
  }
  if(id==='settings'){
    if(typeof syncUiThemeControls==='function')syncUiThemeControls(typeof getUiTheme==='function'?getUiTheme():'light');
    updateSettingsStats();
    if(typeof refreshBackendStatus==='function')refreshBackendStatus(false);
  }
  const activeNav=id==='gacha'?'gacha':id;
  document.querySelectorAll('.nav-item').forEach(el=>{
    el.classList.toggle('active',el.getAttribute('onclick')===`goScreen('${activeNav}')`);
  });
}

function goPortfolio(){
  showSaveToast('作品集尚未開放');
}

/* ═══ HOME ═══ */
function buildBannerCrowdDots(startX,endX,baseY,arcDrop,rows,palette){
  const out=[];
  for(let r=0;r<rows;r++){
    const count=26;
    for(let c=0;c<count;c++){
      const t=c/(count-1);
      const x=startX+t*(endX-startX);
      const curve=Math.sin(t*Math.PI)*arcDrop;
      const y=baseY+curve+r*5.2;
      const fill=palette[(c*7+r*3)%palette.length];
      out.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="3.2" height="2.6" rx="0.8" fill="${fill}" opacity="0.82"/>`);
    }
  }
  return out.join('');
}

function buildBannerArtSVG(kind){
  if(kind==='wbc'){
    const dots=buildBannerCrowdDots(14,254,84,15,4,['#bdf469','#93c5fd','#e2e8f0','#4b719e']);
    return `<svg class="bs-art-svg" viewBox="0 0 260 176" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="260" height="176" fill="#192c4d"/>
      <polygon points="78,36 196,176 106,176" fill="#bdf469" opacity="0.09"/>
      <polygon points="228,28 118,176 202,176" fill="#93c5fd" opacity="0.09"/>
      <circle cx="160" cy="64" r="46" fill="#bdf469" opacity="0.22"/>
      <circle cx="160" cy="64" r="24" fill="#bdf469" opacity="0.32"/>
      <g fill="#13223d">
        <rect x="4" y="64" width="24" height="44"/><rect x="30" y="72" width="16" height="36"/>
        <rect x="48" y="60" width="26" height="48"/><rect x="76" y="76" width="18" height="32"/>
        <rect x="96" y="54" width="22" height="54"/><rect x="120" y="68" width="24" height="40"/>
        <rect x="146" y="74" width="20" height="34"/><rect x="168" y="62" width="24" height="46"/>
        <rect x="194" y="70" width="22" height="38"/><rect x="218" y="56" width="26" height="52"/>
        <rect x="246" y="68" width="16" height="40"/>
      </g>
      <g>
        <line x1="88" y1="54" x2="96" y2="100" stroke="#0d1729" stroke-width="4.2"/>
        <g transform="rotate(-7 86 45)">
          <rect x="67" y="34" width="38" height="20" rx="3" fill="#0d1729" stroke="#354b6b" stroke-width="1"/>
          <circle cx="74" cy="40" r="2.1" fill="#bdf469"/><circle cx="80" cy="40" r="2.1" fill="#f4f8ff"/><circle cx="86" cy="40" r="2.1" fill="#bdf469"/><circle cx="92" cy="40" r="2.1" fill="#f4f8ff"/><circle cx="98" cy="40" r="2.1" fill="#bdf469"/>
          <circle cx="74" cy="47" r="2.1" fill="#f4f8ff"/><circle cx="80" cy="47" r="2.1" fill="#bdf469"/><circle cx="86" cy="47" r="2.1" fill="#f4f8ff"/><circle cx="92" cy="47" r="2.1" fill="#bdf469"/><circle cx="98" cy="47" r="2.1" fill="#f4f8ff"/>
        </g>
        <line x1="230" y1="48" x2="218" y2="96" stroke="#0d1729" stroke-width="4.5"/>
        <g transform="rotate(8 232 38)">
          <rect x="208" y="25" width="46" height="24" rx="3.5" fill="#0d1729" stroke="#354b6b" stroke-width="1"/>
          <circle cx="216" cy="32" r="2.4" fill="#f4f8ff"/><circle cx="223" cy="32" r="2.4" fill="#bdf469"/><circle cx="230" cy="32" r="2.4" fill="#f4f8ff"/><circle cx="237" cy="32" r="2.4" fill="#bdf469"/><circle cx="244" cy="32" r="2.4" fill="#f4f8ff"/>
          <circle cx="216" cy="41" r="2.4" fill="#bdf469"/><circle cx="223" cy="41" r="2.4" fill="#f4f8ff"/><circle cx="230" cy="41" r="2.4" fill="#bdf469"/><circle cx="237" cy="41" r="2.4" fill="#f4f8ff"/><circle cx="244" cy="41" r="2.4" fill="#bdf469"/>
        </g>
      </g>
      <path d="M0 72 Q132 108 260 68 L260 124 Q132 152 0 118 Z" fill="#0e1b33"/>
      <path d="M0 74 Q132 110 260 70" fill="none" stroke="#bdf469" stroke-width="2.4" opacity="0.82"/>
      <g>${dots}</g>
      <path d="M0 112 Q132 146 260 108" fill="none" stroke="#bdf469" stroke-width="2.2" opacity="0.6"/>
      <path d="M0 120 Q132 154 260 116 L260 176 L0 176 Z" fill="#1c4a46"/>
      <path d="M0 132 Q132 162 260 128 L260 152 Q132 178 0 154 Z" fill="#235c54"/>
      <ellipse cx="144" cy="182" rx="122" ry="38" fill="#78593f"/>
      <line x1="48" y1="176" x2="216" y2="128" stroke="rgba(244,248,255,0.78)" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`;
  }
  if(kind==='gacha'){
    const dots=buildBannerCrowdDots(20,252,96,12,3,['#bdf469','#93c5fd','#ffffff','#60a5fa']);
    return `<svg class="bs-art-svg" viewBox="0 0 260 176" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="260" height="176" fill="#182a4a"/>
      <polygon points="56,36 184,176 90,176" fill="#bdf469" opacity="0.1"/>
      <polygon points="222,30 102,176 188,176" fill="#93c5fd" opacity="0.11"/>
      <circle cx="152" cy="72" r="54" fill="#24406e"/>
      <g fill="#11203a">
        <rect x="10" y="72" width="26" height="36"/><rect x="40" y="64" width="22" height="44"/>
        <rect x="184" y="66" width="28" height="42"/><rect x="216" y="56" width="32" height="52"/>
      </g>
      <path d="M0 88 Q134 118 260 84 L260 132 Q134 156 0 124 Z" fill="#0e1b33"/>
      <path d="M0 90 Q134 120 260 86" fill="none" stroke="#93c5fd" stroke-width="2.2" opacity="0.72"/>
      <g>${dots}</g>
      <path d="M0 126 Q134 156 260 122 L260 176 L0 176 Z" fill="#1c4a46"/>
      <ellipse cx="152" cy="184" rx="116" ry="34" fill="#70543d"/>
      <g transform="translate(152 78)">
        <g transform="rotate(-18) translate(-34 -24)">
          <rect x="0" y="0" width="42" height="58" rx="6" fill="#2563eb" stroke="#bfdbfe" stroke-width="2.5"/>
          <rect x="5" y="38" width="32" height="14" rx="3" fill="#eff6ff"/>
        </g>
        <g transform="rotate(18) translate(-6 -24)">
          <rect x="0" y="0" width="42" height="58" rx="6" fill="#6d28d9" stroke="#e9d5ff" stroke-width="2.5"/>
          <rect x="5" y="38" width="32" height="14" rx="3" fill="#faf5ff"/>
        </g>
        <g transform="translate(-24 -34)">
          <rect x="0" y="0" width="48" height="66" rx="7" fill="#203d42" stroke="#bdf469" stroke-width="3"/>
          <rect x="5" y="6" width="38" height="36" rx="4" fill="#101a30"/>
          <polygon points="24,13 27,21 35,21 28.5,26 31,34 24,29 17,34 19.5,26 13,21 21,21" fill="#bdf469"/>
          <rect x="5" y="45" width="38" height="15" rx="3" fill="#eef6ff"/>
        </g>
      </g>
      <g fill="#bdf469">
        <polygon points="88,42 90,48 96,50 90,52 88,58 86,52 80,50 86,48"/>
        <polygon points="222,52 224,57 229,59 224,61 222,66 220,61 215,59 220,57"/>
      </g>
    </svg>`;
  }
  const dots=buildBannerCrowdDots(18,252,92,12,3,['#bdf469','#93c5fd','#e2e8f0','#6fa9ff']);
  return `<svg class="bs-art-svg" viewBox="0 0 260 176" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <rect width="260" height="176" fill="#182a45"/>
    <circle cx="164" cy="76" r="52" fill="#234157" opacity="0.72"/>
    <g fill="#122138">
      <rect x="8" y="68" width="24" height="36"/><rect x="36" y="58" width="22" height="46"/>
      <rect x="64" y="72" width="26" height="32"/><rect x="196" y="60" width="24" height="44"/>
      <rect x="224" y="68" width="28" height="36"/>
    </g>
    <path d="M0 84 Q134 114 260 80 L260 128 Q134 154 0 120 Z" fill="#0e1a30"/>
    <path d="M0 86 Q134 116 260 82" fill="none" stroke="#bdf469" stroke-width="2.2" opacity="0.72"/>
    <g>${dots}</g>
    <path d="M0 122 Q134 152 260 118 L260 176 L0 176 Z" fill="#1b4642"/>
    <path d="M0 136 Q134 162 260 132 L260 156 Q134 180 0 158 Z" fill="#235750"/>
    <polygon points="154,126 204,154 154,182 104,154" fill="#203d42" stroke="#bdf469" stroke-width="2.4"/>
    <circle cx="154" cy="154" r="8" fill="#13223d" stroke="#bdf469" stroke-width="2"/>
  </svg>`;
}

function getSeasonBannerSub(){
  const n=getNationConfig(myNation);
  const season=n&&typeof WBC2026!=='undefined'?WBC2026.headline():'';
  if(season)return season;
  return n?`帶領${n.name}征戰世界舞台`:'世界預賽 · 挑戰各國強權';
}
function refreshSeasonBannerSub(){
  const subEl=document.querySelector('#banner-slides .bs-kind-wbc .bs-sub');
  if(subEl)subEl.textContent=getSeasonBannerSub();
}

const BANNERS=[
  {kind:'wbc',panelBg:'#13223d',kicker:'世界棒球經典賽',title:'WBC 2026',sub:null,cta:'前往賽季 →',page:'match',mode:'wbc'},
  {kind:'gacha',panelBg:'#15233f',kicker:'球員招募中心',title:'招募球員',sub:'',cta:'前往招募 →',page:'gacha'},
  {kind:'coach',panelBg:'#17273b',kicker:'球隊教練團',title:'招募教練',sub:'',cta:'前往教練 →',page:'coach'},
];
let curBanner=0,bannerTimer=null;
function buildBanner(){
  const sl=document.getElementById('banner-slides'),dots=document.getElementById('bdots');
  if(!sl||!dots)return;
  sl.innerHTML='';dots.innerHTML='';
  BANNERS.forEach((b,i)=>{
    const subText=b.kind==='wbc'?getSeasonBannerSub():b.sub;
    const s=document.createElement('div');
    s.className=`banner-slide bs-kind-${b.kind}`;
    s.style.setProperty('--bs-panel',b.panelBg);
    s.innerHTML=`
      <div class="bs-art">${buildBannerArtSVG(b.kind)}</div>
      <div class="bs-panel"></div>
      <div class="bs-copy">
        <div class="bs-text-group">
          <div class="bs-kicker">${b.kicker}</div>
          <div class="bs-title">${b.title}</div>
          <div class="bs-sub">${subText}</div>
        </div>
        <div class="bs-footer">
          <span class="bs-cta">${b.cta}</span>
        </div>
      </div>`;
    s.onclick=()=>{goScreen(b.page);if(b.mode)setMatchMode(b.mode);};sl.appendChild(s);
    const d=document.createElement('div');d.className='bdot'+(i===0?' active':'');d.onclick=(e)=>{e.stopPropagation();goBanner(i);};dots.appendChild(d);
  });
  goBanner(curBanner%BANNERS.length);
  if(bannerTimer)clearInterval(bannerTimer);
  bannerTimer=setInterval(()=>goBanner((curBanner+1)%BANNERS.length),4200);
}
function goBanner(i){curBanner=i;const sl=document.getElementById('banner-slides');if(sl)sl.style.transform=`translateX(-${i*100}%)`;document.querySelectorAll('.bdot').forEach((d,j)=>d.classList.toggle('active',j===i));}
/* ── 每日任務定義 ── */
const DAILY_DEF=[
  {i:'cards',n:'今日抽卡',max:3,r:'30 寶石',gems:30},
  {i:'ball',n:'完成一場比賽',max:1,r:'50 寶石',gems:50},
  {i:'coach',n:'裝備一位教練',max:1,r:'20 寶石',gems:20},
];
/* ── 每日狀態（每日重置）── */
/* ═══ COLLECTION ═══ */
function setCollectionStatusFilter(filter){
  collectionStatusFilter=filter;
  closeCollectionDropdown();
  renderCollection();
}
function setCollectionNationFilter(filter){
  collectionNationFilter=filter;
  closeCollectionDropdown();
  renderCollection();
}
function setCollectionRarityFilter(rar){
  collectionRarityFilter=rar;
  closeCollectionDropdown();
  renderCollection();
}
function setCollectionTypeFilter(filter){
  collectionTypeFilter=filter;
  closeCollectionDropdown();
  renderCollection();
}
function closeCollectionDropdown(){
  collectionDropdownOpen=null;
  ['status','nation','type'].forEach(key=>{
    document.getElementById(`collection-${key}-wrap`)?.classList.remove('open');
  });
}
function toggleCollectionDropdown(key){
  if(collectionDropdownOpen===key){closeCollectionPicker();return;}
  closeCollectionDropdown();
  collectionDropdownOpen=key;
  const wrap=document.getElementById(`collection-${key}-wrap`);
  const overlay=document.getElementById('collection-picker-overlay');
  const sheet=overlay?.querySelector('.collection-picker-sheet');
  wrap?.classList.add('open');
  const optionsWrap=document.getElementById('collection-picker-options');
  if(optionsWrap){
    function renderDropdownOptions(options){
      const frag=document.createDocumentFragment();
      options.forEach(option=>{
        const btn=document.createElement('button');
        btn.type='button';
        btn.className='collection-dropdown-opt'+(option.active?' active':'');
        btn.textContent=option.label;
        if(option.children){
          btn.classList.add('has-children');
          btn.onclick=()=>{
            optionsWrap.querySelectorAll('.collection-dropdown-opt').forEach(b=>b.classList.remove('active'));
            btn.classList.add('active');
            // 展開子選項
            let sub=optionsWrap.querySelector('.collection-dropdown-sub');
            if(sub)sub.remove();
            sub=document.createElement('div');
            sub.className='collection-dropdown-sub';
            option.children.forEach(child=>{
              const cbtn=document.createElement('button');
              cbtn.type='button';
              cbtn.className='collection-dropdown-opt sub'+(child.active?' active':'');
              cbtn.textContent=child.label;
              cbtn.onclick=()=>{
                optionsWrap.querySelectorAll('.collection-dropdown-opt').forEach(b=>b.classList.remove('active'));
                btn.classList.add('active');
                cbtn.classList.add('active');
                child.onPick();
              };
              sub.appendChild(cbtn);
            });
            btn.insertAdjacentElement('afterend',sub);
          };
        }else{
          btn.onclick=()=>{
            optionsWrap.querySelectorAll('.collection-dropdown-opt').forEach(b=>b.classList.remove('active'));
            btn.classList.add('active');
            option.onPick();
          };
        }
        frag.appendChild(btn);
      });
      optionsWrap.innerHTML='';
      optionsWrap.appendChild(frag);
      // 若目前篩選值是子選項，自動展開父層
      const cur=collectionTypeFilter;
      if(key==='type'){
        const parent=options.find(o=>o.children?.some(c=>c.id===cur));
        if(parent){
            const allParents=[...optionsWrap.querySelectorAll('.collection-dropdown-opt.has-children')];
          allParents.forEach(pb=>{
            if(pb.textContent===parent.label)pb.click();
          });
        }
      }
    }
    renderDropdownOptions(collectionDropdownOptions[key]||[]);
  }
  if(overlay&&sheet&&wrap){
    const appRect=(document.querySelector('.app')||overlay).getBoundingClientRect();
    const wrapRect=wrap.getBoundingClientRect();
    const btnRect=wrap.querySelector('.collection-select-btn')?.getBoundingClientRect()||wrapRect;
    const desiredLeft=Math.min(Math.max(12,wrapRect.left-appRect.left),Math.max(12,appRect.width-240));
    const desiredTop=btnRect.bottom-appRect.top+4;
    sheet.style.left=`${desiredLeft}px`;
    sheet.style.top=`${desiredTop}px`;
  }
  overlay?.classList.add('show');
}
function closeCollectionPicker(e){
  if(e&&e.target&&e.target!==e.currentTarget)return;
  document.getElementById('collection-picker-overlay')?.classList.remove('show');
  closeCollectionDropdown();
}
// 升到等級上限、碎片也夠的球員。只有這時才需要玩家處理，所以收藏頁平時不顯示碎片。
function canBreakNow(card){
  const cost=breakthroughCost(card);
  return cardGrowth(card).needsBreak&&cost!==null&&shardCount(card.rar)>=cost;
}
let collectionBreakOnly=false;
function toggleBreakFilter(){
  collectionBreakOnly=!collectionBreakOnly;
  renderCollection({fromTop:true});
}
function renderBreakChip(count){
  const chip=document.getElementById('break-chip');
  if(!chip)return;
  chip.hidden=!count;
  chip.textContent=collectionBreakOnly?'顯示全部':'可突破 '+count;
  chip.setAttribute('aria-pressed',String(collectionBreakOnly));
}

// 收藏頁分批畫卡：先畫第一批，捲到接近底部再補。重畫時保留已展開的張數，才不會跳掉捲動位置。
const COLLECTION_BATCH=60;
let collectionShown=COLLECTION_BATCH;
let collectionViewKey='';
let collectionObserver=null;
function renderCollection({fromTop=false}={}){
  collectionObserver?.disconnect();
  collectionObserver=null;
  // 收藏頁沒開著就不畫；goScreen('collection') 進頁時會重畫。
  if(!document.getElementById('sc-collection')?.classList.contains('show'))return;
  const viewKey=[collectionStatusFilter,collectionNationFilter,collectionTypeFilter,collectionRarityFilter,collectionBreakOnly].join('|');
  if(fromTop||viewKey!==collectionViewKey)collectionShown=COLLECTION_BATCH;
  collectionViewKey=viewKey;
  const nation=getNationConfig(myNation);
  const myFlag=nation?.flag||null;
  const allUnique=Array.from(new Map(ALL_PLAYERS.filter(Boolean).map(p=>[getPlayerKey(p),p])).values());
  const ownedUnique=Array.from(new Map(collection.filter(Boolean).map(p=>[getPlayerKey(p),p])).values());
  const ownedById=new Map(ownedUnique.map(p=>[getPlayerKey(p),p]));
  const breakable=new Set(ownedUnique.filter(canBreakNow));
  if(!breakable.size)collectionBreakOnly=false;
  renderBreakChip(breakable.size);
  const hitters=ownedUnique.filter(p=>!isPitcherPlayer(p));
  const pitchers=ownedUnique.filter(p=>isPitcherPlayer(p));
  const ownNation=myFlag?ownedUnique.filter(p=>p.nat===myFlag):[];
  const nationFlags=[...new Set(allUnique.map(p=>p.nat).filter(Boolean))];
  const orderedFlags=[
    ...NATIONS.map(n=>n.flag).filter(f=>nationFlags.includes(f)),
    ...nationFlags.filter(f=>!NATIONS.some(n=>n.flag===f)).sort(),
  ];
  const allProgressLabelEl=document.getElementById('collection-all-progress-label');
  const allProgressPctEl=document.getElementById('collection-all-progress-pct');
  const allProgressFillEl=document.getElementById('collection-all-progress-fill');
  const nationProgressLabelEl=document.getElementById('collection-nation-progress-label');
  const nationProgressPctEl=document.getElementById('collection-nation-progress-pct');
  const nationProgressFillEl=document.getElementById('collection-nation-progress-fill');
  const allPct=allUnique.length?Math.min(100,Math.round(ownedUnique.length/allUnique.length*100)):0;
  const nationTotal=myFlag?allUnique.filter(p=>p.nat===myFlag).length:0;
  const nationPct=nationTotal?Math.min(100,Math.round(ownNation.length/nationTotal*100)):0;
  if(allProgressLabelEl)allProgressLabelEl.textContent=`全部 ${ownedUnique.length} / ${allUnique.length}`;
  if(allProgressPctEl)allProgressPctEl.textContent=`${allPct}%`;
  if(allProgressFillEl)allProgressFillEl.style.width=`${allPct}%`;
  if(nationProgressLabelEl)nationProgressLabelEl.textContent=`本國 ${ownNation.length} / ${nationTotal}`;
  if(nationProgressPctEl)nationProgressPctEl.textContent=`${nationPct}%`;
  if(nationProgressFillEl)nationProgressFillEl.style.width=`${nationPct}%`;
  const statusOptions=[
    {id:'all',label:'收藏'},{id:'owned',label:'已收藏'},{id:'unowned',label:'未收藏'},
  ];
  const nationOptions=[{id:'all',label:'國家'},...orderedFlags.map(flag=>{
    const nat=NATIONS.find(n=>n.flag===flag);
    return {id:flag,label:`${nat?.name||flag}`};
  })];
  const typeOptions=[
    {id:'all',label:'類型'},
    {id:'hitters',label:'野手',children:[
      {id:'C',label:'C'},
      {id:'1B',label:'1B'},
      {id:'2B',label:'2B'},
      {id:'3B',label:'3B'},
      {id:'SS',label:'SS'},
      {id:'LF',label:'LF'},
      {id:'CF',label:'CF'},
      {id:'RF',label:'RF'},
      {id:'OF',label:'OF'},
      {id:'DH',label:'DH'},
    ]},
    {id:'pitchers',label:'投手',children:[
      {id:'SP',label:'SP'},
      {id:'RP',label:'RP'},
      {id:'CP',label:'CP'},
    ]},
  ];
  const statusLabel=document.getElementById('collection-status-label');
  const nationLabel=document.getElementById('collection-nation-label');
  const typeLabel=document.getElementById('collection-type-label');
  const rarityLabel=document.getElementById('collection-rarity-label');
  const rarityOptions=[
    {id:'all',label:'等級'},
    {id:'h',label:'HERO'},{id:'l',label:'LEGEND'},{id:'r',label:'RARE'},{id:'c',label:'COM'},{id:'x',label:'RETRO'},
  ];
  if(statusLabel)statusLabel.textContent=statusOptions.find(o=>o.id===collectionStatusFilter)?.label||'收藏';
  if(nationLabel)nationLabel.textContent=nationOptions.find(o=>o.id===collectionNationFilter)?.label||'國家';
  if(typeLabel){const _tf=typeOptions.find(o=>o.id===collectionTypeFilter)||typeOptions.flatMap(o=>o.children||[]).find(c=>c.id===collectionTypeFilter);typeLabel.textContent=_tf?.label||'類型';}
  if(rarityLabel)rarityLabel.textContent=rarityOptions.find(o=>o.id===collectionRarityFilter)?.label||'等級';
  document.getElementById('collection-status-wrap')?.classList.toggle('active',collectionStatusFilter!=='all');
  document.getElementById('collection-nation-wrap')?.classList.toggle('active',collectionNationFilter!=='all');
  document.getElementById('collection-type-wrap')?.classList.toggle('active',collectionTypeFilter!=='all');
  document.getElementById('collection-rarity-wrap')?.classList.toggle('active',collectionRarityFilter!=='all');
  collectionDropdownOptions.status=statusOptions.map(o=>({...o,active:collectionStatusFilter===o.id,onPick:()=>setCollectionStatusFilter(o.id)}));
  collectionDropdownOptions.nation=nationOptions.map(o=>({...o,active:collectionNationFilter===o.id,onPick:()=>setCollectionNationFilter(o.id)}));
  collectionDropdownOptions.type=typeOptions.map(o=>({
    ...o,
    active:collectionTypeFilter===o.id,
    onPick:()=>setCollectionTypeFilter(o.id),
    children:o.children?.map(c=>({...c,active:collectionTypeFilter===c.id,onPick:()=>setCollectionTypeFilter(c.id)})),
  }));
  collectionDropdownOptions.rarity=rarityOptions.map(o=>({...o,active:collectionRarityFilter===o.id,onPick:()=>setCollectionRarityFilter(o.id)}));
  let list=allUnique.map(p=>ownedById.get(getPlayerKey(p))||p);
  if(collectionNationFilter!=='all')list=list.filter(p=>p.nat===collectionNationFilter);
  if(collectionStatusFilter==='owned')list=list.filter(p=>ownedById.has(getPlayerKey(p)));
  if(collectionStatusFilter==='unowned')list=list.filter(p=>!ownedById.has(getPlayerKey(p)));
  if(collectionTypeFilter==='hitters')list=list.filter(p=>!isPitcherPlayer(p));
  else if(collectionTypeFilter==='DH')list=list.filter(p=>hasPos(p,'DH'));
  else if(['C','1B','2B','3B','SS','LF','CF','RF','OF'].includes(collectionTypeFilter))
    list=list.filter(p=>!isPitcherPlayer(p)&&hasPos(p,collectionTypeFilter));
  else if(collectionTypeFilter==='pitchers')list=list.filter(p=>isPitcherPlayer(p));
  else if(collectionTypeFilter==='SP')list=list.filter(p=>hasPos(p,'SP')||(!hasPos(p,'RP')&&!hasPos(p,'CP')&&p.pit));
  else if(collectionTypeFilter==='RP')list=list.filter(p=>hasPos(p,'RP'));
  else if(collectionTypeFilter==='CP')list=list.filter(p=>hasPos(p,'CP'));
  if(collectionRarityFilter!=='all')list=list.filter(p=>p.rar===collectionRarityFilter);
  if(collectionBreakOnly)list=[...breakable]; // 不受其他篩選影響，數量才會和按鈕一致
  list.sort((a,b)=>
    (ownedById.has(getPlayerKey(b))?1:0)-(ownedById.has(getPlayerKey(a))?1:0)||
    b.ovr-a.ovr||cleanName(a.name).localeCompare(cleanName(b.name),'zh-Hant')
  );
  const grid=document.getElementById('collection-grid');
  if(!grid)return;
  if(!list.length){
    grid.innerHTML=`<div class="collection-empty" style="grid-column:1/-1">沒有符合的球員</div>`;
    return;
  }
  const buildCard=p=>{
    const rs=RAR[p.rar]||RAR.c;
    const isOwned=ownedById.has(getPlayerKey(p));
    const card=document.createElement('div');
    card.className=`collection-card rar-${p.rar||'c'}`+(isOwned?'':' unowned');
    card.style.cssText=`--card-bd:${rs.bd};--card-stage:${rs.stage};--card-accent:${rs.dk||rs.c};--card-pill-bg:${rs.pillBg||rs.bg};--card-pill-c:${rs.pillC||rs.c};border:2px solid ${rs.bd}`;
    const isXc=p.rar==='x';
    const lastName=p.en?String(p.en).trim().split(/\s+/).slice(-1)[0]:'';
    card.innerHTML=`
      <div class="collection-card-body">
        <div class="cc-stage-top">
          <span class="cc-year-pill">${cardSeasonLabel(p)}</span>
          <span class="cc-rar-tag">${isXc?'RETRO':rs.lbl}</span>
        </div>
        ${buildPlayerPortraitHTML(p,{className:'cc-fig'})}
        ${breakable.has(p)?'<span class="cc-break">可突破</span>':''}
      </div>
      <div class="collection-card-foot">
        <div class="cc-name-row">
          <div class="collection-card-name">${flagIcon(p.nat,{width:13})} ${cleanName(p.name)}</div>
          <span class="cc-ovr-num" style="color:${rs.dk||rs.c}">${p.ovr}</span>
        </div>
        <div class="cc-sub-row">
          <span class="collection-card-meta"><span class="card-dot" style="background:${rs.bd}"></span>${posStr(p)}</span>
          <span class="cc-en-last">${lastName}</span>
        </div>
      </div>`;
    card.onclick=()=>showDetail(p,null,breakable.has(p)?'tab-growth':'tab-base');
    return card;
  };
  const canObserve=typeof IntersectionObserver==='function';
  let shown=canObserve?Math.min(collectionShown,list.length):list.length;
  grid.replaceChildren(...list.slice(0,shown).map(buildCard));
  if(shown>=list.length)return;
  const more=document.createElement('div');
  more.className='collection-more';
  more.setAttribute('aria-hidden','true');
  grid.appendChild(more);
  const observer=collectionObserver=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    more.before(...list.slice(shown,shown+COLLECTION_BATCH).map(buildCard));
    shown=collectionShown=Math.min(shown+COLLECTION_BATCH,list.length);
    observer.unobserve(more);
    if(shown>=list.length){observer.disconnect();more.remove();}
    else observer.observe(more); // 重新觀察，補完一批仍在畫面附近時會接著補
  },{root:grid.closest('.scroll'),rootMargin:'900px 0px'});
  observer.observe(more);
}

/* ═══ GACHA ═══ */
function updateGemDisp(){['gem-home','gem-gacha','gem-disp','gem-scout'].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent=gems.toLocaleString();});}
function applyRecruitTab(){
  const packsPage=document.getElementById('recruit-page-packs');
  const scoutPage=document.getElementById('recruit-page-scout');
  if(packsPage){
    const active=recruitTab==='packs';
    packsPage.classList.toggle('show',active);
    packsPage.hidden=!active;
  }
  if(scoutPage){
    const active=recruitTab==='scout';
    scoutPage.classList.toggle('show',active);
    scoutPage.hidden=!active;
  }
  document.querySelectorAll('[data-recruit-tab]').forEach(tab=>{
    const active=tab.dataset.recruitTab===recruitTab;
    tab.classList.toggle('active',active);
    tab.setAttribute('aria-selected',String(active));
    tab.tabIndex=active?0:-1;
  });
}
function switchRecruitTab(tab){
  recruitTab=tab;
  applyRecruitTab();
  if(tab==='scout')renderScoutScreen();
  else {buildPacks();renderPullHistory();}
}
function handleRecruitTabKey(event){
  const tabs=Array.from(document.querySelectorAll('[data-recruit-tab]'));
  const current=tabs.indexOf(event.currentTarget);
  if(current<0)return;
  let next=current;
  if(event.key==='ArrowRight')next=(current+1)%tabs.length;
  else if(event.key==='ArrowLeft')next=(current-1+tabs.length)%tabs.length;
  else if(event.key==='Home')next=0;
  else if(event.key==='End')next=tabs.length-1;
  else return;
  event.preventDefault();
  const target=tabs[next];
  target.focus();
  switchRecruitTab(target.dataset.recruitTab);
}
function buildPacks(){
  const g=document.getElementById('pack-grid');if(!g)return;g.innerHTML='';
  const frag=document.createDocumentFragment();
  PACKS.forEach(p=>{
    const selected=p.id===selPack;
    const c=document.createElement('button');c.type='button';c.className='pack-card'+(selected?' selected':'');c.dataset.packId=p.id;
    c.setAttribute('aria-label',`選擇${p.name}卡包`);c.setAttribute('aria-pressed',String(selected));
    const upHtml=p.up?`<div style="display:flex;align-items:center;gap:4px;margin-top:5px"><span class="up-badge">UP</span><span style="font-size:12px;color:var(--color-text-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${p.up.name}</span></div>`:'';
    const rarHtml=p.rates.x?`<span class="rate-tag rate-retro">RETRO ${p.rates.x}%</span>`:'';
    const packArtHtml=typeof packCoverSVG==='function'?packCoverSVG(p.id):uiIconFromToken(p.emoji);
    c.innerHTML=`<div class="pack-top">${packArtHtml}${p.id==='std'?`<span class="pack-free"${rewardState().daily.free?' hidden':''}>免費</span>`:''}</div><div class="pack-info"><div class="pack-name">${p.name}</div><div class="pack-rates"><span class="rate-tag rate-hero">HERO ${p.rates.h}%</span><span class="rate-tag rate-leg">LEG ${p.rates.l}%</span>${rarHtml}</div>${upHtml}<div style="font-size:12px;color:var(--color-text-tertiary);margin-top:4px">天井 ${p.pity}抽 · 軟保底 ${p.softPity}抽</div></div>`;
    c.onclick=()=>{openPullChoice(p.id);};frag.appendChild(c);
  });
  g.appendChild(frag);
  updatePityUI();renderUPInfo();
}
function _packHeaderBg(hex){
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return `linear-gradient(160deg,rgba(${r},${g},${b},.45) 0%,#0a0a10 80%)`;
}
function openPullChoice(packId){
  selPack=packId;
  const pack=PACKS.find(p=>p.id===packId);if(!pack)return;
  document.querySelectorAll('.pack-card').forEach(card=>{
    const selected=card.dataset.packId===packId;
    card.classList.toggle('selected',selected);
    card.setAttribute('aria-pressed',String(selected));
  });
  renderUPInfo();
  const header=document.getElementById('pcb-header');
  const body=document.getElementById('pcb-body');
  header.style.background=_packHeaderBg(pack.color);
  header.innerHTML=`<div class="pcb-pack-art" style="font-size:52px;margin-bottom:8px;color:#fff">${typeof packCoverSVG==='function'?packCoverSVG(pack.id):uiIconFromToken(pack.emoji)}</div><div style="font-family:'Bebas Neue','Noto Sans TC',sans-serif;font-size:22px;font-weight:900;color:#fff;letter-spacing:.04em;margin-top:10px;text-shadow:0 1px 8px rgba(0,0,0,.6)">${pack.name}</div>`;
  const cur=packPity[packId]||0;
  const pct=Math.min(100,Math.round(cur/pack.pity*100));
  const upHtml=pack.up?`<div style="display:flex;align-items:center;gap:6px;padding:8px 12px;background:var(--hm-rew-bg);border-radius:8px;border:1px solid var(--hm-rew-bd);margin-bottom:10px"><span class="up-badge">UP</span><span style="font-size:12.5px;font-weight:700;color:var(--color-text-primary);flex:1">${pack.up.name}</span><span style="font-size:12px;font-weight:700;color:var(--hm-title-accent)">同稀有度中 ${pack.up.upBonus}%</span></div>`:'';
  body.innerHTML=`<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px"><span class="rate-tag rate-hero">HERO ${pack.rates.h}%</span><span class="rate-tag rate-leg">LEG ${pack.rates.l}%</span><span class="rate-tag rate-rare">RARE ${pack.rates.r}%</span>${pack.rates.x?`<span class="rate-tag rate-retro">RETRO ${pack.rates.x}%</span>`:''}</div>${upHtml}<div><div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:var(--color-text-secondary);margin-bottom:5px"><span>天井進度 ${cur} / ${pack.pity}</span><span>${cur>=pack.softPity?`${uiIcon('alert',{className:'warning-icon'})} 軟保底中`:'軟保底 '+pack.softPity+' 抽後'}</span></div><div style="height:6px;background:var(--hm-track);border-radius:999px;overflow:hidden"><div style="height:100%;width:${pct}%;background:${cur>=pack.softPity?'linear-gradient(90deg,#f06070,#f5ca52)':'linear-gradient(90deg,var(--hm-fill-own),var(--hm-accent))'};border-radius:999px"></div></div></div>`;
  // 今天還能免費抽：用免費抽取代 300 寶石的單抽
  const free=packId==='std'&&!rewardState().daily.free;
  document.getElementById('pcb-free').hidden=!free;
  document.getElementById('pcb-single').hidden=free;
  document.getElementById('pcb-ten').classList.toggle('plain',free);
  document.getElementById('pull-choice-overlay').classList.add('show');
  updatePityUI();
}
function closePullChoice(){document.getElementById('pull-choice-overlay').classList.remove('show');}
function closePullChoiceBg(e){if(e.target===document.getElementById('pull-choice-overlay'))closePullChoice();}

function updatePityUI(){
  const pack=PACKS.find(p=>p.id===selPack);if(!pack)return;
  const cur=packPity[selPack]||0;
  const pct=Math.min(100,Math.round(cur/pack.pity*100));
  const remaining=pack.pity-cur;
  const inSoft=cur>=pack.softPity;
  const pityLabel=pack.id==='retro'?'RETRO':'HERO';
  const fi=document.getElementById('pity-fi');
  if(fi){fi.style.width=pct+'%';fi.style.background=inSoft?'linear-gradient(90deg,#f06070,#f5ca52)':'linear-gradient(90deg,var(--hm-fill-own),var(--hm-accent))';}
  const ct=document.getElementById('pity-count-txt');if(ct){ct.textContent=cur;ct.style.color=inSoft?'var(--ink-up)':'var(--hm-title-accent)';}
  const mx=document.getElementById('pity-max-txt');if(mx)mx.textContent='/ '+pack.pity;
  const rm=document.getElementById('pity-remaining-txt');
  if(rm)rm.innerHTML=inSoft?`${uiIcon('alert',{className:'warning-icon'})} 軟保底中！每抽+${pack.softStep}% ${pityLabel}（距天井 ${remaining} 抽）`:`距天井 ${remaining} 抽・${pack.softPity-cur>0?pack.softPity-cur+'抽後軟保底':'已在軟保底'}`;
  updateGemDisp();
}
function renderUPInfo(){
  const pack=PACKS.find(p=>p.id===selPack);
  const row=document.getElementById('up-info-row');if(!row)return;
  if(pack&&pack.up)row.innerHTML=`<span class="up-badge">UP</span> <span style="font-size:12px;color:var(--color-text-secondary);margin-left:4px">${pack.up.name}</span><span style="font-size:12px;color:var(--color-text-tertiary);margin-left:6px">同稀有度中 ${pack.up.upBonus}% 為UP</span>`;
  else row.innerHTML=`<span class="icon-label" style="font-size:13px;color:var(--color-text-secondary)">${uiIcon('gem',{className:'currency-icon'})}單抽 300 · 十連 2700</span>`;
}
// 重複卡：該卡 +1 星（最高 ★5）並得 1 個同稀有度碎片；已滿星改發寶石。
// 回傳 undo，存檔失敗時把星級與碎片一起還原。
const DUP_GEM_COMPENSATION={h:150,l:100,r:50,x:100,c:20};
function addFinalPullsToCollection(cards){
  const owned=new Map(collection.map(card=>[getPlayerKey(card),card]));
  const starsBefore=new Map();
  const shardsBefore={...(GameState.shards||{})};
  const size=collection.length;
  GameState.shards=sanitizeShards(GameState.shards);
  const results=cards.map(card=>{
    const key=getPlayerKey(card);
    const mine=owned.get(key);
    if(!mine){
      owned.set(key,card);
      collection.push(card);
      return {...card,_isDup:false};
    }
    if(!starsBefore.has(mine))starsBefore.set(mine,mine.stars);
    const stars=cardStars(mine);
    const rar=SHARD_RARITIES.includes(card.rar)?card.rar:'c';
    GameState.shards[rar]=shardCount(rar)+1;
    if(stars<BREAKTHROUGH.maxStars){
      mine.stars=stars+1;
      return {...card,_isDup:true,_starUp:mine.stars,_shard:rar};
    }
    return {...card,_isDup:true,_shard:rar,_gemComp:DUP_GEM_COMPENSATION[card.rar]||20};
  });
  results.undo=()=>{
    collection.length=size;
    for(const [card,stars] of starsBefore){
      if(stars===undefined)delete card.stars;else card.stars=stars;
    }
    GameState.shards=shardsBefore;
  };
  return results;
}
function describeDupResults(results){
  const starUps=results.filter(r=>r._starUp).length;
  const shards=results.filter(r=>r._shard).length;
  const gemsBack=results.reduce((sum,r)=>sum+(r._gemComp||0),0);
  const parts=[];
  if(starUps)parts.push(starUps+' 張突破 ★+1');
  if(shards)parts.push('碎片 +'+shards);
  if(gemsBack)parts.push('滿星補償 +'+gemsBack+' 寶石');
  return {text:parts.length?'重複卡：'+parts.join(' · '):'',gemsBack};
}
function addToHistory(cards){
  cards.forEach(c=>{const rs=RAR[c.rar]||RAR.r;pullHistory.unshift({name:cleanName(c.name),nat:c.nat,av:c.av,rar:c.rar,rarlbl:rs.lbl,rarc:rs.c,rarbg:rs.bg});});
  if(pullHistory.length>100)pullHistory=pullHistory.slice(0,100);
}
function renderPullHistory(){
  const wrap=document.getElementById('pull-history-wrap');
  const list=document.getElementById('ph-list');
  if(!pullHistory.length){if(wrap)wrap.style.display='none';return;}
  if(wrap)wrap.style.display='block';
  const heroCount=pullHistory.filter(h=>h.rar==='h').length;
  const retroCount=pullHistory.filter(h=>h.rar==='x').length;
  const legCount=pullHistory.filter(h=>h.rar==='l').length;
  const ph=document.getElementById('ph-stats');if(ph)ph.textContent=`共${pullHistory.length}抽 HERO×${heroCount}${retroCount?' RETRO×'+retroCount:''} LEG×${legCount}`;
  const frag=document.createDocumentFragment();
  pullHistory.slice(0,50).forEach((h,i)=>{
    const item=document.createElement('div');item.className='ph-item';
    if(h.rar==='h'||h.rar==='x')item.style.background=RAR[h.rar].bg;
    item.style.borderLeft=`3px solid ${RAR[h.rar]?.bd||h.rarc}`;
    item.innerHTML=`<span class="ph-num">${pullHistory.length-i}</span><span class="ph-name" style="color:${h.rarc}">${flagIcon(h.nat,{width:14})} ${h.name}</span><span class="ph-rar" style="background:${h.rarbg};color:${h.rarc};border:1px solid ${RAR[h.rar]?.bd||h.rarc}">${h.rarlbl}</span>`;
    frag.appendChild(item);
  });
  if(list){list.innerHTML='';list.appendChild(frag);}
}
function drawDailyCard(){
  doPull(1,true);
}
function doPull(n,free=false){
  if(!myNation||![1,10].includes(n)||_pullOverlay.classList.contains('show'))return;
  const rewards=rewardState();
  if(free&&(n!==1||rewards.daily.free)){renderRewards();return;}
  const cost=free?0:n===1?300:2700;
  if(gems<cost){showSaveToast('寶石不足！');return;}
  const id=free?'std':selPack;
  const pack=PACKS.find(p=>p.id===id);if(!pack)return;
  const drawResult=GachaEngine.draw({pack,players:ALL_PLAYERS,count:n,pity:packPity[id]||0,rng:Math.random});
  const before={gems,pity:packPity[id],size:collection.length,history:pullHistory.slice(),rewards:cloneSaveValue(rewards)};
  packPity[id]=drawResult.pity;
  const results=addFinalPullsToCollection(drawResult.cards);
  const dupSummary=describeDupResults(results);
  gems+=dupSummary.gemsBack-cost;
  if(free)rewards.daily.free=true;
  rewards.daily.pull=Math.min(3,rewards.daily.pull+n);
  rewards.weekly.pull+=n;
  addToHistory(results);
  if(!saveToSlot(AUTO_SLOT)){
    gems=before.gems;
    packPity[id]=before.pity;
    results.undo();
    pullHistory=before.history;
    GameState.rewards=before.rewards;
    syncToState();
    showSaveToast('存檔失敗，本次抽卡已取消');
    return;
  }
  if(dupSummary.text)setTimeout(()=>showSaveToast(dupSummary.text),400);
  if(free){
    addActivity('cards','每日免費抽',cleanName(results[0].name));
    renderHome();
  }else renderRewards();
  updatePityUI();
  renderPullHistory();
  if(n===1)showSinglePullAnim(results[0]);
  else showTenPullAnim(results);
}
function buildCardElement(card,large=false){
  const rs=RAR[card.rar]||RAR.r;
  const isH=card.rar==='h';const isX=card.rar==='x';const isL=card.rar==='l';
  const wrap=document.createElement('div');
  wrap.style.position='relative';
  if(large)wrap.style.width='180px';
  if(isH||isX){const gl=document.createElement('div');gl.className='hero-star-burst';wrap.appendChild(gl);for(let i=0;i<8;i++){const ray=document.createElement('div');ray.className='beam-ray';ray.style.transform=`rotate(${i*45}deg)`;wrap.appendChild(ray);}}
  else if(isL){const gl=document.createElement('div');gl.className='legend-glow-wrap';wrap.appendChild(gl);}
  const ce=document.createElement('div');
  ce.className=`pull-card ${large?'is-large':'is-compact'} rar-${card.rar||'r'}`;
  const boxShadow=isH?`0 0 ${large?26:12}px rgba(212,160,23,.52)`:isL?`0 0 ${large?22:10}px rgba(138,80,216,.46)`:isX?`0 0 ${large?18:8}px rgba(168,100,45,.36)`:`0 8px 20px rgba(0,0,0,.22)`;
  ce.style.cssText=`--card-bd:${rs.bd};--card-stage:${rs.stage};--card-accent:${rs.dk||rs.c};--card-pill-bg:${rs.pillBg||rs.bg};--card-pill-c:${rs.pillC||rs.c};border:${large?2:1.5}px solid ${rs.bd};box-shadow:${boxShadow}`;
  const dn=cleanName(card.name);
  const lastName=card.en?String(card.en).trim().split(/\s+/).slice(-1)[0]:'';
  const fresh=card._isDup===false?'<span class="pull-new">新</span>':''; // 第一次拿到的球員
  const ovr=`<span class="pull-card-ovr" style="color:${rs.dk||rs.c}">${card.ovr}</span>`;
  ce.innerHTML=`
    <div class="pull-card-stage">
      <div class="pull-card-top">
        ${large?`<span class="pull-year-pill">${cardSeasonLabel(card)}</span>`:''}${fresh||(large?'':'<span></span>')}
        <span class="pull-rar-pill">${isX?'RETRO':rs.lbl}</span>
      </div>
      ${large?'':`<span class="pull-card-flag">${flagIcon(card.nat,{width:15})}</span>`}
      ${buildPlayerPortraitHTML(card,{className:large?'pull-fig-lg':'pull-fig-sm',compact:!large})}
    </div>
    <div class="pull-card-foot">
      ${large?`<div class="pull-card-r1"><div class="pull-card-name">${flagIcon(card.nat,{width:15})} ${dn}</div>${ovr}</div>`:`<div class="pull-card-name${/[^\s\u4e00-\u9fff-]{10}/.test(dn)?' long':''}">${dn}</div>`}
      <div class="pull-card-r2">
        <span class="pull-card-pos">${large?`<span class="card-dot" style="background:${rs.bd}"></span>${posStr(card)}`:posArr(card)[0]+(card.year?" '"+String(card.year).slice(-2):'')}</span>
        ${large?`<span class="pull-card-en">${lastName}</span>`:ovr}
      </div>
    </div>`;
  ce.onclick=()=>{closePullAnim();showDetail(card);};
  wrap.appendChild(ce);return wrap;
}
function showSinglePullAnim(card){
  const overlay=_pullOverlay;
  const stage=_pullSingle;
  _pullTen.style.display='none';stage.style.display='flex';stage.innerHTML='';
  const rs=RAR[card.rar]||RAR.r;
  const isH=card.rar==='h';const isX=card.rar==='x';const isL=card.rar==='l';
  overlay.style.background=isH||isX?'radial-gradient(circle at 50% 40%,rgba(248,208,80,.3),rgba(7,6,10,.96) 70%),#07060a':isL?'radial-gradient(circle at 50% 40%,rgba(154,96,232,.28),rgba(7,6,10,.96) 70%),#07060a':'radial-gradient(circle at 50% 40%,rgba(36,48,88,.65),rgba(7,6,10,.98) 70%),#07060a';
  const inner=document.createElement('div');inner.style.cssText='animation:cardReveal .6s cubic-bezier(.25,.46,.45,.94) forwards';
  inner.appendChild(buildCardElement(card,true));stage.appendChild(inner);
  const tag=document.createElement('div');
  tag.style.cssText=`font-family:'Bebas Neue',cursive;font-size:${isH||isX?28:isL?22:16}px;color:${rs.c};letter-spacing:.1em;margin-top:16px;text-shadow:0 0 20px ${rs.c}`;
  tag.innerHTML=isH?'★ HERO ★':isX?`${uiIcon('camera')} 傳奇 ${uiIcon('camera')}`:isL?'✦ LEGEND ✦':rs.lbl;
  stage.appendChild(tag);
  const nm=document.createElement('div');nm.style.cssText='font-size:16px;font-weight:700;color:white;margin-top:6px';nm.textContent=cleanName(card.name)+(card.year?' ['+card.year+']':'');stage.appendChild(nm);
  const btn=document.createElement('button');btn.className='pull-close-btn';btn.style.marginTop='24px';btn.textContent='確認';btn.onclick=closePullAnim;stage.appendChild(btn);
  overlay.classList.add('show');
}
function showTenPullAnim(cards){
  const overlay=_pullOverlay;
  const stage=_pullTen;
  _pullSingle.style.display='none';stage.style.display='flex';stage.innerHTML='';
  // HERO、RETRO 分開算；整體配色看這次最好的一種
  const count=rar=>cards.filter(c=>c.rar===rar).length;
  const top=[['h','248,208,80','#f8d050'],['x','214,140,74','#eab07a'],['l','154,96,232','#cc88ff']].find(([rar])=>count(rar));
  const rgb=top?.[1],color=top?.[2]||'white';
  overlay.style.background=top?`radial-gradient(circle at 50% 30%,rgba(${rgb},.25),rgba(7,6,10,.96) 70%),#07060a`:'#07060a';
  const found=(top?.[0]==='l'?['l']:['h','x']).filter(count);
  const title=document.createElement('div');title.className='pull-ten-title';
  title.innerHTML=top?`${uiIcon('sparkle')} ${found.map(rar=>`${RAR[rar].lbl} × ${count(rar)}`).join('　')}`:'10連抽結果';
  title.style.color=color;stage.appendChild(title);
  const grid=document.createElement('div');grid.className='pull-ten-grid';
  const frag=document.createDocumentFragment();
  cards.forEach((card,i)=>{const o=buildCardElement(card,false);o.style.animationDelay=`${i*0.07}s`;o.classList.add('pull-ten-card');frag.appendChild(o);});
  grid.appendChild(frag);stage.appendChild(grid);
  if(top){
    const b=document.createElement('div');b.className='ten-result-banner';
    b.style.cssText=`background:rgba(${rgb},.12);color:${color};border:.5px solid rgba(${rgb},.3)`;
    b.textContent='獲得 '+found.map(rar=>`${count(rar)} 張 ${RAR[rar].lbl}`).join('、')+'！';
    stage.appendChild(b);
  }
  const btn=document.createElement('button');btn.className='pull-close-btn';btn.textContent='確認收下';btn.onclick=closePullAnim;stage.appendChild(btn);
  overlay.classList.add('show');
}
function closePullAnim(){
  _pullOverlay.classList.remove('show');
  _pullSingle.innerHTML='';_pullSingle.style.display='flex';
  _pullTen.innerHTML='';_pullTen.style.display='none';
}
/* ═══ TEAM ═══ */
const BAT=['1','2','3','4','5','6','7','8','9'];
const ROT=['SP 1','SP 2','SP 3','SP 4','SP 5'];
const MAX_RESERVE_SLOTS=16;
function getBenchSlotCount(){return Math.max(1,Math.min(16,benchSlots||7));}
function getBullpenSlotCount(){return Math.max(1,Math.min(16,bullpenSlots||9));}
function getBenchLabels(){return Array.from({length:getBenchSlotCount()},(_,i)=>`B${i+1}`);}
function getCloserIndex(){return getBullpenSlotCount()-1;}
function getBullpenLabels(){return Array.from({length:getBullpenSlotCount()},(_,i)=>i===getCloserIndex()?'CP':'RP');}
function getActiveBench(){return (bench||[]).slice(0,getBenchSlotCount());}
function getActiveBullpen(){return (bullpen||[]).slice(0,getBullpenSlotCount());}
function findFirstEmptySlot(arr,count,skipIdx=-1){
  for(let i=0;i<count;i++){
    if(i===skipIdx)continue;
    if(!arr[i])return i;
  }
  return -1;
}
function getAssignedSlotPos(type,idx){
  if(type==='lineup'||type==='defense')return DEF_POS[idx]||null;
  if(type==='bench')return null;
  if(type==='rotation')return 'SP';
  if(type==='bullpen')return idx===getCloserIndex()?'CP':'RP';
  return null;
}
function canCoverPosition(player,slotPos){
  if(!player||!slotPos)return false;
  if(slotPos==='DH')return !isPitcherPlayer(player);
  const positions=posArr(player);
  if(positions.includes(slotPos))return true;
  if(['LF','CF','RF'].includes(slotPos)&&positions.includes('OF'))return true;
  return false;
}
function getPositionPenalty(player,type,idx){
  if(!positionPenaltyEnabled||!player)return 0;
  const slotPos=getAssignedSlotPos(type,idx);
  if(!slotPos)return 0;
  if(type==='lineup'||type==='defense'){
    if(canCoverPosition(player,slotPos))return 0;
    const defenseSkill=Array.isArray(player.stats)&&Number.isFinite(player.stats[3])?player.stats[3]:60;
    if(slotPos==='C'||hasPos(player,'C'))return 10;
    if(slotPos==='SS'||slotPos==='CF'||hasPos(player,'SS')||hasPos(player,'CF'))return 8;
    if(['2B','3B','LF','RF'].includes(slotPos))return defenseSkill>=80?7:6;
    if(slotPos==='1B')return 5;
    return 6;
  }
  if(type==='rotation'){
    if(hasPos(player,'SP')||(!hasPos(player,'RP')&&!hasPos(player,'CP')&&player.pit))return 0;
    if(hasPos(player,'RP'))return 6;
    if(hasPos(player,'CP'))return 7;
    return player.pit?5:0;
  }
  if(type==='bullpen'){
    if(idx===getCloserIndex()){
      if(hasPos(player,'CP'))return 0;
      if(hasPos(player,'RP'))return 3;
      if(hasPos(player,'SP'))return 7;
      return player.pit?5:0;
    }
    if(hasPos(player,'RP')||hasPos(player,'CP'))return 0;
    if(hasPos(player,'SP'))return 5;
    return player.pit?4:0;
  }
  return 0;
}
function getEffectiveOvr(player,type,idx){
  if(!player)return null;
  return Math.max(40,(player.ovr||0)-getPositionPenalty(player,type,idx));
}
function getOvr(arr){const f=arr.filter(Boolean);return f.length?Math.round(f.reduce((a,p)=>a+p.ovr,0)/f.length):'--';}
/* ═══ MATCH ═══ */
const COACH_BONUS_PER_LEVEL=2;
function getCoachLevel(coach){
  if(!coach)return 1;
  const baseLevel=Math.max(1,Math.trunc(Number(coach.lv)||1));
  const savedLevel=Math.trunc(Number(coachLevels?.[coach.id]));
  return Math.min(coach.maxLv||baseLevel,Number.isFinite(savedLevel)?Math.max(1,savedLevel):baseLevel);
}
function setCoachLevel(coach,level){
  if(!coach)return 1;
  const next=Math.min(coach.maxLv||1,Math.max(1,Math.trunc(Number(level)||1)));
  coachLevels={...(coachLevels||{}),[coach.id]:next};
  return next;
}
function getCoachBonusValue(coach,level=getCoachLevel(coach)){
  const baseValue=Math.abs(Number.parseFloat(String(coach?.bonus||'').match(/-?\d+(?:\.\d+)?/)?.[0]||'0'));
  const baseLevel=Math.max(1,Math.trunc(Number(coach?.lv)||1));
  return baseValue+Math.max(0,level-baseLevel)*COACH_BONUS_PER_LEVEL;
}
function getCoachBonusLabel(coach,level=getCoachLevel(coach)){
  const value=getCoachBonusValue(coach,level);
  return String(coach?.bonus||'').replace(/\d+(?:\.\d+)?/,String(value));
}
function getCoachViewModel(coach){
  const level=getCoachLevel(coach);
  return {...coach,level,bonusValue:getCoachBonusValue(coach,level),bonusLabel:getCoachBonusLabel(coach,level)};
}
function getCoachBonus(){
  const bonuses={batBonus:0,pitBonus:0,defBonus:0,fitBonus:0,psyBonus:0,mgrBonus:0};
  Object.entries(equippedCoaches||{}).forEach(([type,cid])=>{
    const coach=COACH_MAP.get(cid);if(!coach||coach.type!==type)return;
    const key=type+'Bonus';
    if(Object.hasOwn(bonuses,key))bonuses[key]+=getCoachBonusValue(coach);
  });
  return bonuses;
}
function applyCoachRating(value,bonusPercent,maxRating=99){
  const base=Number(value)||0;
  const boosted=Math.round(base*(1+Math.max(0,Number(bonusPercent)||0)/100));
  return Math.min(maxRating,boosted);
}
function getCoachStaminaCost(baseCost,fitBonus=0){
  return Math.max(1,Number(baseCost||0)*(1-Math.min(80,Math.max(0,Number(fitBonus)||0))/100));
}
function formatCoachBonusSummary(bonuses=getCoachBonus()){
  const labels=[
    ['batBonus','打擊'],['pitBonus','投手'],['defBonus','守備'],
    ['fitBonus','體能'],['psyBonus','心理'],['mgrBonus','調度'],
  ];
  return labels.filter(([key])=>bonuses[key]>0).map(([key,label])=>`${label} ${bonuses[key]}%`).join('・');
}
function hasCoachOwned(id){
  return Array.isArray(ownedCoaches)&&ownedCoaches.includes(id);
}
function getCoachRecruitPool(){
  const unowned=ALL_COACHES.filter(c=>!hasCoachOwned(c.id));
  // 全部都有了就只抽還能升級的，不會花了寶石卻什麼都沒得到
  return unowned.length?unowned:ALL_COACHES.filter(c=>getCoachLevel(c)<c.maxLv);
}
function rollCoachRecruit(){
  const pool=getCoachRecruitPool();
  if(!pool.length)return null;
  const weighted=[];
  pool.forEach(c=>{
    const weight={c:50,r:28,l:16,h:6,x:3}[c.rarity]??20;
    for(let i=0;i<weight;i++)weighted.push(c);
  });
  return weighted[Math.floor(Math.random()*weighted.length)]||pool[0];
}
// 花寶石前一律先問。數量不夠時直接提示，不開視窗。
let pendingSpend=null;
function confirmSpend(title,cost,action){
  if(gems<cost){showSaveToast('寶石不足！需要 '+cost);return;}
  pendingSpend=action;
  document.getElementById('spend-title').textContent=title;
  document.getElementById('spend-cost').textContent=cost.toLocaleString();
  document.getElementById('spend-overlay').classList.add('show');
}
function closeSpend(){
  pendingSpend=null;
  document.getElementById('spend-overlay').classList.remove('show');
}
function acceptSpend(){
  const action=pendingSpend;
  closeSpend();
  action?.();
}
// 花寶石並存檔；存不進去就全部退回，畫面和存檔才不會不一樣
function spendAndSave(cost,apply,undo){
  gems-=cost;
  apply();
  const saved=saveToSlot(AUTO_SLOT);
  if(!saved){
    gems+=cost;
    undo();
    syncToState();
    showSaveToast(cost?'存檔失敗，寶石已退回':'存檔失敗，請稍後再試');
  }
  updateGemDisp();
  return saved;
}
function recruitCoach(){
  const cost=300;
  const coach=rollCoachRecruit();
  if(!coach){showSaveToast('目前沒有可招募教練');return;}
  if(gems<cost){showSaveToast(`寶石不足！需要 ${cost}`);return;}
  const before=hasCoachOwned(coach.id)?getCoachLevel(coach):0;
  const owned=ownedCoaches.slice(),levels=coachLevels;
  if(!spendAndSave(cost,()=>{
    if(before)setCoachLevel(coach,before+1);
    else ownedCoaches.push(coach.id);
  },()=>{ownedCoaches=owned;coachLevels=levels;}))return;
  renderScoutScreen();
  renderCoach();
  showCoachReveal(coach,before);
}
// 招募結果：before 是原本的等級，0 代表新教練
function showCoachReveal(coach,before=0){
  const view=getCoachViewModel(coach),rs=RAR[coach.rarity]||RAR.r;
  const type=COACH_TYPES.find(t=>t.id===coach.type);
  const current=COACH_MAP.get(equippedCoaches[coach.type]);
  const equipped=current?.id===coach.id;
  document.getElementById('coach-reveal-box').innerHTML=`
    <div class="cr-tag" style="background:${rs.bgC};border-color:${rs.bd};color:${rs.c}">${rs.lbl}</div>
    <div class="cr-face" style="background:${rs.stage};border-color:${rs.bd}">${coachFaceHTML(coach)}</div>
    <div class="cr-name" id="coach-reveal-name">${coach.name}</div>
    <div class="cr-type">${type.label}　${before?`Lv.${before} → Lv.${view.level}`:`Lv.${view.level}`}</div>
    <div class="cr-bonus">${view.bonusLabel}</div>
    ${current&&!equipped?`<div class="cr-now">目前 ${current.name}　${getCoachBonusLabel(current)}</div>`:''}
    <div class="confirm-btns">
      <button class="conf-btn${equipped?' ok':''}" type="button" onclick="closeCoachReveal()">${equipped?'好':'先不用'}</button>
      ${equipped?'':`<button class="conf-btn ok" type="button" onclick="equipRevealedCoach('${coach.id}')">${current?'換上':'裝備'}</button>`}
    </div>`;
  document.getElementById('coach-reveal').classList.add('show');
}
function closeCoachReveal(){
  document.getElementById('coach-reveal').classList.remove('show');
}
function equipCoach(coach){
  equippedCoaches[coach.type]=coach.id;
  rewardState().daily.coach=true;
}
function equipRevealedCoach(id){
  const coach=COACH_MAP.get(id);
  closeCoachReveal();
  if(!coach||!hasCoachOwned(id))return;
  equipCoach(coach);
  renderCoach();
  autoSave();
  showSaveToast('已裝備 '+coach.name);
}
let deferredInstallPrompt=null;
/* ═══ COACH ═══ */
// 比對教練中英文名是否相同（忽略重音符號與大小寫），相同就不重複顯示
function plainName(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();}
// 教練與球探人像：從國家隊插圖裁出頭像。數字是臉部在 384×480 原圖裡的左上角（裁 200×200）
const COACH_FACE_CROP={us_infielder_b:[132,58],us_infielder_c:[117,66],us_outfielder_c:[91,61],us_pitcher:[134,58],us_pitcher_b:[107,55],us_pitcher_c:[95,61],
  tw_infielder_b:[80,57],tw_infielder_c:[44,97],tw_outfielder:[62,57],tw_outfielder_c:[93,88],tw_pitcher:[134,57],tw_pitcher_c:[125,58],jp_infielder_c:[101,65],ve_infielder_b:[132,58],
  tw_infielder:[117,67],do_pitcher_b:[110,58],us_outfielder:[133,60]};
const COACH_FACES={bat1:'us_pitcher_c',bat2:'us_infielder_c',bat3:'us_infielder_b',tw_bat1:'tw_infielder_b',tw_bat2:'tw_outfielder',
  pit1:'us_pitcher_b',pit2:'us_pitcher',pit3:'us_outfielder_c',tw_pit1:'tw_pitcher_c',tw_pit2:'tw_pitcher',
  def1:'us_pitcher_c',def2:'us_infielder_c',def3:'ve_infielder_b',tw_def1:'tw_infielder_c',tw_def2:'tw_outfielder_c',tw_def3:'tw_outfielder',
  fit1:'us_infielder_b',fit2:'us_outfielder_c',fit3:'us_pitcher',tw_fit1:'tw_infielder_b',tw_fit2:'tw_pitcher',tw_fit3:'tw_outfielder_c',tw_fit4:'tw_pitcher_c',
  psy1:'us_pitcher',psy2:'us_outfielder_c',psy3:'us_pitcher_b',
  mgr1:'jp_infielder_c',mgr2:'us_infielder_b',mgr3:'us_pitcher',tw_mgr1:'tw_pitcher'};
const SCOUT_FACES={s1:'tw_infielder',s2:'do_pitcher_b',s3:'us_outfielder'};
function coachFaceHTML(c){return faceHTML(COACH_FACES[c.id])||uiIconFromToken(c.av);}
function scoutFaceHTML(scout){return faceHTML(SCOUT_FACES[scout.id])||uiIcon(scout.icon);}
function faceHTML(face){
  const crop=COACH_FACE_CROP[face];
  return !crop?'':`<i class="cc-face" style="background-image:url(icons/players/${face}.webp);background-position:${(crop[0]/1.84).toFixed(1)}% ${(crop[1]/2.8).toFixed(1)}%"></i>`;
}
function renderCoach(){
  const br=document.getElementById('coach-bonus-row');br.innerHTML='';
  const colorMap={bat:'#d4a017',pit:'#5a7aee',def:'#4adb6a',fit:'#e8804a',psy:'#cc88ff',mgr:'#e05a2a'};
  const equippedCount=COACH_TYPES.reduce((n,t)=>n+(equippedCoaches[t.id]?1:0),0);
  const meta=document.getElementById('coach-meta');if(meta)meta.textContent=`已裝備 ${equippedCount} / ${COACH_TYPES.length}`;
  const bonusFrag=document.createDocumentFragment();
  COACH_TYPES.forEach(t=>{
    const cid=equippedCoaches[t.id];const c=cid?COACH_MAP.get(cid):null;
    if(!c)return;
    const chip=document.createElement('div');
    chip.className='coach-bonus-chip';chip.style.cssText=`background:${colorMap[t.id]}20;color:${colorMap[t.id]};border:.5px solid ${colorMap[t.id]}`;
    chip.innerHTML=`${uiIconFromToken(t.icon)} ${getCoachBonusLabel(c)}`;bonusFrag.appendChild(chip);
  });
  br.innerHTML='';br.appendChild(bonusFrag);
  br.hidden=!br.children.length;
  const tabFrag=document.createDocumentFragment();
  COACH_TYPES.forEach(t=>{
    const tab=document.createElement('div');tab.className='coach-tab'+(coachTab===t.id?' active':'');
    tab.innerHTML=`${uiIconFromToken(t.icon)} ${t.label}`;tab.onclick=()=>{coachTab=t.id;renderCoach();};tabFrag.appendChild(tab);
  });
  const tabs=document.getElementById('coach-tabs');tabs.innerHTML='';tabs.appendChild(tabFrag);
  const coaches=ALL_COACHES.filter(c=>c.type===coachTab);
  const ct=COACH_TYPES.find(t=>t.id===coachTab);
  const cardFrag=document.createDocumentFragment();
  const list=document.getElementById('coach-list');
  coaches.forEach(c=>{
    const isOwned=hasCoachOwned(c.id);
    const coach=getCoachViewModel(c);
    const isEquipped=equippedCoaches[c.type]===c.id;const rs=RAR[c.rarity]||RAR.r;
    const card=document.createElement('div');card.className='coach-card'+(isEquipped?' equipped':'')+(!isOwned?' locked':'');
    card.innerHTML=`
      <div class="coach-card-accent" style="background:${ct.color}"></div>
      <div class="coach-card-header">
        <div class="cc-av" style="background:${rs.bgC};border:1px solid ${rs.bd};color:${rs.c}">${coachFaceHTML(c)}</div>
        <div class="cc-inf">
          <div class="cc-topline">
            <div class="cc-name">${c.name}</div>
            <div class="cc-badge" style="background:${rs.bgC};border:1px solid ${rs.bd};color:${rs.c}">${isOwned?(rs.lbl||''):'未持有'}</div>
          </div>
          <div class="cc-role">${plainName(c.en)===plainName(c.name)?'':c.en+' · '}${ct.label}</div>
        </div>
        <div class="cc-lv-wrap">
          <div class="cc-lv">Lv.${coach.level}</div>
          <div class="cc-lv-lbl">/${c.maxLv}</div>
        </div>
      </div>
      <div class="coach-stats">
        <div class="cs-row"><span class="cs-lbl">能力</span><div class="cs-bar"><div class="cs-fill" style="background:${ct.color};width:${c.ovr}%"></div></div><span class="cs-val">${c.ovr}</span></div>
        <div class="cs-row"><span class="cs-lbl">加成效果</span><div style="flex:1;font-size:13px;font-weight:700;color:${ct.color}">${coach.bonusLabel}</div></div>
      </div>
      ${isOwned?`<div class="coach-btns">
        ${isEquipped?`<button class="cb unequip" data-id="${c.id}">卸下教練</button>`:`<button class="cb equip" data-id="${c.id}">裝備教練</button>`}
        ${coach.level>=c.maxLv?'':`<button class="cb upgrade icon-label" data-id="${c.id}">升級 ${uiIcon('gem',{className:'currency-icon'})} 500</button>`}
      </div>`:''}`;
    card.querySelector('.cb.equip, .cb.unequip')?.addEventListener('click',()=>{
      if(isEquipped){delete equippedCoaches[c.type];}else equipCoach(c);
      renderCoach();autoSave();
    });
    card.querySelector('.cb.upgrade')?.addEventListener('click',()=>{
      const currentLevel=getCoachLevel(c);
      if(currentLevel>=c.maxLv)return;
      confirmSpend(c.name+' 升到 Lv.'+(currentLevel+1)+'？',500,()=>{
        const levels=coachLevels;
        if(spendAndSave(500,()=>setCoachLevel(c,currentLevel+1),()=>{coachLevels=levels;}))renderCoach();
      });
    });
    cardFrag.appendChild(card);
  });
  list.innerHTML='';list.appendChild(cardFrag);
}

/* ═══ 設定 ═══ */
function updateSettingsStats(){
  const el=document.getElementById('stat-collection');if(el)el.textContent=collection.length+' 位';
  const total=document.getElementById('stat-total');
  if(total)total.textContent=new Set(ALL_PLAYERS.filter(Boolean).map(getPlayerKey)).size.toLocaleString()+' 位';
  const version=document.getElementById('stat-version');
  if(version)version.textContent=APP_VERSION;
  const benchVal=document.getElementById('bench-slots-val');
  const benchValTeam=document.getElementById('bench-slots-val-team');
  const bullVal=document.getElementById('bullpen-slots-val');
  const bullValTeam=document.getElementById('bullpen-slots-val-team');
  if(benchVal)benchVal.textContent=getBenchSlotCount();
  if(benchValTeam)benchValTeam.textContent=getBenchSlotCount();
  if(bullVal)bullVal.textContent=getBullpenSlotCount();
  if(bullValTeam)bullValTeam.textContent=getBullpenSlotCount();
  const btn=document.getElementById('position-penalty-btn');
  const sub=document.getElementById('position-penalty-sub');
  if(btn){
    btn.textContent=positionPenaltyEnabled?'已開啟':'關閉';
    btn.style.background=positionPenaltyEnabled?'#bdf469':'var(--color-background-secondary)';
    btn.style.borderColor=positionPenaltyEnabled?'#8ad43b':'var(--color-border-tertiary)';
    btn.style.color=positionPenaltyEnabled?'#102217':'var(--color-text-primary)';
  }
  if(sub){
    sub.textContent=positionPenaltyEnabled
      ?'站錯守位會降低能力'
      :'站錯守位不影響能力';
  }
  updateInstallPromptUI();
  if(typeof updateBackendSyncUI==='function')updateBackendSyncUI();
}
function compactBenchToSlots(nextBench){
  const active=getActiveBench().filter(Boolean);
  const compact=active.slice(0,nextBench);
  for(let i=0;i<bench.length;i++)bench[i]=compact[i]||null;
}
function compactBullpenToSlots(nextBull){
  const active=getActiveBullpen().filter(Boolean);
  const oldCloserPlayer=getActiveBullpen()[getCloserIndex()]||null;
  const preferredCloser=oldCloserPlayer&&active.some(p=>getPlayerKey(p)===getPlayerKey(oldCloserPlayer))
    ?active.find(p=>getPlayerKey(p)===getPlayerKey(oldCloserPlayer))
    :(active.find(p=>hasPos(p,'CP'))||active[active.length-1]||null);
  const others=preferredCloser?active.filter(p=>getPlayerKey(p)!==getPlayerKey(preferredCloser)):active.slice();
  for(let i=0;i<bullpen.length;i++)bullpen[i]=null;
  others.slice(0,Math.max(0,nextBull-1)).forEach((player,idx)=>{bullpen[idx]=player;});
  if(nextBull>0&&preferredCloser)bullpen[nextBull-1]=preferredCloser;
}
function adjustReserveConfig(delta){
  const oldBench=getBenchSlotCount();
  const oldBull=getBullpenSlotCount();
  const nextBench=Math.max(1,Math.min(15,oldBench+delta));
  const nextBull=16-nextBench;
  if(nextBench===oldBench)return;
  const benchFilled=getActiveBench().filter(Boolean).length;
  const bullFilled=getActiveBullpen().filter(Boolean).length;

  if(nextBench<oldBench && benchFilled>nextBench){
    showSaveToast(`請先移除 ${benchFilled-nextBench} 位候補球員`);
    return;
  }

  if(nextBull<oldBull && bullFilled>nextBull){
    showSaveToast(`請先移除 ${bullFilled-nextBull} 位牛棚球員`);
    return;
  }

  benchSlots=nextBench;
  bullpenSlots=nextBull;
  compactBenchToSlots(nextBench);
  compactBullpenToSlots(nextBull);
  autoFillBenchIfPossible();
  autoFillBullpenIfPossible();
  updateSettingsStats();
  renderHome();
  renderTeam();
  autoSave();
}
function adjustBullpenConfig(delta){
  adjustReserveConfig(-delta);
}
function togglePositionPenalty(){
  positionPenaltyEnabled=!positionPenaltyEnabled;
  updateSettingsStats();
  renderTeam();
  autoSave();
}
function isStandalonePWA(){
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone===true;
}
function updateInstallPromptUI(){
  const btn=document.getElementById('install-app-btn');
  const sub=document.getElementById('install-app-sub');
  if(!btn||!sub)return;
  btn.classList.remove('ready');
  if(isStandalonePWA()){
    btn.disabled=true;
    btn.textContent='已安裝';
    sub.textContent='';
    return;
  }
  const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
  if(deferredInstallPrompt){
    btn.disabled=false;
    btn.classList.add('ready');
    btn.textContent='安裝 App';
    sub.textContent='';
    return;
  }
  if(isIOS){
    btn.disabled=true;
    btn.textContent='Safari 安裝';
    sub.textContent='Safari → 分享 → 加入主畫面';
    return;
  }
  btn.disabled=true;
  btn.textContent='無法安裝';
  sub.textContent='請改用 Chrome 或 Safari';
}
async function promptInstallApp(){
  if(!deferredInstallPrompt)return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice.catch(()=>null);
  deferredInstallPrompt=null;
  updateInstallPromptUI();
}
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();
  deferredInstallPrompt=e;
  updateInstallPromptUI();
});
window.addEventListener('appinstalled',()=>{
  deferredInstallPrompt=null;
  updateInstallPromptUI();
});
function initInstallPromptUIAfterLoad(){
  setTimeout(updateInstallPromptUI,300);
}
if(document.readyState==='complete')initInstallPromptUIAfterLoad();
else window.addEventListener('load',initInstallPromptUIAfterLoad,{once:true});
function showChangeNation(){document.getElementById('confirm-overlay').classList.add('show');}
function closeConfirm(){document.getElementById('confirm-overlay').classList.remove('show');}
function resetScoutsState(){
  scoutCandidates=[];
  naturalizedPlayers=[];
  myScouts=SCOUT_DEFS.map(s=>({...s,dispatched:false,doneIn:0,doneAt:0,searchMode:null,region:null,candidate:null}));
  dispatchingScoutId=null;
  selRegionId=null;
}
function doChangeNation(){
  closeConfirm();
  deleteSlot(AUTO_SLOT);
  localStorage.removeItem('diamond_nations_save_v1');
  // 清除陣容與收藏
  collection=[];lineup=Array(9).fill(null);battingOrder=[0,1,2,3,4,5,6,7,8];bench=Array(MAX_RESERVE_SLOTS).fill(null);benchSlots=7;rotation=Array(5).fill(null);bullpen=Array(MAX_RESERVE_SLOTS).fill(null);bullpenSlots=9;
  // 清除國家與選擇狀態
  myNation=null;myLegend=null;selNation=null;selLegend=null;lineupSel=[];
  // 清除比賽與進度
  GameState.career={};clearLive();matchCount=0;clearedDynasties=[];journeyProgress={};playerLooks={};GameState.focusId=null;GameState.shards={};GameState.pitching={next:0,fatigue:{},last:[]};GameState.pitchPlan='normal';GameState.wbc=null;GameState.run=null;
  // 清除抽卡保底
  pity=0;Object.keys(packPity).forEach(k=>packPity[k]=0);pullHistory=[];
  // 清除球探狀態
  resetScoutsState();
  // 同步並立即寫入本機 onboarding 存檔；避免重載回到舊國家或遺失保留資源。
  syncToState();
  saveToSlot(AUTO_SLOT,{syncBackend:false});
  document.getElementById('home-flag').innerHTML=uiIcon('ball');
  document.getElementById('ns-confirm-btn').disabled=true;
  buildNationScreen();
  document.getElementById('nation-screen').classList.remove('hide');
  hideAllScreens();
}

/* ═══ DETAIL ═══ */
/* ── 進階數據計算 ── */
function calcAdvanced(p){
  const s=p.stats||[80,80,80,80,80];
  const ovr=p.ovr||80;
  if(p.pit){
    // 投手：[投球力, 控球力, 變化球, 體力, 心理]
    const stuff=s[0],ctrl=s[1],break_=s[2];
    const era=Math.max(0.80,Math.min(6.50,(100-ovr)*0.09+1.20-((ctrl-70)*0.03))).toFixed(2);
    const whip=Math.max(0.70,Math.min(1.80,(100-ctrl)*0.012+0.72)).toFixed(2);
    const k9=Math.max(4.0,Math.min(16.0,stuff*0.12+break_*0.04-10)).toFixed(1);
    const bb9=Math.max(0.5,Math.min(6.0,(100-ctrl)*0.055+0.5)).toFixed(1);
    const fip=Math.max(1.0,Math.min(6.0,parseFloat(era)+((stuff-ctrl)*0.004))).toFixed(2);
    const war=Math.max(0.0,Math.min(12.0,(ovr-65)*0.22)).toFixed(1);
    const babip=Math.max(.220,Math.min(.340,.290-(stuff-70)*.001+(break_-70)*.0005)).toFixed(3).replace(/^0\./,'.');
    const rankColor=ovr>=95?'#f8d050':ovr>=85?'#cc88ff':ovr>=75?'#7aaaff':'#6adb6a';
    const rankLabel=ovr>=95?'頂尖':ovr>=85?'明星':ovr>=75?'主力':'基礎';
    return {type:'pit',era,whip,k9,bb9,fip,war,babip,rankColor,rankLabel,ovr};
  } else {
    // 野手：[打擊力, 選球眼, 速度, 守備力, 心理]
    const bat=s[0],eye=s[1],spd=s[2],def=s[3];
    const avg=Math.max(.180,Math.min(.380,(bat-50)*.0022+.240)).toFixed(3).replace(/^0\./,'.');
    const obp=Math.max(.250,Math.min(.480,(parseFloat(avg.replace('.','0.'))||.270)+(eye-50)*.0025+.050)).toFixed(3).replace(/^0\./,'.');
    const iso=Math.max(.050,Math.min(.350,(bat-50)*.0038+.090)).toFixed(3).replace(/^0\./,'.');
    const slg=(parseFloat(avg.replace('.','0.'))+parseFloat(iso.replace('.','0.'))).toFixed(3).replace(/^0\./,'.');
    const ops=(parseFloat(obp.replace('.','0.'))+parseFloat(slg.replace('.','0.'))).toFixed(3).replace(/^0\./,'.');
    const woba=Math.max(.260,Math.min(.500,(parseFloat(obp.replace('.','0.'))+parseFloat(slg.replace('.','0.')))*0.47+.060)).toFixed(3).replace(/^0\./,'.');
    const wrcPlus=Math.max(40,Math.min(220,Math.round((ovr-70)*2.2+100)));
    const war=Math.max(0.0,Math.min(12.0,(ovr-62)*0.20)).toFixed(1);
    const babip=Math.max(.240,Math.min(.400,.300+(bat-70)*.001+(spd-70)*.0008)).toFixed(3).replace(/^0\./,'.');
    const defRate=Math.max(.940,Math.min(1.000,.960+(def-60)*.0005)).toFixed(3);
    const drs=Math.round((def-75)*0.4);
    const rf=Math.max(1.0,Math.min(5.5,(def*0.025+spd*0.015))).toFixed(1);
    const rankColor=ovr>=95?'#f8d050':ovr>=85?'#cc88ff':ovr>=75?'#7aaaff':'#6adb6a';
    const rankLabel=ovr>=95?'頂尖':ovr>=85?'明星':ovr>=75?'主力':'基礎';
    return {type:'bat',avg,obp,slg,ops,iso,woba,wrcPlus,war,babip,defRate,drs,rf,rankColor,rankLabel,ovr};
  }
}

const BAT_EXCEL_LABELS=[
  ['g','G'],['ab','AB'],['r','R'],['h','H'],['d2','2B'],['d3','3B'],['hr','HR'],['rbi','RBI'],
  ['bb','BB'],['so','SO'],['sb','SB'],['cs','CS'],['pa','PA'],['hbp','HBP'],['sac','SAC'],['sf','SF'],
  ['gidp','GIDP'],['xbh','XBH'],['tb','TB'],['ibb','IBB'],
  ['avg','AVG'],['obp','OBP'],['slg','SLG'],['ops','OPS'],['babip','BABIP'],['iso','ISO'],
  ['abhr','AB/HR'],['bbk','BB/K'],['bbpct','BB%'],['kpct','K%'],['goao','GO/AO'],
];

const PIT_EXCEL_LABELS=[
  ['w','W'],['l','L'],['era','ERA'],['g','G'],['gs','GS'],['cg','CG'],['sho','SHO'],
  ['sv','SV'],['svo','SVO'],['ip','IP'],['h','H'],['r','R'],['er','ER'],['hr','HR'],
  ['hb','HB'],['bb','BB'],['so','SO'],['whip','WHIP'],['avg','AVG'],['tbf','TBF'],
  ['np','NP'],['pip','P/IP'],['qs','QS'],['gf','GF'],['hld','HLD'],['ibb','IBB'],
  ['wp','WP'],['bk','BK'],['gdp','GDP'],['babip','BABIP'],['so9','SO/9'],['bb9','BB/9'],
  ['kbb','K/BB'],['goao','GO/AO'],['sb','SB'],['cs','CS'],['pk','PK'],
];

const EXCEL_METRIC_HINTS={
  avg:'打擊率',
  obp:'上壘率',
  slg:'長打率',
  ops:'上壘加長打',
  babip:'球進場安打率',
  iso:'純長打率',
  abhr:'平均幾打數一轟',
  bbk:'保送與三振比',
  bbpct:'保送比例',
  kpct:'三振比例',
  goao:'滾地與飛球比',
  g:'出賽場次',
  ab:'打數',
  r:'得分',
  h:'安打',
  d2:'二壘安打',
  d3:'三壘安打',
  hr:'全壘打',
  rbi:'打點',
  bb:'保送',
  so:'三振',
  sb:'盜壘',
  cs:'盜壘失敗',
  pa:'打席',
  hbp:'觸身球',
  sac:'犧牲觸擊',
  sf:'高飛犧牲打',
  gidp:'雙殺打',
  xbh:'長打數',
  tb:'壘打數',
  ibb:'故意四壞',
  w:'勝投',
  l:'敗投',
  era:'防禦率',
  gs:'先發場次',
  cg:'完投',
  sho:'完封',
  sv:'救援成功',
  svo:'救援機會',
  ip:'投球局數',
  er:'責失分',
  hb:'觸身球保送',
  whip:'每局被上壘率',
  tbf:'面對打者數',
  np:'總用球數',
  pip:'每局用球',
  qs:'優質先發',
  gf:'結束比賽場次',
  hld:'中繼成功',
  wp:'暴投',
  bk:'投手犯規',
  gdp:'製造雙殺',
  so9:'每九局三振',
  bb9:'每九局保送',
  kbb:'三振保送比',
  pk:'牽制出局',
};

function renderExcelMetricCards(src, entries){
  return entries
    .filter(([key])=>src[key]!==undefined&&src[key]!==null&&src[key]!=='')
    .map(([key,label])=>`<div class="adv-card ${['avg','obp','slg','ops','era','whip','so9','bb9'].includes(key)?'highlight':''}">
      <div class="adv-lbl">${label}</div>
      <div class="adv-val">${src[key]}</div>
      <div class="adv-sub">${EXCEL_METRIC_HINTS[key]||'原始紀錄數據'}</div>
    </div>`)
    .join('');
}

function switchExcelAdvTab(btn,key){
  const wrap=btn.closest('.adv-excel-wrap');
  if(!wrap)return;
  wrap.querySelectorAll('.adv-tab-btn').forEach(el=>el.classList.toggle('active',el===btn));
  wrap.querySelectorAll('.adv-tab-panel').forEach(el=>el.classList.toggle('show',el.dataset.tab===key));
}

function buildExcelAdvHTML(p){
  const src=p.excel;
  if(!src||!Object.keys(src).length)return '';
  const groups=p.pit
    ?[
      {key:'core',label:'核心',entries:[['era','ERA'],['whip','WHIP'],['so9','SO/9'],['bb9','BB/9'],['kbb','K/BB'],['babip','BABIP']]},
      {key:'game',label:'內容',entries:[['w','W'],['l','L'],['g','G'],['gs','GS'],['ip','IP'],['h','H'],['r','R'],['er','ER'],['hr','HR'],['bb','BB'],['so','SO'],['hb','HB'],['avg','AVG'],['tbf','TBF'],['np','NP'],['pip','P/IP']]},
      {key:'extra',label:'其他',entries:[['cg','CG'],['sho','SHO'],['sv','SV'],['svo','SVO'],['qs','QS'],['gf','GF'],['hld','HLD'],['ibb','IBB'],['wp','WP'],['bk','BK'],['gdp','GDP'],['goao','GO/AO'],['sb','SB'],['cs','CS'],['pk','PK']]}
    ]
    :[
      {key:'core',label:'核心',entries:[['avg','AVG'],['obp','OBP'],['slg','SLG'],['ops','OPS'],['babip','BABIP'],['iso','ISO']]},
      {key:'bat',label:'打席',entries:[['g','G'],['pa','PA'],['ab','AB'],['h','H'],['r','R'],['rbi','RBI'],['hr','HR'],['bb','BB'],['so','SO'],['sb','SB'],['cs','CS']]},
      {key:'extra',label:'其他',entries:[['d2','2B'],['d3','3B'],['hbp','HBP'],['sac','SAC'],['sf','SF'],['gidp','GIDP'],['xbh','XBH'],['tb','TB'],['ibb','IBB'],['abhr','AB/HR'],['bbk','BB/K'],['bbpct','BB%'],['kpct','K%'],['goao','GO/AO']]}
    ];
  const tabs=groups.filter(g=>renderExcelMetricCards(src,g.entries));
  if(!tabs.length)return '';
  return `<div class="adv-excel-wrap">
    <div class="adv-tab-row">
      ${tabs.map((g,i)=>`<button class="adv-tab-btn ${i===0?'active':''}" type="button" onclick="switchExcelAdvTab(this,'${g.key}')">${g.label}</button>`).join('')}
    </div>
    ${tabs.map((g,i)=>`<div class="adv-tab-panel ${i===0?'show':''}" data-tab="${g.key}"><div class="adv-grid">${renderExcelMetricCards(src,g.entries)}</div></div>`).join('')}
  </div>`;
}

// 傳奇卡沒有自己的數據，改用同一位球員同一屆 WBC 的原卡數據
function advStatsSource(p){
  if(p?.excel&&Object.keys(p.excel).length)return {card:p,borrowed:false};
  const base=String(p?.name||'').replace(/\s*\[[^\]]*\]\s*$/,'');
  const same=(typeof ALL_PLAYERS!=='undefined'?ALL_PLAYERS:[]).filter(q=>q!==p&&q.excel&&Object.keys(q.excel).length
    &&q.nat===p.nat&&q.year===p.year&&(q.name===base||(q.en&&q.en===p.en)));
  // 二刀流（例如大谷）若沒有同類型的原卡，就用另一張
  const twin=same.find(q=>!!q.pit===!!p.pit)||same[0];
  return twin?{card:twin,borrowed:true}:null;
}

function buildAdvHTML(p){
  const src=advStatsSource(p);
  const html=src&&buildExcelAdvHTML(src.card);
  if(html)return html;
  const msg=p?.rar==='x'
    ?`${p.year} WBC 沒有這位球員的出賽紀錄。`
    :`這張卡目前沒有 ${p?.year||''} WBC 出賽數據。`;
  return `<div class="adv-excel-wrap"><div class="adv-empty">${msg}</div></div>`;
}

function getPlayerArchetypeLabel(player){
  if(player.pit){
    if(hasPos(player,'SP'))return '先發王牌';
    if(hasPos(player,'CP'))return '終結守護神';
    if(hasPos(player,'RP'))return '牛棚壓制者';
    return '投手';
  }
  if(hasPos(player,'C'))return '防守核心';
  if(hasPos(player,'DH'))return '中心打者';
  if(['LF','CF','RF','OF'].some(pos=>hasPos(player,pos)))return '外野火力';
  if(['SS','2B','3B'].some(pos=>hasPos(player,pos)))return '內野主力';
  return '打線核心';
}

function getPlayerPeakLabel(player){
  if(player.ovr>=95)return '世代等級';
  if(player.ovr>=90)return '頂級主力';
  if(player.ovr>=85)return '明星戰力';
  if(player.ovr>=78)return '穩定先發';
  return '輪替深度';
}

function getAbilityGrade(val){
  const n=Number(val)||0;
  if(n>=90)return {lbl:'S',cls:'g-s'};
  if(n>=80)return {lbl:'A',cls:'g-a'};
  if(n>=70)return {lbl:'B',cls:'g-b'};
  if(n>=60)return {lbl:'C',cls:'g-c'};
  return {lbl:'D',cls:'g-d'};
}

function buildDetailSummaryHTML(player){
  // 和「進階」頁用同一個來源，傳奇卡才不會一頁有數據、一頁是 --
  const src=advStatsSource(player)?.card;
  const excel=src&&!!src.pit===!!player.pit?src.excel:{};
  const metrics=player.pit
    ?[
        excel.era?{lbl:'防禦率 ERA',val:excel.era}:excel.so9?{lbl:'壓制力 SO/9',val:excel.so9}:{lbl:'三振數 SO',val:excel.so||'--'},
        excel.whip?{lbl:'穩定度 WHIP',val:excel.whip}:excel.so9?{lbl:'奪三振 SO/9',val:excel.so9}:{lbl:'防禦率 ERA',val:excel.era||'--'},
      ]
    :[
        excel.ops?{lbl:'打擊輸出 OPS',val:excel.ops}:{lbl:'長打率 SLG',val:excel.slg||'--'},
        excel.obp?{lbl:'上壘能力 OBP',val:excel.obp}:{lbl:'打擊率 AVG',val:excel.avg||'--'},
      ];
  return `
    <div class="ds-kpi-grid">
      ${metrics.map(m=>`
        <div class="ds-kpi-card">
          <span class="ds-kpi-l">${m.lbl}</span>
          <span class="ds-kpi-v">${m.val}</span>
        </div>`).join('')}
    </div>`;
}

function getPoseSVG(p,size=44){
  const src=getPlayerPoseSrc(p);
  return `<img src="${src}" class="player-portrait" width="${size}" height="${size*1.25}" alt="" draggable="false">`;
}
function _getPoseSVG_unused(p,size=44){
  const ps=posArr(p);
  const isP=isPitcherPlayer(p);
  const isC=ps.includes('C');
  const isOF=ps.includes('OF')||ps.includes('LF')||ps.includes('CF')||ps.includes('RF');
  const isIF=ps.includes('1B')||ps.includes('2B')||ps.includes('3B')||ps.includes('SS');
  const s=size;
  const f=v=>Math.round(v*10)/10;
  // Colors – Taiwan blue cartoon theme
  const SK='#f5c09a';const UN='#2050c8';const CA='#153a96';
  const GL='#c87820';const DK='#1a1a2e';const WH='#f0f4ff';
  const RD='#cc2222';const BT='#7a3a10';
  const cx=s*0.5;
  const hR=s*0.175;          // head radius
  const hCY=s*0.245;         // head centre Y
  const bY1=hCY+hR*0.88;    // body top Y
  const bY2=s*0.73;          // body bottom Y
  const bW=s*0.165;          // body half-width
  const lB=s*0.96;           // leg bottom Y
  // ── Head & cap (shared) ──
  const HEAD=`<circle cx="${f(cx)}" cy="${f(hCY)}" r="${f(hR)}" fill="${SK}"/>
<path d="M${f(cx-hR*0.92)} ${f(hCY-hR*0.05)}A${f(hR*0.95)} ${f(hR*0.95)} 0 0 1 ${f(cx+hR*0.92)} ${f(hCY-hR*0.05)}Z" fill="${CA}"/>
<ellipse cx="${f(cx+hR*0.72)}" cy="${f(hCY)}" rx="${f(hR*0.38)}" ry="${f(hR*0.15)}" fill="${CA}"/>
<circle cx="${f(cx-hR*0.3)}" cy="${f(hCY+hR*0.12)}" r="${f(hR*0.11)}" fill="${DK}"/>
<circle cx="${f(cx+hR*0.3)}" cy="${f(hCY+hR*0.12)}" r="${f(hR*0.11)}" fill="${DK}"/>`;
  let BODY='';
  if(isC){
    // 捕手 ── 蹲低 + 護面罩
    const sq1=bY1+s*0.02;const sq2=sq1+s*0.2;
    BODY=`<rect x="${f(cx-hR*0.88)}" y="${f(hCY-hR*0.6)}" width="${f(hR*1.76)}" height="${f(hR*1.22)}" rx="${f(hR*0.28)}" fill="none" stroke="${RD}" stroke-width="${f(hR*0.2)}"/>
<ellipse cx="${f(cx)}" cy="${f((sq1+sq2)/2)}" rx="${f(bW*1.08)}" ry="${f((sq2-sq1)/2)}" fill="${UN}"/>
<line x1="${f(cx-bW*0.65)}" y1="${f(sq1+s*0.02)}" x2="${f(s*0.11)}" y2="${f(sq1+s*0.06)}" stroke="${SK}" stroke-width="${f(s*0.08)}" stroke-linecap="round"/>
<circle cx="${f(s*0.1)}" cy="${f(sq1+s*0.07)}" r="${f(s*0.082)}" fill="${GL}"/>
<line x1="${f(cx+bW*0.65)}" y1="${f(sq1+s*0.02)}" x2="${f(s*0.86)}" y2="${f(sq1+s*0.04)}" stroke="${SK}" stroke-width="${f(s*0.078)}" stroke-linecap="round"/>
<line x1="${f(cx-bW*0.5)}" y1="${f(sq2)}" x2="${f(cx-bW*1.1)}" y2="${f(sq2+s*0.18)}" stroke="${UN}" stroke-width="${f(s*0.13)}" stroke-linecap="round"/>
<line x1="${f(cx+bW*0.5)}" y1="${f(sq2)}" x2="${f(cx+bW*1.1)}" y2="${f(sq2+s*0.18)}" stroke="${UN}" stroke-width="${f(s*0.13)}" stroke-linecap="round"/>`;
  } else if(isP){
    // 投手 ── 大步跨出投球：右臂後舉持球，左臂前推手套，前腳跨大步
    const midY=(bY1+bY2)/2;
    BODY=`<ellipse cx="${f(cx-s*0.04)}" cy="${f(midY-s*0.02)}" rx="${f(bW*1.05)}" ry="${f((bY2-bY1)*0.48)}" fill="${UN}"/>
<line x1="${f(cx+bW*0.4)}" y1="${f(bY1+s*0.06)}" x2="${f(s*0.86)}" y2="${f(hCY+s*0.06)}" stroke="${SK}" stroke-width="${f(s*0.092)}" stroke-linecap="round"/>
<circle cx="${f(s*0.88)}" cy="${f(hCY+s*0.03)}" r="${f(s*0.075)}" fill="${WH}"/>
<line x1="${f(cx-bW*0.4)}" y1="${f(bY1+s*0.08)}" x2="${f(s*0.1)}" y2="${f(bY1+s*0.04)}" stroke="${SK}" stroke-width="${f(s*0.088)}" stroke-linecap="round"/>
<circle cx="${f(s*0.09)}" cy="${f(bY1+s*0.04)}" r="${f(s*0.096)}" fill="${GL}"/>
<line x1="${f(cx-bW*0.5)}" y1="${f(bY2)}" x2="${f(s*0.1)}" y2="${f(lB)}" stroke="${UN}" stroke-width="${f(s*0.14)}" stroke-linecap="round"/>
<line x1="${f(cx+bW*0.4)}" y1="${f(bY2)}" x2="${f(s*0.88)}" y2="${f(lB-s*0.04)}" stroke="${UN}" stroke-width="${f(s*0.14)}" stroke-linecap="round"/>`;
  } else if(isOF){
    // 外野手 ── 右臂高舉接球
    BODY=`<ellipse cx="${f(cx)}" cy="${f((bY1+bY2)/2)}" rx="${f(bW)}" ry="${f((bY2-bY1)/2)}" fill="${UN}"/>
<line x1="${f(cx+bW*0.5)}" y1="${f(bY1+s*0.04)}" x2="${f(s*0.87)}" y2="${f(hCY+s*0.04)}" stroke="${SK}" stroke-width="${f(s*0.088)}" stroke-linecap="round"/>
<circle cx="${f(s*0.87)}" cy="${f(hCY-s*0.01)}" r="${f(s*0.1)}" fill="${GL}"/>
<line x1="${f(cx-bW*0.5)}" y1="${f(bY1+s*0.1)}" x2="${f(s*0.1)}" y2="${f(bY1+s*0.2)}" stroke="${SK}" stroke-width="${f(s*0.08)}" stroke-linecap="round"/>
<line x1="${f(cx-bW*0.4)}" y1="${f(bY2)}" x2="${f(cx-bW*0.8)}" y2="${f(lB)}" stroke="${UN}" stroke-width="${f(s*0.12)}" stroke-linecap="round"/>
<line x1="${f(cx+bW*0.4)}" y1="${f(bY2)}" x2="${f(cx+bW*0.8)}" y2="${f(lB)}" stroke="${UN}" stroke-width="${f(s*0.12)}" stroke-linecap="round"/>`;
  } else if(isIF){
    // 內野手 ── 低身接球姿勢，左手持手套向下
    BODY=`<ellipse cx="${f(cx-s*0.03)}" cy="${f((bY1+bY2)/2+s*0.02)}" rx="${f(bW)}" ry="${f((bY2-bY1)/2)}" fill="${UN}"/>
<line x1="${f(cx-bW*0.5)}" y1="${f(bY1+s*0.1)}" x2="${f(s*0.11)}" y2="${f(bY2-s*0.04)}" stroke="${SK}" stroke-width="${f(s*0.084)}" stroke-linecap="round"/>
<circle cx="${f(s*0.1)}" cy="${f(bY2-s*0.02)}" r="${f(s*0.096)}" fill="${GL}"/>
<line x1="${f(cx+bW*0.45)}" y1="${f(bY1+s*0.06)}" x2="${f(s*0.87)}" y2="${f(bY1+s*0.12)}" stroke="${SK}" stroke-width="${f(s*0.08)}" stroke-linecap="round"/>
<line x1="${f(cx-bW*0.4)}" y1="${f(bY2)}" x2="${f(cx-bW*1.05)}" y2="${f(lB-s*0.02)}" stroke="${UN}" stroke-width="${f(s*0.13)}" stroke-linecap="round"/>
<line x1="${f(cx+bW*0.35)}" y1="${f(bY2)}" x2="${f(cx+bW*0.95)}" y2="${f(lB-s*0.02)}" stroke="${UN}" stroke-width="${f(s*0.13)}" stroke-linecap="round"/>`;
  } else {
    // 打者/DH ── 揮棒預備姿勢
    BODY=`<ellipse cx="${f(cx-s*0.03)}" cy="${f((bY1+bY2)/2)}" rx="${f(bW)}" ry="${f((bY2-bY1)/2)}" fill="${UN}"/>
<line x1="${f(s*0.84)}" y1="${f(bY1-s*0.07)}" x2="${f(cx-s*0.04)}" y2="${f(bY1+s*0.22)}" stroke="${BT}" stroke-width="${f(s*0.082)}" stroke-linecap="round"/>
<line x1="${f(cx+bW*0.5)}" y1="${f(bY1+s*0.04)}" x2="${f(s*0.83)}" y2="${f(bY1-s*0.04)}" stroke="${SK}" stroke-width="${f(s*0.088)}" stroke-linecap="round"/>
<line x1="${f(cx-bW*0.45)}" y1="${f(bY1+s*0.1)}" x2="${f(s*0.11)}" y2="${f(bY1+s*0.18)}" stroke="${SK}" stroke-width="${f(s*0.08)}" stroke-linecap="round"/>
<circle cx="${f(s*0.1)}" cy="${f(bY1+s*0.19)}" r="${f(s*0.086)}" fill="${GL}"/>
<line x1="${f(cx-bW*0.45)}" y1="${f(bY2)}" x2="${f(cx-bW*1.1)}" y2="${f(lB)}" stroke="${UN}" stroke-width="${f(s*0.13)}" stroke-linecap="round"/>
<line x1="${f(cx+bW*0.3)}" y1="${f(bY2)}" x2="${f(cx+bW*0.65)}" y2="${f(lB)}" stroke="${UN}" stroke-width="${f(s*0.13)}" stroke-linecap="round"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${HEAD}${BODY}</svg>`;
}

function renderHomeTraining(){
  const button=document.getElementById('home-training');
  const p=trainingFocus();
  const status=p?cardLabel(p)+' · Lv.'+cardGrowth(p).level:'選擇重點球員';
  button.innerHTML=`<span class="icon-label">${uiIcon('target')}球員養成</span><b></b><span aria-hidden="true">›</span>`;
  button.querySelector('b').textContent=status;
  button.onclick=()=>{
    if(p){showDetail(p);return;}
    collectionStatusFilter='owned';
    collectionNationFilter=collectionTypeFilter=collectionRarityFilter='all';
    goScreen('collection');
    showSaveToast('點選球員，設定重點培養');
  };
}
function starText(stars){
  return '★'.repeat(stars)+'☆'.repeat(BREAKTHROUGH.maxStars-stars);
}
// 用同稀有度碎片突破。成功才扣碎片，存檔失敗整筆還原。
function breakthroughCard(card){
  if(getOwnedPlayer(card)!==card)return false;
  const cost=breakthroughCost(card);
  const rar=SHARD_RARITIES.includes(card.rar)?card.rar:'c';
  if(cost===null||shardCount(rar)<cost)return false;
  const before={stars:card.stars,shards:{...GameState.shards}};
  GameState.shards={...sanitizeShards(GameState.shards),[rar]:shardCount(rar)-cost};
  if(!GameState.shards[rar])delete GameState.shards[rar];
  card.stars=cardStars(card)+1;
  if(!saveToSlot(AUTO_SLOT)){
    if(before.stars===undefined)delete card.stars;else card.stars=before.stars;
    GameState.shards=before.shards;
    showSaveToast('存檔失敗，未進行突破');
    return false;
  }
  return true;
}
// 改培養方向：Lv.1 還沒加點時免費，之後花寶石重算，經驗值與星級保留。
function setTrainingDirection(card,direction){
  if(getOwnedPlayer(card)!==card)return false;
  if(!TRAIN_DIRECTIONS[trainGroup(card)][direction]||cardTrain(card)===direction)return false;
  const cost=trainChangeCost(card);
  if(gems<cost){showSaveToast('寶石不足！');return false;}
  const before={...card,stats:card.stats?.slice()};
  const wallet=gems;
  Object.assign(card,trainedCard(card,cardGrowth(card).xp,cardStars(card),direction));
  delete card.freeTrain;
  gems-=cost;
  if(!saveToSlot(AUTO_SLOT)){
    for(const key of Object.keys(card))if(!(key in before))delete card[key];
    Object.assign(card,before);
    gems=wallet;
    syncToState();
    showSaveToast('存檔失敗，未變更培養方向');
    return false;
  }
  if(typeof updateGemDisp==='function')updateGemDisp();
  return true;
}
// 選方向只是預覽：下面的能力條會換成該方向的數值，按下方按鈕才真的變更。
function renderTrainDirections(panel,card,picked=cardTrain(card)){
  const group=TRAIN_DIRECTIONS[trainGroup(card)];
  const current=cardTrain(card);
  const cost=trainChangeCost(card);
  const box=panel.querySelector('.train-dirs');
  if(!box)return;
  const growth=cardGrowth(card);
  const shown=trainedCard(card,growth.xp,cardStars(card),picked);
  // 突破後才能再升級時，下一級要多算 1 星
  const upNext=growth.complete?shown:trainedCard(card,TRAINING.thresholds[growth.level],cardStars(card)+(growth.max?1:0),picked);
  box.innerHTML=`
    <div class="train-dir-row" role="group" aria-label="培養方向">${Object.entries(group).map(([id,dir])=>
      `<button type="button" class="train-dir" data-dir="${id}" aria-pressed="${id===picked}">${dir.name}</button>`).join('')}</div>
    <div class="train-stats">${(card.pit?P_STATS:B_STATS).map((stat,n)=>{
      const value=getAbilityValue(shown,n),next=getAbilityValue(upNext,n);
      return `<div class="train-stat${next>value||value>=99?'':' off'}"><span>${stat.zh}</span><i><em style="width:${value}%"></em></i><b>${value}</b><u>${value>=99?'MAX':next>value?'→ '+next:''}</u></div>`;
    }).join('')}</div>
    ${picked===current?'':`<button type="button" class="train-save icon-label">改為${group[picked].name}${cost?' '+uiIcon('gem',{className:'currency-icon'})+' '+cost:card.freeTrain?' · 免費':''}</button>`}
    ${card.freeTrain&&picked===current?'<small class="train-free">可免費換 1 次方向</small>':''}`;
  box.querySelectorAll('.train-dir').forEach(btn=>{
    btn.onclick=()=>renderTrainDirections(panel,card,btn.dataset.dir);
  });
  const save=box.querySelector('.train-save');
  if(save)save.onclick=()=>{
    const change=()=>{
      if(!setTrainingDirection(card,picked))return;
      showDetail(card,detailContext,'tab-growth');
      showSaveToast(cardLabel(card)+' 改為'+group[picked].name);
    };
    if(cost)confirmSpend('改為'+group[picked].name+'？',cost,change);else change();
  };
}
function renderCardTraining(card){
  const panel=document.getElementById('ds-growth');
  if(!panel||!card)return;
  const growth=cardGrowth(card);
  const {xp,level,start,next,percent,max,stars,maxLevel,needsBreak,complete}=growth;
  const focus=trainingFocus();
  const active=focus===card;
  const rar=SHARD_RARITIES.includes(card.rar)?card.rar:'c';
  const cost=breakthroughCost(card);
  const owned=shardCount(rar);
  panel.innerHTML=`
    <div class="gw-top">
      <div class="gw-lv"><small>Lv.</small><b>${level}</b><small>/ ${maxLevel}</small></div>
      <div class="gw-xp"><div class="xp-track"><div style="width:${percent}%"></div></div>
        <span>${complete?'已滿級':needsBreak?'突破後可再升級':(xp-start)+' / '+(next-start)+' XP'}</span></div>
      ${max?'':`<button type="button" data-act="focus" aria-pressed="${active}">${active?'培養中':'重點培養'}</button>`}
    </div>
    <div class="bt-row">
      <span class="bt-stars" aria-label="突破 ${stars} 星">${starText(stars)}</span>
      <span class="bt-info">${cost===null?'已滿星':`碎片 ${owned} / ${cost}`}</span>
      ${cost===null?'':`<button type="button" data-act="break" ${owned>=cost?'':'disabled'}>突破</button>`}
    </div>
    <div class="train-dirs"></div>
    <details><summary>養成規則</summary><ul>
        <li>出賽 +${TRAINING.appearance} XP，贏球再 +${TRAINING.win}</li>
        <li>重點培養（1 人）每場再 +${TRAINING.focus}，沒上場也有</li>
        <li>每突破 1 星，等級上限 +${TRAINING.levelsPerStar}、技能 +${BREAKTHROUGH.skillPerStar}%，最高 ★${BREAKTHROUGH.maxStars}</li>
        <li>能力滿 99 後，多的點數補到最低的能力</li>
        <li>重複卡：1 個同稀有度碎片，再 +1 星（滿星改給寶石）</li>
      </ul>
      <p>目前碎片：${['x','h','l','r','c'].map(r=>RAR[r].lbl+' '+shardCount(r)).join('　')}</p></details>
  `;
  renderTrainDirections(panel,card);
  const breakBtn=panel.querySelector('[data-act=break]');
  if(breakBtn)breakBtn.onclick=()=>{
    if(!breakthroughCard(card))return;
    showDetail(card,detailContext,'tab-growth');
    document.getElementById('ds-growth')?.scrollIntoView({block:'nearest'});
    renderHomeTraining();
    renderCollection();
    showSaveToast(cardLabel(card)+' 突破成功 · '+starText(cardStars(card)));
  };
  if(max)return;
  const button=panel.querySelector('[data-act=focus]');
  if(focus&&!active){
    const note=document.createElement('small');
    note.textContent='目前重點：'+cardLabel(focus)+' '+(focus.year||'');
    panel.appendChild(note);
  }
  button.onclick=()=>{
    if(getOwnedPlayer(card)!==card||trainingFocus()!==focus)return;
    const previous=GameState.focusId;
    GameState.focusId=active?null:getPlayerKey(card);
    if(!saveToSlot(AUTO_SLOT)){
      GameState.focusId=previous;
      showSaveToast('存檔失敗，未變更培養對象');
      return;
    }
    renderCardTraining(card);
    renderHomeTraining();
    showSaveToast(active?'已取消重點培養':cardLabel(card)+' 每場額外 +'+TRAINING.focus+' XP');
  };
}

function careerHTML(card){
  const c=GameState.career?.[getPlayerKey(card)];
  if(!c?.g)return '<div class="cv-none">還沒出賽</div>';
  const cells=card.pit
    ?[['出賽',c.g],['失分率',c.outs?((c.ra||0)*27/c.outs).toFixed(2):'—'],['三振',c.k||0],['局數',inningsPitched(c.outs||0)]]
    :[['出賽',c.g],['打擊率',c.ab?((c.h||0)/c.ab).toFixed(3).replace(/^0/,''):'—'],['全壘打',c.hr||0],['打點',c.rbi||0]];
  return `<div class="cv-grid">${cells.map(([label,value])=>`<div class="cv-cell"><small>${label}</small><b>${value}</b></div>`).join('')}</div>
    <div class="cv-mvp"><span>單場 MVP</span><span>${c.mvp||0} 次</span></div>`;
}
function showDetail(p,context=null,initialTab='tab-base'){
  const owned=getOwnedPlayer(p);
  p=owned||p;
  detailContext=context;
  const rs=RAR[p.rar]||RAR.h;const defs=p.pit?P_STATS:B_STATS;
  // 更新 detail-sheet 等級邊框
  const sheet=document.querySelector('.detail-sheet');
  // 根據等級設定 sheet 背景色與邊框
  const rarTheme={
    h:{bg1:'#fffdf6',accent:'#8f6200',bg2:'#fff8df',bg3:'#f7efd0',border:'#d4a017',glow:'0 0 28px rgba(212,160,23,.18)',text:'#201606',text2:'#9b7412',text3:'#7d6730'},
    l:{bg1:'#fcf9ff',accent:'#6d28d9',bg2:'#f4ecff',bg3:'#ece1ff',border:'#8a50d8',glow:'0 0 24px rgba(138,80,216,.16)',text:'#1c1028',text2:'#7d4cc3',text3:'#76618f'},
    r:{bg1:'#f9fbff',accent:'#2458c4',bg2:'#eef4ff',bg3:'#dfe9ff',border:'#4a6acc',glow:'0 0 18px rgba(74,106,204,.14)',text:'#10203f',text2:'#476cc9',text3:'#66789e'},
    x:{bg1:'#fdf7ef',accent:'#8b4513',bg2:'#f5ead9',bg3:'#ead8bf',border:'#8b4513',glow:'0 0 16px rgba(139,69,19,.14)',text:'#3a1a00',text2:'#9a5f2b',text3:'#8a6c4f'},
    c:{bg1:'#fbfffb',accent:'#1f7a3c',bg2:'#f0faef',bg3:'#dff0df',border:'#3a6a3a',glow:'0 0 14px rgba(58,106,58,.12)',text:'#122412',text2:'#3f8248',text3:'#667f66'},
  };
  const th=rarTheme[p.rar]||rarTheme.c;
  const rarLabelMap={h:'HERO',l:'LEGEND',r:'RARE',c:'COMMON',x:'RETRO'};
  const rarAccentMap={
    h:'傳說金卡',
    l:'傳奇紫卡',
    r:'稀有藍卡',
    c:'基礎綠卡',
    x:'復古特別款',
  };
  if(sheet){
    sheet.className=`detail-sheet rar-${p.rar}`;
    sheet.style.cssText=`background:${th.bg1};--ds-accent:${th.accent};--ds-bg:${th.bg1};--ds-bg2:${th.bg2};--ds-bg3:${th.bg3};--ds-text:${th.text};--ds-text2:${th.text2};--ds-text3:${th.text3};--ds-border:rgba(20,20,20,.08);--ds-border2:${th.border};border-color:${th.border};box-shadow:${th.glow}`;
  }
  const ov=document.getElementById('detail-overlay');
  if(ov){ov.style.background=`radial-gradient(circle at 50% 25%,${th.bg2}cc,rgba(0,0,0,.7) 65%)`;}

  const isRetro=p.rar==='x';
  const story=(p.story||'尚無球員故事。').replace(/<hl>/g,'<span class="ds-hl">').replace(/<\/hl>/g,'</span>');
  const rows=defs.map((s,i)=>{
    const val=getAbilityValue(p,i);
    const g=getAbilityGrade(val);
    return `<div class="ds-stat-row"><span class="ds-sn">${s.zh}</span><span class="ds-grade ${g.cls}">${g.lbl}</span><div class="ds-track"><div class="ds-fill" style="background:${s.fill};width:0%;--w:${val}%"></div></div><span class="ds-sv">${val}</span></div>`;
  }).join('');
  const skillCount=(p.skills&&p.skills.length)||0;
  const skills=skillCount
    ?p.skills.map(s=>`<div class="ds-sk"><div class="ds-sk-i">${uiIconFromToken(s.i)}</div><div class="ds-sk-n">${s.n}</div><div class="ds-sk-d">${matchSkillText(s,cardStars(owned))}</div></div>`).join('')
    :`<div class="ds-sk empty"><div class="ds-sk-n">尚無技能資料</div><div class="ds-sk-d">這張卡目前沒有額外技能描述。</div></div>`;
  const inTeam=isInTeam(p);
  const isReplaceContext=['defense','lineup','bench','rotation','bullpen'].includes(detailContext?.type);
  const replaceLabel=detailContext?.type==='rotation'
    ?'更換先發'
    :detailContext?.type==='bullpen'
      ?'更換牛棚'
      :'更換球員';
  const detailActionBtn=!owned
    ?'<button class="ds-btn" disabled>尚未收藏</button>'
    :isReplaceContext&&inTeam
    ?`<button class="ds-btn add" onclick="window._changeTeamFromDetail()">${replaceLabel}</button>`
    :inTeam
      ?`<button class="ds-btn remove" id="ds-team-action">從陣容移除</button>`
      :`<button class="ds-btn add" id="ds-team-action">加入陣容 ＋</button>`;
  const displayName=cardLabel(p);
  const adv=calcAdvanced(p);
  const advHTML=buildAdvHTML(p,adv);
  const summaryHTML=buildDetailSummaryHTML(p,adv);
  detailPlayer=p;
  const lookEditorHTML=buildLookEditorHTML(p);
  const stageOvrColor=isRetro?'#f4d092':rs.c;
  const wmText=jerseyWatermark(p);
  const gMeta=owned?cardGrowth(owned):null;

  document.getElementById('ds-content').innerHTML=`
    <div class="ds-hero-stage" style="background:${rs.stage};--ds-rar-bd:${rs.bd};--ds-pill-bg:${rs.pillBg||rs.bg};--ds-pill-c:${rs.pillC||rs.c}">
      <div class="ds-hero-wm" id="ds-hero-wm">${wmText}</div>
      <div class="ds-hero-fig" id="ds-hero-fig" onclick="openDetailLookTab()" title="點擊調整球員外觀">
        ${buildPlayerPortraitHTML(p,{className:'ds-hero-fig-inner',compact:true})}
      </div>
      <div class="ds-hero-info">
        <div class="ds-hero-pills">
          <span class="ds-hero-rar-pill">${rarLabelMap[p.rar]||rs.lbl}</span>
          ${p.year?`<span class="ds-hero-yr-pill">${cardSeasonLabel(p)}</span>`:''}
        </div>
        <div class="ds-hero-name">${flagIcon(p.nat,{width:18})} ${displayName}</div>
        <div class="ds-hero-en">${p.en?`${p.en} · `:''}${posStr(p)}</div>
        <div class="ds-hero-meta">
          <div class="ds-hero-ovr-box">
            <span class="ds-hero-ovr" style="color:${stageOvrColor}">${p.ovr}</span>
            <span class="ds-hero-ovrl">OVR</span>
          </div>
          <span class="ds-hero-role">${getPlayerArchetypeLabel(p)}</span>
          ${gMeta?`<button type="button" class="ds-hero-lv-pill" onclick="openDetailGrowthTab()">Lv.${gMeta.level}${gMeta.stars?` ★${gMeta.stars}`:''}</button>`:''}
        </div>
      </div>
    </div>
    <div class="ds-hero-strip" style="background:${rs.bd}"></div>
    <div class="ds-tabs">
      <div class="ds-tab active" data-tab="tab-base" onclick="switchDetailTab(this,'tab-base')">能力</div>
      ${owned?`<div class="ds-tab" data-tab="tab-growth" onclick="switchDetailTab(this,'tab-growth')">養成</div>
      <div class="ds-tab" data-tab="tab-career" onclick="switchDetailTab(this,'tab-career')">生涯</div>`:''}
      <div class="ds-tab" data-tab="tab-adv" onclick="switchDetailTab(this,'tab-adv')">進階</div>
      <div class="ds-tab" data-tab="tab-info" onclick="switchDetailTab(this,'tab-info')">故事</div>
      <div class="ds-tab" data-tab="tab-look" onclick="switchDetailTab(this,'tab-look')">外觀</div>
    </div>
    <div class="ds-body-scroll">
      <div class="ds-tab-page show" id="tab-base">
        <div class="ds-stat-list">${rows}</div>
        ${summaryHTML}
        <div class="ds-sk-sec">
          <div class="ds-sk-head"><span>特殊技能</span>${skillCount?`<span class="ds-sk-cnt">${skillCount} 項生效</span>`:''}</div>
          <div class="ds-skills">${skills}</div>
        </div>
      </div>
      ${owned?'<div class="ds-tab-page" id="tab-growth"><div id="ds-growth"></div></div><div class="ds-tab-page" id="tab-career">'+careerHTML(owned)+'</div>':''}
      <div class="ds-tab-page" id="tab-adv">${advHTML}</div>
      <div class="ds-tab-page" id="tab-info">
        <div class="ds-story-head">
          <div class="ds-story-title">球員簡介</div>
          <div class="ds-story-sub">${displayName} ・ ${getPlayerPeakLabel(p)}</div>
        </div>
        <div class="ds-story" style="padding:0;border:none">${story}</div>
      </div>
      <div class="ds-tab-page" id="tab-look">${lookEditorHTML}</div>
    </div>
    <div class="ds-btns">
      <button class="ds-btn" onclick="window._closeDetail()">關閉</button>
      ${detailActionBtn}
    </div>`;
  const bodyScroll=document.querySelector('.detail-sheet .ds-body-scroll');
  if(bodyScroll)bodyScroll.scrollTop=0;
  if(sheet)sheet.scrollTop=0;
  renderCardTraining(owned);
  if(initialTab&&initialTab!=='tab-base'){
    const targetTab=document.querySelector(`#ds-content .ds-tab[data-tab="${initialTab}"]`);
    if(targetTab)switchDetailTab(targetTab,initialTab);
  }
  const action=document.getElementById('ds-team-action');
  if(action&&owned)action.onclick=()=>inTeam?removeFromTeam(owned):addFromDetail(owned);
  document.getElementById('detail-overlay').classList.add('show');
  setTimeout(()=>document.querySelectorAll('.ds-fill').forEach(el=>el.style.width=el.style.getPropertyValue('--w')),80);
}
let detailPlayer=null;
function openDetailLookTab(){
  const tab=document.querySelector('#ds-content .ds-tab[data-tab="tab-look"]');
  if(tab)switchDetailTab(tab,'tab-look');
}
function openDetailGrowthTab(){
  const tab=document.querySelector('#ds-content .ds-tab[data-tab="tab-growth"]');
  if(tab)switchDetailTab(tab,'tab-growth');
}
function buildLookPreviewCardHTML(p){
  const rs=RAR[p.rar]||RAR.c;
  const isXc=p.rar==='x';
  const lastName=p.en?String(p.en).trim().split(/\s+/).slice(-1)[0]:'';
  return `<div class="collection-card look-preview-card rar-${p.rar||'c'}" style="--card-bd:${rs.bd};--card-stage:${rs.stage};--card-accent:${rs.dk||rs.c};--card-pill-bg:${rs.pillBg||rs.bg};--card-pill-c:${rs.pillC||rs.c};border:2px solid ${rs.bd}">
    <div class="collection-card-body">
      <div class="cc-stage-top">
        <span class="cc-year-pill">${cardSeasonLabel(p)}</span>
        <span class="cc-rar-tag">${isXc?'RETRO':rs.lbl}</span>
      </div>
      ${buildPlayerPortraitHTML(p,{className:'cc-fig'})}
    </div>
    <div class="collection-card-foot">
      <div class="cc-name-row">
        <div class="collection-card-name">${flagIcon(p.nat,{width:13})} ${cleanName(p.name)}</div>
        <span class="cc-ovr-num" style="color:${rs.dk||rs.c}">${p.ovr}</span>
      </div>
      <div class="cc-sub-row">
        <span class="collection-card-meta"><span class="card-dot" style="background:${rs.bd}"></span>${posStr(p)}</span>
        <span class="cc-en-last">${lastName}</span>
      </div>
    </div>
  </div>`;
}
let lookEditorCat='face';
function setLookEditorCat(cat){
  lookEditorCat=cat||'face';
  if(!detailPlayer)return;
  const tabLook=document.getElementById('tab-look');
  if(tabLook)tabLook.innerHTML=buildLookEditorHTML(detailPlayer);
}
function buildLookEditorHTML(p){
  const opts=window.PLAYER_LOOK_OPTIONS;
  if(!opts)return '<div class="look-empty">外觀系統載入中...</div>';
  const cur=getPlayerLook(p)||{};
  const info=getPlayerPoseInfo(p,cur);
  const hasCustom=Object.keys(cur).length>0;
  const catDefs=[
    {id:'face',label:'五官配件',fields:['eyewear','face']},
    {id:'acc',label:'飾品裝備',fields:['headgear']},
    {id:'gear',label:'球衣姿勢',fields:['variant','pose']},
    {id:'fx',label:'舞台特效',fields:['backdrop','stage','aura','tone']},
  ];
  if(!catDefs.some(c=>c.id===lookEditorCat))lookEditorCat='face';
  const renderChips=(field,title,items)=>`
    <div class="look-group">
      <div class="look-group-lbl">${title}</div>
      <div class="look-chips">
        ${items.map(item=>{
          const active=(cur[field]||'')===item.id;
          const swatch=item.swatch?`<span class="look-swatch" style="background:${item.swatch}"></span>`:'';
          return `<button type="button" class="look-chip${active?' active':''}${swatch?' has-swatch':''}" onclick="setCurrentPlayerLookField('${field}','${item.id}')">${swatch}${item.label}</button>`;
        }).join('')}
      </div>
    </div>`;
  let activeBody='';
  if(lookEditorCat==='face'){
    const masked=typeof isMaskedSprite==='function'&&isMaskedSprite(info.spriteKey);
    activeBody=`
      ${masked?'<div class="look-note">捕手面罩會遮住眼部與臉部造型</div>':''}
      ${renderChips('eyewear','眼部配件',opts.eyewear)}
      ${renderChips('face','臉部彩繪',opts.face)}`;
  }else if(lookEditorCat==='acc'){
    activeBody=`
      ${renderChips('headgear','帽飾',opts.headgear)}`;
  }else if(lookEditorCat==='gear'){
    activeBody=`
      ${info.team?renderChips('variant','球衣與臉型款',opts.variant):''}
      ${renderChips('pose','動作姿勢',opts.pose)}`;
  }else{
    activeBody=`
      ${renderChips('backdrop','背景戰紋',opts.backdrop)}
      ${renderChips('stage','腳底底座',opts.stage)}
      ${renderChips('aura','卡面氣場',opts.aura)}
      ${renderChips('tone','光影色調',opts.tone)}`;
  }
  const catTabsHTML=catDefs.map(c=>{
    const cnt=c.fields.filter(f=>Boolean(cur[f])).length;
    return `<button type="button" class="look-cat-btn${lookEditorCat===c.id?' active':''}" onclick="setLookEditorCat('${c.id}')">${c.label}${cnt?`<span class="look-cat-dot">${cnt}</span>`:''}</button>`;
  }).join('');
  return `
    <div class="look-editor">
      <div class="look-toolbar">
        <button type="button" class="look-act-btn primary icon-label" onclick="randomizeCurrentPlayerLook()">${uiIcon('sparkle',{size:12})}隨機造型</button>
        <button type="button" class="look-act-btn icon-label" onclick="resetCurrentPlayerLook()"${hasCustom?'':' disabled'}>${uiIcon('refresh',{size:12})}恢復預設</button>
      </div>
      <div class="look-cat-tabs" role="tablist" aria-label="外觀分類">${catTabsHTML}</div>
      <div class="look-cat-body">${activeBody}</div>
    </div>`;
}
function applyCurrentPlayerLook(nextRaw){
  if(!detailPlayer)return;
  const key=getPlayerKey(detailPlayer);
  const clean=typeof normalizePlayerLook==='function'?normalizePlayerLook(nextRaw):nextRaw;
  if(!playerLooks||typeof playerLooks!=='object')playerLooks={};
  if(clean)playerLooks[key]=clean;
  else delete playerLooks[key];
  autoSave();
  // Live-update detail sheet Hero Stage portrait and badge
  const heroFig=document.getElementById('ds-hero-fig');
  if(heroFig)heroFig.innerHTML=buildPlayerPortraitHTML(detailPlayer,{className:'ds-hero-fig-inner',compact:true});
  const tabLook=document.getElementById('tab-look');
  if(tabLook)tabLook.innerHTML=buildLookEditorHTML(detailPlayer);
  refreshCustomizedViews();
}
function setCurrentPlayerLookField(field,value){
  if(!detailPlayer)return;
  const cur={...(getPlayerLook(detailPlayer)||{})};
  if(value)cur[field]=value;
  else delete cur[field];
  applyCurrentPlayerLook(cur);
}
function randomizeCurrentPlayerLook(){
  if(!detailPlayer||!window.PLAYER_LOOK_OPTIONS)return;
  const opts=window.PLAYER_LOOK_OPTIONS;
  const pick=arr=>arr[Math.floor(Math.random()*arr.length)].id;
  const nonEmpty=arr=>arr.filter(x=>x.id);
  const info=getPlayerPoseInfo(detailPlayer,null);
  const next={
    eyewear:Math.random()<0.65?pick(nonEmpty(opts.eyewear)):'',
    face:Math.random()<0.7?pick(nonEmpty(opts.face)):'',
    headgear:Math.random()<0.55?pick(nonEmpty(opts.headgear)):'',
    variant:info.team?pick(nonEmpty(opts.variant)):'',
    pose:Math.random()<0.25?pick(nonEmpty(opts.pose)):'',
    backdrop:Math.random()<0.7?pick(nonEmpty(opts.backdrop)):'',
    stage:Math.random()<0.65?pick(nonEmpty(opts.stage)):'',
    aura:Math.random()<0.65?pick(nonEmpty(opts.aura)):'',
    tone:Math.random()<0.35?pick(nonEmpty(opts.tone)):'',
  };
  applyCurrentPlayerLook(next);
}
function resetCurrentPlayerLook(){
  if(!detailPlayer)return;
  applyCurrentPlayerLook(null);
}
function refreshCustomizedViews(){
  if(typeof renderCollection==='function')renderCollection();
  if(typeof renderTeam==='function')renderTeam();
  if(typeof renderPlayerList==='function')renderPlayerList();
  if(typeof renderHome==='function')renderHome();
}
function switchDetailTab(tab,pageId){
  const sheet=tab.closest('.detail-sheet');
  sheet.querySelectorAll('.ds-tab').forEach(t=>t.classList.remove('active'));
  tab.classList.add('active');
  sheet.querySelectorAll('.ds-tab-page').forEach(p=>p.classList.remove('show'));
  document.getElementById(pageId).classList.add('show');
  const body=sheet.querySelector('.ds-body-scroll');
  if(body)body.scrollTop=0;
}
window._closeDetail=()=>{detailContext=null;detailPlayer=null;_detailOverlay.classList.remove('show');};
window.closeDetailBg=(e)=>{if(e.target===_detailOverlay)window._closeDetail();};
window._changeTeamFromDetail=()=>{
  if(!detailContext)return;
  const idx=detailContext.idx;
  const pos=detailContext.pos;
  const type=detailContext.type;
  window._closeDetail();
  if(type==='defense'||type==='lineup'){
    startPick('lineup',idx,{filter:pos,lockFilter:true});
    return;
  }
  if(type==='bench'){
    startPick('bench',idx);
    return;
  }
  if(type==='rotation'){
    startPick('rotation',idx,{filter:'SP',lockFilter:true});
    return;
  }
  if(type==='bullpen'){
    const filter=pos==='CP'?'CP':'RP';
    startPick('bullpen',idx,{filter,lockFilter:true});
  }
};
function addFromDetail(p){
  window._closeDetail();
  addPlayer(p);
}
// 玩家自己移除的位子就留空，不自動補人，否則常會把同一位又補回來
function removeFromTeam(p){
  clearExistingPlayerFromTeam(p);
  window._closeDetail();
  refreshTeamUI({save:true});
}

/* ═══ SCOUT SYSTEM ═══ */
const MAX_SCOUTS=3;

const SCOUT_DEFS=[
  {id:'s1',name:'陳志明',en:'Scout Chen',lv:1,maxLv:5,icon:'scout',
   desc:'初級球探，擅長亞洲市場，CPB出身。',
   quality:'COMMON/RARE為主',rarWeights:{c:0.55,r:0.35,l:0.08,h:0.02},
   cost:200,upgCost:500,dispatchTime:3},
  {id:'s2',name:'Roberto Silva',en:'Scout Silva',lv:1,maxLv:5,icon:'scout',
   desc:'資深球探，拉丁美洲人脈豐富，曾在MLB任職。',
   quality:'RARE為主',rarWeights:{c:0.30,r:0.48,l:0.17,h:0.05},
   cost:500,upgCost:1200,dispatchTime:2},
  {id:'s3',name:'Marcus Johnson',en:'Scout Johnson',lv:1,maxLv:5,icon:'scout',
   desc:'精英球探，前MLB球探部門主任，找到頂尖球員的機率最高。',
   quality:'LEGEND/HERO機率大增',rarWeights:{c:0.15,r:0.40,l:0.33,h:0.12},
   cost:1000,upgCost:3000,dispatchTime:1},
];

const SCOUT_REGIONS=[
  {id:'tw',flag:'🇹🇼',name:'台灣',desc:'CPBL / 台灣旅外',nations:['🇹🇼']},
  {id:'jp',flag:'🇯🇵',name:'日本/韓國',desc:'NPB/KBO 精英',nations:['🇯🇵','🇰🇷']},
  {id:'latam',flag:'globe',name:'拉丁美洲',desc:'多明尼加/委內瑞拉',nations:['🇩🇴','🇻🇪','🇵🇷','🇨🇺']},
  {id:'us',flag:'🇺🇸',name:'北美',desc:'MLB 球員',nations:['🇺🇸']},
  {id:'global',flag:'globe',name:'全球',desc:'任意國籍，驚喜更多',nations:['🇹🇼','🇯🇵','🇰🇷','🇺🇸','🇩🇴','🇻🇪','🇵🇷','🇨🇺']},
];

// state
let myScouts=SCOUT_DEFS.map(s=>({...s,dispatched:false,doneIn:0,doneAt:0,searchMode:null,region:null,candidate:null}));
let dispatchingScoutId=null;
let selRegionId=null;
const SCOUT_MINUTE_PER_STEP=10;

function getScoutLevel(scout){
  // 只由等級算出，不改 SCOUT_DEFS 的初始權重；每升一級的幅度和以前一樣
  const up=scout.lv-1,base=scout.rarWeights;
  return {
    c:Math.max(0.05,base.c-up*0.09),
    r:base.r+up*0.04,
    l:base.l+up*0.04,
    h:Math.min(0.30,base.h+up*0.02),
  };
}
function getScoutDurationMs(scout){
  return scout.dispatchTime*SCOUT_MINUTE_PER_STEP*60*1000;
}
function formatScoutEta(ms){
  const totalSec=Math.max(0,Math.ceil(ms/1000));
  const mins=Math.floor(totalSec/60);
  const secs=totalSec%60;
  return `${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
}
function getScoutRemainingMs(scout){
  if(!scout.dispatched||scout.candidate)return 0;
  if(!scout.doneAt&&scout.doneIn>0){
    scout.doneAt=Date.now()+scout.doneIn*getScoutDurationMs(scout);
    scout.doneIn=0;
  }
  if(scout.doneAt)return Math.max(0,scout.doneAt-Date.now());
  return Math.max(0,(scout.doneIn||0)*getScoutDurationMs(scout));
}
function completeScoutSearch(scout){
  if(!scout||scout.candidate)return;
  const p=rollScoutPlayer(scout,scout.region);
  scout.doneIn=0;
  scout.doneAt=0;
  scout.searchMode=null;
  if(p){
    scout.candidate=p;
    scoutCandidates.push({...p,_fromScout:scout.id,_scoutName:scout.name});
  }else{
    // 找不到球員（該地區無可用球員）→ 球探回到空閒
    scout.dispatched=false;
    scout.region=null;
    scout.candidate=null;
  }
  return p;
}
function resolveScoutTimers(){
  let anyDone=false;
  myScouts.forEach(scout=>{
    if(scout.dispatched&&!scout.candidate&&getScoutRemainingMs(scout)<=0){
      completeScoutSearch(scout);
      anyDone=true;
    }
  });
  return anyDone;
}
function ensureScoutCountdownLoop(){
  if(scoutCountdownTimer)return;
  scoutCountdownTimer=setInterval(()=>{
    const active=myScouts.some(scout=>scout.dispatched&&!scout.candidate);
    if(!active)return;
    const anyDone=resolveScoutTimers();
    if(anyDone){
      renderScoutScreen();
      // 若 gacha/scout 頁面開著，自動切到搜尋結果 tab
      if(document.getElementById('sc-gacha')?.classList.contains('show')&&recruitTab==='scout'){
        const candidateTab=document.querySelectorAll('.scout-tab')[1];
        if(candidateTab)switchScoutTab(candidateTab,'stab-candidates');
      }
      showSaveToast('球探回報了！');
      autoSave();
      return;
    }
    if(document.getElementById('sc-gacha')?.classList.contains('show')&&recruitTab==='scout'){
      renderScoutScreen();
    }
  },1000);
}

// 這個地區還沒收藏、也不在搜尋結果裡的球員
function scoutPool(region){
  const reg=SCOUT_REGIONS.find(r=>r.id===region);
  const nats=reg?reg.nations:['🇺🇸'];
  // 篩選對應國籍球員（排除已在候選、已在收藏）
  const candKeys=new Set(scoutCandidates.map(p=>p.name+'|'+(p.year??'')));
  const collKeys=new Set(collection.map(p=>p.name+'|'+(p.year??'')));
  const pool=ALL_PLAYERS.filter(p=>
    nats.includes(p.nat)&&
    !candKeys.has(p.name+'|'+(p.year??''))&&
    !collKeys.has(p.name+'|'+(p.year??''))
  );
  return pool;
}
function rollScoutPlayer(scout,region){
  const pool=scoutPool(region);
  if(!pool.length)return null;
  // 依稀有度權重篩選
  const weights=getScoutLevel(scout);
  const total=weights.c+weights.r+weights.l+weights.h;
  let roll=Math.random()*total;
  let targetRar='c';
  if(roll<weights.h)targetRar='h';
  else if(roll<weights.h+weights.l)targetRar='l';
  else if(roll<weights.h+weights.l+weights.r)targetRar='r';
  const rarPool=pool.filter(p=>p.rar===targetRar);
  const src=rarPool.length?rarPool:pool;
  return {...src[Math.floor(Math.random()*src.length)],_scoutId:scout.id,_region:region};
}

function switchScoutTab(tab,pageId){
  if(!tab)return;
  tab.closest('.scout-tabs')?.querySelectorAll('.scout-tab').forEach(t=>t.classList.remove('active'));
  tab.classList.add('active');
  ['stab-scouts','stab-candidates'].forEach(id=>{
    const el=document.getElementById(id);if(el){el.style.display=id===pageId?'flex':'none';el.style.flexDirection='column';}
  });
  if(pageId==='stab-candidates')renderCandidates();
}

function renderScoutScreen(){
  resolveScoutTimers();
  const gemEl=document.getElementById('gem-scout')||document.getElementById('gem-gacha');
  if(gemEl)gemEl.textContent=gems.toLocaleString();
  renderScoutSlots();
  renderScoutList();
  ensureScoutCountdownLoop();
}

function renderScoutSlots(){
  // 只列出搜尋中或有結果的球探；空閒的在下面的球探卡就看得到
  const row=document.getElementById('scout-slots-row');row.innerHTML='';
  const busy=myScouts.filter(scout=>scout.dispatched);
  row.hidden=!busy.length;
  busy.forEach(scout=>{
    const slot=document.createElement('div');
    if(scout.candidate){
      slot.className='scout-slot done';
      slot.innerHTML=`<div class="ss-fig">${buildPlayerPortraitHTML(scout.candidate,{compact:true})}</div><div class="ss-name" style="font-size:12px">${scout.candidate.name}</div><div class="ss-sub">點擊查看</div>`;
      slot.onclick=()=>{switchScoutTab(document.querySelector('.scout-tab:nth-child(2)'),'stab-candidates');};
    } else {
      slot.className='scout-slot active';
      const reg=SCOUT_REGIONS.find(r=>r.id===scout.region);
      slot.innerHTML=`<div class="sc-av ss-face">${scoutFaceHTML(scout)}</div><div class="ss-name">${scout.name}</div><div class="ss-sub">${reg?reg.name:'搜尋中'}</div><div class="ss-timer">剩 ${formatScoutEta(getScoutRemainingMs(scout))}</div>`;
    }
    row.appendChild(slot);
  });
}

function renderScoutList(){
  const sec=document.getElementById('stab-scouts');sec.innerHTML='';
  myScouts.forEach(scout=>{
    const card=document.createElement('div');card.className='scout-card';
    card.innerHTML=`
      <div class="sc-top">
        <div class="sc-av">${scoutFaceHTML(scout)}</div>
        <div class="sc-inf">
          <div class="sc-name">${scout.name}</div>
          ${scout.en===scout.name?'':`<div class="sc-role">${scout.en}</div>`}
        </div>
        <div class="sc-lv"><div class="sc-lv-num">Lv.${scout.lv}</div><div class="sc-lv-lbl">/${scout.maxLv}</div></div>
      </div>
      <div class="sc-tags">
        <span class="sc-tag time">免費 ${scout.dispatchTime*SCOUT_MINUTE_PER_STEP} 分鐘</span>
        <span class="sc-tag qual">${scout.quality}</span>
        <span class="sc-tag fast icon-label">快速完成 ${uiIcon('gem')} ${scout.cost}</span>
      </div>
      <div class="sc-actions">
        <button class="sc-btn dispatch" ${scout.dispatched?'disabled':''} onclick="openDispatch('${scout.id}')">${scout.dispatched&&scout.candidate?`${uiIcon('check')} 已有回報`:scout.dispatched?`${uiIcon('scout')} 搜尋中...`:`${uiIcon('scout')} 開始搜尋`}</button>
        <button class="sc-btn upgrade" ${scout.lv>=scout.maxLv?'disabled':''} onclick="askUpgradeScout('${scout.id}')">升級 ${uiIcon('gem')} ${scout.upgCost}</button>
      </div>`;
    sec.appendChild(card);
  });
}

function openDispatch(scoutId){
  const scout=myScouts.find(s=>s.id===scoutId);
  if(!scout||scout.dispatched)return;
  dispatchingScoutId=scoutId;selRegionId=null;
  document.getElementById('db-scout-icon').innerHTML=scoutFaceHTML(scout);
  document.getElementById('db-scout-name').textContent=scout.name+' · 選擇地區';
  document.getElementById('dispatch-confirm-btn').disabled=true;
  document.getElementById('dispatch-free-btn').disabled=true;
  document.getElementById('dispatch-free-btn').textContent=`免費 · ${scout.dispatchTime*SCOUT_MINUTE_PER_STEP} 分鐘`;
  document.getElementById('dispatch-confirm-btn').innerHTML=`立即完成 ${uiIcon('gem')} ${scout.cost}`;
  const grid=document.getElementById('region-grid');grid.innerHTML='';
  const selectRegion=(reg,btn)=>{
    selRegionId=reg.id;
    grid.querySelectorAll('.region-btn').forEach(b=>b.classList.remove('selected'));
    btn.classList.add('selected');
    document.getElementById('dispatch-confirm-btn').disabled=false;
    document.getElementById('dispatch-free-btn').disabled=false;
  };
  let firstBtn=null,firstRegion=null;
  SCOUT_REGIONS.forEach(reg=>{
    const btn=document.createElement('div');btn.className='region-btn';
    btn.innerHTML=`<div class="rb-flag">${reg.flag==='globe'?uiIcon('globe'):flagIcon(reg.flag,{width:26})}</div><div class="rb-name">${reg.name}</div><div class="rb-qual">${reg.nations.map(f=>flagIcon(f,{width:15})).join(' ')}</div>`;
    btn.onclick=()=>selectRegion(reg,btn);
    if(!firstBtn){firstBtn=btn;firstRegion=reg;}
    grid.appendChild(btn);
  });
  if(firstBtn&&firstRegion)selectRegion(firstRegion,firstBtn);
  document.getElementById('dispatch-overlay').classList.add('show');
}
function closeDispatch(){document.getElementById('dispatch-overlay').classList.remove('show');dispatchingScoutId=null;selRegionId=null;}

function confirmDispatch(mode='free'){
  if(!dispatchingScoutId||!selRegionId)return;
  const scout=myScouts.find(s=>s.id===dispatchingScoutId);
  const reg=SCOUT_REGIONS.find(r=>r.id===selRegionId);
  if(!scout||!reg)return;
  if(!scoutPool(selRegionId).length){showSaveToast('這個地區的球員都收集到了');return;}
  const cost=mode==='fast'?scout.cost:0;
  if(gems<cost){showSaveToast('寶石不足！需要 '+cost);return;}
  const before={...scout},found=scoutCandidates.slice();
  if(!spendAndSave(cost,()=>{
    scout.dispatched=true;
    scout.region=selRegionId;
    scout.doneIn=0;
    scout.doneAt=Date.now()+getScoutDurationMs(scout);
    scout.candidate=null;
    scout.searchMode=mode;
    if(mode==='fast')completeScoutSearch(scout);
  },()=>{Object.assign(scout,before);scoutCandidates=found;}))return;
  closeDispatch();
  renderScoutScreen();
  if(mode==='fast'){
    const candidateTab=document.querySelectorAll('.scout-tab')[1];
    if(candidateTab)switchScoutTab(candidateTab,'stab-candidates');
    renderCandidates();
    showSaveToast('球探已快速完成，結果已送達');
  }else{
    showSaveToast('免費搜尋已開始');
  }
}

function askUpgradeScout(scoutId){
  const scout=myScouts.find(s=>s.id===scoutId);
  if(scout&&scout.lv<scout.maxLv)confirmSpend(scout.name+' 升到 Lv.'+(scout.lv+1)+'？',scout.upgCost,()=>upgradeScout(scoutId));
}
function upgradeScout(scoutId){
  const scout=myScouts.find(s=>s.id===scoutId);
  if(!scout||scout.lv>=scout.maxLv)return;
  if(gems<scout.upgCost){alert(`寶石不足！需要 ${scout.upgCost} 寶石`);return;}
  if(!spendAndSave(scout.upgCost,()=>{scout.lv++;},()=>{scout.lv--;}))return;
  renderScoutScreen();
}

// 比賽結束後呼叫
function tickScouts(){
  matchCount++;
  if(resolveScoutTimers()){
    renderScoutScreen();
    autoSave();
  }
}

function renderCandidates(){
  const sec=document.getElementById('stab-candidates');sec.innerHTML='';
  if(!scoutCandidates.length){
    sec.innerHTML=`<div style="text-align:center;padding:30px;color:var(--color-text-tertiary);font-size:14px">${uiIcon('mail')} 目前沒有搜尋結果<br>派遣球探後等待回報！</div>`;
    return;
  }
  const candFrag=document.createDocumentFragment();
  scoutCandidates.forEach((p,idx)=>{
    const rs=RAR[p.rar]||RAR.r;
    const card=document.createElement('div');card.className='candidate-card'+(p.rar==='h'||p.rar==='x'?' hot':'');
    card.innerHTML=`
      <div class="nat-banner"></div>
      <div class="cand-body">
        <div class="cand-av" style="background:${rs.stage};border:1.5px solid ${rs.bd}">
          ${buildPlayerPortraitHTML(p,{className:'cand-fig',compact:true})}<span class="cand-nat-flag">${flagIcon(p.nat,{width:16})}</span>
        </div>
        <div class="cand-inf">
          <div class="cand-name">${cardLabel(p)}</div>
          <div class="cand-sub">${posStr(p)} · 由 ${p._scoutName||'球探'} 發現 · ${SCOUT_REGIONS.find(r=>r.id===p._region)?.name||''}</div>
          <div style="display:flex;gap:4px;margin-top:4px">
            <span style="font-size:12px;padding:1px 5px;border-radius:4px;font-weight:700;background:${rs.bg};color:${rs.c}">${rs.lbl}</span>
            <span class="icon-label" style="font-size:12px;padding:1px 5px;border-radius:4px;font-weight:700;background:rgba(90,200,250,.1);color:var(--ink-info)">${uiIcon('scout')}搜尋回報</span>
          </div>
        </div>
        <div>
          <div class="cand-ovr" style="color:${rs.c};font-family:'Bebas Neue',cursive;font-size:24px">${p.ovr}</div>
          <div style="font-size:12px;color:${rs.c};text-align:right">${rs.lbl}</div>
        </div>
      </div>
      <div class="cand-cost">
        <div class="cand-cost-lbl">加入後可直接在收藏與組隊中使用</div>
        <button class="nat-btn" onclick="claimScoutCandidate(${idx})">加入收藏</button>
      </div>`;
    card.querySelector('.cand-av').style.cursor='pointer';
    card.querySelector('.cand-av').onclick=()=>showDetail(p);
    candFrag.appendChild(card);
  });
  sec.innerHTML='';sec.appendChild(candFrag);
}

function claimScoutCandidate(idx){
  const p=scoutCandidates[idx];if(!p)return;
  if(!getOwnedPlayer(p))collection.push({...p});
  scoutCandidates.splice(idx,1);
  const scout=myScouts.find(s=>s.id===p._fromScout);
  if(scout){scout.dispatched=false;scout.candidate=null;scout.region=null;scout.doneIn=0;}
  updateGemDisp();renderCandidates();renderScoutScreen();autoSave();
  showDetail(p);
}

/* ═══ INIT ═══ */
// Refresh a tab kept open across midnight, including after device sleep.
function refreshRewardDay(){
  if(myNation&&GameState.rewards?.daily?.date!==rewardDates().today)renderRewards();
}
document.addEventListener('visibilitychange',refreshRewardDay);
setInterval(refreshRewardDay,30000);
// Load save on startup
const hasSave=loadGame();
if(hasSave&&myNation){
  const _n=getNationConfig(myNation);
  if(_n){
    document.getElementById('nation-screen').classList.add('hide');
    applyNationBranding(_n);
    renderMainScreens();
    updateGemDisp();
    hideAllScreens();
    document.getElementById('sc-home').classList.add('show');
  }else{
    buildNationScreen();
  }
}else{
  buildNationScreen();
}
