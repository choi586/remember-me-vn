/* 진행: story.js의 내용을 한 줄씩 화면에 올린다. */
(() => {
  const $ = id => document.getElementById(id);
  const app = $('app'), box = $('box'), textEl = $('text'), whoEl = $('who'), srcEl = $('src');
  const voiceEl = $('voice'), cardEl = $('card'), choiceEl = $('choice'), listenEl = $('listen');
  const overlay = $('overlay'), panel = $('overlayPanel');
  const SAVE = 'remember-me-vn-2';
  const ALL = [...CHAPTERS, { id: 'end', no: '맺는 글', title: '옮긴이의 말', beats: [
    ['bg', 'end', { fx: 'dust', mood: 'end', pan: 'in' }], ...ENDING.lines.map(l => [l[0], l[1], l[2], '옮긴이의 말']), ['final']] }];

  const S = Object.assign({ ch: 0, i: 0, flags: { stay: 0, ask: 0, away: 0 }, hubs: {}, done: [], fs: 20, vol: .7, mute: false, memo: '', started: false },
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
    typing = setInterval(() => { for (let k = 0; k < 2 && n < cs.length; k++) cs[n++].classList.add('on'); if (n >= cs.length) finish(); }, 26);
  }
  function queueAuto(len) { clearTimeout(autoTimer); if (auto && (mode === 'text' || mode === 'voice' || mode === 'card')) autoTimer = setTimeout(next, 1500 + len * 55); }
  function clearStage() {
    clearTimeout(autoTimer);
    voiceEl.hidden = cardEl.hidden = choiceEl.hidden = listenEl.hidden = true;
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
        if (!left.length) { S.i++; continue; }
        return showChoice(x[2], left.map(o => [o[0], o[1], {}]), o => { (S.hubs[x[1]] = S.hubs[x[1]] || []).push(o[1]); }, seen.length ? `남은 이야기 ${left.length}` : '');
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
    } else if (k === 'n') {
      mode = 'card'; box.classList.add('hide'); app.dataset.dim = '1';
      cardEl.hidden = false; cardEl.style.animation = 'none'; void cardEl.offsetWidth; cardEl.style.animation = '';
      cardEl.innerHTML = `<h3>${esc(x[1])}</h3><p>${esc(x[2])}</p><small>눌러서 계속</small>`;
      queueAuto(x[2].length + 30);
    } else if (k === 'c') {
      showChoice(x[1], x[2], o => { for (const f in (o[2] || {})) S.flags[f] = (S.flags[f] || 0) + o[2][f]; });
    } else if (k === 'h') {
      showListen(x);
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
    lab.textContent = '꾹 누르기'; bar.style.width = '0';
    let prog = 0, held = false, done = false, t0 = 0, raf = 0;
    const need = 1600 * x[2].length;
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

  /* ── 한 편의 끝 ── */
  function endChapter() {
    mode = 'idle'; clearStage(); box.classList.add('hide');
    const ch = ALL[S.ch];
    if (!S.done.includes(ch.id)) S.done.push(ch.id);
    const nextCh = ALL[S.ch + 1];
    S.ch++; S.i = 0; save();
    Sound.sfx('bell', .5);
    open(`
      <p class="fine">${esc(ch.no)}</p>
      <h2>${esc(ch.title)}</h2>
      ${ch.q ? `<p class="endmsg">${esc(ch.q)}</p>` : ''}
      <div class="btns">
        <button class="btn primary" data-act="next">${nextCh.id === 'end' ? '맺는 글' : esc(nextCh.no) + ' — ' + esc(nextCh.title)}</button>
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
      <p class="fine">${esc(BOOK.credit)} · 『${esc(BOOK.title)}: ${esc(BOOK.sub)}』<br>글은 모두 책에서 그대로 옮겼습니다.<br>BGM: 「三線と夕凪のビーチハンモック」 フリーBGMライブラリ · フリーBGM Harmonia(https://harmonia-musica.com/) · 甘茶の音楽工房 / 효과음: 効果音ラボ · アルスパーク</p>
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
      <p class="fine" style="margin-top:14px">BGM: 「三線と夕凪のビーチハンモック」 フリーBGMライブラリ · フリーBGM Harmonia(https://harmonia-musica.com/) · 甘茶の音楽工房<br>효과음: 効果音ラボ · アルスパーク</p>`);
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
    Sound.init(); close();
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
  function toTitle() { close(); screen('title'); mode = 'idle'; setBg('title', { fx: 'dust', mood: 'title', pan: 'in' }); $('btnContinue').hidden = !S.started; }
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
  $('play').addEventListener('click', e => { if (e.target.closest('#hud,#choice,#listen')) return; next(); });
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
