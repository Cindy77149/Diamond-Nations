import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const SOURCE = fs.readFileSync(new URL('../game/sound.js', import.meta.url), 'utf8');

function load({ vibrate = true, audio = false } = {}) {
  const store = new Map();
  const buzzed = [];
  const buttons = {};
  const listeners = {};
  const created = [];
  class AudioContext {
    constructor() { created.push(this); throw new Error('no audio device'); }
  }
  const context = vm.createContext({
    setTimeout: (fn) => fn(),
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    navigator: vibrate ? { vibrate: (p) => buzzed.push(p) } : {},
    document: {
      addEventListener: (type, fn) => { listeners[type] = fn; },
      getElementById: (id) => (buttons[id] ??= { setAttribute(k, v) { this[k] = v; } }),
    },
  });
  context.window = context;
  if (audio) context.AudioContext = AudioContext;
  vm.runInContext(SOURCE, context, { filename: 'sound.js' });
  return { Sfx: context.Sfx, store, buzzed, buttons, listeners, created };
}

test('vibration only marks good moments and can be turned off', () => {
  const { Sfx, buzzed, store } = load();
  Sfx.playResult('hr', { good: true, scored: 1 });
  assert.equal(buzzed.length, 1);
  Sfx.playResult('hr', { good: false, scored: 1 });
  Sfx.playResult('k', { good: false, scored: 0 });
  Sfx.playResult('go', { good: false, scored: 0 });
  assert.equal(buzzed.length, 1, 'bad or ordinary results stay quiet');
  Sfx.set('vibrate', false);
  assert.equal(store.get('dn_vibrate'), 'off');
  Sfx.play('champ');
  assert.equal(buzzed.length, 1);
});

test('a phone without audio or vibration support still plays silently', () => {
  const { Sfx, listeners, created, buttons } = load({ vibrate: false, audio: true });
  listeners.click();
  assert.equal(created.length, 1);
  for (const name of Object.keys(Sfx.SOUNDS)) Sfx.play(name);
  Sfx.syncControls();
  assert.equal(buttons['vibrate-row'].hidden, true);
});

test('settings show the saved choice and muted games never open audio', () => {
  const { Sfx, listeners, created, buttons } = load({ audio: true });
  Sfx.set('sound', false);
  listeners.click();
  assert.equal(created.length, 0);
  assert.equal(buttons['sound-opt-off']['aria-pressed'], 'true');
  assert.equal(buttons['sound-opt-on']['aria-pressed'], 'false');
  assert.equal(buttons['vibrate-row'].hidden, false);
});
