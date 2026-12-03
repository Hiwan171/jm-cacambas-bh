// The gallery's photos under water, in WebGL (fine pointers). From the moment a photo starts flying in (motion/gallery.ts
// marks it [data-fly], while it is still outside the frame) one canvas over the gallery draws it itself: the photo and
// its caçamba trapezoid, in the gallery's real 3D perspective (its corners are projected from the card's own CSS
// transform), displaced by
// - a calm, slow ripple, all the time;
// - the pointer's wake: a small trail field remembers where the pointer went, which way and how fast; each frame it
//   fades and is carried along by its own motion, so the distortion trails behind the pointer like smoke.
// The card's edge is displaced with the photo (the whole block ripples) and the photo is never zoomed or moved.
// The DOM photos stay in place (hidden while the canvas draws them: [data-gl]) for layout, pointer and accessibility.
const VERT_FULL = `attribute vec2 a; varying vec2 vUv; void main(){ vUv = a; gl_Position = vec4(a * 2.0 - 1.0, 0.0, 1.0); }`;

// trail field: rg = velocity (0.5 = still), b = amount
const FRAG_TRAIL = `precision highp float;
uniform sampler2D uPrev; uniform vec2 uMouse, uFrom, uVel; uniform float uAspect, uRadius, uDecay, uActive;
varying vec2 vUv;
void main(){
  vec4 here = texture2D(uPrev, vUv);
  vec2 v = here.rg * 2.0 - 1.0;
  vec4 up = texture2D(uPrev, vUv - v * 0.012);          // carried along by its own motion: the smoke drifts
  vec2 av = (up.rg * 2.0 - 1.0) * uDecay;
  float aa = up.b * uDecay;
  // the stroke since the last frame (a segment, not a dot: no gaps when the pointer is fast)
  vec2 p = vUv, a = uFrom, b = uMouse;
  p.x *= uAspect; a.x *= uAspect; b.x *= uAspect;
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  vec2 d = p - (a + ab * h);
  float s = exp(-dot(d, d) / (uRadius * uRadius)) * uActive;
  gl_FragColor = vec4(mix(av, uVel, s) * 0.5 + 0.5, max(aa, s), 1.0);
}`;

// a photo card as a quad in perspective: its four corners projected the way the page projects them (the
// gallery's 3D scene), with w for perspective-correct mapping; the quad is padded so the edge can ripple out
const VERT_CARD = `attribute vec2 a;
uniform vec3 uP00, uP10, uP01, uP11; uniform vec2 uCanvas, uPadUv;
varying vec2 vUv;
void main(){
  vec3 q = mix(mix(uP00, uP10, a.x), mix(uP01, uP11, a.x), a.y);   // px, py, w
  vUv = a * (1.0 + 2.0 * uPadUv) - uPadUv;                          // 0..1 on the card itself
  vec2 c = q.xy / uCanvas * 2.0 - 1.0;
  gl_Position = vec4(c.x * q.z, -c.y * q.z, 0.0, q.z);
}`;

const FRAG_CARD = `precision highp float;
uniform sampler2D uImg, uTrail; uniform vec2 uCanvas, uCover, uSize; uniform float uDpr, uTime, uCalm, uStrength, uCut, uAmp;
varying vec2 vUv;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uCanvas.y * uDpr - gl_FragCoord.y) / uDpr;   // this pixel, in page px
  vec4 tr = texture2D(uTrail, vec2(px.x / uCanvas.x, 1.0 - px.y / uCanvas.y));
  vec2 wake = (tr.rg * 2.0 - 1.0) * tr.b;
  vec2 calm = vec2(sin(px.y * 0.031 + uTime * 1.25) + 0.6 * sin(px.x * 0.019 - uTime * 0.85),
                   cos(px.x * 0.027 + uTime * 1.05) + 0.6 * sin(px.y * 0.016 + uTime * 0.7)) * uCalm;
  vec2 shift = -vec2(wake.x, -wake.y) * uStrength + calm;           // sample upstream: the block bends with the wake
  vec2 uv = vUv + shift / uSize;                                     // 0..1 in the card, top-left origin
  float c = uCut * uv.y;                                             // the caçamba trapezoid: bottom corners cut
  float e = 1.2 / uSize.x;
  float m = smoothstep(0.0, e, uv.x - c) * smoothstep(0.0, e, 1.0 - c - uv.x)
          * smoothstep(0.0, e, uv.y) * smoothstep(0.0, e, 1.0 - uv.y);
  if (m <= 0.001) discard;
  vec2 iuv = (uv - 0.5) * uCover + 0.5;
  vec3 col = texture2D(uImg, iuv).rgb;
  col += tr.b * 0.05 * uAmp;                                         // a faint sheen where the wake passes
  gl_FragColor = vec4(col * m, m);
}`;

type Card = { card: HTMLElement; frame: HTMLElement; img: HTMLImageElement; tex: WebGLTexture | null; ready: boolean };

export function createWaterGL(root: HTMLElement, stage: HTMLElement) {
  const frames = [...root.querySelectorAll<HTMLElement>('[data-gal-card] [data-water]')];
  const sceneEl = stage.querySelector<HTMLElement>('.gal__scene');
  if (!frames.length || !sceneEl) return null;
  const scene: HTMLElement = sceneEl;
  const canvas = document.createElement('canvas');
  canvas.className = 'gal__water';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!ctx) return null;
  const gl: WebGLRenderingContext = ctx;
  stage.append(canvas);

  const compile = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    const u = (n: string) => gl.getUniformLocation(p, n);
    return { p, u };
  };
  const trailP = program(VERT_FULL, FRAG_TRAIL);
  const cardP = program(VERT_CARD, FRAG_CARD);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // trail ping-pong (8-bit RGBA is enough for a soft field)
  const TW = 192, TH = 96;
  const mkTarget = () => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    const still = new Uint8Array(TW * TH * 4);
    for (let i = 0; i < still.length; i += 4) { still[i] = 128; still[i + 1] = 128; still[i + 2] = 0; still[i + 3] = 255; }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TW, TH, 0, gl.RGBA, gl.UNSIGNED_BYTE, still);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb };
  };
  let A = mkTarget(), B = mkTarget();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const cards: Card[] = frames.map((frame) => {
    const img = frame.querySelector('img')!;
    const c: Card = { card: frame.closest<HTMLElement>('[data-gal-card]')!, frame, img, tex: null, ready: false };
    const load = () => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch { return; }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      c.tex = tex; c.ready = true;
    };
    if (img.loading === 'lazy') img.loading = 'eager';
    if (img.complete && img.naturalWidth) load(); else img.addEventListener('load', load, { once: true });
    return c;
  });

  // pointer, in canvas pixels
  const ptr = { x: -1e4, y: -1e4, px: -1e4, py: -1e4, moved: false };
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.moved = true;
  };
  addEventListener('pointermove', onMove, { passive: true });

  let w = 0, h = 0, dpr = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = stage.clientWidth; h = stage.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  };
  resize();

  /** amp 0..1: the water's strength (0: the photos look exactly like the DOM ones) */
  function frame(t: number, amp = 1) {
    if (canvas.width !== Math.round(stage.clientWidth * Math.min(devicePixelRatio || 1, 1.5))) resize();
    // 1. the trail
    const inside = ptr.x > -50 && ptr.y > -50 && ptr.x < w + 50 && ptr.y < h + 50;
    const dx = ptr.moved ? ptr.x - ptr.px : 0, dy = ptr.moved ? ptr.y - ptr.py : 0;
    const vx = Math.max(-1, Math.min(1, dx / 18)), vy = Math.max(-1, Math.min(1, -dy / 18));
    gl.useProgram(trailP.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb);
    gl.viewport(0, 0, TW, TH);
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t);
    gl.uniform1i(trailP.u('uPrev'), 0);
    gl.uniform2f(trailP.u('uMouse'), ptr.x / w, 1 - ptr.y / h);
    const fromX = ptr.px < -1e3 ? ptr.x : ptr.px, fromY = ptr.py < -1e3 ? ptr.y : ptr.py;
    gl.uniform2f(trailP.u('uFrom'), fromX / w, 1 - fromY / h);
    gl.uniform2f(trailP.u('uVel'), vx, vy);
    gl.uniform1f(trailP.u('uAspect'), w / h);
    gl.uniform1f(trailP.u('uRadius'), 0.06);
    gl.uniform1f(trailP.u('uDecay'), 0.955);
    gl.uniform1f(trailP.u('uActive'), ptr.moved && inside && (Math.abs(dx) + Math.abs(dy) > 0.5) ? Math.min(1, (Math.abs(dx) + Math.abs(dy)) / 10) : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    [A, B] = [B, A];
    ptr.px = ptr.x; ptr.py = ptr.y; ptr.moved = false;

    // 2. the cards
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(cardP.p);
    gl.uniform2f(cardP.u('uCanvas'), w, h);
    gl.uniform1f(cardP.u('uDpr'), canvas.width / w);
    gl.uniform1f(cardP.u('uTime'), t);
    gl.uniform1f(cardP.u('uCalm'), 1.5 * amp);
    gl.uniform1f(cardP.u('uStrength'), 44 * amp);
    gl.uniform1f(cardP.u('uAmp'), amp);
    gl.uniform1f(cardP.u('uCut'), 0.06);
    gl.uniform1i(cardP.u('uImg'), 0);
    gl.uniform1i(cardP.u('uTrail'), 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, A.t);

    // the gallery's 3D scene: perspective and its origin (the cards are centred in it)
    const sc = getComputedStyle(scene);
    const D = parseFloat(sc.perspective) || 1700;
    const [ox, oy] = sc.perspectiveOrigin.split(' ').map(parseFloat);
    const SW = scene.clientWidth, SH = scene.clientHeight;
    const PAD = 28;
    let any = 0;
    for (const c of cards) {
      const flying = c.card.dataset.fly === 'on';
      if (!flying || !c.ready) { if (c.card.dataset.gl) delete c.card.dataset.gl; continue; }
      const cw = c.card.offsetWidth, ch = c.card.offsetHeight;
      const tf = getComputedStyle(c.card).transform;
      const M = tf && tf !== 'none' ? new DOMMatrix(tf) : new DOMMatrix();
      const proj = (lx: number, ly: number) => {
        const q = M.transformPoint(new DOMPoint(lx, ly, 0, 1));
        const X = SW / 2 + q.x / q.w, Y = SH / 2 + q.y / q.w, Z = q.z / q.w;
        const k = D / Math.max(1, D - Z);
        return [ox + (X - ox) * k, oy + (Y - oy) * k, 1 / k] as const;
      };
      const p00 = proj(-cw / 2 - PAD, -ch / 2 - PAD), p10 = proj(cw / 2 + PAD, -ch / 2 - PAD);
      const p01 = proj(-cw / 2 - PAD, ch / 2 + PAD), p11 = proj(cw / 2 + PAD, ch / 2 + PAD);
      gl.uniform3f(cardP.u('uP00'), ...p00); gl.uniform3f(cardP.u('uP10'), ...p10);
      gl.uniform3f(cardP.u('uP01'), ...p01); gl.uniform3f(cardP.u('uP11'), ...p11);
      gl.uniform2f(cardP.u('uPadUv'), PAD / cw, PAD / ch);
      const kc = 1 / proj(0, 0)[2];
      gl.uniform2f(cardP.u('uSize'), cw * kc, ch * kc);
      // object-fit: cover
      const ca = cw / ch, ia = c.img.naturalWidth / c.img.naturalHeight;
      gl.uniform2f(cardP.u('uCover'), ia > ca ? ca / ia : 1, ia > ca ? 1 : ia / ca);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.tex);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!c.card.dataset.gl) c.card.dataset.gl = 'on'; // drawn here: the DOM photo steps aside
      any++;
    }
    return any;
  }

  return {
    ready: () => cards.some((c) => c.ready),
    render: frame,
    resize,
    /** nothing is flying: clear the canvas and give every photo back to the page */
    idle: () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      cards.forEach((c) => { if (c.card.dataset.gl) delete c.card.dataset.gl; });
    },
    dispose: () => {
      cards.forEach((c) => delete c.card.dataset.gl);
      removeEventListener('pointermove', onMove);
      canvas.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
