/* ThumbTask ad music: an original, cheerful "handmade" pop tune at 120 BPM in C major.
   Everything is synthesised with the Web Audio API (no audio files, nothing licensed), and every
   sound effect sits on the same beat grid the picture uses, so cuts, pin pops and the stamp land on the beat.
   window.ThumbTaskMusic.build() renders the whole track offline and resolves with an AudioBuffer. */
(function () {
  'use strict';
  const BPM = 120;
  const BEAT = 60 / BPM; // 0.5 s
  const BAR = BEAT * 4; // 2 s
  const LENGTH = 34; // seconds of audio; the picture fades out at 33.5 s
  const RATE = 44100;

  // The moments the picture is built around (seconds). ad.html reads these too.
  const CUES = {
    logoPop: 1, // the tack lands on the ThumbTask tag
    labels: 4, // column labels slap onto the board
    notePops: [4.5, 5, 5.5, 6, 6.5], // five sticky notes pinned, one per beat
    ownerTicks: [8, 8.5, 9, 9.5, 10], // owner photos stick on, one per beat
    twangs: [12.5, 14], // red strings pulled tight
    whooshes: [3.75, 15.75, 19.75, 23.75, 27.75], // each swell peaks a quarter second later, on the beat
    stamp: 17, // DONE
    seasons: [20, 21, 22, 23], // spring, summer, autumn, winter polaroids
    shutters: [24, 25, 26], // feature polaroids
    typeStart: 27, typeStep: 0.045, typeText: '$ docker compose up',
    endPop: 28, // the tack lands on the end card
    finalHit: 30,
  };

  const CHORDS = {
    C: { bass: 48, notes: [60, 64, 67, 72] },
    G: { bass: 43, notes: [59, 62, 67, 71] },
    Am: { bass: 45, notes: [57, 60, 64, 69] },
    F: { bass: 41, notes: [57, 60, 65, 69] },
  };
  // One chord per two-second bar.
  const PROG = ['C', 'G', 'C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'C'];
  // The hook, on an eighth-note grid (0 = rest).
  const HOOK = {
    C: [76, 0, 79, 0, 76, 74, 72, 0],
    G: [74, 0, 79, 0, 71, 0, 74, 0],
    Am: [72, 0, 76, 0, 81, 0, 79, 76],
    F: [77, 0, 76, 0, 74, 0, 72, 0],
    lift: [77, 76, 74, 76, 79, 0, 0, 0],
  };
  const MELODY_BARS = [2, 3, 4, 5, 6, 7, 8, 9, 12, 13];
  const GROOVE_BARS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  function build() {
    const ctx = new OfflineAudioContext(2, RATE * LENGTH, RATE);
    const rnd = seeded(120);

    // ---- Mix bus: everything -> master -> gentle compressor -> out; plus a small-room reverb send ----
    const master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.22;
    master.connect(comp).connect(ctx.destination);
    master.gain.setValueAtTime(0, 0);
    master.gain.linearRampToValueAtTime(0.85, 0.05);
    master.gain.setValueAtTime(0.85, 32.3);
    master.gain.linearRampToValueAtTime(0, 33.6);

    const verb = ctx.createConvolver();
    const ir = ctx.createBuffer(2, RATE * 2.2, RATE);
    for (let ch = 0; ch < 2; ch += 1) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < d.length; i += 1) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / d.length, 3.2);
    }
    verb.buffer = ir;
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.3;
    verb.connect(verbOut).connect(master);

    const noise = ctx.createBuffer(1, RATE * 2, RATE);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i += 1) nd[i] = rnd() * 2 - 1;

    // A voice: gain node -> (pan) -> master, with an optional reverb send.
    const voice = (pan = 0, send = 0) => {
      const g = ctx.createGain();
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(master);
      if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(verb); }
      return g;
    };
    const env = (param, t, peak, attack, decay, floor = 0.0001) => {
      param.setValueAtTime(0.0001, t);
      param.exponentialRampToValueAtTime(peak, t + attack);
      param.exponentialRampToValueAtTime(floor, t + attack + decay);
    };
    const noiseHit = (t, dur, filterType, freq, q, peak, pan = 0, send = 0, attack = 0.001) => {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = filterType; f.frequency.value = freq; f.Q.value = q;
      const g = voice(pan, send);
      env(g.gain, t, peak, attack, dur);
      src.connect(f).connect(g);
      src.start(t, rnd() * 1.5);
      src.stop(t + attack + dur + 0.05);
      return f;
    };
    const tone = (t, type, freq, peak, attack, decay, pan = 0, send = 0) => {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      const g = voice(pan, send);
      env(g.gain, t, peak, attack, decay);
      o.connect(g);
      o.start(t); o.stop(t + attack + decay + 0.05);
      return o;
    };

    // ---- Instruments ----
    const kick = (t, v = 1) => {
      const o = tone(t, 'sine', 150, 0.9 * v, 0.002, 0.36);
      o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
      noiseHit(t, 0.012, 'highpass', 3000, 0.7, 0.18 * v);
    };
    const clap = (t, v = 1) => {
      [0, 0.011, 0.023].forEach((d) => noiseHit(t + d, 0.012, 'bandpass', 1500, 0.9, 0.5 * v, 0.05, 0.2));
      noiseHit(t + 0.03, 0.16, 'bandpass', 1300, 0.8, 0.42 * v, 0.05, 0.35);
    };
    const hat = (t, v = 1, open = false) => noiseHit(t, open ? 0.2 : 0.045, 'highpass', 7500, 0.6, 0.16 * v, 0.25);
    const shaker = (t, v = 1) => noiseHit(t, 0.06, 'bandpass', 6000, 1.2, 0.1 * v, -0.3, 0, 0.012);
    const snare = (t, v = 1) => {
      noiseHit(t, 0.15, 'bandpass', 1900, 0.7, 0.45 * v, 0, 0.2);
      tone(t, 'triangle', 190, 0.25 * v, 0.001, 0.08);
    };
    const crash = (t, v = 1) => noiseHit(t, 1.8, 'highpass', 5200, 0.5, 0.22 * v, 0, 0.5);
    const bass = (t, n, dur, v = 1) => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 650; f.Q.value = 1.2;
      const g = voice(0, 0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.42 * v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.22 * v, t + 0.12);
      g.gain.setValueAtTime(0.22 * v, t + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
      f.connect(g);
      ['triangle', 'sine'].forEach((type, i) => {
        const o = ctx.createOscillator();
        o.type = type; o.frequency.value = midi(n - 12 * i);
        o.connect(f); o.start(t); o.stop(t + dur + 0.1);
      });
    };
    // A ukulele-ish pluck: two slightly detuned saws through a closing low-pass.
    const pluck = (t, n, v = 1, pan = 0) => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 2.5;
      f.frequency.setValueAtTime(4200, t);
      f.frequency.exponentialRampToValueAtTime(650, t + 0.28);
      const g = voice(pan, 0.25);
      env(g.gain, t, 0.07 * v, 0.003, 0.55);
      f.connect(g);
      [-5, 5].forEach((cents) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = cents;
        o.connect(f); o.start(t); o.stop(t + 0.65);
      });
    };
    const strum = (t, chord, down = true, v = 1) => {
      const notes = down ? chord.notes : [...chord.notes].reverse();
      notes.forEach((n, i) => pluck(t + i * 0.013, n, v * (down ? 1 : 0.7), (i - 1.5) * 0.15));
    };
    // Glockenspiel: a sine with the bar's inharmonic overtones.
    const glock = (t, n, v = 1, len = 1.3, pan = 0.15) => {
      [[1, 1, len], [2.76, 0.32, len * 0.35], [5.4, 0.1, len * 0.15]].forEach(([ratio, amp, dec]) => {
        tone(t, 'sine', midi(n) * ratio, 0.2 * v * amp, 0.002, dec, pan, 0.45);
      });
    };
    const pad = (t0, t1, notes, v = 1) => {
      notes.forEach((n, i) => {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 1000;
        const g = voice((i % 2 ? 0.35 : -0.35), 0.4);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.028 * v, t0 + 0.6);
        g.gain.setValueAtTime(0.028 * v, t1);
        g.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.9);
        f.connect(g);
        [-8, 8].forEach((c) => {
          const o = ctx.createOscillator();
          o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = c;
          o.connect(f); o.start(t0); o.stop(t1 + 1);
        });
      });
    };

    // ---- Sound effects (each one on a cue the picture uses) ----
    const pop = (t, v = 1) => {
      const o = tone(t, 'sine', 1150, 0.45 * v, 0.002, 0.09, 0, 0.15);
      o.frequency.exponentialRampToValueAtTime(420, t + 0.07);
      tone(t, 'sine', 170, 0.35 * v, 0.002, 0.07);
      noiseHit(t, 0.015, 'highpass', 3500, 0.7, 0.2 * v);
    };
    const tick = (t) => { tone(t, 'sine', 1900, 0.14, 0.001, 0.04, 0.2, 0.2); noiseHit(t, 0.01, 'highpass', 5000, 0.7, 0.08); };
    const tape = (t) => {
      const f = noiseHit(t, 0.14, 'bandpass', 2600, 1.5, 0.22, -0.1, 0, 0.01);
      f.frequency.exponentialRampToValueAtTime(900, t + 0.15);
    };
    const twang = (t) => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 6;
      f.frequency.setValueAtTime(2400, t);
      f.frequency.exponentialRampToValueAtTime(260, t + 0.7);
      const g = voice(0, 0.3);
      env(g.gain, t, 0.3, 0.003, 0.95);
      f.connect(g);
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 7; depth.gain.setValueAtTime(25, t); depth.gain.exponentialRampToValueAtTime(1, t + 0.9);
      lfo.connect(depth); lfo.start(t); lfo.stop(t + 1.1);
      [0, 7].forEach((c) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(midi(43) * 0.94, t); o.frequency.exponentialRampToValueAtTime(midi(43), t + 0.06);
        o.detune.value = c; depth.connect(o.detune);
        o.connect(f); o.start(t); o.stop(t + 1.1);
      });
    };
    // A swell of air that peaks a quarter second later, on the beat.
    const whoosh = (t) => {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 1.1;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(3800, t + 0.25); f.frequency.exponentialRampToValueAtTime(1500, t + 0.5);
      const g = voice(0, 0.2);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.32, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      src.connect(f).connect(g); src.start(t, 0.3); src.stop(t + 0.6);
    };
    const stamp = (t) => {
      const o = tone(t, 'sine', 110, 1, 0.002, 0.3);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.2);
      noiseHit(t, 0.12, 'lowpass', 1400, 0.7, 0.5);
      crash(t, 0.8);
    };
    const shutter = (t) => {
      noiseHit(t, 0.02, 'highpass', 2500, 0.8, 0.35, 0.1);
      noiseHit(t + 0.065, 0.03, 'highpass', 2000, 0.8, 0.3, 0.1);
      tone(t + 0.01, 'square', 2300, 0.025, 0.001, 0.05, 0.1);
    };
    const typeKey = (t) => { noiseHit(t, 0.02, 'bandpass', 3200, 1.4, 0.18, 0.15); tone(t, 'sine', 1700, 0.05, 0.001, 0.015); };
    const riser = (t0, t1) => {
      const src = ctx.createBufferSource();
      src.buffer = noise; src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 1.4;
      f.frequency.setValueAtTime(300, t0); f.frequency.exponentialRampToValueAtTime(6000, t1);
      const g = voice(0, 0.3);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.16, t1 - 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.05);
      src.connect(f).connect(g); src.start(t0); src.stop(t1 + 0.1);
    };

    // ---- The arrangement ----
    PROG.forEach((name, bar) => {
      const t0 = bar * BAR;
      const chord = CHORDS[name];
      const e = (i) => t0 + i * (BEAT / 2); // eighth note i of this bar
      // Intro: a soft pad with the glockenspiel walking up the chord.
      if (bar < 2) {
        pad(t0, t0 + BAR, chord.notes.slice(0, 3), 1.8);
        [0, 1, 2, 3, 2, 1, 2, 3].forEach((k, i) => glock(e(i), chord.notes[k] + 12, i % 2 ? 0.7 : 0.9, 0.9));
        if (bar === 1) [4, 5, 6, 7].forEach((i) => shaker(e(i), 0.5 + i * 0.1));
      }
      if (GROOVE_BARS.includes(bar)) {
        const light = bar === 10 || bar === 11; // the seasons: let the chimes through
        kick(e(0)); kick(e(4), light ? 0.8 : 1);
        if (bar % 2 === 1 && !light) kick(e(7), 0.6);
        if (!light) { clap(e(2)); clap(e(6)); } else { snare(e(6), 0.4); }
        for (let i = 0; i < 8; i += 1) hat(e(i), i % 2 ? 1 : 0.55, !light && i === 7 && bar % 4 === 3);
        if (light) for (let i = 0; i < 16; i += 1) shaker(t0 + i * BEAT / 4, i % 2 ? 0.6 : 0.9);
        [[0, 0, 0.45], [3, 0, 0.2], [4, 0, 0.45], [6, 12, 0.2], [7, 7, 0.2]].forEach(([i, up, dur]) => bass(e(i), chord.bass + up, dur, light ? 0.8 : 1));
        [[0, true, 1], [2, true, 0.8], [3, false, 0.75], [5, false, 0.7], [6, true, 0.85], [7, false, 0.7]].forEach(([i, down, v]) => strum(e(i), chord, down, light ? v * 0.7 : v));
      }
      if (MELODY_BARS.includes(bar)) {
        const line = bar === 9 ? HOOK.lift : HOOK[name];
        line.forEach((n, i) => { if (n) glock(e(i), n, i % 2 ? 0.75 : 0.95, 1.2, 0.2); });
      }
      // Bar 14: the build. Kick on every beat, a snare roll that speeds up, and a riser into the final hit.
      if (bar === 14) {
        for (let b = 0; b < 4; b += 1) kick(t0 + b * BEAT, 0.9);
        for (let i = 0; i < 8; i += 1) snare(e(i) * 1, 0.3 + i * 0.04);
        for (let i = 0; i < 8; i += 1) snare(t0 + BAR / 2 + i * BEAT / 4, 0.5 + i * 0.05);
        [[0, true, 1], [2, true, 0.9], [4, true, 1], [6, true, 1]].forEach(([i, d, v]) => strum(e(i), chord, d, v));
        [0, 2, 4, 6].forEach((i) => bass(e(i), chord.bass, 0.4));
        riser(t0, t0 + BAR);
      }
    });

    // Seasons: a different little chime for each polaroid.
    const chimes = [[72, 76, 79, 84], [76, 79, 84, 88], [86, 83, 79, 74], [91, 86, 83, 79, 98]];
    CUES.seasons.forEach((t, k) => chimes[k].forEach((n, i) => glock(t + i * 0.07, n, 0.85, k === 3 ? 1.8 : 1.1, k % 2 ? 0.35 : -0.35)));

    // Final hit: everything on the downbeat, then let it ring.
    const end = CUES.finalHit;
    kick(end, 1.1); crash(end, 1.2);
    strum(end, CHORDS.C, true, 1.3);
    bass(end, 36, 2.6, 1.1);
    pad(end, end + 2.4, [60, 64, 67, 72], 1.4);
    [84, 88, 91, 96, 100].forEach((n, i) => glock(end + 0.5 + i * 0.12, n, 0.6, 2));

    // Cue sound effects.
    pop(CUES.logoPop, 1.1);
    tape(CUES.labels);
    CUES.notePops.forEach((t) => pop(t));
    CUES.ownerTicks.forEach(tick);
    CUES.twangs.forEach(twang);
    CUES.whooshes.forEach(whoosh);
    stamp(CUES.stamp);
    CUES.shutters.forEach(shutter);
    for (let i = 0; i < CUES.typeText.length; i += 1) if (CUES.typeText[i] !== ' ') typeKey(CUES.typeStart + i * CUES.typeStep);
    pop(CUES.endPop, 1.1);

    return ctx.startRendering();
  }

  // Encode an AudioBuffer as a 16-bit WAV file (for anyone who wants the track on its own).
  function toWav(buffer) {
    const ch = buffer.numberOfChannels;
    const len = buffer.length * ch * 2;
    const view = new DataView(new ArrayBuffer(44 + len));
    const str = (o, s) => { for (let i = 0; i < s.length; i += 1) view.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); view.setUint32(4, 36 + len, true); str(8, 'WAVE'); str(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, ch, true);
    view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * ch * 2, true);
    view.setUint16(32, ch * 2, true); view.setUint16(34, 16, true); str(36, 'data'); view.setUint32(40, len, true);
    const data = [...Array(ch).keys()].map((c) => buffer.getChannelData(c));
    let o = 44;
    for (let i = 0; i < buffer.length; i += 1) {
      for (let c = 0; c < ch; c += 1) { view.setInt16(o, Math.max(-1, Math.min(1, data[c][i])) * 0x7fff, true); o += 2; }
    }
    return new Blob([view], { type: 'audio/wav' });
  }

  window.ThumbTaskMusic = { build, toWav, CUES, BPM, BEAT, BAR, LENGTH };
})();
