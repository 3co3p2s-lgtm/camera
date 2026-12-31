import {execSync} from 'child_process'; import fs from 'fs';
let PORT=9222; const sleep=ms=>new Promise(r=>setTimeout(r,ms)), sh=c=>execSync(c,{maxBuffer:1e8});
const shot=n=>fs.writeFileSync(`out/${n}.png`,sh('adb exec-out screencap -p')), key=k=>sh('adb shell input keyevent '+k);
async function cdp(cmds){ const l=await (await fetch(`http://localhost:${PORT}/json`)).json(), t=l.find(p=>p.type==='page'&&(PORT===9222||p.url.includes('/camera/'))); if(!t) throw new Error('no page');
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
// 캘린더 연결: 크롬의 설치 안내 화면에서 버튼을 눌러 주소를 넘기고, 가짜 서버로 로그인·사진 보내기까지
const EX='https://script.google.com/macros/s/TEST_ab-1/exec', own=PORT;
const tapText=async(t,n=12)=>{for(let i=0;i<n;i++){try{sh('adb shell uiautomator dump /sdcard/u.xml');const x=sh('adb shell cat /sdcard/u.xml').toString();const m=x.match(new RegExp('text="'+t+'"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"','i'));if(m){sh(`adb shell input tap ${(+m[1]+ +m[3])>>1} ${(+m[2]+ +m[4])>>1}`);return true}}catch(e){}await sleep(1500)}return false};
await step('chrome hands calendar over',async()=>{
  sh(`adb shell "echo 'chrome --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line"`);sh('adb shell am set-debug-app --persistent com.android.chrome');
  sh('adb shell am start -a android.intent.action.VIEW -d "https://3co3p2s-lgtm.github.io/camera/app/?link=1" -p com.android.chrome');await sleep(25000);shot('a1-chrome');
  sh('adb forward tcp:9223 localabstract:chrome_devtools_remote');PORT=9223;
  try{await ev(`localStorage.setItem('cp_exec','${EX}');location.reload()`);await sleep(6000);await ev(`document.getElementById('go').scrollIntoView({block:'center'})`);await sleep(1000);shot('a2-chrome');
    const [x,y]=JSON.parse(await ev(`(()=>{const r=document.getElementById('go').getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2])})()`));
    const [,w]=await cdp([{method:'Input.dispatchTouchEvent',params:{type:'touchStart',touchPoints:[{x,y}]}},{method:'Input.dispatchTouchEvent',params:{type:'touchEnd',touchPoints:[]}}]);w.close();
  }finally{PORT=own}
  await sleep(5000);shot('a3-dialog');return tapText('연결')});
const D={photos:[],days:[],settings:{'시작일':'2024-01-01'},places:[],wishes:[],memos:[],events:[],coupons:[],capsules:[],questions:[],extra:{},version:'t'};
const MOCK=`(()=>{const f=window.fetch;window.fetch=(u,o)=>String(u).startsWith('https://script.google.com')?Promise.resolve(new Response(JSON.stringify({ok:true,data:JSON.parse(o.body).fn==='reverseGeocode'?JSON.parse(o.body).args[1].map(()=>({addr:'서울',short:'서울'})):${JSON.stringify(D)}}))):f(u,o)})()`;
let keep2; await step('calendar login',async()=>{await sleep(8000);const at=await ev(`JSON.stringify([location.href,localStorage.getItem('cp_exec')])`);
  const r=await cdp([{method:'Network.enable'},{method:'Network.setBlockedURLs',params:{urls:['*face_landmarker*']}},{method:'Page.enable'},{method:'Page.addScriptToEvaluateOnNewDocument',params:{source:MOCK}},{method:'Page.reload'}]);keep2=r[1];await until(`!!document.querySelector('#pin')`);await sleep(1500);shot('a4-login');
  await ev(`(async()=>{document.querySelector('#pin').value='0000';await doLogin();await pickMe('1');await new Promise(r=>setTimeout(r,1500))})()`);return [at,await ev(`document.querySelector('#login').hidden`)]});
await step('photo to calendar',async()=>{await ev(`location.href='../'`);await sleep(4000);await until(`${$('loading')}.style.display==='none'`,60000);await sleep(2500);key(24);await until(open);await sleep(1200);shot('a5-preview');
  await ev(`${$('pvCouple')}.click()`);await until(shut);const n=await ev(`${$('bCouple')}.textContent`);await sleep(500);await ev(`${$('bCouple')}.click()`);await sleep(4000);const ok=await until(`!!(S.cp&&S.cp.items.length===1)`,40000);await sleep(1500);shot('a6-calendar');return [n,ok,await ev(`JSON.stringify(S.cp.items.map(i=>[i.file.size,i.meta]))`)]});
await step('calendar save + back',async()=>{const r=await ev(`(async()=>{const c=document.createElement('canvas');c.width=c.height=300;await saveFiles([new File([await new Promise(r=>c.toBlob(r,'image/jpeg'))],'우리캘린더_시험.jpg',{type:'image/jpeg'})]);return document.body.innerText.match(/.*갤러리에 저장.*/)?.[0]})()`);key(4);await sleep(1500);const m=await ev(`document.querySelector('#modal').hidden`);key(4);await sleep(4000);return [r,m,await ev('location.href')]});
await step('back at home exits',async()=>{key(4);await sleep(2000);return sh('adb shell dumpsys activity activities').toString().match(/topResumedActivity.*/)?.[0]});
process.exit(0);
