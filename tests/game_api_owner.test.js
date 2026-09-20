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
    restoreSave: save => { restored = save; },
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
  assert.deepEqual(JSON.parse(stored.get('dn_save_slot_0')), remoteSave);
});
