/** Approved fallback vinyl, artwork loading and label geometry. */
const defaultVinylSVG = [
	"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"djroxyplayer-fallback-vinyl\" viewBox=\"0 0 160 160\" aria-hidden=\"true\" focusable=\"false\" font-family=\"system-ui, sans-serif\">",
	"<circle cx=\"80\" cy=\"80\" r=\"77\" fill=\"#090909\" stroke=\"#444\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"38\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"40\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"42\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"44\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"46\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"48\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"50\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"52\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"54\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"56\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"58\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"60\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"62\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"64\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"66\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"68\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"70\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"72\" fill=\"none\" stroke=\"#303030\" stroke-width=\"0.7\" />",
	"<circle cx=\"80\" cy=\"80\" r=\"34\" fill=\"var(--djroxyplayer-accent)\" />",
	"<text x=\"80\" y=\"87\" font-size=\"15\" font-weight=\"900\" text-anchor=\"middle\" fill=\"var(--djroxyplayer-accent-ink)\" class=\"djroxyplayer-fallback-title\">DJROXY</text>",
	"<circle cx=\"80\" cy=\"80\" r=\"2\" fill=\"#111\" />",
	"</svg>",
].join('');
function vinylTitleLines(title, limit=12, maxLines=3) {
	const words = title.trim().replace(/\s+/gu,' ').split(' '), lines = [];
	let line = '';
	for (const word of words) {
		const chars = Array.from(word);
		if (line && Array.from(line+' '+word).length <= limit) {
			line += ' '+word;
			continue;
		}
		if (line) {
			lines.push(line);
			line = '';
		}
		for (let i=0; i<chars.length; i+=limit) {
			const chunk = chars.slice(i,i+limit).join('');
			if (i+limit < chars.length) lines.push(chunk);
			else line = chunk;
		}
	}
	if (line) lines.push(line);
	if (lines.length > maxLines) {
		lines.length = maxLines;
		lines[maxLines-1] = Array.from(lines[maxLines-1]).slice(0,limit-1).join('')+'…';
	}
	return lines;
}

function showFallback(el, t, on) {
	const holder = el.parentElement;
	holder.classList.toggle('djroxyplayer-uses-fallback',on);
	let svg = holder.querySelector(':scope > .djroxyplayer-fallback-vinyl');
	if (!on) {
		if (svg) svg.setAttribute('hidden','');
		return;
	}
	const title = t.metadataTitle||'', artist = t.metadataArtist||'';
	const key = JSON.stringify([title,artist]);
	if (!svg) {
		holder.insertAdjacentHTML('beforeend',defaultVinylSVG);
		svg = holder.querySelector(':scope > .djroxyplayer-fallback-vinyl');
	}
	svg.removeAttribute('hidden');
	if (svg.dataset.djroxyplayerLabel===key) return;
	svg.dataset.djroxyplayerLabel = key;
	const text = svg.querySelector('.djroxyplayer-fallback-title');
	text.replaceChildren();
	text.setAttribute('x','80');
	text.setAttribute('text-anchor','middle');
	text.setAttribute('y','80');
	if (!title) {
		text.setAttribute('font-size','15');
		text.setAttribute('font-weight','900');
		text.setAttribute('y','87');
		text.textContent = 'DJROXY';
		return;
	}
	const titleLines = vinylTitleLines(title,12,artist?2:3);
	const artistLines = artist ? vinylTitleLines(artist,15,2) : [];
	const titleSize = titleLines.length===1 ? Math.min(15,100/Math.max(1,Array.from(titleLines[0]).length)) : 10.4;
	const artistSize = 8.3, titleStep = titleSize*1.17, artistStep = artistSize*1.17;
	const append = (line,size,weight,y) => {
		const span = document.createElementNS('http://www.w3.org/2000/svg','tspan');
		span.setAttribute('x','80');
		span.setAttribute('y',String(y));
		span.setAttribute('font-size',String(size));
		span.setAttribute('font-weight',String(weight));
		span.setAttribute('dominant-baseline','central');
		span.textContent = line;
		text.append(span);
		// Fit each line within the circular label, symmetrically around x=80.
		const dy = Math.abs(y-80)+size*.48, available = 2*Math.sqrt(Math.max(0,31*31-dy*dy));
		try {
			const measured = span.getComputedTextLength();
			if (measured>available) {
				span.setAttribute('textLength',String(available));
				span.setAttribute('lengthAdjust','spacingAndGlyphs');
			}
		} catch(e) {}
	};
	if (artistLines.length) {
		// Center the entire typographic block, not just individual baselines.
		// The title and artist use a consistent gap and the same horizontal axis.
		const titleHeight = titleSize+(titleLines.length-1)*titleStep;
		const artistHeight = artistSize+(artistLines.length-1)*artistStep, gap = 5.5;
		const top = 80-(titleHeight+gap+artistHeight)/2;
		titleLines.forEach((line,i)=>append(line,titleSize,780,top+titleSize/2+i*titleStep));
		artistLines.forEach((line,i)=>append(line,artistSize,570,top+titleHeight+gap+artistSize/2+i*artistStep));
	} else {
		// Without an artist, center the title block vertically and horizontally.
		// Keep the tiny spindle behind the lettering for readability.
		const first = 80-(titleLines.length-1)*titleStep/2;
		titleLines.forEach((line,i)=>append(line,titleSize,780,first+i*titleStep));
	}
	// Restore the original spindle above the label, but behind the text.
	const hole = svg.lastElementChild;
	if (hole!==text && hole?.tagName.toLowerCase()==='circle') svg.insertBefore(hole,text);
}

/** Select custom -> embedded -> centered metadata -> DJROXY. A broken image
 * is skipped for this holder, without changing source metadata.
 */
export function paintCover(el,t) {
	if (!el) return;
	const candidates = [...new Set([t.customArtwork, t.embeddedUrl, t.embeddedArtwork].filter(Boolean))];
	const key = JSON.stringify([candidates, t.metadataTitle, t.metadataArtist]);
	const changed=el._djroxyplayerCoverKey !== key;
	if (changed) {
		el._djroxyplayerCoverKey = key;
		el._djroxyplayerFailedCovers = new Set();
	}
	const url = candidates.find(value => !el._djroxyplayerFailedCovers.has(value));
	let img = el.querySelector('.djroxyplayer-cover-image');
	if (!url) {
		img?.remove();
		el.classList.remove('djroxyplayer-has-cover');
		showFallback(el,t,true);
		return;
	}
	const sameSource=img?.getAttribute('src')===url;
	if(sameSource&&!changed) {
		showFallback(el,t,!el.classList.contains('djroxyplayer-has-cover'));
		return;
	}
	if (!img) {
		img = el.ownerDocument.createElement('img');
		img.className = 'djroxyplayer-cover-image';
		if(el.classList.contains('djroxyplayer-mini-cover'))img.loading='lazy';
		img.alt = '';
		img.draggable = false;
		img.decoding = 'async';
		el.append(img);
	}
	img.onload = () => {
		if (img.getAttribute('src') !== url || el._djroxyplayerCoverKey !== key) return;
		el.classList.add('djroxyplayer-has-cover');
		showFallback(el,t,false);
	};
	img.onerror = () => {
		if (img.getAttribute('src') !== url || el._djroxyplayerCoverKey !== key) return;
		el._djroxyplayerFailedCovers.add(url);
		img.remove();
		el.classList.remove('djroxyplayer-has-cover');
		paintCover(el,t);
	};
	// Metadata may arrive while the same image is still loading. Rebind
	// the handlers to the new key without restarting that image request.
	if(sameSource&&img.complete) {
		if(img.naturalWidth>0)img.onload();
		else img.onerror();
		return;
	}
	el.classList.remove('djroxyplayer-has-cover');
	showFallback(el,t,true);
	if(!sameSource)img.src = url;
}

