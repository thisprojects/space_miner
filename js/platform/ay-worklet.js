// Browser only: runs the AY chip in the audio thread. Register writes arrive as messages.
import { AyChip } from './ay.js';

class AyProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chip = new AyChip();
    this.port.onmessage = ({ data }) => {
      if (data.type === 'write') this.chip.write(data.reg, data.value);
      else if (data.type === 'reset') this.chip.reset();
    };
  }

  process(_inputs, outputs) {
    this.chip.render(outputs[0][0], sampleRate);
    return true;
  }
}

registerProcessor('ay-processor', AyProcessor);
