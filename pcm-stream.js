// Decode the continuous MP3 stream into PCM. No native media element is played.
// This keeps iPhone audio entirely inside the shared gain-controlled graph.
class SatellitePCMStream {
 constructor(context,gain,url,onPlaying,onError){
  this.context=context;this.gain=gain;this.url=url;
  this.onPlaying=onPlaying;this.onError=onError;
  this.controller=new AbortController();this.sources=new Set();this.nextTime=0;
 }
 async play(){
  const signal=this.controller.signal;
  let reader,decoder;
  try{
   decoder=new window['mpg123-decoder'].MPEGDecoder({enableGapless:false});
   await decoder.ready;
   if(signal.aborted)return;
   const response=await fetch(this.url,{signal,mode:'cors',cache:'no-store'});
   if(!response.ok||!response.body)throw new Error('Stream unavailable');
   reader=response.body.getReader();
   let announced=false;
   while(!signal.aborted){
    // Back-pressure bounds decoded audio to a few seconds, including while suspended.
    while(!signal.aborted && this.nextTime>this.context.currentTime+2){
     await new Promise(resolve=>setTimeout(resolve,100));
    }
    if(signal.aborted)break;
    const {value,done}=await reader.read();
    if(done)throw new Error('Stream ended');
    if(signal.aborted)break;
    const decoded=decoder.decode(value);
    if(!decoded.samplesDecoded)continue;
    const buffer=this.context.createBuffer(decoded.channelData.length,decoded.samplesDecoded,decoded.sampleRate);
    decoded.channelData.forEach((channel,i)=>buffer.copyToChannel(channel,i));
    const source=this.context.createBufferSource();source.buffer=buffer;source.connect(this.gain);
    this.sources.add(source);
    source.onended=()=>{this.sources.delete(source);source.disconnect();};
    this.nextTime=Math.max(this.nextTime,this.context.currentTime+.15);
    source.start(this.nextTime);this.nextTime+=buffer.duration;
    if(!announced){announced=true;this.onPlaying();}
   }
  }catch(error){if(!signal.aborted)this.onError(error);}
  finally{if(reader)await reader.cancel().catch(()=>{});decoder?.free();}
 }
 stop(){
  this.controller.abort();
  for(const source of this.sources){try{source.stop();}catch{}source.disconnect();}
  this.sources.clear();
 }
}
window.SatellitePCMStream=SatellitePCMStream;
