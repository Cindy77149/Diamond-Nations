import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT=path.resolve(import.meta.dirname,'..');
const GOLDEN=JSON.parse(fs.readFileSync(path.join(ROOT,'tests/fixtures/save-v6-golden.json'),'utf8'));
const PLAYERS=[
  {id:'tw-same-2023',name:'同名球員',year:2023,nat:'🇹🇼',pos:['SS'],ovr:80},
  {id:'jp-same-2023',name:'同名球員',year:2023,nat:'🇯🇵',pos:['2B'],ovr:81},
  {id:'tw-ace-2023',name:'王牌投手',year:2023,nat:'🇹🇼',pos:['SP'],pit:true,ovr:90},
];

function loadCore(){
  const stored=new Map();
  const scouts=[{id:'s1',lv:1,rarWeights:{},dispatched:false}];
  const context={
    console,NATIONS:[{id:'tw',name:'台灣',flag:'🇹🇼'}],ALL_PLAYERS:PLAYERS,
    packPity:{},pullHistory:[],myScouts:scouts,getOvr:()=>80,
    localStorage:{
      getItem:key=>stored.get(key)??null,
      setItem:(key,value)=>stored.set(key,value),
      removeItem:key=>stored.delete(key),
    },
    document:{getElementById:()=>null,createElement:()=>({style:{}}),body:{appendChild(){}}},
    setTimeout,clearTimeout,
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'game/core.js'),'utf8'),context,{filename:'core.js'});
  return {context,stored,scouts};
}
const plain=value=>JSON.parse(JSON.stringify(value));

test('golden v6 save migrates to v7 without mutating the source',()=>{
  const {context}=loadCore();
  const before=structuredClone(GOLDEN);
  context.golden=GOLDEN;
  const migrated=vm.runInContext('migrateSave(golden)',context);
  assert.deepEqual(GOLDEN,before);
  assert.equal(migrated._ver,'v7');
  assert.deepEqual(plain(migrated.collection[0]),{
    name:'同名球員',year:2023,_naturalized:false,id:'jp-same-2023',
  });
  assert.equal(migrated.rotation[0].id,'tw-ace-2023');
  assert.equal(migrated.scoutCandidates[0].id,'jp-same-2023');
  assert.equal(migrated.myScoutsState[0].candidateId,'tw-ace-2023');
});

test('legacy unversioned saves migrate while unknown explicit versions are rejected',()=>{
  const {context}=loadCore();
  context.legacy={collection:['王牌投手']};
  assert.equal(vm.runInContext('migrateSave(legacy)._ver',context),'v7');
  assert.throws(()=>vm.runInContext('migrateSave({_ver:"v99"})',context),/不支援的存檔版本：v99/);
});

test('player ids prevent collisions across nations with the same name and year',()=>{
  const {context}=loadCore();
  assert.equal(vm.runInContext('getPlayerKey(ALL_PLAYERS[0])',context),'tw-same-2023');
  assert.equal(vm.runInContext('getPlayerKey(ALL_PLAYERS[1])',context),'jp-same-2023');
  assert.equal(vm.runInContext('findPlayerCompat("tw-same-2023").nat',context),'🇹🇼');
  assert.equal(vm.runInContext('findPlayerCompat("jp-same-2023").nat',context),'🇯🇵');
});

test('v7 save round-trips all player references by id',()=>{
  const {context}=loadCore();
  vm.runInContext(`
    syncFromState();
    collection=[ALL_PLAYERS[0],ALL_PLAYERS[1],ALL_PLAYERS[2]];
    lineup=[ALL_PLAYERS[0],ALL_PLAYERS[1],null,null,null,null,null,null,null];
    bench=[ALL_PLAYERS[1]];
    rotation=[ALL_PLAYERS[2],null,null,null,null];
    bullpen=[ALL_PLAYERS[2]];
    scoutCandidates=[{...ALL_PLAYERS[1],_fromScout:'s1'}];
    naturalizedPlayers=[{...ALL_PLAYERS[0],_naturalized:true,_origNat:'🇹🇼'}];
    myScouts[0].candidate=ALL_PLAYERS[2];
  `,context);
  const saved=vm.runInContext('buildSaveable()',context);
  assert.equal(saved._ver,'v7');
  assert.deepEqual(plain(saved.collection.map(ref=>ref.id)),['tw-same-2023','jp-same-2023','tw-ace-2023']);
  assert.equal(saved.myScoutsState[0].candidateId,'tw-ace-2023');
  context.roundTrip=plain(saved);
  vm.runInContext('restoreSave(roundTrip)',context);
  assert.deepEqual(plain(vm.runInContext('collection.map(player=>player.id)',context)),[
    'tw-same-2023','jp-same-2023','tw-ace-2023',
  ]);
  assert.deepEqual(plain(vm.runInContext('lineup.filter(Boolean).map(player=>player.id)',context)),[
    'tw-same-2023','jp-same-2023',
  ]);
  assert.equal(vm.runInContext('myScouts[0].candidate.id',context),'tw-ace-2023');
});
