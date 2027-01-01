// Small, deterministic pixel landscapes fit the avatar's standing position.
const cache=[]
export function landscape(index){
 if(cache[index])return cache[index]
 const canvas=document.createElement('canvas')
 canvas.width=168;canvas.height=120
 const ctx=canvas.getContext('2d')
 let seed=871+index
 const rnd=n=>{seed=seed*16807%2147483647;return Math.floor(seed/2147483647*n)}
 const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
 const oval=(x,y,w,h,c)=>{
  for(let k=-h;k<=h;k++){
   const r=Math.round(w*Math.sqrt(1-k*k/(h+.4)**2))
   rect(x-r,y+k,r*2+1,1,c)
  }
 }
 const poly=(x,y,w,h,c)=>{for(let j=0;j<h;j++){let n=Math.floor(j*w/h);rect(x-n,y+j,2*n+1,1,c)}}
 const [sky,light,hill,grass,shade]=[
  '79cede fff9d4 96c898 9bcb79 529875','76b7f0 ffe4ef d4ccec fff9fb e4ddf9',
  '9ddff5 fff5ee f4b3c7 ffdfdf eaa3c9','5cc1ef fff4be 4dcfd8 fce4a3 efb870',
  'f4b67f fff4b9 e69b54 fcce78 c4754a','8eabe2 fff0f6 a7bde4 f5ffff b1d3f2',
  '202257 cbabec 514c92 6c77b8 413866','191846 a785e2 6556ad b990e3 7851ab',
  'a19cfa ffd9eb d394d6 e2d8ff bba0ed','ffaaa9 ffe0c2 f19895 ffdab7 c97b69',
  '68b7dc d0ffff 74bbd9 f7ffff acdbf8','101c49 847ee3 343169 6161ac 393163'
 ][index].split(' ').map(x=>'#'+x)
 const gradient=ctx.createLinearGradient(0,0,0,86)
 gradient.addColorStop(0,sky);gradient.addColorStop(1,light);rect(0,0,168,120,gradient)
 const night=[6,7,11].includes(index)
 if(night){
  for(let i=0;i<140;i++){
   const x=rnd(168),y=rnd(68);rect(x,y,1,1,i%2?'#fffbd4':'#ffffff88')
   if(i%15===0){rect(x-2,y,5,1,'#fff9d9');rect(x,y-2,1,5,'#fff9d9')}
  }
  if(index===7){
   oval(134,28,15,15,'#edacc9')
   for(let i=-24;i<=24;i++)rect(134+i,29-i*.32,1,3,'#fff3c5')
  }else{
   oval(131,24,12,12,'#fff5c9');oval(126,20,11,11,sky)
   if(index===11)for(let j=0;j<3;j++)for(let i=0;i<19;i++)rect(10+48*j+i,28+10*j-i*.6,2,1,i<6?'#fffbe6':'#c9faff88')
  }
 }else{
  oval(126,24,12,12,'#fffbd4')
  for(let i=0;i<8;i++){
   let x=rnd(186)-10,y=12+rnd(43)
   for(let j=0;j<4;j++)oval(x+j*6,y,6,3+rnd(5),'#fffdf1')
  }
 }
 for(let i=0;i<8;i++)oval(i*25,86,28,14+rnd(20),hill)
 rect(0,80,168,40,grass)
 for(let i=0;i<110;i++)rect(rnd(168),80+rnd(40),rnd(5)+1,1,i%2?shade+'70':'#ffffff8c')
 if([3,6,10].includes(index)){
  rect(0,65,168,24,index===6?'#666ab7':hill)
  for(let i=0;i<75;i++)rect(rnd(168),67+rnd(22),1+rnd(11),1,'#fffded99')
  for(let i=0;i<168;i++)rect(i,87+Math.sin(i/8)*2,1,2,'#ffffffc0')
 }
 if([0,2,4,5,11].includes(index)){
  const [dark,mid,lite]=({0:['#24675b','#4f9b68','#91c95f'],2:['#b95992','#f195bd','#ffcad7'],4:['#ab4236','#ec6b32','#ffb72e'],5:['#425e94','#769ac9','#f0ffff'],11:['#221f4c','#433779','#66589d']})[index]
  for(let i=0;i<24;i++){
   const x=i*8,y=40+rnd(23)
   rect(x, y,3,81-y,'#765a6190');oval(x,y,8,12,mid);oval(x,y-4,8,10,lite)
  }
  for(const x of [6,25,143,162]){
   const y=x===6||x===162?24:43
   rect(x-4,y,9,92-y,'#634052');rect(x-2,y,4,90-y,'#925c4a')
   for(let j=0;j<8;j++){
    const a=x-19+rnd(39),b=y-rnd(35)
    oval(a,b,19,16,dark);oval(a,b-5,18,14,mid);oval(a,b-12,16,9,lite)
   }
  }
  for(let i=0;i<35;i++){
   const x=rnd(2)?rnd(42):133+rnd(36),y=94+rnd(26)
   oval(x,y,7,6,dark);oval(x,y-2,6,5,mid);rect(x,y-5,3,2,i%2?'#ffe79b':'#ffd1e2')
  }
 }
 if([1,7,8].includes(index))for(let i=0;i<16;i++){
  const x=i*12,y=85+rnd(10)
  oval(x,y,17,12,shade);oval(x,y-5,16,11,grass)
 }
 if(index===8||index===5){
  for(const x of [5,23,129,147]){
   const y=index===8?33+rnd(22):64
   rect(x,y,16,84-y,'#fff1de');poly(x+8,y-21,13,23,shade)
   rect(x+5,y+6,6,10,'#755788');rect(x+6,y+7,4,8,'#ffd171')
   if(index===8){rect(x+8,y-31,1,12,'#49395a');rect(x+9,y-31,8,5,'#ef628c')}
  }
 }
 if(index===3)for(const x of [16,148]){
  rect(x,44,5,54,'#a46446')
  for(const k of [-1,1])for(let j=0;j<20;j++){
   rect(x+2+k*j,42-8*Math.sin(j/6),2,6,'#299574')
   rect(x+2+k*j,46+j*j/22,2,5,'#55b56e')
  }
  oval(x,48,4,4,'#835036')
 }
 if(index===9){
  for(let x=0;x<168;x+=12){rect(x,0,12,20,x%24?'#fff0d8':'#f56f85');oval(x+6,20,6,6,x%24?'#fff0d8':'#f56f85')}
  for(const x of [8,127]){
   rect(x,39,33,44,'#a4635c');rect(x+2,41,29,39,'#ffecdb')
   for(let j=0;j<2;j++){rect(x,57+20*j,33,3,'#bd775b');for(let k=0;k<3;k++){oval(x+6+k*10,52+20*j,4,4,'#eb7782');rect(x+4+k*10,47+20*j,5,2,'#7bab5b')}}
  }
  for(let i=0;i<14;i++)for(let j=0;j<4;j++)if((i+j)%2)rect(12*i,83+10*j,12,10,'#fff2d9')
 }
 if(index===10)for(const x of [21,143]){
  oval(x,87,11,16,'#354774');oval(x,90,8,12,'white')
  for(const k of [-1,1]){rect(x+4*k-1,81,2,3,'#293656');oval(x+5*k,103,4,2,'#ed9b3d')}
  oval(x,85,3,1,'#ffa44c')
 }
 oval(84,104,25,3,'#38194626')
 return cache[index]=canvas.toDataURL()
}
