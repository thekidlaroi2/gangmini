/* GANGMINI v7.7 — Living Secret Forest. Original village art stays fixed;
   only water, flame, foliage and atmospheric details move. No network state. */
(() => {
  "use strict";
  const map=document.getElementById("forestMap");
  const canvas=document.getElementById("forestFx");
  const toggle=document.getElementById("forestFxToggle");
  if(!map||!canvas||!toggle)return;
  const ctx=canvas.getContext("2d",{alpha:true});
  if(!ctx){toggle.disabled=true;return;}
  const W=1672,H=941,TAU=Math.PI*2;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  let enabled=!reduced.matches;
  try{const saved=localStorage.getItem("gmForestFx");if(saved!==null)enabled=saved==="on";}catch{}
  let ready=false,inView=true,frame=0,last=0,clock=0;
  const art=new Image();
  const mod=(n,d)=>((n%d)+d)%d;
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  let seed=77819;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function createSurface(w,h){
    const c=document.createElement("canvas");c.width=w;c.height=h;return c;
  }
  function polygon(c,pts){
    c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);
    c.closePath();
  }

  // Paint the original water's moving texture, masked to actual blue-green
  // water pixels, so the bridge, flowers, lily pads and stones stay still.
  const water={x:1225,y:329,w:447,h:252};
  const pondPolys=[
    [[1265,361],[1320,345],[1390,337],[1488,334],[1565,336],[1625,347],[1672,350],[1672,394],[1621,400],[1566,394],[1506,400],[1455,414],[1429,433],[1404,424],[1388,405],[1362,407],[1343,423],[1290,409],[1264,383]],
    [[1539,500],[1581,486],[1639,487],[1654,504],[1672,502],[1672,573],[1640,569],[1610,560],[1590,547],[1556,539]]
  ];
  let pondWork,pondMask,pondBase,glints=[];
  function preparePond(){
    pondMask=createSurface(water.w,water.h);pondWork=createSurface(water.w,water.h);pondBase=createSurface(water.w,water.h);
    pondBase.getContext("2d").drawImage(art,water.x,water.y,water.w,water.h,0,0,water.w,water.h);
    const m=pondMask.getContext("2d",{willReadFrequently:true});
    m.drawImage(pondBase,0,0);
    const data=m.getImageData(0,0,water.w,water.h),p=data.data;
    for(let i=0;i<p.length;i+=4){
      const r=p[i],g=p[i+1],b=p[i+2];
      const strength=clamp((Math.min(g-r,b-r)-6)/20,0,1);
      p[i]=p[i+1]=p[i+2]=255;
      p[i+3]=Math.round(255*strength*(g>40&&b>42?1:0));
    }
    m.putImageData(data,0,0);
    const shape=createSurface(water.w,water.h),s=shape.getContext("2d");
    s.translate(-water.x,-water.y);s.fillStyle="#fff";
    for(const points of pondPolys){polygon(s,points);s.fill();}
    m.globalCompositeOperation="destination-in";m.drawImage(shape,0,0);
    m.globalCompositeOperation="source-over";
    const mask=m.getImageData(0,0,water.w,water.h).data;
    for(let i=0;i<1800&&glints.length<50;i++){
      const x=Math.floor(rand()*water.w),y=Math.floor(rand()*water.h);
      if(mask[(y*water.w+x)*4+3]<200)continue;
      glints.push({x,y,phase:rand()*TAU,rate:.55+rand()*1.2,len:3+rand()*10});
    }
  }
  function paintPond(t){
    if(!pondWork)return;
    const c=pondWork.getContext("2d");
    c.clearRect(0,0,water.w,water.h);c.imageSmoothingEnabled=false;
    // Small horizontal wave displacement, not motion of the whole pond.
    for(let y=0;y<water.h;y+=6){
      const h=Math.min(6,water.h-y);
      const dx=2.3*Math.sin(y*.105-t*2.1)+1.4*Math.sin(y*.031+t*1.35);
      c.drawImage(pondBase,0,y,water.w,h,dx,y,water.w,h);
    }
    for(const p of glints){
      const v=(Math.sin(t*p.rate+p.phase)+1)*.5;
      if(v<.57)continue;
      c.fillStyle="rgba(170,241,237,"+((v-.57)*.81).toFixed(3)+")";
      c.fillRect(p.x+Math.sin(t*.8+p.phase)*5,p.y,p.len*(.5+.5*v),1.5);
    }
    c.globalCompositeOperation="destination-in";c.drawImage(pondMask,0,0);
    c.globalCompositeOperation="source-over";
    ctx.save();ctx.globalAlpha=.88;ctx.drawImage(pondWork,water.x,water.y);ctx.restore();
  }

  // Downward movement inside the actual waterfall, plus falling highlights.
  let waterfallBase,fireBase;
  function prepareDetails(){
    waterfallBase=createSurface(86,92);
    waterfallBase.getContext("2d").drawImage(art,1576,250,86,92,0,0,86,92);
    fireBase=createSurface(66,62);
    fireBase.getContext("2d").drawImage(art,812,228,66,62,0,0,66,62);
  }
  const fallPoly=[[1607,260],[1642,258],[1637,276],[1632,290],[1628,314],[1631,331],[1618,338],[1587,332],[1591,316],[1595,294],[1600,275]];
  const streams=Array.from({length:17},()=>({x:1590+rand()*53,phase:rand()*90,speed:42+rand()*32,len:7+rand()*16,a:.16+rand()*.28}));
  function paintWaterfall(t){
    ctx.save();polygon(ctx,fallPoly);ctx.clip();
    ctx.globalAlpha=.48;
    // Pull narrow bands of the painted waterfall down continuously; the
    // stationary rim and surrounding rocks are outside the clipping path.
    for(let y=259;y<337;y+=4){
      const sy=264+mod((y-259)-t*39,62);
      const sx=1587+(y-sy)*.14;
      ctx.drawImage(waterfallBase,sx-1576,sy-250,57,4,1587,y,57,4);
    }
    ctx.globalAlpha=1;
    for(const p of streams){
      const y=254+mod(p.phase+t*p.speed,85);
      const x=p.x-(y-260)*.12;
      ctx.fillStyle="rgba(211,248,252,"+p.a.toFixed(2)+")";
      ctx.fillRect(x,y,1.1+Math.sin(p.phase)**2*1.2,p.len);
    }
    ctx.restore();
    // Spreading foam rings at the bottom of the waterfall.
    for(let i=0;i<4;i++){
      const q=mod(t*.57+i*.25,1);
      ctx.beginPath();ctx.ellipse(1606,338+q*5,6+q*30,1.7+q*6,0,0.10,Math.PI*1.93);
      ctx.lineWidth=1.45;ctx.strokeStyle="rgba(220,250,246,"+((1-q)*.66).toFixed(2)+")";ctx.stroke();
    }
  }

  // Keep the stone hearth fixed while the original flame texture flickers.
  const firePoly=[[847,236],[858,255],[864,264],[868,279],[861,285],[833,284],[825,278],[831,268],[838,255]];
  const embers=Array.from({length:12},()=>({phase:rand(),speed:.40+rand()*.45,drift:(rand()-.5)*25,x:836+rand()*24,y:268+rand()*10,size:1.2+rand()*2.4}));
  function glow(x,y,r,color,opacity){
    if(opacity<=0)return;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,"rgba(255,217,120,0)");
    ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  }
  function paintFire(t){
    const flicker=.5+.25*Math.sin(t*9.3)+.18*Math.sin(t*17.7+1);
    ctx.save();polygon(ctx,firePoly);ctx.clip();
    ctx.globalAlpha=.9;
    for(let y=236;y<285;y+=3){
      const amp=4.7*(285-y)/49;
      const dx=Math.sin(t*8.8+y*.19)*amp;
      const sy=clamp(y+Math.sin(t*7.5+y*.12)*1.5,235,284);
      ctx.drawImage(fireBase,821-dx-812,sy-228,50,3,821,y,50,3);
    }
    ctx.restore();
    glow(847,275,44,"rgba(255,180,57,.45)",.25+.28*flicker);
    glow(847,271,15,"rgba(255,238,150,.8)",.25+.45*flicker);
    for(const p of embers){
      const q=mod(t*p.speed+p.phase,1);
      const x=p.x+p.drift*q+Math.sin(q*8+p.phase*6)*3,y=p.y-q*50;
      const a=(1-q)*Math.min(1,q*8);
      ctx.fillStyle="rgba(255,201,72,"+(a*.86).toFixed(2)+")";ctx.fillRect(x,y,p.size,p.size*1.25);
      ctx.fillStyle="rgba(255,246,178,"+(a*.85).toFixed(2)+")";ctx.fillRect(x,y,Math.max(1,p.size*.55),Math.max(1,p.size*.55));
    }
  }

  // Small feathered moving patches of the original leaf artwork, rather than
  // shifting the entire background/camera. Each patch has soft fixed edges.
  const foliage=[
    {x:466,y:0,w:166,h:83,phase:.1},
    {x:725,y:6,w:194,h:108,phase:1.9},
    {x:913,y:0,w:163,h:96,phase:3.1},
    {x:1533,y:187,w:113,h:84,phase:2.3},
    {x:7,y:488,w:143,h:131,phase:.7},
    {x:16,y:654,w:141,h:132,phase:4.2},
    {x:1463,y:679,w:189,h:151,phase:2.8},
    {x:300,y:748,w:138,h:121,phase:5.4}
  ];
  function prepareFoliage(){
    for(const p of foliage){
      p.mask=createSurface(p.w,p.h);p.work=createSurface(p.w,p.h);
      p.sx=Math.max(0,p.x-7);p.sy=Math.max(0,p.y-7);
      p.sw=Math.min(W-p.sx,p.w+14);p.sh=Math.min(H-p.sy,p.h+14);
      p.base=createSurface(p.sw,p.sh);
      p.base.getContext("2d").drawImage(art,p.sx,p.sy,p.sw,p.sh,0,0,p.sw,p.sh);
      const c=p.mask.getContext("2d");
      c.translate(p.w/2,p.h/2);c.scale(p.w/2,p.h/2);
      const g=c.createRadialGradient(0,0,.12,0,0,1);
      g.addColorStop(0,"rgba(255,255,255,.92)");g.addColorStop(.53,"rgba(255,255,255,.80)");g.addColorStop(1,"rgba(255,255,255,0)");
      c.fillStyle=g;c.fillRect(-1,-1,2,2);
    }
  }
  function paintFoliage(t){
    for(const p of foliage){
      if(!p.work)continue;
      const c=p.work.getContext("2d");c.clearRect(0,0,p.w,p.h);
      const sway=3.2*Math.sin(t*1.06+p.phase)+1.4*Math.sin(t*1.75+p.phase*2);
      const sx=clamp(p.x+sway,0,W-p.w),sy=clamp(p.y+1.5*Math.sin(t*1.06+p.phase+.8),0,H-p.h);
      c.drawImage(p.base,sx-p.sx,sy-p.sy,p.w,p.h,0,0,p.w,p.h);
      c.globalCompositeOperation="destination-in";c.drawImage(p.mask,0,0);
      c.globalCompositeOperation="source-over";ctx.drawImage(p.work,p.x,p.y);
    }
  }

  // Occasional windblown leaves, golden pollen and gentle lantern light.
  const leaves=Array.from({length:10},(_,i)=>({x:120+rand()*1430,y:28+rand()*300,phase:rand(),speed:.035+rand()*.022,drift:60+rand()*95,size:3.4+rand()*3.7,color:i%3===0?"#e9d875":i%3===1?"#9bbd52":"#bfc95d"}));
  const motes=Array.from({length:23},(_,i)=>({x:i<13?440+rand()*760:i<18?30+rand()*350:1350+rand()*300,y:i<13?50+rand()*230:600+rand()*235,phase:rand()*TAU,size:1+rand()*1.8}));
  const lanterns=[[549,166],[1031,151],[284,297],[389,270],[1420,409],[1659,422]];
  function paintAtmosphere(t){
    for(const [i,[x,y]] of lanterns.entries()){
      const a=.11+.05*Math.sin(t*2.4+i*2.3);
      glow(x,y,20,"rgba(255,216,112,.72)",a);
    }
    // Slow, individually drifting, tiny painted leaf silhouettes.
    for(const p of leaves){
      const q=mod(t*p.speed+p.phase,1),a=Math.min(1,q*6,(1-q)*5);
      const x=p.x+q*p.drift+Math.sin(q*9+p.phase*6)*12,y=p.y+q*215;
      const size=p.size*(.9+.13*Math.sin(q*12));
      ctx.save();ctx.globalAlpha=a*.78;ctx.translate(x,y);ctx.rotate(q*TAU+p.phase*TAU);
      ctx.fillStyle="#647638";polygon(ctx,[[-size,0],[-size*.45,-size*.63],[size*.3,-size*.46],[size,0],[size*.28,size*.48],[-size*.5,size*.42]]);ctx.fill();
      ctx.fillStyle=p.color;polygon(ctx,[[-size*.9,0],[-size*.40,-size*.50],[size*.28,-size*.36],[size*.82,0],[size*.20,size*.34],[-size*.40,size*.32]]);ctx.fill();
      ctx.fillStyle="#eee29b";ctx.fillRect(-size*.45,-.4,size*.85,.8);ctx.restore();
    }
    for(const p of motes){
      const v=Math.max(0,Math.sin(t*.85+p.phase));if(v<.17)continue;
      const x=p.x+Math.sin(t*.46+p.phase)*15,y=p.y+Math.cos(t*.63+p.phase)*9;
      glow(x,y,5+p.size,"rgba(255,240,163,.65)",v*.44);
      ctx.fillStyle="rgba(255,245,192,"+(v*.75).toFixed(2)+")";
      ctx.fillRect(x,y,p.size,p.size);
    }
  }

  function draw(t){
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    if(!enabled||!ready)return;
    const k=Math.min(canvas.width/W,canvas.height/H);
    ctx.setTransform(k,0,0,k,(canvas.width-W*k)/2,(canvas.height-H*k)/2);
    ctx.imageSmoothingEnabled=true;
    paintFoliage(t);paintPond(t);paintWaterfall(t);paintFire(t);paintAtmosphere(t);
  }
  function resize(){
    const r=map.getBoundingClientRect();
    if(r.width<1||r.height<1)return;
    const density=Math.min(window.devicePixelRatio||1,1.5,1360/r.width);
    const w=Math.max(1,Math.round(r.width*density)),h=Math.max(1,Math.round(r.height*density));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;draw(clock);}
  }
  function active(){return ready&&enabled&&inView&&!document.hidden;}
  function updateButton(){
    toggle.setAttribute("aria-pressed",String(enabled));
    toggle.textContent="배경 효과 "+(enabled?"ON":"OFF");
  }
  function run(now){
    frame=0;if(!active()){last=0;return;}
    if(!last||now-last>=32){
      clock+=last?Math.min(100,now-last)/1000:0;last=now;draw(clock);
    }
    frame=requestAnimationFrame(run);
  }
  function refresh(){
    if(active()){if(!frame){last=0;frame=requestAnimationFrame(run);}}
    else{
      if(frame){cancelAnimationFrame(frame);frame=0;}
      last=0;
      if(!enabled)draw(clock);
    }
  }
  toggle.addEventListener("click",()=>{
    enabled=!enabled;try{localStorage.setItem("gmForestFx",enabled?"on":"off");}catch{}
    updateButton();refresh();
  });
  document.addEventListener("visibilitychange",refresh);
  if("IntersectionObserver" in window){
    new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;refresh();}).observe(map);
  }
  if("ResizeObserver" in window)new ResizeObserver(resize).observe(map);
  else window.addEventListener("resize",resize);
  updateButton();
  art.onload=()=>{
    try{preparePond();prepareDetails();prepareFoliage();ready=true;resize();draw(clock);refresh();}
    catch(err){console.warn("숲 배경 효과를 초기화하지 못했습니다.",err);enabled=false;updateButton();toggle.disabled=true;}
  };
  art.onerror=()=>{enabled=false;updateButton();toggle.disabled=true;};
  art.src="./assets/secret-forest-v74.png";
})();
