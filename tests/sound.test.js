import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sound } from '../js/platform/sound.js';

// A stand-in for the browser's audio: records what was sent to the worklet.
function fakeAudio() {
  const sent = [];
  const gain = { gain: { value: 0 }, connect() {} };
  class Context {
    constructor() {
      this.state = 'suspended';
      this.destination = {};
      this.audioWorklet = { addModule: async () => {} };
    }

    createGain() { return gain; }

    async resume() { this.state = 'running'; }
  }
  globalThis.AudioWorkletNode = class {
    constructor() { this.port = { postMessage: (m) => sent.push(m) }; }

    connect() {}
  };
  return { Context, sent, gain };
}

test('nothing starts until resume is called', () => {
  const { Context } = fakeAudio();
  const sound = new Sound(Context);
  assert.equal(sound.context, null);
});

test('writes made before the audio is ready are sent once it is', async () => {
  const { Context, sent } = fakeAudio();
  const sound = new Sound(Context);
  sound.write(8, 15);
  sound.write(7, 0x3e);
  await sound.resume();
  assert.deepEqual(sent, [
    { type: 'write', reg: 8, value: 15 },
    { type: 'write', reg: 7, value: 0x3e },
  ]);
  sound.write(0, 0x1ff);
  assert.deepEqual(sent.at(-1), { type: 'write', reg: 0, value: 0xff });
});

test('resume can be called on every key press and starts the audio once', async () => {
  const { Context } = fakeAudio();
  let made = 0;
  const Counting = class extends Context { constructor() { super(); made++; } };
  const sound = new Sound(Counting);
  await Promise.all([sound.resume(), sound.resume()]);
  await sound.resume();
  assert.equal(made, 1);
  assert.equal(sound.context.state, 'running');
});

test('mute silences the output and unmute brings it back', async () => {
  const { Context, gain } = fakeAudio();
  const sound = new Sound(Context);
  await sound.resume();
  assert.equal(gain.gain.value, 0.5);
  assert.equal(sound.toggleMute(), true);
  assert.equal(gain.gain.value, 0);
  assert.equal(sound.toggleMute(), false);
  assert.equal(gain.gain.value, 0.5);
});

test('a muted start stays muted, and a browser with no audio does nothing', async () => {
  const { Context, gain } = fakeAudio();
  const sound = new Sound(Context);
  sound.setMuted(true);
  await sound.resume();
  assert.equal(gain.gain.value, 0);
  const none = new Sound(null);
  await none.resume();
  none.write(8, 1);
  assert.equal(none.context, null);
});

test('registers are sent only when they change, and not before the audio is ready', async () => {
  const { Context, sent } = fakeAudio();
  const sound = new Sound(Context);
  sound.sendRegisters(Uint8Array.of(1, 2, 3)); // not started: nothing is remembered
  assert.equal(sent.length, 0);
  await sound.resume();
  sound.sendRegisters(Uint8Array.of(1, 2, 3));
  assert.equal(sent.length, 3);
  sound.sendRegisters(Uint8Array.of(1, 9, 3));
  assert.deepEqual(sent.slice(3), [{ type: 'write', reg: 1, value: 9 }]);
});
