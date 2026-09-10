/* ============================================================
   music.js · 程序化背景音乐（WebAudio，无外部音频文件、无版权风险）
   供影集/短视频配乐使用，可直接接入 MediaRecorder 录制
   ============================================================ */
window.Music = (function () {
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const STYLES = [
    {
      id: 'warm', name: '温暖治愈', bpm: 76, wave: 'triangle', lead: 'sine', pattern: 'pad',
      chords: [[60, 64, 67, 72], [59, 62, 67, 71], [57, 60, 64, 69], [65, 69, 72, 76]],
      melody: [[0, 0, 1.5], [1.5, 4, 1], [2.5, 7, 1.5]], reverb: .28, gain: .1
    },
    {
      id: 'lovely', name: '可爱俏皮', bpm: 104, wave: 'sine', lead: 'triangle', pattern: 'pluck',
      chords: [[65, 69, 72, 76], [60, 64, 67, 72], [62, 67, 71, 74], [57, 60, 64, 69]],
      melody: [[0, 0, .5], [.5, 2, .5], [1, 4, .5], [1.5, 7, .5], [2, 9, 1], [3, 7, 1]], reverb: .18, gain: .1
    },
    {
      id: 'lively', name: '活泼明快', bpm: 118, wave: 'triangle', lead: 'square', pattern: 'arp',
      chords: [[60, 64, 67, 71], [65, 69, 72, 76], [62, 65, 69, 72], [67, 71, 74, 77]],
      melody: [[0, 7, .5], [.5, 9, .5], [1, 12, .5], [2, 9, .5], [2.5, 7, 1]], reverb: .14, gain: .085
    },
    {
      id: 'touching', name: '感人抒情', bpm: 66, wave: 'sine', lead: 'sine', pattern: 'pad',
      chords: [[57, 60, 64, 69], [53, 57, 60, 65], [60, 64, 67, 72], [55, 59, 62, 67]],
      melody: [[0, 12, 2], [2, 9, 1], [3, 7, 1.5]], reverb: .36, gain: .11
    },
    {
      id: 'fresh', name: '清新自然', bpm: 92, wave: 'triangle', lead: 'sine', pattern: 'pluck',
      chords: [[62, 66, 69, 73], [57, 61, 64, 69], [59, 62, 66, 71], [64, 67, 71, 74]],
      melody: [[0, 0, .75], [1, 4, .75], [2, 7, .75], [3, 4, .75]], reverb: .22, gain: .095
    },
    {
      id: 'cinema', name: '电影感', bpm: 70, wave: 'sawtooth', lead: 'triangle', pattern: 'pad',
      chords: [[48, 55, 60, 64], [45, 52, 57, 60], [53, 60, 64, 69], [50, 57, 62, 65]],
      melody: [[0, 12, 2], [2, 16, 1], [3, 14, 1.5]], reverb: .42, gain: .085, lp: 1400
    },
    {
      id: 'retro', name: '复古怀旧', bpm: 88, wave: 'triangle', lead: 'sine', pattern: 'arp',
      chords: [[62, 65, 69, 72], [57, 60, 64, 67], [60, 64, 67, 71], [55, 59, 62, 66]],
      melody: [[0, 4, .75], [1, 7, .75], [2, 9, .75], [3, 4, .75]], reverb: .3, gain: .095, lp: 2200
    },
    {
      id: 'festive', name: '节日欢庆', bpm: 124, wave: 'triangle', lead: 'square', pattern: 'arp',
      chords: [[60, 64, 67, 72], [62, 65, 69, 72], [65, 69, 72, 76], [60, 67, 72, 76]],
      melody: [[0, 12, .5], [.5, 9, .5], [1, 7, .5], [1.5, 12, .5], [2, 16, 1]], reverb: .16, gain: .08
    }
  ];
  const byId = (id) => STYLES.find((s) => s.id === id) || STYLES[0];

  function makeReverb(ctx, amount) {
    const dur = 1.8, rate = ctx.sampleRate;
    const buf = ctx.createBuffer(2, Math.floor(rate * dur), rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6);
      }
    }
    const cv = ctx.createConvolver(); cv.buffer = buf;
    const wet = ctx.createGain(); wet.gain.value = amount;
    cv.connect(wet);
    return { input: cv, wet };
  }

  function playNote(ctx, out, midi, t, dur, wave, gain, lp) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave || 'sine';
    o.frequency.value = mtof(midi);
    let last = g;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; g.connect(f); last = f; }
    const a = Math.min(.12, dur * .3), r = Math.min(.5, dur * .5);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(.0001, gain * .35), t + dur * .6);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur + r);
    o.connect(g); last.connect(out);
    o.start(t); o.stop(t + dur + r + .05);
  }

  /* 建立音轨：返回 {ctx, dest, start, stop, duration}
     dest 为 MediaStreamAudioDestinationNode，可直接喂给 MediaRecorder */
  function build(styleId, duration, toSpeaker) {
    const style = byId(styleId);
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    const master = ctx.createGain(); master.gain.value = style.gain;
    const dest = ctx.createMediaStreamDestination();
    const verb = makeReverb(ctx, style.reverb);
    const bus = ctx.createGain(); bus.gain.value = 1;
    bus.connect(master); bus.connect(verb.input);
    master.connect(dest);
    verb.wet.connect(dest);
    if (toSpeaker !== false && false) { /* 默认不外放，由调用方决定 */ }
    let speakerGain = null;
    const dur = Math.max(3, duration || 15);
    return {
      ctx, dest, style, duration: dur,
      toSpeaker() { if (!speakerGain) { speakerGain = ctx.createGain(); speakerGain.gain.value = .9; dest.connect(speakerGain); speakerGain.connect(ctx.destination); } },
      start() {
        if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { } }
        const t0 = ctx.currentTime + .08;
        const beat = 60 / style.bpm, barLen = beat * 4;
        const bars = Math.ceil(dur / barLen) + 1;
        for (let b = 0; b < bars; b++) {
          const ch = style.chords[b % style.chords.length];
          const bt = t0 + b * barLen;
          ch.forEach((m, i) => playNote(ctx, bus, m - (i === 0 ? 12 : 0), bt, barLen * .96, style.wave, .5, style.lp));
          if (style.pattern === 'arp') {
            for (let s = 0; s < 8; s++) {
              const m = ch[s % ch.length] + (s >= 4 ? 12 : 0);
              playNote(ctx, bus, m, bt + s * beat / 2, beat * .42, style.lead, .28, style.lp);
            }
          } else if (style.pattern === 'pluck') {
            for (let s = 0; s < 4; s++) {
              playNote(ctx, bus, ch[(s + b) % ch.length] + 12, bt + s * beat, beat * .8, style.lead, .3, style.lp);
            }
          }
          if (style.melody) style.melody.forEach(([off, m, len]) => {
            playNote(ctx, bus, ch[0] + 12 + m, bt + off * beat, len * beat, 'sine', .34, style.lp);
          });
        }
      },
      stop() { try { ctx.close(); } catch (e) { } }
    };
  }

  /* 试听 */
  function preview(styleId, seconds) {
    const t = build(styleId, seconds || 8);
    t.toSpeaker();
    if (t.ctx.state === 'suspended') t.ctx.resume();
    t.start();
    setTimeout(() => t.stop(), (seconds || 8) * 1000 + 800);
    return t;
  }

  return { STYLES, build, preview, byId };
})();
