/**
 * `npm run camera:check` — renders one frame of every shot type, for both
 * characters, with the real motion clips loaded, and writes a contact sheet.
 *
 * Framing bugs are invisible in code and obvious in a picture: a closeup that
 * crops the crown, an over-the-shoulder with no shoulder in it, a clip that
 * turns the speaker away from camera. A full render takes ~15 minutes, so this
 * exists to check framing in about one.
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = process.env.OUT_DIR ?? '/tmp';
// Same clips the pipeline loads, so animation-driven framing is exercised.
const motions={}; for (const f of fs.readdirSync(path.join(ROOT,'assets','motions'))) if (f.endsWith('.fbx')) motions[f.replace(/\.fbx$/,'')]='file://'+ROOT+'/assets/motions/'+f;
const CASES=[['a','wide','excited','Waving Gesture'],['b','closeup','annoyed',null],
             ['a','overShoulder','smug','Telling A Secret'],['b','overShoulder','surprised',null],
             ['a','walkTalk','happy',null],['b','lowAngle','confused',null]];
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--allow-file-access-from-files']});
const p=await b.newPage(); await p.setViewport({width:1080,height:1920});
p.on('pageerror',e=>console.log('[err]',String(e).slice(0,300)));
await p.goto('file://'+ROOT+'/render3d/index.html?engine=vrm&ss=1',{waitUntil:'networkidle0'});
await p.waitForFunction('window.__ready===true');
const shots=CASES.map(([who,type,emotion,animation],i)=>({index:i,speakerId:who,emotion,type,animation,duration:3,cues:[],backdrop:0}));
const plan={set:'meadow',motions,backdrops:[],
  cast:[{id:'a',seed:1,kind:'boy',avatar:'file://'+ROOT+'/assets/avatars/Rosh.vrm'},
        {id:'b',seed:2,kind:'girl',avatar:'file://'+ROOT+'/assets/avatars/Roxi.vrm'}], shots};
await p.evaluate(`window.__d=window.Scene.setup(${JSON.stringify(plan)})`);
await p.evaluate('window.__d');
for (const s of shots){ await p.evaluate(`window.Scene.renderFrame(${s.index},1.6)`);
  fs.writeFileSync(path.join(OUT, `camera-${s.index}.png`), await p.screenshot({type:'png'})); }
console.log(`wrote ${shots.length} frames to ${OUT}/camera-*.png`);
console.log('order:', CASES.map(c=>`${c[0]}/${c[1]}`).join('  '));
await b.close();
