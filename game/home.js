// Rewards travel with the same save as the balance and collection.
const FIRST_CLEAR_GEMS=100;
const WEEKLY_DEF=[
  {i:'ball',n:'完成 5 場比賽',key:'match',max:5,gems:100},
  {i:'trophy',n:'贏得 3 場比賽',key:'win',max:3,gems:100},
  {i:'cards',n:'累積抽卡 5 次',key:'pull',max:5,gems:100},
];
const STAR_CHESTS=[[3,50],[10,100],[20,150],[40,200],[60,250],[90,300],[120,500]];
let rewardTab='daily';

function rewardDates(now=new Date()){
  const monday=new Date(now);
  monday.setDate(now.getDate()-(now.getDay()+6)%7);
  return {today:now.toDateString(),week:monday.toDateString()};
}
function rewardState(now=new Date()){
  const {today,week}=rewardDates(now);
  let r=GameState.rewards;
  if(!r||typeof r!=='object'||Array.isArray(r)){
    let legacy;
    try{legacy=JSON.parse(localStorage.getItem('dn_daily'));}catch{}
    if(Array.isArray(legacy?.claimed))legacy.claimed=legacy.claimed.flatMap((v,i)=>v===true?[i]:[]);
    r=GameState.rewards={daily:legacy};
  }
  if(r.daily?.date!==today)r.daily={date:today};
  if(r.weekly?.date!==week)r.weekly={date:week};
  for(const period of [r.daily,r.weekly]){
    if(!Array.isArray(period.claimed))period.claimed=[];
    for(const field of ['pull','match','win']){
      if(!Number.isSafeInteger(period[field])||period[field]<0)period[field]=0;
    }
  }
  if(!Array.isArray(r.first))r.first=[];
  if(!Array.isArray(r.chests))r.chests=[];
  if(!Array.isArray(r.album))r.album=[];
  return r;
}
function getJourneyKey(opp){
  return `${opp._eraYear||opp.era||'na'}|${opp.name}`;
}
function journeyRewards(r){
  let stars=0;
  const unpaid=[];
  const flag=getNationConfig(myNation)?.flag;
  for(const era of PLAYABLE_WBC_ERAS){
    for(const team of era.teams){
      if(team.flag===flag)continue;
      const key=getJourneyKey(team);
      const best=journeyProgress[key];
      if(!Number.isInteger(best)||best<1||best>3)continue;
      stars+=best;
      if(!r.first.includes(key))unpaid.push(key);
    }
  }
  return {stars,unpaid};
}
function recordMatchRewards(win,journeyKey){
  const r=rewardState();
  r.daily.match=1;
  r.weekly.match++;
  if(win)r.weekly.win++;
  if(!win||!journeyKey||r.first.includes(journeyKey))return 0;
  r.first.push(journeyKey);
  return FIRST_CLEAR_GEMS;
}
function rewardRows(r){
  const {daily,weekly}=r;
  const {stars,unpaid}=journeyRewards(r);
  const progress=[daily.pull,daily.match,Number(!!daily.coach)];
  const rows={
    daily:DAILY_DEF.map((d,i)=>({...d,cur:progress[i],paid:daily.claimed.includes(i),
      mark:()=>daily.claimed.push(i)})),
    weekly:WEEKLY_DEF.map((d,i)=>({...d,cur:weekly[d.key],paid:weekly.claimed.includes(i),
      mark:()=>weekly.claimed.push(i)})),
    journey:STAR_CHESTS.map(([max,gems])=>({i:'gift',n:max+' 星寶箱',max,gems,cur:stars,
      paid:r.chests.includes(max),mark:()=>r.chests.push(max)})),
  };
  if(unpaid.length)rows.journey.unshift({i:'trophy',n:'補領 '+unpaid.length+' 隊首勝',max:1,cur:1,
    gems:unpaid.length*FIRST_CLEAR_GEMS,mark:()=>r.first.push(...unpaid)});
  return {rows,stars};
}
function claimReward(tab,index,expected){
  const r=rewardState();
  const row=rewardRows(r).rows[tab]?.[index];
  if(!row||row.n!==expected||row.paid||row.cur<row.max){renderRewards();return;}
  const before=cloneSaveValue(r);
  row.mark();
  gems+=row.gems;
  if(!saveToSlot(AUTO_SLOT)){
    GameState.rewards=before;
    gems-=row.gems;
    syncToState();
    showSaveToast('存檔失敗，請稍後再領取');
    return;
  }
  updateGemDisp();
  addActivity('gift',row.n,'+'+row.gems+' 寶石');
  showSaveToast('已領取 '+row.gems+' 寶石');
  renderHome();
}
function selectRewardTab(tab){
  rewardTab=tab;
  renderRewards();
}
function renderRewards(){
  const r=rewardState();
  const {rows,stars}=rewardRows(r);
  const ready=row=>!row.paid&&row.cur>=row.max;
  const list=document.getElementById('daily-list');
  const free=!r.daily.free;
  for(const [tab,items] of Object.entries(rows)){
    const btn=document.getElementById('reward-'+tab);
    btn.setAttribute('aria-pressed',String(tab===rewardTab));
    btn.classList.toggle('available',items.some(ready)||(tab==='daily'&&free));
  }
  document.getElementById('reward-note').textContent={
    daily:'每天 00:00 重置',weekly:'每週一 00:00 重置',journey:'累積 '+stars+' 星 · 各隊取最高紀錄'
  }[rewardTab];
  const frag=document.createDocumentFragment();
  if(rewardTab==='daily'){
    const ticket=document.createElement('div');
    ticket.className='reward-ticket';
    ticket.innerHTML=`<div class="dr-i">${uiIcon('cards')}</div><div class="dr-inf"><b>標準卡包</b><small>每日免費 1 抽 · 計入保底</small></div><button type="button" ${free?'':'disabled'}>${free?'免費抽一次':'今日已抽'}</button>`;
    ticket.querySelector('button').onclick=drawDailyCard;
    frag.appendChild(ticket);
  }
  if(rewardTab==='journey'){
    const note=document.createElement('div');
    note.className='reward-explainer';
    note.textContent='每屆首次擊敗各隊，結算時加發 '+FIRST_CLEAR_GEMS+' 寶石。';
    frag.appendChild(note);
  }
  rows[rewardTab].forEach((d,index)=>{
    const cur=Math.min(d.cur,d.max);
    const row=document.createElement('div');
    row.className='daily-row'+(d.paid?' done':'');
    const amount=d.gems+' 寶石';
    const label=d.paid?'已領取':ready(d)?'領取 '+amount:amount;
    row.innerHTML=`<div class="dr-i">${uiIconFromToken(d.i)}</div><div class="dr-inf"><div class="dr-n">${d.n} <span>${cur}/${d.max}</span></div><div class="dr-tr"><div class="dr-f" style="width:${100*cur/d.max}%"></div></div></div>`;
    const action=document.createElement(ready(d)?'button':'span');
    action.textContent=label;
    action.className=ready(d)?'dr-claim':'dr-r';
    if(ready(d)){
      const tab=rewardTab;
      action.type='button';
      action.onclick=()=>claimReward(tab,index,d.n);
    }
    row.appendChild(action);
    frag.appendChild(row);
  });
  list.innerHTML='';
  list.appendChild(frag);
  const recruit=document.getElementById('free-standard');
  recruit.disabled=!free;
  recruit.textContent=free?'標準卡包 · 免費抽一次':'標準卡包 · 今日已免費抽取';
}

// ── 代表隊圖鑑：同國同屆收集到人數就能領一次 ──
const ALBUM_TIERS=[[5,50],[10,100],[20,150],['all',500]];
let albumNation=null,albumOpen=null,albumPicking=false,collectionTab='players',albumSizes=null;
function albumTeams(){
  const key=p=>(p._origNat||p.nat)+'|'+p.year;
  const unique=(cards,out={})=>{
    for(const p of cards)if(p)(out[key(p)]??=new Set()).add(getPlayerKey(p));
    return out;
  };
  albumSizes??=unique(ALL_PLAYERS);
  const owned=unique(collection),paid=rewardState().album;
  return Object.entries(albumSizes).map(([id,cards])=>{
    const [flag,year]=id.split('|'),size=cards.size;
    const have=[...owned[id]||[]].filter(k=>cards.has(k)).length;
    const tiers=ALBUM_TIERS.map(([n,gems])=>({id:id+'|'+n,need:n==='all'?size:n,all:n==='all',gems}))
      .filter(t=>!paid.includes(t.id));
    const ready=tiers.filter(t=>have>=t.need);
    return {id,flag,year,size,have,ready,gems:ready.reduce((sum,t)=>sum+t.gems,0),next:tiers.find(t=>have<t.need)};
  }).sort((a,b)=>b.year-a.year);
}
function claimAlbum(id){
  const team=albumTeams().find(t=>t.id===id);
  if(!team?.gems){renderAlbum();return;}
  const r=rewardState(),before=r.album.slice();
  r.album.push(...team.ready.map(t=>t.id));
  gems+=team.gems;
  if(!saveToSlot(AUTO_SLOT)){
    r.album=before;gems-=team.gems;syncToState();
    showSaveToast('存檔失敗，請稍後再領取');
    return;
  }
  updateGemDisp();
  addActivity('gift',team.year+' '+comboNationName(team.flag)+'圖鑑','+'+team.gems+' 寶石');
  showSaveToast('已領取 '+team.gems+' 寶石');
  setCollectionTab('album');
}
function renderAlbum(teams=albumTeams()){
  const own=getNationConfig(myNation)?.flag;
  albumNation??=own||NATIONS[0].flag;
  const gem=uiIcon('gem',{className:'currency-icon'});
  // 平常只顯示目前的國家，點了才展開其他國
  const dot=on=>on?'<i class="hc-dot"></i>':'';
  const ready=flag=>teams.some(t=>t.flag===flag&&t.gems);
  const now=NATIONS.find(n=>n.flag===albumNation);
  const picker=`<button type="button" class="album-nation" aria-expanded="${albumPicking}" onclick="albumPicking=!albumPicking;renderAlbum()">${flagIcon(now.flag,{width:26})}<b>${now.name}</b><span aria-hidden="true">⌄</span>${dot(NATIONS.some(n=>n.flag!==albumNation&&ready(n.flag)))}</button>`+
    (albumPicking?'<div class="album-nations">'+NATIONS.filter(n=>n.flag!==albumNation).map(n=>`<button type="button" onclick="pickAlbumNation('${n.flag}')">${flagIcon(n.flag,{width:26})}${n.name}${dot(ready(n.flag))}</button>`).join('')+'</div>':'');
  document.getElementById('col-album').innerHTML=albumOpen?albumTeamHTML(teams.find(t=>t.id===albumOpen)):picker+'<div class="album-list">'+
    teams.filter(t=>t.flag===albumNation).map(t=>{
      const line=t.gems?`<button type="button" onclick="claimAlbum('${t.id}')">領取 ${gem} ${t.gems}</button>`:
        t.next?`<span>${t.have} / ${t.next.need}<i>${gem} ${t.next.gems}</i></span>`:'<span>★ 收齊</span>';
      return `<div class="album-team${t.have>=t.size?' full':''}" style="--p:${t.gems||!t.next?100:Math.round(100*t.have/t.next.need)}%"><button type="button" class="album-open" onclick="openAlbumTeam('${t.id}')" aria-label="${t.year} 名單"></button><b>${t.year}</b>${line}</div>`;
    }).join('')+'</div>';
}
function pickAlbumNation(flag){
  albumNation=flag;
  albumPicking=false;
  openAlbumTeam(null);
}
function openAlbumTeam(id){
  albumOpen=id;
  renderAlbum();
  document.getElementById('col-album').scrollTop=0;
}
// 全隊名單，能力高的排前面；還沒收集到的用灰色
function albumTeamHTML(t){
  const owned=new Set(collection.filter(Boolean).map(getPlayerKey));
  const squad=[...new Map(ALL_PLAYERS.filter(p=>p.nat+'|'+p.year===t.id).map(p=>[getPlayerKey(p),p])).values()].sort((a,b)=>b.ovr-a.ovr);
  return `<div class="album-head"><button type="button" onclick="openAlbumTeam(null)" aria-label="返回">‹</button>${flagIcon(t.flag,{width:26})}<b>${t.year}</b><span>${t.have} / ${t.size}</span></div><div class="album-names">`+
    squad.map(p=>{
      const has=owned.has(getPlayerKey(p));
      return `<button type="button"${has?'':' class="miss" aria-label="'+cleanName(p.name)+'，未收集"'} onclick="showDetail(ALL_PLAYERS[${ALL_PLAYERS.indexOf(p)}])"><b>${cleanName(p.name)}</b><span>${posStr(p)}</span><i class="r-${p.rar}">${p.rar==='x'?'RETRO':RAR[p.rar]?.lbl||''}</i><em>${p.ovr}</em></button>`;
    }).join('')+'</div>';
}
function renderCups(){
  const flag=getNationConfig(myNation)?.flag,run=dynastyRun(),titles=WBC2026.titleCount();
  const cup=(on,name,note)=>`<div class="cup${on?' on':''}">${uiIcon('trophy')}<b>${name}</b><small>${note}</small></div>`;
  document.getElementById('col-cups').innerHTML='<div class="cup-grid">'+
    cup(titles,'賽季冠軍',titles?titles+' 次':'未奪冠')+
    cup(run.clears,'王朝全破',run.clears?run.clears+' 次':run.best+' / 6 關')+
    PLAYABLE_WBC_ERAS.map(era=>{
      const teams=era.teams.filter(t=>t.flag!==flag);
      const won=teams.filter(t=>getJourneyStars(t)>0).length;
      return {year:era.year,html:cup(won===teams.length,'征途 '+era.year,won===teams.length?'全勝':won+' / '+teams.length+' 隊')};
    }).sort((a,b)=>b.year-a.year).map(e=>e.html).join('')+'</div>';
}
function setCollectionTab(tab){
  const changed=tab!==collectionTab;
  collectionTab=tab;
  if(changed){albumOpen=null;albumPicking=false;}
  const teams=albumTeams();
  document.getElementById('sc-collection').dataset.tab=tab;
  for(const id of ['players','album','cups'])document.getElementById('col-'+id).hidden=id!==tab;
  document.querySelectorAll('[data-col-tab]').forEach(btn=>{
    const on=btn.dataset.colTab===tab;
    btn.classList.toggle('active',on);
    btn.setAttribute('aria-selected',String(on));
    btn.classList.toggle('dot',btn.dataset.colTab==='album'&&teams.some(t=>t.gems));
  });
  if(tab==='players')renderCollection({fromTop:true});
  else if(tab==='album')renderAlbum(teams);
  else renderCups();
  if(changed)document.getElementById('col-'+tab).scrollTop=0;
}

const ACTS=[
  {i:'sparkle',t:'歡迎加入 Diamond Nations！',s:'',tm:'剛才'},
];

function addActivity(i,t,s){
  ACTS.unshift({i,t,s,tm:'剛才'});
  if(ACTS.length>20)ACTS.pop();
}
const UI_THEME_KEY='dn_theme';
function getUiTheme(){
  try{
    const saved=localStorage.getItem(UI_THEME_KEY);
    if(saved==='light'||saved==='dark')return saved;
  }catch(e){}
  return document.documentElement?.dataset?.theme==='dark'?'dark':'light';
}
// iPhone 頂端（狀態列底下）的顏色必須和畫面最上方實際看到的顏色一致，
// 否則 iOS 26 會把色差混成一條「毛玻璃」。直接取樣頂端元素的實際底色，
// 比賽畫面、彈出視窗與遮罩都會跟著變。
function iosTopFallbackColor(screenId){
  const root=document.documentElement;
  const mode=root.dataset.theme==='dark'?'dark':'light';
  const nationEl=document.getElementById('nation-screen');
  const onboarding=(
    (nationEl&&!nationEl.classList.contains('hide'))||
    document.getElementById('legend-screen')?.classList.contains('show')||
    document.getElementById('lineup-screen')?.classList.contains('show')
  );
  const activeId=screenId||(document.querySelector('.screen.show')?.id?.replace(/^sc-/,'')||'home');
  return onboarding?'#101a30':(activeId==='home'?(mode==='light'?'#ffffff':'#101a30'):(mode==='light'?'#121f37':'#101a30'));
}
function parseCssColor(value){
  const m=String(value||'').match(/rgba?\(([^)]+)\)|#([0-9a-f]{3,8})\b/i);
  if(!m)return null;
  if(m[1]){
    const [r,g,b,a=1]=m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    return [r,g,b,Number.isFinite(a)?a:1];
  }
  let h=m[2];
  if(h.length<=4)h=[...h].map(c=>c+c).join('');
  return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).concat(h.length===8?parseInt(h.slice(6,8),16)/255:1);
}
function sampleTopColor(){
  const shield=document.getElementById('ios-top-shield');
  const y=Math.ceil(shield?.getBoundingClientRect().height||0)+1;
  let el=document.elementFromPoint(Math.round(window.innerWidth/2),y);
  const layers=[];
  for(;el&&el!==document.documentElement;el=el.parentElement){
    const cs=getComputedStyle(el);
    if(cs.display==='none'||cs.visibility==='hidden')continue;
    // 漸層取第一個色標，視為頂端顏色。
    const color=cs.backgroundImage!=='none'&&!cs.backgroundImage.includes('url(')
      ?parseCssColor(cs.backgroundImage):parseCssColor(cs.backgroundColor);
    if(color&&color[3]>0){
      layers.push(color);
      if(color[3]>=1)break;
    }
  }
  if(!layers.length||layers.at(-1)[3]<1)return null;
  let out=layers.pop().slice(0,3);
  while(layers.length){
    const [r,g,b,a]=layers.pop();
    out=[out[0]*(1-a)+r*a,out[1]*(1-a)+g*a,out[2]*(1-a)+b*a];
  }
  return '#'+out.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
}
function syncIosTopChrome(screenId){
  const root=document.documentElement;
  if(!root)return;
  let color=null;
  try{color=sampleTopColor();}catch(e){}
  color=color||iosTopFallbackColor(screenId);
  const shield=document.getElementById('ios-top-shield');
  if(root.style.getPropertyValue('--ios-top-bg')===color&&(!shield||shield.style.backgroundColor))return;
  root.style.setProperty('--ios-top-bg',color);
  if(shield)shield.style.backgroundColor=color;
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute('content',color);
}
// 任何畫面、彈窗或遮罩切換 class / hidden 時，下一個畫格重新取樣。
(function watchIosTopChrome(){
  if(typeof MutationObserver!=='function'||typeof document==='undefined'||!document.body?.nodeType)return;
  let queued=false;
  const queue=()=>{
    if(queued)return;
    queued=true;
    requestAnimationFrame(()=>{queued=false;syncIosTopChrome();});
  };
  new MutationObserver(queue).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class','hidden','style']});
  window.addEventListener?.('resize',queue,{passive:true});
  window.addEventListener?.('pageshow',queue,{passive:true});
  document.addEventListener?.('visibilitychange',queue,{passive:true});
})();
function syncUiThemeControls(theme){
  const mode=theme==='dark'?'dark':'light';
  if(document.documentElement)document.documentElement.dataset.theme=mode;
  syncIosTopChrome();
  const btn=document.getElementById('home-theme-btn');
  if(btn){
    const nextIcon=mode==='dark'?'sun':'moon';
    btn.setAttribute('aria-label',mode==='dark'?'切換白色清爽模式':'切換深色競技模式');
    btn.setAttribute('title',mode==='dark'?'切換白色介面':'切換深色介面');
    if(typeof uiIcon==='function')btn.innerHTML=uiIcon(nextIcon);
  }
  const darkBtn=document.getElementById('theme-opt-dark');
  const lightBtn=document.getElementById('theme-opt-light');
  if(darkBtn)darkBtn.setAttribute('aria-pressed',mode==='dark'?'true':'false');
  if(lightBtn)lightBtn.setAttribute('aria-pressed',mode==='light'?'true':'false');
}
function setUiTheme(theme){
  const mode=theme==='dark'?'dark':'light';
  try{localStorage.setItem(UI_THEME_KEY,mode);}catch(e){}
  syncUiThemeControls(mode);
}
function toggleUiTheme(){
  setUiTheme(getUiTheme()==='dark'?'light':'dark');
}

function renderHome(){
  renderHomeTraining();
  document.getElementById('hc-album-dot').hidden=!albumTeams().some(t=>t.gems);
  syncUiThemeControls(getUiTheme());
  document.getElementById('gem-home').textContent=gems.toLocaleString();
  const nation=getNationConfig(myNation);
  const subEl=document.getElementById('home-nation-sub');
  if(subEl)subEl.textContent=nation?nation.name+' · WBC':'選擇你的國家';
  if(typeof refreshSeasonBannerSub==='function')refreshSeasonBannerSub();

  const ovr=getTeamSummaryOvr();
  const batFilled=lineup.filter(Boolean).length+getActiveBench().filter(Boolean).length;
  const rotFilled=rotation.filter(Boolean).length;
  const bullFilled=getActiveBullpen().filter(Boolean).length;
  const el=id=>document.getElementById(id);
  if(el('hc-ovr'))el('hc-ovr').textContent=ovr;
  if(el('hc-lineup-sub'))el('hc-lineup-sub').textContent=ovr==='--'?'尚未配置陣容':'綜合能力值';
  if(el('hc-bat-cnt'))el('hc-bat-cnt').textContent=batFilled+'/'+(9+getBenchSlotCount());
  if(el('hc-rot-cnt'))el('hc-rot-cnt').textContent=rotFilled+'/5';
  if(el('hc-bull-cnt'))el('hc-bull-cnt').textContent=bullFilled+'/'+getBullpenSlotCount();

  const uniqByKey=list=>Array.from(new Map(list.filter(Boolean).map(player=>[getPlayerKey(player),player])).values());
  const allUnique=uniqByKey(ALL_PLAYERS);
  const myFlag=nation?.flag||null;
  const allCollected=uniqByKey(collection);
  const nationPool=myFlag?allUnique.filter(player=>player.nat===myFlag):[];
  const nationCollected=myFlag?allCollected.filter(player=>player.nat===myFlag):[];
  const allTotal=allUnique.length;
  const allCnt=allCollected.length;
  const allPct=allTotal?Math.min(100,Math.round(allCnt/allTotal*100)):0;
  const nationPct=nationPool.length?Math.min(100,Math.round(nationCollected.length/nationPool.length*100)):0;
  if(el('hc-col-count'))el('hc-col-count').textContent=allCnt;
  if(el('hc-col-sub'))el('hc-col-sub').textContent=`全部 ${allCnt} / ${allTotal}`;
  if(el('hc-col-fill'))el('hc-col-fill').style.width=allPct+'%';
  if(el('hc-col-pct'))el('hc-col-pct').textContent=allPct+'%';
  if(el('hc-col-own'))el('hc-col-own').textContent=myFlag?`${nation?.name||'本國'} ${nationCollected.length} / ${nationPool.length}`:'本國 0 / 0';
  if(el('hc-col-own-fill'))el('hc-col-own-fill').style.width=nationPct+'%';
  if(el('hc-col-own-pct'))el('hc-col-own-pct').textContent=nationPct+'%';

  renderRewards();

  const al=document.getElementById('act-list');
  const alFrag=document.createDocumentFragment();
  ACTS.forEach(a=>{
    const r=document.createElement('div');
    r.className='daily-row';
    r.innerHTML=`<div class="dr-i">${uiIconFromToken(a.i)}</div><div class="dr-inf"><div class="dr-n">${a.t}</div><div class="dr-p">${a.s}</div></div><div style="font-size:11.5px;color:var(--color-text-tertiary)">${a.tm}</div>`;
    alFrag.appendChild(r);
  });
  al.innerHTML='';
  al.appendChild(alFrag);
}
if(typeof document!=='undefined'){syncUiThemeControls(getUiTheme());}
