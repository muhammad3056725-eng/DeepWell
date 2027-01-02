/* deepwell visual engine (raw WebGL2, no libraries).
   One particle field that re-forms into a new shape for every [data-shape] section,
   with trails and glow. Move to stir it, drag to turn it, hold to pull it in, let go to burst. */
(() => {
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// 3D tilt with a moving sheen (mouse only)
if (!still && matchMedia("(hover:hover)").matches) document.querySelectorAll("[data-tilt]").forEach(el => {
  el.addEventListener("pointermove", e => {
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    el.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
    el.style.setProperty("--mx", (x + .5) * 100 + "%"); el.style.setProperty("--my", (y + .5) * 100 + "%");
  });
  el.addEventListener("pointerleave", () => el.style.transform = "");
});

// buttons lean toward the pointer
if (!still && matchMedia("(hover:hover)").matches) document.querySelectorAll(".btn,.cta").forEach(el => {
  el.addEventListener("pointermove", e => { const r = el.getBoundingClientRect();
    el.style.setProperty("--px", (e.clientX - r.left - r.width / 2) * .18 + "px"); el.style.setProperty("--py", (e.clientY - r.top - r.height / 2) * .3 + "px"); });
  el.addEventListener("pointerleave", () => { el.style.setProperty("--px", "0px"); el.style.setProperty("--py", "0px"); });
});

const canvas = document.createElement("canvas");
canvas.id = "fx"; canvas.setAttribute("aria-hidden", "true");
document.body.prepend(canvas);
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
if (!gl) { canvas.remove(); return; }
const floats = !!gl.getExtension("EXT_color_buffer_float");
const COUNT = Math.min(screen.width, screen.height) < 700 ? 28000 : 70000;

/* ---------- shapes ---------- */
const TAU = Math.PI * 2, rnd = Math.random, jit = s => (rnd() - .5) * s;
const SHAPES = {
  // a spiral shaft falling away from the viewer
  well(i) { const d = Math.pow(rnd(), .8), a = d * 15 + (i % 5) / 5 * TAU + jit(.32), r = 1.6 - d * 1.35 + jit(.09);
    return [Math.cos(a) * r, .7 - d * 2.3 + jit(.08), Math.sin(a) * r]; },
  sphere(i) { const y = 1 - 2 * (i + .5) / COUNT, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = rnd() < .9 ? 1.1 : 1.1 + rnd() * .5;
    return [Math.cos(a) * r * k, y * k, Math.sin(a) * r * k]; },
  // a website: window frame, title bar, picture block and lines of text
  screen() { const p = rnd(); let x, y, z = 0;
    const box = (x0, y0, w, h) => [x0 + rnd() * w, y0 + rnd() * h];
    const edge = (w, h) => rnd() < w / (w + h) ? [jit(2 * w), rnd() < .5 ? h : -h] : [rnd() < .5 ? w : -w, jit(2 * h)];
    if (p < .34) [x, y] = edge(1.35, .95);
    else if (p < .42) [x, y] = box(-1.35, .68, 2.7, .02);
    else if (p < .45) { [x, y] = box(-1.22 + (i3 => i3 * .14)(Math.floor(rnd() * 3)), .78, .07, .07); }
    else if (p < .75) { [x, y] = box(-1.15, -.72, 1.05, 1.22); z = .18; }
    else { const line = Math.floor(rnd() * 5); [x, y] = box(.08, .38 - line * .24, line === 0 ? 1.1 : .55 + (line % 3) * .2, line === 0 ? .14 : .05); z = .28; }
    return [x + jit(.015), y + jit(.015), z + jit(.04)]; },
  knot() { const t = rnd() * TAU, r = 2 + Math.cos(3 * t), a = rnd() * TAU, w = .16 * Math.sqrt(rnd());
    return [r * Math.cos(2 * t) * .42 + Math.cos(a) * w, r * Math.sin(2 * t) * .42 + Math.sin(a) * w, Math.sin(3 * t) * .5 + jit(w)]; },
  wave() { const x = jit(4.4), z = jit(3); return [x, Math.sin(x * 2.4) * .22 + Math.cos(z * 3) * .18 - .35, z]; },
  rocket(i) { return SHAPES.ship(i).map((v, k) => v * .72 + (k === 1 ? .12 : 0)); },
  ship() { const p = rnd(), a = rnd() * TAU;
    if (p < .5) { const y = jit(1.3); return [Math.cos(a) * .34, y, Math.sin(a) * .34]; }
    if (p < .68) { const h = rnd(); return [Math.cos(a) * .34 * (1 - h), .65 + h * .6, Math.sin(a) * .34 * (1 - h)]; }
    if (p < .8) { const h = rnd(), s = [0, TAU / 3, TAU * 2 / 3][Math.floor(rnd() * 3)], r = .34 + h * .4 * rnd(); return [Math.cos(s) * r, -.3 - h * .55, Math.sin(s) * r]; }
    const h = rnd() * rnd(); return [jit(.5 * (.3 + h)), -.68 - h * 1.1, jit(.5 * (.3 + h))]; },
  rings() { const r = (1 + Math.floor(rnd() * 5)) * .29, a = rnd() * TAU; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(r * 7) * .18 + jit(.03)]; },
  burst() { const u = jit(2), a = rnd() * TAU, s = Math.sqrt(1 - u * u), ray = Math.floor(rnd() * 90), y = 1 - 2 * (ray + .5) / 90, q = Math.sqrt(1 - y * y), b = ray * 2.39996, d = .25 + Math.pow(rnd(), .6) * 1.35;
    return rnd() < .18 ? [s * Math.cos(a) * .3, u * .3, s * Math.sin(a) * .3] : [Math.cos(b) * q * d, y * d, Math.sin(b) * q * d]; },
  crystal() { let x = jit(2), y = jit(2), z = jit(2); const n = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1, k = rnd() < .75 ? 1 : rnd();
    const edge = rnd() < .45; if (edge) [x, y, z][0], [x, y, z] = [[x, y, 0], [x, 0, z], [0, y, z]][Math.floor(rnd() * 3)];
    const m = edge ? Math.abs(x) + Math.abs(y) + Math.abs(z) || 1 : n; return [x / m * k, y / m * 1.4 * k, z / m * k]; },
  road() { const u = rnd() * TAU, lane = [-.28, 0, .28][Math.floor(rnd() * 3)], w = rnd() < .45 ? lane : jit(.6), r = 1.25 + w;
    return [Math.cos(u) * r, Math.sin(u * 2) * .28 + jit(.02), Math.sin(u) * r]; },
};

/* ---------- GL helpers ---------- */
const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
const program = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, v)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p);
  const u = {}; return { p, u: n => u[n] ?? (u[n] = gl.getUniformLocation(p, n)) }; };

const points = program(`
layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in float seed;
uniform vec4 tint; uniform float t, mixv, aspect, dpr, pull, shock, yaw, pitch, intro; uniform vec2 mouse, offset; uniform float scale;
out vec3 col; out float al;
void main(){
  float m = smoothstep(0., 1., clamp(mixv * 1.6 - seed * .6, 0., 1.));
  vec3 p = mix(a, b, m);
  float swirl = sin(m * 3.14159);                       // particles fly apart mid-change
  p += swirl * .8 * vec3(sin(seed*91.+t), cos(seed*53.+t*1.3), sin(seed*37.-t));
  p += .045 * vec3(sin(t*1.1+p.y*4.+seed*20.), cos(t*.9+p.x*4.), sin(t+p.z*5.+seed*9.));
  p *= 1. + intro * (2. + seed * 6.);
  float cy = cos(yaw), sy = sin(yaw), cx = cos(pitch), sx = sin(pitch);
  p.xz = mat2(cy, -sy, sy, cy) * p.xz;  p.yz = mat2(cx, -sx, sx, cx) * p.yz;
  p *= scale;
  float z = 4.2 - p.z;
  vec2 s = p.xy * 2.3 / z; s.x /= aspect; s += offset;
  vec2 d = (s - mouse) * vec2(aspect, 1.);              // stir and gravity, in screen space
  float l = length(d), near = exp(-l * l * 9.);
  s += (d / (l + .001)) * near * .16 * (1. - pull) / vec2(aspect, 1.);
  s = mix(s, mouse + vec2(cos(seed*60.+t*5.), sin(seed*60.+t*5.)) * (.03 + seed*.2) / vec2(aspect,1.), pull * (.55 + .45 * seed));
  float ring = exp(-pow((l - (1. - shock) * 2.2) * 7., 2.)) * shock;
  s += (d / (l + .001)) * ring * .22 / vec2(aspect, 1.);
  gl_Position = vec4(s, 0., 1.);
  gl_PointSize = (1.1 + 2.6 * pow(seed, 6.)) * dpr * 3.4 / z;
  float h = fract(seed * 7.13);
  col = h < .45 ? vec3(.48,.23,1.) : h < .78 ? vec3(1.,.18,.6) : h < .93 ? vec3(1.,.69,.13) : vec3(.75,.93,1.);
  col = mix(col, tint.rgb, tint.a * step(h, .8));
  col = mix(col, vec3(.8,.95,1.), near * .7 + ring);
  al = clamp(1.6 - z * .24, .12, 1.);
}`, `
in vec3 col; in float al; out vec4 o; uniform float gain;
void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(col * al * gain * smoothstep(1., .1, d), 1.); }`);

const quadVS = `out vec2 uv; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv = p; gl_Position = vec4(p*2.-1., 0., 1.); }`;
const fade = program(quadVS, `in vec2 uv; out vec4 o; uniform sampler2D tex; uniform float keep;
void main(){ o = vec4(max(texture(tex, uv).rgb * keep - .004, 0.), 1.); }`);
const blur = program(quadVS, `in vec2 uv; out vec4 o; uniform sampler2D tex; uniform vec2 dir;
void main(){ vec3 c = texture(tex, uv).rgb * .227;
  c += (texture(tex, uv+dir*1.385).rgb + texture(tex, uv-dir*1.385).rgb) * .316;
  c += (texture(tex, uv+dir*3.231).rgb + texture(tex, uv-dir*3.231).rgb) * .0703; o = vec4(c, 1.); }`);
const final = program(quadVS, `in vec2 uv; out vec4 o; uniform sampler2D sharp, glow; uniform float split, t;
void main(){
  vec2 c = uv - .5; vec2 k = c * split;
  vec3 s = vec3(texture(sharp, uv + k).r, texture(sharp, uv).g, texture(sharp, uv - k).b);
  vec3 g = texture(glow, uv).rgb;
  vec3 bg = mix(vec3(.02,.004,.05), vec3(.075,.012,.14), smoothstep(.9, 0., length(c - vec2(.12, .05))));
  vec3 col = s + g * 1.15; col = 1. - exp(-col * 1.35);
  col = bg + col * (1. - bg) + (fract(sin(dot(uv * 917. + t, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 90.;
  o = vec4(col * (1. - dot(c, c) * .5), 1.);
}`);

/* ---------- buffers ---------- */
const vao = gl.createVertexArray(), quad = gl.createVertexArray();
gl.bindVertexArray(vao);
const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
const seeds = buffer(Float32Array.from({ length: COUNT }, rnd));
gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
const cache = {};
const shape = name => cache[name] || (cache[name] = (() => { const f = SHAPES[name] || SHAPES.sphere, d = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) d.set(f(i), i * 3); return buffer(d); })());
const use = (loc, buf) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0); };

let W, H, dpr, trail, half;
const target = (w, h) => { const tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, floats ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, floats ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fb, w, h }; };
const drop = x => { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.fb); };
let quality = 1;
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 1.6) * quality;
  const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (w === W && h === H) return;
  W = canvas.width = w; H = canvas.height = h;
  (trail || []).concat(half || []).forEach(drop);
  trail = [target(W, H), target(W, H)]; half = [target(W >> 2, H >> 2), target(W >> 2, H >> 2)];
}

/* ---------- which shape, and where ---------- */
const sections = [...document.querySelectorAll("[data-shape]")];
if (!sections.length) sections.push(Object.assign(document.body, {}));
let sel = null; const tint = [1, 1, 1, 0], want4 = [1, 1, 1, 0];
window.fx = {
  // the games page chooses the shape itself instead of following the scroll
  pick(name, hex) { sel = { from: sel ? sel.to : name, to: name, f: sel ? 0 : 1 }; if (still) sel.f = 1;
    want4.splice(0, 4, ...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), .85); if (still) requestAnimationFrame(draw); },
  warp() { shock = 1; warp = 1; },
};
function scene() {
  if (sel) { const s = n => ({ dataset: { shape: n, side: "top" } }); return [s(sel.from), s(sel.to), sel.f]; }
  const mid = scrollY + innerHeight * .5;
  const centres = sections.map(s => { const r = s.getBoundingClientRect(); return r.top + scrollY + Math.min(r.height, innerHeight) * .5; });
  let i = 0; while (i < sections.length - 2 && mid > centres[i + 1]) i++;
  const j = Math.min(i + 1, sections.length - 1);
  const f = j === i ? 0 : Math.min(1, Math.max(0, (mid - centres[i]) / (centres[j] - centres[i]) * 1.5 - .25));
  return [sections[i], sections[j], f];
}
const place = s => {
  const side = s.dataset.side || "right", dim = +(s.dataset.gain || 1);
  if (side === "top") return innerWidth / innerHeight < .9 ? [0, .56, .5, .85] : [0, .46, .6, .85];
  if (innerWidth / innerHeight < .9) return [0, side === "center" ? .1 : .42, .58, dim * (side === "center" ? .65 : .8)];
  return [side === "right" ? .46 : side === "left" ? -.46 : 0, 0, 1, dim * (side === "center" ? .6 : 1)];
};

/* ---------- input ---------- */
const mouse = [9, 9]; let down = false, pull = 0, shock = 0, yaw = 0, yawV = 0, tilt = 0, lastX = 0;
const at = e => { mouse[0] = e.clientX / innerWidth * 2 - 1; mouse[1] = 1 - e.clientY / innerHeight * 2; };
addEventListener("pointermove", e => { at(e); if (down) yawV += (e.clientX - lastX) * .0009; lastX = e.clientX; }, { passive: true });
addEventListener("pointerdown", e => { at(e); lastX = e.clientX; down = !e.target.closest("a,button,input,textarea,select,label"); });
const release = () => { if (down && pull > .15) shock = 1; down = false; };
addEventListener("pointerup", e => { release(); if (e.pointerType === "touch") mouse[0] = mouse[1] = 9; });
addEventListener("pointercancel", () => { down = false; mouse[0] = mouse[1] = 9; });

/* ---------- loop ---------- */
let warp = 0, t = 0, last = 0, intro = still ? 0 : 1, offset = null, scale = 1, gain = 1, speed = 0, lastY = scrollY, frames = 0, slow = 0, raf = 0, ping = 0;
const pass = (prog, to, textures) => { gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H);
  textures.forEach(([name, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x.tex); gl.uniform1i(prog.u(name), i); }); };
function draw(now) {
  const dt = Math.min((now - last) / 1000 || .016, .05); last = now;
  resize();
  if (!still) t += dt;
  const [sa, sb, f] = scene(), pa = place(sa), pb = place(sb), want = pa.map((v, i) => v + (pb[i] - v) * f);
  const ease = still || !offset ? 1 : 1 - Math.exp(-dt * 6);
  offset = offset || [want[0], want[1]];
  offset[0] += (want[0] - offset[0]) * ease; offset[1] += (want[1] - offset[1]) * ease;
  scale += (want[2] - scale) * ease; gain += (want[3] - gain) * ease;
  intro *= Math.exp(-dt * 2.6);
  if (sel) sel.f = Math.min(1, sel.f + dt * 1.4);
  intro += warp * dt * 5;
  tint.forEach((v, i) => tint[i] = v + (want4[i] - v) * (still ? 1 : .06));
  pull += ((down ? 1 : 0) - pull) * (1 - Math.exp(-dt * (down ? 2.4 : 9)));
  shock *= Math.exp(-dt * 1.8); yaw += yawV; yawV *= Math.exp(-dt * 3);
  speed += (Math.min(Math.abs(scrollY - lastY) / 60, 1) - speed) * .15; lastY = scrollY;
  tilt += (((mouse[1] > 2 ? 0 : -mouse[1] * .18) + .22) - tilt) * .05;

  const cur = trail[ping], next = trail[ping ^= 1];
  gl.bindVertexArray(quad); gl.disable(gl.BLEND);
  pass(fade, next, [["tex", cur]]); gl.uniform1f(fade.u("keep"), still ? 0 : Math.pow(.74, dt * 60)); gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.bindVertexArray(vao); use(0, shape(sa.dataset.shape)); use(1, shape(sb.dataset.shape));
  gl.useProgram(points.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  const U = (n, v) => gl.uniform1f(points.u(n), v);
  gl.uniform4f(points.u("tint"), ...tint); U("t", t); U("mixv", f); U("aspect", W / H); U("dpr", dpr); U("pull", pull); U("shock", shock); U("pitch", tilt - .85 * ((sa.dataset.shape === "well" ? 1 - f : 0) + (sb.dataset.shape === "well" && sa !== sb ? f : 0))); U("intro", intro);
  U("yaw", sa.dataset.shape === "screen" || sb.dataset.shape === "screen" ? yaw + Math.sin(t * .4) * .45 : yaw + t * .16);
  U("scale", scale); U("gain", gain * (still ? .9 : .42) * (COUNT < 50000 ? 1.35 : 1));
  gl.uniform2f(points.u("mouse"), mouse[0], mouse[1]); gl.uniform2f(points.u("offset"), offset[0], offset[1]);
  gl.drawArrays(gl.POINTS, 0, COUNT);

  gl.bindVertexArray(quad); gl.disable(gl.BLEND);
  const blurPass = (from, to, x, y) => { pass(blur, to, [["tex", from]]); gl.uniform2f(blur.u("dir"), x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  blurPass(next, half[0], 1.5 / half[0].w, 0); blurPass(half[0], half[1], 0, 1.5 / half[0].h);
  blurPass(half[1], half[0], 3.5 / half[0].w, 0); blurPass(half[0], half[1], 0, 3.5 / half[0].h);
  pass(final, null, [["sharp", next], ["glow", half[1]]]); gl.uniform1f(final.u("split"), .004 + speed * .02 + shock * .03); gl.uniform1f(final.u("t"), t % 10);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // drop resolution on slow phones
  if (!still && quality > .55 && ++frames > 30) { slow += dt; if (frames > 120) { if (slow / 90 > .03) quality *= .75; frames = 31; slow = 0; } }
}
const loop = now => { draw(now); raf = requestAnimationFrame(loop); };
if (still) { const once = () => requestAnimationFrame(draw); addEventListener("scroll", once, { passive: true }); addEventListener("resize", once); once(); }
else { raf = requestAnimationFrame(loop);
  document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(loop); }); }
canvas.addEventListener("webglcontextlost", () => { cancelAnimationFrame(raf); canvas.remove(); });
})();
