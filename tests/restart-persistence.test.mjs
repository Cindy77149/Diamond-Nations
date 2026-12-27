import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT=path.resolve(import.meta.dirname,'..');
const CORE=fs.readFileSync(path.join(ROOT,'game/core.js'),'utf8');
const APP=fs.readFileSync(path.join(ROOT,'game/app.js'),'utf8');
const restartStart=APP.indexOf('function resetScoutsState()');
const restartEnd=APP.indexOf('/* ═══ DETAIL ═══ */',restartStart);
const RESTART_LOGIC=APP.slice(restartStart,restartEnd);
const PLAYER={id:'tw-old-2023',name:'舊陣容球員',year:2023,nat:'🇹🇼',pos:['SS'],ovr:88};

function loadRuntime(stored,backendCalls=[]){
  const elements=new Map();
  const element=id=>{
    if(!elements.has(id))elements.set(id,{classList:{add(){},remove(){}},innerHTML:'',disabled:false});
    return elements.get(id);
  };
  const context={
    console,
    NATIONS:[{id:'tw',name:'台灣',flag:'🇹🇼'}],
    ALL_PLAYERS:[PLAYER],
    packPity:{std:4,legend:2},
    pullHistory:[{name:'舊紀錄'}],
    clearLive(){},
    myScouts:[{id:'s1',lv:2,rarWeights:{},dispatched:true,candidate:PLAYER}],
    SCOUT_DEFS:[{id:'s1',lv:1,rarWeights:{}}],
    MAX_RESERVE_SLOTS:16,
    getOvr:()=>88,
    queueBackendAutoSync:(...args)=>backendCalls.push(args),
    localStorage:{
      getItem:key=>stored.get(key)??null,
      setItem:(key,value)=>stored.set(key,value),
      removeItem:key=>stored.delete(key),
    },
    document:{getElementById:element,querySelectorAll:()=>[],createElement:()=>({style:{}}),body:{appendChild(){}}},
    setTimeout,clearTimeout,
    closeConfirm(){},
    uiIcon:()=>'<svg></svg>',
    buildNationScreen(){},
    hideAllScreens(){},
  };
  vm.createContext(context);
  vm.runInContext(CORE,context,{filename:'core.js'});
  return context;
}

const plain=value=>JSON.parse(JSON.stringify(value));

test('restart immediately persists a local v7 onboarding save and reload keeps only retained resources',()=>{
  const stored=new Map([
    ['dn_save_0',JSON.stringify({_ver:'v7',myNation:'tw',gems:1,collection:[{id:PLAYER.id,name:PLAYER.name,year:PLAYER.year}]})],
    ['diamond_nations_save_v1',JSON.stringify({myNation:'tw'})],
  ]);
  const backendCalls=[];
  const first=loadRuntime(stored,backendCalls);
  vm.runInContext(`
    gems=1777;
    myNation='tw';myLegend='舊傳奇';
    collection=[ALL_PLAYERS[0]];
    lineup=[ALL_PLAYERS[0],null,null,null,null,null,null,null,null];
    bench=[ALL_PLAYERS[0]];
    rotation=[ALL_PLAYERS[0],null,null,null,null];
    bullpen=[ALL_PLAYERS[0]];
    ownedCoaches=['bat1','pit1'];
    equippedCoaches={bat:'bat1'};
    coachLevels={bat1:4};
    syncToState();
  `,first);
  vm.runInContext(RESTART_LOGIC,first,{filename:'restart-logic.js'});
  vm.runInContext('doChangeNation()',first);

  const onboarding=JSON.parse(stored.get('dn_save_0'));
  assert.equal(onboarding._ver,'v7');
  assert.equal(onboarding.myNation,null);
  assert.equal(onboarding.myLegend,null);
  assert.equal(onboarding.gems,1777);
  assert.deepEqual(onboarding.collection,[]);
  assert.deepEqual(onboarding.lineup,Array(9).fill(null));
  assert.deepEqual(onboarding.bench,Array(16).fill(null));
  assert.deepEqual(onboarding.rotation,Array(5).fill(null));
  assert.deepEqual(onboarding.bullpen,Array(16).fill(null));
  assert.deepEqual(onboarding.ownedCoaches,['bat1','pit1']);
  assert.deepEqual(onboarding.equippedCoaches,{bat:'bat1'});
  assert.deepEqual(onboarding.coachLevels,{bat1:4});
  assert.equal(stored.has('diamond_nations_save_v1'),false);
  assert.equal(backendCalls.length,0,'onboarding reset must remain local-only');

  const reloaded=loadRuntime(stored);
  assert.equal(vm.runInContext('loadFromSlot(AUTO_SLOT)',reloaded),true);
  assert.equal(vm.runInContext('myNation',reloaded),null);
  assert.equal(vm.runInContext('gems',reloaded),1777);
  assert.deepEqual(plain(vm.runInContext('collection',reloaded)),[]);
  assert.deepEqual(plain(vm.runInContext('lineup',reloaded)),Array(9).fill(null));
  assert.deepEqual(plain(vm.runInContext('ownedCoaches',reloaded)),['bat1','pit1']);
  assert.deepEqual(plain(vm.runInContext('equippedCoaches',reloaded)),{bat:'bat1'});
  assert.deepEqual(plain(vm.runInContext('coachLevels',reloaded)),{bat1:4});
});
