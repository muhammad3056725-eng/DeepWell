(() => {
const c = document.createElement("canvas");
c.id = "fx"; c.setAttribute("aria-hidden","true");
c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:-1;pointer-events:none";
document.body.prepend(c);
const gl = c.getContext("webgl", {antialias:false, powerPreference:"low-power"});

// 3D tilt on cards (mouse only)
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!still && matchMedia("(hover:hover)").matches) document.querySelectorAll("[data-tilt], .card, .box").forEach(el => {
  el.addEventListener("pointermove", e => {
    const r = el.getBoundingClientRect(), x = (e.clientX-r.left)/r.width-.5, y = (e.clientY-r.top)/r.height-.5;
    el.style.transform = `perspective(700px) rotateY(${x*12}deg) rotateX(${-y*12}deg) translateZ(8px)`;
    el.style.setProperty("--mx", (x+.5)*100+"%"); el.style.setProperty("--my", (y+.5)*100+"%");
  });
  el.addEventListener("pointerleave", () => el.style.transform = "");
});
if (!gl) { c.remove(); return; }

const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const fs = `
precision highp float;
uniform vec2 res, mouse; uniform float t, scroll;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}
float height(vec3 p){float n=fbm(p*2.6)+.25*fbm(p*9.);float cr=noise(p*6.);return n+.07*smoothstep(.56,.72,cr)-.12*smoothstep(.68,.9,cr);}
mat2 rot(float a){float s=sin(a),k=cos(a);return mat2(k,-s,s,k);}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*res)/min(res.x,res.y);
 float wide=step(1.,res.x/res.y);
 vec3 col=vec3(.012,.035,.065);
 // nebula
 float neb=fbm(vec3(uv*1.6+mouse*.08,t*.025));
 col+=vec3(.02,.22,.25)*pow(neb,3.)*1.6+vec3(.22,.07,.28)*pow(fbm(vec3(uv*2.3-4.,t*.02)),4.)*2.2;
 // three depths of stars falling into the well
 for(int i=0;i<3;i++){float fi=float(i);
  float depth=fract(t*.025+fi/3.);
  vec2 g=(uv+mouse*.05*(fi+1.))*mix(34.,6.,depth)+fi*17.3;
  vec2 id=floor(g),f=fract(g)-.5;
  float h=hash(vec3(id,fi));
  vec2 o=(vec2(hash(vec3(id,7.)),hash(vec3(id,9.)))-.5)*.7;
  col+=vec3(.75,.9,1.)*step(.86,h)*smoothstep(.07,0.,length(f-o))*sin(depth*3.14159);}
 // camera and moon
 vec2 centre=mix(vec2(0.,.42),vec2(.48,.08),wide);
 centre.y+=scroll*.6;
 float size=mix(.2,.3,wide);
 vec2 q=(uv-centre-mouse*.025)/size;
 vec3 ro=vec3(0.,0.,4.),rd=normalize(vec3(q,-4.));
 float b=dot(ro,rd),d=b*b-(dot(ro,ro)-1.);
 float hit=1e5;
 vec3 sun=normalize(vec3(-.7+mouse.x,.45+mouse.y,.55));
 float r2=length(q);
 col+=vec3(.1,.55,.6)*exp(-max(r2-1.,0.)*4.5)*.35;
 if(d>0.){hit=-b-sqrt(d);vec3 n=ro+rd*hit;
  vec3 p=n;p.xz*=rot(t*.06);
  float e=.012,h=height(p);
  vec3 grad=(vec3(height(p+vec3(e,0,0)),height(p+vec3(0,e,0)),height(p+vec3(0,0,e)))-h)/e;
  grad.xz*=rot(-t*.06);
  vec3 bn=normalize(n-(grad-n*dot(grad,n))*.17);
  float dif=max(dot(bn,sun),0.);
  vec3 base=mix(vec3(.16,.2,.27),vec3(.78,.8,.84),smoothstep(.35,.95,h));
  col=base*(dif*1.25+.04);
  float vein=smoothstep(.022,0.,abs(fbm(p*3.1+7.)-.48));
  col+=vec3(1.,.42,.08)*vein*(1.-dif*.7)*(.8+.3*sin(t*1.5+h*20.));        // molten cracks on the night side
  col+=vec3(.2,.8,.85)*pow(1.-max(n.z,0.),3.)*.7;}
 // forge ring: tilted plane through the moon
 vec3 nr=vec3(0.,1.,.28);nr.xy*=rot(-.38);nr=normalize(nr);
 float tr=-dot(ro,nr)/dot(rd,nr);
 if(tr>0.&&tr<hit){vec3 p=ro+rd*tr;float r=length(p);
  vec3 ax=normalize(cross(nr,vec3(0,0,1))),ay=cross(nr,ax);
  float a=atan(dot(p,ay),dot(p,ax));
  float band=smoothstep(1.35,1.45,r)*smoothstep(2.15,1.8,r);
  float lines=.45+.55*noise(vec3(r*28.,0.,0.));
  float flow=.55+.9*pow(noise(vec3(cos(a-t*.35)*5.,sin(a-t*.35)*5.,r*6.)),3.)*2.;
  vec3 rc=mix(vec3(1.,.55,.18),vec3(.25,.85,.9),smoothstep(1.4,2.05,r));
  col+=rc*band*lines*flow*.6;}
 col*=1.-.72*clamp(scroll*1.4,0.,1.);          // stay readable behind text
 col*=1.-.28*dot(uv,uv);
 col=pow(max(col,0.),vec3(.92));
 gl_FragColor=vec4(col+(hash(vec3(gl_FragCoord.xy,t))-.5)/255.,1.);
}`;
const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
const pr = gl.createProgram();
gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { c.remove(); return; }
gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
const a = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
const U = n => gl.getUniformLocation(pr, n), uRes = U("res"), uT = U("t"), uM = U("mouse"), uS = U("scroll");
let mx = 0, my = 0, sx = 0, sy = 0, last = 0, quality = 1, slow = 0, fast = 0;
addEventListener("pointermove", e => { mx = e.clientX/innerWidth-.5; my = .5-e.clientY/innerHeight; });
const draw = ms => {
  // half-to-most resolution keeps phones cool
  const k = Math.min(devicePixelRatio, 1.5) * (innerWidth < 700 ? .6 : .75) * quality, w = innerWidth*k|0, h = innerHeight*k|0;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; gl.viewport(0,0,w,h); }
  sx += (mx-sx)*.05; sy += (my-sy)*.05;
  gl.uniform2f(uRes, w, h); gl.uniform1f(uT, ms/1000 % 600 + 20); gl.uniform2f(uM, sx, sy);
  gl.uniform1f(uS, Math.min(scrollY/innerHeight, 1));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};
if (still) { draw(0); addEventListener("scroll", () => draw(0)); addEventListener("resize", () => draw(0)); return; }
let prev = 0;
// if frames arrive late, lower the resolution; raise it again when the device keeps up
const loop = ms => {
  const gap = ms - prev; prev = ms;
  if (gap < 250) { if (gap > 28) { slow++; fast = 0; } else if (gap < 19) { fast++; slow = 0; } }
  if (slow > 20 && quality > .4) { quality -= .15; slow = 0; }
  if (fast > 300 && quality < 1) { quality += .15; fast = 0; }
  if (ms-last > 30) { draw(ms); last = ms; }
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
})();
