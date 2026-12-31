import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import vm from 'node:vm';

const root=path.resolve(import.meta.dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const data=name=>JSON.parse(read('data/'+name+'.json'));
const noop=()=>{};

function element(){
  return {
    style:{setProperty:noop},dataset:{},children:[],
    classList:{remove:noop,add:noop,toggle:noop,contains:()=>false},
    setAttribute:noop,addEventListener:noop,querySelector:element,querySelectorAll:()=>[],
    set innerHTML(value){this.html=value;this.children=[];},
    get innerHTML(){return this.html||'';},
    appendChild(child){this.children.push(...(child.fragment?child.children:[child]));},
    append(...items){for(const c of items)if(typeof c==='object')this.appendChild(c);},
    replaceChildren(...items){this.children=[];this.append(...items);},
    prepend(...items){const old=this.children;this.children=[];this.append(...items);this.children.push(...old);},
    remove:noop,focus:noop,closest:()=>null,
  };
}

function game(){
  const nodes={},store=new Map();
  const {eras,plays}=data('eras');
  const {coaches,coachTypes}=data('coaches');
  const ctx=vm.createContext({
    console,assert,RAW_ALL_PLAYERS:data('players'),RAW_NATIONS:data('nations'),
    PACKS:data('packs'),ALL_COACHES:coaches,COACH_TYPES:coachTypes,
    WBC_ERAS:eras,OPPS:eras.at(-1).teams,PLAYS:plays,
    document:{
      getElementById:id=>nodes[id]??=element(),querySelector:element,querySelectorAll:()=>[],
      createElement:element,createDocumentFragment:()=>Object.assign(element(),{fragment:true}),
      body:element(),addEventListener:noop,
    },
    localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    setTimeout:noop,setInterval:noop,clearTimeout:noop,clearInterval:noop,requestAnimationFrame:noop,
    addEventListener:noop,uiIcon:()=>'',uiIconFromToken:()=>'',navigator:{},
  });
  ctx.window=ctx;
  for(const f of ['players-data.js','nations-data.js','game/core.js','game/home.js','game/team.js',
                  'game/gacha.js','game/app.js','game/weekly.js','game/match.js']){
    vm.runInContext(read(f),ctx,{filename:f});
  }
  const run=code=>vm.runInContext(code,ctx);
  run(`
    renderMainScreens=renderTeam=renderPlayerList=()=>{};
    const team=()=>[...lineup,...rotation,...bench,...bullpen].filter(Boolean);
    const ids=cards=>cards.map(getPlayerKey).sort().join(',');
    const startTaiwan=()=>{
      selNation='tw';
      selLegend=getNationConfig(selNation).legends[0];
      finishSetup();
    };
    const ohtani=ALL_PLAYERS.find(p=>p.name.includes('大谷')&&p.year===2026&&hasPos(p,'DH'));
  `);
  return run;
}

test('all 24 legend choices give exactly the 30 cards shown in the preview',()=>{
  game()(`
    assert.equal(NATIONS.length,8);
    const rendered=[];
    openSetupCard=()=>{};
    const starters=getNationStarterPlayers;
    getNationStarterPlayers=(...args)=>{const list=starters(...args);rendered.length=0;rendered.push(...list);return list;};
    for(const nation of NATIONS){
      selNation=nation.id;
      buildLegendScreen();
      const options=document.getElementById('legend-cards').children;
      assert.equal(options.length,3);
      assert.equal(new Set(nation.legends).size,3);
      for(const [index,option] of options.entries()){
        option.onclick();
        assert.equal(selLegend,nation.legends[index]);
        rendered.length=0;
        goLineupStep();
        const rows=document.getElementById('ls-pool').children.filter(el=>el.className.includes('dn-player'));
        assert.equal(rows.length,30);
        finishSetup();
        assert.equal(ids(rendered),ids(collection));
        assert.equal(ids(team()),ids(collection));
        assert.equal(new Set(team().map(getPlayerKey)).size,30);
        assert.equal(new Set(collection.map(getStarterUniqueKey)).size,30);
        assert(collection.every(p=>p.nat===nation.flag));
        assert.equal(collection.filter(p=>p.rar==='x').length,1);
        assert(collection.some(p=>p.name===selLegend&&p.ovr===99));
        assert.equal(collection.filter(isPitcherPlayer).length,14);
        assert(collection.filter(p=>hasPos(p,'C')).length>=2);
        assert(rotation.every(p=>hasPos(p,'SP')));
        assert(hasPos(bullpen[getCloserIndex()],'CP'));
        assert(loadFromSlot(AUTO_SLOT));
        assert.equal(ids(team()),ids(rendered));
        assert(team().every(p=>collection.includes(p)));
      }
    }
    const previous=ids(collection);
    selLegend=getNationConfig('tw').legends[0];
    finishSetup();
    assert.equal(ids(collection),previous);
  `);
});

test('adding to a full roster asks who to replace instead of doing nothing',()=>{
  game()(`
    startTaiwan();
    const free=hit=>{const q=ALL_PLAYERS.find(x=>!isInTeam(x)&&!getOwnedPlayer(x)&&hit(x));const c={...q};collection.push(c);return c;};
    const count=()=>[...lineup,...bench,...rotation,...bullpen].filter(Boolean).length;
    const shown=id=>document.getElementById(id).classList.contains('show');
    const full=count(),ss=free(x=>hasPos(x,'SS'));
    addPlayer(ss);
    assert.equal(count(),full);assert.equal(isInTeam(ss),false);
    assert.match(document.getElementById('best-title').textContent,/換下誰/);
    const slots=replaceSlots(ss).flatMap(g=>g.rows);
    assert(slots.some(r=>r.type==='lineup'&&DEF_POS[r.idx]==='SS'));
    assert(!slots.some(r=>r.type==='lineup'&&DEF_POS[r.idx]==='C'));
    assert(slots.every(r=>['lineup','bench'].includes(r.type)));
    const benchRows=slots.filter(r=>r.type==='bench');assert(benchRows.length&&benchRows.every(r=>r.label===posStr(r.cur)));
    const old=bench[0];
    chooseReplace('bench',0);assert.equal(_comparePending,ss);
    cancelCompare();assert.equal(pickMode,null);assert.equal(bench[0],old);assert.equal(replaceWith,ss);
    chooseReplace('bench',0);confirmCompare();
    assert.equal(bench[0],ss);assert.equal(isInTeam(old),false);assert.equal(count(),full);
    assert.equal(pickMode,null);assert.equal(replaceWith,null);
    const rp=free(x=>hasPos(x,'RP'));
    assert(replaceSlots(rp).flatMap(g=>g.rows).every(r=>r.type==='bullpen'));
    addPlayer(rp);closeBestTeam();assert.equal(isInTeam(rp),false);assert.equal(replaceWith,null);
    bench[2]=null;const of=free(x=>hasPos(x,'CF'));addPlayer(of);assert.equal(bench[2],of);
  `);
});

test('unowned cards cannot enter through details, comparison, or match start',()=>{
  game()(`
    startTaiwan();
    const catcher=lineup[0];
    assert(ohtani&&!getOwnedPlayer(ohtani));
    showDetail(catcher);
    document.getElementById('ds-team-action').onclick();
    assert.equal(lineup[0],null);
    showDetail(ohtani);
    const detail=document.getElementById('ds-content').innerHTML;
    assert.match(detail,/disabled>尚未收藏/);
    assert.doesNotMatch(detail,/加入陣容/);
    addPlayer(ohtani);
    doAddPlayer(ohtani);
    assert.equal(lineup[0],null);
    pickMode={type:'lineup',idx:1};
    const before=lineup[1];
    addPlayer(ohtani);
    assert.equal(_comparePending,null);
    _comparePending=ohtani;
    confirmCompare();
    assert.equal(lineup[1],before);
    pickMode=null;
    showDetail({...catcher});
    document.getElementById('ds-team-action').onclick();
    assert.equal(lineup[0],catcher);
    assert(isInTeam({...catcher}));
    let warnings=0;
    showSaveToast=()=>warnings++;
    lineup[0]=ohtani;
    startGame(OPPS[0]);
    lineup[0]=lineup[1];
    startGame(OPPS[0]);
    assert.equal(warnings,2);
    assert(loadFromSlot(AUTO_SLOT));
    assert(!isInTeam(ohtani));
    assert.equal(lineup[0].id,catcher.id);
  `);
});

test('legacy saves keep earned cards and currency and repair only invalid positions once',()=>{
  game()(`
    startTaiwan();
    gems=3090;
    const saved=buildSaveable();
    const foreign=ALL_PLAYERS.find(p=>p.nat===ohtani.nat&&p.id!==ohtani.id);
    const originalCatcher=saved.lineup[0].id;
    saved.collection=saved.collection.filter(p=>p.name!==myLegend);
    saved.collection.push(buildPlayerRef(foreign,{_naturalized:true,_origNat:foreign.nat}));
    saved.lineup[0]=buildPlayerRef(ohtani);
    saved.bullpen[0]=saved.rotation[0];
    saved.bench[1]=null;
    const input=JSON.stringify(saved);
    const repaired=restoreSave(saved);
    assert.equal(JSON.stringify(saved),input);
    assert.equal(gems,3090);
    assert.equal(collection.length,31);
    assert(saved.collection.every(ref=>getOwnedPlayer(ref)));
    assert(getOwnedPlayer(foreign)._naturalized);
    assert.equal(collection.filter(p=>p.name===myLegend).length,1);
    assert.equal(lineup[0].id,originalCatcher);
    assert.equal(bench[1],null);
    assert(bullpen[0]&&bullpen[0].id!==rotation[0].id);
    assert.equal(new Set(team().map(getPlayerKey)).size,29);
    assert(team().every(p=>collection.includes(p)));
    assert.equal(JSON.stringify(restoreSave(repaired)),JSON.stringify(repaired));
    assert.equal(collection.length,31);
    saved.myLegend=getNationConfig('jp').legends[0];
    restoreSave(saved);
    assert.equal(collection.length,30);
  `);
});

function matchCase(code){
  game()(`
    startTaiwan();
    const opp=OPPS.find(o=>o.flag!==getNationConfig(myNation).flag);
    let seed=5148;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const timers=new Map();
    let serial=0;
    setInterval=fn=>{timers.set(++serial,fn);return serial;};
    clearInterval=id=>timers.delete(id);
    const tick=()=>timers.get(simTimer)();
    const el=id=>document.getElementById(id);
    const choices=()=>tacticOptions().map(o=>o.key);
    renderMatchSetup=renderHome=renderScoutScreen=()=>{};
    ${code}
  `);
}

test('incomplete lineups, invalid orders and missing starters do not start a match',()=>{
  matchCase(`
    const first=lineup[0],ace=rotation[0];
    lineup[0]=null;startGame(opp);assert.equal(gs,null);
    lineup[0]=first;battingOrder[0]=1;startGame(opp);assert.equal(gs,null);
    battingOrder[0]=0;rotation[0]=null;startGame(opp);assert.equal(gs,null);
    rotation[0]=ace;startGame(opp);assert.equal(gs.myBatters.length,9);
    assert.equal(gs.myPitchers[0].name,ace.name);
  `);
});

test('only the defending pitcher loses stamina and can trigger a change',()=>{
  matchCase(`
    pickPlayAdvanced=()=>'k';
    for(const half of ['top','bottom']){
      startGame(opp);
      gs.half=half;
      const own=gs.myPitchers[0],other=gs.oppPitchers[0];
      const [def,rest]=half==='top'?[other,own]:[own,other];
      rest.stamina=5;simNext();
      assert.equal(rest.stamina,5);
      assert.equal(gs.myPitIdx+gs.oppPitIdx,0);
      def.stamina=16;rest.stamina=100;simNext();
      assert.equal(gs.myPitIdx,Number(half==='bottom'));
      assert.equal(gs.oppPitIdx,Number(half==='top'));
      assert.equal(rest.stamina,100);
      closeGame();
    }
  `);
});

test('pinch hits keep both batting lines and no substitute returns to the bench',()=>{
  matchCase(`
    startGame(opp);
    const starter=gs.myBatters[0];
    Object.assign(starter,{pa:3,ab:3,h:2,hr:1,rbi:2});
    gs.inning=9;gs.scores=[0,1];
    starter.atBatOvr=45;
    gs.myBench[0].atBatOvr=99;
    const ph=maybePinchHit(true);
    assert(ph);
    assert.equal(ph.ab+ph.h+ph.hr+ph.rbi,0);
    assert(!gs.myBench.includes(ph));
    assert.equal(starter.h,2);
    pickPlayAdvanced=()=>'h1';simNext('normal');
    assert.equal(ph.h,1);assert.equal(ph.ab,1);
    assert.equal(gs.myBox.length,10);
    endGame();
    assert(el('gr-box').innerHTML.includes(starter.name));
    assert(el('gr-box').innerHTML.includes('代打 · '+ph.name));
    const after=[gems,matchCount].join();
    endGame();assert.equal([gems,matchCount].join(),after);
  `);
});

test('runner conservation on ground outs and no run on a force third out',()=>{
  matchCase(`
    startGame(opp);
    const runners=gs.myBatters.slice(1,4);
    for(const kind of ['go','dp']){
      for(let mask=0;mask<8;mask++){
        for(let outs=0;outs<2;outs++){
          gs.outs=outs;
          gs.bases=runners.map((r,i)=>mask&(1<<i)?r:null);
          const before=gs.bases.filter(Boolean).length;
          const {scored}=kind==='dp'?resolveDoublePlay():resolveGroundOut();
          assert.equal(scored+gs.bases.filter(Boolean).length+gs.outs-outs-1,before);
          if(gs.outs===3)assert.equal(scored,0);
        }
      }
    }
    gs.outs=1;gs.bases=runners;Math.random=()=>0;
    pickPlayAdvanced=()=>'dp';simNext('normal');
    assert.equal(gs.half,'bottom');assert.equal(gs.scores[0],0);
  `);
});

test('all national effects apply to their roles and preview matches the first pitch',()=>{
  matchCase(`
    // 只驗國家加成：關掉組合加成，組合另有測試。
    comboEffects=()=>({bat:0,all:0,def:0,clutch:0,total:0,raw:0});
    const fielder={...lineup[0],ovr:80},pitcher={...rotation[0],ovr:80};
    for(const nation of NATIONS){
      myNation=nation.id;
      const home={...fielder,nat:nation.flag};
      const sp={...pitcher,nat:nation.flag};
      assert.equal(matchPlayerOvr(home,'lineup',0),['tw','us'].includes(myNation)?84:80);
      assert.equal(matchPlayerOvr(sp,'rotation',0),myNation==='tw'?84:80);
      assert.equal(matchPlayerOvr(sp,'bullpen',0),({ve:86,pr:85,tw:84})[myNation]||80);
      if(myNation==='tw')assert.equal(matchPlayerOvr({...home,nat:'other'},'lineup',0),80);
      collection=getNationStarterPlayers(myNation,nation.legends[0]);autoSetLineup(collection);
      const preview=getMyMatchPreviewRatings();
      startGame(opp);
      assert.equal(gs.myStr,preview.batOvr);
      assert.equal(gs.myPitStr,preview.pitOvr);
      assert.equal(gs.myTeamOvr,preview.overall);
      closeGame();
    }
    startGame(opp);
    myNation=null;const base=playProbabilities();
    for(const team of ['do','cu']){
      myNation=team;assert(playProbabilities().hr>base.hr);
    }
    gs.half='bottom';myNation=null;
    const normal=playProbabilities();
    for(const team of ['jp','kr']){
      myNation=team;assert(playProbabilities().h1<normal.h1);
    }
  `);
});

test('each skill has a rule or nation label and the displayed odds use actual weights',()=>{
  matchCase(`
    for(const p of ALL_PLAYERS)for(const skill of p.skills){
      const rule=skillRule(skill);
      if(!rule)assert(NATIONS.some(n=>n.name===skill.n),skill.n);
      else assert(rule[1]>0&&SKILL_LABELS[rule[0]],skill.n);
      assert.doesNotMatch(matchSkillText(skill),/undefined|NaN/);
    }
    startGame(opp);
    const b=getCurBatter(true),p=getCurPitcher(true);
    b.skills={};p.skills={};
    const normal=playProbabilities();
    b.skills={hr:8};assert(playProbabilities().hr>normal.hr);
    b.skills={retro:30};b.year=gs.opp.era;assert(playProbabilities().h1>normal.h1);
    b.year=0;assert.equal(playProbabilities().h1,normal.h1);
    p.skills={ground:40};assert(playProbabilities().go>normal.go);
    p.skills={control:10};assert(playProbabilities().bb<normal.bb);
    p.skills={k:7};assert(playProbabilities().k>normal.k);
    p.skills={};b.skills={steal:7};
    assert(stealProbability(b,true)>stealProbability({...b,skills:{}},true));
    assert.equal(playProbabilities().dp,0);
    updateFormula();
    assert(el('gs-formula').innerHTML.includes(Math.round(normal.hr*100)+'%'));
  `);
});

test('manager choices enforce base state, preserve batting order and prevent recycled pitchers',()=>{
  matchCase(`
    startGame(opp);
    openTactics();
    assert(!choices().includes('steal')&&!choices().includes('bunt'));
    chooseTactic('walk');assert(gs.decision);
    const replacement=gs.myBench[1];
    chooseTactic('pinch',1);
    assert.equal(getCurBatter(true),replacement);assert(!choices().includes('pinch'));
    gs.bases[0]=gs.myBatters[8];
    Math.random=()=>0;
    chooseTactic('steal');
    assert.equal(gs.myBatterIdx,0);assert(gs.bases[1]);assert.equal(gs.bases[0],null);
    openTactics();chooseTactic('bunt');assert.equal(gs.outs,1);
    assert(gs.bases[2]);assert.equal(replacement.ab,0);
    gs.outs=2;openTactics();assert(!choices().includes('bunt'));
    el('gs-tactic-close').onclick();
    gs.outs=0;gs.half='bottom';openTactics();
    assert(choices().includes('infield'));
    const selected=gs.myPitchers[4],unused=gs.myPitchers[1];
    chooseTactic('relieve',4);assert.equal(getCurPitcher(false),selected);
    assert.equal(gs.myPitchers[2],unused);assert(!choices().includes('relieve'));
    chooseTactic('walk');assert.equal(selected.stamina,100);assert.equal(gs.stats.oppBB,1);
    openTactics();assert(!choices().includes('walk'));
    chooseTactic('relieve',0);assert.equal(getCurPitcher(false),selected);
  `);
});

test('key simulation pauses once per half, resumes and cleans up on exit and rematch',()=>{
  matchCase(`
    startGame(opp);
    gs.inning=7;gs.bases[1]=gs.myBatters[8];gs.scores=[0,1];
    pickPlayAdvanced=()=>'k';
    simAuto(true);simAuto(true);assert.equal(timers.size,1);
    tick();assert(gs.decision);assert.equal(timers.size,0);
    assert(!el('gs-tactics').hidden);assert(el('gb-next').disabled);
    simNext();assert.equal(gs.outs,0);
    el('gs-options').children[0].onclick();
    assert(!el('gs-reveal').hidden);assert.equal(gs.outs,0,'the result waits');assert.equal(timers.size,1);
    tick();assert.equal(gs.outs,1);assert(!el('gs-reveal').hidden);assert.equal(timers.size,1);
    assert.equal(gs.lastPlay.cls,'out');
    revealStep();assert(el('gs-reveal').hidden);assert.equal(simSlow,true);assert.equal(timers.size,1);
    tick();assert.equal(gs.outs,2);assert(!gs.decision);
    tick();assert.equal(gs.half,'bottom');tick();assert.equal(simSlow,false,'back to normal speed next half');
    if(gs.decision)el('gs-tactic-close').onclick();
    closeGame();assert.equal(timers.size,0);assert(el('gs-tactics').hidden);
    startGame(opp);gs.inning=9;gs.half='bottom';gs.outs=2;gs.scores=[1,0];
    simAuto();tick();assert(gs.done);assert.equal(timers.size,0);
    resetGame();assert.equal(gs.inning,1);assert(!gs.decision);
    assert(!el('gb-manage').disabled);
    gs.inning=9;gs.half='bottom';gs.outs=2;gs.scores=[1,0];gs.bases[1]=gs.oppBatters[0];
    simAuto(true);tick();el('gs-tactic-close').onclick();tick();
    if(gs.done){assert(!el('gs-reveal').hidden,'the last out is shown before the result');tick();assert(el('gs-reveal').hidden);}
    closeGame();assert.equal(timers.size,0);assert(el('gs-reveal').hidden);
  `);
});

test('the pull sheet offers the free draw only for the standard pack and only once a day',()=>{
  matchCase(`
    showSinglePullAnim=()=>{};
    const shown=()=>[!el('pcb-free').hidden,!el('pcb-single').hidden];
    openPullChoice('std');assert.deepEqual(shown(),[true,false]);
    openPullChoice('legend');assert.deepEqual(shown(),[false,true]);
    const before=gems;drawDailyCard();assert(gems>=before);
    openPullChoice('std');assert.deepEqual(shown(),[false,true]);
  `);
});

test('one free standard draw advances its own pity and both missions, even at zero gems',()=>{
  matchCase(`
    selPack='legend';packPity.std=89;packPity.legend=27;gems=0;
    showSinglePullAnim=()=>{};
    drawDailyCard();
    assert.equal(pullHistory.length,1);assert.equal(pullHistory[0].rar,'h');
    assert.equal(packPity.std,0);assert.equal(packPity.legend,27);
    assert.equal(selPack,'legend');assert.equal(rewardState().daily.pull,1);
    assert.equal(rewardState().weekly.pull,1);
    const after=gems;
    drawDailyCard();assert(loadFromSlot(AUTO_SLOT));drawDailyCard();
    assert.equal(pullHistory.length,1);assert.equal(gems,after);
    assert.equal(rewardState().daily.free,true);
    doChangeNation();assert(loadFromSlot(AUTO_SLOT));
    assert.equal(rewardState().daily.free,true);
  `);
});

test('paid draws retain normal prices and the free draw cannot buy a ten pack',()=>{
  matchCase(`
    showSinglePullAnim=showTenPullAnim=()=>{};
    const pool=ALL_PLAYERS.filter(p=>!collection.includes(p)).slice(0,11);
    let drawn=0;
    GachaEngine.draw=({count})=>({cards:pool.slice(drawn,drawn+=count),pity:drawn});
    gems=3000;
    doPull(10,true);assert.equal(drawn,0);
    doPull(1);assert.equal(gems,2700);
    doPull(10);assert.equal(gems,0);
    doPull(1);assert.equal(drawn,11);
    assert.equal(rewardState().daily.pull,3);
    assert.equal(rewardState().weekly.pull,11);
    assert(!rewardState().daily.free);
    for(let repeat=0;repeat<2;repeat++)claimReward('daily',0,'今日抽卡');
    assert.equal(gems,30);
  `);
});

test('local midnight and Monday reset their own periods, including New Year',()=>{
  game()(`
    const sun=rewardState(new Date(2023,11,31,23,59));
    sun.daily.free=true;sun.weekly.match=4;sun.first.push('season');sun.chests.push(3);
    const mon=rewardState(new Date(2024,0,1,0,0));
    assert(!mon.daily.free);assert.equal(mon.weekly.match,0);
    mon.daily.pull=2;mon.weekly.match=1;
    const tue=rewardState(new Date(2024,0,2));
    assert.equal(tue.daily.pull,0);assert.equal(tue.weekly.match,1);
    assert(tue.first.includes('season')&&tue.chests.includes(3));
    assert.equal(rewardState(new Date(2024,0,8)).weekly.match,0);
  `);
});

test('legacy daily flags and journey wins migrate without extra automatic payouts',()=>{
  matchCase(`
    const old=buildSaveable();delete old.rewards;
    old.journeyProgress={[getJourneyKey(opp)]:3,unknown:99};
    localStorage.setItem('dn_daily',JSON.stringify({date:new Date().toDateString(),
      pull:3,match:1,coach:false,claimed:[true,false,false]}));
    restoreSave(old);
    const before=gems;
    claimReward('daily',0,'今日抽卡');assert.equal(gems,before);
    claimReward('daily',1,'完成一場比賽');assert.equal(gems,before+50);
    assert.equal(rewardRows(rewardState()).stars,3);
    const collect=()=>claimReward('journey',0,'補領 1 隊首勝');
    collect();collect();assert.equal(gems,before+150);
    assert(loadFromSlot(AUTO_SLOT));collect();
    assert.equal(gems,before+150);
    assert.equal(recordMatchRewards(true,getJourneyKey(opp)),0);
    assert.equal(rewardRows(rewardState()).rows.journey[0].n,'3 星寶箱');
    claimReward('journey',0,'3 星寶箱');assert.equal(gems,before+200);
    assert(loadFromSlot(AUTO_SLOT));claimReward('journey',0,'3 星寶箱');
    assert.equal(gems,before+200);
  `);
});

test('completed matches alone count, wins and stars are not farmed through replays',()=>{
  matchCase(`
    const before=gems;
    startGame(opp);closeGame();
    assert.equal(rewardState().weekly.match,0);
    const finish=(a,b,opponent=opp)=>{
      startGame(opponent);gs.scores=[a,b];gs.stats.myHR=0;
      endGame();endGame();closeGame();
    };
    finish(0,1);assert.equal(gems,before+20);
    finish(2,1);assert.equal(gems,before+220);
    assert(loadFromSlot(AUTO_SLOT));
    finish(7,2);finish(2,1);assert.equal(gems,before+420);
    assert.equal(journeyRewards(rewardState()).stars,3);
    finish(3,2,{...dynastyLadder()[0].opp});
    assert.equal(gems,before+570);assert.equal(rewardState().first.length,1);
    assert.equal(rewardState().weekly.match,5);assert.equal(rewardState().weekly.win,4);
    claimReward('weekly',0,'完成 5 場比賽');claimReward('weekly',1,'贏得 3 場比賽');
    claimReward('weekly',2,'累積抽卡 5 次');
    assert.equal(gems,before+770);
    assert(loadFromSlot(AUTO_SLOT));claimReward('weekly',0,'完成 5 場比賽');
    assert.equal(gems,before+770);
  `);
});

test('failed writes roll back card history, pity, wallet, reward progress and claims',()=>{
  matchCase(`
    const before=collection.length,balance=gems;
    rewardState().daily.match=1;
    saveToSlot=()=>false;
    drawDailyCard();doPull(10);
    assert.equal(collection.length,before);assert.equal(pullHistory.length,0);
    assert.equal(packPity.std,0);assert.equal(gems,balance);
    assert(!rewardState().daily.free);assert.equal(rewardState().weekly.pull,0);
    claimReward('daily',1,'完成一場比賽');
    assert(!rewardState().daily.claimed.includes(1));assert.equal(gems,balance);
  `);
});

test('the final chest is reachable with every national team and ignores invalid keys',()=>{
  game()(`
    for(const n of NATIONS){
      myNation=n.id;
      journeyProgress=Object.fromEntries(PLAYABLE_WBC_ERAS.flatMap(e=>e.teams.map(t=>[getJourneyKey(t),3])));
      const r=rewardState();
      const {stars,unpaid}=journeyRewards(r);
      assert(stars>=STAR_CHESTS.at(-1)[0]);
      assert.equal(stars,new Set(unpaid).size*3);
      journeyProgress={};
    }
  `);
});

test('growth is earned once per completed game, including pinch hitters and relievers',()=>{
  matchCase(`
    pickPlayAdvanced=()=>'k';
    startGame(opp);
    const starter=gs.myBatters[0],unused=gs.myBench[1];
    const reserve=replaceBatter(true,0);
    for(let i=0;i<4;i++)simNext('normal');
    const sp=gs.myPitchers[0],rp=gs.myPitchers[1];
    openTactics();chooseTactic('relieve',1);chooseTactic('walk');
    assert.equal(rp.stamina,100);assert.equal(rp.faced,1);
    gs.scores=[3,1];endGame();endGame();
    const xpOf=profile=>cardGrowth(getOwnedPlayer({id:profile.cardId})).xp;
    assert.equal(xpOf(starter),0);assert.equal(xpOf(unused),0);
    assert.equal(xpOf(reserve),25);assert.equal(xpOf(sp),25);assert.equal(xpOf(rp),25);
    assert.equal(xpOf(gs.myPitchers[2]),0);
    assert(team().every(p=>collection.includes(p)));
    assert.equal(collection.filter(p=>p.xp).length,5);
  `);
});

test('quitting grants no training and the selected reserve can train without playing',()=>{
  matchCase(`
    GameState.focusId=rotation[4].id;
    pickPlayAdvanced=()=>'k';
    startGame(opp);simNext('normal');closeGame();
    assert(collection.every(p=>!p.xp));
    startGame(opp);simNext('normal');gs.scores=[0,2];endGame();
    assert.equal(trainingFocus().xp,10);assert.equal(rotation[4],trainingFocus());
    assert.equal(lineup[0].xp,20);assert(!lineup[1].xp);
    assert(loadFromSlot(AUTO_SLOT));assert.equal(trainingFocus().xp,10);
    GameState.focusId=lineup[0].id;
    startGame({...opp,_home:false});simNext('normal');gs.scores=[1,0];endGame();
    assert.equal(lineup[0].xp,55);assert.equal(rotation[4].xp,10);
    assert.equal(cardGrowth(lineup[0]).level,2);
  `);
});

test('each XP threshold adds exactly one capped point and never alters the catalog',()=>{
  game()(`
    const before=JSON.stringify(ALL_PLAYERS);
    for(const base of ALL_PLAYERS){
      let current=base;
      for(const [i,xp] of TRAINING.thresholds.entries()){
        current=trainedCard(current,xp,BREAKTHROUGH.maxStars);
        assert.equal(cardGrowth(current).level,i+1);
        assert.equal(cardGrowth({xp}).level,Math.min(i+1,TRAINING.baseLevels));
        assert.equal(current.ovr,Math.min(99,base.ovr+i));
        for(let j=0;j<(base.pit?5:6);j++){
          // 均衡型每級至少 +1；補進來的溢出點數由「every card spends all its points」檢查
          assert(getAbilityValue(current,j)>=Math.min(99,getAbilityValue(base,j)+i));
        }
        if(i>0)assert.equal(cardGrowth({xp:xp-1,stars:BREAKTHROUGH.maxStars}).level,i);
      }
    }
    assert.equal(before,JSON.stringify(ALL_PLAYERS));
  `);
});

test('trained abilities reach the next matchup while the opponent uses the base card',()=>{
  matchCase(`
    const bat=lineup[0],sp=rotation[0];
    const save=buildSaveable();
    save.collection.forEach(ref=>ref.xp=180);
    for(let i=0;i<5;i++)restoreSave(i?buildSaveable():save);
    assert.equal(lineup[0].ovr,Math.min(99,bat.ovr+3));
    assert.equal(rotation[0].ovr,Math.min(99,sp.ovr+3));
    assert(team().every(p=>collection.includes(p)));
    startGame(opp);
    assert.equal(gs.myBatters[0].contact,applyCoachRating(Math.min(99,bat.stats[0]+3),matchPlayerBonus(lineup[0],'lineup')*ABILITY_BONUS_SHARE));
    assert.equal(gs.myPitchers[0].control,applyCoachRating(Math.min(99,sp.stats[1]+3),matchPlayerBonus(rotation[0],'rotation')*ABILITY_BONUS_SHARE));
    assert.equal(gs.myPitchers[0].ovr,getMyMatchPreviewRatings().pitOvr);
    const original=PLAYER_ID_MAP.get(bat.id);
    assert.equal(original.stats[0],bat.stats[0]);
    assert.equal(buildBatterProfile({player:original}).contact,bat.stats[0]);
    assert.equal(gs.myBatters[0].ovr,matchPlayerOvr(lineup[0],'lineup',0));
    assert.equal(getEffectiveOvr(lineup[0],'lineup',0),lineup[0].ovr);
  `);
});

test('XP and focus follow card IDs across saves, not names, slots or roster position',()=>{
  matchCase(`
    const old=buildSaveable();
    for(const p of old.collection)delete p.xp;
    delete old.focusId;
    old._ver='v6';
    restoreSave(old);
    assert(collection.every(p=>cardGrowth(p).level===1));
    const one=ALL_PLAYERS.find(p=>ALL_PLAYERS.some(q=>q.name===p.name&&q.year!==p.year));
    const other=ALL_PLAYERS.find(q=>q.name===one.name&&q.id!==one.id);
    const next=buildSaveable();
    next.collection=[buildPlayerRef(one,{xp:80}),buildPlayerRef(other,{xp:20})];
    next.focusId=one.id;
    restoreSave(next);
    assert.equal(trainingFocus().xp,80);
    assert.equal(getOwnedPlayer(other).xp,20);
    saveToSlot(1);
    restoreSave(old);
    assert(!trainingFocus());assert(collection.every(p=>!p.xp));
    assert(loadFromSlot(1));assert.equal(trainingFocus().id,one.id);
    assert.equal(trainingFocus().xp,80);assert.equal(getOwnedPlayer(other).xp,20);
  `);
});

test('malformed XP and invalid focus are ignored, reaching the cap releases focus',()=>{
  matchCase(`
    const input=buildSaveable();
    input.focusId='missing';
    for(const [i,v] of [-1,'55',false,10.4,99999].entries())input.collection[i].xp=v;
    restoreSave(input);
    assert(!trainingFocus());assert(collection.slice(0,4).every(p=>p.xp===0));
    assert.equal(collection[4].xp,400);
    const target=rotation[4].id;
    input.collection.find(p=>p.id===target).xp=399;input.focusId=target;
    restoreSave(input);
    startGame(opp);gs.scores=[0,1];endGame();
    assert.equal(rotation[4].xp,400);
    assert.equal(GameState.focusId,null);
    assert(loadFromSlot(AUTO_SLOT));assert(!trainingFocus());
    assert.equal(rotation[4].xp,400);
  `);
});

test('new game clears XP and focus along with the collection, retaining rewards',()=>{
  matchCase(`
    GameState.focusId=rotation[4].id;
    rewardState().daily.free=true;
    startGame(opp);gs.scores=[0,1];endGame();closeGame();
    assert.equal(trainingFocus().xp,10);
    const oldGems=gems;
    doChangeNation();assert(loadFromSlot(AUTO_SLOT));
    assert.equal(GameState.focusId,null);assert.equal(collection.length,0);
    startTaiwan();assert(collection.every(p=>!p.xp));
    assert.equal(gems,oldGems);assert(rewardState().daily.free);
  `);
});

test('WBC: all eight playable nations can win a complete 20-team, 47-game bracket',()=>{
  game()(`
    for(const n of NATIONS){
      myNation=n.id;
      GameState.wbc=WBC2026.makeSeason(myNation,111);
      let v=WBC2026.current();
      while(v.next){
        const op=WBC2026.opponent();
        assert(v.mine.length<7);
        v=WBC2026.record({opp:op,scores:[4,1],defensiveOuts:[27,27]});
        assert(!WBC2026.matches(op));
      }
      assert.equal(v.champion,myNation);assert.equal(v.finish,'世界冠軍');
      assert.equal(v.mine.length,7);assert.equal(v.games.length,47);
      assert.equal(WBC2026.opponent(),null);
      assert.equal(new Set(v.games.map(g=>g.id)).size,47);
      assert(v.games.every(g=>g.x!==g.y&&g.oa>0&&g.ob>0));
      assert.equal(new Set(Object.values(v.tables).flat().map(t=>t.id)).size,20);
      for(const [pool,table] of Object.entries(v.tables)){
        assert(table.every(t=>t.w+t.l===4));
        const pairs=v.games.filter(g=>g.pool===pool).map(g=>[g.a,g.b].sort().join('-'));
        assert.equal(new Set(pairs).size,10);
      }
      const {A,B,C,D}=v.tables;
      const draw=[[A[0],B[1]],[D[0],C[1]],[B[0],A[1]],[C[0],D[1]]];
      const ko=v.games.slice(40);
      assert.deepEqual(ko.slice(0,4).map(g=>[g.a,g.b]),draw.map(pair=>pair.map(t=>t.id)));
      const advance=g=>g.x>g.y?g.a:g.b;
      assert.deepEqual(ko.slice(4).flatMap(g=>[g.a,g.b]),ko.slice(0,6).map(advance));
      assert.equal(advance(ko[6]),myNation);
    }
  `);
});

test('WBC: elimination at each stage finishes the bracket without extra human matches',()=>{
  matchCase(`
    for(let loss=0;loss<4;loss++){
      GameState.wbc=WBC2026.makeSeason('tw',90210);
      let view=WBC2026.current();
      while(view.next){
        view=WBC2026.record({opp:WBC2026.opponent(),scores:view.next.stage===loss?[0,3]:[5,2],defensiveOuts:[27,27]});
      }
      assert.equal(view.mine.length,4+loss);
      assert.equal(view.games.length,47);assert.notEqual(view.champion,'tw');
      assert.equal(view.finish,['預賽止步','八強止步','四強止步','亞軍'][loss]);
      assert.equal(GameState.wbc.results.slice(0,4).map(g=>g.rival).join(),'au,jp,cz,kr');
      const {others,...saved}=view;
      assert.equal(others.length,[others.length,3,1,0][loss],'the other games of the same knockout round');
      assert(others.every(g=>g.a!=='tw'&&g.b!=='tw'));
      assert.deepEqual(WBC2026.current(),saved);
    }
  `);
});

test('WBC: three-way pool tie uses runs allowed per defensive out in mutual games',()=>{
  game()(`
    const games=[];
    const add=(a,b,x=1,y=0,oa=27,ob=27)=>games.push({pool:'C',a,b,x,y,oa,ob});
    for(const id of ['tw','kr','au']){add('jp',id);add(id,'cz');}
    add('jp','cz');add('au','tw',3,0,27,24);add('tw','kr',5,4,30,30);add('kr','au',7,2,27,24);
    const rows=WBC2026.rankings('C',games,0);
    assert.equal(rows.map(t=>t.id).join(),'jp,kr,tw,au,cz');
    assert.equal(rows[1].rate,7/57);assert.equal(rows[2].rate,7/54);assert.equal(rows[3].rate,7/51);
  `);
});

test('WBC: closing is free, settling is idempotent and the next fixture survives reload',()=>{
  matchCase(`
    selMatchMode='wbc';
    const before=gems;
    WBC2026.play();const first=gs.opp;
    assert(first.roster);assert(gs.oppBatters.every(p=>p.pos&&!/番/.test(p.name)));assert.equal(gs.oppPitchers.length,first.roster.pitchers.length);assert.equal(gs.oppBatters.length,9);assert(gs.oppPitchers[0].ovr>0);
    closeGame();assert.equal(gems,before);assert.equal(matchCount,0);
    assert(WBC2026.matches(first));WBC2026.play();
    gs.scores=[5,2];gs.defensiveOuts=[27,27];endGame();endGame();
    assert.equal(gems,before+100);assert.equal(matchCount,1);
    assert.equal(Object.keys(journeyProgress).length,0);
    assert.equal(el('gr-again').textContent,'下一場');
    const saved=JSON.stringify(WBC2026.current());
    resetGame();assert.equal(gs.opp.rival,'jp');closeGame();
    startGame(first);assert.equal(gs,null);
    assert(loadFromSlot(AUTO_SLOT));assert.equal(JSON.stringify(WBC2026.current()),saved);
    assert.equal(WBC2026.opponent().rival,'jp');
  `);
});

test('WBC: old, cross-nation and malformed saves preserve the roster without resuming a bad fixture',()=>{
  matchCase(`
    const old=buildSaveable();delete old.wbc;
    const roster=ids(team());
    for(const wbc of [undefined,WBC2026.makeSeason('jp'),{nation:'tw',seed:19,results:[{id:'BAD'}]}]){
      restoreSave(wbc?{...old,wbc}:old);
      assert.equal(WBC2026.current(),null);assert.equal(ids(team()),roster);
    }
    selMatchMode='wbc';WBC2026.play();closeGame();assert(WBC2026.current());
    doChangeNation();assert(loadFromSlot(AUTO_SLOT));assert.equal(GameState.wbc,null);
  `);
});

test('WBC: the run rule applies only through the quarterfinals',()=>{
  matchCase(`
    const limit=WBC2026.mercy;
    assert.equal(limit(0,4),Infinity);assert.equal(limit(1,5),15);assert.equal(limit(1,7),10);
    assert.equal(limit(2,7),Infinity);assert.equal(limit(3,8),Infinity);
    selMatchMode='wbc';WBC2026.play();pickPlayAdvanced=()=>'k';
    gs.half='bottom';gs.inning=5;gs.outs=2;gs.scores=[15,0];gs.defensiveOuts=[14,15];
    simNext('normal');assert(gs.done);assert.equal(GameState.wbc.results[0].oa,15);
  `);
});

test('WBC: both halves of extra innings open with a runner on second',()=>{
  matchCase(`
    selMatchMode='wbc';WBC2026.play();pickPlayAdvanced=()=>'k';
    gs.half='bottom';gs.inning=9;gs.outs=2;gs.scores=[1,1];gs.defensiveOuts=[26,27];
    simNext('normal');assert.equal(gs.inning,10);assert.equal(gs.half,'top');assert(gs.bases[1]);
    for(let i=0;i<3;i++)simNext('normal');
    assert.equal(gs.half,'bottom');assert(gs.bases[1]);
    pickPlayAdvanced=()=>'hr';simNext('normal');
    assert(gs.done);assert.equal(gs.scores[1],3);
    assert.equal(GameState.wbc.results[0].oa,27);assert.equal(GameState.wbc.results[0].ob,30);
  `);
});

test('full games keep pitching changes realistic for both teams',()=>{
  // 修正前曾因判斷到另一隊投手體力，單場換投 12 次。
  matchCase(`
    const changes={my:[],opp:[]},regulation={my:[],opp:[]};
    for(const o of OPPS.filter(x=>x.flag!==getNationConfig(myNation).flag)){
      for(let n=0;n<25;n++){
        startGame(o);
        let guard=0;
        while(!gs.done&&guard++<600){gs.decision=null;simNext();}
        assert(gs.done,'game finishes');
        changes.my.push(gs.myPitIdx);changes.opp.push(gs.oppPitIdx);
        if(gs.inning<=9){regulation.my.push(gs.myPitIdx);regulation.opp.push(gs.oppPitIdx);}
        closeGame();
      }
    }
    const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
    for(const side of ['my','opp']){
      assert(avg(changes[side])>=1&&avg(changes[side])<=5,side+' avg '+avg(changes[side]));
      // 實際 WBC 大比分比賽也可能用到 7–8 位投手；修正前的錯誤是 12 次。
      assert(Math.max(...regulation[side])<=8,side+' regulation max '+Math.max(...regulation[side]));
    }
  `);
});

test('breaking ball changes the duel and the stamina stat changes fatigue',()=>{
  matchCase(`
    startGame(opp);
    gs.half='top';
    const pitcher=getCurPitcher(true);
    const base={...pitcher};
    Object.assign(pitcher,{breakBall:60});
    const weak=playProbabilities();
    Object.assign(pitcher,{breakBall:95});
    const strong=playProbabilities();
    assert(strong.k>weak.k,'better breaking ball strikes out more');
    assert(calcMatchSig().sig<(Object.assign(pitcher,{breakBall:60}),calcMatchSig().sig),'breaking ball lowers batter edge');
    Object.assign(pitcher,base);
    pickPlayAdvanced=()=>'h1';
    const spend=endurance=>{
      const p=getCurPitcher(gs.half==='top');
      p.endurance=endurance;p.stamina=100;
      gs.bases=[null,null,null];gs.outs=0;
      simNext();
      return 100-p.stamina;
    };
    assert(spend(95)<spend(60),'higher stamina stat tires slower');
    closeGame();
  `);
});

test('duplicates add a star and a same-rarity shard, then pay gems once the card is maxed',()=>{
  matchCase(`
    showSinglePullAnim=showTenPullAnim=()=>{};
    const owned=lineup[0];
    const copy=()=>({...PLAYER_ID_MAP.get(getPlayerKey(owned))});
    const fresh=ALL_PLAYERS.find(p=>!collection.some(c=>getPlayerKey(c)===getPlayerKey(p))&&p.rar===owned.rar);
    GachaEngine.draw=({count})=>({cards:count===10?[copy(),copy(),{...fresh},{...fresh},...Array(6).fill(0).map(copy)]:[copy()],pity:0});
    gems=10000;const size=collection.length;
    doPull(10);
    assert.equal(collection.length,size+1,'only the first copy of a new card is added');
    assert.equal(cardStars(collection.find(c=>getPlayerKey(c)===getPlayerKey(fresh))),1,'a new card and its duplicate in one pull give one star');
    assert.equal(cardStars(owned),BREAKTHROUGH.maxStars,'eight copies cap at five stars');
    assert(lineup[0]===owned&&collection.includes(owned),'roster keeps the same owned object');
    assert.equal(shardCount(owned.rar),9,'every duplicate gives one shard');
    const extra=3*DUP_GEM_COMPENSATION[owned.rar];
    assert.equal(gems,10000-2700+extra,'only copies past five stars pay gems');
    assert(loadFromSlot(AUTO_SLOT));
    const reloaded=collection.find(c=>getPlayerKey(c)===getPlayerKey(owned));
    assert.equal(cardStars(reloaded),BREAKTHROUGH.maxStars);
    assert.equal(shardCount(owned.rar),9);
  `);
});

test('a failed save after a duplicate restores stars, shards and the collection',()=>{
  matchCase(`
    showSinglePullAnim=showTenPullAnim=()=>{};
    const owned=lineup[1];
    GachaEngine.draw=()=>({cards:[{...PLAYER_ID_MAP.get(getPlayerKey(owned))}],pity:0});
    gems=1000;const size=collection.length;
    saveToSlot=()=>false;
    doPull(1);
    assert.equal(cardStars(owned),0);
    assert.equal(owned.stars,undefined);
    assert.equal(shardCount(owned.rar),0);
    assert.equal(collection.length,size);
    assert.equal(gems,1000);
  `);
});

test('stars raise the level cap, shards pay for breakthroughs and XP resumes after one',()=>{
  matchCase(`
    const card=lineup[2];
    const base=PLAYER_ID_MAP.get(getPlayerKey(card)).ovr;
    Object.assign(card,trainedCard(card,5000));
    assert.equal(cardGrowth(card).level,TRAINING.baseLevels);
    assert(cardGrowth(card).needsBreak);
    assert.equal(card.ovr,Math.min(99,base+TRAINING.baseLevels-1));
    assert.equal(breakthroughCard(card),false,'no shards, no breakthrough');
    GameState.shards={[card.rar]:BREAKTHROUGH.shardCost[0]+1};
    assert.equal(breakthroughCard(card),true);
    assert.equal(cardStars(card),1);
    assert.equal(shardCount(card.rar),1);
    assert.equal(cardGrowth(card).maxLevel,TRAINING.baseLevels+TRAINING.levelsPerStar);
    assert(!cardGrowth(card).max,'XP can grow again');
    startGame(opp);gs.scores=[1,0];
    gs.myBox.forEach(b=>b.pa=1);
    endGame();closeGame();
    const after=collection.find(c=>getPlayerKey(c)===getPlayerKey(card));
    assert(after.xp>TRAINING.thresholds[TRAINING.baseLevels-1]);
    assert.equal(cardStars(after),1);
    GameState.shards={};
    Object.assign(after,{stars:BREAKTHROUGH.maxStars});
    assert.equal(breakthroughCost(after),null);
    assert.equal(breakthroughCard(after),false);
  `);
});

test('malformed stars and shards in a save are clamped or dropped',()=>{
  matchCase(`
    const save=buildSaveable();
    save.collection[0].stars=9;save.collection[1].stars=-2;save.collection[2].stars='3';
    save.shards={c:4,r:-1,l:'5',h:2.5,zz:8};
    restoreSave(save);
    const byKey=k=>collection.find(c=>getPlayerKey(c)===getPlayerKey(k));
    assert.equal(cardStars(byKey(save.collection[0])),BREAKTHROUGH.maxStars);
    assert.equal(cardStars(byKey(save.collection[1])),0);
    assert.equal(cardStars(byKey(save.collection[2])),0);
    assert.equal(JSON.stringify(GameState.shards),JSON.stringify({c:4}));
    const old=buildSaveable();delete old.shards;old.collection.forEach(r=>delete r.stars);
    restoreSave(old);
    assert(collection.every(c=>cardStars(c)===0));
    assert.equal(JSON.stringify(GameState.shards),'{}');
  `);
});

test('breakthrough stars strengthen my skills but not the opponent copy of a card',()=>{
  matchCase(`
    const card=collection.find(c=>Object.keys(playerSkills(c)).length);
    const base=playerSkills(card);
    card.stars=BREAKTHROUGH.maxStars;
    const boosted=playerSkills(card);
    for(const [k,v] of Object.entries(base))assert.equal(boosted[k],Math.round(v*1.5*10)/10);
    assert.equal(JSON.stringify(playerSkills(PLAYER_ID_MAP.get(getPlayerKey(card)))),JSON.stringify(base));
  `);
});

test('new game clears stars and shards along with the collection',()=>{
  matchCase(`
    lineup[0].stars=3;GameState.shards={c:5};
    assert(saveToSlot(AUTO_SLOT));
    doChangeNation();assert(loadFromSlot(AUTO_SLOT));
    assert.equal(JSON.stringify(GameState.shards),'{}');
    startTaiwan();
    assert(collection.every(c=>cardStars(c)===0));
  `);
});

test('combo tiers count only the active roster and take the best group',()=>{
  matchCase(`
    const pick=(nat,year,n)=>ALL_PLAYERS.filter(p=>p.nat===nat&&p.year===year).slice(0,n);
    const byId=id=>teamCombos(roster).find(c=>c.id===id);
    let roster=[...pick('🇹🇼',2023,8),...pick('🇹🇼',2026,3)];
    assert.equal(byId('year-team').count,8);assert(!byId('year-team').active);
    assert.equal(byId('year-team').need,9);
    roster=[...pick('🇹🇼',2023,9),...pick('🇹🇼',2026,8)];
    assert.equal(byId('year-team').label,'2023 台灣隊');
    assert.equal(JSON.stringify(byId('year-team').effect),JSON.stringify({bat:2}));
    roster=pick('🇹🇼',2023,20);
    assert.equal(JSON.stringify(byId('year-team').effect),JSON.stringify({bat:5}));
    assert(byId('year-team').max);
    roster=[...pick('🇯🇵',2023,6),...pick('🇺🇸',2023,6)];
    assert.equal(byId('same-wbc').count,12);assert(byId('same-wbc').active);
    assert.equal(byId('champions').count,6,'only the 2023 champion Japan counts');
    roster=pick('🇯🇵',2023,14);
    assert(!byId('same-wbc').active,'one nation alone is not cross-nation chemistry');
    roster=[...pick('🇯🇵',2023,14),...pick('🇺🇸',2023,3)];
    assert(!byId('same-wbc').active,'three foreign cards are not enough');
    roster=[...pick('🇯🇵',2023,8),...pick('🇺🇸',2023,4)];
    assert(byId('same-wbc').active,'four from another nation qualify');
    // 板凳、牛棚未啟用的格子不算
    const extra=ALL_PLAYERS.find(p=>p.nat!==getNationConfig(myNation).flag&&!p.pit);
    bench[benchSlots]=extra;
    assert(!activeRoster().includes(extra));
    bench[benchSlots]=null;
  `);
});

test('golden keystone needs the starting 2B and SS from the same nation and year',()=>{
  matchCase(`
    const at=pos=>DEF_POS.indexOf(pos);
    const pair=ALL_PLAYERS.filter(p=>p.nat==='🇯🇵'&&p.year===2023);
    const second=pair.find(p=>hasPos(p,'2B')),short=pair.find(p=>hasPos(p,'SS')&&p!==second);
    lineup[at('2B')]=second;lineup[at('SS')]=short;
    let c=teamCombos().find(c=>c.id==='keystone');
    assert(c.active);assert.equal(JSON.stringify(c.effect),JSON.stringify({def:3}));
    lineup[at('SS')]=ALL_PLAYERS.find(p=>hasPos(p,'SS')&&p.year===2017);
    c=teamCombos().find(c=>c.id==='keystone');
    assert(!c.active);
  `);
});

test('combo total is capped at eight percent and scaled across effects',()=>{
  matchCase(`
    const fx=comboEffects([
      {effect:{bat:5}},{effect:{all:3}},{effect:{all:3}},{effect:{def:5}},{effect:{clutch:3}},
    ]);
    assert.equal(fx.raw,19);assert.equal(fx.total,8);
    assert(Math.abs(fx.bat+fx.all+fx.def+fx.clutch-8)<0.3);
    assert(fx.bat>0&&fx.def>0&&fx.clutch>0);
    const small=comboEffects([{effect:{bat:2}},{effect:{all:3}}]);
    assert.equal(small.total,5);assert.equal(small.bat,2);assert.equal(small.all,3);
  `);
});

test('combos raise my ratings, defense and clutch odds but never the opponent',()=>{
  matchCase(`
    const real=comboEffects;
    comboEffects=()=>({bat:0,all:0,def:0,clutch:0,total:0,raw:0});
    const plainBat=matchPlayerOvr(lineup[0],'lineup',0),plainSp=matchPlayerOvr(rotation[0],'rotation',0);
    startGame(opp);const oppPlain=gs.oppPitchers[0].ovr;closeGame();
    comboEffects=()=>({bat:4,all:2,def:2,clutch:3,total:8,raw:8});
    assert(matchPlayerOvr(lineup[0],'lineup',0)>plainBat,'batters get bat and all');
    assert(matchPlayerOvr(rotation[0],'rotation',0)>plainSp,'pitchers get all');
    assert.equal(matchPlayerOvr(rotation[0],'rotation',0),applyCoachRating(getEffectiveOvr(rotation[0],'rotation',0),(NATION_EFFECTS[myNation].home||0)+2));
    startGame(opp);
    assert.equal(gs.oppPitchers[0].ovr,oppPlain,'opponent unchanged');
    gs.inning=8;gs.scores=[1,1];gs.half='top';
    const withClutch=playProbabilities();
    gs.comboFx={...gs.comboFx,clutch:0};
    const noClutch=playProbabilities();
    assert(withClutch.h1>noClutch.h1,'late close game: more hits for my offense');
    gs.half='bottom';
    gs.comboFx={...gs.comboFx,def:0};const noDef=calcMatchSig().sig;
    gs.comboFx={...gs.comboFx,def:5};
    assert(calcMatchSig().sig<noDef,'my defense lowers the opponent batter edge');
    closeGame();
    comboEffects=real;
    // 組合開啟時，預覽數字仍與開打第一球一致。
    comboEffects=()=>({bat:3,all:2,def:1,clutch:1,total:7,raw:7});
    const preview=getMyMatchPreviewRatings();
    startGame(opp);
    assert.equal(gs.myStr,preview.batOvr);
    assert.equal(gs.myPitStr,preview.pitOvr);
    assert.equal(gs.myTeamOvr,preview.overall);
    closeGame();
    comboEffects=real;
  `);
});

test('every starter roster gets at most a modest combo bonus to grow from',()=>{
  game()(`
    for(const n of NATIONS){
      selNation=n.id;selLegend=n.legends[0];finishSetup();
      const fx=comboEffects();
      assert(fx.total>=3&&fx.total<=6,n.id+' starter combo '+fx.total);
      assert(teamCombos().some(c=>!c.max),'there is always a next tier to collect');
    }
  `);
});

test('every training direction adds the same total per level and keeps OVR',()=>{
  game()(`
    for(const [group,dirs] of Object.entries(TRAIN_DIRECTIONS)){
      const sums=Object.values(dirs).map(d=>d.gain.reduce((a,b)=>a+b,0));
      assert.equal(new Set(sums).size,1,group+' totals differ');
      assert.equal(sums[0],group==='pit'?5:6);
    }
    const bat=ALL_PLAYERS.find(p=>!p.pit&&p.ovr<70&&Number.isFinite(p.power));
    const pit=ALL_PLAYERS.find(p=>p.pit&&p.ovr<70);
    for(const base of [bat,pit]){
      const n=base.pit?5:6;
      for(const [id,dir] of Object.entries(TRAIN_DIRECTIONS[trainGroup(base)])){
        const card=trainedCard({...base},TRAINING.thresholds[5],0,id);
        assert.equal(card.train,id);
        assert.equal(card.ovr,base.ovr+5);
        for(let i=0;i<n;i++)assert.equal(getAbilityValue(card,i),Math.min(99,getAbilityValue(base,i)+5*dir.gain[i]),id+' ability '+i);
      }
    }
    const noPower=ALL_PLAYERS.find(p=>!p.pit&&!Number.isFinite(p.power)&&p.stats[0]<85);
    assert(noPower,'catalog has batters without a power field');
    const plain=trainedCard({...noPower},0,0,'power');
    assert.equal(getAbilityValue(plain,1),noPower.stats[0],'Lv.1 still reads contact as power');
    const strong=trainedCard({...noPower},TRAINING.thresholds[3],0,'power');
    assert.equal(getAbilityValue(strong,1),Math.min(99,noPower.stats[0]+3*3),'power direction adds +3 power per level');
    assert.equal(getAbilityValue(strong,0),Math.min(99,noPower.stats[0]+1*3));
    assert.equal(trainedCard(strong,0,0,'bal').power,undefined,'reset keeps the fallback');
    assert.equal(cardTrain(bat,'stamina'),'bal','pitcher directions do not apply to batters');
    assert.equal(cardTrain(pit,'speed'),'bal');
    assert.equal(cardTrain(bat,'nonsense'),'bal');
  `);
});

test('direction changes are free at Lv.1, cost gems later, keep XP and stars, and survive reload',()=>{
  matchCase(`
    const card=lineup[3];
    gems=1000;
    assert(setTrainingDirection(card,'power'));
    assert.equal(gems,1000,'free while no points were spent');
    Object.assign(card,trainedCard(card,TRAINING.thresholds[3],2));
    const xp=card.xp,stars=cardStars(card),wallet=gems;
    const powerVal=getAbilityValue(card,1);
    assert(setTrainingDirection(card,'speed'));
    assert.equal(gems,wallet-TRAIN_CHANGE_COST);
    assert.equal(card.xp,xp);assert.equal(cardStars(card),stars);
    assert(getAbilityValue(card,3)>getAbilityValue(PLAYER_ID_MAP.get(getPlayerKey(card)),3)+3);
    assert(getAbilityValue(card,1)<powerVal);
    assert(lineup[3]===card&&collection.includes(card),'same owned object');
    assert(loadFromSlot(AUTO_SLOT));
    const again=collection.find(c=>getPlayerKey(c)===getPlayerKey(card));
    assert.equal(again.train,'speed');assert.equal(again.xp,xp);
    gems=TRAIN_CHANGE_COST-1;
    assert.equal(setTrainingDirection(again,'bal'),false,'not enough gems');
    assert.equal(again.train,'speed');
  `);
});

test('a failed save restores the previous direction, stats and gems',()=>{
  matchCase(`
    const fresh=lineup[5];delete fresh.train;
    const freshCopy=JSON.stringify(fresh);
    saveToSlot=()=>false;
    assert.equal(setTrainingDirection(fresh,'speed'),false);
    assert.equal(JSON.stringify(fresh),freshCopy,'keys added by the change are removed again');
    const card=rotation[0];
    Object.assign(card,trainedCard(card,TRAINING.thresholds[4]));
    const stats=card.stats.slice(),wallet=gems=500;
    saveToSlot=()=>false;
    assert.equal(setTrainingDirection(card,'stamina'),false);
    assert.equal(card.train,'bal');
    assert.deepEqual(card.stats,stats);
    assert.equal(gems,wallet);
    const save=buildSaveable();
    save.collection.forEach(r=>r.train='speed');
    restoreSave(save);
    assert(collection.filter(c=>c.pit).every(c=>c.train==='bal'),'invalid direction for pitchers falls back');
    assert(collection.filter(c=>!c.pit).every(c=>c.train==='speed'));
  `);
});

test('legend cards show the same-year WBC stats of their original card',()=>{
  const run=game();
  const r=run(`
    const legends=ALL_PLAYERS.filter(p=>p.rar==='x');
    const peng=legends.find(p=>p.name.startsWith('彭政閔'));
    const html=buildAdvHTML(peng);
    const empty=legends.filter(p=>!advStatsSource(p)).map(p=>p.name);
    const sameYear=legends.every(p=>!advStatsSource(p)||advStatsSource(p).card.year===p.year);
    ({hasOps:html.includes('.950'),hasNote:!html.includes('與原卡相同'),total:legends.length,empty,
      sameYear,ryu:buildAdvHTML(legends.find(p=>p.name.startsWith('柳賢振'))).includes('沒有這位球員的出賽紀錄')})
  `);
  assert.equal(r.total,24);
  assert.ok(r.hasOps&&r.hasNote);
  assert.deepEqual([...r.empty],['柳賢振 [2013 傳奇]']);
  assert.ok(r.ryu&&r.sameYear);
});

test('the detail watermark is the player own jersey number and the look editor has no number field',()=>{
  const run=game();
  const r=run(`
    const peng=ALL_PLAYERS.find(p=>p.name==='彭政閔'&&p.year===2013);
    const noNum={...peng,jersey:undefined};
    ({peng:jerseyWatermark(peng),fallback:jerseyWatermark(noNum),year:String(noNum.year).slice(-2),
      numbered:ALL_PLAYERS.filter(p=>/^[0-9]{1,2}$/.test(p.jersey||'')).length,
      editor:typeof buildLookEditorHTML})
  `);
  assert.equal(r.peng,'23');
  assert.equal(r.fallback,r.year);
  assert.equal(r.numbered,data('players').length);
});

test('team header ratings include the same combo bonus as the match',()=>{
  const run=game();
  const r=run(`
    startTaiwan();
    const real=comboEffects;
    comboEffects=()=>({bat:0,all:0,def:0,clutch:0,total:0,raw:0});
    const off=[getBattingSummaryOvr(),getPitchingSummaryOvr(),getDefenseSummaryOvr()];
    comboEffects=()=>({bat:3,all:2,def:3,clutch:0,total:8,raw:8});
    const on=[getBattingSummaryOvr(),getPitchingSummaryOvr(),getDefenseSummaryOvr()];
    comboEffects=real;
    ({off,on,expect:[applyCoachRating(off[0],5),applyCoachRating(off[1],2),applyCoachRating(off[2],3)]})
  `);
  assert.deepEqual([...r.on],[...r.expect]);
  assert.ok(r.on[0]>r.off[0]);
});

test('results show an MVP, combos and breakthrough shard progress',()=>{
  matchCase(`
    startGame(opp);
    const sp=gs.myPitchers[0];
    gs.half='bottom';
    pickPlayAdvanced=()=>'k';
    simNext();simNext();
    assert.equal(sp.k,2);
    assert.equal(sp.outsRec,2);
    gs.myBox[0].pa=4;gs.myBox[0].ab=4;gs.myBox[0].h=3;gs.myBox[0].hr=2;gs.myBox[0].rbi=4;
    const mvp=matchMvp();
    assert.equal(mvp.name,gs.myBox[0].name);
    assert.match(mvp.line,/3 安 2 轟 4 打點/);
    gs.myBox[0].h=0;gs.myBox[0].hr=0;gs.myBox[0].rbi=0;
    sp.outsRec=18;sp.k=9;sp.ra=0;
    assert.equal(matchMvp().name,sp.name);
    assert.match(matchMvp().line,/6\\.0 局 9 K 0 失分/);
    renderMatchCombos();
    const combos=document.getElementById('gr-combos');
    assert.ok(combos.children.length>=1);
    closeGame();
  `);
});

test('the collection flags only players who can break through right now',()=>{
  const run=game();
  const r=run(`
    startTaiwan();
    document.getElementById('sc-collection').classList.contains=()=>true;
    const chip=document.getElementById('break-chip'),grid=document.getElementById('collection-grid');
    const badges=()=>grid.children.filter(c=>c.innerHTML.includes('cc-break')).length;
    renderCollection();
    const start=[chip.hidden,badges()];
    const card=collection.find(p=>p.rar==='r');
    const trained=trainedCard(card,TRAINING.thresholds[TRAINING.baseLevels-1]);
    collection[collection.indexOf(card)]=trained;
    GameState.shards={r:breakthroughCost(trained)-1};renderCollection();
    const short=[chip.hidden,badges()];
    GameState.shards={r:breakthroughCost(trained)};renderCollection();
    const ready=[chip.hidden,chip.textContent,badges()];
    toggleBreakFilter();
    const only=[chip.textContent,grid.children.length];
    breakthroughCard(trained);renderCollection();
    ({start,short,ready,only,after:[chip.hidden,badges(),collectionBreakOnly,grid.children.length>1]})
  `);
  assert.equal(JSON.stringify(r),JSON.stringify({start:[true,0],short:[true,0],ready:[false,'可突破 1',1],only:['顯示全部',1],after:[true,0,false,true]}));
});

test('nation and combo bonuses reach sub-ratings and long relievers get the bullpen bonus',()=>{
  matchCase(`
    myNation='ve';
    comboEffects=()=>({bat:0,all:0,def:0,clutch:0,total:0,raw:0});
    startGame(opp);
    const lr=gs.myPitchers.find(p=>p.type==='LR');
    const card=rotation.find(p=>p&&getPlayerKey(p)===lr.cardId);
    const idx=rotation.indexOf(card);
    assert.equal(matchPlayerBonus(card,'rotation',{relief:true}),8);
    assert.equal(lr.ovr,matchPlayerOvr(card,'rotation',idx,getCoachBonus().pitBonus+getCoachBonus().mgrBonus,{relief:true}));
    assert.equal(lr.stuff,applyCoachRating(getAbilityValue(card,0),8*ABILITY_BONUS_SHARE));
    const sp=gs.myPitchers[0];
    assert.equal(sp.type,'SP');
    assert.equal(sp.stuff,getAbilityValue(rotation[0],0));
    closeGame();
    myNation='us';
    startGame(opp);
    const b=gs.myBatters[0],p=lineup[battingOrder[0]];
    assert.equal(b.power,applyCoachRating(getAbilityValue(p,1),5*ABILITY_BONUS_SHARE));
    assert.equal(b.speed,applyCoachRating(getAbilityValue(p,3),5*ABILITY_BONUS_SHARE));
    closeGame();
  `);
});

test('the pitching plan decides when my starter leaves, not the rival starter, and survives a save',()=>{
  matchCase(`
    autoSave=saveToSlot=()=>true;
    const starter={type:'SP',stamina:40,faced:20};
    const done=(plan,inning,stamina)=>{gs={inning,outs:1};return pitcherDone({...starter,stamina},plan)};
    assert.equal(done('early',4,40),true);assert.equal(done('normal',4,40),false);assert.equal(done('long',4,40),false);
    assert.equal(done('early',6,54),true);assert.equal(done('early',5,54),false);
    assert.equal(done('normal',7,34),true);assert.equal(done('long',7,34),false);
    assert.equal(done('normal',9,90),true);assert.equal(done('long',9,90),false);
    for(const plan of Object.keys(PITCH_PLANS))assert.equal(done(plan,3,5),true);
    assert.equal(done('nope',4,40),false);
    gs=null;
    GameState.pitchPlan='long';startGame(opp);assert.equal(gs.pitchPlan,'long');closeGame();
    const saved=JSON.parse(JSON.stringify(buildSaveable()));
    GameState.pitchPlan='normal';restoreSave(saved);assert.equal(GameState.pitchPlan,'long');
    for(const bad of [undefined,'toString',['long'],7]){restoreSave({...saved,pitchPlan:bad});assert.equal(GameState.pitchPlan,'normal');}
  `);
});

test('starters rotate game to game and pitcher fatigue carries over and survives a save',()=>{
  matchCase(`
    autoSave=saveToSlot=()=>true;
    const play=()=>{startGame(opp);stopSimulation();let n=0;while(gs&&!gs.done&&n<3000){if(gs.decision)gs.decision=null;simNext();n++;}};
    const sids=rotation.map(p=>p&&getPlayerKey(p));
    play();
    assert.equal(gs.starterIndex,0);
    assert.equal(gs.myPitchers[0].cardId,sids[0]);
    const aceFatigue=pitcherFatigue(rotation[0]);
    assert.ok(aceFatigue>PITCH_FATIGUE.restedAt,'a full start leaves the ace tired: '+aceFatigue);
    assert.equal(GameState.pitching.next,1);
    closeGame();
    play();
    assert.equal(gs.myPitchers[0].cardId,sids[1]);
    assert.equal(gs.myPitchers[0].type,'SP');
    const lr=gs.myPitchers.find(p=>p.cardId===sids[0]);
    assert.equal(lr.type,'LR');
    assert.equal(lr.startStamina,100-aceFatigue);
    if(!lr.faced)assert.equal(pitcherFatigue(rotation[0]),Math.max(0,aceFatigue-PITCH_FATIGUE.recover));
    closeGame();
    const saved=JSON.parse(JSON.stringify(buildSaveable()));
    GameState.pitching={next:0,fatigue:{},last:[]};
    restoreSave(saved);
    assert.equal(GameState.pitching.next,2);
    assert.deepEqual({...GameState.pitching.fatigue},{...saved.pitching.fatigue});
    const bad=JSON.parse(JSON.stringify(saved));
    bad.pitching={next:-3,fatigue:{x:'a',y:500},last:'nope'};
    restoreSave(bad);
    assert.deepEqual(JSON.parse(JSON.stringify(GameState.pitching)),{next:0,fatigue:{y:80},last:[]});
  `);
});

test('a tired starter is skipped and the preview uses the starter of the day',()=>{
  matchCase(`
    const sids=rotation.map(p=>p&&getPlayerKey(p));
    GameState.pitching={next:0,fatigue:{[sids[0]]:60,[sids[1]]:30},last:[]};
    const s=todayStarter();
    assert.equal(s.index,1);
    const {pitBonus,mgrBonus}=getCoachBonus();
    assert.equal(getMyMatchPreviewRatings().pitOvr,matchPlayerOvr(rotation[1],'rotation',1,pitBonus+mgrBonus));
    startGame(opp);
    assert.equal(gs.myPitchers[0].cardId,sids[1]);
    assert.equal(gs.myPitchers[0].stamina,70);
    closeGame();
    GameState.pitching={next:0,fatigue:Object.fromEntries(sids.filter(Boolean).map((id,i)=>[id,79-i])),last:[]};
    assert.equal(todayStarter().index,sids.filter(Boolean).length-1);
  `);
});

test('benching a tired pitcher or leaving mid-game does not wipe fatigue',()=>{
  matchCase(`
    autoSave=saveToSlot=()=>true;
    const ace=rotation[0],aceId=getPlayerKey(ace);
    GameState.pitching={next:1,fatigue:{[aceId]:80},last:[]};
    const second=rotation[1];
    rotation[0]=second;rotation[1]=null;
    startGame(opp);
    stopSimulation();
    gs.half='bottom';pickPlayAdvanced=()=>'k';simNext();
    closeGame();
    rotation[0]=ace;rotation[1]=second;
    assert.equal(GameState.pitching.fatigue[aceId],60,'benched ace recovers only 20');
    assert.ok(Object.keys(GameState.pitching.fatigue).length>=2,'the pitcher who threw before leaving is tired');
    const before=JSON.stringify(GameState.pitching);
    startGame(opp);stopSimulation();closeGame();
    assert.equal(JSON.stringify(GameState.pitching),before,'quitting before a pitch changes nothing');
  `);
});

test('pinch runner takes the lead runner and his batting slot',()=>{
  matchCase(`
    startGame(opp);stopSimulation();
    gs.half='top';gs.outs=0;
    const runner=gs.myBatters[4];
    gs.bases=[null,{...runner},null];
    const before=gs.myBench.length;
    const fastest=[...gs.myBench].sort((a,b)=>(b.speed??0)-(a.speed??0))[0];
    openTactics();
    assert.ok(tacticOptions().some(o=>o.key==='pinchrun'));
    chooseTactic('pinchrun',gs.myBench.indexOf(fastest));
    assert.equal(gs.myBatters[4],fastest);
    assert.equal(gs.bases[1].cardId,fastest.cardId);
    assert.equal(gs.myBench.length,before-1);
    assert.ok(fastest._pinchRun);
    assert.ok(gs.decision,'still deciding the plate appearance after the substitution');
    hideTactics();closeGame();
  `);
});

test('hit-and-run, squeeze and alignments resolve as described',()=>{
  matchCase(`
    startGame(opp);stopSimulation();
    gs.half='top';gs.outs=0;gs.bases=[{...gs.myBatters[5]},null,null];
    pickPlayAdvanced=()=>'h1';
    simNext('hitrun');
    assert.ok(gs.bases[0]&&!gs.bases[1]&&gs.bases[2],'single on hit-and-run sends the runner to third');
    gs.outs=0;gs.bases=[{...gs.myBatters[5]},null,null];
    pickPlayAdvanced=()=>'k';
    Math.random=()=>0.999;
    simNext('hitrun');
    assert.equal(gs.outs,2,'strike out and throw out');
    gs.outs=1;gs.bases=[null,null,{...gs.myBatters[6]}];
    const s0=gs.scores[0];
    Math.random=()=>0;
    simNext('squeeze');
    assert.equal(gs.scores[0],s0+1);
    assert.equal(gs.outs,2);
    gs.outs=0;gs.bases=[null,null,{...gs.myBatters[6]}];
    Math.random=()=>0.999;
    simNext('squeeze');
    assert.equal(gs.scores[0],s0+1,'failed squeeze scores nothing');
    assert.ok(gs.bases[0]&&!gs.bases[2],'runner out at home, batter on first');
    gs.outs=0;gs.bases=[null,{...gs.myBatters[7]},{...gs.myBatters[6]}];
    simNext('squeeze');
    assert.ok(gs.bases[0]&&gs.bases[1]&&!gs.bases[2],'unforced runner on second stays at second');
    Math.random=()=>0.5;
    gs.outs=0;gs.bases=[{...gs.myBatters[5]},null,null];
    assert.equal(playProbabilities('hitrun').sh,0,'hit-and-run never turns into a bunt');
    const b=getCurBatter(false);
    gs.half='bottom';
    const power={...b,power:90,contact:70},contact={...b,power:65,contact:85};
    const p=getCurPitcher(false);
    const base=(bat,act)=>{const w=adjustedWeights({sh:0,sf:0,hr:.03,h3:.01,h2:.05,h1:.15,bb:.08,k:.2,go:.2,fo:.18,dp:0},bat,p,act);return w;};
    assert.ok(base(power,'shift').h1<base(power,'normal').h1,'shift takes singles from pull hitters');
    assert.ok(base(contact,'shift').h1>base(contact,'normal').h1,'shift gives singles to contact hitters');
    assert.ok(base(power,'deep').h2<base(power,'normal').h2&&base(power,'deep').h1>base(power,'normal').h1);
    closeGame();
  `);
});

test('pinch runner finds the runner by card id even when a namesake is in the lineup',()=>{
  matchCase(`
    startGame(opp);stopSimulation();
    gs.half='top';gs.outs=0;
    const a=gs.myBatters[0],b=gs.myBatters[4];
    const origName=b.name;
    b.name=a.name;
    gs.bases=[{...b},null,null];
    const sub=gs.myBench[0];
    replaceRunner(0);
    assert.equal(gs.myBatters[0],a,'the namesake batting first stays');
    assert.equal(gs.myBatters[4],sub);
    assert.equal(gs.bases[0].cardId,sub.cardId);
    b.name=origName;closeGame();
  `);
});

test('the opponent uses tactics only late, close and in the right spot',()=>{
  matchCase(`
    startGame(opp);stopSimulation();
    const set=(inning,outs,bases,scores)=>Object.assign(gs,{half:'bottom',inning,outs,scores,oppBatterIdx:0,
      bases:bases.map((on,i)=>on?{...gs.oppBatters[8-i]}:null)});
    gs.oppBatters[0].contact=80;
    Math.random=()=>0;
    set(8,1,[0,0,1],[2,2]);assert.equal(opponentTactic(),'squeeze');
    set(8,0,[0,0,1],[2,2]);assert.equal(opponentTactic(),null,'no squeeze with nobody out');
    set(3,1,[0,0,1],[2,2]);assert.equal(opponentTactic(),null,'not early');
    set(8,1,[0,0,1],[1,2]);assert.equal(opponentTactic(),null,'not while leading');
    set(8,1,[0,0,1],[6,2]);assert.equal(opponentTactic(),null,'not when far behind');
    set(6,1,[1,0,0],[2,2]);assert.equal(opponentTactic(),'hitrun');
    set(6,2,[1,0,0],[2,2]);assert.equal(opponentTactic(),null,'not with two outs');
    set(6,1,[1,1,0],[2,2]);assert.equal(opponentTactic(),null,'second base must be open');
    Math.random=()=>0.99;
    set(8,1,[0,0,1],[2,2]);assert.equal(opponentTactic(),null,'not every time');
    closeGame();
  `);
});

test('opponent tactics resolve through my defense, and infield-in counters the squeeze',()=>{
  matchCase(`
    startGame(opp);stopSimulation();
    const third=()=>Object.assign(gs,{half:'bottom',inning:8,outs:1,scores:[2,2],bases:[null,null,{...gs.oppBatters[8]}]});
    gs.oppPinchRan=true;
    const real=opponentTactic;
    opponentTactic=()=>'squeeze';
    const chance=squeezeChance(getCurBatter(false));
    Math.random=()=>chance-0.1;
    third();simNext('normal');
    assert.equal(gs.scores[1],3,'squeeze works against a normal defense');
    third();gs.oppBatterIdx=0;
    Math.random=()=>squeezeChance(getCurBatter(false))-0.1;
    simNext('infield');
    assert.equal(gs.scores[1],2,'infield-in stops it');
    assert.equal(gs.scores[0],2);
    let asked=0;opponentTactic=()=>{asked++;return 'squeeze';};
    third();simNext('walk');
    assert.equal(asked,0,'an intentional walk leaves no tactic');
    opponentTactic=()=>'hitrun';
    pickPlayAdvanced=()=>'h1';Math.random=()=>0.99;
    Object.assign(gs,{half:'bottom',outs:0,bases:[{...gs.oppBatters[7]},null,null]});
    simNext('normal');
    assert.ok(gs.bases[0]&&gs.bases[2],'hit-and-run runner reaches third');
    opponentTactic=()=>{throw new Error('must not run in my half');};
    Object.assign(gs,{half:'top',outs:0,bases:[null,null,null]});
    simNext('normal');
    opponentTactic=real;closeGame();
  `);
});

test('the opponent pinch-runs once, with a clearly faster bench player',()=>{
  matchCase(`
    startGame(opp);stopSimulation();
    const fast=gs.oppBench[0];fast.speed=95;
    const runner=gs.oppBatters[2];runner.speed=60;
    Object.assign(gs,{half:'bottom',inning:8,outs:0,scores:[2,2],bases:[null,{...runner},null]});
    const mine=gs.myBatters.slice(),benchSize=gs.myBench.length;
    assert.equal(opponentPinchRun(),fast);
    assert.equal(gs.oppBatters[2],fast);
    assert.equal(gs.bases[1].cardId,fast.cardId);
    assert.ok(!gs.oppBench.includes(fast)&&gs.oppBox.includes(fast));
    assert.deepEqual(gs.myBatters,mine);assert.equal(gs.myBench.length,benchSize);
    gs.bases=[null,{...gs.oppBatters[3],speed:40},null];
    assert.equal(opponentPinchRun(),null,'only once a game');
    closeGame();
  `);
});

test('line score and pitching lines add up to the final score',()=>{
  matchCase(`
    for(let n=0;n<25;n++){
      startGame(opp);stopSimulation();
      const real=endGame;endGame=()=>{gs.done=true;};
      for(let i=0;!gs.done&&i<3000;i++)simNext();
      endGame=real;
      const sum=a=>Array.from(a,x=>x??0).reduce((x,y)=>x+y,0);
      const [mine,theirs]=gs.lineScore;
      assert.equal(sum(mine),gs.scores[0]);assert.equal(sum(theirs),gs.scores[1]);
      assert.equal(mine.length,gs.inning);
      assert.ok(Array.from(mine).every(Number.isInteger),'every top half has a number');
      const total=key=>sum(gs.myPitchers.map(p=>p[key]));
      assert.equal(total('ra'),gs.scores[1]);
      assert.equal(total('hitsAllowed'),gs.stats.oppH);
      assert.equal(total('bb'),gs.stats.oppBB);
      assert.equal(total('k'),gs.stats.myK);
      assert.equal(total('outsRec'),gs.defensiveOuts[0]);
      gs=null;
    }
    assert.equal(inningsPitched(16),'5.1');assert.equal(inningsPitched(),'0.0');
  `);
});

test('a home team that does not bat in the ninth shows X',()=>{
  matchCase(`
    startGame(opp);stopSimulation();
    Object.assign(gs,{lineScore:[[0,0,0,0,0,0,0,0,0],[1,0,0,0,0,0,0,2]],scores:[0,3]});
    renderLineScore();
    const row=el('gr-line').children[0].children[2].children.map(c=>c.textContent);
    assert.equal(row.slice(1).join(' '),'1 0 0 0 0 0 0 2 X 3 '+gs.stats.oppH);
    gs=null;
  `);
});

test('the WBC result line renders its flag as markup, not as text',()=>{
  matchCase(`
    flagIcon=()=>'<svg data-flag></svg>';
    selMatchMode='wbc';
    WBC2026.play();stopSimulation();
    gs.scores=[5,2];gs.defensiveOuts=[27,27];
    endGame();
    assert.equal(el('wc-result').hidden,true);
    const line=el('gr-again').children.at(-1);
    assert.match(el('gr-others').innerHTML,/C 組 · 暫列第 1 名/);
    assert.match(line.innerHTML,/<svg data-flag>/);
    assert.ok(!String(line.textContent??'').includes('<svg'));
    gs=null;
  `);
});

test('leaving a match in progress asks first and resumes quick play',()=>{
  matchCase(`
    el('gs-leave').hidden=true;
    startGame(opp);leaveGame();
    assert.equal(gs,null,'nothing played yet: leave at once');
    startGame(opp);simNext('normal');simAuto(true);
    leaveGame();
    assert.ok(gs,'still in the match');assert.equal(el('gs-leave').hidden,false);assert.equal(timers.size,0);
    stayInGame();
    assert.equal(el('gs-leave').hidden,true);assert.equal(timers.size,1);assert.equal(simKeyOnly,true);
    stopSimulation();leaveGame();stayInGame();
    assert.equal(timers.size,0,'does not start a simulation that was not running');
    leaveGame();closeGame();
    assert.equal(gs,null);assert.equal(el('gs-leave').hidden,true);
    startGame(opp);simNext('normal');endGame();leaveGame();
    assert.equal(gs,null,'a finished match closes at once');
  `);
});

test('the ability tab uses the same recorded stats as the advanced tab',()=>{
  const r=game()(`
    const borrowed=ALL_PLAYERS.filter(p=>{const s=advStatsSource(p);return s?.borrowed&&!!s.card.pit===!!p.pit;});
    const blank=borrowed.filter(p=>{
      const x=advStatsSource(p).card.excel;
      return (p.pit?x.era&&x.whip:x.ops&&x.obp)&&buildDetailSummaryHTML(p).includes('>--<');
    });
    ({borrowed:borrowed.length,blank:blank.map(p=>p.name).join()})
  `);
  assert.ok(r.borrowed>0);assert.equal(r.blank,'');
});

test('the version shown in settings matches the release in sw.js',()=>{
  const shown=game()(`APP_VERSION`);
  const cache=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8').split('\n')[0];
  assert.ok(cache.includes('-ios-'+shown.slice(1)+'-'),shown+' vs '+cache);
});

test('the home banner names the real next WBC opponent',()=>{
  matchCase(`
    GameState.wbc=null;
    assert.equal(WBC2026.headline(),'預賽第 1 場 · 對戰澳洲');
    selMatchMode='wbc';WBC2026.play();stopSimulation();
    assert.equal(WBC2026.headline().split('對戰')[1],gs.opp.name.replace(/ \\d{4}$/,''));
    gs.scores=[5,2];gs.defensiveOuts=[27,27];endGame();
    assert.equal(WBC2026.headline(),'預賽第 2 場 · 對戰日本');
    assert.equal(getSeasonBannerSub(),WBC2026.headline());
    gs=null;
  `);
});

test('pages do not advertise things the game does not have',()=>{
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const app=fs.readFileSync(new URL('../game/app.js',import.meta.url),'utf8');
  for(const text of ['金幣','商店兌換','任務解鎖','93 位'])assert.ok(!html.includes(text),text);
  assert.ok(!app.includes("uiIcon('coin')"),'coach upgrades cost gems');
  assert.match(html,/id="backend-section" hidden/);
});

test('a player removed by hand leaves the slot empty and the removal is saved',()=>{
  game()(`
    startTaiwan();
    for(const slots of [bench,lineup,rotation,bullpen]){
      const i=slots.findIndex(Boolean),p=slots[i];
      removeFromTeam(p);
      assert.equal(slots[i],null);
      assert.ok(![...lineup,...bench,...rotation,...bullpen].includes(p),'not put back elsewhere');
    }
    const layout=()=>JSON.stringify([lineup,bench,rotation,bullpen].map(a=>a.map(p=>p?getPlayerKey(p):null)));
    const now=layout();
    assert.ok(loadFromSlot(AUTO_SLOT));
    assert.equal(layout(),now,'same after reload');
  `);
});
test('nothing outside the pack and scout pickers spends gems on one tap',()=>{
  const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const app=read('game/app.js'),html=read('index.html');
  assert.match(html,/onclick="confirmSpend\('招募新教練？',300,recruitCoach\)"/);
  assert.match(app,/onclick="askUpgradeScout\(/);
  assert.match(app,/confirmSpend\(c\.name\+' 升到/);
  assert.match(app,/if\(cost\)confirmSpend\('改為'/);
  game()(`
    startTaiwan();
    const els={};
    document.getElementById=id=>els[id]??={textContent:'',style:{},classList:{on:false,add(){this.on=true},remove(){this.on=false}}};
    let ran=0;
    gems=300;
    confirmSpend('a',300,()=>ran++);
    assert.equal(ran,0,'asks first');
    assert.ok(els['spend-overlay'].classList.on);
    closeSpend();acceptSpend();
    assert.equal(ran,0,'cancel does nothing');
    confirmSpend('a',300,()=>ran++);acceptSpend();acceptSpend();
    assert.equal(ran,1,'a double tap runs once');
    confirmSpend('a',301,()=>ran++);
    assert.ok(!els['spend-overlay'].classList.on,'not opened when gems are short');
    acceptSpend();
    assert.equal(ran,1);
  `);
});

test('every card spends all its points, stays under 99 and never drops when levelling',()=>{
  game()(`
    const bad=[];
    for(const card of ALL_PLAYERS){
      const size=card.pit?5:6,read=c=>Array.from({length:size},(_,i)=>getAbilityValue(c,i)),sum=v=>v.reduce((a,b)=>a+b,0);
      const base=read(card);
      for(const [id,dir] of Object.entries(TRAIN_DIRECTIONS[trainGroup(card)])){
        let last=base;
        for(let level=1;level<=16;level++){
          const now=read(trainedCard(card,TRAINING.thresholds[level-1],5,id));
          const want=Math.min(99*size,sum(base)+(level-1)*size);
          if(sum(now)!==want||now.some((v,i)=>v<last[i]||v>99))bad.push([card.name,id,level,now]);
          if(level===2&&base.every(v=>v<=96)&&now.some((v,i)=>v!==base[i]+dir.gain[i]))bad.push([card.name,id,'gain']);
          last=now;
        }
      }
    }
    assert.equal(bad.length,0,JSON.stringify(bad.slice(0,3)));
  `);
});

test('cards trained before the new rules get one free direction change that survives reload',()=>{
  matchCase(`
    const card=lineup[3],key=getPlayerKey(card),find=()=>collection.find(c=>getPlayerKey(c)===key);
    Object.assign(card,trainedCard(card,TRAINING.thresholds[3],0,'bal'));
    const old=buildSaveable();delete old.trainRules;
    restoreSave(old);
    assert.equal(find().freeTrain,true);
    assert.equal(find().xp,TRAINING.thresholds[3]);
    assert.ok(collection.filter(c=>c!==find()).every(c=>!c.freeTrain),'untrained cards are already free');
    gems=500;
    assert.ok(saveToSlot(AUTO_SLOT)&&loadFromSlot(AUTO_SLOT));
    assert.equal(find().freeTrain,true,'kept until used');
    assert.ok(setTrainingDirection(find(),'speed'));
    assert.equal(gems,500);
    assert.ok(loadFromSlot(AUTO_SLOT));
    assert.ok(!find().freeTrain,'used once');
    assert.ok(setTrainingDirection(find(),'power'));
    assert.equal(gems,500-TRAIN_CHANGE_COST);
    find().freeTrain=true;
    saveToSlot=()=>false;
    assert.equal(setTrainingDirection(find(),'bal'),false);
    assert.equal(find().freeTrain,true,'a failed save gives it back');
  `);
});
test('season prizes pay once and leaving mid-game counts as a 0:9 loss',()=>{
  matchCase(`
    const play=(x,y)=>{
      const rival=WBC2026.opponent();
      gs=null;startGame(rival);
      gs.scores=[x,y];gs.defensiveOuts=[27,27];gs.stats.myHR=0;
      endGame();const v=WBC2026.current();closeGame();return v;
    };
    const season=()=>{GameState.wbc=WBC2026.makeSeason(myNation,5);selMatchMode='wbc';};
    season();gems=0;let v;
    for(let i=0;i<7;i++)v=play(3,1);
    assert.equal(v.finish,'世界冠軍');assert.equal(gems,7*100+500);
    renderMatchSetup();assert.equal(gems,1200,'opening the page again pays nothing');
    season();gems=0;
    for(let i=0;i<6;i++)play(3,1);
    v=play(1,3);
    assert.equal(v.finish,'亞軍');assert.equal(gems,6*100+200+LOSS_REWARD);
    season();gems=0;
    startGame(WBC2026.opponent());confirmLeave();
    assert.equal(WBC2026.current().mine.length,1);
    startGame(WBC2026.opponent());leaveGame();
    assert.equal(gs,null);assert.equal(WBC2026.current().mine.length,1,'leaving before the first pitch is free');
    startGame(WBC2026.opponent());simNext('normal');leaveGame();stayInGame();
    assert.equal(WBC2026.current().mine.length,1);
    leaveGame();confirmLeave();
    assert.equal(WBC2026.current().mine.length,2);
    assert.deepEqual([...GameState.wbc.results].map(g=>[g.x,g.y].sort().join(':')),['0:9','0:9']);
    assert.equal(gems,0);
    assert.ok(loadFromSlot(AUTO_SLOT));
    assert.equal(WBC2026.current().mine.length,2,'saved');
    const before=GameState.wbc.results.length;
    startGame(opp);simNext('normal');leaveGame();confirmLeave();
    assert.equal(GameState.wbc.results.length,before,'other modes are unaffected');
  `);
});

test('Taiwan 2009 is a journey opponent that fields its own cards',()=>{
  matchCase(`
    myNation='jp';
    const tw=journeyOpponents().find(t=>t.name==='台灣 2009');
    assert.ok(tw);
    startGame(tw);
    assert.equal(gs.oppBatters.length,9);
    for(const p of [...gs.oppBatters,...gs.oppPitchers])assert.ok(ALL_PLAYERS.some(c=>c.name===p.name&&c.year===2009&&c.nat==='🇹🇼'),p.name);
  `);
});

test('renamed cards are still found from old saves',()=>{
  matchCase(`
    for(const [old,year,name,id] of [
      ['胡智為',2023,'胡智爲','2qd5-2qd8-胡智為-2023'],
      ['藤川球児',2009,'藤川球兒','2qcv-2qd1-藤川球児-2009'],
      ['鄭大鉉',2009,'鄭大炫','2qcw-2qd3-鄭大鉉-2009']]){
      for(const ref of [{id,name:old,year},{name:old,year},old+'|'+year]){
        const found=typeof ref==='string'?findPlayerCompat(old,year):findPlayerCompat(ref);
        assert.equal(found?.name,name);assert.equal(found.year,year);assert.equal(found.id,id);
      }
    }
  `);
});

test('one player keeps one spelling across editions',()=>{
  const names=new Map(),spelling=new Map();
  for(const p of JSON.parse(fs.readFileSync(new URL('../data/players.json',import.meta.url),'utf8'))){
    const zh=p.name.replace(/ \[.*/,''),en=p.en.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('-',' ');
    for(const [map,key,value] of [[names,p.nat+en,zh],[spelling,p.nat+zh,p.en]]){
      assert.equal(map.get(key)??value,value,`${p.year} ${p.name} ${p.en}`);map.set(key,value);
    }
  }
});

test('the journey suggests the strongest beatable team that is still open',()=>{
  matchCase(`
    journeyProgress={};
    const all=journeyOpponents(),power=t=>getOpponentMatchPreviewRatings(t).overall;
    const flag=getNationConfig(myNation).flag;
    assert.ok(all.length>40&&all.every(t=>t.flag!==flag));
    const first=suggestJourney(all,84);
    assert.ok(first.fair&&84-first.power>=FAIR_EDGE);
    assert.ok(all.every(t=>84-power(t)<FAIR_EDGE||power(t)<=first.power));
    journeyProgress[getJourneyKey(first.opp)]=1;
    assert.notEqual(getJourneyKey(suggestJourney(all,84).opp),getJourneyKey(first.opp));
    const weak=suggestJourney(all,50);
    assert.equal(weak.fair,false);assert.equal(weak.power,Math.min(...all.map(power)));
    all.forEach(t=>journeyProgress[getJourneyKey(t)]=3);
    journeyProgress[getJourneyKey(all[4])]=2;
    assert.equal(suggestJourney(all,84).opp,all[4],'then the one missing stars');
    journeyProgress[getJourneyKey(all[4])]=3;
    assert.equal(suggestJourney(all,84),null);
    assert.equal(suggestedCardHTML(null),'');
    assert.equal(dynastyOpponents().length,6);
  `);
});
test('key simulation stops two to five times in every full match',()=>{
  matchCase(`
    for(let i=0;i<12;i++){
      startGame(OPPS[i%OPPS.length]);
      let stops=0;
      simAuto(true);
      for(let n=0;!gs.done&&n<3000;n++){
        tick();
        if(gs.decision){stops++;assert(gs.inning>=5);el('gs-tactic-close').onclick();}
      }
      assert(gs.done&&stops>=2&&stops<=5,'match '+i+' stopped '+stops);
      closeGame();
    }
  `);
});

test('a journey win leads to the next team, a loss to a rematch',()=>{
  matchCase(`
    const end=(a,b)=>{gs.scores=[a,b];gs.stats.myHR=0;endGame();};
    startGame(opp);end(1,3);
    assert.equal(gs.nextOpp,null);assert.equal(el('gr-again').textContent,'再戰');
    assert(el('gr-reward').innerHTML.includes('+20 '));
    resetGame();assert.equal(gs.opp.name,opp.name);
    end(4,0);
    const next=gs.nextOpp;
    assert.ok(next&&getJourneyKey(next)!==getJourneyKey(opp));
    assert.notEqual(next.flag,opp.flag);
    assert.equal(suggestJourney(journeyOpponents(),getMyMatchPreviewRatings().overall).opp,next,'same pick as the match page');
    assert.equal(el('gr-again').textContent,'下一隊');
    assert.equal(el('gr-reward').hidden,false);assert(el('gr-reward').innerHTML.includes('+250'));
    resetGame();assert.equal(gs.opp.name,next.name);assert.equal(gs.done,false);
    closeGame();
  `);
});

test('the broadcast view shows the line score and newest plays first, and keeps a held at-bat',()=>{
  matchCase(`
    startGame(opp);
    assert.equal(el('gs-log').children.length,0);
    gs.bases=[{name:'A'},null,null];updateGameUI();
    assert.deepEqual(['base1','base2','base3'].map(id=>el(id).className),['on','','']);
    el('gs-leave').hidden=true;
    gs.inning=11;gs.lineScore[0][10]=2;updateGameUI();
    assert(el('gs-line').innerHTML.includes('>11</th>')&&!el('gs-line').innerHTML.includes('>2</th>'),'extra innings scroll the table');
    gs.inning=7;gs.scores=[1,1];gs.myPitchers[0].faced=1;gs.bases=[null,null,null];
    pickPlayAdvanced=()=>'k';attemptSteal=()=>false;
    simAuto(true);tick();assert(gs.decision);
    el('gs-tactic-close').onclick();
    leaveGame();assert.equal(timers.size,0);assert.equal(gs.outs,0);
    stayInGame();assert.equal(timers.size,1);
    const batter=el('gs-batter-name').textContent;
    tick();assert.equal(gs.outs,1,'the held at-bat is still played');
    assert.equal(el('gs-batter-name').textContent,batter,'the result stays with its batter');
    const group=el('gs-log').children[0];
    assert.equal(group.children[0].textContent,'7 局上');
    assert(group.children[1].children[0].textContent.includes('三振'));
    tick();assert.notEqual(el('gs-batter-name').textContent,batter);
    stopSimulation();const plays=group.children[1].children.length;simNext();
    assert(group.children[1].children.length>plays);
    assert(group.children[1].children[0].textContent.includes(cleanName(gs.lastPlay.name)));
    closeGame();assert.equal(timers.size,0);
  `);
});

test('batting last: walk-offs, no needless ninth, and the home side is fixed before the game',()=>{
  matchCase(`
    const at=(home,half,scores,play)=>{
      gs=null;startGame({...opp,_home:home});
      Object.assign(gs,{half,inning:9,outs:2,scores,bases:[null,null,null]});
      pickPlayAdvanced=()=>play;attemptSteal=()=>false;endGame=()=>{gs.done=true;};
      assert.equal(myTurn(),(half==='top')!==home);
      simNext('normal');return gs;
    };
    let g=at(true,'bottom',[2,2],'hr');
    assert(g.done&&g.walkOff);assert.deepEqual([...g.scores],[3,2]);assert.equal(g.lineScore[0][8],1);
    g=at(true,'top',[3,2],'k');
    assert(g.done);assert.equal(g.lineScore[0][8],undefined,'leading at home skips the bottom of the ninth');
    assert.equal(at(true,'top',[2,3],'k').done,false);
    assert.equal(at(false,'top',[3,2],'k').done,false);
    g=at(false,'bottom',[2,2],'hr');assert(g.done);assert.equal(g.scores[1],3);
    g=at(false,'bottom',[2,2],'k');
    assert.equal(g.inning,10);assert(g.bases[1],'journey games also open extra innings with a runner on second');
    gs=null;matchCount=0;startGame(opp);assert.equal(gs.home,false);
    gs=null;matchCount=1;startGame(opp);assert.equal(gs.home,true);
    assert(!el('gs-line').innerHTML.split('<tr>')[2].includes('台灣'),'the side batting first is listed first');
    gs=null;selMatchMode='wbc';
    GameState.wbc=WBC2026.makeSeason('tw',7);
    const sides=[];
    while(WBC2026.current().next?.stage===0){
      const next=WBC2026.opponent();sides.push(next._home);
      WBC2026.record({opp:next,scores:[3,1],defensiveOuts:[27,27]});
    }
    assert.deepEqual(sides,[false,true,false,false]);
  `);
});

test('WBC: each title is counted once and makes the next edition stronger',()=>{
  matchCase(`
    selMatchMode='wbc';
    const win=()=>{while(WBC2026.current().next)
      WBC2026.record({opp:WBC2026.opponent(),scores:[5,2],defensiveOuts:[27,27]});};
    const ratings=()=>getOpponentMatchPreviewRatings(WBC2026.opponent()).overall;
    GameState.wbc=WBC2026.makeSeason('tw',7);delete GameState.wbc.titles;
    const first=ratings();
    assert.equal(WBC2026.opponent()._boost,0,'old saves start with no titles');
    win();assert.equal(WBC2026.current().finish,'世界冠軍');
    WBC2026.again();assert.equal(GameState.wbc.titles,1);
    GameState.wbc.seed=7;assert(ratings()>first);
    assert(loadFromSlot(AUTO_SLOT));assert.equal(GameState.wbc.titles,1);
    WBC2026.play();const strong=gs.oppBatters[0].ovr;gs=null;
    startGame({...WBC2026.opponent(),_boost:0});assert(strong>gs.oppBatters[0].ovr);gs=null;
    while(WBC2026.current().next)WBC2026.record({opp:WBC2026.opponent(),scores:[0,3],defensiveOuts:[27,27]});
    WBC2026.again();assert.equal(GameState.wbc.titles,1,'losing keeps the count');
    for(const [bad,want] of [['x',0],[-3,0],[1.5,0],[99,10]]){
      GameState.wbc.titles=bad;assert.equal(WBC2026.opponent()._boost,want);
    }
  `);
});

test('key moments prefer close, late at-bats with runners on',()=>{
  matchCase(`
    startGame(opp);gs.lastDecision='x';gs.keyStops=2;
    const at=(inning,scores,bases)=>{Object.assign(gs,{inning,scores,bases:bases.map(b=>b?gs.myBatters[0]:null)});return keySituation();};
    assert.equal(at(8,[3,3],[0,0,0]),false);assert.equal(at(8,[3,3],[0,1,1]),true);
    assert.equal(at(8,[9,1],[1,1,1]),false);assert.equal(at(9,[3,3],[0,0,0]),true);
    gs.keyStops=3;assert.equal(at(8,[3,3],[1,1,1]),false,'one stop is kept for the ninth');
    assert.equal(at(9,[3,3],[0,1,0]),true);
    gs.keyStops=5;assert.equal(at(10,[3,3],[1,1,1]),false);
  `);
});

test('dynasty run: climb six levels, pick after each win, lose and restart',()=>{
  matchCase(`
    selMatchMode='dynasty';
    const ladder=dynastyLadder(),run=()=>dynastyRun();
    assert.equal(ladder.length,6);
    assert(ladder.every((t,i)=>!i||t.str>=ladder[i-1].str));
    const play=(a,b)=>{playDynasty();gs.scores=[a,b];gs.defensiveOuts=[27,27];endGame();endGame();};
    let before=gems;
    play(3,2);assert.equal(gems,before+150);assert.equal(run().step,1);assert(run().pick);
    assert.equal(el('gr-again').hidden,true);assert.equal(el('gr-pick').hidden,false);
    closeGame();playDynasty();assert.equal(gs,null,'must pick first');
    pickDynasty('x');assert(run().pick);
    pickDynasty('bat');pickDynasty('bat');assert.equal(run().bat,1,'one pick per level');
    assert(loadFromSlot(AUTO_SLOT));assert.equal(run().step,1);assert.equal(run().bat,1);
    playDynasty();assert.equal(gs.opp._dynastyKey,ladder[1].opp._dynastyKey);
    gs.half=gs.home?'bottom':'top';const boosted=calcMatchSig().sig;gs.run=null;assert(boosted>calcMatchSig().sig);
    gs=null;play(3,2);closeGame();pickDynasty('life');
    play(1,5);assert.equal(run().step,2,'insurance keeps the level');assert.equal(run().life,0);
    assert(/^再戰/.test(el('gr-again').textContent));
    resetGame();assert(gs&&!gs.done);simNext('normal');confirmLeave();
    assert.equal(run().step,0,'leaving is a loss');assert.equal(run().bat,0);assert.equal(run().best,2);
    before=gems;play(3,2);assert.equal(gems,before+100,'first-clear prize is paid once');
    closeGame();pickDynasty('life');play(4,2);closeGame();assert.equal(run().life,0,'insurance covers one level only');
    while(run().step){if(run().pick)pickDynasty('pit');else{play(3,2);if(run().step)closeGame();}}
    assert.equal(run().clears,1);assert.equal(run().best,6);assert.equal(run().pit,0);assert(!run().pick);
    assert.match(el('gr-banner').innerHTML,/六關全破/);assert.equal(el('gr-again').hidden,false);
    assert.equal(clearedDynasties.length,6);
    assert(loadFromSlot(AUTO_SLOT));assert.equal(run().clears,1);
  `);
});

test('dynasty run: edited or missing saves fall back to a legal run',()=>{
  matchCase(`
    const same=(raw,want)=>assert.equal(JSON.stringify(sanitizeRun(raw)),JSON.stringify({step:0,bat:0,pit:0,life:0,pick:false,best:0,clears:0,paid:0,...want}));
    for(const raw of [null,'x',[],{step:-1,bat:3},{step:NaN,pick:true}])same(raw,{});
    same({step:9,bat:9,pit:9,life:9,pick:true},{step:5,bat:4,pick:true,best:5});
    same({step:2,bat:1,life:4,best:4},{step:2,bat:1,life:1,best:4});
  `);
});

test('album: each team tier pays once and counts unique cards only',()=>{
  matchCase(`
    rewardState().album=[];
    const cards=ALL_PLAYERS.filter(p=>p.nat==='🇯🇵'&&p.year===2009).slice(0,11);
    const base=collection.slice(),find=()=>albumTeams().find(t=>t.id==='🇯🇵|2009');
    assert.equal(albumTeams().length,48);
    collection=base.concat(cards.slice(0,4),cards.slice(0,4));assert.equal(find().have,4);assert.equal(find().gems,0);
    let before=gems;claimAlbum('🇯🇵|2009');claimAlbum('bad');assert.equal(gems,before);
    collection=base.concat(cards.slice(0,5));assert.equal(find().gems,50);
    collection=base.concat(cards);assert.equal(find().gems,150,'two tiers together');
    const save=saveToSlot;saveToSlot=()=>false;claimAlbum('🇯🇵|2009');assert.equal(gems,before);assert.equal(find().gems,150);
    saveToSlot=save;claimAlbum('🇯🇵|2009');claimAlbum('🇯🇵|2009');assert.equal(gems,before+150);
    assert.equal(find().next.need,20);
    assert(loadFromSlot(AUTO_SLOT));assert.equal(find().gems,0);assert.equal(find().have,11);
    const html=albumTeamHTML(find()),count=text=>html.split(text).length-1;
    assert.equal(count('showDetail'),find().size,'lists the whole squad');
    assert.equal(count('class="miss"'),find().size-11,'greys out the missing players');
  `);
});

test('trophies: a journey year counts once every other team is beaten',()=>{
  matchCase(`
    const era=PLAYABLE_WBC_ERAS[0],teams=era.teams.filter(t=>t.flag!==getNationConfig(myNation).flag);
    const lit=()=>(renderCups(),(el('col-cups').innerHTML.match(/class="cup on"/g)||[]).length);
    journeyProgress={};GameState.run=null;GameState.wbc=null;assert.equal(lit(),0);
    teams.forEach((t,i)=>{if(i)journeyProgress[getJourneyKey(t)]=1;});assert.equal(lit(),0);
    journeyProgress[getJourneyKey(teams[0])]=1;assert.equal(lit(),1);
    dynastyRun().clears=1;assert.equal(lit(),2);
    GameState.wbc=WBC2026.makeSeason(myNation,7,3);assert.equal(lit(),3);
    assert.match(el('col-cups').innerHTML,/3 次/);
  `);
});

test('coach recruit: reveals the result, equips on request and never charges for nothing',()=>{
  matchCase(`
    const shown=()=>el('coach-reveal-box').innerHTML,old=ALL_COACHES.find(c=>c.id==='bat1'),fresh=ALL_COACHES.find(c=>c.id==='bat3');
    const others=ALL_COACHES.filter(c=>c!==fresh);
    ownedCoaches=others.map(c=>c.id);coachLevels={};equippedCoaches={bat:old.id};gems=1000;
    recruitCoach();
    assert.equal(gems,700);assert(ownedCoaches.includes(fresh.id));
    assert(shown().includes(fresh.name)&&shown().includes(old.name)&&shown().includes('換上'));
    assert.equal(equippedCoaches.bat,old.id,'recruiting alone changes nothing');
    equipRevealedCoach('nobody');assert.equal(equippedCoaches.bat,old.id);
    equipRevealedCoach(fresh.id);assert.equal(equippedCoaches.bat,fresh.id);
    ALL_COACHES.forEach(c=>{if(c!==fresh)setCoachLevel(c,c.maxLv);});
    recruitCoach();assert.equal(gems,400);assert.equal(getCoachLevel(fresh),5);
    assert(shown().includes('Lv.4 → Lv.5')&&!shown().includes('換上'));
    recruitCoach();assert.equal(gems,400,'every coach is maxed');
  `);
});

test('career: finished games add up per card, survive a reload and reject bad saves',()=>{
  matchCase(`
    const same=(raw,want)=>assert.equal(JSON.stringify(sanitizeCareer(raw)),JSON.stringify(want));
    for(const raw of [null,'x',[],{a:null},{a:{g:-1,h:3}},{a:{h:2}}])same(raw,{});
    same({a:{g:2,h:1.5,hr:3,x:9}},{a:{g:2,hr:3}});
    const bat=lineup[0],arm=rotation[0],B=getPlayerKey(bat),P=getPlayerKey(arm);
    GameState.career={};
    assert(careerHTML(bat).includes('還沒出賽'));
    const play=()=>{
      gs={myBox:[{name:bat.name,cardId:B,pa:4,ab:4,h:2,hr:1,rbi:3},{name:'x',cardId:'idle',pa:0}],
        myPitchers:[{name:arm.name,cardId:P,faced:9,outsRec:9,ra:1,k:4},{name:'y',cardId:'pen',faced:0}]};
      recordCareer();
    };
    play();play();
    assert.equal(JSON.stringify(GameState.career[B]),JSON.stringify({g:2,ab:8,h:4,hr:2,rbi:6,mvp:2}));
    assert.equal(JSON.stringify(GameState.career[P]),JSON.stringify({g:2,outs:18,ra:2,k:8}));
    assert(!GameState.career.idle&&!GameState.career.pen);
    gs=null;
    assert(saveToSlot(AUTO_SLOT));GameState.career={};assert(loadFromSlot(AUTO_SLOT));
    assert(careerHTML(bat).includes('.500'));
    assert(careerHTML(arm).includes('3.00')&&careerHTML(arm).includes('6.0'));
  `);
});

test('dynasty rounds: every clear raises opponents and prizes, each prize pays once',()=>{
  matchCase(`
    const run=()=>dynastyRun(),total=()=>[0,1,2,3,4,5].reduce((sum,i)=>sum+dynastyPrize(i),0);
    const play=(a,b)=>{playDynasty();gs.scores=[a,b];gs.defensiveOuts=[27,27];endGame();closeGame();};
    const clear=()=>{do{if(run().pick)pickDynasty('bat');play(3,2);}while(run().step);};
    const base=dynastyLadder().map(t=>t.str);
    assert.equal(total(),1300);
    let before=gems;clear();assert.equal(gems,before+600+1300);
    assert(/^挑戰第 2 輪/.test(el('gr-again').textContent));
    assert.equal(total(),1560,'round two pays 20% more');
    assert(dynastyLadder().every((t,i)=>t.opp._boost===2&&t.str>=base[i]));
    playDynasty();assert.equal(gs.opp._boost,2);gs=null;
    before=gems;play(3,2);assert.equal(gems,before+160);
    assert(loadFromSlot(AUTO_SLOT));assert.equal(run().paid,1);
    pickDynasty('bat');play(1,2);assert.equal(run().step,0);
    before=gems;play(3,2);assert.equal(gems,before+100,'the same level pays once per round');
    for(let clears=0;clears<9;clears++){
      GameState.run=sanitizeRun({clears});const ladder=dynastyLadder();
      assert.equal(ladder[0].opp._boost,Math.min(clears,5)*2);
      assert(ladder.every((t,i)=>!i||t.str>=ladder[i-1].str),'stays in order');
      if(clears>5)assert.equal(total(),500,'capped rounds only pay the clear');
    }
  `);
});

test('every scout region has players and nothing is charged when a region is finished',()=>{
  matchCase(`
    for(const r of SCOUT_REGIONS)assert(scoutPool(r.id).length,r.id);
    const every=[...new Set(ALL_PLAYERS.map(p=>p.nat))].sort();
    assert.deepEqual([...SCOUT_REGIONS.find(r=>r.id==='global').nations].sort(),every);
    closeDispatch=()=>{};switchScoutTab=renderCandidates=()=>{};
    const scout=myScouts[0],kept=collection;
    const send=mode=>{dispatchingScoutId=scout.id;selRegionId='tw';confirmDispatch(mode);};
    collection=ALL_PLAYERS.map(p=>({...p}));gems=1000;
    send('fast');send('free');
    assert.equal(gems,1000);assert.equal(scout.dispatched,false);
    collection=kept;send('fast');
    assert.equal(gems,1000-scout.cost);assert.equal(scoutCandidates.length,1);
  `);
});

test('an old search in a removed region still finds a player',()=>{
  game()(`
    startTaiwan();
    const s=buildSaveable();
    Object.assign(s.myScoutsState[0],{dispatched:true,region:'eu',doneAt:1});
    restoreSave(s);
    assert.equal(myScouts[0].region,'global');
    assert.ok(completeScoutSearch(myScouts[0]));
  `);
});

test('scout and coach spending is undone when the save fails',()=>{
  matchCase(`
    closeDispatch=()=>{};renderCoach=showCoachReveal=()=>{};
    saveToSlot=()=>false;
    gems=5000;
    const scout=myScouts[0];
    const state=()=>JSON.stringify([gems,GameState.gems,myScouts,scoutCandidates,ownedCoaches,coachLevels,GameState.ownedCoaches]);
    syncToState();
    const before=state();
    dispatchingScoutId=scout.id;selRegionId='tw';confirmDispatch('fast');
    assert.equal(state(),before);
    upgradeScout(scout.id);assert.equal(state(),before);
    recruitCoach();assert.equal(state(),before);
  `);
});

test('closing the app in the middle of a season or dynasty game counts as leaving it',()=>{
  matchCase(`
    const reopen=()=>{gs=null;assert.ok(loadFromSlot(AUTO_SLOT));settleAbandoned();};
    GameState.wbc=WBC2026.makeSeason(myNation,5);selMatchMode='wbc';autoSave();
    const played=()=>WBC2026.current().mine.length;
    startGame(WBC2026.opponent());reopen();
    assert.equal(played(),0,'nothing thrown yet');
    startGame(WBC2026.opponent());simNext('normal');reopen();
    assert.equal(played(),1);
    reopen();assert.equal(played(),1,'only once');
    startGame(WBC2026.opponent());simNext('normal');gs.scores=[3,1];endGame();reopen();
    assert.equal(played(),2,'a finished game is not lost again');
    GameState.run=sanitizeRun({step:3,bat:2,pit:1});autoSave();
    playDynasty();simNext('normal');reopen();
    assert.equal(dynastyRun().step,0);
    GameState.run=sanitizeRun({step:3,bat:1,pit:1,life:1});autoSave();
    playDynasty();simNext('normal');reopen();
    assert.equal(dynastyRun().step,3);assert.equal(dynastyRun().life,0);
    startGame(opp);simNext('normal');autoSave();
  `);
});

test('the walk-off squeeze odds apply only in the bottom half',()=>{
  matchCase(`
    startGame(opp);stopSimulation();
    Object.assign(gs,{inning:9,outs:1,scores:[2,2],bases:[null,null,{...gs.oppBatters[8]}]});
    Math.random=()=>.6;
    gs.half='bottom';gs.home=false;assert.equal(opponentTactic(),'squeeze');
    gs.half='top';gs.home=true;assert.notEqual(opponentTactic(),'squeeze');
  `);
});

test('the balance simulator still runs',()=>{
  const out=execFileSync(process.execPath,[new URL('../scripts/simulate_balance.mjs',import.meta.url).pathname,'1'],{encoding:'utf8'});
  assert.equal(Object.keys(JSON.parse(out).nations).length,8);
});

test('a finished game never turns into a loss when its save fails',()=>{
  matchCase(`
    const save=saveToSlot;
    const reopen=()=>{saveToSlot=save;gs=null;assert.ok(loadFromSlot(AUTO_SLOT));settleAbandoned();};
    GameState.wbc=WBC2026.makeSeason(myNation,5);selMatchMode='wbc';autoSave();
    startGame(WBC2026.opponent());simNext('normal');gs.scores=[6,2];
    saveToSlot=()=>false;endGame();reopen();
    assert.equal(GameState.wbc.results.length,0,'the game can be played again');
    GameState.run=sanitizeRun({step:3,bat:2,pit:1});autoSave();
    playDynasty();simNext('normal');gs.scores=[6,2];
    saveToSlot=()=>false;endGame();reopen();
    assert.equal(dynastyRun().step,3);
    // 中途離開但存不進去：重開後補算一次，之後不再重複
    startGame(WBC2026.opponent());simNext('normal');
    saveToSlot=()=>false;confirmLeave();reopen();
    assert.equal(GameState.wbc.results.length,1);
    reopen();assert.equal(GameState.wbc.results.length,1);
  `);
});

test('closing the app tires the pitchers exactly like leaving the game',()=>{
  matchCase(`
    const start=type=>{
      GameState.pitching={next:0,fatigue:{},last:[]};GameState.wbc=WBC2026.makeSeason(myNation,5);selMatchMode='wbc';autoSave();
      seed=99;startGame(type==='wbc'?WBC2026.opponent():opp);
      for(let i=0;i<14;i++)simNext('normal');
    };
    for(const type of ['wbc','journey']){
      start(type);confirmLeave();
      const left=JSON.stringify(GameState.pitching);
      assert.equal(GameState.pitching.next,1);
      start(type);gs=null;assert.ok(loadFromSlot(AUTO_SLOT));settleAbandoned();
      assert.equal(JSON.stringify(GameState.pitching),left,type);
      gs=null;loadFromSlot(AUTO_SLOT);settleAbandoned();
      assert.equal(JSON.stringify(GameState.pitching),left,'only once');
    }
  `);
});

test('scout odds come from the level alone and start over with a new game',()=>{
  matchCase(`
    const odds=()=>JSON.stringify(getScoutLevel(myScouts[0]));
    const first=odds(),save=saveToSlot;
    gems=9999;saveToSlot=()=>false;upgradeScout(myScouts[0].id);assert.equal(odds(),first);
    saveToSlot=save;upgradeScout(myScouts[0].id);
    assert.equal(+getScoutLevel(myScouts[0]).h.toFixed(4),.04,'a level is worth the same as before');
    const second=odds(),saved=buildSaveable();
    saved.myScoutsState[0].rarWeights={c:0,r:0,l:0,h:1};
    restoreSave(saved);assert.equal(odds(),second,'weights in old saves are ignored');
    resetScoutsState();assert.equal(odds(),first);
  `);
});

test('the best lineup is legal, never weaker, stable and can be undone',()=>{
  matchCase(`
    renderPlayerList=renderTeam=()=>{};
    const before=teamKey(currentTeam()),old=teamPower(currentTeam()).score;
    assert.equal(teamKey(currentTeam()),before,'measuring does not touch the team');
    const owned=new Set(collection.map(getPlayerKey));
    ALL_PLAYERS.forEach((p,i)=>{if(i%6===0&&!owned.has(getPlayerKey(p)))collection.push({...p});});
    const first=lineup[battingOrder[1]];
    openBestTeam();
    assert.equal(teamKey(currentTeam()),before,'nothing changes before confirming');
    applyBestTeam();
    const all=[...lineup,...bench,...rotation,...bullpen].filter(Boolean),keys=all.map(getPlayerKey);
    assert.equal(all.length,30);assert.equal(new Set(keys).size,30);
    assert(all.every(p=>getOwnedPlayer(p)===p));
    lineup.forEach((p,i)=>assert(canCoverPosition(p,DEF_POS[i]),DEF_POS[i]));
    assert(rotation.every(isPitcherPlayer)&&bench.filter(Boolean).every(p=>!isPitcherPlayer(p)));
    assert.deepEqual([...battingOrder].sort(),[0,1,2,3,4,5,6,7,8]);
    if(lineup.includes(first))assert.equal(lineup[battingOrder[1]],first,'kept batters keep their spot');
    assert(teamPower(currentTeam()).score>old);
    assert.equal(bestTeam().changed,false,'asking again changes nothing');
    startGame(opp);assert.ok(gs,'the team can play');gs=null;
    undoBestTeam();assert.equal(teamKey(currentTeam()),before);
  `);
});

test('the best lineup keeps the old team when the save fails and works with few cards',()=>{
  matchCase(`
    renderPlayerList=renderTeam=()=>{};
    ALL_PLAYERS.filter(p=>p.ovr>=95).slice(0,20).forEach(p=>{if(!getOwnedPlayer(p))collection.push({...p});});
    const before=teamKey(currentTeam()),save=saveToSlot;
    openBestTeam();saveToSlot=()=>false;applyBestTeam();saveToSlot=save;
    assert.equal(teamKey(currentTeam()),before);assert.equal(teamUndo,null);
    collection=collection.slice(0,8);lineup=Array(9).fill(null);bench=Array(16).fill(null);rotation=Array(5).fill(null);bullpen=Array(16).fill(null);
    const t=bestTeam().team;
    assert.equal(new Set([...t.lineup,...t.bench,...t.rotation,...t.bullpen].filter(Boolean)).size,8);
  `);
});

test('the swap preview shows what changes for the whole team',()=>{
  matchCase(`
    const star=ALL_PLAYERS.find(p=>p.ovr===99&&hasPos(p,'C')&&!isPitcherPlayer(p));
    const before=teamKey(currentTeam());
    pickMode={type:'lineup',idx:0};
    assert.match(swapPreviewHTML(star),/打線/);
    assert.equal(teamKey(currentTeam()),before);
    pickMode=null;assert.equal(swapPreviewHTML(star),'');
  `);
});

test('foreign names split into surname and first name on cards',()=>{
  game()(`
    const parts=name=>JSON.stringify(cardNameParts(ALL_PLAYERS.find(p=>cleanName(p.name)===name)));
    assert.equal(parts('Derek Jeter'),'["Jeter","Derek"]');
    assert.equal(parts('Ronald Acuña Jr.'),'["Acuña Jr.","Ronald"]');
    assert.equal(parts('王建民'),'["王建民","Wang"]');
    const jeter=ALL_PLAYERS.find(p=>cleanName(p.name)==='Derek Jeter');
    assert.equal(playerSubLabel(jeter),String(jeter.year));
  `);
});

test('era data carries no unused hand-written rosters',()=>{
  for(const era of data('eras').eras)for(const team of era.teams){
    assert.ok(!team.batters&&!team.pitchers&&!team.desc,team.name);
  }
});

test('every WBC guest team has a full real lineup',()=>{
  const {guests}=data('eras').eras.at(-1);
  assert.equal(Object.keys(guests).length,12);
  for(const [id,{batters,pitchers}] of Object.entries(guests)){
    assert.deepEqual(batters.map(b=>b[1]).sort(),['1B','2B','3B','C','CF','DH','LF','RF','SS'],id);
    assert.equal(pitchers.length,6,id);
    const names=[...batters.map(b=>b[0]),...pitchers];
    assert.equal(new Set(names).size,15,id);
  }
});

test('Taiwan 2009 roster is in the catalog',()=>{
  const cards=data('players').filter(p=>p.nat==='🇹🇼'&&p.year===2009);
  assert.equal(cards.length,28);
  assert(cards.every(p=>p.jersey&&p.ovr<=86));
});

test('coach specialties only act in the situation they describe',()=>{
  matchCase(`
    equippedCoaches={};startGame(opp);
    const setup=({top=true,inning=1,bases=[null,null,null],scores=[0,0],conceded=false})=>{
      Object.assign(gs,{inning,bases,scores,conceded,outs:0,half:top!==!!gs.home?'top':'bottom'});
      assert.equal(myTurn(),top);
    };
    const odds=perks=>{gs.perks=perks;const o=playProbabilities();o.hit=o.h1+o.h2+o.h3+o.hr;o.xb=o.h2+o.h3;return o;};
    const check=(perk,state,key,sign)=>{setup(state);const a=odds({})[key],b=odds(perk)[key];
      assert.equal(Math.sign(Math.round((b-a)*1e9)),sign,Object.keys(perk)[0]+' '+key+' '+JSON.stringify({...state,bases:!!state.bases}));};
    const r=gs.myBatters[1],on=[null,r,null],first=[r,null,null];
    check({lessK:6},{},'k',-1);check({lessK:6},{top:false},'k',0);
    check({homer:6},{},'hr',1);check({homer:6},{top:false},'hr',0);
    check({risp:8},{bases:on},'hit',1);check({risp:8},{},'hit',0);
    check({behind:10},{scores:[0,1]},'hit',1);check({behind:10},{scores:[1,1]},'hit',0);
    check({walk:12},{},'bb',1);check({lateBat:4},{inning:7},'hit',1);check({lateBat:4},{inning:6},'hit',0);
    check({starterWalk:8},{top:false},'bb',-1);
    check({close:10},{top:false,inning:9,scores:[2,1]},'hit',-1);check({close:10},{top:false,inning:9,scores:[1,1]},'hit',0);
    check({strikeout:8},{top:false},'k',1);check({ground:12},{top:false},'go',1);
    check({doublePlay:10},{top:false,bases:first},'dp',1);check({doublePlay:10},{top:false},'dp',0);
    check({outfield:6},{top:false},'xb',-1);check({infield:8},{top:false},'h1',-1);
    check({rispPitch:5},{top:false,bases:on},'hit',-1);check({rispPitch:5},{top:false},'hit',0);
    check({rebound:12},{top:false,conceded:true},'hit',-1);check({rebound:12},{top:false},'hit',0);
    check({finale:10},{inning:9},'hit',1);check({finale:10},{top:false,inning:9},'hit',-1);check({finale:10},{inning:8},'hit',0);
    setup({});const steal=(perks,top)=>{gs.perks=perks;return stealProbability({speed:70},top);};
    assert(steal({steal:10},true)>steal({},true));assert.equal(steal({steal:10},false),steal({},false));
    assert(steal({throwOut:15},false)<steal({},false));assert.equal(steal({throwOut:15},true),steal({},true));
    const home=(perks,kind)=>{gs.perks=perks;return extraBaseChance(kind,{speed:70});};
    assert(home({thirdCoach:6},'secondHome')>home({},'secondHome'));assert.equal(home({thirdCoach:6},'firstThird'),home({},'firstThird'));
    const sp=gs.myPitchers[0],rp=gs.myPitchers.find(p=>p.type!=='SP');
    const cost=(perks,p,inning=1)=>{gs.perks=perks;gs.inning=inning;return perkStamina(p);};
    assert.deepEqual([cost({starterStamina:12},sp),cost({starterStamina:12},rp),cost({reliefStamina:12},sp),cost({reliefStamina:12},rp)],[12,0,0,12]);
    assert.deepEqual([cost({lateStamina:40},sp,6),cost({lateStamina:40},sp,7),cost({stamina:20},rp)],[0,40,20]);
    assert.equal(cost({taiwanStamina:10},sp),10);assert.equal(cost({taiwanStamina:10},{type:'SP',cardId:'x'}),0);
  `);
});

test('manager and recovery specialties change ratings and rest only where they apply',()=>{
  matchCase(`
    const rate=(cid,o)=>{equippedCoaches=cid?{mgr:cid}:{};return getMyMatchPreviewRatings(o).batOvr;};
    const wbc={_challengeType:'wbc'},dynasty={_challengeType:'dynasty'};
    assert(rate('mgr1',wbc)>rate('mgr1'));assert.equal(rate('mgr1',dynasty),rate('mgr1'));
    assert(rate('mgr3',dynasty)>rate('mgr3'));assert.equal(rate('mgr3',wbc),rate('mgr3'));
    const pick=(cid,p,type)=>{equippedCoaches=cid?{mgr:cid}:{};return matchPlayerBonus(p,type);};
    const tw=lineup.find(p=>p.nat==='🇹🇼'),foreign=ALL_PLAYERS.find(p=>p.nat==='🇺🇸'&&!isPitcherPlayer(p));
    assert.equal(pick('tw_mgr1',tw,'lineup')-pick('',tw,'lineup'),COACH_MAP.get('tw_mgr1').perk.v);assert.equal(pick('tw_mgr1',foreign,'lineup')-pick('',foreign,'lineup'),0);
    const rp=bullpen.find(Boolean);
    assert.equal(pick('mgr2',rp,'bullpen')-pick('',rp,'bullpen'),COACH_MAP.get('mgr2').perk.v);assert.equal(pick('mgr2',rotation[0],'rotation')-pick('',rotation[0],'rotation'),0);
    const left=perks=>{const s=getPlayerKey(rotation[1]),r=getPlayerKey(rp);GameState.pitching={next:0,fatigue:{[s]:60,[r]:60},last:[]};
      applyPitchingFatigue({perks,myPitchers:[],starterIndex:null});return [GameState.pitching.fatigue[s],GameState.pitching.fatigue[r]].join();};
    assert.equal(left({}),'40,40');assert.equal(left({starterRest:10}),'30,40');assert.equal(left({rest:10}),'30,30');
  `);
});

test('a finished loss still earns a little, leaving early earns nothing',()=>{
  matchCase(`
    const play=(a,b)=>{startGame(opp);gs.scores=[a,b];gs.stats.myHR=0;const before=gems;endGame();const got=gems-before;const html=el('gr-reward').innerHTML;closeGame();return [got,html.includes('參賽')];};
    assert.equal(play(1,4).join(),LOSS_REWARD+',true');assert.equal(LOSS_REWARD,20);
    play(4,1);assert.equal(play(4,1).join(),'100,false','a win keeps its own reward');
    startGame(opp);simNext();const before=gems;confirmLeave();assert.equal(gems,before);
  `);
});

// 每週挑戰：把今天換成第 n 週，方便走過每一種題目
const WEEK_CLOCK=`
  const RealDate=Date;let clock=new RealDate(2027,0,6,12).getTime();
  Date=class extends RealDate{constructor(...a){a.length?super(...a):super(clock);}static now(){return clock;}};
  const toWeek=i=>{clock=new RealDate(2027,0,6+7*i,12).getTime();};
`;
test('weekly challenge gives everyone the same theme and rivals and changes on Monday',()=>{
  matchCase(WEEK_CLOCK+`
    const names=()=>Weekly.rivals().map(r=>r.opp.name).join();
    const seen=new Set();
    for(let i=0;i<8;i++){
      toWeek(i);seen.add(Weekly.theme().name);
      const [a,b,c]=Weekly.rivals().map(r=>r.str);assert(a<b&&b<c);
      assert(Weekly.rivals().every(r=>r.opp.flag!=='🇹🇼'));
    }
    assert.equal(seen.size,8);
    const at=(...d)=>Weekly.weekIndex(new RealDate(...d));
    assert.equal(at(2027,0,4,0,1),at(2027,0,10,23,59));assert.equal(at(2027,0,11),at(2027,0,10)+1);
    assert.equal(at(2026,11,31),at(2027,0,3),'a week can span two years');
    toWeek(0);const one=names();clock+=864e5;assert.equal(names(),one);
  `);
});
test('weekly teams meet the rule, use owned cards once and leave the normal team alone',()=>{
  matchCase(WEEK_CLOCK+`
    const extra=ALL_PLAYERS.filter((p,i)=>i%13===0);
    const before=JSON.stringify(currentTeam()),start=collection.slice();
    for(const cards of [start,[...start,...extra]]){
      collection=cards;
      for(let i=0;i<8;i++){
        toWeek(i);const t=Weekly.theme(),{team,missing}=Weekly.buildTeam();
        if(!team){assert(missing>0);assert.equal(cards,start);continue;}
        assert(Weekly.met(t,team)>=t.need,t.name);
        const used=[...team.lineup,...team.bench,...team.rotation,...team.bullpen].filter(Boolean).map(getPlayerKey);
        assert.equal(new Set(used).size,used.length);assert(used.every(k=>collection.some(c=>getPlayerKey(c)===k)));
        assert.equal([...team.battingOrder].sort().join(),'0,1,2,3,4,5,6,7,8');
        const next=GameState.pitching.next;
        Weekly.play();assert(gs&&!gs.done,t.name);
        assert.equal(gs.myBatters.map(b=>b.cardId).join(),team.battingOrder.map(k=>getPlayerKey(team.lineup[k])).join());
        assert.equal(gs.myPitchers[0].cardId,getPlayerKey(team.rotation[0]));
        assert.equal(JSON.stringify(currentTeam()),before);
        simNext('normal');closeGame();
        assert.equal(GameState.pitching.next,next,'the normal rotation does not move');
        GameState.pitching={next:0,fatigue:{},last:[]};
      }
    }
  `);
});
test('weekly prizes pay once per rival and reset with the week',()=>{
  matchCase(WEEK_CLOCK+`
    const play=(a,b)=>{Weekly.play();gs.scores=[a,b];gs.stats.myHR=0;const g=gems;endGame();return gems-g;};
    toWeek(0);
    assert.equal(play(0,3),LOSS_REWARD);assert.equal(Weekly.step(),0);assert.equal(el('gr-again').textContent,'再戰');
    resetGame();assert.equal(gs.opp._step,0);closeGame();
    assert.equal(play(3,1),100+100);assert.equal(el('gr-again').textContent,'下一隊');closeGame();
    assert.equal(play(3,1),100+150);closeGame();
    assert(loadFromSlot(AUTO_SLOT));assert.equal(Weekly.step(),2);
    assert.equal(play(3,1),100+250);assert.equal(el('gr-again').hidden,true);closeGame();
    assert.equal(Weekly.total(),1);Weekly.play();assert.equal(gs,null);
    toWeek(1);assert.equal(Weekly.step(),0);assert.equal(Weekly.total(),1);
    toWeek(2);Weekly.play();toWeek(3);gs.scores=[3,1];gs.stats.myHR=0;const g=gems;endGame();
    assert.equal(gems-g,100,'a match finished in the next week pays only the normal win');assert.equal(Weekly.step(),0);
  `);
});

test('match.js loads last because it settles an interrupted match as soon as it loads',()=>{
  assert.match(read('game/match.js').trimEnd(),/settleAbandoned\(\);$/);
  const order=[...read('bootstrap.js').matchAll(/'((?:game\/)?[\w-]+\.js)\?v=\d+'/g)].map(m=>m[1]);
  assert(order.includes('game/weekly.js'));assert.equal(order.at(-1),'game/match.js');
});
