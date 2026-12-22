/* 진행: story.js의 내용을 한 줄씩 화면에 올린다. */
(() => {
  const $ = id => document.getElementById(id);
  const app = $('app'), box = $('box'), textEl = $('text'), whoEl = $('who'), srcEl = $('src');
  const voiceEl = $('voice'), cardEl = $('card'), choiceEl = $('choice'), listenEl = $('listen');
  const overlay = $('overlay'), panel = $('overlayPanel');
  const SAVE = 'remember-me-vn-2';
  const ALL = [...CHAPTERS, { id: 'end', no: '맺는 글', title: '옮긴이의 말', beats: [
    ['bg', 'end', { fx: 'dust', mood: 'end', pan: 'in' }], ...ENDING.lines.map(l => [l[0], l[1], l[2], '옮긴이의 말']), ['final']] }];

  const S = Object.assign({ ch: 0, i: 0, flags: { stay: 0, ask: 0, away: 0 }, hubs: {}, took: {}, done: [], fs: 20, vol: .7, mute: false, memo: '', started: false },
    (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { return {}; } })());
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} };

  let mode = 'idle';        // text | voice | card | choice | listen | idle
  let bgName0 = false;
  let typing = null, auto = false, autoTimer = 0, log = [], labels = {}, bgOn = 'A', bgName = '';

  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const beats = () => ALL[S.ch].beats;
  const page = p => p ? `책 ${p - BOOK.pageOffset}쪽` : '';

  /* ── 화면 전환 ── */
  function screen(name) {
    app.dataset.screen = name;
    ['title', 'chapters', 'play'].forEach(n => $(n).hidden = n !== name);
    app.dataset.dim = name === 'chapters' ? '1' : '';
    app.scrollTop = 0; scrollTo(0, 0);
  }
  function setBg(name, o = {}) {
    if (name && name !== bgName) {
      bgName = name;
      const next = bgOn === 'A' ? $('bgB') : $('bgA'), cur = bgOn === 'A' ? $('bgA') : $('bgB');
      const first = !bgName0; bgName0 = true;
      next.className = 'bg'; next.style.transition = first ? 'none' : '';
      next.style.backgroundImage = `url("img/${name}.jpg")`;
      void next.offsetWidth;
      next.classList.add('on', 'pan-' + (o.pan || 'in'));
      cur.classList.remove('on');
      bgOn = bgOn === 'A' ? 'B' : 'A';
    }
    if (o.fx) FX.set(o.fx);
    if (o.mood) Sound.mood(o.mood);
  }
  function preload(from) {
    const b = beats();
    for (let k = from; k < Math.min(b.length, from + 14); k++) if (b[k][0] === 'bg') { new Image().src = `img/${b[k][1]}.jpg`; break; }
  }
  function effect(kind, sfx) {
    if (sfx) Sound.sfx(sfx);
    if (kind === 'shake') { const st = $('stage'); st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); }
    if (kind === 'flash' || kind === 'flashred') { const f = $('flash'); f.className = ''; void f.offsetWidth; f.className = 'go' + (kind === 'flashred' ? ' red' : ''); }
  }

  /* ── 글 올리기 ── */
  function typeText(raw, marked) {
    clearInterval(typing); typing = null;
    const parts = marked ? raw.split(/(\([^)]*\))/) : [raw];
    let html = '';
    parts.forEach(p => { if (!p) return;
      const isle = marked && p[0] === '(' ;
      for (const ch of p) html += ch === '\n' ? '<br>' : `<span class="c${isle ? ' isle' : ''}">${esc(ch)}</span>`; });
    textEl.innerHTML = html;
    const cs = textEl.querySelectorAll('.c'); let n = 0;
    box.classList.remove('ready');
    const finish = () => { clearInterval(typing); typing = null; cs.forEach(c => c.classList.add('on')); box.classList.add('ready'); queueAuto(raw.length); };
    typeText.finish = finish;
    typing = setInterval(() => { for (let k = 0; k < 4 && n < cs.length; k++) cs[n++].classList.add('on'); if (n >= cs.length) finish(); }, 22);
  }
  function queueAuto(len) { clearTimeout(autoTimer); if (auto && (mode === 'text' || mode === 'voice' || mode === 'card')) autoTimer = setTimeout(next, 1500 + len * 55); }
  function clearStage() {
    clearTimeout(autoTimer);
    voiceEl.hidden = cardEl.hidden = choiceEl.hidden = listenEl.hidden = true; if (typeof actEl !== 'undefined') actEl.hidden = true;
    box.classList.remove('hide', 'quote', 'said'); app.dataset.dim = '';
  }

  /* ── 한 줄 처리 ── */
  function run() {
    const b = beats();
    while (S.i < b.length) {
      const x = b[S.i], k = x[0];
      if (k === 'bg') { setBg(x[1], x[2]); S.i++; continue; }
      if (k === 'L') { S.i++; continue; }
      if (k === 'g') { S.i = labels[x[1]]; continue; }
      if (k === 'fx') { effect(x[1], x[2]); S.i++; continue; }
      if (k === 'hub') {
        const seen = S.hubs[x[1]] || [];
        const left = x[3].filter(o => !seen.includes(o[1]));
        const lim = (x[4] && x[4].pick) || x[3].length;
        if (!left.length || seen.length >= lim) { S.i++; continue; }
        const more = lim - seen.length;
        return showChoice(x[2], left.map(o => [o[0], o[1], {}]), o => { (S.hubs[x[1]] = S.hubs[x[1]] || []).push(o[1]); },
          lim < x[3].length ? `${x[3].length}개 가운데 ${more}개만 고를 수 있습니다` : (seen.length ? `남은 것 ${left.length}` : ''));
      }
      break;
    }
    save(); preload(S.i);
    $('prog').firstElementChild.style.width = (100 * S.i / b.length) + '%';
    const x = b[S.i]; if (!x) return;
    clearStage();
    const k = x[0];
    if (k === 't' || k === 'q' || k === 's') {
      mode = 'text';
      const who = k === 's' ? x[1] : '', txt = k === 's' ? x[2] : x[1], pg = k === 's' ? x[3] : x[2], lab = k === 'q' ? x[3] : '';
      whoEl.hidden = !who; whoEl.textContent = who;
      box.classList.toggle('quote', k === 'q'); box.classList.toggle('said', k === 's');
      const src = [lab, page(pg)].filter(Boolean).join(' · ');
      srcEl.hidden = true; srcEl.textContent = '';
      typeText(txt, k !== 't');
      log.push({ who, txt, q: k !== 't' });
    } else if (k === 'v') {
      mode = 'voice'; box.classList.add('hide'); app.dataset.dim = '1';
      const o = x[2] || {};
      voiceEl.className = o.soft ? 'soft' : ''; voiceEl.hidden = false;
      voiceEl.innerHTML = `<p>${esc(x[1]).replace(/\n/g, '<br>')}</p>`;
      if (o.sfx) Sound.sfx(o.sfx);
      if (!o.soft) effect('shake');
      log.push({ who: '', txt: x[1].replace(/\n/g, ' '), q: true });
      queueAuto(x[1].length + 20);
    } else if (k === 'i' || k === 'b') {
      mode = 'card'; box.classList.add('hide'); app.dataset.dim = '1';
      cardEl.hidden = false; cardEl.className = k === 'i' ? 'intro' : 'bridge'; cardEl.style.animation = 'none'; void cardEl.offsetWidth; cardEl.style.animation = '';
      cardEl.innerHTML = k === 'i' ? `<dl>${x[1].map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl><small>눌러서 계속</small>` : `<p>${esc(x[1])}</p>`;
      queueAuto(k === 'i' ? 160 : x[1].length + 20);
      if (k === 'b') { const at = S.i; setTimeout(() => { if (mode === 'card' && S.i === at && cardEl.className === 'bridge') next(); }, 1700); }   // 한 줄 안내는 누르지 않아도 넘어간다
    } else if (k === 'n') {
      mode = 'card'; box.classList.add('hide'); app.dataset.dim = '1';
      cardEl.className = '';
      cardEl.hidden = false; cardEl.style.animation = 'none'; void cardEl.offsetWidth; cardEl.style.animation = '';
      cardEl.innerHTML = `<h3>${esc(x[1])}</h3><p>${esc(x[2])}</p><small>눌러서 계속</small>`;
      queueAuto(x[2].length + 30);
    } else if (k === 'c') {
      showChoice(x[1], x[2], o => { for (const f in (o[2] || {})) S.flags[f] = (S.flags[f] || 0) + o[2][f]; });
    } else if (k === 'h') {
      showListen(x);
    } else if (k === 'tap') {
      showTap(x);
    } else if (k === 'follow') {
      showFollow(x);
    } else if (k === 'wipe') { showWipe(x);
    } else if (k === 'light') { showLight(x);
    } else if (k === 'tune') { showTune(x);
    } else if (k === 'string') { showString(x);
    } else if (k === 'end') {
      endChapter();
    } else if (k === 'final') {
      showFinal();
    }
  }
  function next() {
    if (mode === 'text' && typing) return typeText.finish();
    if (mode === 'text' || mode === 'voice' || mode === 'card') { S.i++; run(); }
  }

  /* ── 고르기 ── */
  function showChoice(q, opts, onPick, note) {
    mode = 'choice'; clearStage(); box.classList.add('hide'); app.dataset.dim = '1';
    choiceEl.hidden = false;
    choiceEl.innerHTML = `<p>${esc(q)}</p>` + opts.map((o, n) => `<button data-n="${n}">${esc(o[0])}</button>`).join('') + (note ? `<p class="fine" style="font-size:13px;margin-top:4px">${note}</p>` : '');
    Sound.sfx('choice');
    choiceEl.querySelectorAll('button').forEach(btn => btn.onclick = e => {
      e.stopPropagation();
      const o = opts[+btn.dataset.n]; onPick(o); Sound.sfx('pick');
      const id = ALL[S.ch].id; (S.took[id] = S.took[id] || []).includes(o[1]) || S.took[id].push(o[1]);
      log.push({ who: '고른 것', txt: o[0], q: false });
      S.i = labels[o[1]]; run();
    });
    const first = choiceEl.querySelector('button'); 
  }

  /* ── 누르고 있어야 들리는 대목 ── */
  function showListen(x) {
    mode = 'listen'; clearStage(); box.classList.add('hide'); app.dataset.dim = '1';
    listenEl.hidden = false;
    $('listenPrompt').textContent = x[1];
    const wrap = $('listenLines'); wrap.innerHTML = x[2].map(l => `<p>${esc(l)}</p>`).join('');
    const ps = wrap.querySelectorAll('p'), btn = $('listenBtn'), bar = btn.querySelector('i'), lab = btn.querySelector('span');
    lab.textContent = x[3] || '꾹 누르기'; bar.style.width = '0';
    let prog = 0, held = false, done = false, t0 = 0, raf = 0;
    const need = 1500;
    const loop = now => {
      if (held && !done) { prog += now - t0; }
      t0 = now;
      const k = Math.min(1, prog / need); bar.style.width = (k * 100) + '%';
      ps.forEach((p, n) => p.classList.toggle('on', k > n / ps.length + .02));
      if (k >= 1 && !done) {
        done = true; ps.forEach(p => p.classList.add('on')); Sound.sfx('bell', .5);
        lab.textContent = '계속'; bar.style.width = '0';
        $('listenPrompt').textContent = '';
        x[2].forEach(l => log.push({ who: '', txt: l, q: true }));
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    const down = e => { if (e) e.preventDefault(); if (done) { cleanup(); S.i++; run(); return; } held = true; };
    const up = () => { held = false; };
    const cleanup = () => { cancelAnimationFrame(raf); btn.onpointerdown = btn.onpointerup = btn.onpointerleave = btn.onpointercancel = null; showListen.key = null; };
    btn.onpointerdown = down; btn.onpointerup = btn.onpointerleave = btn.onpointercancel = up;
    showListen.key = { down, up };
    t0 = performance.now(); raf = requestAnimationFrame(loop);
  }

  /* ── 장면에 맞는 동작 ──
     ['tap', 안내, [글 ...], 단추 글, 소리, {ui}]  ui: camera(셔터) | drum(북) | 없으면 소리로 고른다
     ['follow', 안내, [글 ...], 따라가는 이, 앞서가는 이]  아이를 끌어 따라간다 */
  const actEl = document.createElement('div'); actEl.id = 'act'; actEl.hidden = true; $('play').appendChild(actEl);
  function actDone(x) { x[2].forEach(l => log.push({ who: '', txt: l, q: true })); }
  function actLeave() { actEl.onpointerdown = actEl.onpointermove = actEl.onpointerup = actEl.onpointercancel = null; actEl.hidden = true; actEl.innerHTML = ''; actEl.className = ''; showListen.key = null; S.i++; run(); }
  function showTap(x) {   // 한 번 누르면 끝난다
    const ui = (x[5] && x[5].ui) || (x[4] === 'shutter' ? 'camera' : x[4] === 'drum' ? 'drum' : 'plain');
    const jam = !!(x[5] && x[5].jam);
    mode = 'listen'; clearStage(); box.classList.add('hide'); app.dataset.dim = ui === 'camera' ? '' : '1';
    actEl.hidden = false; actEl.className = ui;
    actEl.innerHTML = `${ui === 'camera' ? '<div class="finder"><i></i><i></i><i></i><i></i><b></b></div><div class="blade"></div>' : ''}
      <p class="actPrompt">${esc(x[1])}</p>
      <div class="actLines">${x[2].map(l => `<p>${esc(l)}</p>`).join('')}</div>
      <button class="actBtn" aria-label="${esc(x[3] || '')}"><span>${ui === 'plain' ? esc(x[3] || '') : ''}</span></button>
      <p class="actLabel">${ui === 'plain' ? '' : esc(x[3] || '')}</p>`;
    const ps = actEl.querySelectorAll('.actLines p'), btn = actEl.querySelector('.actBtn'), lab = actEl.querySelector('.actLabel');
    let fired = false, ready = false;
    const down = ev => { if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      if (fired) { if (ready) actLeave(); return; }
      fired = true; btn.classList.add('hit');
      if (ui === 'camera' && !jam) { Sound.sfx('shutter'); actEl.classList.add('snap'); setTimeout(() => effect('flash'), 120); setTimeout(() => actEl.classList.add('shot'), 260); }
      else if (ui === 'camera') { Sound.sfx('thud', .5); actEl.classList.add('jam'); }
      else effect('shake', x[4] || 'drum');
      setTimeout(() => { ps.forEach(p => p.classList.add('on', 'now')); actDone(x); actEl.classList.add('done'); btn.hidden = true; lab.textContent = '눌러서 계속'; }, ui === 'camera' ? 520 : 200);
      setTimeout(() => { ready = true; }, 1100);
    };
    btn.onpointerdown = down; actEl.onpointerdown = ev => { if (fired) down(ev); };
    showListen.key = { down, up() {} };
  }
  /* 그림에서 따낸 인물이 길을 걷는다: x[5] = {scene, who, path:[[x,y,키] ...]} (그림 크기에 대한 비율) */
  function showWalk(x) {
    const o = x[5];
    mode = 'listen'; clearStage(); box.classList.add('hide'); app.dataset.dim = '';
    actEl.hidden = false; actEl.className = 'follow walk';
    actEl.innerHTML = `<div class="fscene"><div class="fworld"><img class="fplate" src="img/${o.scene}.jpg" alt="" draggable="false"><img class="fwho" src="img/${o.who}.webp" alt="" draggable="false"></div></div>
      <p class="actPrompt">${esc(x[1])}</p>
      <div class="actLines">${x[2].map(l => `<p>${esc(l)}</p>`).join('')}</div>
      <p class="actHint">옆으로 끌어서 따라간다 →</p><button class="actBtn go" hidden><span>계속</span></button>`;
    const ps = actEl.querySelectorAll('.actLines p'), scene = actEl.querySelector('.fscene'), world = actEl.querySelector('.fworld'),
      plate = actEl.querySelector('.fplate'), who = actEl.querySelector('.fwho'), go = actEl.querySelector('.go'), hint = actEl.querySelector('.actHint');
    const P = o.path, len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot((P[i][0] - P[i - 1][0]) * 1.79, P[i][1] - P[i - 1][1]));
    let prog = 0, fin = false, last = null, steps = 0;
    const draw = () => {
      const r = scene.getBoundingClientRect(); if (!r.width) return;
      const ar = (plate.naturalWidth || 1600) / (plate.naturalHeight || 893), sc = Math.max(r.width / ar, r.height), wH = sc, wW = sc * ar;
      const d = prog * len[len.length - 1]; let i = 1; while (i < P.length - 1 && len[i] < d) i++;
      const t = (d - len[i - 1]) / (len[i] - len[i - 1] || 1), a = P[i - 1], b = P[i], px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t, h = a[2] + (b[2] - a[2]) * t;
      const tx = Math.max(r.width - wW, Math.min(0, r.width / 2 - px * wW)), ty = Math.max(r.height - wH, Math.min(0, r.height * .62 - py * wH));
      world.style.width = wW + 'px'; world.style.height = wH + 'px'; world.style.transform = `translate(${tx}px,${ty}px)`;
      const sw = Math.sin(steps * Math.PI);   // 뒤뚱뒤뚱
      who.style.height = h * wH + 'px'; who.style.left = px * wW + 'px'; who.style.top = py * wH + 'px';
      who.style.transform = `translate(-50%,-94%) translateY(${-Math.abs(sw) * h * wH * .035}px) scaleX(${b[0] < a[0] - .001 ? -1 : 1}) rotate(${sw * 5}deg)`;
      who.style.opacity = prog > .93 ? Math.max(0, (1 - prog) / .07) : 1;
      ps.forEach((p, n) => { const on = prog >= (n + 1) / ps.length - .001; if (on && !p.classList.contains('on')) Sound.sfx('thud', .25); p.classList.toggle('on', on); });
      const lit = [...ps].filter(p => p.classList.contains('on')); ps.forEach(p => p.classList.toggle('now', p === lit[lit.length - 1]));
      if (prog >= 1 && !fin) { fin = true; actDone(x); actEl.classList.add('done'); go.hidden = false; hint.hidden = true;
        setTimeout(() => { actEl.onpointerdown = ev => { ev.preventDefault(); actLeave(); }; }, 900); }
    };
    const move = dx => { if (fin) return; const w = scene.getBoundingClientRect().width || 400; const add = Math.min(.05, Math.abs(dx) / (w * 2.6)); prog = Math.min(1, prog + add); steps += add * 26; hint.classList.add('off'); draw(); };
    actEl.onpointerdown = ev => { if (fin) return; ev.preventDefault(); last = ev.clientX; try { actEl.setPointerCapture(ev.pointerId); } catch (err) {} };
    actEl.onpointermove = ev => { if (last == null || fin) return; move(ev.clientX - last); last = ev.clientX; };
    actEl.onpointerup = actEl.onpointercancel = () => { last = null; };
    go.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); actLeave(); };
    showListen.key = { down() { if (fin) return actLeave(); move(60); }, up() {} };
    plate.onload = who.onload = draw; addEventListener('resize', draw); draw();
  }
  function showFollow(x) {
    if (x[5] && x[5].path) return showWalk(x);
    mode = 'listen'; clearStage(); box.classList.add('hide'); app.dataset.dim = '';
    actEl.hidden = false; actEl.className = 'follow';
    actEl.innerHTML = `<p class="actPrompt">${esc(x[1])}</p>
      <div class="actLines">${x[2].map(l => `<p>${esc(l)}</p>`).join('')}</div>
      <div class="road"><i class="lead" title="${esc(x[4] || '')}"></i><i class="me" title="${esc(x[3] || '')}"></i><span class="hand">끌어서 따라간다</span></div>
      <button class="actBtn go" hidden><span>계속</span></button>`;
    const ps = actEl.querySelectorAll('.actLines p'), road = actEl.querySelector('.road'), me = road.querySelector('.me'), lead = road.querySelector('.lead'), go = actEl.querySelector('.go');
    let prog = 0, drag = false, fin = false;
    const draw = () => {
      me.style.left = (6 + prog * 62) + '%'; lead.style.left = (30 + prog * 62) + '%';
      ps.forEach((p, n) => { const on = prog >= (n + 1) / ps.length - .001; if (on && !p.classList.contains('on')) Sound.sfx('thud', .25); p.classList.toggle('on', on); });
      const lit = [...ps].filter(p => p.classList.contains('on')); ps.forEach(p => p.classList.toggle('now', p === lit[lit.length - 1]));
      if (prog >= 1 && !fin) { fin = true; actDone(x); road.classList.add('done'); actEl.classList.add('done'); go.hidden = false; setTimeout(() => { actEl.onpointerdown = ev => { ev.preventDefault(); actLeave(); }; }, 900); }
    };
    const at = ev => { const r = road.getBoundingClientRect(); const t = Math.max(0, Math.min(1, ((ev.clientX - r.left) / r.width - .06) / .62)); if (t > prog) { prog = Math.min(t, prog + .12); draw(); } };
    road.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); drag = true; road.classList.add('drag'); try { road.setPointerCapture(ev.pointerId); } catch (err) {} at(ev); };
    road.onpointermove = ev => { if (drag) at(ev); };
    road.onpointerup = road.onpointercancel = () => { drag = false; };
    go.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); actLeave(); };
    showListen.key = { down() { if (fin) return actLeave(); prog = Math.min(1, prog + 1 / (ps.length * 2)); draw(); }, up() {} };   // 글쇠로도 따라갈 수 있다
    draw();
  }

  /* ── 그 밖의 동작 ── 모두 [종류, 안내, [글 ...]]
     wipe: 문질러 닦아 그림과 글을 드러낸다 / light: 어둠 속에서 빛을 움직여 찾는다
     tune: 흐린 글을 밀어서 또렷하게 맞춘다 / string: 산신 줄을 튕긴다 */
  function actOpen(cls, x, inner, hint) {
    mode = 'listen'; clearStage(); box.classList.add('hide'); app.dataset.dim = '';
    actEl.hidden = false; actEl.className = cls;
    actEl.innerHTML = `${inner.top || ''}<p class="actPrompt">${esc(x[1])}</p>
      <div class="actLines">${x[2].map(l => `<p>${esc(l)}</p>`).join('')}</div>${inner.mid || ''}
      <p class="actHint">${esc(hint)}</p><button class="actBtn go" hidden><span>계속</span></button>`;
    const ps = [...actEl.querySelectorAll('.actLines p')], go = actEl.querySelector('.go'); let n = 0, fin = false;
    go.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); actLeave(); };
    const api = { ps, get n() { return n; }, get fin() { return fin; },
      show(k) { if (k >= 1) { ps.forEach(p => p.classList.add('on', 'now')); n = ps.length; }
        if (n >= ps.length && !fin) { fin = true; actDone(x); actEl.classList.add('done'); go.hidden = false; actEl.querySelector('.actHint').hidden = true; if (api.onfin) api.onfin(); setTimeout(() => { actEl.onpointerdown = ev => { ev.preventDefault(); actLeave(); }; }, 900); } } };
    showListen.key = { down() { fin ? actLeave() : (api.step ? api.step() : api.show(n + 1)); }, up() {} };
    return api;
  }
  function showWipe(x) {
    const a = actOpen('wipe', x, { top: '<canvas class="fog"></canvas>' }, '문질러 닦는다');
    const cv = actEl.querySelector('.fog'), r = actEl.getBoundingClientRect(), c = cv.getContext('2d');
    cv.width = r.width; cv.height = r.height; c.fillStyle = 'rgba(8,12,24,.96)'; c.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(239,230,210,${Math.random() * .05})`; c.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2, 2); }
    c.globalCompositeOperation = 'destination-out';
    const GX = 8, GY = 6, hit = new Set(); let down = false, last = null;
    const rub = ev => { const b = cv.getBoundingClientRect(), px = ev.clientX - b.left, py = ev.clientY - b.top, R = Math.max(38, b.width * .07);
      c.lineWidth = R * 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(last ? last[0] : px, last ? last[1] : py); c.lineTo(px + .1, py); c.stroke(); const from = last || [px, py]; last = [px, py];
      for (let t = 0; t <= 1; t += .1) hit.add(Math.floor((from[0] + (px - from[0]) * t) / b.width * GX) + ',' + Math.floor((from[1] + (py - from[1]) * t) / b.height * GY));
      a.show(hit.size >= GX * GY * .22 ? 1 : 0); };
    cv.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); down = true; last = null; try { cv.setPointerCapture(ev.pointerId); } catch (err) {} rub(ev); };
    cv.onpointermove = ev => { if (down) rub(ev); }; cv.onpointerup = cv.onpointercancel = () => { down = false; last = null; };
    a.onfin = () => cv.classList.add('gone');
  }
  function showLight(x) {
    const spots = [[62, 30]];
    const a = actOpen('light', x, { top: `<div class="dark"></div>${spots.map(s => `<i class="spot" style="left:${s[0]}%;top:${s[1]}%"></i>`).join('')}` }, '빛을 움직여 찾는다');
    const dark = actEl.querySelector('.dark'), dots = [...actEl.querySelectorAll('.spot')]; let found = 0;
    const move = ev => { const b = actEl.getBoundingClientRect(), px = ev.clientX - b.left, py = ev.clientY - b.top, R = Math.max(90, b.width * .13);
      dark.style.background = `radial-gradient(circle ${R}px at ${px}px ${py}px,transparent 0,transparent 45%,rgba(4,7,15,.97) 100%)`;
      dots.forEach((d, i) => { if (d.classList.contains('found')) return; const dx = px - b.width * spots[i][0] / 100, dy = py - b.height * spots[i][1] / 100;
        if (dx * dx + dy * dy < R * R * .36) { d.classList.add('found'); Sound.sfx('pick', .3); a.show(++found); } }); };
    dark.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); try { dark.setPointerCapture(ev.pointerId); } catch (err) {} move(ev); };
    dark.onpointermove = move;
    a.step = () => { const d = dots.find(q => !q.classList.contains('found')); if (d) { d.classList.add('found'); a.show(++found); } };
    a.onfin = () => dark.classList.add('gone');
  }
  function showTune(x) {
    const a = actOpen('tune', x, { mid: '<div class="dial"><b></b><i></i></div>' }, '밀어서 또렷하게 맞춘다');
    const dial = actEl.querySelector('.dial'), knob = dial.querySelector('i'), mark = dial.querySelector('b');
    let target = 0, pos = .5, t0 = 0, down = false;
    const aim = () => { if (a.fin) return; target = .12 + .76 * ((a.n * .37 + .71) % 1); if (Math.abs(target - pos) < .2) target = (target + .45) % .88 + .06;
      a.ps.forEach((p, i) => { if (i === a.n) p.classList.add('on', 'now', 'fuzzy'); }); paint(); };
    const paint = () => { knob.style.left = pos * 100 + '%'; const d = Math.abs(pos - target), p = a.ps[a.n]; if (!p || a.fin) return;
      p.style.filter = `blur(${Math.min(14, d * 46)}px)`; p.style.letterSpacing = Math.min(.5, d * 1.4) + 'em'; mark.style.opacity = d < .12 ? 1 - d * 8 : 0; mark.style.left = target * 100 + '%';
      if (d < .035) { if (!t0) t0 = setTimeout(lock, 320); } else { clearTimeout(t0); t0 = 0; } };
    const lock = () => { t0 = 0; const p = a.ps[a.n]; if (!p) return; p.style.filter = p.style.letterSpacing = ''; p.classList.remove('fuzzy'); Sound.sfx('pick', .35);
      a.ps.forEach(q => q.classList.remove('now')); a.show(a.n + 1); aim(); };
    const at = ev => { const b = dial.getBoundingClientRect(); pos = Math.max(0, Math.min(1, (ev.clientX - b.left) / b.width)); paint(); };
    dial.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); down = true; try { dial.setPointerCapture(ev.pointerId); } catch (err) {} at(ev); };
    dial.onpointermove = ev => { if (down) at(ev); }; dial.onpointerup = dial.onpointercancel = () => { down = false; };
    a.step = lock; a.show = (orig => k => { orig(k); })(a.show); aim();
  }
  function showString(x) {
    const a = actOpen('string', x, { mid: '<div class="strings"><i></i><i></i><i></i></div>' }, '줄을 튕긴다');
    const pad = actEl.querySelector('.strings'), ss = [...pad.querySelectorAll('i')]; let ly = null, lt = 0;
    const pluck = s => { const now = Date.now(); if (now - lt < 220) return; lt = now; s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit'); Sound.sfx('pick', .7); a.show(a.n + 1); };
    const move = ev => { const y = ev.clientY; if (ly !== null) ss.forEach(s => { const b = s.getBoundingClientRect(), sy = b.top + b.height / 2; if ((ly - sy) * (y - sy) < 0) pluck(s); }); ly = y; };
    pad.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); try { pad.setPointerCapture(ev.pointerId); } catch (err) {} ly = null;
      const near = ss.map(s => { const b = s.getBoundingClientRect(); return [Math.abs(ev.clientY - b.top - b.height / 2), s]; }).sort((p, q) => p[0] - q[0])[0]; if (near[0] < 16) pluck(near[1]); ly = ev.clientY; };
    pad.onpointermove = ev => { if (ev.buttons || ev.pointerType === 'touch') move(ev); }; pad.onpointerup = pad.onpointercancel = () => { ly = null; };
    a.step = () => pluck(ss[a.n % 3]);
  }

  /* ── 한 편의 끝 ── */
  function endChapter() {
    mode = 'idle'; clearStage(); box.classList.add('hide');
    const ch = ALL[S.ch];
    if (!S.done.includes(ch.id)) S.done.push(ch.id);
    const nextCh = ALL[S.ch + 1], here = S.ch;
    const opts = ch.beats.filter(b => b[0] === 'c' || b[0] === 'hub').flatMap(b => (b[0] === 'c' ? b[2] : b[3]).map(o => o[1]));
    const took = S.took[ch.id] || []; const missed = opts.filter(o => !took.includes(o)).length;
    S.ch++; S.i = 0; save();
    Sound.sfx('bell', .5);
    open(`
      <p class="fine">${esc(ch.no)}</p>
      <h2>${esc(ch.title)}</h2>
      ${ch.q ? `<p class="endmsg">${esc(ch.q)}</p>` : ''}
      <div class="btns">
        <button class="btn primary" data-act="next">${nextCh.id === 'end' ? '맺는 글' : esc(nextCh.no) + ' — ' + esc(nextCh.title)}</button>
        ${missed ? `<button class="btn" data-ch="${here}">다른 갈래로 다시 (${missed})</button>` : ''}
        <button class="btn" data-act="chapters">목소리 고르기</button>
      </div>`);
  }

  /* ── 맺음 ── */
  function showFinal() {
    mode = 'idle'; clearStage(); box.classList.add('hide');
    const heard = CHAPTERS.filter(c => c.id !== 'c0' && S.done.includes(c.id));
    if (!S.done.includes('end')) S.done.push('end');
    S.ch = 0; S.i = 0; save();
    open(`
      <h2>${esc(BOOK.title)}</h2>
      ${heard.length ? `<ul class="voices">${heard.map(c => `<li><b>${esc(c.no)}</b>${esc(c.title)}</li>`).join('')}</ul>` : ''}
      <p class="endmsg">${esc(ENDING.last)}</p>
      <label class="fine" for="memo">떠오르는 사람이 있으면 적어 두세요. 이 기기에만 남습니다.</label>
      <input id="memo" class="field" maxlength="60" value="${esc(S.memo || '').replace(/"/g, '&quot;')}" autocomplete="off">
      <p class="fine">${esc(BOOK.credit)} · 『${esc(BOOK.title)}: ${esc(BOOK.sub)}』<br>글은 모두 책에서 그대로 옮겼습니다.<br>BGM: 「三線と夕凪のビーチハンモック」 フリーBGMライブラリ · フリーBGM Harmonia(https://harmonia-musica.com/) · 伊藤ケイスケ(OpenTracks) · 甘茶の音楽工房 / 효과음: 効果音ラボ · アルスパーク</p>
      <div class="btns">
        <button class="btn primary" data-act="chapters">목소리 다시 듣기</button>
        <button class="btn" data-act="reset">처음부터</button>
      </div>`);
    const m = $('memo'); m.oninput = () => { S.memo = m.value; save(); };
  }

  /* ── 겹쳐 뜨는 창 ── */
  function open(html) { panel.innerHTML = html; overlay.hidden = false; panel.scrollTop = 0; }
  function close() { overlay.hidden = true; }
  function menu() {
    open(`
      <h2>메뉴</h2>
      <div class="row"><label for="rFs">글자 크기</label><input id="rFs" type="range" min="16" max="28" step="1" value="${S.fs}"></div>
      <div class="row"><label for="rVol">소리 크기</label><input id="rVol" type="range" min="0" max="1" step=".05" value="${S.vol}"></div>
      <div class="btns">
        <button class="btn primary" data-act="close">이어 읽기</button>
        <button class="btn" data-act="chapters">목소리 고르기</button>
        <button class="btn" data-act="toTitle">첫 화면</button>
      </div>
      <p class="fine" style="margin-top:14px">BGM: 「三線と夕凪のビーチハンモック」 フリーBGMライブラリ · フリーBGM Harmonia(https://harmonia-musica.com/) · 伊藤ケイスケ(OpenTracks) · 甘茶の音楽工房<br>효과음: 効果音ラボ · アルスパーク</p>`);
    $('rFs').oninput = e => { S.fs = +e.target.value; applyPrefs(); save(); };
    $('rVol').oninput = e => { S.vol = +e.target.value; applyPrefs(); save(); };
  }
  function showLog() {
    open(`<h2>지난 글</h2><div class="log">${log.slice(-60).map(l => `<p class="${l.q ? 'q' : ''}">${l.who ? `<b>${esc(l.who)}</b>` : ''}${esc(l.txt)}</p>`).join('') || '<p>아직 없습니다.</p>'}</div>
      <div class="btns"><button class="btn primary" data-act="close">닫기</button></div>`);
    panel.scrollTop = panel.scrollHeight;
  }
  function applyPrefs() {
    document.documentElement.style.setProperty('--fs', S.fs + 'px');
    Sound.setVol(S.vol); Sound.mute(S.mute);
    $('btnSound').classList.toggle('on', !S.mute); $('btnSound').textContent = S.mute ? '소리 끔' : '소리';
  }

  /* ── 시작 ── */
  function start(ch, i = 0) {
    Sound.init(); Sound.chapter(ALL[ch].id); close();
    S.ch = ch; S.i = i; S.started = true;
    if (i === 0 && ALL[ch].id !== 'end') { /* 같은 편을 다시 읽을 때 분기 기록을 비운다 */
      ALL[ch].beats.forEach(b => { if (b[0] === 'hub') delete S.hubs[b[1]]; });
    }
    labels = {}; ALL[ch].beats.forEach((b, n) => { if (b[0] === 'L') labels[b[1]] = n; if (b[0] === 'hub') labels[b[1]] = n; });
    log = [];
    $('chapName').textContent = ALL[ch].no + ' · ' + ALL[ch].title;
    screen('play'); bgName = bgName;
    // 이어 읽을 때: 그 앞의 마지막 장면 그림을 찾아 깐다
    for (let k = i; k >= 0; k--) if (ALL[ch].beats[k] && ALL[ch].beats[k][0] === 'bg') { setBg(ALL[ch].beats[k][1], ALL[ch].beats[k][2]); break; }
    run();
  }
  function toTitle() { Sound.chapter('');close(); screen('title'); mode = 'idle'; setBg('title', { fx: 'dust', mood: 'title', pan: 'in' }); $('btnContinue').hidden = !S.started; }
  function chapters() {
    close(); screen('chapters'); mode = 'idle';
    $('chapterList').innerHTML = ALL.map((c, n) => `<li><button data-ch="${n}"><span class="n">${esc(c.no)}</span><span>${esc(c.title)}${c.about ? `<small>${esc(c.about)}</small>` : ''}</span><span class="d">${S.done.includes(c.id) ? '읽음' : ''}</span></button></li>`).join('');
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act],[data-ch]'); if (!t) return;
    if (t.dataset.ch != null) return start(+t.dataset.ch);
    const a = t.dataset.act;
    if (a === 'close') close();
    else if (a === 'next') start(S.ch, 0);
    else if (a === 'chapters') chapters();
    else if (a === 'toTitle') toTitle();
    else if (a === 'reset') { S.flags = { stay: 0, ask: 0, away: 0 }; S.hubs = {}; S.done = []; start(0); }
  });
  $('btnStart').onclick = () => { S.flags = { stay: 0, ask: 0, away: 0 }; S.hubs = {}; start(0); };
  $('btnContinue').onclick = () => start(Math.min(S.ch, ALL.length - 1), S.i);
  $('btnChapters').onclick = () => { Sound.init(); chapters(); };
  $('btnMenu').onclick = e => { e.stopPropagation(); menu(); };
  $('btnLog').onclick = e => { e.stopPropagation(); showLog(); };
  $('btnAuto').onclick = e => { e.stopPropagation(); auto = !auto; $('btnAuto').classList.toggle('on', auto); if (auto && !typing) queueAuto(20); else clearTimeout(autoTimer); };
  $('btnSound').onclick = e => { e.stopPropagation(); S.mute = !S.mute; applyPrefs(); save(); };
  $('play').addEventListener('click', e => { if (e.target.closest('#hud,#choice,#listen,#act')) return; next(); });
  overlay.addEventListener('click', e => { if (e.target === overlay && panel.querySelector('[data-act="close"]')) close(); });
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (!overlay.hidden) { if (e.key === 'Escape' && panel.querySelector('[data-act="close"]')) close(); return; }
    if (app.dataset.screen !== 'play') return;
    if (mode === 'listen' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat && showListen.key) showListen.key.down(); return; }
    if (mode === 'choice' && /^[1-4]$/.test(e.key)) { const b = choiceEl.querySelectorAll('button')[+e.key - 1]; if (b) b.click(); return; }
    if (mode === 'choice') return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); if (!e.repeat) next(); }
    if (e.key === 'Escape') menu();
  });
  addEventListener('keyup', e => { if (mode === 'listen' && showListen.key && (e.key === ' ' || e.key === 'Enter')) showListen.key.up(); });

  $('credit').innerHTML = '사회적 연결 컨소시엄 사업단<br>경희대학교 글로벌류큐·오키나와연구소';
  document.addEventListener('visibilitychange', () => Sound.mute(document.hidden || S.mute));
  applyPrefs(); FX.size(); toTitle();
})();
