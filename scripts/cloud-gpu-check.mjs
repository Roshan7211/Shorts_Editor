// Cloud test: does headless Chrome get a real GPU for WebGL on this machine, and how fast is a three.js frame?
// Prints the WebGL renderer name (a name with "SwiftShader" or "llvmpipe" means slow software drawing), then times 60 frames.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].find((p) => fs.existsSync(p));
if (!CHROME) { console.error('No Chrome found'); process.exit(2); }
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
await page.setContent('<canvas id=c width=1080 height=1920></canvas>');
const info = await page.evaluate(async () => {
  const gl = document.getElementById('c').getContext('webgl2');
  if (!gl) return { ok: false };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  // 60 full-screen frames of a heavy-ish fragment shader, to compare machines.
  const vs = 'attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = 'precision highp float; uniform float t; void main(){ vec2 u=gl_FragCoord.xy/vec2(1080.,1920.); float s=0.; for(int i=0;i<200;i++){ s+=sin(u.x*float(i)+t)*cos(u.y*float(i)-t);} gl_FragColor=vec4(vec3(s*0.01+0.5),1.);}';
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tl = gl.getUniformLocation(pr, 't');
  const t0 = performance.now();
  for (let i = 0; i < 60; i++) { gl.uniform1f(tl, i * 0.1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  return { ok: true, renderer, msPerFrame: (performance.now() - t0) / 60 };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
const soft = /swiftshader|llvmpipe|software/i.test(info.renderer ?? '');
console.log(soft ? 'RESULT: SOFTWARE rendering (slow)' : info.ok ? 'RESULT: hardware GPU rendering' : 'RESULT: no WebGL');
