/**
 * Admin browser runner for the durable upload queue. One site-wide automatic
 * lease; the existing bounded RP-08.5 worker performs all audio decoding.
 * No frontend script, scheduled task, or server audio processing.
 */
(() => {
	const config=window.djroxyplayerWaveformQueue;
	if(!config?.generation||!document.body)return;
	const tr=key=>Object.prototype.hasOwnProperty.call(config.strings||{},key)?config.strings[key]:config.strings?.error||'Waveform generation could not finish.';
	const endpoint=new URL(config.ajaxUrl,location.href);
	const workerUrl=new URL(config.workerUrl,location.href);
	if(endpoint.origin!==location.origin||workerUrl.origin!==location.origin)return;

	let active=null,polling=false,paused=false,suspended=false,stopped=false,pollTimer=null;
	let panel=null,ui=null,view=null,claimController=null;
	const showStatus=config.showStatus===true;
	// Dismissals follow this admin browser tab across eligible screens, not other users.
	const dismissalKey='djroxyplayer-waveform-dismissed:'+endpoint.href+':'+config.viewerId;
	const dismissed=new Set();
	if(showStatus) {
		try {
			const saved=JSON.parse(sessionStorage.getItem(dismissalKey)||'[]');
			if(Array.isArray(saved))saved.slice(-100).filter(Number.isSafeInteger).forEach(id=>dismissed.add(id));
		} catch {}
	}
	function dismiss(id) {
		if(!Number.isSafeInteger(id)||id<1)return;
		dismissed.add(id);
		while(dismissed.size>100)dismissed.delete(dismissed.values().next().value);
		try {sessionStorage.setItem(dismissalKey,JSON.stringify([...dismissed]));} catch {}
	}
	window.djroxyplayerAutoWaveformBusy=false;
	const node=(tag,cls,text)=>{
		const el=document.createElement(tag);
		if(cls)el.className=cls;
		if(text)el.textContent=text;
		return el;
	};
	function initPanel() {
		if(panel)return true;
		// Never append a floating panel to the document body or unrelated screens.
		const mount=document.querySelector('#wpbody-content .wrap');
		if(!showStatus||!mount)return false;
		panel=node('section');
		panel.id='djroxyplayer-waveform-queue';
		panel.setAttribute('aria-label',tr('title'));
		panel.hidden=true;
		const title=node('strong','rpwq-title',tr('title'));
		const file=node('p','rpwq-file');
		const status=node('p','rpwq-status');
		status.setAttribute('role','status');
		status.setAttribute('aria-live','polite');
		const bar=node('div','rpwq-progress');
		const meter=node('progress');
		meter.max=100;meter.value=0;
		meter.setAttribute('aria-label',tr('progress'));
		const percent=node('span','rpwq-percent');
		bar.append(meter,percent);
		const actions=node('div','rpwq-actions');
		const toggle=node('button','button button-small',tr('pause'));
		toggle.type='button';
		const link=node('a','',tr('manage'));
		const hide=node('button','button-link',tr('dismiss'));
		hide.type='button';
		actions.append(toggle,link,hide);
		panel.append(title,file,status,bar,actions);
		const heading=mount.querySelector('h1');
		if(heading?.parentElement===mount)heading.after(panel);
		else mount.prepend(panel);
		ui={file,status,bar,meter,percent,toggle,link,hide};
		toggle.addEventListener('click',()=>{
			if(paused) {
				paused=false;stopped=false;
				panel.hidden=true;schedule(0);
			} else if(active&&!active.saving&&!active.finishing) {
				paused=true;
				const job=active;
				finish(job);
				release(job);
				render('paused',job,job.percent);
			}
		});
		hide.addEventListener('click',()=>{
			dismiss(view?.id);
			panel.hidden=true;
		});
		return true;
	}
	function render(code,item=null,value=null) {
		if(suspended||!showStatus||!initPanel())return;
		view=item;
		panel.hidden=false;
		ui.file.textContent=item?.title||'';
		ui.file.hidden=!item?.title;
		if(ui.status.textContent!==tr(code))ui.status.textContent=tr(code);
		ui.bar.hidden=value===null;
		if(value!==null) {
			ui.meter.value=Math.max(0,Math.min(100,Math.floor(value)));
			ui.percent.textContent=ui.meter.value+'%';
		}
		ui.toggle.hidden=!active&&!paused;
		ui.toggle.disabled=!!(active?.saving||active?.finishing);
		ui.toggle.textContent=paused?tr('resume'):tr('pause');
		const destination=new URL(item?.url||config.manageUrl,location.href);
		ui.link.hidden=destination.origin!==location.origin;
		if(!ui.link.hidden)ui.link.href=destination.href;
		ui.hide.hidden=!!active||paused;
	}
	function hidePanel(){if(panel)panel.hidden=true;}
	const requestCodes=new Set(['authorization','changed','invalid','busy','source','connection','error','saveUnknown']);
	class QueueRequestError extends Error {
		constructor(code){super(code);this.code=requestCodes.has(code)?code:'error';}
	}
	const makeError=code=>new QueueRequestError(code);
	async function request(operation,fields={},signal=null,keepalive=false) {
		const controller=new AbortController();
		const abort=()=>controller.abort();
		if(signal?.aborted)throw makeError('changed');
		signal?.addEventListener('abort',abort,{once:true});
		const timeout=setTimeout(abort,20000);
		try {
			const body=new URLSearchParams({action:'djroxyplayer_waveform_queue',_ajax_nonce:config.nonce,operation,...fields});
			const response=await fetch(endpoint.href,{method:'POST',body,signal:controller.signal,keepalive,
				credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'same-origin'});
			if(response.status===401||response.status===403) {
				try {await response.body?.cancel();} catch {}
				throw makeError('authorization');
			}
			if(!response.body)throw makeError('connection');
			const reader=response.body.getReader(),bytes=new Uint8Array(16384);
			let used=0;
			try {
				while(true) {
					const {done,value}=await reader.read();
					if(done)break;
					if(used+value.byteLength>bytes.length)throw makeError('connection');
					bytes.set(value,used);used+=value.byteLength;
				}
			} finally {await reader.cancel().catch(()=>{});reader.releaseLock();}
			const data=JSON.parse(new TextDecoder().decode(bytes.subarray(0,used)));
			if(!response.ok||data?.success!==true)throw makeError(data?.data?.code||'connection');
			return data.data;
		} catch(error) {
			if(error instanceof QueueRequestError)throw error;
			throw makeError(signal?.aborted?'changed':'connection');
		} finally {
			clearTimeout(timeout);
			signal?.removeEventListener('abort',abort);
		}
	}
	function release(job) {
		if(job?.lease)void request('release',{lease:job.lease},null,true).catch(()=>{});
	}
	function schedule(delay=12000) {
		clearTimeout(pollTimer);
		if(!paused&&!suspended&&!stopped&&!active)pollTimer=setTimeout(poll,delay);
	}
	function finish(job) {
		if(active!==job)return false;
		clearTimeout(job.timeout);
		clearInterval(job.renew);
		job.worker?.terminate();
		job.worker=null;
		job.controller.abort();
		active=null;
		window.djroxyplayerAutoWaveformBusy=polling;
		return true;
	}
	function lost(job,code) {
		if(!finish(job))return;
		release(job);
		if(code==='authorization')stopped=true;
		render(code,job,null);
		schedule(20000);
	}
	const validData=data=>data?.version===config.generation.version&&data.algorithm===config.generation.algorithm&&
		Number.isFinite(data.duration)&&data.duration>0&&data.duration<=config.generation.maxSeconds&&
		Array.isArray(data.peaks)&&data.peaks.length===config.generation.points&&data.peaks.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
	async function failed(job,code) {
		if(active!==job||job.saving||job.finishing)return;
		job.finishing=true;
		if(ui)ui.toggle.disabled=true;
		job.worker?.terminate();job.worker=null;
		clearTimeout(job.timeout);
		clearInterval(job.renew);
		try {
			await request('failed',{lease:job.lease,code},job.controller.signal);
			if(!finish(job))return;
			if(code==='unsupported')stopped=true; // leave queued for another browser
			render(code,job,null);
			schedule(3000);
		} catch(error){lost(job,error.code||'connection');}
	}
	async function save(job,waveform) {
		if(active!==job||job.saving||job.finishing)return;
		job.saving=true;
		job.worker?.terminate();job.worker=null;
		clearTimeout(job.timeout);
		clearInterval(job.renew);
		render('save',job,99);
		try {
			const result=await request('save',{lease:job.lease,ticket:job.source.ticket,waveform_json:JSON.stringify(waveform)},job.controller.signal,true);
			if(result?.state!=='saved')throw makeError('error');
			if(!finish(job))return;
			render('saved',job,100);
			schedule(4500);
		} catch(error) {
			// A lost save response may mean it already succeeded. The next
			// claim rechecks persisted peaks instead of overwriting them.
			lost(job,error.code==='authorization'?'authorization':'saveUnknown');
		}
	}
	function start(result) {
		const source=result.source;
		const job={id:source?.id,title:result.title,url:result.url,lease:result.lease,source,
			controller:new AbortController(),worker:null,timeout:null,renew:null,percent:0,saving:false,finishing:false};
		active=job;window.djroxyplayerAutoWaveformBusy=true;
		render('prepare',job,0);
		if(!source||source.kind!=='media'||!Number.isSafeInteger(source.id)||source.id<1||
			typeof source.url!=='string'||typeof source.ticket!=='string'||typeof job.lease!=='string') {
			void failed(job,'error');return;
		}
		if(!window.isSecureContext||typeof Worker!=='function') {
			void failed(job,'unsupported');return;
		}
		try {
			job.worker=new Worker(workerUrl.href,{type:'module',name:'djroxyplayer-upload-waveform'});
			job.worker.onerror=()=>{void failed(job,'unsupported');};
			job.worker.onmessageerror=()=>{void failed(job,'error');};
			job.worker.onmessage=({data})=>{
				if(active!==job||job.saving||job.finishing)return;
				if(data?.type==='progress') {
					if(['scan','decode'].includes(data.phase)&&Number.isFinite(data.percent)) {
						job.percent=Math.max(job.percent,Math.min(99,data.percent));
						render(data.phase,job,job.percent);
					}
				} else if(data?.type==='complete'&&validData(data.waveform)) {
					void save(job,data.waveform);
				} else if(data?.type==='error') {
					const codes=['unsupported','network','changed','format','limit','decoder','duration','timeout'];
					void failed(job,codes.includes(data.code)?data.code:'error');
				} else void failed(job,'error');
			};
			job.timeout=setTimeout(()=>{void failed(job,'timeout');},config.timeout);
			let renewing=false;
			job.renew=setInterval(async()=>{
				if(active!==job||job.saving||job.finishing||renewing)return;
				renewing=true;
				try {await request('renew',{lease:job.lease},job.controller.signal);}
				catch(error){if(!job.saving&&!job.finishing)lost(job,error.code||'connection');}
				finally{renewing=false;}
			},45000);
			// Same generator and source constraints as the manual admin path.
			job.worker.postMessage({url:source.url,kind:source.kind,size:source.size,modified:source.modified,duration:source.duration});
		} catch {void failed(job,'unsupported');}
	}
	async function poll() {
		if(active||polling||paused||suspended||stopped)return;
		if(document.hidden||window.djroxyplayerManualWaveformBusy){schedule();return;}
		polling=true;window.djroxyplayerAutoWaveformBusy=true;
		claimController=new AbortController();
		let delay=12000;
		try {
			const result=await request('claim',{},claimController.signal);
			if(suspended||paused) {
				if(result?.state==='ready')release(result);
				return;
			}
			if(result?.state==='ready')start(result);
			else if(result?.state==='failed') {
				if(!dismissed.has(result.id))render(result.code,result,null);
				else hidePanel();
				delay=20000;
			} else if(result?.state==='busy') {
				hidePanel();delay=15000;
			} else if(result?.state==='scanning') {
				hidePanel();delay=3000;
			} else hidePanel();
		} catch(error) {
			if(!suspended) {
				if(error.code==='authorization'){stopped=true;render('authorization',null,null);}
				else if(panel&&!panel.hidden)render('connection',view,null);
				delay=30000;
			}
		} finally {
			polling=false;claimController=null;
			window.djroxyplayerAutoWaveformBusy=!!active;
			if(!active)schedule(delay);
		}
	}
	document.addEventListener('visibilitychange',()=>{
		if(!document.hidden&&!active&&!polling&&!paused&&!stopped)schedule(500);
	});
	window.addEventListener('pagehide',()=>{
		suspended=true;clearTimeout(pollTimer);
		claimController?.abort();
		if(active&&!active.saving) {
			const job=active;finish(job);release(job);
		}
		// If a save has started, allow that bounded keepalive request to settle.
		// Otherwise the lease expires, and a later admin page rechecks the job.
	});
	window.addEventListener('pageshow',event=>{
		if(event.persisted){suspended=false;if(!active)schedule(1000);}
	});
	schedule(1200);
})();
