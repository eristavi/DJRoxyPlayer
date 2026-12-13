/** Optional bounded ID3 parser, adapted from immutable Baseline 01 (MIT).
 * Loaded only for metadata reads; native audio never awaits this module.
 */
import { MAX_METADATA_LENGTH, MP3_MAX_TAG_BYTES } from './contract.js?ver=0.0.36';
import { readSyncsafe } from './media-utils.js?ver=0.0.36';

// Read only the ID3 tag, independently of waveform analysis and file length.
// Supports the usual embedded picture frames in ID3v2.2, v2.3 and v2.4.
const MAX_ID3_BYTES=MP3_MAX_TAG_BYTES, MAX_COVER_BYTES=8*1024*1024;
const MAX_ID3_FRAMES=16384, MAX_TAG_TEXT_BYTES=16*1024;
const syncSafe=readSyncsafe;
const bigEndian=(b,o,n)=>{let v=0;for(let i=0;i<n;i++)v=v*256+b[o+i];return v};
const ascii=(b,o,n)=>String.fromCharCode(...b.subarray(o,o+n));
function deunsync(b){const out=new Uint8Array(b.length);let j=0;for(let i=0;i<b.length;i++){out[j++]=b[i];if(b[i]===255&&b[i+1]===0)i++}return out.subarray(0,j)}
function pictureType(b){
 if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(b.length>=8&&b[0]===137&&ascii(b,1,3)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10)return 'image/png';
 if(b.length>=6&&['GIF87a','GIF89a'].includes(ascii(b,0,6)))return 'image/gif';
 if(b.length>=12&&ascii(b,0,4)==='RIFF'&&ascii(b,8,4)==='WEBP')return 'image/webp';
 if(b.length>=14&&ascii(b,0,2)==='BM')return 'image/bmp';
 return null;
}
function parsePicture(b,version){
 if(b.length<6)return null;
 const encoding=b[0];if(encoding>3)return null;
 let pos=1;
 if(version===2){if(ascii(b,pos,3)==='-->')return null;pos+=3}
 else{const mimeEnd=b.indexOf(0,pos);if(mimeEnd<0||ascii(b,pos,Math.min(mimeEnd-pos,3))==='-->')return null;pos=mimeEnd+1}
 if(pos>=b.length)return null;
 const kind=b[pos++];let found=false;
 if(encoding===1||encoding===2){for(;pos+1<b.length;pos+=2){if(b[pos]===0&&b[pos+1]===0){pos+=2;found=true;break}}}
 else{const end=b.indexOf(0,pos);if(end>=0){pos=end+1;found=true}}
 if(!found||pos>=b.length||b.length-pos>MAX_COVER_BYTES)return null;
 const bytes=b.subarray(pos),mime=pictureType(bytes);if(!mime)return null;
 return {kind,blob:new Blob([bytes],{type:mime})};
}
// Extract the embedded title and cover together; never use the filename as an artwork title.
function decodeTagText(data){
 if(data.length<2)return '';
 const enc=data[0];let bytes=data.subarray(1,1+MAX_TAG_TEXT_BYTES),codec;
 if(enc===0)codec='iso-8859-1';else if(enc===3)codec='utf-8';else if(enc===2)codec='utf-16be';else if(enc===1){codec=bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-16le';if((bytes[0]===254&&bytes[1]===255)||(bytes[0]===255&&bytes[1]===254))bytes=bytes.subarray(2)}else return '';
 try{return new TextDecoder(codec).decode(bytes).split('\0').map(x=>x.replace(/[\x00-\x1f\x7f]/g,' ').trim()).find(Boolean)?.slice(0,MAX_METADATA_LENGTH)||''}catch(e){return ''}
}
export async function readMP3Metadata(file){
 let title='',artist='',coverBlob=null;
 try{
  const h=new Uint8Array(await file.slice(0,10).arrayBuffer());
  if(h.length===10&&ascii(h,0,3)==='ID3'){
   const version=h[3],flags=h[5],size=syncSafe(h,6);
   if(version>=2&&version<=4&&size>0&&size<=MAX_ID3_BYTES&&size+10<=file.size&&!(version===2&&(flags&64))){
    let b=new Uint8Array(await file.slice(10,10+size).arrayBuffer());
    if(version<4&&(flags&128))b=deunsync(b);
    let pos=0,score=-1,frames=0;
    if(version>2&&(flags&64)){const length=b.length>=4?(version===3?4+bigEndian(b,0,4):syncSafe(b,0)):-1;pos=length>=4&&length<=b.length?length:b.length}
    const headerSize=version===2?6:10,idSize=version===2?3:4;
    while(pos+headerSize<=b.length&&frames++<MAX_ID3_FRAMES){
     const id=ascii(b,pos,idSize);if(!/^[A-Z0-9]+$/.test(id))break;
     const length=version===2?bigEndian(b,pos+3,3):version===3?bigEndian(b,pos+4,4):syncSafe(b,pos+4);
     const frameFlags=version===2?0:b[pos+9];pos+=headerSize;
     if(length<=0||length>b.length-pos)break;
     let data=b.subarray(pos,pos+length);pos+=length;
     const isTitle=id===(version===2?'TT2':'TIT2'),isArtist=id===(version===2?'TP1':'TPE1'),isPicture=id===(version===2?'PIC':'APIC');
     if(!isTitle&&!isArtist&&!isPicture)continue;
     if(version===3){if(frameFlags&192)continue;if(frameFlags&32)data=data.subarray(1)}
     if(version===4){if(frameFlags&12)continue;if((flags&128)||(frameFlags&2))data=deunsync(data);if(frameFlags&64)data=data.subarray(1);if(frameFlags&1)data=data.subarray(4)}
     if(isTitle){if(!title)title=decodeTagText(data);continue}
     if(isArtist){if(!artist)artist=decodeTagText(data);continue}
     const picture=parsePicture(data,version);if(!picture)continue;
     const priority=picture.kind===3?3:picture.kind===0?2:1;
     if(priority>score){coverBlob=picture.blob;score=priority}
    }
   }
  }
  // Older MP3s may have a title only in their 128-byte ID3v1 footer.
  if((!title||!artist)&&file.size>=128&&(/\.mp3$/i.test(file.name||'')||file.type==='audio/mpeg')){
   const tail=new Uint8Array(await file.slice(-128).arrayBuffer());
   if(ascii(tail,0,3)==='TAG'){const field=(a,b)=>new TextDecoder('iso-8859-1').decode(tail.subarray(a,b)).split('\0')[0].replace(/[\x00-\x1f\x7f]/g,' ').trim();if(!title)title=field(3,33);if(!artist)artist=field(33,63)}
  }
 }catch(e){}
 return {coverBlob,metadataTitle:title,metadataArtist:artist};
}
