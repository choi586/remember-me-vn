/* 화면 효과: 그림 위에 얹는 움직이는 입자. 종류는 장면마다 story.js에서 고른다. */
const FX = (() => {
  const cv = document.getElementById('fx'), c = cv.getContext('2d');
  let W = 0, H = 0, kind = 'none', parts = [], raf = 0, last = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = (a, b) => a + Math.random() * (b - a);

  function size() { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }
  addEventListener('resize', size);

  const MAKE = {
    dust:    () => ({ x: R(0, W), y: R(0, H), r: R(.6, 2), vx: R(-6, 6), vy: R(-8, -1), a: R(.12, .45), ph: R(0, 6) }),
    bubbles: () => ({ x: R(0, W), y: R(H * .3, H + 40), r: R(2, 13), vx: R(-5, 5), vy: R(-55, -18), a: R(.15, .5), ph: R(0, 6) }),
    rain:    () => ({ x: R(-W * .2, W), y: R(-H, H), len: R(14, 34), vy: R(750, 1150), a: R(.12, .38) }),
    smoke:   () => ({ x: R(W * .25, W * .75), y: R(H * .4, H), r: R(40, 130), vx: R(-8, 8), vy: R(-22, -8), a: R(.025, .07), ph: R(0, 6) }),
    petal:   () => ({ x: R(0, W), y: R(-H, H), r: R(3, 7), vx: R(-22, 12), vy: R(18, 46), a: R(.5, .9), ph: R(0, 6), rot: R(0, 6), col: Math.random() < .7 ? '#d8452b' : '#e86a9a' }),
    firefly: () => ({ x: R(0, W), y: R(H * .1, H * .9), r: R(1.5, 3.2), vx: R(-14, 14), vy: R(-12, 12), a: R(.3, .9), ph: R(0, 6) }),
    drip:    () => ({ x: R(0, W), y: R(-H, 0), len: R(6, 12), vy: R(420, 620), a: R(.25, .5), wait: R(0, 4) }),
    neon:    () => ({ x: R(0, W), y: R(0, H * .6), r: R(60, 190), a: R(.03, .09), ph: R(0, 6), sp: R(2, 9), col: Math.random() < .5 ? '#e86a9a' : '#e3a83a' }),
  };
  const COUNT = { dust: 46, bubbles: 40, rain: 150, smoke: 14, petal: 22, firefly: 30, drip: 5, neon: 7 };

  function set(k) {
    if (!MAKE[k]) k = 'none';
    if (k === kind) return;
    kind = k; parts = [];
    if (k !== 'none') { const n = Math.round(COUNT[k] * Math.min(1.3, Math.max(.5, W / 1200))); for (let i = 0; i < n; i++) parts.push(MAKE[k]()); }
    if (!raf && !still) { last = performance.now(); raf = requestAnimationFrame(tick); }
    if (still) draw(0, 0);
  }

  function draw(dt, t) {
    c.clearRect(0, 0, W, H);
    for (const p of parts) {
      if (kind === 'rain') {
        p.y += p.vy * dt; p.x += p.vy * .12 * dt;
        if (p.y > H) { p.y = R(-200, -20); p.x = R(-W * .2, W); }
        c.strokeStyle = `rgba(239,230,210,${p.a})`; c.lineWidth = 1;
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + p.len * .12, p.y + p.len); c.stroke();
      } else if (kind === 'drip') {
        if (p.wait > 0) { p.wait -= dt; continue; }
        p.y += p.vy * dt;
        if (p.y > H) { p.y = -20; p.x = R(0, W); p.wait = R(1, 5); }
        c.fillStyle = `rgba(239,230,210,${p.a})`; c.fillRect(p.x, p.y, 1.6, p.len);
      } else if (kind === 'neon') {
        const fl = (Math.sin(t * p.sp + p.ph) > .2 ? 1 : .35) * p.a;
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, p.col + Math.round(fl * 255).toString(16).padStart(2, '0')); g.addColorStop(1, p.col + '00');
        c.fillStyle = g; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else {
        p.ph += dt;
        p.x += (p.vx + Math.sin(p.ph * (kind === 'petal' ? 1.6 : .8)) * 12) * dt; p.y += p.vy * dt;
        if (kind === 'firefly') { p.vx += R(-20, 20) * dt; p.vy += R(-20, 20) * dt; }
        if (p.y < -150) { Object.assign(p, MAKE[kind]()); p.y = H + 20; }
        if (p.y > H + 30) { Object.assign(p, MAKE[kind]()); p.y = -20; }
        if (p.x < -150) p.x = W + 100; if (p.x > W + 150) p.x = -100;
        if (kind === 'bubbles') {
          c.strokeStyle = `rgba(239,230,210,${p.a})`; c.lineWidth = 1.2; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.3); c.stroke();
          c.fillStyle = `rgba(239,230,210,${p.a * .5})`; c.beginPath(); c.arc(p.x - p.r * .35, p.y - p.r * .35, p.r * .18, 0, 6.3); c.fill();
        } else if (kind === 'smoke') {
          const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, `rgba(239,230,210,${p.a})`); g.addColorStop(1, 'rgba(239,230,210,0)');
          c.fillStyle = g; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        } else if (kind === 'petal') {
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot + p.ph); c.globalAlpha = p.a; c.fillStyle = p.col;
          c.beginPath(); c.ellipse(0, 0, p.r, p.r * .55, 0, 0, 6.3); c.fill(); c.restore();
        } else if (kind === 'firefly') {
          const a = p.a * (.5 + .5 * Math.sin(p.ph * 2.4));
          const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
          g.addColorStop(0, `rgba(227,168,58,${a})`); g.addColorStop(1, 'rgba(227,168,58,0)');
          c.fillStyle = g; c.fillRect(p.x - p.r * 5, p.y - p.r * 5, p.r * 10, p.r * 10);
        } else {
          c.fillStyle = `rgba(239,230,210,${p.a * (.6 + .4 * Math.sin(p.ph * 1.7))})`;
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.3); c.fill();
        }
      }
    }
  }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!document.hidden) draw(dt, now / 1000);
    raf = requestAnimationFrame(tick);
  }
  size();
  return { set, size };
})();
