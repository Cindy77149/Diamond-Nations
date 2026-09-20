const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

test('API adapter persists a browser owner id and sends it on every request', async () => {
  const stored = new Map();
  const requests = [];
  const context = {
    console,
    crypto: {randomUUID: () => '33333333-3333-4333-8333-333333333333'},
    document: {readyState: 'loading', getElementById: () => null},
    fetch: async (url, options) => {
      requests.push({url, options});
      return {ok: true, json: async () => ({ok: true})};
    },
    localStorage: {
      getItem: key => stored.get(key) || null,
      setItem: (key, value) => stored.set(key, value),
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
    window: {
      addEventListener: () => {},
      location: {protocol: 'http:'},
    },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('game/api.js', 'utf8'), context);

  await context.apiRequest('/api/health');
  await context.apiRequest('/api/saves');

  assert.equal(stored.get('dn_backend_owner_id'), '33333333-3333-4333-8333-333333333333');
  assert.equal(requests[0].options.headers['X-Diamond-Owner'], '33333333-3333-4333-8333-333333333333');
  assert.equal(requests[1].options.headers['X-Diamond-Owner'], '33333333-3333-4333-8333-333333333333');
});

test('API adapter replaces an invalid persisted browser owner id', async () => {
  const stored = new Map([['dn_backend_owner_id', '../shared-slot']]);
  let request;
  const context = {
    console,
    crypto: {randomUUID: () => '44444444-4444-4444-8444-444444444444'},
    document: {readyState: 'loading'},
    fetch: async (url, options) => {
      request = {url, options};
      return {ok: true, json: async () => ({ok: true})};
    },
    localStorage: {
      getItem: key => stored.get(key) || null,
      setItem: (key, value) => stored.set(key, value),
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
    window: {
      addEventListener: () => {},
      location: {protocol: 'http:'},
    },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('game/api.js', 'utf8'), context);

  await context.apiRequest('/api/health');

  assert.equal(stored.get('dn_backend_owner_id'), '44444444-4444-4444-8444-444444444444');
  assert.equal(request.options.headers['X-Diamond-Owner'], '44444444-4444-4444-8444-444444444444');
});

test('restoring a valid owner id resets sync state and subsequent requests use it', async () => {
  const originalId = '55555555-5555-4555-8555-555555555555';
  const restoredId = 'ABCDEF12-3456-4789-ABCD-EF1234567890';
  const stored = new Map([['dn_backend_owner_id', originalId]]);
  const requests = [];
  const toasts = [];
  const context = {
    AUTO_SLOT: 0,
    console,
    crypto: {randomUUID: () => originalId},
    document: {readyState: 'loading', getElementById: () => null},
    fetch: async (url, options) => {
      requests.push({url, options});
      return {ok: true, json: async () => ({ok: true, saved_slots: []})};
    },
    localStorage: {
      getItem: key => stored.get(key) || null,
      setItem: (key, value) => stored.set(key, value),
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
    showSaveToast: message => toasts.push(message),
    window: {
      addEventListener: () => {},
      location: {protocol: 'http:'},
    },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('game/api.js', 'utf8'), context);

  vm.runInContext('backendSyncState.available=true; backendSyncState.lastSyncAt=123; backendSyncState.remoteAutoMeta={slot:0}', context);
  assert.equal(await context.restoreBackendOwnerId(restoredId), true);
  await context.apiRequest('/api/saves');

  const normalizedId = restoredId.toLowerCase();
  assert.equal(stored.get('dn_backend_owner_id'), normalizedId);
  assert.equal(vm.runInContext('backendSyncState.lastSyncAt', context), 0);
  assert.equal(vm.runInContext('backendSyncState.remoteAutoMeta', context), null);
  assert.equal(requests.at(-1).options.headers['X-Diamond-Owner'], normalizedId);
  assert.ok(toasts.includes('已復原本機同步識別碼'));
});

test('restoring an invalid owner id is rejected without changing storage or checking the backend', async () => {
  const originalId = '66666666-6666-4666-8666-666666666666';
  const stored = new Map([['dn_backend_owner_id', originalId]]);
  let fetchCount = 0;
  const context = {
    console,
    document: {readyState: 'loading', getElementById: () => null},
    fetch: async () => {
      fetchCount += 1;
      return {ok: true, json: async () => ({ok: true})};
    },
    localStorage: {
      getItem: key => stored.get(key) || null,
      setItem: (key, value) => stored.set(key, value),
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
    showSaveToast: () => {},
    window: {
      addEventListener: () => {},
      location: {protocol: 'http:'},
    },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('game/api.js', 'utf8'), context);

  assert.equal(await context.restoreBackendOwnerId('../shared-slot'), false);
  assert.equal(stored.get('dn_backend_owner_id'), originalId);
  assert.equal(fetchCount, 0);
});

test('owner id remains stable for the session when localStorage is unavailable', () => {
  const context = {
    console,
    crypto: {randomUUID: () => '77777777-7777-4777-8777-777777777777'},
    document: {readyState: 'loading'},
    localStorage: {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
    window: {
      addEventListener: () => {},
      location: {protocol: 'http:'},
    },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('game/api.js', 'utf8'), context);

  assert.equal(context.getBackendOwnerId(), '77777777-7777-4777-8777-777777777777');
  assert.equal(context.getBackendOwnerId(), '77777777-7777-4777-8777-777777777777');
});

test('a delayed load from the previous owner cannot replace the restored owner save or sync state', async () => {
  const originalId = '88888888-8888-4888-8888-888888888888';
  const restoredId = '99999999-9999-4999-8999-999999999999';
  const localSave = {_ver: 'v7', myNation: 'tw', gems: 100, collection: []};
  const staleRemoteSave = {_ver: 'v7', myNation: 'jp', gems: 9999, collection: []};
  const ownerBMeta = {slot: 0, updated_at: 200};
  const ownerAMeta = {slot: 0, updated_at: 100};
  const stored = new Map([
    ['dn_backend_owner_id', originalId],
    ['dn_save_slot_0', JSON.stringify(localSave)],
  ]);
  const requests = [];
  let releaseStaleLoad;
  const delayedLoad = new Promise(resolve => { releaseStaleLoad = resolve; });
  let restoreCount = 0;
  let hydrateCount = 0;
  const context = {
    AUTO_SLOT: 0,
    SAVE_PREFIX: 'dn_save_slot_',
    console,
    document: {readyState: 'loading', getElementById: () => null},
    fetch: (url, options) => {
      requests.push({url, options});
      if(url === '/api/saves/0') return delayedLoad;
      return Promise.resolve({
        ok: true,
        json: async () => ({ok: true, saved_slots: [ownerBMeta]}),
      });
    },
    localStorage: {
      getItem: key => stored.get(key) || null,
      setItem: (key, value) => stored.set(key, value),
    },
    restoreSave: save => { restoreCount += 1; return save; },
    hydrateFrontendAfterBackendLoad: () => { hydrateCount += 1; },
    setTimeout: () => 1,
    clearTimeout: () => {},
    showSaveToast: () => {},
    window: {
      addEventListener: () => {},
      location: {protocol: 'http:'},
    },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('game/api.js', 'utf8'), context);

  const staleLoadPromise = context.loadCurrentSaveFromBackend(0);
  assert.equal(requests[0].options.headers['X-Diamond-Owner'], originalId);

  assert.equal(await context.restoreBackendOwnerId(restoredId), true);
  assert.equal(requests[1].url, '/api/health');
  assert.equal(requests[1].options.headers['X-Diamond-Owner'], restoredId);

  releaseStaleLoad({
    ok: true,
    json: async () => ({save: staleRemoteSave, meta: ownerAMeta}),
  });
  await staleLoadPromise;

  assert.equal(restoreCount, 0);
  assert.equal(hydrateCount, 0);
  assert.deepEqual(JSON.parse(stored.get('dn_save_slot_0')), localSave);
  assert.deepEqual(
    vm.runInContext('backendSyncState.remoteAutoMeta', context),
    ownerBMeta,
  );
  assert.equal(vm.runInContext('backendSyncState.lastSyncAt', context), 0);
});

test('loading a backend save also replaces the local slot', async () => {
  const stored = new Map([['dn_backend_owner_id', '55555555-5555-4555-8555-555555555555']]);
  const remoteSave = {_ver: 'v6', myNation: 'tw', gems: 3000, collection: []};
  let restored;
  const context = {
    AUTO_SLOT: 0,
    SAVE_PREFIX: 'dn_save_slot_',
    console,
    document: {readyState: 'loading', getElementById: () => null},
    fetch: async () => ({
      ok: true,
      json: async () => ({save: remoteSave, meta: {slot: 0}}),
    }),
    hydrateFrontendAfterBackendLoad: () => {},
    myNation: 'tw',
    applyNationBranding: () => {},
    getNationConfig: () => ({}),
    renderMainScreens: () => {},
    updateGemDisp: () => {},
    goScreen: () => {},
    updateSettingsStats: () => {},
    localStorage: {
      getItem: key => stored.get(key) || null,
      setItem: (key, value) => stored.set(key, value),
    },
    restoreSave: save => { restored = save; return {...save, _ver: 'v7'}; },
    setTimeout: () => 1,
    clearTimeout: () => {},
    showSaveToast: () => {},
    updateBackendSyncUI: () => {},
    window: {
      addEventListener: () => {},
      location: {protocol: 'http:'},
    },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('game/api.js', 'utf8'), context);

  await context.loadCurrentSaveFromBackend(0);

  assert.equal(restored, remoteSave);
  assert.deepEqual(JSON.parse(stored.get('dn_save_slot_0')), {...remoteSave, _ver: 'v7'});
});
