import {execSync} from 'child_process'; import fs from 'fs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)), sh=c=>execSync(c,{maxBuffer:1e8});
const shot=n=>fs.writeFileSync(`out/${n}.png`,sh('adb exec-out screencap -p')), key=k=>sh('adb shell input keyevent '+k);
async function cdp(cmds){ const l=await (await fetch('http://localhost:9222/json')).json(), t=l.find(p=>p.type==='page'); if(!t) throw new Error('no page');
  const w=new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{w.onopen=r;w.onerror=()=>j(new Error('ws'))}); let last;
  for(let i=0;i<cmds.length;i++) last=await new Promise((r,j)=>{ const to=setTimeout(()=>j(new Error('timeout')),40000); w.onclose=()=>j(new Error('closed')); w.onmessage=m=>{const d=JSON.parse(m.data); if(d.id===i+1){clearTimeout(to);r(d)}}; w.send(JSON.stringify({id:i+1,...cmds[i]})); });
  w.onclose=null; return [last,w]; }
async function ev(x){ const [r,w]=await cdp([{method:'Runtime.evaluate',params:{expression:x,awaitPromise:true,returnByValue:true}}]); w.close(); return r.result?.result?.value ?? JSON.stringify(r); }
async function until(x,ms=30000){ const t=Date.now(); while(Date.now()-t<ms){ if(await ev(x)===true) return true; await sleep(700); } return false; }
const $=i=>`document.getElementById('${i}')`, step=async(n,f)=>{try{console.log(n,'=>',await f())}catch(e){console.log(n,'ERR',e.message)}};
await step('state',()=>ev(`JSON.stringify([location.href,navigator.userAgent,!!window.PposhaApp,${$('loadTxt')}.innerText,getComputedStyle(${$('loading')}).display,document.querySelector('#vid').videoWidth,document.querySelector('.ver').textContent,typeof ImageCapture])`));
const open=`!${$('preview')}.hidden`, shut=`${$('preview')}.hidden`;
// 가상 폰은 느려서 얼굴 인식 모델만 막고(필터 모드) 나머지를 시험
let keep; await step('reload',async()=>{ const r=await cdp([{method:'Network.enable'},{method:'Network.setBlockedURLs',params:{urls:['*face_landmarker*']}},{method:'Page.reload'}]); keep=r[1]; await sleep(6000); return until(`${$('loading')}.style.display==='none'`,60000); });
await step('volume up shoots',async()=>{await sleep(2000);key(24);const r=await until(open);await sleep(1500);shot('2-shot');return r});
await step('volume up again saves',async()=>{key(24);const r=await until(shut);await sleep(700);shot('3-saved');return [r,await ev(`${$('msg')}.textContent`)]});
await step('volume down shoots',async()=>{await sleep(1500);key(25);return until(open)});
await step('back closes preview',async()=>{key(4);return until(shut)});
await step('remote Enter shoots',async()=>{await sleep(1500);key(66);const r=await until(open);if(r)key(4);return [r,await until(shut)]});
await step('video',async()=>{await ev(`document.querySelector('[data-m=video]').click()`);await sleep(1000);key(24);await until(`${$('bShot')}.classList.contains('rec')`);await sleep(5000);key(24);const a=await until(open);await sleep(1500);shot('4-video');key(24);const c=await until(shut,40000);return [a,c,await ev(`${$('msg')}.textContent`)]});
await step('share',async()=>{await ev(`document.querySelector('[data-m=photo]').click()`);await sleep(1500);key(24);await until(open);await ev(`${$('pvShare')}.click()`);await sleep(6000);shot('5-share');key(4);await sleep(2500);key(4);return until(shut)});
await step('gallery picker',async()=>{const [x,y]=JSON.parse(await ev(`(()=>{const r=${$('bGallery')}.getBoundingClientRect();return JSON.stringify([(r.x+r.width/2)*devicePixelRatio,(r.y+r.height/2)*devicePixelRatio])})()`));sh(`adb shell input tap ${Math.round(x)} ${Math.round(y+63)}`);await sleep(6000);shot('6-pick');const f=sh('adb shell dumpsys activity activities').toString().match(/topResumedActivity.*/)?.[0];key(4);await sleep(2500);return f});
await step('scan pdf',async()=>{await ev(`location.href='./scan/'`);await sleep(5000);await ev(`(async()=>{const c=document.createElement('canvas');c.width=600;c.height=800;const x=c.getContext('2d');x.fillStyle='#333';x.fillRect(0,0,600,800);x.fillStyle='#fff';x.fillRect(60,60,480,680);x.fillStyle='#000';x.font='40px sans-serif';x.fillText('TEST',200,300);await loadBlob(await new Promise(r=>c.toBlob(r)))})()`);await sleep(4000);await ev(`${$('pdf')}.click()`);await sleep(3000);shot('7-scan');const m=await ev(`${$('msg')}.textContent`);key(4);await sleep(4000);return [m,await ev('location.href')]});
await step('back at home exits',async()=>{key(4);await sleep(2000);return sh('adb shell dumpsys activity activities').toString().match(/topResumedActivity.*/)?.[0]});
process.exit(0);
