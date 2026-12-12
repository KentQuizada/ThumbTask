/* ThumbTask ad music: an original future-funk track at 120 BPM in C major (F - G - Em - Am).
   It opens in a dark room (vinyl crackle, a pull cord, a flickering bulb), builds under the title,
   drops when the board appears, drops again for the end card, and stops when the lamp clicks off.
   Everything is synthesised with the Web Audio API (no audio files, nothing licensed), and every sound
   effect sits on the beat grid the picture uses. window.ThumbTaskMusic.build() renders it offline and
   resolves with an AudioBuffer. */
(function () {
  'use strict';
  const BPM = 120;
  const BEAT = 60 / BPM; // 0.5 s
  const BAR = BEAT * 4; // 2 s
  const LENGTH = 34; // seconds of audio; the picture ends at 33 s
  const RATE = 44100;

  // The moments the picture is built around (seconds). index.html reads these too.
  const CUES = {
    cordClick: 1, // the lamp cord is pulled in the dark
    flicker: [1.05, 1.12, 1.2, 1.29, 1.36, 1.44], // the bulb catches
    lampOn: 1.5,
    tagPin: 3, // the tack lands on the ThumbTask tag
    words: [4, 4.5, 5], // "Pin it." "Tie it." "Finish it."
    drop: 6, // lights up: the board
    labels: [6, 6.125, 6.25], // column labels slap down
    notePops: [6.5, 6.75, 7, 7.25, 7.5], // sticky notes pinned on sixteenths
    ownerTicks: [8, 8.25, 8.5, 8.75, 9], // owner photos stick on
    twangs: [10, 11], // red strings pulled tight
    drag: [11.75, 12.5], // a note is dragged to Done
    stamp: 13, // DONE
    seasons: [14, 15, 16, 17], // spring, summer, autumn, winter
    shutters: [18, 18.5, 19], // feature screens
    lampFeature: 20, // the cord again: desk lamp mode
    typeStart: 21.1, typeStep: 0.04, typeText: '$ docker compose up',
    devTitle: 22, // DEVELOPED BY
    devPops: [22.5, 23, 23.5], // Kent, Cedric, Melykris
    endPin: 26, // second drop: the end card
    endWords: [26.5, 27, 27.5],
    endRow: 28,
    credits: 28.5,
    finalHit: 30,
    lampOff: 31.5, // the cord one last time: lights out
    whips: [5.75, 13.75, 17.75, 21.75, 25.75], // each swell peaks a quarter second later, on the cut
  };

  // One chord per two-second bar.
  const CHORDS = {
    F: { bass: 41, notes: [53, 57, 60, 64] }, // Fmaj7
    G: { bass: 43, notes: [55, 59, 62, 67] },
    Em: { bass: 40, notes: [52, 55, 59, 62] }, // Em7
    Am: { bass: 45, notes: [57, 60, 64, 67] }, // Am7
    C: { bass: 36, notes: [48, 52, 55, 59, 62] }, // Cmaj9
  };
  const PROG = ['Am', 'F', 'G', 'F', 'G', 'Em', 'Am', 'F', 'G', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'];
  // The hook, on a sixteenth-note grid (0 = rest).
  const HOOK = {
    F: [72, 0, 0, 76, 0, 0, 77, 0, 76, 0, 72, 0, 0, 0, 0, 0],
    G: [74, 0, 0, 79, 0, 0, 81, 0, 79, 0, 74, 0, 0, 0, 71, 0],
    Em: [71, 0, 0, 76, 0, 0, 79, 0, 76, 0, 74, 0, 0, 0, 0, 0],
    Am: [72, 0, 0, 76, 0, 0, 79, 0, 81, 0, 0, 0, 84, 0, 0, 0],
  };
  const GROOVE = new Set([3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14]); // full beat
  const HOOK_BARS = new Set([3, 4, 5, 6, 9, 10, 11, 13, 14]);

  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  function build() {
    const ctx = new OfflineAudioContext(2, RATE * LENGTH, RATE);
    const rnd = seeded(2026);

    // ---- Mix: sfx -> master; music -> duck (sidechain) -> lowpass (dark-room filter) -> master -> compressor ----
    const master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    master.connect(comp).connect(ctx.destination);
    master.gain.setValueAtTime(0.9, 0);
    master.gain.setValueAtTime(0.9, 32.4);
    master.gain.linearRampToValueAtTime(0, 33.4);

    const musicLP = ctx.createBiquadFilter();
    musicLP.type = 'lowpass'; musicLP.Q.value = 0.9;
    const music = ctx.createGain();
    music.connect(musicLP).connect(master);
    const duck = ctx.createGain(); // chords, pads and bass pump against the kick
    duck.connect(music);
    // The dark-room filter: muffled until the drop, muffled again for desk-lamp mode.
    const lp = musicLP.frequency;
    lp.setValueAtTime(420, 0);
    lp.setValueAtTime(420, 2);
    lp.exponentialRampToValueAtTime(900, 4);
    lp.exponentialRampToValueAtTime(5200, 5.9);
    lp.setValueAtTime(18000, CUES.drop);
    lp.setValueAtTime(18000, CUES.lampFeature);
    lp.exponentialRampToValueAtTime(600, CUES.lampFeature + 0.12);
    lp.setValueAtTime(600, CUES.lampFeature + 0.9);
    lp.exponentialRampToValueAtTime(18000, CUES.lampFeature + 1);
    lp.setValueAtTime(18000, 24);
    lp.exponentialRampToValueAtTime(2400, 25.6);
    lp.setValueAtTime(18000, CUES.endPin);
    // Lights out: the music is cut with the click, only its echo is left.
    music.gain.setValueAtTime(1, 0);
    music.gain.setValueAtTime(1, CUES.lampOff + 0.02);
    music.gain.linearRampToValueAtTime(0, CUES.lampOff + 0.12);

    const verb = ctx.createConvolver();
    const ir = ctx.createBuffer(2, RATE * 2.6, RATE);
    for (let ch = 0; ch < 2; ch += 1) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < d.length; i += 1) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    }
    verb.buffer = ir;
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.32;
    verb.connect(verbOut).connect(master);

    // A dotted-eighth echo for the lead, bouncing left and right.
    const echoIn = ctx.createGain();
    const dl = ctx.createDelay(1); const dr = ctx.createDelay(1);
    dl.delayTime.value = BEAT * 0.75; dr.delayTime.value = BEAT * 0.75;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3200;
    const pl = ctx.createStereoPanner(); pl.pan.value = -0.6;
    const pr = ctx.createStereoPanner(); pr.pan.value = 0.6;
    echoIn.connect(dl); dl.connect(pl).connect(music); dl.connect(dr); dr.connect(pr).connect(music); dr.connect(tone).connect(fb).connect(dl);

    const noise = ctx.createBuffer(1, RATE * 2, RATE);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i += 1) nd[i] = rnd() * 2 - 1;

    // A voice: gain -> pan -> destination, with optional reverb and echo sends.
    const voice = (dest = master, pan = 0, send = 0, echo = 0) => {
      const g = ctx.createGain();
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(dest);
      if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(verb); }
      if (echo) { const s = ctx.createGain(); s.gain.value = echo; g.connect(s).connect(echoIn); }
      return g;
    };
    const env = (param, t, peak, attack, decay) => {
      param.setValueAtTime(0.0001, t);
      param.exponentialRampToValueAtTime(peak, t + attack);
      param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    };
    const noiseHit = (t, dur, type, freq, q, peak, opt = {}) => {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = voice(opt.dest || master, opt.pan || 0, opt.send || 0);
      env(g.gain, t, peak, opt.attack || 0.001, dur);
      src.connect(f).connect(g);
      src.start(t, rnd() * 1.5);
      src.stop(t + (opt.attack || 0.001) + dur + 0.05);
      return f;
    };
    const osc = (t, type, freq, peak, attack, decay, opt = {}) => {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      const g = voice(opt.dest || master, opt.pan || 0, opt.send || 0, opt.echo || 0);
      env(g.gain, t, peak, attack, decay);
      o.connect(g);
      o.start(t); o.stop(t + attack + decay + 0.05);
      return o;
    };

    // ---- Drums (on the music bus, so the dark-room filter muffles them too) ----
    const M = { dest: music };
    const kicks = [];
    const kick = (t, v = 1, duckIt = true) => {
      const o = osc(t, 'sine', 170, 1 * v, 0.002, 0.42, M);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
      noiseHit(t, 0.01, 'highpass', 2500, 0.7, 0.22 * v, M);
      if (duckIt) kicks.push(t);
    };
    const clap = (t, v = 1) => {
      [0, 0.01, 0.021].forEach((d) => noiseHit(t + d, 0.011, 'bandpass', 1500, 0.9, 0.55 * v, { dest: music, send: 0.2 }));
      noiseHit(t + 0.03, 0.17, 'bandpass', 1250, 0.8, 0.45 * v, { dest: music, send: 0.4 });
    };
    const snare = (t, v = 1) => {
      noiseHit(t, 0.14, 'bandpass', 2000, 0.7, 0.5 * v, { dest: music, send: 0.25 });
      osc(t, 'triangle', 200, 0.28 * v, 0.001, 0.07, M);
    };
    const hat = (t, v = 1, open = false) => noiseHit(t, open ? 0.22 : 0.04, 'highpass', 8000, 0.6, (open ? 0.2 : 0.15) * v, { dest: music, pan: open ? -0.2 : 0.25 });
    const crash = (t, v = 1) => noiseHit(t, 2, 'highpass', 4800, 0.5, 0.26 * v, { dest: music, send: 0.5 });
    // A long low boom for the big moments.
    const boom = (t, v = 1) => {
      const o = osc(t, 'sine', 90, 1.1 * v, 0.003, 1.3, { send: 0.3 });
      o.frequency.exponentialRampToValueAtTime(30, t + 0.9);
      noiseHit(t, 0.5, 'lowpass', 600, 0.7, 0.5 * v, { send: 0.5 });
    };

    // ---- Instruments ----
    // Supersaw chord, through the duck bus so it pumps.
    const chord = (t0, dur, notes, v = 1, cutoff = 2600, dest = duck) => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.7;
      const g = voice(dest, 0, 0.25);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.05 * v, t0 + 0.02);
      g.gain.setValueAtTime(0.05 * v, t0 + dur - 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.25);
      f.connect(g);
      notes.forEach((n, i) => {
        [-14, 0, 14].forEach((c, k) => {
          const o = ctx.createOscillator();
          o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = c + (i - 1.5) * 1.5;
          const pg = ctx.createStereoPanner(); pg.pan.value = (k - 1) * 0.55;
          o.connect(pg).connect(f); o.start(t0); o.stop(t0 + dur + 0.3);
        });
      });
    };
    // A soft pad for the dark intro and the end.
    const pad = (t0, t1, notes, v = 1) => {
      notes.forEach((n, i) => {
        const g = voice(duck, i % 2 ? 0.4 : -0.4, 0.5);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.03 * v, t0 + 0.8);
        g.gain.setValueAtTime(0.03 * v, t1);
        g.gain.exponentialRampToValueAtTime(0.0001, t1 + 1.2);
        [-9, 9].forEach((c) => {
          const o = ctx.createOscillator();
          o.type = 'triangle'; o.frequency.value = midi(n); o.detune.value = c;
          o.connect(g); o.start(t0); o.stop(t1 + 1.3);
        });
      });
    };
    // Funky octave bass: a plucky saw over a sine sub.
    const bass = (t, n, dur, v = 1) => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 4;
      f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(320, t + 0.15);
      const g = voice(duck);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.34 * v, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.16 * v, t + 0.1);
      g.gain.setValueAtTime(0.16 * v, t + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
      f.connect(g);
      const saw = ctx.createOscillator(); saw.type = 'sawtooth'; saw.frequency.value = midi(n); saw.connect(f);
      const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = midi(n - 12);
      const sg = ctx.createGain(); sg.gain.value = 1.6; sub.connect(sg).connect(g);
      [saw, sub].forEach((o) => { o.start(t); o.stop(t + dur + 0.08); });
    };
    // The lead: two detuned squares with a snappy filter, into the echo.
    const lead = (t, n, v = 1, len = 0.22) => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 3;
      f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(1100, t + 0.18);
      const g = voice(music, 0.05, 0.2, 0.55);
      env(g.gain, t, 0.08 * v, 0.004, len);
      f.connect(g);
      [-7, 7].forEach((c) => {
        const o = ctx.createOscillator();
        o.type = 'square'; o.frequency.value = midi(n); o.detune.value = c;
        o.connect(f); o.start(t); o.stop(t + len + 0.05);
      });
    };
    // Glass chime for the seasons and the credits.
    const chime = (t, n, v = 1, len = 1.4, pan = 0) => {
      [[1, 1, len], [2.76, 0.3, len * 0.3], [5.4, 0.1, len * 0.12]].forEach(([r, a, d]) => osc(t, 'sine', midi(n) * r, 0.18 * v * a, 0.002, d, { dest: music, pan, send: 0.5, echo: 0.2 }));
    };
    const stab = (t, name, v = 1) => chord(t, 0.22, CHORDS[name].notes.map((n) => n + 12), 1.6 * v, 5000, music); // not ducked: it lands with the kick

    // ---- Sound effects ----
    const pop = (t, v = 1) => {
      const o = osc(t, 'sine', 1200, 0.42 * v, 0.002, 0.08, { send: 0.15 });
      o.frequency.exponentialRampToValueAtTime(420, t + 0.07);
      osc(t, 'sine', 160, 0.3 * v, 0.002, 0.07);
      noiseHit(t, 0.014, 'highpass', 3500, 0.7, 0.18 * v);
    };
    const tick = (t) => { osc(t, 'sine', 2000, 0.13, 0.001, 0.04, { pan: 0.2, send: 0.2 }); noiseHit(t, 0.01, 'highpass', 5000, 0.7, 0.08); };
    const tape = (t) => { const f = noiseHit(t, 0.13, 'bandpass', 2600, 1.5, 0.2, { attack: 0.01, pan: -0.1 }); f.frequency.exponentialRampToValueAtTime(900, t + 0.14); };
    const twang = (t) => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 6;
      f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.7);
      const g = voice(master, 0, 0.3);
      env(g.gain, t, 0.26, 0.003, 0.9);
      f.connect(g);
      const lfo = ctx.createOscillator(); const depth = ctx.createGain();
      lfo.frequency.value = 7; depth.gain.setValueAtTime(25, t); depth.gain.exponentialRampToValueAtTime(1, t + 0.9);
      lfo.connect(depth); lfo.start(t); lfo.stop(t + 1.1);
      [0, 7].forEach((c) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(midi(43) * 0.94, t); o.frequency.exponentialRampToValueAtTime(midi(43), t + 0.06);
        o.detune.value = c; depth.connect(o.detune);
        o.connect(f); o.start(t); o.stop(t + 1.1);
      });
    };
    // A rush of air that peaks a quarter second later, on the cut.
    const whip = (t) => {
      const src = ctx.createBufferSource(); src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 1;
      f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(5200, t + 0.25); f.frequency.exponentialRampToValueAtTime(1200, t + 0.5);
      const g = voice(master, 0, 0.2);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.36, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      src.connect(f).connect(g); src.start(t, 0.3); src.stop(t + 0.6);
    };
    const stamp = (t) => {
      const o = osc(t, 'sine', 120, 1, 0.002, 0.35);
      o.frequency.exponentialRampToValueAtTime(36, t + 0.22);
      noiseHit(t, 0.12, 'lowpass', 1500, 0.7, 0.55);
      crash(t, 0.9);
    };
    const shutter = (t) => {
      noiseHit(t, 0.02, 'highpass', 2500, 0.8, 0.34, { pan: 0.1 });
      noiseHit(t + 0.065, 0.03, 'highpass', 2000, 0.8, 0.3, { pan: 0.1 });
      osc(t + 0.01, 'square', 2300, 0.024, 0.001, 0.05, { pan: 0.1 });
    };
    const typeKey = (t) => { noiseHit(t, 0.02, 'bandpass', 3200, 1.4, 0.18, { pan: 0.15 }); osc(t, 'sine', 1700, 0.05, 0.001, 0.015); };
    const riser = (t0, t1, v = 1) => {
      const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 1.3;
      f.frequency.setValueAtTime(260, t0); f.frequency.exponentialRampToValueAtTime(7000, t1);
      const g = voice(master, 0, 0.3);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.2 * v, t1 - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.03);
      src.connect(f).connect(g); src.start(t0); src.stop(t1 + 0.1);
      // and a saw that climbs an octave and a half
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(110, t0); o.frequency.exponentialRampToValueAtTime(660, t1);
      const og = voice(master, 0, 0.3);
      og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.045 * v, t1 - 0.03); og.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.02);
      const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 2400;
      o.connect(of).connect(og); o.start(t0); o.stop(t1 + 0.05);
    };
    // The lamp: a pull cord (down, then the bead swinging back), and a bulb that buzzes as it catches.
    const cord = (t) => {
      noiseHit(t, 0.025, 'highpass', 1800, 0.9, 0.5);
      osc(t, 'sine', 320, 0.35, 0.001, 0.05);
      noiseHit(t + 0.11, 0.02, 'highpass', 2600, 0.9, 0.3);
      osc(t + 0.11, 'sine', 520, 0.18, 0.001, 0.04);
      noiseHit(t + 0.2, 0.012, 'bandpass', 4000, 2, 0.08, { send: 0.4 });
    };
    const buzz = (t, dur, v = 1) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 100;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.5;
      const g = voice(master, 0.3, 0.2);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * v, t + 0.005); g.gain.setValueAtTime(0.09 * v, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.01);
      o.connect(f).connect(g); o.start(t); o.stop(t + dur + 0.03);
      noiseHit(t, 0.008, 'highpass', 3000, 0.7, 0.12 * v, { pan: 0.3 });
    };
    // Old-record crackle for the dark room.
    const crackle = (t0, t1, v = 1) => {
      const len = Math.round((t1 - t0) * RATE);
      const buf = ctx.createBuffer(1, len, RATE);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        d[i] = (rnd() * 2 - 1) * 0.012;
        if (rnd() < 0.0007) { const a = (0.2 + rnd() * 0.8) * (rnd() < 0.5 ? -1 : 1); for (let k = 0; k < 24 && i + k < len; k += 1) d[i + k] += a * Math.exp(-k / 4); }
      }
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.5;
      const g = voice(master, 0, 0.1);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5 * v, t0 + 0.3);
      g.gain.setValueAtTime(0.5 * v, t1 - 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t1);
      src.connect(f).connect(g); src.start(t0);
    };

    // ---- The arrangement ----
    PROG.forEach((name, bar) => {
      const t0 = bar * BAR;
      const c = CHORDS[name];
      const s = (i) => t0 + i * (BEAT / 4); // sixteenth i of this bar
      // Dark room: a low pad, and a heartbeat kick once the lamp is on.
      if (bar <= 2) {
        pad(t0, t0 + BAR, c.notes, bar === 0 ? 1.2 : 1.6);
        if (bar >= 1) { kick(t0, 0.7, false); kick(t0 + 3 * BEAT, 0.5, false); }
      }
      if (bar === 2) {
        // Three hits for "Pin it. Tie it. Finish it.", a snare roll and a riser into the drop.
        CUES.words.forEach((t, i) => { kick(t, 1); clap(t, 0.8); stab(t, ['G', 'G', 'Em'][i], 1); });
        for (let i = 0; i < 8; i += 1) snare(CUES.words[2] + 0.5 + i * BEAT / 8 - 0.5 * BEAT, 0.25 + i * 0.07);
        riser(4, CUES.drop - 0.12);
      }
      if (GROOVE.has(bar)) {
        const soft = bar === 7 || bar === 8; // the seasons: let the chimes through
        for (let b = 0; b < 4; b += 1) kick(t0 + b * BEAT, b === 0 ? 1 : 0.92);
        clap(t0 + BEAT, soft ? 0.7 : 1); clap(t0 + 3 * BEAT, soft ? 0.7 : 1);
        for (let i = 0; i < 16; i += 1) {
          if (i % 4 === 2) hat(s(i), 1, true);
          else hat(s(i), i % 2 ? 0.45 : 0.8);
        }
        if (bar % 2 === 0) { hat(s(15), 0.5); hat(s(15) + BEAT / 8, 0.6); }
        chord(t0, BAR, c.notes, soft ? 0.75 : 1);
        // Octave bass on eighths with a little push into the next bar.
        [[0, 0], [2, 12], [4, 0], [6, 12], [8, 0], [10, 12], [12, 0], [14, 12]].forEach(([i, up]) => bass(s(i), c.bass + up, 0.2));
        bass(s(15), c.bass + 2, 0.08, 0.7);
      }
      if (HOOK_BARS.has(bar)) {
        const line = HOOK[name];
        const up = bar >= 13 ? 12 : 0;
        line.forEach((n, i) => { if (n) lead(s(i), n + up, i % 4 === 0 ? 1 : 0.8); });
      }
      // Bar 12 (24-26 s): the build into the second drop. Kicks double, a snare roll, the riser.
      if (bar === 12) {
        chord(t0, BAR, c.notes, 0.8, 1800);
        for (let i = 0; i < 6; i += 1) kick(t0 + i * BEAT / 2, 0.85);
        for (let i = 0; i < 16; i += 1) snare(t0 + BAR / 2 + i * BEAT / 8, 0.25 + i * 0.04);
        [0, 2, 4, 6, 8].forEach((i) => bass(s(i), c.bass, 0.2));
        riser(t0, CUES.endPin - 0.1, 1.2);
      }
    });

    // Drops, hits and the season chimes.
    [CUES.drop, CUES.endPin].forEach((t) => { boom(t); crash(t, 1.1); });
    boom(CUES.tagPin, 0.7);
    const chimes = [[84, 88, 91, 96], [86, 91, 95, 98], [88, 84, 79, 76], [96, 91, 88, 84, 100]];
    CUES.seasons.forEach((t, k) => chimes[k].forEach((n, i) => chime(t + i * 0.06, n, 0.8, k === 3 ? 2 : 1.2, k % 2 ? 0.4 : -0.4)));
    CUES.devPops.forEach((t, i) => { chime(t, [79, 83, 86][i], 0.9, 1.4, (i - 1) * 0.4); });
    chime(CUES.devTitle, 72, 0.6, 1.6);

    // The final hit: a Cmaj9 that rings until the lamp goes off.
    const end = CUES.finalHit;
    kick(end, 1.2, false); boom(end, 1); crash(end, 1.3);
    chord(end, 1.5, CHORDS.C.notes.map((n) => n + 12), 1.3, 4000, music);
    pad(end, CUES.lampOff, CHORDS.C.notes, 1.6);
    bass(end, 36, 1.4, 1.2);
    [84, 88, 91, 95, 98].forEach((n, i) => chime(end + 0.25 + i * 0.1, n, 0.55, 1.8, (i - 2) * 0.25));

    // Cue sound effects.
    crackle(0, 6.2, 1);
    crackle(CUES.lampOff, LENGTH, 0.8);
    cord(CUES.cordClick);
    CUES.flicker.forEach((t, i) => buzz(t, 0.03 + (i % 3) * 0.015, 0.6 + i * 0.08));
    buzz(CUES.lampOn, 0.05, 1);
    pop(CUES.tagPin, 1.2);
    CUES.labels.forEach(tape);
    CUES.notePops.forEach((t) => pop(t));
    CUES.ownerTicks.forEach(tick);
    CUES.twangs.forEach(twang);
    CUES.whips.forEach(whip);
    stamp(CUES.stamp);
    CUES.shutters.forEach(shutter);
    cord(CUES.lampFeature);
    for (let i = 0; i < CUES.typeText.length; i += 1) if (CUES.typeText[i] !== ' ') typeKey(CUES.typeStart + i * CUES.typeStep);
    pop(CUES.devTitle, 1); stamp(CUES.devTitle);
    CUES.devPops.forEach((t) => pop(t, 1.1));
    pop(CUES.endPin, 1.2);
    CUES.endWords.forEach((t) => pop(t, 0.8));
    tape(CUES.endRow);
    cord(CUES.lampOff);

    // Sidechain: duck the chords, pads and bass on every kick (events in time order).
    kicks.sort((a, b) => a - b);
    duck.gain.setValueAtTime(1, 0);
    kicks.forEach((t, i) => {
      const next = kicks[i + 1] === undefined ? Infinity : kicks[i + 1];
      duck.gain.setValueAtTime(1, t);
      duck.gain.linearRampToValueAtTime(0.18, t + 0.012);
      duck.gain.linearRampToValueAtTime(1, Math.min(t + 0.3, next - 0.002));
    });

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
