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
