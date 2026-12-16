// A single optional output stage for all three satellites. Off is a true bypass.
(() => {
 class SharedLowPass {
  constructor(context){
   this.context=context;
   this.input=context.createGain();
   this.dry=context.createGain();
   this.wet=context.createGain();
   this.filter=context.createBiquadFilter();
   this.filter.type='lowpass';
   // Low/high-pass Q is expressed in dB: this avoids a resonant boost.
   this.filter.Q.value=-3.0103;
   this.filter.frequency.value=Math.min(20000,context.sampleRate*.49);
   this.dry.gain.value=1;this.wet.gain.value=0;
   this.input.connect(this.dry).connect(context.destination);
   this.input.connect(this.filter).connect(this.wet).connect(context.destination);
  }
  setCutoff(hz){
   const now=this.context.currentTime;
   const ramp=(param,value)=>{
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value,now);
    param.linearRampToValueAtTime(value,now+.03);
   };
   if(hz!==null)ramp(this.filter.frequency,Math.min(hz,this.context.sampleRate*.49));
   ramp(this.dry.gain,hz===null?1:0);
   ramp(this.wet.gain,hz===null?0:1);
  }
 }
 window.SharedLowPass=SharedLowPass;
})();
