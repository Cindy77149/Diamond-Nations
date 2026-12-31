/* ============================================================
   Diamond Nations — weekly.js
   每週挑戰：每週一種組隊條件、三個對手。同一週每個人的題目與對手都一樣。
   ============================================================ */
const WEEKLY_PRIZES=[100,150,250];
const WEEKLY_BANDS=[[0,79],[80,83],[84,88]]; // 三個對手的戰力範圍，由弱到強
const ownFlag=()=>getNationConfig(myNation)?.flag;
// bands：這題的對手範圍（沒寫就用 WEEKLY_BANDS）。
// need：先發 10 人（9 位打者＋先發投手）至少幾位符合。bats：只看打者。nations：至少來自幾個國家。
const WEEKLY_THEMES=[
  {name:'平民球隊',rule:'先發 10 人都是 COMMON 或 RARE',need:10,bands:[[0,76],[77,79],[80,82]],ok:p=>['c','r'].includes(p.rar)},
  {name:'飛毛腿',rule:'至少 6 位先發打者速度 75 以上',need:6,bats:true,ok:p=>getAbilityValue(p,3)>=75},
  {name:'本土之光',rule:'先發 10 人都是自己國家的球員',need:10,ok:p=>p.nat===ownFlag()},
  {name:'老將出馬',rule:'至少 6 人是 2006、2009 或 2013 年的卡',need:6,ok:p=>p.year<=2013},
  {name:'重砲打線',rule:'至少 6 位先發打者力量 75 以上',need:6,bats:true,ok:p=>getAbilityValue(p,1)>=75},
  {name:'外籍兵團',rule:'至少 6 人不是自己國家的球員',need:6,ok:p=>p.nat!==ownFlag()},
  {name:'基層出頭',rule:'至少 5 人是 COMMON',need:5,ok:p=>p.rar==='c'},
  {name:'聯合國',rule:'先發 10 人至少來自 5 個國家',need:5,nations:true,ok:()=>true},
];
const Weekly=(()=>{
  let rivalsCache={};
  function weekIndex(now=new Date()){
    const d=new Date(now);
    d.setDate(d.getDate()-(d.getDay()+6)%7);
    return Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5-4)/7);
  }
  const theme=(now)=>WEEKLY_THEMES[(weekIndex(now)+3)%WEEKLY_THEMES.length]; // +3：從 2026-12-28 那週的第一題開始輪
  const daysLeft=(now=new Date())=>7-(now.getDay()+6)%7;
  function state(now){
    const r=rewardState(now);
    if(!Number.isInteger(r.weekly.challenge)||r.weekly.challenge<0||r.weekly.challenge>3)r.weekly.challenge=0;
    if(!Number.isSafeInteger(r.challenges)||r.challenges<0)r.challenges=0;
    return r;
  }
  const step=()=>state().weekly.challenge;
  const total=()=>state().challenges;
  function rivals(){
    const week=weekIndex(),key=week+'|'+myNation;
    if(rivalsCache.key===key)return rivalsCache.list;
    const teams=PLAYABLE_WBC_ERAS.flatMap(era=>era.teams).map(opp=>({opp,str:getOpponentMatchPreviewRatings(opp).overall}));
    const list=(theme().bands||WEEKLY_BANDS).map(([low,high],i)=>{
      const pool=teams.filter(t=>t.str>=low&&t.str<=high);
      let at=(week*7+i*3)%pool.length;
      while(pool[at].opp.flag===ownFlag())at=(at+1)%pool.length; // 抽到自己國家就換下一隊
      const {opp,str}=pool[at];
      return {str,opp:{...opp,_challengeType:'weekly',_week:week,_step:i}};
    });
    rivalsCache={key,list};
    return list;
  }
  const counted=(t,team)=>t.bats?team.lineup:[...team.lineup,team.rotation[0]];
  function met(t,team){
    const list=counted(t,team).filter(Boolean);
    return t.nations?new Set(list.map(p=>p.nat)).size:list.filter(t.ok).length;
  }
  // 收藏裡符合條件的最強陣容。湊不齊時回傳 missing：還差幾位（或幾國）
  function buildTeam(t=theme()){
    const cards=uniqueOwnedCards(),none={bat:0,all:0,def:0,clutch:0};
    const {batBonus,pitBonus,mgrBonus}=getCoachBonus();
    const rate=(p,type,coach)=>p.ovr*(1+(coach+mgrBonus+matchPlayerBonus(p,type,{combo:none}))/100);
    const bats=cards.filter(p=>!isPitcherPlayer(p)).map(p=>({p,ok:t.ok(p),v:rate(p,'lineup',batBonus)}));
    const arms=cards.filter(isPitcherPlayer).map(p=>({p,ok:t.ok(p),v:rate(p,'rotation',pitBonus)-(hasPos(p,'SP')?0:30)-pitcherFatigue(p)*.3}))
      .sort((a,b)=>b.v-a.v);
    if(bats.length<9||!arms.length)return {team:null,missing:Math.max(1,9-bats.length)};
    const at=(c,i)=>c.v-(canCoverPosition(c.p,DEF_POS[i])?0:60)+(c.p.stats?.[3]||0)*.15*DEF_WEIGHTS[DEF_POS[i]];
    // extra：符合條件的球員多給幾分，分數一路加到湊滿為止，這樣犧牲的戰力最少
    const assign=extra=>bestAssignment(DEF_POS.map((_,i)=>bats.map(c=>at(c,i)+(c.ok?extra:0)))).map(j=>bats[j]);
    const score=(line,arm)=>line.reduce((sum,c,i)=>sum+at(c,i),0)+arm.v*2.5;
    let best=null;
    if(t.nations){
      const have=new Set([...bats,...arms].map(c=>c.p.nat)).size;
      if(have<t.need)return {team:null,missing:t.need-have};
      const line=assign(0);let arm=arms[0];
      const nats=()=>{const n=new Map();for(const c of [...line,arm])n.set(c.p.nat,(n.get(c.p.nat)||0)+1);return n;};
      for(let n=nats();n.size<t.need;n=nats()){
        let swap=null;
        const offer=(loss,run)=>{if(!swap||loss<swap.loss)swap={loss,run};};
        line.forEach((old,i)=>{
          if(n.get(old.p.nat)<2)return;
          for(const c of bats)if(!n.has(c.p.nat))offer(at(old,i)-at(c,i),()=>{line[i]=c;});
        });
        if(n.get(arm.p.nat)>1)for(const c of arms)if(!n.has(c.p.nat))offer((arm.v-c.v)*2.5,()=>{arm=c;});
        if(!swap)return {team:null,missing:t.need-n.size};
        swap.run();
      }
      best={line,arm};
    }else{
      const okArm=!t.bats&&arms.find(c=>c.ok);
      const most=Math.min(9,bats.filter(c=>c.ok).length)+(okArm?1:0);
      if(most<t.need)return {team:null,missing:t.need-most};
      for(const arm of new Set([arms[0],okArm||arms[0]])){
        for(const extra of [0,1,2,4,7,12,20,35,60,150]){
          const line=assign(extra);
          if(line.filter(c=>c.ok).length+(!t.bats&&arm.ok?1:0)<t.need)continue;
          const s=score(line,arm);
          if(!best||s>best.s)best={line,arm,s};
          break;
        }
      }
    }
    const used=new Set(best.line.map(c=>c.p)),fill=(list,n)=>[...list,...Array(Math.max(0,n-list.length)).fill(null)].slice(0,n);
    const seats=bats.filter(c=>!used.has(c.p)).sort((a,b)=>b.v-a.v).slice(0,getBenchSlotCount()).map(c=>c.p);
    const rest=arms.filter(c=>c!==best.arm);
    const rot=[best.arm,...rest.filter(c=>hasPos(c.p,'SP')).slice(0,4)].map(c=>c.p);
    const relief=rest.filter(c=>!rot.includes(c.p)).map(c=>({p:c.p,v:rate(c.p,'bullpen',pitBonus)-pitcherFatigue(c.p)*.3-(hasPos(c.p,'RP')||hasPos(c.p,'CP')?0:4)})).sort((a,b)=>b.v-a.v).map(c=>c.p);
    const closer=getCloserIndex(),pen=fill(relief.slice(0,getBullpenSlotCount()),MAX_RESERVE_SLOTS);
    const cp=pen.findIndex((p,i)=>p&&i<getBullpenSlotCount()&&hasPos(p,'CP'));
    if(cp>=0&&cp!==closer)[pen[cp],pen[closer]]=[pen[closer],pen[cp]];
    const team={lineup:best.line.map(c=>c.p),bench:fill(seats,MAX_RESERVE_SLOTS),rotation:fill(rot,5),bullpen:pen,
      battingOrder:best.line.map((c,i)=>[c.v,i]).sort((a,b)=>b[0]-a[0]).map(([,i])=>i)};
    return {team,missing:0};
  }
  // 只在開賽的瞬間換上挑戰陣容，之後立刻還原，平常的陣容不受影響
  function withChallengeTeam(team,run){
    return withTeam(team,()=>{
      fixedStarter=true;
      try{return run();}finally{fixedStarter=false;}
    });
  }
  function play(){
    if(gs&&!gs.done||step()>2)return;
    const {team}=buildTeam();
    if(!team){renderMatchSetup();return;}
    withChallengeTeam(team,()=>startGame({...rivals()[step()].opp}));
    if(gs&&!gs.done)gs.starterIndex=null; // 平常的輪值順序不往下走
  }
  // 贏了才往下一隊；跨週才打完的不算
  function record(opp,win){
    const r=state();
    if(!win||opp._week!==weekIndex()||opp._step!==r.weekly.challenge)return {prize:0,clear:false};
    const prize=WEEKLY_PRIZES[r.weekly.challenge++];
    const clear=r.weekly.challenge===3;
    if(clear)r.challenges++;
    return {prize,clear};
  }
  const headline=()=>theme().name+(step()>2?'　本週完成':'　'+step()+' / 3');
  function renderNext(){
    const btn=document.getElementById('gr-again'),now=step();
    btn.hidden=now>2;
    if(now>2)return;
    const next=rivals()[now].opp,name=document.createElement('small');
    btn.textContent=now>gs.opp._step?'下一隊':'再戰';
    name.innerHTML=flagIcon(next.flag,{width:16})+' '+next.name; // 隊名是程式內的固定資料
    btn.appendChild(name);
  }
  function teamHTML(t,team){
    const power=withChallengeTeam(team,()=>getMyMatchPreviewRatings());
    const row=(label,p,counts)=>`<div class="wk-row${counts&&!t.nations&&t.ok(p)?' ok':''}"><i>${label}</i>${flagIcon(p.nat,{width:18})}<span>${cleanName(p.name)}</span><small>${p.year}</small><b>${p.ovr}</b></div>`;
    return `<details class="wk-team"${teamOpen?' open':''} ontoggle="Weekly.keepOpen(this.open)"><summary>挑戰陣容<b>打線 ${power.batOvr}　先發 ${power.pitOvr}</b></summary>
      ${team.battingOrder.map(i=>row(DEF_POS[i],team.lineup[i],true)).join('')}${row('SP',team.rotation[0],!t.bats)}</details>`;
  }
  let teamOpen=false;
  const keepOpen=open=>{teamOpen=open;};
  function render(detail){
    const t=theme(),now=step(),{team,missing}=buildTeam(t),gem=uiIcon('gem',{className:'currency-icon'});
    const unit=t.nations?'國':'人';
    const rows=rivals().map(({opp,str},i)=>`<div class="run-row ${i<now?'done':i===now?'now':''}"><i>${i+1}</i>${flagIcon(opp.flag,{width:26})}<span>${opp.name}</span>
      ${i<now?'':`<em>${gem} ${WEEKLY_PRIZES[i]}</em>`}<b>${i<now?'✓':str}</b></div>`).join('');
    detail.innerHTML=`<div class="match-detail-card run-card">
      <div class="match-detail-top"><div class="match-detail-title">每週挑戰 <span class="wk-days">剩 ${daysLeft()} 天</span></div>
        <button class="match-detail-close" type="button" onclick="setMatchMode('weekly')" aria-label="關閉每週挑戰詳情">×</button></div>
      <div class="wk-theme"><b>${t.name}</b><span>${t.rule}</span>${now>2?'':`<em class="${team?'ok':''}">${team?`符合 ${met(t,team)} ${unit}`:`還差 ${missing} ${unit}`}</em>`}</div>
      ${now>2?'<div class="wk-done">本週完成，週一換新題目</div>':team?`<button type="button" class="run-go" onclick="Weekly.play()">挑戰第 ${now+1} 隊</button>`:`<button type="button" class="run-go short" onclick="goScreen('gacha')">卡片不夠，去招募 ›</button>`}
      <div class="run-list">${rows}</div>
      ${team&&now<3?teamHTML(t,team):''}</div>`;
  }
  return {weekIndex,theme,rivals,step,total,buildTeam,met,play,record,headline,renderNext,render,keepOpen};
})();
