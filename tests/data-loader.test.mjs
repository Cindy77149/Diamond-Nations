import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const SOURCE = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'data-loader.js'), 'utf8');
const BODY = {
  players: [{ id: 'p' }], nations: [], packs: [],
  coaches: { coaches: [], coachTypes: [] }, eras: { eras: [{ teams: [] }], plays: [] },
};

async function load(hostname, serves) {
  const urls = [];
  const context = {
    location: { protocol: 'https:', hostname },
    console: { info() {}, error() {} },
    document: { body: { insertAdjacentHTML() {} } },
    fetch: async url => {
      urls.push(url);
      const name = url.match(/(\w+)(\.json)?$/)[1];
      return { ok: serves(url), status: 404, json: async () => BODY[name] };
    },
  };
  context.window = context;
  vm.runInNewContext(SOURCE, context);
  await context.loadStaticGameData();
  assert.equal(context.RAW_ALL_PLAYERS.length, 1);
  return urls;
}

test('the static site loads data without asking the missing API first', async () => {
  const urls = await load('diamond-nations-cindy77149.vercel.app', url => url.startsWith('/data/'));
  assert.equal(urls.length, 5);
  assert.ok(urls.every(url => url.startsWith('/data/')));
});

test('local development still asks the API first', async () => {
  for (const host of ['localhost', '127.0.0.1']) {
    const urls = await load(host, url => url.startsWith('/api/data/'));
    assert.equal(urls.length, 5);
    assert.ok(urls.every(url => url.startsWith('/api/data/')));
  }
});

test('either order falls back to the other source', async () => {
  assert.equal((await load('example.com', url => url.startsWith('/api/'))).length, 10);
  assert.equal((await load('localhost', url => url.startsWith('/data/'))).length, 10);
});
