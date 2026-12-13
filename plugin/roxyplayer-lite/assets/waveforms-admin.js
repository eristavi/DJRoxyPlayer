/** Native single-select audio picker for the waveform import screen. */
(() => {
	const root=document.querySelector('[data-roxyplayer-waveform-admin]');
	if(!root)return;
	const source=root.querySelector('#roxy-waveform-source');
	const mediaRow=root.querySelector('[data-roxyplayer-media-row]');
	const urlRow=root.querySelector('[data-roxyplayer-url-row]');
	const id=root.querySelector('#roxy-waveform-id');
	const url=root.querySelector('#roxy-waveform-url');
	const title=root.querySelector('[data-roxyplayer-picked-title]');
	const button=root.querySelector('[data-roxyplayer-pick-audio]');
	const sync=()=>{
		const media=source.value==='media';
		mediaRow.hidden=!media;urlRow.hidden=media;
		id.disabled=!media;url.disabled=media;
	};
	source.addEventListener('change',sync);sync();
	id.addEventListener('input',()=>{title.textContent='';});
	const remove=root.querySelector('[data-roxyplayer-remove-waveform]');
	remove?.addEventListener('click',event=>{if(!window.confirm(remove.dataset.confirm))event.preventDefault();});
	button.addEventListener('click',()=>{
		if(!window.wp?.media)return;
		const frame=wp.media({title:button.dataset.title,button:{text:button.dataset.button},library:{type:'audio'},multiple:false});
		frame.on('select',()=>{
			const selection=frame.state().get('selection').toJSON();
			if(selection.length!==1||selection[0].type!=='audio'||!Number.isSafeInteger(Number(selection[0].id)))return;
			id.value=selection[0].id;title.textContent=selection[0].title||selection[0].filename||'';
		});
		frame.open();
	});
})();
