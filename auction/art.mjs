// Original low-resolution pixel art, rendered without external assets.
const colors=['#ce657d','#7299dc','#76b993','#d4ae62','#b495cf','#b1bacb'];
function sprite(c,x,y,color,skin='#e5b994',hair='#49313c',pose=false){
 const r=(a,b,w,h,col)=>{c.fillStyle=col;c.fillRect(x+a,y+b,w,h);};
 r(-11,18,22,3,'#150f22');r(-6,-15,12,3,hair);r(-9,-12,18,9,hair);r(-7,-7,14,12,skin);
 r(-5,-3,3,3,'#382c39');r(2,-3,3,3,'#382c39');r(-2,2,4,1,'#a7636f');
 r(-9,5,18,12,color);r(-6,6,4,6,'#e9d4ae');r(-7,17,5,3,'#32273d');r(2,17,5,3,'#32273d');
 if(pose){r(9,1,3,13,skin);r(8,-6,5,8,'#d9b777');r(5,-10,11,7,'#f4ddad');r(8,-8,5,2,'#5f4565');}
}
export function paintStage(canvas,active=-1){
 const c=canvas.getContext('2d');if(!c)return;
 const W=canvas.width,H=canvas.height; c.imageSmoothingEnabled=false;
 const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
 r(0,0,W,H,'#21162f');r(0,0,W,70,'#38213e');
 for(let x=0;x<W;x+=28){r(x,0,2,70,'#5d3756');r(x+4,6,18,62,'#302034');r(x+5,7,2,60,'#67455f');}
 // Proscenium and velvet curtains.
 r(11,5,W-22,7,'#c69456');r(17,12,W-34,4,'#71503c');
 for(let x=15;x<70;x+=9){r(x,15,7,83,x%2?'#7b2948':'#963c57');r(W-x-7,15,7,83,x%2?'#7b2948':'#963c57');}
 r(15,92,54,5,'#c79959');r(W-69,92,54,5,'#c79959');
 r(77,18,W-154,67,'#65455b');r(86,24,W-172,54,'#33243e');
 r(109,30,W-218,36,'#574166');r(113,34,W-226,28,'#271c36');
 c.font='bold 13px monospace';c.textAlign='center';c.fillStyle='#f3d399';c.fillText('HUMAN AUCTION',W/2,51);
 r(0,96,W,H-96,'#4a2940');
 for(let y=100;y<H;y+=13)for(let x=0;x<W;x+=24){r(x+(y%2)*9,y,21,1,'#5c354c');}
 r(80,85,W-160,15,'#ce9b5c');r(75,100,W-150,7,'#82553f');r(71,107,W-142,4,'#4c3041');
 sprite(c,W/2,76,'#7a5594','#e2b38b','#342733');
 r(W/2-17,84,34,14,'#8d6248');r(W/2-18,83,36,4,'#d3a26b');r(W/2-11,89,22,3,'#b27c54');r(W/2+10,79,10,4,'#e3bc77');
 if(H>160){
  for(let i=0;i<6;i++){const x=55+(i%3)*155,y=133+Math.floor(i/3)*65;
   r(x-24,y+12,80,26,'#311e34');r(x-22,y+13,76,20,'#79445c');r(x-20,y+13,72,3,'#c28e60');
   sprite(c,x,y,colors[i],i%2?'#c89176':'#edc6a2','#42313c',i%2===0);sprite(c,x+30,y,colors[i],'#dfb48f','#6b4b45');
   r(x+7,y+25,14,2,'#e8bd76');}
 }else{
  for(let i=0;i<6;i++){const x=35+i*70,y=125; if(i===active){r(x-19,100,38,40,'#886a55');r(x-16,102,32,2,'#f3d991');}sprite(c,x,y,colors[i],'#edc09a','#49313c',i===active);}
 }
 // Small chandeliers.
 for(const x of [85,W-85]){r(x,0,2,20,'#b68e65');r(x-10,20,22,3,'#9f7657');for(let t=-9;t<=9;t+=9){r(x+t,14,3,6,'#e5c16e');r(x+t,12,3,2,'#ffef9c');}}
}
// A pixel theatre backdrop for the live character stage. Avatars are HTML
// layers above this backdrop, so their names and states remain accessible.
export function paintTheatre(canvas){
 const c=canvas.getContext('2d');if(!c)return;
 const W=canvas.width,H=canvas.height;
 const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
 r(0,0,W,H,'#1d1428');r(0,0,W,167,'#42263f');
 for(let x=0;x<W;x+=36){r(x,0,2,167,'#5a3551');r(x+4,10,28,126,'#38243c');r(x+6,11,2,125,'#694461');}
 r(31,12,W-62,9,'#ba8c51');r(40,21,W-80,5,'#68473e');
 for(let x=16;x<105;x+=10){
  r(x,19,8,153,x%20===6?'#7b2e4a':'#9a405a');
  r(W-x-8,19,8,153,x%20===6?'#7b2e4a':'#9a405a');
 }
 r(16,165,89,6,'#e3b76e');r(W-105,165,89,6,'#e3b76e');
 r(108,30,W-216,123,'#2d2038');r(116,38,W-232,104,'#35283f');
 r(120,43,W-240,21,'#503957');c.fillStyle='#d9ae78';c.textAlign='center';c.font='bold 15px monospace';c.fillText('HUMAN AUCTION',W/2,59);
 for(let x=132;x<W-132;x+=25){r(x,70,1,71,'#413049');}
 r(0,172,W,H-172,'#483044');
 for(let y=180;y<H;y+=14)for(let x=-15;x<W;x+=27)r(x+((y/14|0)%2)*12,y,25,1,'#5b3a50');
 r(115,157,W-230,20,'#cd9e65');r(109,177,W-218,10,'#825c49');r(103,187,W-206,5,'#4d3040');
 for(const x of [120,W-120]){r(x,0,2,22,'#ba8e5c');r(x-11,22,24,3,'#9f7657');for(let t=-9;t<=9;t+=9){r(x+t,15,3,6,'#f2c87f');r(x+t,13,3,2,'#fff0a4');}}
}
