// Galaxy Advertising Agency
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover)').matches;

  $('#year').textContent = new Date().getFullYear();

  /* ---------- Chiffres qui roulent ---------- */
  if (!calm) $$('.num').forEach(el => {
    let k = 0;
    el.innerHTML = [...el.textContent].map(c => {
      if (c === ' ') return ' ';
      const strip = Array.from({ length: 10 }, (_, i) => `<span>${i}</span>`).join('');
      return `<span class="d" aria-hidden="true"><i style="--n:${c};--k:${k++}">${strip}</i></span>`;
    }).join('');
  });

  /* ---------- Apparitions ---------- */
  const seen = new IntersectionObserver(list => list.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { threshold: .35 });
  $$('.rise, .lines li').forEach(el => seen.observe(el));

  /* ---------- Copier ---------- */
  const copyText = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const t = document.createElement('textarea');
      t.value = text; t.style.cssText = 'position:fixed;opacity:0';
      document.body.append(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); return ok;
    }
  };
  $$('.copy').forEach(b => b.addEventListener('click', async () => {
    const ok = await copyText(b.dataset.copy);
    $('#status').textContent = ok ? 'Copié' : 'La copie a échoué';
    if (!ok) return;
    const use = $('use', b);
    use.setAttribute('href', '#i-check'); b.classList.add('ok');
    clearTimeout(b.t);
    b.t = setTimeout(() => { use.setAttribute('href', '#i-copy'); b.classList.remove('ok'); $('#status').textContent = ''; }, 1600);
  }));

  /* ---------- Barre rapide : cachée quand ses actions sont déjà à l'écran ---------- */
  const dock = $('.dock'), busy = new Set();
  const dockObs = new IntersectionObserver(list => {
    list.forEach(e => busy[e.isIntersecting ? 'add' : 'delete'](e.target));
    dock.classList.toggle('show', !busy.size);
  }, { rootMargin: '0px 0px -8% 0px' });
  [$('.actions'), $('.contact-in'), $('.place-copy'), $('footer')].forEach(el => dockObs.observe(el));

  /* ---------- Lignes réseaux ---------- */
  const rows = $$('.row');
  if (canHover) rows.forEach(r => {
    r.addEventListener('pointerenter', () => r.classList.add('on'));
    r.addEventListener('pointerleave', () => r.classList.remove('on'));
  });

  /* ---------- Mouvement lié au défilement ---------- */
  const hero = $('.hero'), logo = $('.logo'), copy = $('.hero-copy'), layers = $$('.layer');
  const social = $('.social'), contact = $('.contact'), stage = $('.pin-stage');
  const ribbons = $$('.ribbon');
  const cv = $('#galaxy');
  let W = 0, H = 0;
  const ptr = { x: -9999, y: -9999, nx: 0, ny: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', e => {
    ptr.x = e.clientX; ptr.y = e.clientY;
    if (e.pointerType === 'mouse') { ptr.nx = e.clientX / W - .5; ptr.ny = e.clientY / H - .5; }
  }, { passive: true });
  const away = () => { ptr.x = ptr.y = -9999; };
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, e => { if (e.pointerType !== 'mouse') away(); }, { passive: true }));
  document.documentElement.addEventListener('pointerleave', away);

  const FAN = [[-1, -.8], [-.35, .7], [1, -.15], [.7, .75]]; // le logo s'ouvre en quittant l'écran
  const m = { p1: 0, p2: 0, covered: false };
  function layout() {
    const c = contact.getBoundingClientRect();
    m.covered = c.top + ribbons[0].clientHeight < 0 && c.bottom - ribbons[1].clientHeight > H;
    m.p1 = clamp((H * .95 - social.getBoundingClientRect().top) / (H * .75));
    m.p2 = clamp((H - stage.getBoundingClientRect().top) / (H * .7));
    if (calm) return;

    const out = clamp(scrollY / (hero.offsetHeight * .8));
    ptr.sx += (ptr.nx - ptr.sx) * .07; ptr.sy += (ptr.ny - ptr.sy) * .07;
    if (out < 1) layers.forEach((l, i) => {
      const d = +l.dataset.depth, f = out * out * W * .3;
      l.style.setProperty('--x', (ptr.sx * 26 * d + FAN[i][0] * f).toFixed(2));
      l.style.setProperty('--y', (ptr.sy * 18 * d + FAN[i][1] * f).toFixed(2));
    });

    let best = null, gap = H * .17;
    rows.forEach(r => {
      const b = r.getBoundingClientRect(), k = clamp((b.top - H * .62) / (H * .38));
      r.style.setProperty('--in', (k * k).toFixed(4));
      const g = Math.abs(b.top + b.height / 2 - H * .5);
      if (g < gap) { gap = g; best = r; }
    });
    if (!canHover) rows.forEach(r => r.classList.toggle('on', r === best));
    ribbons.forEach(r => r.style.setProperty('--r', clamp((H - r.getBoundingClientRect().top) / (H * .6)).toFixed(4)));
  }

  /* ---------- Galaxie WebGL : spirale, puis trame, puis épingle ---------- */
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  let draw = () => {};
  if (gl) {
    const VS = `
precision highp float;
attribute vec4 aS; attribute vec3 aG; attribute vec4 aP;
uniform vec2 uRes, uPtr; uniform float uDpr, uT, uI, uE1, uE2, uSq, uSpace, uExt;
uniform vec3 uSp, uPin; uniform vec4 uQ1, uQ2;
varying vec4 vC;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float quiet(vec2 p, vec4 q){ vec2 d=max(abs(p-q.xy)-q.zw,0.); return smoothstep(0.,70.,length(d)); }
float stag(float p){ return smoothstep(aS.z*.45, aS.z*.45+.55, p); }
void main(){
  vec3 azure=vec3(.08,.50,.98), blue=vec3(0.,.25,.75), red=vec3(.87,.02,.02);
  // spirale
  float r=.14+pow(aS.x,.8)*1.05;
  float th=aS.y+log(r)*2.7+uT*.07+(1.-uI)*(2.+aS.x*3.);
  float rr=r*mix(.03,1.,uI);
  vec2 sp=vec2(cos(th)*rr, sin(th)*rr);
  float depth=sin(th)*rr;
  sp.y*=uSq; sp=rot(-.4)*sp;
  vec2 p1=uSp.xy+sp*uSp.z;
  float s1=mix(1.8,7.,aS.w*aS.w)*(1.+depth*.35)*(.82+.18*sin(uT*1.7+aS.z*40.))*uSp.z/460.;
  s1=max(s1,1.5);
  float a1=mix(1.,.45,smoothstep(.75,1.2,r));
  vec3 c1=aS.z<.15?red:mix(azure,blue,aS.w);
  a1*=mix(.10,1.,quiet(p1,uQ1))*quiet(p1,uQ2);
  // trame dans deux coins, comme sur le logo
  vec2 g=(aG.yz-vec2(6.,14.))*uSpace;
  g=rot(.3)*g;
  float d=length(g*vec2(.8,1.15))/uExt;
  vec2 p2=aG.x>0.?vec2(uRes.x-g.x, g.y):vec2(g.x, uRes.y-g.y);
  float s2=uSpace*.82*pow(max(0.,1.-d),.8)*(.78+.22*sin(g.x*.018+g.y*.022-uT*1.5));
  float a2=.6*step(d,1.);
  vec3 c2=mix(azure,vec3(.35,.66,1.),.35);
  // epingle
  vec2 p3; float s3,a3; vec3 c3;
  if(aP.w<.5){
    float an=uT*.8; float c=cos(an), s=sin(an);
    vec3 q=vec3(aP.x*c+aP.z*s, aP.y, aP.z*c-aP.x*s);
    float k=1./(1.-q.z*.3);
    p3=uPin.xy+vec2(q.x,q.y-.05-.04*sin(uT*1.6))*k*uPin.z;
    s3=(2.2+aS.w*2.6)*k*uPin.z/170.; a3=.55+.45*smoothstep(-.6,.5,q.z);
    c3=mix(vec3(.62,0.,0.),vec3(.95,.06,.03),smoothstep(-.5,.5,q.z));
  } else {
    float f=fract(aP.y+uT*.13);
    p3=uPin.xy+vec2(cos(aP.x)*f*1.5, 1.02+sin(aP.x)*f*.42)*uPin.z;
    s3=(1.6+aS.w*3.)*uPin.z/170.; a3=1.-f; c3=azure;
  }
  float e1=stag(uE1), e2=stag(uE2);
  vec2 p=mix(mix(p1,p2,e1),p3,e2);
  float sw=sin(e1*3.14159)*(1.-e2)+sin(e2*3.14159);
  p+=vec2(cos(aS.y*3.+aS.z*9.),sin(aS.y*2.+aS.w*9.))*sw*min(uRes.x,uRes.y)*.12;
  float s=mix(mix(s1,s2,e1),s3,e2);
  float a=mix(mix(a1,a2,e1),a3,e2)*smoothstep(0.,.25,uI);
  vec3 c=mix(mix(c1,c2,e1),c3,e2);
  vec2 v=p-uPtr; float l=length(v); float f=1.-smoothstep(0.,140.,l);
  p+=v/max(l,1.)*f*42.; s*=1.+f*.7;
  if(s<.4) a=0.;
  vC=vec4(c*a,a);
  gl_PointSize=(s+1.)*uDpr;
  gl_Position=vec4(p.x/uRes.x*2.-1., 1.-p.y/uRes.y*2., 0., 1.);
}`;
    const FS = `
precision mediump float; varying vec4 vC;
void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vC*(1.-smoothstep(.36,.5,d)); }`;
    const sh = (t, src) => {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr); gl.useProgram(pr);

    const N = innerWidth < 900 ? 5200 : 9800, rnd = Math.random, data = new Float32Array(N * 11);
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    const side = Math.ceil(Math.sqrt(N / 2));
    const pin = () => {
      for (;;) {
        const x = rnd() * 1.3 - .65, y = rnd() * 2 - 1, c = Math.hypot(x, y + .35);
        if (c < .24) continue;
        if (c < .62 || (y > -.065 && Math.abs(x) < (1 - y) * .517)) return [x, y, (rnd() < .5 ? -1 : 1) * (.1 + rnd() * .06)];
      }
    };
    for (let i = 0; i < N; i++) {
      const r = rnd(), half = i >> 1, ring = rnd() < .24;
      data.set([
        r, (i % 2) * Math.PI + gauss() * (.95 - r * .35), rnd(), rnd(),
        i % 2 ? 1 : -1, half % side, (half / side) | 0,
        ...(ring ? [rnd() * 6.283, ((rnd() * 4) | 0) / 4 + rnd() * .03, 0, 1] : [...pin(), 0])
      ], i * 11);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [['aS', 4, 0], ['aG', 3, 4], ['aP', 4, 7]].forEach(([n, c, o]) => {
      const l = gl.getAttribLocation(pr, n);
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 44, o * 4);
    });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = {};
    ['uRes', 'uPtr', 'uDpr', 'uT', 'uI', 'uE1', 'uE2', 'uSq', 'uSpace', 'uExt', 'uSp', 'uPin', 'uQ1', 'uQ2'].forEach(n => { u[n] = gl.getUniformLocation(pr, n); });
    let s1 = 0, s2 = 0, cleared = false;
    const box = (el, pad) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width / 2 + pad, b.height / 2 + pad]; };

    draw = (t, dt) => {
      if (m.covered) { // rien de visible derrière la section bleue : on économise la batterie
        if (!cleared) { gl.clear(gl.COLOR_BUFFER_BIT); cleared = true; }
        s1 = m.p1; s2 = m.p2; return;
      }
      cleared = false;
      const k = calm ? 1 : 1 - Math.exp(-dt * 7);
      s1 += (m.p1 - s1) * k; s2 += (m.p2 - s2) * k;
      const dpr = Math.min(devicePixelRatio || 1, 2), cw = Math.round(W * dpr), ch = Math.round(H * dpr);
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; gl.viewport(0, 0, cw, ch); }
      const small = W < 900, L = box(logo, small ? -14 : -30), C = box(copy, small ? 0 : 10), P = box(stage, 0);
      const i = calm ? 1 : clamp(t / 2.4);
      gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uT, calm ? 4 : t);
      gl.uniform1f(u.uI, 1 - Math.pow(1 - i, 4));
      gl.uniform1f(u.uE1, s1); gl.uniform1f(u.uE2, s2);
      gl.uniform2f(u.uPtr, calm ? -9999 : ptr.x, calm ? -9999 : ptr.y);
      gl.uniform1f(u.uSq, small ? .95 : .5);
      gl.uniform3f(u.uSp, L[0], L[1] + H * (small ? .1 : .06), small ? Math.max(W * .9, H * .56) : Math.max(W * .52, H * .8));
      gl.uniform1f(u.uSpace, small ? 13 : 19); gl.uniform1f(u.uExt, small ? W * .72 : Math.min(W * .42, 680));
      gl.uniform3f(u.uPin, P[0], P[1], Math.min(P[3] * .78, P[2] * .8));
      gl.uniform4f(u.uQ1, ...L); gl.uniform4f(u.uQ2, ...C);
      gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, N);
    };
    cv.addEventListener('webglcontextlost', () => { draw = () => {}; });
  }

  const size = () => { W = document.documentElement.clientWidth; H = cv.clientHeight || innerHeight; };
  size();
  if (calm) {
    const once = () => requestAnimationFrame(() => { size(); layout(); draw(4, 1); });
    ['scroll', 'resize', 'load'].forEach(n => addEventListener(n, once, { passive: true }));
    once();
  } else {
    addEventListener('resize', size, { passive: true });
    let start = 0, last = 0;
    const tick = now => {
      if (!start) start = last = now;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      layout(); draw((now - start) / 1000, dt);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
})();
