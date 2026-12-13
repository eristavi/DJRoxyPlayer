/** Shared, strict MP3 frame and file layout validation. No decoder or network. */
const fail=code=>{throw new Error(code);};
const ascii=(b,at,s)=>at>=0&&at+s.length<=b.length&&Array.from(s).every((c,i)=>b[at+i]===c.charCodeAt(0));
import { MP3_MAX_TAG_BYTES } from './contract.js?ver=0.0.25';
const MAX_TAG=MP3_MAX_TAG_BYTES;

const HIGH=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0];
const LOW=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];

/** MPEG-1, MPEG-2 and MPEG-2.5 Layer III. VBR is permitted; mixed
 * sample rates/channel counts, reserved headers and free format are not. */
export function frameHeader(bytes,at=0) {
	if(at+4>bytes.length||bytes[at]!==255||(bytes[at+1]&224)!==224)fail('format');
	const version=(bytes[at+1]>>3)&3,layer=(bytes[at+1]>>1)&3;
	const index=bytes[at+2]>>4,rateIndex=(bytes[at+2]>>2)&3;
	if(version===1||layer!==1||rateIndex===3||(bytes[at+3]&3)===2)fail('format');
	const bitrate=(version===3?HIGH:LOW)[index];
	if(!bitrate)fail('format');
	const rate=[44100,48000,32000][rateIndex]/(version===3?1:version===2?2:4);
	const channels=(bytes[at+3]>>6)===3?1:2;
	const samples=version===3?1152:576;
	const length=Math.floor((version===3?144000:72000)*bitrate/rate)+((bytes[at+2]>>1)&1);
	const side=version===3?(channels===1?17:32):(channels===1?9:17);
	const crc=(bytes[at+1]&1)?0:2;
	if(length<4+crc+side||length>2048)fail('format');
	return {version,rate,channels,samples,length};
}

export async function layout(source) {
	const header=await source.read(0,9);
	if(header.length!==10||source.total<16)fail('format');
	let start=0,end=source.total;
	if(ascii(header,0,'ID3')) {
		if(header[3]<2||header[3]>4||header[4]===255||[6,7,8,9].some(i=>header[i]&128))fail('format');
		const tag=header[6]*2097152+header[7]*16384+header[8]*128+header[9];
		if(tag>MAX_TAG)fail('limit');
		const footer=header[3]===4&&(header[5]&16)?10:0;
		start=10+tag+footer;
		if(start+4>end)fail('format');
		if(footer) {
			const bytes=await source.read(start-10,start-1);
			if(!ascii(bytes,0,'3DI')||bytes[3]!==header[3]||bytes[4]!==header[4]||
				[5,6,7,8,9].some(i=>bytes[i]!==header[i]))fail('format');
		}
	}
	if(end-start>=128) {
		const tail=await source.read(end-128,end-1);
		if(ascii(tail,0,'TAG'))end-=128;
	}
	if(end-start<8)fail('format');
	const format=frameHeader(await source.read(start,start+3));
	return {start,end,format};
}

