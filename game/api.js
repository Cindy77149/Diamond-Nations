/* ============================================================
   Diamond Nations — game-api.js
   FastAPI 同步 / 後端狀態
   ============================================================ */

const DN_API_BASE=window.location.protocol==='file:'?'http://127.0.0.1:8000':'';
const BACKEND_OWNER_STORAGE_KEY='dn_backend_owner_id';
const backendSyncState={
  available:false,
  checking:false,
  lastSyncAt:0,
  remoteAutoMeta:null,
  syncTimer:null,
  ownerGeneration:0,
};

function normalizeBackendOwnerId(value){
  const normalized=String(value??'').trim().toLowerCase();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(normalized)
    ?normalized
    :null;
}

function createBackendOwnerId(){
  if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
  const bytes=new Uint8Array(16);
  if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(bytes);
  else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);
  bytes[6]=(bytes[6]&0x0f)|0x40;
  bytes[8]=(bytes[8]&0x3f)|0x80;
  const hex=[...bytes].map(n=>n.toString(16).padStart(2,'0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

function getBackendOwnerId(){
  try{
    const stored=localStorage.getItem(BACKEND_OWNER_STORAGE_KEY);
    const normalized=normalizeBackendOwnerId(stored);
    if(normalized){
      if(stored!==normalized)localStorage.setItem(BACKEND_OWNER_STORAGE_KEY,normalized);
      return normalized;
    }
    const created=createBackendOwnerId();
    localStorage.setItem(BACKEND_OWNER_STORAGE_KEY,created);
    return created;
  }catch(_err){
    if(!backendSyncState.ephemeralOwnerId)backendSyncState.ephemeralOwnerId=createBackendOwnerId();
    return backendSyncState.ephemeralOwnerId;
  }
}

function createBackendRequestContext(){
  return {
    ownerId:getBackendOwnerId(),
    generation:backendSyncState.ownerGeneration,
  };
}

function isCurrentBackendRequestContext(context){
  return context.generation===backendSyncState.ownerGeneration&&context.ownerId===getBackendOwnerId();
}

function updateBackendOwnerUI(){
  const display=document.getElementById('backend-owner-id');
  if(display)display.value=getBackendOwnerId();
}

function resetBackendSyncForOwnerChange(){
  backendSyncState.ownerGeneration+=1;
  clearTimeout(backendSyncState.syncTimer);
  backendSyncState.syncTimer=null;
  backendSyncState.available=false;
  backendSyncState.checking=false;
  backendSyncState.lastSyncAt=0;
  backendSyncState.remoteAutoMeta=null;
  updateBackendSyncUI();
}

async function restoreBackendOwnerId(value=null){
  const input=document.getElementById('backend-owner-restore-input');
  const normalized=normalizeBackendOwnerId(value??input?.value);
  if(!normalized){
    showSaveToast('識別碼格式不正確');
    input?.focus();
    return false;
  }

  try{
    localStorage.setItem(BACKEND_OWNER_STORAGE_KEY,normalized);
  }catch(_err){
    showSaveToast('瀏覽器無法保存識別碼');
    return false;
  }

  backendSyncState.ephemeralOwnerId=null;
  if(input)input.value='';
  resetBackendSyncForOwnerChange();
  updateBackendOwnerUI();
  showSaveToast('已復原本機同步識別碼');
  await refreshBackendStatus(false);
  return true;
}

async function copyBackendOwnerId(){
  const ownerId=getBackendOwnerId();
  try{
    if(globalThis.navigator?.clipboard?.writeText){
      await globalThis.navigator.clipboard.writeText(ownerId);
    }else{
      const display=document.getElementById('backend-owner-id');
      display?.focus();
      display?.select();
      if(!document.execCommand?.('copy'))throw new Error('copy unavailable');
    }
    showSaveToast('已複製本機同步識別碼');
    return true;
  }catch(_err){
    showSaveToast('無法自動複製，請手動選取');
    return false;
  }
}

function downloadBackendOwnerId(){
  const ownerId=getBackendOwnerId();
  const blob=new Blob([`${ownerId}\n`],{type:'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;
  link.download='diamond-nations-owner-id.txt';
  link.click();
  URL.revokeObjectURL(url);
  showSaveToast('已下載本機同步識別碼');
}

function buildApiUrl(path){
  if(!path.startsWith('/'))path='/'+path;
  return `${DN_API_BASE}${path}`;
}

async function apiRequest(path,options={},requestContext=null){
  const opts={...options};
  const headers={...(opts.headers||{})};
  const ownerId=requestContext?.ownerId||getBackendOwnerId();
  headers['X-Diamond-Owner']=ownerId;
  if(opts.body!==undefined&&!headers['Content-Type'])headers['Content-Type']='application/json';
  opts.headers=headers;
  const res=await fetch(buildApiUrl(path),opts);
  const data=await res.json().catch(()=>null);
  if(!res.ok)throw new Error(data?.detail||`HTTP ${res.status}`);
  return data;
}

function formatSyncTime(ts){
  if(!ts)return '尚未同步';
  const d=new Date(ts);
  const hh=String(d.getHours()).padStart(2,'0');
  const mm=String(d.getMinutes()).padStart(2,'0');
  return `${d.getMonth()+1}/${d.getDate()} ${hh}:${mm}`;
}

// 正式站是靜態網站，沒有後端；這一區只在本機開發或真的連上後端時出現。
function backendSectionVisible(){
  return backendSyncState.available||location.protocol==='file:'||['localhost','127.0.0.1'].includes(location.hostname);
}
function updateBackendSyncUI(){
  const section=document.getElementById('backend-section');
  if(section)section.hidden=!backendSectionVisible();
  const sub=document.getElementById('backend-sync-sub');
  const note=document.getElementById('backend-sync-note');
  const statusBtn=document.getElementById('backend-status-btn');
  const saveBtn=document.getElementById('backend-save-btn');
  const loadBtn=document.getElementById('backend-load-btn');
  const statusPill=document.getElementById('backend-status-pill');
  const lastSyncPill=document.getElementById('backend-last-sync-pill');
  if(!sub||!note||!statusBtn||!saveBtn||!loadBtn||!statusPill||!lastSyncPill)return;

  const remoteLabel=backendSyncState.lastSyncAt
    ?`本機同步 ${formatSyncTime(backendSyncState.lastSyncAt)}`
    :backendSyncState.remoteAutoMeta?`後端存檔 ${formatSyncTime(backendSyncState.remoteAutoMeta.updated_at)}`:'尚未同步';

  lastSyncPill.textContent=remoteLabel;
  statusBtn.disabled=backendSyncState.checking;
  saveBtn.disabled=backendSyncState.checking||!backendSyncState.available;
  loadBtn.disabled=backendSyncState.checking||!backendSyncState.available;
  statusBtn.classList.remove('ready');
  saveBtn.classList.remove('ready');
  loadBtn.classList.remove('ready');

  if(backendSyncState.checking){
    statusBtn.textContent='檢查中...';
    sub.textContent='正在確認 FastAPI 是否在線。';
    statusPill.textContent='檢查中';
    statusPill.className='backend-sync-pill muted';
    note.textContent='後端同步需從 http://127.0.0.1:8000 或 http://localhost:8000 開啟遊戲。';
    return;
  }

  if(backendSyncState.available){
    statusBtn.textContent='重新檢查';
    statusBtn.classList.add('ready');
    saveBtn.classList.add('ready');
    loadBtn.classList.add('ready');
    sub.textContent='FastAPI 已連線，可把目前自動存檔同步到後端，或直接從後端把最新存檔拉回來。';
    statusPill.textContent='已連線';
    statusPill.className='backend-sync-pill online';
    note.textContent='現在仍會照常保留本機 localStorage；每次自動存檔也會順手同步到後端。';
  }else{
    statusBtn.textContent='檢查連線';
    statusBtn.classList.remove('ready');
    saveBtn.classList.remove('ready');
    loadBtn.classList.remove('ready');
    sub.textContent='尚未連到 FastAPI。啟動後端後，可把這個遊戲變成真的前後端 side project。';
    statusPill.textContent='離線';
    statusPill.className='backend-sync-pill offline';
    note.textContent='啟動 `uvicorn main:app --reload`，並從該網址開啟遊戲後再檢查連線。';
  }
}

async function refreshBackendStatus(showToast=false){
  const requestContext=createBackendRequestContext();
  backendSyncState.checking=true;
  updateBackendSyncUI();
  try{
    const data=await apiRequest('/api/health',{},requestContext);
    if(!isCurrentBackendRequestContext(requestContext))return null;
    backendSyncState.available=true;
    backendSyncState.remoteAutoMeta=(data.saved_slots||[]).find(s=>s.slot===AUTO_SLOT)||null;
    if(showToast)showSaveToast('FastAPI 已連線');
    return data;
  }catch(err){
    if(isCurrentBackendRequestContext(requestContext)){
      backendSyncState.available=false;
      backendSyncState.remoteAutoMeta=null;
      if(showToast)showSaveToast('找不到 FastAPI 伺服器');
    }
    return null;
  }finally{
    if(isCurrentBackendRequestContext(requestContext)){
      backendSyncState.checking=false;
      updateBackendSyncUI();
    }
  }
}

function hydrateFrontendAfterBackendLoad(){
  if(myNation){
    applyNationBranding(getNationConfig(myNation));
    renderMainScreens();
    updateGemDisp();
    goScreen('home');
  }else{
    buildNationScreen();
    document.getElementById('nation-screen')?.classList.remove('hide');
    document.getElementById('legend-screen')?.classList.remove('show');
    document.getElementById('lineup-screen')?.classList.remove('show');
    hideAllScreens();
  }
  updateSettingsStats();
}

async function syncCurrentSaveToBackend(slot=AUTO_SLOT,silent=false,preparedSave=null){
  const requestContext=createBackendRequestContext();
  const save=preparedSave||buildSaveable();
  try{
    const data=await apiRequest(`/api/saves/${slot}`,{
      method:'POST',
      body:JSON.stringify({
        label:slot===AUTO_SLOT?'自動存檔':`手動存檔 ${slot}`,
        source:'browser',
        save,
      }),
    },requestContext);
    if(!isCurrentBackendRequestContext(requestContext))return data;
    backendSyncState.available=true;
    backendSyncState.lastSyncAt=Date.now();
    backendSyncState.remoteAutoMeta=data.meta||null;
    updateBackendSyncUI();
    if(!silent)showSaveToast('已同步到 FastAPI');
    return data;
  }catch(err){
    if(isCurrentBackendRequestContext(requestContext)){
      backendSyncState.available=false;
      updateBackendSyncUI();
      if(!silent)showSaveToast('同步失敗，請先啟動 FastAPI');
    }
    throw err;
  }
}

async function loadCurrentSaveFromBackend(slot=AUTO_SLOT){
  const requestContext=createBackendRequestContext();
  try{
    const data=await apiRequest(`/api/saves/${slot}`,{},requestContext);
    if(!isCurrentBackendRequestContext(requestContext))return data;
    const migratedSave=restoreSave(data.save);
    localStorage.setItem(SAVE_PREFIX+slot,JSON.stringify(migratedSave||data.save));
    backendSyncState.available=true;
    backendSyncState.lastSyncAt=Date.now();
    backendSyncState.remoteAutoMeta=data.meta||null;
    hydrateFrontendAfterBackendLoad();
    showSaveToast('已從 FastAPI 讀取存檔');
    return data;
  }catch(err){
    if(isCurrentBackendRequestContext(requestContext)){
      if(err.message!=='找不到這個存檔槽')backendSyncState.available=false;
      updateBackendSyncUI();
      showSaveToast(err.message==='找不到這個存檔槽'?'後端還沒有這個存檔':'後端沒有可讀取的存檔');
    }
    throw err;
  }
}

function queueBackendAutoSync(slot,preparedSave=null){
  if(slot!==AUTO_SLOT||!backendSyncState.available)return;
  clearTimeout(backendSyncState.syncTimer);
  backendSyncState.syncTimer=setTimeout(()=>{
    syncCurrentSaveToBackend(slot,true,preparedSave).catch(()=>null);
  },900);
}

function initBackendSyncAfterLoad(){
  updateBackendOwnerUI();
  updateBackendSyncUI();
  setTimeout(()=>refreshBackendStatus(false),900);
}

if(document.readyState==='complete')initBackendSyncAfterLoad();
else window.addEventListener('load',initBackendSyncAfterLoad,{once:true});
