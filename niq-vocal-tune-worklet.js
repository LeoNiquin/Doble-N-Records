/* NIQ STUDIO AI — original real-time vocal pitch processor.
 * DSP implementation written for Doble N Records; no Silvertune source copied.
 * Runs locally in the browser through AudioWorklet.
 */
const NIQ_SCALE_INTERVALS = [
  [0,1,2,3,4,5,6,7,8,9,10,11],
  [0,2,4,5,7,9,11],
  [0,2,3,5,7,8,10]
];

function niqMidiToHz(note) {
  return 440 * Math.pow(2, (note - 69) / 12);
}
function niqHzToMidi(hz) {
  return 69 + 12 * Math.log2(hz / 440);
}
function niqWrap01(value) {
  return value - Math.floor(value);
}
function niqNearestScaleNote(midi, root, scaleIndex) {
  const scale = NIQ_SCALE_INTERVALS[scaleIndex] || NIQ_SCALE_INTERVALS[1];
  const base = Math.floor(midi / 12);
  let best = Math.round(midi);
  let distance = Infinity;
  for (let octave = base - 1; octave <= base + 1; octave++) {
    for (const interval of scale) {
      const note = octave * 12 + root + interval;
      const delta = Math.abs(note - midi);
      if (delta < distance) {
        distance = delta;
        best = note;
      }
    }
  }
  return best;
}

/* Two-window granular shifter. The two Hann windows overlap at half a
   grain so the signal remains continuous while the read speed changes. */
class NiqGrainVoice {
  constructor() {
    this.size = 256;
    this.mask = 4095;
    this.ring = new Float32Array(4096);
    this.write = 0;
    this.phaseA = 0;
    this.phaseB = 0.5;
  }
  read(delay) {
    let position = (this.write - delay + 4096) % 4096;
    const index = Math.floor(position) & this.mask;
    const next = (index + 1) & this.mask;
    const fraction = position - Math.floor(position);
    return this.ring[index] * (1 - fraction) + this.ring[next] * fraction;
  }
  process(sample, ratio) {
    this.ring[this.write & this.mask] = sample;
    this.write++;
    if (Math.abs(ratio - 1) < 0.00015) return sample;
    const increment = (1 - ratio) / this.size;
    this.phaseA = niqWrap01(this.phaseA + increment);
    this.phaseB = niqWrap01(this.phaseB + increment);
    const a = 0.5 - 0.5 * Math.cos(2 * Math.PI * this.phaseA);
    const b = 0.5 - 0.5 * Math.cos(2 * Math.PI * this.phaseB);
    return this.read(this.phaseA * this.size + 4) * a
         + this.read(this.phaseB * this.size + 4) * b;
  }
}

class NiqVocalTuneProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.channels = [new NiqGrainVoice(), new NiqGrainVoice()];
    this.frame = new Float32Array(512);
    this.frameWrite = 0;
    this.frameReady = false;
    this.samplesSinceAnalysis = 0;
    this.previousInput = 0;
    this.decimation = 0;
    this.energy = 1e-7;
    this.heldRatio = 1;
    this.currentRatio = 1;
    this.amount = 0;
    this.keyIdx = 0;
    this.scaleIdx = 1;
    this.speed = 55;
    this.humanize = 25;
    this.detectedNote = -1;
    this.correctedNote = -1;
    this.port.onmessage = (event) => {
      const data = event.data || {};
      if (Number.isFinite(data.amount)) this.amount = Math.max(0, Math.min(100, data.amount));
      if (Number.isFinite(data.keyIdx)) this.keyIdx = ((data.keyIdx % 12) + 12) % 12;
      if (Number.isFinite(data.scaleIdx)) this.scaleIdx = Math.max(0, Math.min(2, data.scaleIdx | 0));
      if (Number.isFinite(data.speed)) this.speed = Math.max(1, Math.min(100, data.speed));
      if (Number.isFinite(data.humanize)) this.humanize = Math.max(0, Math.min(100, data.humanize));
    };
  }

  analyzePitch() {
    const frame = this.frame;
    const size = frame.length;
    const minLag = Math.max(12, Math.floor(sampleRate / 2 / 1000));
    const maxLag = Math.min(320, Math.floor(sampleRate / 2 / 75));
    let bestLag = -1;
    let bestScore = Infinity;
    let totalEnergy = 0;
    for (let i = 0; i < size; i++) totalEnergy += frame[i] * frame[i];
    if (totalEnergy / size < 0.000004) {
      this.heldRatio = 1;
      return;
    }
    for (let lag = minLag; lag <= maxLag; lag++) {
      let difference = 0;
      const limit = size - lag;
      for (let i = 0; i < limit; i++) {
        const delta = frame[i] - frame[i + lag];
        difference += delta * delta;
      }
      const score = difference / Math.max(1e-9, 2 * totalEnergy);
      if (score < bestScore) {
        bestScore = score;
        bestLag = lag;
      }
    }
    if (bestLag < 0 || bestScore > 0.22) {
      this.heldRatio = 1;
      return;
    }
    const hz = (sampleRate / 2) / bestLag;
    if (hz < 75 || hz > 1000) return;
    const midi = niqHzToMidi(hz);
    const target = niqNearestScaleNote(midi, this.keyIdx, this.scaleIdx);
    const naturalness = 1 - this.humanize / 100 * 0.72;
    const strength = this.amount / 100 * naturalness;
    const correction = (target - midi) * strength;
    this.heldRatio = Math.max(0.5, Math.min(2, Math.pow(2, correction / 12)));
    this.detectedNote = Math.round(midi);
    this.correctedNote = Math.round(midi + correction);
  }

  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !input.length || !output || !output.length) return true;
    const left = input[0];
    const right = input[1] || left;
    const outLeft = output[0];
    const outRight = output[1] || outLeft;
    const chaseMs = 1 + (100 - this.speed) * 1.35;
    const chase = 1 - Math.exp(-4.6 / (chaseMs * sampleRate / 1000));
    for (let i = 0; i < left.length; i++) {
      const mono = (left[i] + right[i]) * 0.5;
      this.decimation ^= 1;
      if (this.decimation === 0) {
        this.frame[this.frameWrite++] = mono;
        if (this.frameWrite >= this.frame.length) {
          this.frameReady = true;
          this.frame.copyWithin(0, 64);
          this.frameWrite = this.frame.length - 64;
        }
        this.samplesSinceAnalysis += 2;
        if (this.samplesSinceAnalysis >= 256) {
          this.samplesSinceAnalysis = 0;
          if (this.frameReady) this.analyzePitch();
        }
      }
      this.currentRatio += (this.heldRatio - this.currentRatio) * chase;
      if (this.amount <= 0.01 || this.detectedNote < 0) {
        outLeft[i] = left[i];
        if (outRight !== outLeft) outRight[i] = right[i];
      } else {
        outLeft[i] = this.channels[0].process(left[i], this.currentRatio);
        if (outRight !== outLeft) outRight[i] = this.channels[1].process(right[i], this.currentRatio);
      }
    }
    return true;
  }
}

registerProcessor('niq-vocal-tune', NiqVocalTuneProcessor);
