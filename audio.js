/* 소리: audio/ 폴더의 실제 녹음을 튼다. 장면 분위기(mood)에 따라 음악과 환경음을 서서히 바꾼다. */
const Sound = (() => {
  const DIR = 'audio/';
  // 분위기 → [음악, 음악 크기, 환경음, 환경음 크기]
  const MOODS = {
    title:  ['m_sanshin', .55, null, 0],
    deep:   ['m_dark', .5, 'a_sea', 0.09],
    stage:  ['m_still', .5, null, 0],
    street: ['m_sanshin2', .5, null, 0],
    dusk:   ['m_sanshin', .45, 'a_night', 0.14],
    rain:   ['m_sad', .4, 'a_rain', 0.23],
    forest: ['m_forest', .5, 'a_forest', 0.18],
    sea:    ['m_sanshin2', .45, null, 0],
    wind:   ['m_still', .45, 'a_wind', 0.23],
    feast:  ['m_feast', .55, null, 0],
    dread:  ['m_dark', .65, null, 0],
    still:  ['m_still', .5, null, 0],
    end:    ['m_sanshin', .6, null, 0],
  };
  const SFX = { shutter: 's_shutter', drum: 's_taiko', crash: 's_crash', engine: 's_engine', splash: 's_splash',
    bell: 's_bell', pick: 's_sanshin', choice: 's_sanshin', thud: 's_thud', cry: 's_scream' };

  // 아이폰은 소리 크기를 코드로 못 바꾼다. 그러면 환경음이 음악과 같은 크기로 겹치므로 환경음을 끈다.
  const fixedVol = (() => { const t = new Audio(); t.volume = .3; return t.volume !== .3; })();
  let vol = 0.7, muted = false, started = false, moodName = '';
  const chan = { music: null, amb: null };       // 지금 나는 소리
  const missing = new Set();

  function make(name, loop) {
    const a = new Audio(DIR + name + '.mp3');
    a.loop = loop; a.preload = 'auto'; a.volume = 0;
    a.addEventListener('error', () => missing.add(name));
    return a;
  }
  function fade(a, to, ms, done) {
    if (!a) return;
    clearInterval(a._f);
    const from = a.volume, t0 = performance.now();
    a._f = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k >= 1) { clearInterval(a._f); if (done) done(); }
    }, 50);
  }
  function swap(key, name, level) {
    const cur = chan[key];
    if (cur && cur._name === name) { cur._lv = level; fade(cur, muted ? 0 : level * vol, 1500); return; }
    if (cur) { cur._dead = true; fade(cur, 0, 1200, () => cur.pause()); setTimeout(() => cur.pause(), 1400); }
    chan[key] = null;
    if (!name || missing.has(name)) return;
    const a = make(name, true); a._name = name; a._lv = level;
    chan[key] = a;
    a.muted = muted || vol === 0;
    a.play().then(() => { if (chan[key] === a) fade(a, muted ? 0 : level * vol, 2200); else { clearInterval(a._f); a.pause(); } }).catch(() => {});
  }
  function apply() { ['music', 'amb'].forEach(k => { const a = chan[k]; if (a) { a.muted = muted || vol === 0; fade(a, muted ? 0 : a._lv * vol, 300); } }); }

  return {
    init() { started = true; if (moodName) { const n = moodName; moodName = ''; this.mood(n); } },
    mood(name) {
      if (!MOODS[name] || name === moodName) return;
      moodName = name;
      if (!started) return;
      const [m, mv, a, av] = MOODS[name];
      swap('music', m, mv); swap('amb', fixedVol ? null : a, av);
    },
    sfx(kind, level = .8) {
      if (!started || muted) return;
      if (kind === 'tick' || kind === 'card') return;
      const name = SFX[kind]; if (!name || missing.has(name)) return;
      const a = make(name, false); a.volume = Math.min(1, level * vol * (kind === 'choice' ? .5 : 1));
      a.play().catch(() => {});
    },
    setVol(v) { vol = v; apply(); },
    mute(m) { muted = m; apply(); },
    get muted() { return muted; }, get vol() { return vol; },
  };
})();
