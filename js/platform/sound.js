// Browser only: starts the AY chip's audio and passes register writes to it.
// Browsers allow audio only after a key press or click, so nothing starts until `resume`.
export class Sound {
  constructor(AudioContextClass = globalThis.AudioContext) {
    this.AudioContextClass = AudioContextClass;
    this.context = null;
    this.node = null;
    this.gain = null;
    this.muted = false;
    this.starting = null;
    this.pending = []; // writes made before the audio is ready
    this.sent = new Int16Array(14).fill(-1); // what sendRegisters last wrote to each register
  }

  // Call from a key or click handler. Safe to call again on every key.
  resume() {
    if (!this.AudioContextClass) return Promise.resolve();
    if (!this.starting) this.starting = this.start();
    return this.starting.then(() => {
      if (this.context.state === 'suspended') return this.context.resume();
      return undefined;
    });
  }

  async start() {
    const context = new this.AudioContextClass();
    await context.audioWorklet.addModule(new URL('./ay-worklet.js', import.meta.url));
    const node = new AudioWorkletNode(context, 'ay-processor', {
      numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1],
    });
    const gain = context.createGain();
    gain.gain.value = this.muted ? 0 : 0.5;
    node.connect(gain);
    gain.connect(context.destination);
    this.context = context;
    this.node = node;
    this.gain = gain;
    for (const message of this.pending) node.port.postMessage(message);
    this.pending = [];
  }

  // The same call as a Z80 `out` pair: select a register, write a value.
  write(reg, value) {
    const message = { type: 'write', reg, value: value & 0xff };
    if (this.node) this.node.port.postMessage(message);
    else if (this.pending.length < 256) this.pending.push(message);
  }

  // Sends the registers that have changed since the last call. `regs` holds registers 0 up.
  sendRegisters(regs) {
    if (!this.node) return; // not started: the first call once it has will send them all
    for (let reg = 0; reg < regs.length; reg++) {
      if (this.sent[reg] === regs[reg]) continue;
      this.sent[reg] = regs[reg];
      this.write(reg, regs[reg]);
    }
  }

  silence() {
    this.write(8, 0);
    this.write(9, 0);
    this.write(10, 0);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.gain) this.gain.gain.value = muted ? 0 : 0.5;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }
}
