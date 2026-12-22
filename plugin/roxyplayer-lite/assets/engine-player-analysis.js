/** Selected/visible track metadata and optional analysis orchestration.
 * Existing player behavior; the mounted Player remains the state owner.
 */
import { MAX_INPUT, MAX_SCRATCH_SECONDS, readLocalMetadata, readRemoteMetadata, canAnalyzeDuration, hasScratch, forgetFile, waveformDurationMatches } from './engine-media.js?ver=1.0.10';
import { clean, displayMetadata } from './engine-tracks.js?ver=1.0.10';
import { paintCover } from './engine-view.js?ver=1.0.10';

let waveformProviderPromise;
function loadWaveformProvider() {
	return waveformProviderPromise ||= import('./engine-waveform.js?ver=1.0.10').catch(error=>{waveformProviderPromise=null;throw error;});
}
let legacyProviderPromise;
function loadLegacyProvider() {
	return legacyProviderPromise ||= import('./engine-analysis.js?ver=1.0.10').catch(error=>{legacyProviderPromise=null;throw error;});
}

export function readMetadata(player, track) {
	if(!track?.url||track.demo||track.metadataChecked||track.metadataPending||player.disposed) return;
	// Native metadata may already supply everything needed. Otherwise read
	// bounded ID3 ranges for the selected or visible track, not all files.
	if(track.customArtwork&&track.titleOverride!==null&&track.artistOverride!==null) {
		track.metadataChecked=true; return;
	}
	track.metadataPending=true;
	const signal=player.lifetime.signal;
	Promise.resolve().then(async()=>{
		if(signal.aborted) return;
		const tags=track.file?await readLocalMetadata(track.file,signal):await readRemoteMetadata(track.src,signal);
		if(!signal.aborted&&!tags.deferred) { track.metadataChecked=true; player.applyTags(track,tags); }
	}).catch(()=>{}).finally(()=>{ track.metadataPending=false; });
}

export function applyTags(player, track,tags) {
	if(player.disposed) return;
	if(tags.metadataTitle) track.autoTitle=clean(tags.metadataTitle);
	if(tags.metadataArtist) track.autoArtist=clean(tags.metadataArtist);
	displayMetadata(track);
	if(tags.coverBlob&&!track.embeddedUrl) {
		// Limit retained embedded cover bytes across a long playlist.
		const limit=16*1024*1024;
		while(player.coverBytes+tags.coverBlob.size>limit) {
			const victim=[...player.coverCache.keys()].find(item=>item!==player.track);
			if(!victim) break;
			const entry=player.coverCache.get(victim);
			URL.revokeObjectURL(victim.embeddedUrl);
			victim.embeddedUrl='';
			victim.metadataChecked=false;
			player.coverBytes-=entry;
			player.coverCache.delete(victim);
			player.updateRow(player.trackIndices.get(victim));
		}
		if(player.coverBytes+tags.coverBlob.size<=limit) {
			track.embeddedUrl=URL.createObjectURL(tags.coverBlob);
			player.coverCache.set(track,tags.coverBlob.size);
			player.coverBytes+=tags.coverBlob.size;
		}
	}
	if(player.track===track) {
		player.title.textContent=track.title;
		player.artist.textContent=track.artist;
		player.updateWindowCaption();
		paintCover(player.coverHolder,track);
	}
	player.updateRow(player.trackIndices.get(track));
	if (player.track === track) player.notifyMetadata();
}

export function cancelAnalysis(player) {
	player.analysisController?.abort();
	if(player.analysisTrack)forgetFile(player.analysisTrack);
	player.analysisController=null;
	player.analysisTrack=null;
	player.analysisDuration=null;
	player.analysisComplete=false;
	player.analysisWantsScratch=false;
	player.analysisTask=null;
	if(player.statusCode==='statusAnalyzing')player.setStatus(player.track?.peaks?'statusAudio':'statusProgress');
}

export function legacyEligible(player, track,duration,forceScratch) {
	if(!canAnalyzeDuration(duration)||track.legacyUnavailable||
		(track.file&&track.file.size>MAX_INPUT))return false;
	if(forceScratch) {
		if(track.scratchUnavailable||duration>MAX_SCRATCH_SECONDS)return false;
	} else if(player.analysisComplete||track.savedWaveformDuration!==null||
		(track.peaks&&duration>MAX_SCRATCH_SECONDS))return false;
	return !(hasScratch(track)&&track.peaks);
}

export function prepare(player, forceScratch=false) {
	const track=player.track;
	if(player.disposed||!track?.url||track.demo||!player.visible)return null;
	player.readMetadata(track);
	// Native metadata is authoritative, but saved peaks do not need the
	// legacy PCM duration/size admission. Long recordings remain eligible.
	const duration=player.audio?.duration;
	if(player.audio?.readyState<1||!Number.isFinite(duration)||duration<=0)return null;
	if(player.analysisTask) {
		if(forceScratch)player.analysisWantsScratch=true;
		return player.analysisTask;
	}
	const wantsSaved=!!track.waveformRef&&!track.waveformChecked;
	if(!wantsSaved&&!player.legacyEligible(track,duration,forceScratch))return null;
	const controller=new AbortController(),signal=controller.signal;
	player.analysisController=controller;
	player.analysisTrack=track;
	player.analysisDuration=duration;
	player.analysisWantsScratch=forceScratch;
	const current=()=>!signal.aborted&&!player.disposed&&player.track===track&&player.analysisController===controller;
	if(!track.peaks)player.setStatus('statusAnalyzing');
	player.analysisTask=Promise.resolve().then(async()=>{
		if(!current())return {state:'cancelled'};
		if(wantsSaved) {
			let saved;
			try {
				const provider=await loadWaveformProvider();
				saved=current()?await provider.readSavedWaveform(track.waveformRef,signal):{state:'cancelled'};
			} catch {saved={state:'unavailable'};}
			if(!current())return {state:'cancelled'};
			if(saved.state==='deferred'||saved.state==='cancelled')return saved;
			track.waveformChecked=true;
			if(saved.state==='ready'&&waveformDurationMatches(saved.duration,player.audio.duration)) {
				track.peaks=saved.peaks;
				track.savedWaveformDuration=saved.duration;
				player.setStatus('statusAudio');
				player.redraw();
				// No automatic full-file decoding just to prewarm scratching.
				// An explicit vinyl gesture may still request eligible PCM.
				if(!player.analysisWantsScratch)return {state:'saved'};
			}
		}
		if(!current())return {state:'cancelled'};
		const actual=player.audio.duration;
		if(!player.legacyEligible(track,actual,player.analysisWantsScratch))return {state:'skipped'};
		try {
			const provider=await loadLegacyProvider();
			return current()?await provider.analyzeTrack(track,signal,actual):{state:'cancelled'};
		} catch {return {state:'unavailable',reason:'decoder'};}
	}).then(result=>{
		if(!current())return;
		if(result.tags)player.applyTags(track,result.tags);
		if(result.state==='ready') {
			// Keep an authoritative saved waveform even when explicit scratch
			// preparation also computes legacy peaks from decoded PCM.
			if(track.savedWaveformDuration===null)track.peaks=result.peaks;
			track.scratchUnavailable=!result.scratchEligible;
			if(result.scratchEligible&&!player.scratch)player.cancelScratchPreload();
			player.analysisComplete=true;
			player.setStatus('statusAudio');
			player.redraw();
		} else if(result.state!=='saved') {
			if(result.state==='unavailable') {
				track.legacyUnavailable=true;
				player.analysisComplete=true;
			}
			if(!track.peaks) {
				player.setStatus('statusProgress');
				if(result.state==='unavailable'&&!player.messageCode)
					player.setMessage('waveformUnavailable');
			}
		}
	}).catch(()=>{
		if(current()&&!track.peaks)player.setStatus('statusProgress');
	}).finally(()=>{
		if(player.analysisController===controller) {
			player.analysisTask=null;
			player.analysisWantsScratch=false;
		}
	});
	return player.analysisTask;
}

