/**
 * Shared presentation from Baseline 01. Static approved markup and SVGs only.
 * Dynamic strings are escaped or set through textContent.
 */
import { N } from './engine-media.js?ver=0.0.26';
import { APPEARANCE_DEFAULTS, THEMES, WAVE_STYLES, PLAYER_RADII, WAVE_HEIGHT_MIN, WAVE_HEIGHT_MAX, WAVE_HEIGHT_STEP } from './contract.js?ver=0.0.26';

export const WAVEFORM_VIEW_WIDTH = 720;
export const $ = (selector, root) => root.querySelector(selector);
export const esc = (x) => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=(n)=>{if(!Number.isFinite(n))return'--:--';n=Math.max(0,Math.floor(n));const h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')};
const icons = {
  "logo": "<path d=\"M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.3\" stroke-linecap=\"round\"/>",
  "play": "<path d=\"M8 5.2a1 1 0 0 1 1.5-.85l11 6.8a1 1 0 0 1 0 1.7l-11 6.8A1 1 0 0 1 8 18.8Z\" fill=\"currentColor\" stroke=\"none\"/>",
  "pause": "<rect x=\"6\" y=\"4.5\" width=\"4\" height=\"15\" rx=\"1\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"14\" y=\"4.5\" width=\"4\" height=\"15\" rx=\"1\" fill=\"currentColor\" stroke=\"none\"/>",
  "volume": "<path d=\"M4 9h4l5-4v14l-5-4H4zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "mute": "<path d=\"M4 9h4l5-4v14l-5-4H4zm12 0 5 6m0-6-5 6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "back": "<path d=\"M3 10a9 9 0 1 1 3 8M3 4v6h6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"12.5\" y=\"14.8\" font-family=\"Arial,sans-serif\" font-size=\"7.6\" font-weight=\"bold\" text-anchor=\"middle\" fill=\"currentColor\">10</text>",
  "forward": "<path d=\"M21 10a9 9 0 1 0-3 8m3-14v6h-6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"11.5\" y=\"14.8\" font-family=\"Arial,sans-serif\" font-size=\"7.6\" font-weight=\"bold\" text-anchor=\"middle\" fill=\"currentColor\">10</text>",
  "next": "<path d=\"m5 5 12 7-12 7zm14 0v14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>",
  "prev": "<path d=\"m19 5-12 7 12 7zM5 5v14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>",
  "repeat": "<path d=\"m17 2 4 4-4 4m4-4H7a4 4 0 0 0-4 4v1m4 11-4-4 4-4m-4 4h14a4 4 0 0 0 4-4v-1\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "shuffle": "<path d=\"M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c1.7 0 3-1.6 4-3.5M14 9.5C15 7.5 16.3 6 18 6h3m-4-4 4 4-4 4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "upload": "<path d=\"M12 16V4m-5 5 5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "check": "<path d=\"m5 12 4 4L19 6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "plus": "<path d=\"M12 5v14M5 12h14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/>",
  "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\"/><path d=\"M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2\" stroke=\"currentColor\" fill=\"none\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>",
  "moon": "<path d=\"M20 15.4A9 9 0 0 1 8.6 4a9 9 0 1 0 11.4 11.4Z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\"/>",
  "monitor": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"13\" rx=\"2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\"/><path d=\"M12 17v4m-4 0h8\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\"/>",
  "sliders": "<path d=\"M4 6h16M4 12h16M4 18h16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><circle cx=\"9\" cy=\"6\" r=\"2\" fill=\"white\" stroke=\"currentColor\" stroke-width=\"1.6\"/><circle cx=\"15\" cy=\"12\" r=\"2\" fill=\"white\" stroke=\"currentColor\" stroke-width=\"1.6\"/><circle cx=\"8\" cy=\"18\" r=\"2\" fill=\"white\" stroke=\"currentColor\" stroke-width=\"1.6\"/>",
  "info": "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\"/><path d=\"M12 11v5m0-8h.01\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/>",
  "file": "<path d=\"M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M10 15h.01\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "popout": "<path d=\"M13 4h7v7m0-7L10 14m8-1v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"
};
export const icon = (name,size=18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icons[name] || ''}</svg>`;
const button = (name,label,cls='') => `<button class="roxyplayer-icon-btn${cls?' roxyplayer-'+cls:''}" type="button" data-roxyplayer-action="${name}" aria-label="${esc(label)}" title="${esc(label)}">${icon(name)}</button>`;

export function markup(id,playlist,popup=false){return `<div class="roxyplayer-player-main"><div class="roxyplayer-track-header"><div class="roxyplayer-art" role="slider" tabindex="0" aria-label="Vinyl jog wheel: hold to pause, turn clockwise or counterclockwise to scratch; arrow keys seek" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" title="Hold and turn the vinyl to scratch. Release to resume playback."><svg class="roxyplayer-vinyl-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs><radialGradient id="${id}-vinylCore" cx="50%" cy="50%" r="58%"><stop offset="0%" stop-color="#484d58"/><stop offset="7%" stop-color="#0e1014"/><stop offset="30%" stop-color="#181b22"/><stop offset="58%" stop-color="#06070a"/><stop offset="82%" stop-color="#1b1f26"/><stop offset="100%" stop-color="#0a0b0f"/></radialGradient></defs><circle cx="50" cy="50" r="49" fill="url(#${id}-vinylCore)"/><circle cx="50" cy="50" r="41" fill="none" stroke="#ffffff14" stroke-width="7" stroke-dasharray="1 4"/><circle cx="50" cy="50" r="33" fill="none" stroke="#ffffff12" stroke-width="1.8"/><circle cx="50" cy="50" r="23" fill="none" stroke="#ffffff10" stroke-width="1.5"/><circle cx="50" cy="50" r="7" fill="#d9dbe0"/><circle cx="50" cy="50" r="2.2" fill="#090b0f"/></svg><span class="roxyplayer-art-disc"></span><span class="roxyplayer-art-cover"><span class="roxyplayer-art-label"></span></span><span class="roxyplayer-art-index"></span></div><div class="roxyplayer-track-info"><div class="roxyplayer-track-kicker">${playlist?'From the collection':'Featured recording'}</div><h3 class="roxyplayer-track-title"></h3><div class="roxyplayer-track-artist"></div></div><button type="button" class="roxyplayer-play-primary" data-roxyplayer-action="play" aria-label="Play" title="Play">${icon('play',22)}</button></div><div class="roxyplayer-wave-wrap"><svg class="roxyplayer-wave-svg" viewBox="0 0 ${WAVEFORM_VIEW_WIDTH} 100" preserveAspectRatio="none" aria-hidden="true"></svg><span class="roxyplayer-playhead"></span><input class="roxyplayer-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Playback position"></div><div class="roxyplayer-times"><span class="roxyplayer-elapsed">0:00</span><span class="roxyplayer-duration">0:00</span></div></div><div class="roxyplayer-live-message" role="status" aria-live="polite"></div><div class="roxyplayer-control-bar"><div class="roxyplayer-control-group">${playlist?button('prev','Previous track'):button('back','Back 10 seconds','jump-btn')}${playlist?button('next','Next track'):button('forward','Forward 10 seconds','jump-btn')}<span class="roxyplayer-tiny-divider"></span><div class="roxyplayer-volume-group">${button('volume','Mute')}<input class="roxyplayer-volume" type="range" min="0" max="1" step="0.01" value="0.8" aria-label="Volume"></div></div><div class="roxyplayer-control-group"><span class="roxyplayer-status"></span>${playlist?button('shuffle','Shuffle'):''}${button('repeat','Repeat')}${!popup?button('popout','Open in separate window','popout-icon'):''}<span class="roxyplayer-format"></span><span class="roxyplayer-credit">${icon('logo',15)} Roxy Player</span></div></div>${playlist?'<div class="roxyplayer-playlist-head"><span class="roxyplayer-collection-record" aria-hidden="true" hidden><img class="roxyplayer-collection-label" alt="" decoding="async" hidden></span><span class="roxyplayer-collection-name">Playlist</span><span class="roxyplayer-collection-count"></span></div><div class="roxyplayer-track-list" aria-label="Playlist tracks"></div>':''}<audio preload="metadata"></audio>`}

export const rowMarkup = (t,i) => `<button type="button" class="roxyplayer-track-row" data-roxyplayer-action="track" data-roxyplayer-index="${i}"><span class="roxyplayer-track-no"></span><span class="roxyplayer-mini-art" aria-hidden="true"><svg class="roxyplayer-mini-vinyl" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="49" fill="#0c0e12"/><circle cx="50" cy="50" r="40" fill="none" stroke="#ffffff15" stroke-width="7" stroke-dasharray="1 4"/><circle cx="50" cy="50" r="23" fill="none" stroke="#ffffff12" stroke-width="1.5"/><circle cx="50" cy="50" r="8" fill="#d9dbe0"/><circle cx="50" cy="50" r="2.3" fill="#090b0f"/></svg><span class="roxyplayer-mini-cover roxyplayer-art-local"></span></span><span class="roxyplayer-list-info"><span class="roxyplayer-list-title">${esc(t.title)}</span><span class="roxyplayer-list-artist">${esc(t.artist)}</span></span><span class="roxyplayer-list-time"></span><span class="roxyplayer-row-play"></span></button>`;

const defaultVinylSVG="<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"roxyplayer-fallback-vinyl\" viewBox=\"0 0 160 160\" aria-hidden=\"true\" focusable=\"false\" font-family=\"system-ui, sans-serif\"><circle cx=\"80\" cy=\"80\" r=\"77\" fill=\"#090909\" stroke=\"#444\" /><circle cx=\"80\" cy=\"80\" r=\"38\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"40\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"42\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"44\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"46\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"48\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"50\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"52\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"54\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"56\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"58\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"60\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"62\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"64\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"66\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"68\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"70\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"72\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" /><circle cx=\"80\" cy=\"80\" r=\"34\" fill=\"var(--roxyplayer-accent)\" /><text x=\"80\" y=\"87\" font-size=\"21\" font-weight=\"900\" text-anchor=\"middle\" fill=\"var(--roxyplayer-accent-ink)\" class=\"roxyplayer-fallback-title\">ROXY</text><circle cx=\"80\" cy=\"80\" r=\"2\" fill=\"#111\" /></svg>";
function vinylTitleLines(title,limit=12,maxLines=3){
 const words=title.trim().replace(/\s+/gu,' ').split(' '),lines=[];let line='';
 for(const word of words){
  const chars=Array.from(word);
  if(line&&Array.from(line+' '+word).length<=limit){line+=' '+word;continue}
  if(line){lines.push(line);line=''}
  for(let i=0;i<chars.length;i+=limit){const chunk=chars.slice(i,i+limit).join('');if(i+limit<chars.length)lines.push(chunk);else line=chunk}
 }
 if(line)lines.push(line);
 if(lines.length>maxLines){lines.length=maxLines;lines[maxLines-1]=Array.from(lines[maxLines-1]).slice(0,limit-1).join('')+'…'}
 return lines;
}
function showFallback(el,t,on){
 const holder=el.parentElement;holder.classList.toggle('roxyplayer-uses-fallback',on);
 let svg=holder.querySelector(':scope > .roxyplayer-fallback-vinyl');
 if(!on){if(svg)svg.setAttribute('hidden','');return}
 const title=t.metadataTitle||'',artist=t.metadataArtist||'',key=JSON.stringify([title,artist]);
 if(!svg){holder.insertAdjacentHTML('beforeend',defaultVinylSVG);svg=holder.querySelector(':scope > .roxyplayer-fallback-vinyl')}
 svg.removeAttribute('hidden');
 if(svg.dataset.roxyplayerLabel===key)return;
 svg.dataset.roxyplayerLabel=key;
 const text=svg.querySelector('.roxyplayer-fallback-title');
 text.replaceChildren();text.setAttribute('x','80');text.setAttribute('text-anchor','middle');text.setAttribute('y','80');
 if(!title){text.setAttribute('font-size','21');text.setAttribute('font-weight','900');text.setAttribute('y','87');text.textContent='ROXY';return}
 const titleLines=vinylTitleLines(title,12,artist?2:3),artistLines=artist?vinylTitleLines(artist,15,2):[];
 const titleSize=titleLines.length===1?Math.min(15,100/Math.max(1,Array.from(titleLines[0]).length)):10.4;
 const artistSize=8.3, titleStep=titleSize*1.17,artistStep=artistSize*1.17;
 const append=(line,size,weight,y)=>{
  const span=document.createElementNS('http://www.w3.org/2000/svg','tspan');span.setAttribute('x','80');span.setAttribute('y',String(y));span.setAttribute('font-size',String(size));span.setAttribute('font-weight',String(weight));span.setAttribute('dominant-baseline','central');span.textContent=line;text.append(span);
  // Fit each line within the circular label, symmetrically around x=80.
  const dy=Math.abs(y-80)+size*.48,available=2*Math.sqrt(Math.max(0,31*31-dy*dy));
  try{const measured=span.getComputedTextLength();if(measured>available){span.setAttribute('textLength',String(available));span.setAttribute('lengthAdjust','spacingAndGlyphs')}}catch(e){}
 };
 if(artistLines.length){
  // Center the entire typographic block, not just the individual baselines.
  // The title and artist use a consistent gap and the same horizontal axis.
  const titleHeight=titleSize+(titleLines.length-1)*titleStep,artistHeight=artistSize+(artistLines.length-1)*artistStep,gap=5.5;
  const top=80-(titleHeight+gap+artistHeight)/2;
  titleLines.forEach((line,i)=>append(line,titleSize,780,top+titleSize/2+i*titleStep));
  artistLines.forEach((line,i)=>append(line,artistSize,570,top+titleHeight+gap+artistSize/2+i*artistStep));
 }else{
  // Without an artist, center the title block vertically as well as horizontally.
  // Keep the tiny spindle behind the lettering for readability.
  const first=80-(titleLines.length-1)*titleStep/2;
  titleLines.forEach((line,i)=>append(line,titleSize,780,first+i*titleStep));
 }
 // Restore the original spindle above the label, but behind the text.
 const hole=svg.lastElementChild;if(hole!==text&&hole?.tagName.toLowerCase()==='circle')svg.insertBefore(hole,text);
}

/** Select custom -> embedded -> centered metadata -> ROXY. A broken image
 * is skipped for this holder, without changing source metadata.
 */
export function paintCover(el,t) {
	if (!el) return;
	const candidates = [...new Set([t.customArtwork, t.embeddedUrl, t.embeddedArtwork].filter(Boolean))];
	const key = JSON.stringify([candidates, t.metadataTitle, t.metadataArtist]);
	const changed=el._roxyplayerCoverKey !== key;
	if (changed) {
		el._roxyplayerCoverKey = key;
		el._roxyplayerFailedCovers = new Set();
	}
	const url = candidates.find(value => !el._roxyplayerFailedCovers.has(value));
	let img = el.querySelector('.roxyplayer-cover-image');
	if (!url) {
		img?.remove();
		el.classList.remove('roxyplayer-has-cover');
		showFallback(el,t,true);
		return;
	}
	const sameSource=img?.getAttribute('src')===url;
	if(sameSource&&!changed) {
		showFallback(el,t,!el.classList.contains('roxyplayer-has-cover'));
		return;
	}
	if (!img) {
		img = el.ownerDocument.createElement('img');
		img.className = 'roxyplayer-cover-image';
		if(el.classList.contains('roxyplayer-mini-cover'))img.loading='lazy';
		img.alt = '';
		img.draggable = false;
		img.decoding = 'async';
		el.append(img);
	}
	img.onload = () => {
		if (img.getAttribute('src') !== url || el._roxyplayerCoverKey !== key) return;
		el.classList.add('roxyplayer-has-cover');
		showFallback(el,t,false);
	};
	img.onerror = () => {
		if (img.getAttribute('src') !== url || el._roxyplayerCoverKey !== key) return;
		el._roxyplayerFailedCovers.add(url);
		img.remove();
		el.classList.remove('roxyplayer-has-cover');
		paintCover(el,t);
	};
	// Metadata may arrive while the same image is still loading. Rebind
	// the handlers to the new key without restarting that image request.
	if(sameSource&&img.complete) {
		if(img.naturalWidth>0)img.onload();
		else img.onerror();
		return;
	}
	el.classList.remove('roxyplayer-has-cover');
	showFallback(el,t,true);
	if(!sameSource)img.src = url;
}

export function drawWave(wave,t,id,waveStyle){const uid=id+'-clip';let base='',played='';if(!t.peaks){base=`<rect class="roxyplayer-wave-idle" x="0" y="48" width="${WAVEFORM_VIEW_WIDTH}" height="4" rx="2"/>`;played=`<rect class="roxyplayer-wave-fill" x="0" y="48" width="${WAVEFORM_VIEW_WIDTH}" height="4" rx="2"/>`}else if(waveStyle==='line'){const coords=t.peaks.map((v,i)=>`${(i/(N-1)*WAVEFORM_VIEW_WIDTH).toFixed(2)},${(50+(i%2===0?-1:1)*v*43).toFixed(2)}`).join(' ');base=`<polyline class="roxyplayer-wave-line" points="${coords}"/>`;played=`<polyline class="roxyplayer-wave-line roxyplayer-played" points="${coords}"/>`}else{const shapes=t.peaks.map((v,i)=>{const h=Math.max(2,v*92);return `<rect x="${i*4+.4}" y="${(50-h/2).toFixed(2)}" width="2.65" height="${h.toFixed(2)}" rx="${waveStyle==='rounded'?1.325:.2}"/>`}).join('');base=`<g class="roxyplayer-wave-idle">${shapes}</g>`;played=`<g class="roxyplayer-wave-fill">${shapes}</g>`}wave.innerHTML=`<defs><clipPath id="${uid}"><rect class="roxyplayer-progress-clip" x="0" y="0" width="0" height="100"/></clipPath></defs>${base}<g clip-path="url(#${uid})">${played}</g>`}

export const palettes={dark:{'player-bg':'#17191d','player-deep':'#111317','player-surface':'#22252a','player-line':'#34373f','player-text':'#f8f8fa','player-muted':'#a8abb5','wave-idle':'#555963','player-hover':'#2b2e34'},light:{'player-bg':'#ffffff','player-deep':'#f7f7f8','player-surface':'#ededf0','player-line':'#dfe0e4','player-text':'#191b20','player-muted':'#60636e','wave-idle':'#c3c6cd','player-hover':'#e9eaed'}};
function rgb(hex){return[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]}
function luminance(a){return a.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0)}
function adaptWave(hex,light){const color=rgb(hex),bg=light?[255,255,255]:[23,25,29],L=luminance(bg);let c=color;for(let i=0;i<30;i++){const l=luminance(c),r=(Math.max(l,L)+.05)/(Math.min(l,L)+.05);if(r>=4.5)break;c=c.map(v=>Math.round(light?v*.90:v+(255-v)*.12))}return'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')}

export const defaults = Object.freeze({
	...APPEARANCE_DEFAULTS, accent: APPEARANCE_DEFAULTS.accent.toLowerCase(),
});

/** Keep sparse, typed overrides; an invalid property inherits rather than
 * replacing another valid setting. This mirrors Settings::sanitize_overrides. */
export function appearanceOverrides(input = {}) {
	const a = input && typeof input === 'object' && !Array.isArray(input) ? { ...input } : {};
	const out = {};
	if (THEMES.includes(a.theme)) out.theme = a.theme;
	if (typeof a.accent === 'string' && /^#[\da-f]{6}$/i.test(a.accent) && a.accent.length === 7) out.accent = a.accent.toLowerCase();
	if (WAVE_STYLES.includes(a.waveStyle)) out.waveStyle = a.waveStyle;
	if (Number.isInteger(a.waveHeight) && a.waveHeight >= WAVE_HEIGHT_MIN && a.waveHeight <= WAVE_HEIGHT_MAX && a.waveHeight % WAVE_HEIGHT_STEP === 0) out.waveHeight = a.waveHeight;
	if (PLAYER_RADII.includes(a.cornerRadius)) out.cornerRadius = a.cornerRadius;
	if (typeof a.showArtwork === 'boolean') out.showArtwork = a.showArtwork;
	if (typeof a.showBranding === 'boolean') out.showBranding = a.showBranding;
	return out;
}

/** Shared precedence for previews: individual property, global, default. */
export function resolveAppearance(global = {}, overrides = {}) {
	return { ...defaults, ...appearanceOverrides(global), ...appearanceOverrides(overrides) };
}

export function appearance(input = {}) {
	return resolveAppearance(input);
}

export function paintAppearance(root, deck, a, media, popup) {
	const effective = a.theme === 'auto' ? (media.matches ? 'dark' : 'light') : a.theme;
	for (const [k,v] of Object.entries(palettes[effective])) root.style.setProperty('--roxyplayer-'+k,v);
	root.style.setProperty('--roxyplayer-accent',a.accent);
	const ink=luminance(rgb(a.accent))>=Math.sqrt(.0525)-.05?'#000000':'#ffffff';
	root.style.setProperty('--roxyplayer-accent-ink',ink);
	root.style.setProperty('--roxyplayer-accent-hover',ink==='#000000'?'brightness(1.05)':'brightness(.91)');
	root.style.setProperty('--roxyplayer-wave-fill',adaptWave(a.accent,effective==='light'));
	root.style.setProperty('--roxyplayer-wave-height',a.waveHeight+'px');
	root.style.setProperty('--roxyplayer-radius',a.cornerRadius+'px');
	deck.classList.toggle('roxyplayer-light',effective==='light');
	deck.classList.toggle('roxyplayer-hide-art',!a.showArtwork);
	deck.classList.toggle('roxyplayer-show-brand',a.showBranding);
	if (popup) {
		root.style.colorScheme=effective;
		const theme = root.ownerDocument.querySelector('meta[name="theme-color"]');
		const scheme = root.ownerDocument.querySelector('meta[name="color-scheme"]');
		if (theme) theme.content=palettes[effective]['player-bg'];
		if (scheme) scheme.content=effective;
	}
}
