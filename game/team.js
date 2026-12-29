function uniqueOwnedCards(){
  return [...new Map(collection.map(p=>[getPlayerKey(p),p])).values()];
}

function autoFillBenchIfPossible(){
  const usedKeys=new Set([...lineup,...bench,...rotation,...bullpen].filter(Boolean).map(getPlayerKey));
  const hitters=uniqueOwnedCards().filter(player=>!isPitcherPlayer(player)&&!usedKeys.has(getPlayerKey(player))).sort((a,b)=>b.ovr-a.ovr);
  for(let i=0;i<getBenchSlotCount();i++){
    if(bench[i])continue;
    const next=hitters.shift();
    if(!next)break;
    bench[i]=next;
    usedKeys.add(getPlayerKey(next));
  }
}

function autoFillBullpenIfPossible(){
  const usedKeys=new Set([...lineup,...bench,...rotation,...bullpen].filter(Boolean).map(getPlayerKey));
  const closerIdx=getCloserIndex();
  const pitchers=uniqueOwnedCards().filter(player=>isPitcherPlayer(player)&&!usedKeys.has(getPlayerKey(player))).sort((a,b)=>b.ovr-a.ovr);
  if(!bullpen[closerIdx]){
    const closerCandidate=pitchers.find(player=>hasPos(player,'CP'))||pitchers.find(player=>hasPos(player,'RP'))||pitchers[0];
    if(closerCandidate){
      bullpen[closerIdx]=closerCandidate;
      usedKeys.add(getPlayerKey(closerCandidate));
      pitchers.splice(pitchers.findIndex(player=>getPlayerKey(player)===getPlayerKey(closerCandidate)),1);
    }
  }
  for(let i=0;i<getBullpenSlotCount();i++){
    if(i===closerIdx)continue;
    if(bullpen[i])continue;
    const next=pitchers.shift();
    if(!next)break;
    bullpen[i]=next;
    usedKeys.add(getPlayerKey(next));
  }
}

function applyTeamViewMode(){
  const screen=document.getElementById('sc-team');
  if(!screen)return;
  screen.classList.toggle('team-view-compact',teamViewMode==='compact');
  const btn=document.getElementById('team-view-btn');
  if(btn)btn.textContent='排列';
  document.querySelectorAll('.team-view-opt').forEach(opt=>{
    opt.classList.toggle('active',opt.dataset.mode===teamViewMode);
  });
  document.querySelectorAll('.team-sort-opt').forEach(opt=>{
    opt.classList.toggle('active',opt.dataset.sort===teamSortMode);
  });
}

function toggleTeamViewMenu(){
  document.getElementById('team-view-menu')?.classList.toggle('show');
}

function closeTeamViewMenu(){
  document.getElementById('team-view-menu')?.classList.remove('show');
}

function setTeamViewMode(mode){
  teamViewMode=mode;
  applyTeamViewMode();
  renderTeam();
  renderPlayerList();
  autoSave();
}

function setTeamSortMode(mode){
  teamSortMode=mode;
  applyTeamViewMode();
  renderPlayerList();
  autoSave();
}

window.addEventListener('click',e=>{
  const wrap=document.querySelector('.team-view-wrap');
  if(!wrap)return;
  if(!wrap.contains(e.target))closeTeamViewMenu();
});

function getWeightedMetric(groups){
  const usable=groups
    .map(group=>{
      const vals=(group.values||[]).filter(v=>Number.isFinite(v));
      return vals.length?{avg:vals.reduce((a,v)=>a+v,0)/vals.length,weight:group.weight}:null;
    })
    .filter(Boolean);
  if(!usable.length)return'--';
  const totalWeight=usable.reduce((a,g)=>a+g.weight,0);
  if(!totalWeight)return'--';
  return Math.round(usable.reduce((a,g)=>a+g.avg*g.weight,0)/totalWeight);
}

function getAssignedOvr(arr,type,startIdx=0){
  const vals=arr.map((p,i)=>p?getEffectiveOvr(p,type,i+startIdx):null).filter(v=>v!==null);
  return vals.length?Math.round(vals.reduce((a,v)=>a+v,0)/vals.length):'--';
}

function getDefenseOvr(arr){
  const f=arr.filter(Boolean).filter(p=>!p.pit&&Array.isArray(p.stats)&&p.stats.length>3&&Number.isFinite(p.stats[3]));
  return f.length?Math.round(f.reduce((a,p)=>a+(p.stats[3]||0),0)/f.length):'--';
}

// 組隊頁與首頁的數字要跟比賽一樣算進組合加成
function withComboBonus(value,percent){
  if(typeof value!=='number'||!percent||typeof applyCoachRating!=='function')return value;
  return applyCoachRating(value,percent);
}

function getBattingSummaryOvr(){
  const starterVals=lineup.map((p,i)=>p?getEffectiveOvr(p,'lineup',i):null).filter(v=>v!==null);
  const benchVals=getActiveBench().map(p=>p?p.ovr:null).filter(v=>v!==null);
  const fx=comboEffects();
  return withComboBonus(getWeightedMetric([
    {values:starterVals,weight:.86},
    {values:benchVals,weight:.14},
  ]),fx.all+fx.bat);
}

function getPitchingSummaryOvr(){
  const rotationVals=rotation.map((p,i)=>p?getEffectiveOvr(p,'rotation',i):null).filter(v=>v!==null);
  const bullpenVals=getActiveBullpen().map((p,i)=>p?getEffectiveOvr(p,'bullpen',i):null).filter(v=>v!==null);
  return withComboBonus(getWeightedMetric([
    {values:rotationVals,weight:.72},
    {values:bullpenVals,weight:.28},
  ]),comboEffects().all);
}

function getDefenseSummaryOvr(){
  const weighted=lineup
    .map((player,idx)=>{
      if(!player||player.pit||!Array.isArray(player.stats)||!Number.isFinite(player.stats[3]))return null;
      return {avg:player.stats[3]||0,weight:DEF_WEIGHTS[DEF_POS[idx]]};
    })
    .filter(Boolean);
  if(!weighted.length)return'--';
  const totalWeight=weighted.reduce((a,g)=>a+g.weight,0);
  return withComboBonus(Math.round(weighted.reduce((a,g)=>a+g.avg*g.weight,0)/totalWeight),comboEffects().def);
}

function getTeamSummaryOvr(){
  const bat=getBattingSummaryOvr();
  const pit=getPitchingSummaryOvr();
  const def=getDefenseSummaryOvr();
  return getWeightedMetric([
    {values:[bat],weight:.46},
    {values:[pit],weight:.34},
    {values:[def],weight:.20},
  ]);
}

function updateTeamHeader(){
  const batCount=[...lineup,...getActiveBench()].filter(Boolean).length;
  const pitCount=[...rotation,...getActiveBullpen()].filter(Boolean).length;
  document.getElementById('t-ovr').textContent=getTeamSummaryOvr();
  document.getElementById('t-bat').textContent=getBattingSummaryOvr();
  document.getElementById('t-pit').textContent=getPitchingSummaryOvr();
  document.getElementById('t-def').textContent=getDefenseSummaryOvr();
  const batCntEl=document.getElementById('t-bat-cnt');
  const pitCntEl=document.getElementById('t-pit-cnt');
  if(batCntEl)batCntEl.textContent=batCount;
  if(pitCntEl)pitCntEl.textContent=pitCount;
}

function switchTeamTab(id){
  document.querySelectorAll('.sub-tab').forEach((t,i)=>t.classList.toggle('active',['bat','pitch','def','pick'][i]===id));
  document.querySelectorAll('.sub-page').forEach(p=>p.classList.remove('show'));
  document.getElementById('sp-'+id)?.classList.add('show');
  if(id==='pick')swapSelection=null;
  closeTeamViewMenu();
  if(id==='pitch')switchPitcherTab(teamPitcherTab);
}

// 先發多早換下來；先發與牛棚的平均寫在分頁上，方便比較
function renderPitchPlan(){
  const seg=document.getElementById('pitch-plan-seg');
  if(!seg)return;
  const plan=sanitizePitchPlan(GameState.pitchPlan);
  document.getElementById('pitch-plan-note').textContent=PITCH_PLANS[plan].note;
  seg.replaceChildren(...Object.entries(PITCH_PLANS).map(([id,p])=>{
    const b=document.createElement('button');
    b.type='button';b.textContent=p.label;b.setAttribute('aria-pressed',String(id===plan));
    b.onclick=()=>{GameState.pitchPlan=id;autoSave();renderPitchPlan();document.querySelector('#pitch-plan-seg [aria-pressed="true"]')?.focus();};
    return b;
  }));
  const avg=list=>{const l=list.filter(Boolean);return l.length?Math.round(l.reduce((s,p)=>s+p.ovr,0)/l.length):'';};
  document.getElementById('rot-avg').textContent=avg(rotation);
  document.getElementById('bull-avg').textContent=avg(getActiveBullpen());
}
function switchPitcherTab(id){
  teamPitcherTab=id;
  document.querySelectorAll('.pitcher-sub-tab').forEach(btn=>{
    btn.classList.toggle('active',btn.dataset.sub===id);
  });
  document.querySelectorAll('.pitcher-sub-page').forEach(page=>page.classList.remove('show'));
  document.getElementById('sp-pitch-'+id)?.classList.add('show');
}

function openDefenseDetail(player,idx){
  showDetail(player,{type:'defense',idx,pos:DEF_POS[idx]});
}

function openDefensePick(idx){
  startPick('lineup',idx,{filter:DEF_POS[idx],lockFilter:true});
}

function buildTeamDetailContext(type,idx){
  return {type,idx,pos:getAssignedSlotPos(type,idx)};
}

function remapBattingOrderForDefenseSwap(fromIdx,toIdx){
  battingOrder=battingOrder.map(posIdx=>{
    if(posIdx===fromIdx)return toIdx;
    if(posIdx===toIdx)return fromIdx;
    return posIdx;
  });
}

function swapTeamSlots(type,fromIdx,toIdx){
  if(fromIdx===toIdx)return;
  if(type==='bat'){
    const tmp=battingOrder[fromIdx];
    battingOrder[fromIdx]=battingOrder[toIdx];
    battingOrder[toIdx]=tmp;
  }else if(type==='defense'){
    const tmp=lineup[fromIdx];
    lineup[fromIdx]=lineup[toIdx];
    lineup[toIdx]=tmp;
    remapBattingOrderForDefenseSwap(fromIdx,toIdx);
  }else if(type==='bench'){
    const tmp=bench[fromIdx];
    bench[fromIdx]=bench[toIdx];
    bench[toIdx]=tmp;
  }else{
    const targetArray=type==='rotation'?rotation:bullpen;
    const tmp=targetArray[fromIdx];
    targetArray[fromIdx]=targetArray[toIdx];
    targetArray[toIdx]=tmp;
  }
  swapSelection=null;
  refreshTeamUI({save:true});
}

function handleTeamSlotSelect(type,idx){
  if(pickMode)return;
  if(!swapSelection){
    swapSelection={type,idx};
    renderTeam();
    return;
  }
  if(swapSelection.type!==type){
    swapSelection={type,idx};
    renderTeam();
    return;
  }
  if(swapSelection.idx===idx){
    swapSelection=null;
    renderTeam();
    return;
  }
  swapTeamSlots(type,swapSelection.idx,idx);
}

function handleTeamSlotDragStart(e,type,idx){
  if(pickMode)return;
  dragSlotContext={type,idx};
  e.dataTransfer.effectAllowed='move';
  e.dataTransfer.setData('text/plain',`${type}:${idx}`);
  e.currentTarget.classList.add('dragging');
}

function handleTeamSlotDragEnd(e){
  e.currentTarget.classList.remove('dragging');
  document.querySelectorAll('.slot.drop-target').forEach(el=>el.classList.remove('drop-target'));
  dragSlotContext=null;
}

function handleTeamSlotDragOver(e,type){
  if(!dragSlotContext||dragSlotContext.type!==type)return;
  e.preventDefault();
  e.dataTransfer.dropEffect='move';
  e.currentTarget.classList.add('drop-target');
}

function handleTeamSlotDragLeave(e){
  e.currentTarget.classList.remove('drop-target');
}

function handleTeamSlotDrop(e,type,idx){
  e.preventDefault();
  e.currentTarget.classList.remove('drop-target');
  if(!dragSlotContext||dragSlotContext.type!==type)return;
  swapTeamSlots(type,dragSlotContext.idx,idx);
  dragSlotContext=null;
}

function getOwnedPlayer(p){
  return p&&collection.find(card=>getPlayerKey(card)===getPlayerKey(p));
}
function isInTeam(p){
  return !!p&&[lineup,bench,rotation,bullpen].some(slots=>
    slots.some(card=>card&&getPlayerKey(card)===getPlayerKey(p)));
}

// 英文名的名字部分另外包起來，小手機只顯示姓，和球員卡一致
function slotSubHTML(p){
  const label=playerSubLabel(p),cut=label.lastIndexOf(' '),dot=label.indexOf('・');
  if(dot<0||cut<dot)return label;
  return label.slice(0,dot+1)+'<span class="sl-gn">'+label.slice(dot+1,cut+1)+'</span>'+label.slice(cut+1);
}
function mkSlot(leftLbl,p,type,idx){
  const actualIdx=type==='bat'?battingOrder[idx]:idx;
  const detailType=type==='bat'?'lineup':type;
  const effectiveType=type==='bat'?'lineup':type;
  const sel=pickMode&&((pickMode.type===effectiveType&&pickMode.idx===actualIdx)||(type==='defense'&&pickMode.type==='lineup'&&pickMode.idx===idx));
  const swapSel=swapSelection&&swapSelection.type===type&&swapSelection.idx===idx;
  const wrap=document.createElement('div');wrap.className='slot-row-wrap';
  const numEl=document.createElement('span');numEl.className='sl-num'+((type==='lineup'||type==='bat')?' is-bat':' is-role');
  if(type==='lineup'||type==='bat'){
    const txt=document.createElement('span');
    txt.className='sl-num-text';
    txt.textContent=leftLbl;
    numEl.appendChild(txt);
  }else{
    numEl.textContent=leftLbl;
  }
  wrap.appendChild(numEl);
  const slot=document.createElement('div');slot.className='slot'+(p?'':' empty')+(sel?' selected':'')+(swapSel?' swap-selected':'');
  slot.dataset.slotType=type;
  slot.dataset.slotIdx=idx;
  if(p){
    const rs=RAR[p.rar];const body=document.createElement('div');body.className='slot-body';
    const effOvr=getEffectiveOvr(p,effectiveType,actualIdx);
    const penalty=getPositionPenalty(p,effectiveType,actualIdx);
    slot.style.border=`1.5px solid ${rs.bd}`;
    slot.style.borderLeft=`4px solid ${rs.bd}`;
    body.innerHTML=`${getPoseSVG(p,20)}<div class="sl-inf" style="cursor:pointer"><div class="sl-nm">${flagIcon(p.nat,{width:15})} ${cardLabel(p)}</div><div class="sl-sub"><span class="sl-poschip">${posStr(p)}</span><span class="sl-sb">${penalty>0?`錯位 -${penalty}・`:''}${slotSubHTML(p)}</span></div></div><span class="sl-rt"><span class="sl-ovr" style="--ovr-d:${p.rar==='x'?'#e6a566':rs.c};--ovr-l:${rs.dk}">${effOvr}</span><span class="sl-rar" style="background:${rs.bg};color:${rs.c};border:1px solid ${rs.bd}">${rs.lbl}</span></span><button type="button" class="sl-rm" aria-label="移除 ${cardLabel(p)}">✕</button>`;
    body.querySelector('.sl-inf').onclick=(e)=>{e.stopPropagation();showDetail(p,buildTeamDetailContext(detailType,actualIdx));};
    body.querySelector('.sl-rm').onclick=(e)=>{
      e.stopPropagation();
      removeFromTeam(p);
    };
    slot.appendChild(body);
    slot.onclick=(e)=>{
      if(e.target.closest('.sl-inf')||e.target.closest('.sl-rm'))return;
      handleTeamSlotSelect(type,idx);
    };
    slot.draggable=!pickMode;
    slot.addEventListener('dragstart',e=>handleTeamSlotDragStart(e,type,idx));
    slot.addEventListener('dragend',handleTeamSlotDragEnd);
    slot.addEventListener('dragover',e=>handleTeamSlotDragOver(e,type));
    slot.addEventListener('dragleave',handleTeamSlotDragLeave);
    slot.addEventListener('drop',e=>handleTeamSlotDrop(e,type,idx));
  }else{
    const ph=document.createElement('div');ph.className='slot-empty-body';
    ph.innerHTML=`<span class="sl-av" style="font-size:15px;opacity:.3">＋</span><div class="sl-inf"><div class="sl-nm" style="color:var(--color-text-tertiary)">點擊選擇</div></div>`;
    slot.appendChild(ph);
    if(type==='bat')slot.onclick=()=>handleTeamSlotSelect(type,idx);
    else slot.onclick=()=>startPick(type==='defense'?'lineup':type,actualIdx);
    slot.addEventListener('dragover',e=>handleTeamSlotDragOver(e,type));
    slot.addEventListener('dragleave',handleTeamSlotDragLeave);
    slot.addEventListener('drop',e=>handleTeamSlotDrop(e,type,idx));
  }
  wrap.appendChild(slot);
  return wrap;
}

function renderDefenseField(container){
  if(!container)return;
  const posClassMap={
    C:'c','1B':'first','2B':'second','3B':'third',SS:'ss',
    LF:'lf',CF:'cf',RF:'rf',DH:'dh'
  };
  const items=DEF_POS.map((pos,i)=>{
    const player=lineup[i];
    const tile=document.createElement('button');
    tile.type='button';
    tile.className=`def-pos-tile ${player?'filled':'empty'} pos-${posClassMap[pos]||'bench'}`;
    if(player){
      const rs=RAR[player.rar]||RAR.c;
      const effOvr=getEffectiveOvr(player,'defense',i);
      const penalty=getPositionPenalty(player,'defense',i);
      tile.style.borderColor=rs.bd;
      tile.draggable=!pickMode;
      tile.innerHTML=`
        <div class="def-pos-label">${pos}</div>
        <div class="def-pos-card">
          <div class="def-pos-name">${cardLabel(player)}</div>
          <div class="def-pos-meta">
            <span class="def-pos-ovr" style="color:${rs.dk}">${effOvr}</span>
            <span class="def-pos-rar" style="background:${rs.bg};color:${rs.c};border:1px solid ${rs.bd}">${rs.lbl}</span>
          </div>
          ${penalty>0?`<div class="def-pos-penalty">錯位 -${penalty}</div>`:''}
        </div>
      `;
      tile.onclick=()=>openDefenseDetail(player,i);
      tile.addEventListener('dragstart',e=>handleTeamSlotDragStart(e,'defense',i));
      tile.addEventListener('dragend',handleTeamSlotDragEnd);
      tile.addEventListener('dragover',e=>handleTeamSlotDragOver(e,'defense'));
      tile.addEventListener('dragleave',handleTeamSlotDragLeave);
      tile.addEventListener('drop',e=>handleTeamSlotDrop(e,'defense',i));
    }else{
      tile.innerHTML=`
        <div class="def-pos-label">${pos}</div>
        <div class="def-pos-empty">＋</div>
      `;
      tile.onclick=()=>openDefensePick(i);
      tile.addEventListener('dragover',e=>handleTeamSlotDragOver(e,'defense'));
      tile.addEventListener('dragleave',handleTeamSlotDragLeave);
      tile.addEventListener('drop',e=>handleTeamSlotDrop(e,'defense',i));
    }
    return tile;
  });
  container.innerHTML=`
    <div class="def-field-wrap">
      <div class="def-field">
        <div class="def-diamond"></div>
        <div class="def-outfield-arc"></div>
      </div>
    </div>
  `;
  const field=container.querySelector('.def-field');
  items.forEach(tile=>field.appendChild(tile));
}

function renderTeam(){
  updateTeamHeader();
  renderTeamCombos();
  const batFrag=document.createDocumentFragment();
  battingOrder.forEach((lineupIdx,i)=>batFrag.appendChild(mkSlot(BAT[i],lineup[lineupIdx],'bat',i)));
  const benchFrag=document.createDocumentFragment();
  getActiveBench().forEach((p,i)=>benchFrag.appendChild(mkSlot(getBenchLabels()[i],p,'bench',i)));
  const rotFrag=document.createDocumentFragment();
  rotation.forEach((p,i)=>rotFrag.appendChild(mkSlot(ROT[i],p,'rotation',i)));
  const bullFrag=document.createDocumentFragment();
  getActiveBullpen().forEach((p,i)=>bullFrag.appendChild(mkSlot(getBullpenLabels()[i],p,'bullpen',i)));
  const bat=document.getElementById('sp-bat-lineup');bat.innerHTML='';bat.appendChild(batFrag);
  const batBench=document.getElementById('sp-bat-bench');batBench.innerHTML='';batBench.appendChild(benchFrag);
  const def=document.getElementById('sp-def');if(def)renderDefenseField(def);
  const rot=document.getElementById('sp-pitch-rot');rot.innerHTML='';rot.appendChild(rotFrag);
  renderPitchPlan();
  const bull=document.getElementById('sp-pitch-bull-list');if(bull){bull.innerHTML='';bull.appendChild(bullFrag);}
  switchPitcherTab(teamPitcherTab);
}

function startPick(type,idx,opts={}){
  pickMode={type,idx};
  document.getElementById('pick-hint').textContent='選擇 '+(type==='lineup'?BAT[idx]:type==='bench'?getBenchLabels()[idx]:type==='rotation'?ROT[idx]:getBullpenLabels()[idx]);
  document.getElementById('pick-banner').classList.add('show');
  if(opts.filter){
    filterPos=opts.filter;
    lockedFilterPos=opts.lockFilter?opts.filter:null;
  }else if(type==='rotation'){
    filterPos='SP';lockedFilterPos=null;
  }else if(type==='bullpen'){
    filterPos=getBullpenLabels()[idx]==='CP'?'CP':'RP';lockedFilterPos=null;
  }else{
    filterPos='全部';lockedFilterPos=null;
  }
  closeTeamViewMenu();
  switchTeamTab('pick');renderFilterTabs();renderPlayerList();
}

function cancelPick(){
  pickMode=null;
  lockedFilterPos=null;
  document.getElementById('pick-banner').classList.remove('show');
  filterPos='全部';
  renderFilterTabs();
  renderPlayerList();
  swapSelection=null;
  renderTeam();
}

const POS_FILTERS=['全部','SP','RP','CP','C','1B','2B','3B','SS','OF','LF','CF','RF','DH'];
const BENCH_FILTERS=['全部','C','1B','2B','3B','SS','OF','LF','CF','RF','DH'];

function renderFilterTabs(){
  const fr=document.getElementById('filter-row');
  const frag=document.createDocumentFragment();
  const filters=lockedFilterPos?[lockedFilterPos]:(pickMode?.type==='bench'?BENCH_FILTERS:POS_FILTERS);
  filters.forEach(f=>{
    const b=document.createElement('button');
    b.className='ftab'+(f===filterPos?' active':'');
    b.textContent=f;
    b.onclick=()=>{
      if(lockedFilterPos)return;
      filterPos=f;
      renderFilterTabs();
      renderPlayerList();
    };
    frag.appendChild(b);
  });
  fr.innerHTML='';
  fr.appendChild(frag);
}

function renderPlayerList(){
  const pl=document.getElementById('player-list');
  if(!pl)return;
  let list=uniqueOwnedCards();
  const ofPos=['LF','CF','RF'];
  const teamKeys=new Set([...lineup,...bench,...rotation,...bullpen].filter(Boolean).map(getPlayerKey));
  const prioritizeAvailableBench=pickMode?.type==='bench';
  if(prioritizeAvailableBench&&filterPos==='全部'){
    list=list.filter(p=>!isPitcherPlayer(p));
  }else if(filterPos!=='全部'){
    list=list.filter(p=>{
      const pa=posArr(p);
      return pa.includes(filterPos)||(ofPos.includes(filterPos)&&pa.includes('OF'));
    });
  }
  const applyBaseSort=(a,b)=>{
    if(prioritizeAvailableBench){
      const aInTeam=teamKeys.has(getPlayerKey(a));
      const bInTeam=teamKeys.has(getPlayerKey(b));
      if(aInTeam!==bInTeam)return aInTeam?1:-1;
    }
    return 0;
  };
  if(teamSortMode==='rarity'){
    const rank={h:5,x:4,l:3,r:2,c:1};
    list.sort((a,b)=>applyBaseSort(a,b)||(rank[b.rar]||0)-(rank[a.rar]||0)||b.ovr-a.ovr||cleanName(a.name).localeCompare(cleanName(b.name),'zh-Hant'));
  }else if(teamSortMode==='acquired'){
    const idxMap=new Map(collection.map((p,i)=>[getPlayerKey(p),i]));
    list.sort((a,b)=>applyBaseSort(a,b)||(idxMap.get(getPlayerKey(b))??-1)-(idxMap.get(getPlayerKey(a))??-1));
  }else{
    list.sort((a,b)=>applyBaseSort(a,b)||b.ovr-a.ovr||cleanName(a.name).localeCompare(cleanName(b.name),'zh-Hant'));
  }
  if(teamViewMode==='compact'){
    const grid=document.createElement('div');
    grid.className='pick-card-grid';
    list.forEach(p=>{
      const inTeam=teamKeys.has(getPlayerKey(p));const rs=RAR[p.rar]||RAR.c;
      const isX=p.rar==='x';
      const card=document.createElement('div');
      card.className='pick-card'+(inTeam?' in-team':'');
      card.style.background=`linear-gradient(180deg,#fffefa 0%,${isX?'#f8efe3':'#f9f6f0'} 100%)`;
      card.style.border=`2px solid ${rs.bd}`;
      card.innerHTML=`
        <div class="pick-card-top" style="background:${rs.bd}"></div>
        <div class="pick-card-body" onclick="showDetail(p)">
          <div class="pick-card-av">${buildPoseMiniCard(p,'lg')}</div>
          <div class="pick-card-pos" style="color:${rs.dk||rs.c}">${posStr(p)}</div>
        </div>
        <div class="pick-card-foot">
          <div class="pick-card-name">${cardLabel(p)}</div>
          <div class="pick-card-meta">
            <span class="pick-card-ovr" style="color:${rs.dk||rs.c}">${p.ovr}</span>
            <span class="pick-card-rar" style="background:${rs.pillBg||rs.bg};color:${rs.pillC||rs.c};border:1px solid ${rs.bd}">${isX?'RETRO':rs.lbl}</span>
          </div>
        </div>
        ${inTeam?'<div class="pick-card-badge">已上陣</div>':'<button class="pick-card-add" type="button">加入</button>'}
      `;
      card.querySelector('.pick-card-body').onclick=(e)=>{e.stopPropagation();showDetail(p);};
      if(!inTeam){
        card.querySelector('.pick-card-add').onclick=(e)=>{e.stopPropagation();addPlayer(p);};
      }
      grid.appendChild(card);
    });
    pl.innerHTML='';
    pl.appendChild(grid);
    return;
  }
  const frag=document.createDocumentFragment();
  list.forEach(p=>{
    const inTeam=teamKeys.has(getPlayerKey(p));const rs=RAR[p.rar]||RAR.c;
    const isX=p.rar==='x';
    const row=document.createElement('div');
    row.className='pick-row'+(inTeam?' in-team':'');
    row.style.border=`1px solid ${rs.bd}`;
    row.innerHTML=`
      <div class="pick-row-accent" style="background:${rs.bd}"></div>
      <div class="pick-row-av" onclick="showDetail(p)">${buildPoseMiniCard(p,'sm')}</div>
      <div class="pick-row-main" onclick="showDetail(p)">
        <div class="pick-row-name-wrap">
          <div class="pick-row-name">${flagIcon(p.nat,{width:15})} ${cardLabel(p)}</div>
          <span class="pick-row-poschip">${posStr(p)}</span>
        </div>
        <div class="pick-row-sub">${playerSubLabel(p)}</div>
      </div>
      <span class="pick-row-ovr" style="color:${rs.dk||rs.c}">${p.ovr}</span>
      <span class="pick-row-rar" style="background:${rs.pillBg||rs.bg};color:${rs.pillC||rs.c};border:1px solid ${rs.bd}">${isX?'RETRO':rs.lbl}</span>
      ${inTeam?'<span class="pick-row-in">已上陣</span>':'<button class="pick-row-add" type="button">加入</button>'}
    `;
    row.querySelector('.pick-row-av').onclick=(e)=>{e.stopPropagation();showDetail(p);};
    row.querySelector('.pick-row-main').onclick=(e)=>{e.stopPropagation();showDetail(p);};
    if(!inTeam){
      row.querySelector('.pick-row-add').onclick=(e)=>{e.stopPropagation();addPlayer(p);};
    }
    frag.appendChild(row);
  });
  pl.innerHTML='';
  pl.appendChild(frag);
}

function clearExistingPlayerFromTeam(player,excludeType=null,excludeIdx=-1){
  const key=getPlayerKey(player);
  lineup.forEach((cur,i)=>{if(cur&&getPlayerKey(cur)===key&&!(excludeType==='lineup'&&excludeIdx===i))lineup[i]=null;});
  bench.forEach((cur,i)=>{if(cur&&getPlayerKey(cur)===key&&!(excludeType==='bench'&&excludeIdx===i))bench[i]=null;});
  rotation.forEach((cur,i)=>{if(cur&&getPlayerKey(cur)===key&&!(excludeType==='rotation'&&excludeIdx===i))rotation[i]=null;});
  bullpen.forEach((cur,i)=>{if(cur&&getPlayerKey(cur)===key&&!(excludeType==='bullpen'&&excludeIdx===i))bullpen[i]=null;});
}

function getAbilityValue(player,index){
  if(!player)return 0;
  if(player.pit)return player.stats?.[index]??0;
  switch(index){
    case 0:return player.stats?.[0]??0;
    case 1:return player.power??player.stats?.[0]??0;
    case 2:return player.stats?.[1]??0;
    case 3:return player.stats?.[2]??0;
    case 4:return player.stats?.[3]??0;
    case 5:return player.stats?.[4]??0;
    default:return 0;
  }
}

/* ══ 全隊戰力與排最強陣容 ══
 * 用比賽真正套用的能力（教練、國家、組合加成都算），打線數字和比賽頁一致。
 */
const DEF_WEIGHTS={C:1.15,'1B':0.82,'2B':1.02,'3B':0.96,SS:1.14,LF:0.9,CF:1.08,RF:0.9,DH:0.45};
const DEF_WEIGHT_TOTAL=DEF_POS.reduce((sum,pos)=>sum+DEF_WEIGHTS[pos],0);
const currentTeam=()=>({lineup:lineup.slice(),bench:bench.slice(),rotation:rotation.slice(),bullpen:bullpen.slice(),battingOrder:battingOrder.slice()});
function setTeam(team){({lineup,bench,rotation,bullpen,battingOrder}=team);}
function withTeam(team,fn){
  const before={lineup,bench,rotation,bullpen,battingOrder};
  setTeam(team);
  try{return fn();}finally{setTeam(before);}
}
const avgOf=list=>list.length?list.reduce((sum,v)=>sum+v,0)/list.length:0;
// score 給排陣比較用：99 封頂後仍分得出高下
function teamPower(team){
  return withTeam(team,()=>{
    const {batBonus,pitBonus,defBonus,mgrBonus}=getCoachBonus(),combo=comboEffects();
    const rate=(type,coach)=>(p,i)=>p?matchPlayerOvr(p,type,i,coach+mgrBonus,{combo}):null;
    const raw=(type,coach)=>(p,i)=>p?(getEffectiveOvr(p,type,i)||40)*(1+(coach+mgrBonus+matchPlayerBonus(p,type,{combo}))/100):40;
    const soft=v=>Math.min(99,v)+v*.05;
    const got=(list,type,coach)=>list.map(rate(type,coach)).filter(v=>v!==null);
    const val=(list,type,coach)=>avgOf(list.map(raw(type,coach)).map(soft));
    const pen=getActiveBullpen(),seats=getActiveBench();
    const def=lineup.reduce((sum,p,i)=>sum+(p?.stats?.[3]||0)*DEF_WEIGHTS[DEF_POS[i]],0)/DEF_WEIGHT_TOTAL;
    const rot=got(rotation,'rotation',pitBonus),relief=got(pen,'bullpen',pitBonus);
    return {
      bat:Math.round(avgOf(got(lineup,'lineup',batBonus))),
      pit:Math.round(rot.length&&relief.length?avgOf(rot)*.72+avgOf(relief)*.28:avgOf(rot)||avgOf(relief)),
      def:applyCoachRating(def,defBonus+combo.def),
      combo:combo.total,
      score:.46*(val(lineup,'lineup',batBonus)*.86+val(seats,'bench',batBonus)*.14)+
        .34*(val(rotation,'rotation',pitBonus)*.72+val(pen,'bullpen',pitBonus)*.28)+
        .2*def*(1+combo.def/100)+combo.clutch*.1,
    };
  });
}
// 每列一個位置、每欄一位球員，找總分最高的分配（匈牙利演算法）
function bestAssignment(value){
  const n=value.length,m=value[0].length,u=Array(n+1).fill(0),v=Array(m+1).fill(0),p=Array(m+1).fill(0),way=Array(m+1).fill(0);
  for(let i=1;i<=n;i++){
    p[0]=i;
    let j0=0;
    const min=Array(m+1).fill(Infinity),used=Array(m+1).fill(false);
    do{
      used[j0]=true;
      const i0=p[j0];
      let delta=Infinity,j1=0;
      for(let j=1;j<=m;j++){
        if(used[j])continue;
        const cur=-value[i0-1][j-1]-u[i0]-v[j];
        if(cur<min[j]){min[j]=cur;way[j]=j0;}
        if(min[j]<delta){delta=min[j];j1=j;}
      }
      for(let j=0;j<=m;j++)if(used[j]){u[p[j]]+=delta;v[j]-=delta;}else min[j]-=delta;
      j0=j1;
    }while(p[j0]);
    do{const j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0);
  }
  const pick=Array(n).fill(-1);
  for(let j=1;j<=m;j++)if(p[j])pick[p[j]-1]=j-1;
  return pick;
}
// 收藏裡最強的一隊：先看能力與守位，再試著湊各種組合加成，取整隊最強的。
function bestTeam(){
  const now=currentTeam(),cards=uniqueOwnedCards();
  const {batBonus,pitBonus,mgrBonus}=getCoachBonus(),none={bat:0,all:0,def:0,clutch:0};
  const home=new Set([...now.lineup,...now.bench,...now.rotation,...now.bullpen].filter(Boolean).map(getPlayerKey));
  const rate=(p,type,coach)=>{const x=p.ovr*(1+(coach+mgrBonus+matchPlayerBonus(p,type,{combo:none}))/100);return Math.min(99,x)+x*.05+(home.has(getPlayerKey(p))?.05:0);};
  const benchN=getBenchSlotCount(),penN=getBullpenSlotCount(),closer=getCloserIndex();
  const W={lineup:.46*.86/9,bench:.46*.14/benchN,rotation:.34*.72/5,bullpen:.34*.28/penN};
  const batters=cards.filter(p=>!isPitcherPlayer(p)).map(p=>{
    const v=rate(p,'lineup',batBonus);
    return {p,seat:v*W.bench,at:DEF_POS.map((pos,i)=>(v-(canCoverPosition(p,pos)?0:60))*W.lineup+(p.stats?.[3]||0)*.2*DEF_WEIGHTS[pos]/DEF_WEIGHT_TOTAL+
      (now.lineup[i]&&getPlayerKey(now.lineup[i])===getPlayerKey(p)?.002:0))};
  });
  const pitchers=cards.filter(isPitcherPlayer).map(p=>{
    const relief=hasPos(p,'RP')||hasPos(p,'CP'),start=hasPos(p,'SP')||!relief;
    const pen=rate(p,'bullpen',pitBonus);
    return {p,start:(rate(p,'rotation',pitBonus)-(start?0:30))*W.rotation,pen:(pen-(relief?0:4))*W.bullpen,close:(pen+(hasPos(p,'CP')?4:0)-(relief?0:4))*W.bullpen};
  });
  const top=(list,n,score)=>list.map(c=>[score(c),c]).sort((a,b)=>b[0]-a[0]).slice(0,n).map(([,c])=>c);
  const build=extra=>{
    const short=[...new Set(DEF_POS.flatMap((_,i)=>top(batters,9,c=>c.at[i]+extra(c.p))))];
    const starters=Array(9).fill(null);
    if(short.length){
      const cols=short.concat(Array(Math.max(0,9-short.length)).fill(null)); // 野手不夠時留空
      bestAssignment(DEF_POS.map((_,i)=>cols.map(c=>c?c.at[i]+extra(c.p):-99))).forEach((j,i)=>{starters[i]=cols[j]?.p||null;});
    }
    const used=new Set(starters);
    const seats=top(batters.filter(c=>!used.has(c.p)),benchN,c=>c.seat+extra(c.p)).map(c=>c.p);
    const rot=top(pitchers,5,c=>c.start+extra(c.p)).map(c=>c.p);
    let rest=pitchers.filter(c=>!rot.includes(c.p));
    const last=top(rest,1,c=>c.close+extra(c.p))[0]?.p||null;
    rest=rest.filter(c=>c.p!==last);
    const pen=top(rest,penN-1,c=>c.pen+extra(c.p)).map(c=>c.p);
    // 原本就在的球員留在原位，換進來的補空格
    const settle=(list,old,size,skip=-1)=>{
      const out=Array(size).fill(null),left=list.slice();
      old.forEach((p,i)=>{
        const at=p&&i!==skip&&i<size?left.findIndex(q=>getPlayerKey(q)===getPlayerKey(p)):-1;
        if(at>=0)out[i]=left.splice(at,1)[0];
      });
      for(let i=0;i<size&&left.length;i++)if(!out[i]&&i!==skip)out[i]=left.shift();
      return out;
    };
    const bullpenNext=settle(pen,now.bullpen,MAX_RESERVE_SLOTS,closer);
    bullpenNext[closer]=last;
    return {lineup:starters,bench:settle(seats,now.bench,MAX_RESERVE_SLOTS),rotation:settle(rot,now.rotation,5),bullpen:bullpenNext,battingOrder:now.battingOrder};
  };
  let best={team:now,power:teamPower(now)};
  const from=best.power.score;
  const tryTeam=team=>{const power=teamPower(team);if(power.score>best.power.score+(best.team===now?.05:1e-9))best={team,power};};
  tryTeam(build(()=>0));
  const groups=new Map();
  for(const p of cards)for(const [key,need] of [[p.nat+'|'+p.year,9],[p.nat,20],['|'+p.year,12]]){
    const g=groups.get(key)||{need,nat:key.startsWith('|')?null:p.nat,year:key.includes('|')?p.year:null,count:0};
    g.count++;groups.set(key,g);
  }
  for(const {need,nat,year,count} of groups.values()){
    if(count<need)continue;
    // 年度代表隊的成員全算，同國其他年份算一半，兩種加成一起湊
    const part=p=>nat&&p.nat!==nat||!nat&&p.year!==year?0:nat&&year!=null&&p.year!==year?.5:1;
    for(const pull of [.01,.03,.08,.2,.6])tryTeam(build(p=>part(p)*pull));
  }
  // 二壘和游擊同國同屆另有加成，拿最後的陣容試換這兩格
  const second=DEF_POS.indexOf('2B'),short=DEF_POS.indexOf('SS'),base=best.team;
  const others=new Set(base.lineup.filter((_,i)=>i!==second&&i!==short));
  const pool=pos=>top(batters.filter(c=>canCoverPosition(c.p,DEF_POS[pos])&&!others.has(c.p)),20,c=>c.at[pos]).map(c=>c.p);
  for(const a of pool(second))for(const b of pool(short)){
    if(a===b||a.nat!==b.nat||a.year!==b.year)continue;
    const next={...base,lineup:base.lineup.slice(),bench:base.bench.slice()};
    const out=[base.lineup[second],base.lineup[short]].filter(p=>p&&p!==a&&p!==b);
    next.lineup[second]=a;next.lineup[short]=b;
    next.bench=next.bench.map(p=>p&&(p===a||p===b)?out.shift()||null:p);
    tryTeam(next);
  }
  if(best.team!==now)best.team={...best.team,battingOrder:keepBattingOrder(now,best.team)};
  return {...best,from,changed:best.team!==now};
}
// 留下來的打者維持原棒次，新球員接替換下的人的棒次
function keepBattingOrder(now,next){
  const slot=new Map(next.lineup.map((p,i)=>[p&&getPlayerKey(p),i]));
  const order=now.battingOrder.map(i=>slot.get(now.lineup[i]&&getPlayerKey(now.lineup[i]))??null);
  const left=next.lineup.map((_,i)=>i).filter(i=>!order.includes(i));
  now.battingOrder.forEach((i,k)=>{if(order[k]===null&&left.includes(i))order[k]=left.splice(left.indexOf(i),1)[0];});
  return order.map(i=>i??left.shift());
}
const powerItems=(a,b)=>[['打線','bat'],['投手','pit'],['守備','def'],['組合','combo','%']].map(([label,key,unit=''])=>({label,from:(unit?'+':'')+a[key]+unit,to:(unit?'+':'')+b[key]+unit,diff:b[key]-a[key]}));
const powerHTML=items=>`<div class="tp-items">${items.map(x=>`<div><small>${x.label}</small>${x.diff?`<span>${x.from}</span> <b class="${x.diff>0?'up':'down'}">${x.to}</b>`:`<b>${x.to}</b>`}</div>`).join('')}</div>`;
// 換人比較視窗：換完後全隊變多少
function swapPreviewHTML(incoming){
  if(!pickMode)return '';
  const before=currentTeam(),after=currentTeam(),key=getPlayerKey(incoming);
  for(const type of ['lineup','bench','rotation','bullpen'])after[type]=after[type].map(p=>p&&getPlayerKey(p)===key?null:p);
  after[pickMode.type][pickMode.idx]=incoming;
  const items=powerItems(teamPower(before),teamPower(after)).filter(x=>x.diff);
  return `<div class="cmp-team"><b>全隊</b>${items.length?powerHTML(items):'<span>不變</span>'}</div>`;
}
let bestPlan=null,teamUndo=null;
const teamKey=team=>JSON.stringify([team.lineup,team.bench,team.rotation,team.bullpen].map(list=>list.map(p=>p?getPlayerKey(p):0)).concat([team.battingOrder]));
// 先發與輪值裡換了誰：優先和同一格被換下的人配對
function starterChanges(now,next){
  return [['lineup',DEF_POS],['rotation',ROT]].flatMap(([type,labels])=>{
    const has=(list,p)=>list.some(q=>q&&getPlayerKey(q)===getPlayerKey(p));
    const out=now[type].map(p=>p&&!has(next[type],p)?p:null);
    const come=next[type].map((p,i)=>({p,i})).filter(({p})=>p&&!has(now[type],p));
    const direct=come.map(({i})=>{const p=out[i];out[i]=null;return p;});
    return come.map(({p,i},k)=>{
      const at=out.findIndex(Boolean),old=direct[k]||(at>=0?out.splice(at,1)[0]:null);
      return {label:labels[i],old,p};
    });
  });
}
function openBestTeam(){
  const now=currentTeam();
  bestPlan=bestTeam();
  if(!bestPlan.changed){renderBestDone('已經是最強陣容');return;}
  const next=bestPlan.team,rows=starterChanges(now,next);
  const inNow=new Set([...now.lineup,...now.bench,...now.rotation,...now.bullpen].filter(Boolean).map(getPlayerKey));
  const reserve=[...next.bench,...next.bullpen].filter(p=>p&&!inNow.has(getPlayerKey(p))).length;
  document.getElementById('best-title').textContent='最強陣容';
  document.getElementById('best-body').innerHTML='<div class="bt-sub">比賽戰力 · 含國家與教練加成</div>'+powerHTML(powerItems(teamPower(now),bestPlan.power))+
    (rows.length?`<div class="bt-list">${rows.map(({label,old,p})=>`<div class="bt-row"><i>${label}</i><span>${old?cleanName(old.name):'空位'}</span><em>${old?.ovr??''}</em><u>→</u><span>${cleanName(p.name)}</span><em class="new">${p.ovr}</em></div>`).join('')}</div>`:'')+
    (reserve?`<div class="bt-more">候補與牛棚另換 ${reserve} 人</div>`:rows.length?'':'<div class="bt-more">只調整守備位置</div>');
  document.getElementById('best-btns').innerHTML='<button class="conf-btn" onclick="closeBestTeam()">取消</button><button class="conf-btn ok" onclick="applyBestTeam()">換上</button>';
  document.getElementById('best-overlay').classList.add('show');
}
function closeBestTeam(){bestPlan=null;replaceWith=null;document.getElementById('best-overlay').classList.remove('show');}
function saveTeam(team){
  const before=currentTeam();
  setTeam(team);
  if(saveToSlot(AUTO_SLOT))return true;
  setTeam(before);syncToState();
  showSaveToast('存檔失敗，陣容沒有更換');
  return false;
}
function applyBestTeam(){
  if(!bestPlan?.changed)return;
  const before=currentTeam(),next=bestPlan.team;
  if(!saveTeam(next)){closeBestTeam();return;}
  teamUndo={team:before,after:teamKey(currentTeam())};
  cancelPick();
  renderBestDone('已換上');
}
function undoBestTeam(){
  if(!teamUndo)return;
  const {team}=teamUndo;
  if(!saveTeam(team))return;
  teamUndo=null;
  closeBestTeam();
  cancelPick();
  showSaveToast('已還原成原本的陣容');
}
// 換好之後：只標出最弱的一格，點了就去挑人
function renderBestDone(title){
  const now=currentTeam(),{batBonus,pitBonus,mgrBonus}=getCoachBonus();
  const slots=[...lineup.map((p,i)=>({p,i,type:'lineup',label:DEF_POS[i],v:p?matchPlayerOvr(p,'lineup',i,batBonus+mgrBonus):0})),
    ...rotation.map((p,i)=>({p,i,type:'rotation',label:ROT[i],v:p?matchPlayerOvr(p,'rotation',i,pitBonus+mgrBonus):0}))];
  const weak=slots.sort((a,b)=>a.v-b.v||(a.p?.ovr||0)-(b.p?.ovr||0))[0];
  const spare=uniqueOwnedCards().some(p=>!isInTeam(p)&&(weak.type==='lineup'?!isPitcherPlayer(p)&&canCoverPosition(p,DEF_POS[weak.i]):isPitcherPlayer(p)&&hasPos(p,'SP')));
  const power=teamPower(now),canUndo=teamUndo&&teamUndo.after===teamKey(now);
  document.getElementById('best-title').textContent=title;
  document.getElementById('best-body').innerHTML='<div class="bt-sub">比賽戰力 · 含國家與教練加成</div>'+powerHTML(powerItems(power,power))+
    `<button type="button" class="bt-weak" ${spare?`onclick="pickWeakSlot('${weak.type}',${weak.i})"`:'disabled'}><small>最弱</small><i>${weak.label}</i><span>${weak.p?cleanName(weak.p.name):'空位'}</span><em>${weak.p?.ovr??''}</em>${spare?'<u>›</u>':''}</button>`;
  document.getElementById('best-btns').innerHTML=(canUndo?'<button class="conf-btn" onclick="undoBestTeam()">還原</button>':'')+'<button class="conf-btn ok" onclick="closeBestTeam()">完成</button>';
  document.getElementById('best-overlay').classList.add('show');
}
function pickWeakSlot(type,idx){
  closeBestTeam();
  startPick(type,idx,type==='lineup'&&DEF_POS[idx]!=='DH'?{filter:DEF_POS[idx]}:{});
}

let _comparePending=null;

function showCompare(current,incoming){
  _comparePending=incoming;
  const defs=current.pit?P_STATS:B_STATS;
  const rsA=RAR[current.rar]||RAR.c;
  const rsB=RAR[incoming.rar]||RAR.c;
  const ovrDiff=incoming.ovr-current.ovr;
  const ovrDiffColor=ovrDiff>0?'#4adb6a':ovrDiff<0?'#f06070':'rgba(255,255,255,.4)';
  const ovrDiffStr=ovrDiff>0?`▲${ovrDiff}`:ovrDiff<0?`▼${Math.abs(ovrDiff)}`:'—';
  const statRows=defs.map((d,i)=>{
    const a=getAbilityValue(current,i),b=getAbilityValue(incoming,i),diff=b-a;
    const diffColor=diff>0?'#4adb6a':diff<0?'#f06070':'var(--color-text-tertiary)';
    const diffStr=diff>0?`+${diff}`:diff<0?`${diff}`:'—';
    return `<div class="cmp-row">
      <div style="display:flex;align-items:center;gap:4px">
        <div class="cmp-bar-wrap" style="flex:1"><div class="cmp-bar" style="width:${Math.round(a/99*100)}%;background:${rsA.c}"></div></div>
        <span class="cmp-val">${a}</span>
      </div>
      <div class="cmp-mid">
        <div class="cmp-lbl">${d.zh}</div>
        <div class="cmp-diff" style="color:${diffColor}">${diffStr}</div>
      </div>
      <div style="display:flex;align-items:center;gap:4px">
        <div class="cmp-bar-wrap" style="flex:1"><div class="cmp-bar" style="width:${Math.round(b/99*100)}%;background:${rsB.c}"></div></div>
        <span class="cmp-val">${b}</span>
      </div>
    </div>`;
  }).join('');
  document.getElementById('compare-content').innerHTML=`
    <div class="cmp-header">
      <div class="cmp-player">
        <div class="cmp-tag">現有球員</div>
        <div class="cmp-name">${cardLabel(current)}</div>
        <div class="cmp-pos">${flagIcon(current.nat,{width:14})} ${posStr(current)}</div>
        <div class="cmp-ovr-row">
          <div class="cmp-ovr" style="color:${rsA.c}">${current.ovr}</div>
          <div class="cmp-rar" style="background:${rsA.bg};color:${rsA.c};border:1px solid ${rsA.bd}">${rsA.lbl}</div>
        </div>
      </div>
      <div class="cmp-vs">
        <div class="cmp-vs-txt">VS</div>
        <div class="cmp-ovr-diff" style="color:${ovrDiffColor}">${ovrDiffStr}</div>
      </div>
      <div class="cmp-player right">
        <div class="cmp-tag new">換入球員</div>
        <div class="cmp-name">${cardLabel(incoming)}</div>
        <div class="cmp-pos">${flagIcon(incoming.nat,{width:14})} ${posStr(incoming)}</div>
        <div class="cmp-ovr-row">
          <div class="cmp-ovr" style="color:${rsB.c}">${incoming.ovr}</div>
          <div class="cmp-rar" style="background:${rsB.bg};color:${rsB.c};border:1px solid ${rsB.bd}">${rsB.lbl}</div>
        </div>
      </div>
    </div>
    ${swapPreviewHTML(incoming)}
    <div class="cmp-body">${statRows}</div>`;
  document.getElementById('compare-overlay').classList.add('show');
}

// 取消比較：如果是從「換下誰」來的，回到那張清單
function cancelCompare(){
  const p=replaceWith;
  closeCompare();
  if(p){pickMode=null;openReplace(p);}
}
function closeCompare(){
  _comparePending=null;
  document.getElementById('compare-overlay').classList.remove('show');
}

function closeCompareBg(e){if(e.target===document.getElementById('compare-overlay'))cancelCompare();}

function confirmCompare(){
  if(!_comparePending)return;
  const p=_comparePending;
  closeCompare();
  doAddPlayer(p);
}

function addPlayer(p){
  p=getOwnedPlayer(p);
  if(!p){showSaveToast('尚未收藏這張卡');return;}
  if(pickMode){
    const{type,idx}=pickMode;
    const cur=type==='lineup'?lineup[idx]:type==='bench'?bench[idx]:type==='rotation'?rotation[idx]:bullpen[idx];
    if(cur){showCompare(cur,p);return;}
  }
  doAddPlayer(p);
}

// 名單滿了：列出可以被換下的人，選了再看比較
let replaceWith=null;
function replaceSlots(p){
  const cover=DEF_POS.map((pos,i)=>canCoverPosition(p,pos)?i:-1).filter(i=>i>=0);
  const pick=(type,title,list,labels,ok=()=>true)=>({title,rows:list.map((cur,idx)=>({type,idx,cur,label:labels[idx]}))
    .filter(r=>r.cur&&ok(r.idx)).sort((a,b)=>a.cur.ovr-b.cur.ovr)});
  const groups=isPitcherPlayer(p)
    ?[...(hasPos(p,'SP')?[pick('rotation','先發',rotation,ROT)]:[]),pick('bullpen','牛棚',getActiveBullpen(),getBullpenLabels())]
    :[pick('lineup','先發',lineup,DEF_POS,i=>cover.includes(i)),pick('bench','候補',getActiveBench(),getActiveBench().map(q=>q?posStr(q):''))];
  return groups.filter(g=>g.rows.length);
}
function openReplace(p){
  replaceWith=p;
  document.getElementById('best-title').textContent='名單已滿，換下誰？';
  document.getElementById('best-body').innerHTML=`<div class="bt-sub">換上 ${cardLabel(p)} · ${posStr(p)} · ${p.ovr}</div><div class="rp-list">`+
    replaceSlots(p).map(g=>`<b>${g.title}</b>`+g.rows.map(r=>`<button type="button" class="bt-weak" onclick="chooseReplace('${r.type}',${r.idx})"><i>${r.label}</i><span>${cardLabel(r.cur)}</span><em>${r.cur.ovr}</em><u>›</u></button>`).join('')).join('')+'</div>';
  document.getElementById('best-btns').innerHTML='<button class="conf-btn" onclick="closeBestTeam()">取消</button>';
  document.getElementById('best-overlay').classList.add('show');
  document.querySelector('#best-body .rp-list')?.scrollTo?.(0,0);
}
function chooseReplace(type,idx){
  const p=replaceWith,cur={lineup,bench,rotation,bullpen}[type][idx];
  if(!p||!cur)return;
  closeBestTeam();
  replaceWith=p;
  pickMode={type,idx};
  showCompare(cur,p);
}

function doAddPlayer(p){
  // 比較視窗確認時再次確認持有狀態。
  p=getOwnedPlayer(p);
  if(!p){showSaveToast('尚未收藏這張卡');return;}
  if(!pickMode){
    if(isInTeam(p))return;
    const closerIdx=getCloserIndex();
    if(hasPos(p,'CP')&&!bullpen[closerIdx]){bullpen[closerIdx]=p;}
    else if(hasPos(p,'RP')){const i=findFirstEmptySlot(bullpen,getBullpenSlotCount(),closerIdx);if(i>=0)bullpen[i]=p;}
    else if(p.pit){const i=rotation.indexOf(null);if(i>=0)rotation[i]=p;else{const j=findFirstEmptySlot(bullpen,getBullpenSlotCount(),closerIdx);if(j>=0)bullpen[j]=p;}}
    else{
      const i=lineup.indexOf(null);
      if(i>=0)lineup[i]=p;
      else{
        const j=findFirstEmptySlot(bench,getBenchSlotCount());
        if(j>=0)bench[j]=p;
      }
    }
    if(!isInTeam(p)){openReplace(p);return;}
    refreshTeamUI({save:true});
    showSaveToast(cleanName(p.name)+' 已加入'+(lineup.includes(p)||rotation.includes(p)?'先發':bench.includes(p)?'候補':'牛棚'));
    return;
  }
  const{type,idx}=pickMode;
  clearExistingPlayerFromTeam(p,type,idx);
  if(type==='lineup')lineup[idx]=p;
  else if(type==='bench')bench[idx]=p;
  else if(type==='rotation')rotation[idx]=p;
  else bullpen[idx]=p;
  pickMode=null;
  lockedFilterPos=null;
  document.getElementById('pick-banner').classList.remove('show');
  if(replaceWith){ // 從「所有球員」換上：留在原本的清單
    replaceWith=null;
    refreshTeamUI({save:true});
    showSaveToast('已換上 '+cleanName(p.name));
    return;
  }
  filterPos='全部';
  if(type==='bench'){
    refreshTeamUI({save:true,switchTab:'bat'});
    return;
  }
  if(type==='rotation'){
    teamPitcherTab='rot';
    refreshTeamUI({save:true,switchTab:'pitch'});
    return;
  }
  if(type==='bullpen'){
    teamPitcherTab='bull';
    refreshTeamUI({save:true,switchTab:'pitch'});
    return;
  }
  refreshTeamUI({save:true,switchTab:'bat'});
}

/* ══ 組合加成（第三階段 3C）══
 * 只看正式出賽名單（先發 9、輪值 5、啟用中的板凳與牛棚）。
 * 效果：bat 打者 OVR %、all 全隊 OVR %、def 守備 %、clutch 七局起分差兩分內的安打與壓制權重 %。
 * 對手不套用。新增組合只要在 COMBO_RULES 加一筆。
 */
const COMBO_CAP=8;
const COMBO_RULES=[
  {id:'year-team',kind:'natYear',name:'年度代表隊',tiers:[[9,{bat:2}],[15,{bat:3}],[20,{bat:5}]]},
  {id:'nation',kind:'nation',name:'國家隊',tiers:[[20,{all:2}],[30,{all:3}]]},
  {id:'same-wbc',kind:'year',name:'同屆默契',tiers:[[12,{all:3}]]}, // 其中至少 4 人來自其他國家
  {id:'keystone',kind:'keystone',name:'黃金二遊',tiers:[[2,{def:3}]]},
  {id:'champions',kind:'champion',name:'冠軍隊',tiers:[[15,{clutch:3}]]},
];
const COMBO_EFFECT_LABELS={bat:'打擊',all:'全隊',def:'守備',clutch:'關鍵時刻'};
function activeRoster(){
  return [...lineup,...rotation,...getActiveBench(),...getActiveBullpen()].filter(Boolean);
}
function comboNationName(flag){
  return NATIONS.find(n=>n.flag===flag)?.name||flag;
}
// 每種組合只取最好的一組，例如同時有 2023 與 2026 台灣隊時取人數多的。
function comboGroups(rule,roster){
  const count=(keyFn,labelFn)=>{
    const groups=new Map();
    for(const p of roster){
      const key=keyFn(p);
      if(key==null)continue;
      const g=groups.get(key)||{key,count:0,label:labelFn(p)};
      g.count++;groups.set(key,g);
    }
    return [...groups.values()];
  };
  if(rule.kind==='natYear')return count(p=>p.nat+'|'+p.year,p=>p.year+' '+comboNationName(p.nat)+'隊');
  if(rule.kind==='nation')return count(p=>p.nat,p=>comboNationName(p.nat));
  if(rule.kind==='year'){
    // 同屆默契是跨國組合：同一屆只有一個國家時不成立。
    return count(p=>p.year,p=>p.year+' WBC').map(g=>{
      // 至少 4 人來自人數最多的國家以外，避免只放 1 張外國卡就成立。
      const byNat=new Map();
      for(const p of roster)if(String(p.year)===String(g.key))byNat.set(p.nat,(byNat.get(p.nat)||0)+1);
      const others=g.count-Math.max(...byNat.values());
      return others>=4?g:{...g,count:0,raw:g.count,label:g.label+' 跨國 '+others+'/4'};
    });
  }
  if(rule.kind==='champion'){
    const champs=new Set((typeof WBC_ERAS!=='undefined'?WBC_ERAS:[]).map(e=>e.champion+'|'+e.year));
    return count(p=>champs.has(p.nat+'|'+p.year)?p.nat+'|'+p.year:null,p=>p.year+' 冠軍 '+comboNationName(p.nat));
  }
  if(rule.kind==='keystone'){
    const second=lineup[DEF_POS.indexOf('2B')],short=lineup[DEF_POS.indexOf('SS')];
    if(!second||!short)return [];
    const same=second.nat===short.nat&&second.year===short.year;
    return [{key:'keystone',count:same?2:1,
      label:same?second.year+' '+comboNationName(second.nat)+'二遊':'二壘與游擊需同國同屆'}];
  }
  return [];
}
function teamCombos(roster=activeRoster()){
  return COMBO_RULES.map(rule=>{
    const best=comboGroups(rule,roster).sort((a,b)=>b.count-a.count||(b.raw||0)-(a.raw||0))[0]||{count:0,label:rule.name};
    const reached=rule.tiers.filter(([need])=>best.count>=need);
    const tier=reached.at(-1)||null;
    const next=rule.tiers.find(([need])=>best.count<need)||null;
    return {id:rule.id,name:rule.name,label:best.label,count:best.count,
      effect:tier?tier[1]:null,need:next?next[0]:null,nextEffect:next?next[1]:null,
      active:!!tier,max:!next};
  });
}
// 全部組合效果加總後超過 COMBO_CAP 時，等比例縮小。
function comboEffects(combos=teamCombos()){
  const sum={bat:0,all:0,def:0,clutch:0};
  for(const c of combos)if(c.effect)for(const [k,v] of Object.entries(c.effect))sum[k]+=v;
  const total=Object.values(sum).reduce((a,b)=>a+b,0);
  const scale=total>COMBO_CAP?COMBO_CAP/total:1;
  for(const k in sum)sum[k]=Math.round(sum[k]*scale*10)/10;
  return {...sum,total:Math.min(total,COMBO_CAP),raw:total};
}
function comboEffectText(effect){
  return Object.entries(effect||{}).map(([k,v])=>COMBO_EFFECT_LABELS[k]+' +'+v+'%').join('、');
}
function renderTeamCombos(){
  const box=document.getElementById('team-combos');
  if(!box)return;
  const combos=teamCombos();
  const fx=comboEffects(combos);
  const activeCount=combos.filter(c=>c.active).length;
  const summary=box.querySelector('summary');
  summary.textContent='組合加成 '+activeCount+'/'+combos.length+(fx.total?' · 合計 +'+fx.total+'%':'')+(fx.raw>COMBO_CAP?'（已達上限）':'');
  const list=box.querySelector('.combo-list');
  list.replaceChildren();
  for(const c of combos){
    const row=document.createElement('div');
    row.className='combo-row'+(c.active?' on':'');
    const name=document.createElement('b');name.textContent=c.name;
    const info=document.createElement('span');
    info.textContent=c.label+(c.need?' · '+c.count+'/'+c.need:' · 已滿');
    const fxEl=document.createElement('em');
    fxEl.textContent=c.active?comboEffectText(c.effect):'下一階 '+comboEffectText(c.nextEffect);
    row.append(name,info,fxEl);
    list.appendChild(row);
  }
  const note=box.querySelector('.combo-note');
  if(note)note.textContent='合計最多 +'+COMBO_CAP+'%';
}
