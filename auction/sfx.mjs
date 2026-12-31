// Original, short synthesized UI sound effects. No music or external audio assets.
export function createSfx(button){
 let ctx,master,enabled=true;
 try{enabled=localStorage.getItem('gmAuctionSound')!=='off';}catch{}
 const AC=window.AudioContext||window.webkitAudioContext;
 function sync(){
  button.textContent=enabled?'🔊 소리 켜짐':'🔇 소리 꺼짐';
  button.setAttribute('aria-pressed',String(enabled));
  if(master&&ctx)master.gain.setTargetAtTime(enabled ? .18 : 0,ctx.currentTime,.02);
 }
 async function unlock(){
  if(!enabled||!AC)return;
  try{
   if(!ctx){ctx=new AC();master=ctx.createGain();master.gain.value=.18;master.connect(ctx.destination);}
   if(ctx.state==='suspended')await ctx.resume();
  }catch{}
 }
 function tone(f,d,delay=0,type='sine',volume=.65,end=f){
  if(!ctx||ctx.state!=='running')return;
  const now=ctx.currentTime+delay,osc=ctx.createOscillator(),g=ctx.createGain();
  osc.type=type;osc.frequency.setValueAtTime(f,now);osc.frequency.exponentialRampToValueAtTime(Math.max(30,end),now+d);
  g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(volume,now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+d);
  osc.connect(g);g.connect(master);osc.start(now);osc.stop(now+d+.01);
 }
 function gavel(){
  // Two dry wood strikes: a short click plus a low filtered thump.
  for(const d of [0,.14]){tone(150,.16,d,'triangle',.85,54);tone(1100,.045,d,'triangle',.32,240);}
 }
 function play(kind){
  if(!enabled||!ctx||ctx.state!=='running')return;
  switch(kind){
   case 'bid':tone(580,.09,0,'triangle',.53,790);tone(930,.1,.06,'sine',.34);break;
   case 'sold':gavel();tone(780,.28,.24,'triangle',.46);break;
   case 'correct':tone(620,.17,0,'triangle',.45);tone(930,.22,.12,'triangle',.48);tone(1240,.33,.24,'sine',.45);break;
   case 'wrong':tone(270,.22,0,'triangle',.65,140);tone(130,.25,.12,'triangle',.38,85);break;
   case 'tick':tone(850,.065,0,'square',.12);break;
   case 'round':tone(440,.11,0,'sine',.4);tone(660,.19,.09,'triangle',.4);break;
   case 'win':tone(660,.22,0,'triangle',.5);tone(880,.23,.14,'triangle',.45);tone(1320,.4,.28,'triangle',.5);break;
   default:tone(500,.08,0,'sine',.25);
  }
 }
 button.onclick=async()=>{
  enabled=!enabled;try{localStorage.setItem('gmAuctionSound',enabled?'on':'off');}catch{}
  sync();if(enabled){await unlock();play('round');}
 };
 // Browser autoplay policy: never play before an actual user gesture.
 window.addEventListener('pointerdown',unlock,{passive:true});
 window.addEventListener('keydown',unlock,{passive:true});
 sync();return {play,unlock};
}
