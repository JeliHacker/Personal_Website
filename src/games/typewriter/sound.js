export function makeSound() {
  let audio;
  let noise;

  return function tap(code) {
    try {
      if (!audio) {
        audio = new AudioContext();
        noise = audio.createBuffer(1, audio.sampleRate * .16, audio.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const time = audio.currentTime;
      if (code === 'CarriageReturn') {
        ringAndReturn(audio, noise, time);
        return;
      }
      const returning = code === 'Enter';
      const space = code === 'Space';

      const source = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const volume = audio.createGain();
      source.buffer = noise;
      filter.type = 'bandpass';
      filter.frequency.value = space ? 620 : 1750 + Math.random() * 520;
      filter.Q.value = .76;
      volume.gain.setValueAtTime(space ? .29 : .38, time);
      volume.gain.exponentialRampToValueAtTime(.0001, time + (returning ? .135 : .065));
      source.connect(filter).connect(volume).connect(audio.destination);
      source.start(time);
      source.stop(time + .15);

      const click = audio.createOscillator();
      const decay = audio.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(returning ? 158 : space ? 113 : 220, time);
      click.frequency.exponentialRampToValueAtTime(80, time + .025);
      decay.gain.setValueAtTime(.14, time);
      decay.gain.exponentialRampToValueAtTime(.0001, time + .048);
      click.connect(decay).connect(audio.destination);
      click.start(time);
      click.stop(time + .05);
    } catch {
      // Writing remains available when the browser cannot initialize audio.
    }
  };
}

function ringAndReturn(audio, noise, time) {
  for (const [frequency, volume, length] of [[1480, .1, .44], [2190, .045, .29], [3670, .023, .17]]) {
    const partial = audio.createOscillator();
    const decay = audio.createGain();
    partial.frequency.value = frequency;
    decay.gain.setValueAtTime(volume, time);
    decay.gain.exponentialRampToValueAtTime(.0001, time + length);
    partial.connect(decay).connect(audio.destination);
    partial.start(time);
    partial.stop(time + length);
  }

  const roller = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  roller.buffer = noise;
  filter.type = 'bandpass';
  filter.frequency.value = 1150;
  for (const [offset, peak] of [[.02, .1], [.043, .085], [.063, .07], [.08, .055], [.132, .19]]) {
    gain.gain.setValueAtTime(peak, time + offset);
    gain.gain.exponentialRampToValueAtTime(.0001, time + offset + .012);
  }
  roller.connect(filter).connect(gain).connect(audio.destination);
  roller.start(time + .02);
}
