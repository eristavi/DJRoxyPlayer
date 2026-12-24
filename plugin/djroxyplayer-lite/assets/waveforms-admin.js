/** Native single-select audio picker and administrator-only generation. */
(() => {
	const root=document.querySelector('[data-djroxyplayer-waveform-admin]');
	if(!root)return;
	const config=window.djroxyplayerWaveformGeneration;
	const form=root.querySelector('form');
	const source=root.querySelector('#roxy-waveform-source');
	const mediaRow=root.querySelector('[data-djroxyplayer-media-row]');
	const urlRow=root.querySelector('[data-djroxyplayer-url-row]');
	const id=root.querySelector('#roxy-waveform-id');
	const url=root.querySelector('#roxy-waveform-url');
	const title=root.querySelector('[data-djroxyplayer-picked-title]');
	const button=root.querySelector('[data-djroxyplayer-pick-audio]');
	const generate=root.querySelector('[data-djroxyplayer-generate]');
	const cancel=root.querySelector('[data-djroxyplayer-cancel-generation]');
	const progress=root.querySelector('[data-djroxyplayer-generation-progress]');
	const meter=progress?.querySelector('progress');
	const percent=progress?.querySelector('[data-djroxyplayer-generation-percent]');
	const status=root.querySelector('[data-djroxyplayer-generation-status]');
	const previousStatus=root.querySelector('[data-djroxyplayer-saved-status]');
	const clearStatus=()=>{if(previousStatus)previousStatus.hidden=true;if(status)status.textContent='';if(progress)progress.hidden=true;};
	const tr=key=>Object.prototype.hasOwnProperty.call(config?.strings||{},key)?config.strings[key]:config?.strings?.error||'Waveform generation failed.';
	class RequestError extends Error {
		constructor(code,message,serverRejected=false) {super(message);this.code=code;this.serverRejected=serverRejected;}
	}
	const failure=code=>new RequestError(code,tr(code));
	let active=null,frame=null;
	const sync=()=>{
		const media=source.value==='media';
		mediaRow.hidden=!media;urlRow.hidden=media;
		id.disabled=!!active||!media;url.disabled=!!active||media;
	};
	const lock=busy=>{
		source.disabled=busy;button.disabled=busy;
		generate.disabled=busy||!config;
		cancel.disabled=!busy;
		for(const field of form.querySelectorAll('button[type="submit"],input[type="file"],textarea'))field.disabled=busy;
		sync();
	};
	const report=(message,value=null)=>{
		status.textContent=message;
		if(value!==null) {
			progress.hidden=false;
			meter.value=Math.max(0,Math.min(100,Math.floor(value)));
			percent.textContent=meter.value+'%';
		}
	};
	source.addEventListener('change',()=>{sync();clearStatus();});sync();
	id.addEventListener('input',()=>{title.textContent='';clearStatus();});
	url.addEventListener('input',clearStatus);
	const remove=root.querySelector('[data-djroxyplayer-remove-waveform]');
	remove?.addEventListener('click',event=>{if(!window.confirm(remove.dataset.confirm))event.preventDefault();});
	button.addEventListener('click',()=>{
		if(active||!window.wp?.media)return;
		if(!frame) {
			frame=wp.media({title:button.dataset.title,button:{text:button.dataset.button},library:{type:'audio'},multiple:false});
			frame.on('select',()=>{
				const selection=frame.state().get('selection').toJSON();
				if(active||selection.length!==1||selection[0].type!=='audio'||!Number.isSafeInteger(Number(selection[0].id)))return;
				id.value=selection[0].id;title.textContent=selection[0].title||selection[0].filename||'';clearStatus();
			});
		}
		frame.open();
	});
	if(!generate||!cancel||!config?.generation)return;
	const validData=data=>data?.version===config.generation.version&&data.algorithm===config.generation.algorithm&&
		Number.isFinite(data.duration)&&data.duration>0&&data.duration<=config.generation.maxSeconds&&
		Array.isArray(data.peaks)&&data.peaks.length===config.generation.points&&data.peaks.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
	async function request(job,action,fields) {
		const endpoint=new URL(config.ajaxUrl,location.href);
		if(endpoint.origin!==location.origin)throw failure('request');
		const body=new URLSearchParams({action,_ajax_nonce:job.nonce,...fields});
		const controller=new AbortController();
		const abort=()=>controller.abort();
		if(job.controller.signal.aborted)throw failure('cancel');
		job.controller.signal.addEventListener('abort',abort,{once:true});
		const timer=setTimeout(abort,20000);
		try {
			const response=await fetch(endpoint.href,{method:'POST',body,signal:controller.signal,credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'same-origin'});
			if(!response.body)throw failure('request');
			const reader=response.body.getReader(),bytes=new Uint8Array(16384);
			let used=0;
			try {
				while(true) {
					const {done,value}=await reader.read();
					if(done)break;
					if(used+value.byteLength>bytes.length)throw failure('request');
					bytes.set(value,used);used+=value.byteLength;
				}
			} finally {await reader.cancel().catch(()=>{});reader.releaseLock();}
			const data=JSON.parse(new TextDecoder().decode(bytes.subarray(0,used)));
			if(!response.ok||data?.success!==true) {
				const code=data?.data?.code;
				if(data?.success===false&&typeof data.data?.message==='string'&&
					typeof code==='string'&&/^djroxyplayer_[a-z_]+$/.test(code)&&response.status<500) {
					throw new RequestError(code,data.data.message.slice(0,1000),code!=='djroxyplayer_waveform_uncertain');
				}
				throw failure('request');
			}
			return data.data;
		} finally {
			clearTimeout(timer);
			job.controller.signal.removeEventListener('abort',abort);
		}
	}
	function finish(job,message,value=null) {
		if(active!==job)return;
		clearTimeout(job.timer);
		job.worker?.terminate();
		job.controller.abort();
		active=null;
		window.djroxyplayerManualWaveformBusy=false;
		lock(false);
		report(message,value);
	}
	cancel.addEventListener('click',()=>{
		if(active&&!active.saving)finish(active,tr('cancel'));
	});
	form.addEventListener('submit',event=>{if(active)event.preventDefault();});
	window.addEventListener('pagehide',()=>{
		if(active)finish(active,tr(active.saving?'saveUnknown':'cancel'));
	});
	generate.addEventListener('click',async()=>{
		if(active)return;
		if(window.djroxyplayerAutoWaveformBusy){report(tr('autoBusy'));return;}
		if(!window.isSecureContext||typeof Worker!=='function') {report(tr('unsupported'));return;}
		const nonce=form.querySelector('input[name="_wpnonce"]')?.value;
		if(!nonce){report(tr('request'));return;}
		const selection={waveform_source:source.value,attachment_id:source.value==='media'?id.value:'0',audio_url:source.value==='url'?url.value:''};
		const job={nonce,controller:new AbortController(),worker:null,timer:null,saving:false};
		active=job;window.djroxyplayerManualWaveformBusy=true;clearStatus();lock(true);report(tr('prepare'),0);
		job.timer=setTimeout(()=>{if(active===job&&!job.saving)finish(job,tr('timeout'));},config.timeout);
		try {
			const details=await request(job,'djroxyplayer_waveform_prepare',selection);
			if(active!==job)return;
			if(!details||typeof details.url!=='string'||typeof details.ticket!=='string')throw failure('request');
			const workerUrl=new URL(config.workerUrl,location.href);
			if(workerUrl.origin!==location.origin)throw failure('unsupported');
			job.worker=new Worker(workerUrl.href,{type:'module',name:'djroxyplayer-waveform'});
			job.worker.onerror=()=>{if(!job.saving)finish(job,tr('unsupported'));};
			job.worker.onmessageerror=()=>{if(!job.saving)finish(job,tr('error'));};
			job.worker.onmessage=async({data})=>{
				if(active!==job||job.saving)return;
				if(data?.type==='progress') {
					if(['scan','decode'].includes(data.phase)&&Number.isFinite(data.percent))report(tr(data.phase),Math.min(99,data.percent));
					return;
				}
				if(data?.type==='error') {
					const known=['unsupported','network','changed','format','limit','decoder','duration','timeout'];
					finish(job,tr(known.includes(data.code)?data.code:'error'));return;
				}
				if(data?.type!=='complete'||!validData(data.waveform)){finish(job,tr('error'));return;}
				job.saving=true;
				job.worker.terminate();job.worker=null;
				clearTimeout(job.timer);
				cancel.disabled=true;report(tr('save'),99);
				try {
					const saved=await request(job,'djroxyplayer_waveform_save_generated',{
						waveform_source:details.kind,attachment_id:String(details.id),audio_url:details.kind==='url'?details.url:'',
						ticket:details.ticket,waveform_json:JSON.stringify(data.waveform),
					});
					if(active===job) {
						if(typeof saved?.message==='string')finish(job,saved.message,100);
						else finish(job,tr('saveUnknown'));
					}
				} catch(error) {
					if(active===job)finish(job,error instanceof RequestError&&error.serverRejected?error.message:tr('saveUnknown'));
				}
			};
			// Only the resolved source is sent to the worker, never the admin nonce or ticket.
			job.worker.postMessage({url:details.url,kind:details.kind,size:details.size,modified:details.modified,duration:details.duration});
		} catch(error) {
			if(active===job)finish(job,error instanceof RequestError?error.message:tr('error'));
		}
	});
	lock(false);
})();
