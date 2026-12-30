// Музыка и звуки: всё синтезируется на лету, звуковых файлов нет
const SND = (() => {
  const LS = 'raskraska-sound', opt = { music: true, sfx: true, tune: 0 };
  try { Object.assign(opt, JSON.parse(localStorage.getItem(LS))); } catch {}
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(opt)); } catch {} };
  let ac, out, mus, sfx, wet, noise, brushG, brushF, timer;
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => s === '.' ? 0 : NOTE[s[0]] + (s[1] === 'b' ? -1 : 0) + 12 * (+s.slice(-1) + 1);

  /* ---------- Тракт ---------- */
  const build = ctx => {
    ac = ctx; out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ac.destination);
    mus = ac.createGain(); mus.gain.value = opt.music ? .8 : 0; mus.connect(out);
    sfx = ac.createGain(); sfx.gain.value = opt.sfx ? 1.4 : 0; sfx.connect(out);
    const n = ac.sampleRate, ir = ac.createBuffer(2, n * 1.8, n);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
    const rv = ac.createConvolver(); rv.buffer = ir; wet = ac.createGain(); wet.gain.value = .22; wet.connect(rv); rv.connect(mus);
    noise = ac.createBuffer(1, n * 2, n); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true; brushF = ac.createBiquadFilter(); brushF.type = 'bandpass'; brushG = ac.createGain(); brushG.gain.value = 0; src.connect(brushF).connect(brushG).connect(sfx); src.start();
  };
  // Один тон: частота, начало, длительность, громкость
  const tone = (f, t, len, v, { type = 'sine', to = 0, at = .004, bus = sfx, send = 0, lp = 0 } = {}) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + at + len);
    let q = o; if (lp) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; o.connect(b); q = b; }
    q.connect(g); g.connect(bus); if (send) g.connect(wet); o.start(t); o.stop(t + at + len + .05);
  };
  const hiss = (t, len, v, f0, f1 = f0, q = 1, type = 'bandpass') => {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .2); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(sfx); s.start(t, Math.random()); s.stop(t + len + .02);
  };

  /* ---------- Инструменты музыки ---------- */
  const M = { bus: null };
  const marimba = (m, t, v) => { tone(hz(m), t, .55, v, { bus: mus, send: 1 }); tone(hz(m) * 3.93, t, .09, v * .22, { bus: mus }); };
  const box = (m, t, v) => { tone(hz(m), t, 1.3, v * .8, { bus: mus, send: 1 }); tone(hz(m) * 2, t, .7, v * .25, { bus: mus, send: 1 }); tone(hz(m) * 5.4, t, .12, v * .08, { bus: mus }); };
  const bass = (m, t, v) => tone(hz(m), t, .5, v, { type: 'triangle', bus: mus, lp: 500, at: .012 });
  const pad = (m, t, len, v) => { for (const d of [.997, 1.003]) { const o = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = hz(m) * d; b.type = 'lowpass'; b.frequency.value = 900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .35); g.gain.linearRampToValueAtTime(0, t + len * 1.15); o.connect(b).connect(g); g.connect(mus); g.connect(wet); o.start(t); o.stop(t + len * 1.2); } };
  const CH = { C: [48, 64, 67, 72], Am: [45, 60, 64, 69], F: [41, 60, 65, 69], G: [43, 59, 62, 67], Em: [40, 59, 64, 67], Dm: [50, 62, 65, 69], Bb: [46, 58, 62, 65], Gm: [43, 58, 62, 67], D: [38, 57, 62, 66] };

  /* ---------- Мелодии ---------- */
  const TUNES = [
    { name: 'Прогулка', bpm: 100, n: 8, lead: marimba, ch: 'C Am F G C Am F G F G Em Am F G C C', mel: `E5 . G5 . E5 D5 C5 . C5 . E5 . D5 C5 A4 . A4 . C5 . F5 E5 C5 . D5 . B4 . G4 . . .
      E5 . G5 . A5 G5 E5 . C5 . E5 . A5 . G5 . F5 E5 D5 . C5 . A4 . B4 . D5 . G5 . . . A5 . F5 . C5 . F5 . B5 . G5 . D5 . G5 . G5 . E5 . B4 . E5 . A5 . E5 . C5 . . .
      A5 G5 F5 . A4 . C5 . B4 . D5 . F5 . D5 . E5 . D5 . C5 . . . . . . . . . . .` },
    { name: 'Шкатулка', bpm: 88, n: 6, lead: box, ch: 'F C Dm Bb F C Bb C Dm Am Bb F Gm C F F', mel: `A4 . C5 . F5 . E5 . . . G5 . F5 . D5 . A4 . Bb4 . . . D5 . C5 . F5 . A5 . G5 . E5 . C5 . D5 . F5 . Bb5 . G5 . . . . .
      A5 . F5 . D5 . C5 . E5 . A5 . Bb5 . A5 . G5 . A5 . F5 . C5 . D5 . G5 . Bb5 . A5 . G5 . E5 . F5 . . . . . . . . . . .` },
    { name: 'Облака', bpm: 68, n: 8, lead: box, ch: 'G D Em C G D C D', mel: '' },
  ].map(t => ({ ...t, ch: t.ch.split(' '), mel: t.mel.trim().split(/\s+/).filter(Boolean).map(midi) }));
  const PENTA = [67, 69, 71, 74, 76, 79, 81, 83];
  let pos = 0, next = 0, walk = 3;
  // Восьмая доля: мелодия, перебор, бас и мягкий фон. Каждый следующий круг звучит чуть иначе
  const beat = (tn, i, t) => {
    const e = 30 / tn.bpm, bar = Math.floor(i / tn.n), k = i % tn.n, pass = Math.floor(bar / tn.ch.length) % 4, c = CH[tn.ch[bar % tn.ch.length]], sw = k % 2 ? e * .12 : 0; t += sw;
    if (k === 0) { for (const m of c.slice(1)) pad(m, t, e * tn.n, tn.mel.length ? .014 : .03); bass(c[0], t, .2); }
    if (tn.mel.length) {
      const m = tn.mel[i % tn.mel.length], v = k ? .15 : .19;
      if (m && pass !== 2) tn.lead(m, t, v); if (m && pass === 1) box(m + 12, t, .04); if (m && pass === 3 && k % 4 === 0) marimba(m - 12, t, .1);
      if (pass === 2 && k % 2 === 0) box(c[1 + (k / 2 + bar) % 3] + 12, t, .11);
      if (tn.n === 8 ? k === 4 : k === 2 || k === 4) bass(tn.n === 8 ? c[0] + 7 : c[1], t, .1);
      if (k % 2) marimba(c[1 + (k >> 1) % 3], t, .045);
    } else {
      if (k % 2 === 0 || Math.random() < .25) if (Math.random() < .62) { walk = Math.max(0, Math.min(7, walk + Math.floor(Math.random() * 5) - 2)); box(PENTA[walk], t, .1); }
      if (k === 4) box(c[1 + bar % 3], t, .06);
    }
  };
  const run = upto => { const tn = TUNES[opt.tune] || TUNES[0]; while (next < upto) { if (next < ac.currentTime - .3) next = ac.currentTime + .05; beat(tn, pos++, next); next += 30 / tn.bpm; } };
  const play = () => { if (!ac || !opt.music || timer) return; next = ac.currentTime + .15; timer = setInterval(() => { if (ac.state === 'running') run(ac.currentTime + .5); }, 120); };
  const stop = () => { clearInterval(timer); timer = 0; };

  // Браузер разрешает звук только после касания
  const wake = () => { try { if (!ac) build(new (window.AudioContext || window.webkitAudioContext)()); if (ac.state !== 'running') ac.resume(); play(); } catch {} };
  for (const n of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(n, wake, true);
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { stop(); ac.suspend(); } else { ac.resume(); play(); } });

  /* ---------- Звуки действий ---------- */
  const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86];
  const FX = {
    tap: t => tone(520, t, .09, .25, { to: 780 }),
    tool: (t, i = 0) => { hiss(t, .06, .25, 2600, 2600, 2); tone(hz(SCALE[i % 12]), t, .16, .22, { type: 'triangle' }); },
    color: (t, i = 0) => { tone(hz(SCALE[i % 12] + (i > 11 ? 5 : 0)), t, .22, .26); tone(hz(SCALE[i % 12] + 12), t, .1, .07); },
    size: (t, i = 0) => tone(620 - i * 170, t, .13, .3, { to: 820 - i * 190 }),
    fill: t => { tone(210, t, .16, .4, { to: 640 }); tone(330, t + .08, .14, .25, { to: 900 }); hiss(t, .28, .2, 500, 2600, .8); },
    undo: t => { hiss(t, .18, .22, 2800, 600); tone(660, t, .14, .14, { to: 330 }); },
    redo: t => { hiss(t, .18, .22, 600, 2800); tone(330, t, .14, .14, { to: 660 }); },
    clear: t => { for (let i = 0; i < 9; i++) hiss(t + i * .035 + Math.random() * .02, .05, .3, 1400 + Math.random() * 3000, 1200, 1.2); tone(300, t + .1, .35, .15, { to: 90 }); },
    open: t => { hiss(t, .3, .2, 500, 3500, .7); [67, 72, 76].forEach((m, i) => tone(hz(m), t + .05 + i * .06, .3, .16)); },
    back: t => { hiss(t, .25, .16, 3000, 500, .7); [72, 67].forEach((m, i) => tone(hz(m), t + i * .07, .2, .15)); },
    cat: (t, i = 0) => [0, 4].forEach((d, j) => tone(hz([60, 62, 64, 65, 67, 69, 71, 72][i % 8] + d), t + j * .05, .2, .18, { type: 'triangle' })),
    on: t => [72, 79].forEach((m, i) => tone(hz(m), t + i * .07, .16, .2)), off: t => [72, 65].forEach((m, i) => tone(hz(m), t + i * .07, .16, .2)),
    star: t => { const m = SCALE[5 + Math.floor(Math.random() * 7)]; tone(hz(m), t, .3, .13); tone(hz(m) * 2, t, .15, .04); },
    done: t => { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => { tone(hz(m), t + i * .085, .5, .2, { type: 'triangle' }); tone(hz(m + 12), t + i * .085, .35, .06); }); [72, 76, 79].forEach(m => tone(hz(m), t + .72, 1.1, .13, { type: 'triangle' })); for (let i = 0; i < 12; i++) tone(hz(84 + [0, 4, 7, 12][i % 4]), t + .8 + i * .07, .2, .03); },
  };
  const last = {};
  const fx = (name, i) => { if (!ac || !opt.sfx || ac.state !== 'running') return; const t = ac.currentTime; if (t - (last[name] ?? -1) < .04) return; last[name] = t; FX[name](t + .005, i); };
  // Шорох кисти: частота и громкость зависят от инструмента и скорости
  const BRUSH = { pen: [1500, .9, .1], wax: [900, .7, .3], lead: [3200, .8, .2], water: [480, .6, .24], spray: [5200, .5, .24], glit: [4200, 3, .16], dots: [1500, .9, .1], love: [1500, .9, .1], rain: [1900, 1.4, .13], star: [2500, 1, .03], rub: [700, 1.1, .3] };
  const brush = (tool, speed) => {
    if (!ac || !opt.sfx || !BRUSH[tool]) return; const [f, q, v] = BRUSH[tool], t = ac.currentTime, s = Math.min(1, speed);
    brushF.frequency.setTargetAtTime(f * (.8 + s * .5), t, .03); brushF.Q.value = q; brushG.gain.cancelScheduledValues(t); brushG.gain.setTargetAtTime(v * (tool === 'spray' ? 1 : s), t, .02); brushG.gain.setTargetAtTime(0, t + .07, .04);
    if ((tool === 'star' || tool === 'glit') && s > .1 && t - (last.tw || 0) > .13) { last.tw = t; FX.star(t); }
  };
  const set = (k, v) => { opt[k] = v; save(); if (!ac) return; const t = ac.currentTime;
    if (k === 'music') { mus.gain.setTargetAtTime(v ? .8 : 0, t, .08); v ? play() : stop(); }
    if (k === 'sfx') sfx.gain.setTargetAtTime(v ? 1.4 : 0, t, .02);
    if (k === 'tune') { pos = 0; next = t + .5; } };
  // Для проверки: сыграть в файл без колонок
  const render = async (fn, sec) => { const keep = [ac, out, mus, sfx, wet, noise, brushG, brushF]; const o = new OfflineAudioContext(2, 44100 * sec, 44100); build(o); fn({ FX, beat, TUNES }); const b = await o.startRendering(); [ac, out, mus, sfx, wet, noise, brushG, brushF] = keep; return b; };
  return { opt, set, fx, brush, tunes: TUNES.map(t => t.name), render, state: () => [ac?.state, pos, !!timer] };
})();
