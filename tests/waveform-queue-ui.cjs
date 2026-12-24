/** Local isolated queue regression: fake DOM, clock, worker and AJAX.
 * Run: node tests/waveform-queue-ui.cjs. Does not require WordPress or a browser.
 */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../plugin/djroxyplayer-lite/assets/waveform-queue.js'),'utf8');
const origin='https://djroxyplayer.test';
const ready={state:'ready',title:'Test audio',lease:'lease',source:{kind:'media',id:10,url:origin+'/test.mp3',ticket:'ticket'}};
const failed={state:'failed',id:10,title:'Test audio',code:'format'};
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.handlers={};this.hidden=false;this.textContent='';}
  append(...els){els.forEach(el=>{el.parentElement=this;this.children.push(el);});}
  prepend(el){el.parentElement=this;this.children.unshift(el);}
  after(el){const p=this.parentElement;el.parentElement=p;p.children.splice(p.children.indexOf(this)+1,0,el);}
  querySelector(sel){return sel==='h1'?this.children.find(el=>el.tag==='h1'):null;}
  setAttribute(){}
  addEventListener(name,fn){this.handlers[name]=fn;}
  click(){this.handlers.click?.();}
  find(fn){return fn(this)?this:this.children.map(el=>el.find(fn)).find(Boolean);}
}
const session=new Map();
async function setup(showStatus,responses,hasMount=true){
  const body=new Element('body'),mount=new Element('div');
  mount.append(new Element('h1'));body.append(mount);
  const timers=new Map(),ops=[];let serial=0,worker;
  const config={showStatus,viewerId:1,ajaxUrl:origin+'/admin-ajax.php',workerUrl:origin+'/worker.js',manageUrl:origin+'/manage',nonce:'test-nonce',timeout:30000,generation:{version:1,algorithm:'normalized-peak-180-v1',points:180,maxSeconds:1000},strings:{title:'Waveforms',prepare:'Preparing',decode:'Decoding',save:'Saving',saved:'Saved',pause:'Pause',resume:'Resume',paused:'Paused',dismiss:'Dismiss',manage:'Manage',format:'Format error',progress:'Progress',error:'Error'}};
  const window={djroxyplayerWaveformQueue:config,isSecureContext:true,addEventListener(){}};
  const context={window,document:{body,hidden:false,querySelector:()=>hasMount?mount:null,createElement:t=>new Element(t),addEventListener(){}},location:new URL(origin+'/wp-admin/example.php'),URL,URLSearchParams,AbortController,Uint8Array,TextDecoder,console,
    sessionStorage:{getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,v)},
    setTimeout:(fn,delay)=>{const id=++serial;timers.set(id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id),
    setInterval:()=>++serial,clearInterval(){},
    Worker:class{constructor(){worker=this;}postMessage(){this.onmessage({data:{type:'progress',phase:'decode',percent:42}});}terminate(){}},
    fetch:async(_url,options)=>{
      const p=options.body,op=p.get('operation');ops.push(op);assert.equal(p.get('_ajax_nonce'),'test-nonce');
      const data=op==='claim'?(responses.shift()||{state:'idle'}):op==='save'?{state:'saved'}:{state:'pending'};
      return new Response(JSON.stringify({success:true,data}));
    }};
  vm.runInNewContext(source,context);
  async function flush(){for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));}
  async function tick(delay){const [id,t]=[...timers].find(([,t])=>t.delay===delay)||[];assert.ok(t,'timer '+delay);timers.delete(id);t.fn();await flush();}
  await tick(1200);
  return {ops,tick,flush,mount,body,panel:()=>body.find(el=>el.id==='djroxyplayer-waveform-queue'),worker:()=>worker};
}
(async()=>{
  let t=await setup(false,[ready]);
  assert.equal(t.panel(),undefined);
  assert.ok(t.worker());
  t.worker().onmessage({data:{type:'complete',waveform:{version:1,algorithm:'normalized-peak-180-v1',duration:10,peaks:Array(180).fill(.5)}}});
  await t.flush();
  assert.deepEqual(t.ops.slice(0,2),['claim','save']);
  assert.equal(t.panel(),undefined);
  console.log('PASS silent claim, decode and save; no mounted panel');

  t=await setup(true,[ready,ready]);
  const panel=t.panel(); assert.equal(panel.parentElement,t.mount);
  assert.equal(panel.hidden,false);assert.equal(panel.find(e=>e.tag==='progress').value,42);
  const toggle=panel.find(e=>e.textContent==='Pause');toggle.click();await t.flush();
  assert.equal(toggle.textContent,'Resume');assert.ok(t.ops.includes('release'));
  toggle.click();await t.tick(0);
  assert.equal(toggle.textContent,'Pause');assert.equal(t.ops.filter(op=>op==='claim').length,2);
  console.log('PASS inline progress and pause/release/resume');

  t=await setup(true,[failed]);
  t.panel().find(e=>e.textContent==='Dismiss').click();
  assert.equal(t.panel().hidden,true);
  t=await setup(true,[failed]);
  assert.equal(t.panel(),undefined);
  console.log('PASS dismissal survives same-user tab navigation');

  t=await setup(true,[{state:'busy'}]);
  assert.equal(t.panel(),undefined);
  console.log('PASS queue busy state stays silent');

  t=await setup(true,[ready],false);
  assert.equal(t.panel(),undefined);assert.ok(t.worker());
  console.log('PASS no mount fails closed without interrupting processing');
})().catch(err=>{console.error(err);process.exitCode=1;});
