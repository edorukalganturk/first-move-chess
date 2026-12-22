type LidSound = 'opening' | 'closing' | 'landing';

const sampleRate = 22050;
const turn = 2 * Math.PI;
let context: AudioContext | undefined;
let movement: AudioBuffer | undefined;
let landing: AudioBuffer | undefined;

function renderSound(
  audio: AudioContext,
  duration: number,
  peakLevel: number,
  sample: (time: number) => number,
) {
  const buffer = audio.createBuffer(1, Math.ceil(duration * sampleRate), sampleRate);
  const samples = buffer.getChannelData(0);
  let peak = 0;
  for (let index = 0; index < samples.length; index++) {
    samples[index] = sample(index / sampleRate);
    peak = Math.max(peak, Math.abs(samples[index]));
  }
  if (peak > 0) {
    for (let index = 0; index < samples.length; index++) samples[index] *= peakLevel / peak;
  }
  return buffer;
}

function makeMovement(audio: AudioContext) {
  const creaks = [
    { onset: 0.045, length: 0.15, pitch: 151, weight: 0.8 },
    { onset: 0.177, length: 0.19, pitch: 122, weight: 1 },
    { onset: 0.363, length: 0.12, pitch: 160, weight: 0.62 },
    { onset: 0.504, length: 0.18, pitch: 109, weight: 0.43 },
  ];
  let grain = 0;
  return renderSound(audio, 0.7, 0.055, (time) => {
    grain += (Math.random() * 2 - 1 - grain) * 0.24;
    let friction = 0;
    for (const { onset, length, pitch, weight } of creaks) {
      const age = time - onset;
      if (age <= 0 || age >= length) continue;
      const progress = age / length;
      const envelope = Math.sin(Math.PI * progress) ** 2;
      const phase = turn * pitch * age * (1 - 0.18 * progress);
      const resonance = Math.sin(phase) * 0.28 + Math.sin(phase * 2.08) * 0.14;
      friction += weight * envelope * (grain * 0.66 + resonance);
    }
    return friction;
  });
}

function makeLanding(audio: AudioContext) {
  let grain = 0;
  return renderSound(audio, 0.16, 0.1, (time) => {
    grain += (Math.random() * 2 - 1 - grain) * 0.36;
    const body = Math.sin(turn * 182 * time) * Math.exp(-55 * time) * 0.48;
    const wood = Math.sin(turn * 337 * time) * Math.exp(-87 * time) * 0.25;
    const edge = Math.sin(turn * 619 * time) * Math.exp(-137 * time) * 0.13;
    const contact = grain * Math.exp(-164 * time) * 0.35;
    return (1 - Math.exp(-2900 * time)) * (body + wood + edge + contact);
  });
}

export function playLidSound(kind: LidSound) {
  try {
    // The first two sounds are started by user gestures, which unlock the audio context.
    const audio = (context ??= new AudioContext());
    if (audio.state !== 'running') void audio.resume().catch(() => {});
    movement ??= makeMovement(audio);
    landing ??= makeLanding(audio);

    const source = audio.createBufferSource();
    source.buffer = kind === 'landing' ? landing : movement;
    if (kind === 'closing') source.playbackRate.value = 0.88;
    source.connect(audio.destination);
    source.start();
  } catch {
    // Audio availability should never delay the lid.
  }
}
