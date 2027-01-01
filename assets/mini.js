import {landscape} from './mini-scenes.js?v=16.1'
import {getAuth} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'
import {music,youtube} from './mini-music.js?v=16'
const $=(s,r=document)=>r.querySelector(s)
const endpoint='https://gangmini-image-liar.comfortingdrive8192.chatgpt.site/mini'
const me=()=>window.guildFirebase?.uid
async function api(op,target=me(),params={},photo){
 const user=getAuth().currentUser
 if(!user||!me()||user.uid!==me())throw Error('계정 연결 중이야. 잠시 뒤 다시 열어 줘.')
 const form=new FormData()
 form.append('jwt',await user.getIdToken())
 form.append('data',JSON.stringify({op,target,...params}))
 if(photo)form.append('photo',photo)
 const r=await fetch(endpoint,{method:'POST',body:form,redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(25000)})
 if(r.ok&&op==='photo')return r.blob()
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'연결을 확인해 줘.')
 return data
}
const base=()=>({bg:0,frame:0,bio:'',mode:0,x:50,y:50,zoom:100,light:100,blur:0,status:0,badges:[],video:'',start:0,loop:true})
const backgrounds=['비밀의 숲','구름 위 산책','벚꽃 엔딩','여름 해변','가을 산책길','눈 내리는 마을','달빛 호수','은하수','꿈속의 성','딸기 디저트 카페','펭귄 왕국','별똥별이 내리는 밤']
const scenes=['🌲🌿🍄','☁️🌈☁️','🌸🌳🌸','🌴🐚🌴','🍂🍁🍂','🎄🏡⛄','🌾🌙🪷','🪐💫🌟','🎠🏰🎠','🍓🍰🧁','🐧🧊🐧','🌟🌠✨']
const palettes=['#c7ead5 #6bae90','#b7ddff #f9fbff','#ffe7f0 #f7b6c6','#75d6fa #f4e6af','#ffe29b #e69461','#cadff8 #f1fbff','#343365 #6285b9','#242455 #8264b9','#e3c4ff #f6dcef','#ffe4d4 #fc8da7','#89cbeb #d6f8ff','#121836 #6d5caf']
const frames=['화이트','파스텔 핑크','민트 소다','딸기우유','초콜릿 쿠키','고양이 발바닥','천사 날개','악마 날개','황금 왕관','오로라','무지개','어워즈 수상자']
const trims=['🤍','🎀','🫧','🍓','🍪','🐾','🪽','😈','👑','✨','🌈','🏆']
const statuses=['🟢 온라인','🟡 자리비움','🔴 방해금지','🎮 게임 구함','💬 대화 구함','💤 잠수 중']
const badges=['🐣 응애|첫 접속','📅 개근상|30일 연속 출석','🏠 지박령|누적 접속 100시간','💬 수다쟁이|광장 채팅 1,000회','🌙 올빼미|새벽 0~5시 10일 접속','🛍️ 쇼핑왕|상점 아이템 30개','🔫 살인청부업자|마피아팀 10승','🕵️ 명탐정|시민팀 10승','🩺 명의|의사 치료 성공 10회','⚡ 인간 사전|스피드퀴즈 30승','🤥 거짓말의 신|이미지 라이어 10승','🎮 게임 중독|미니게임 100판','🐾 집사|펫 10종','🦄 동물원장|펫 50종','👑 펫 마스터|일반 펫 150종','🏆 어워즈 수상자|강미니 어워즈 수상','🐧 운영진|운영자 전용','💩 전설의 똥|올해의 똥상 수상','🌌 별밤 집사|비밀 조건'].map(v=>v.split('|'))
const date=t=>new Date(t).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})
const time=t=>new Date(t).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
function el(tag,text,cls){
 const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n
}
function btn(label,fn,cls){
 const b=el('button',label,cls);b.type='button'
 b.onclick=async e=>{
  e.stopPropagation()
  if(b.dataset.busy)return
  b.dataset.busy='1'
  try{await fn(b)}catch(err){alert(err.message)}finally{delete b.dataset.busy}
 }
 return b
}
function modal(title,wide=false){
 const d=el('dialog',null,'miDialog'+(wide?' miWide':''))
 const h=el('header');h.append(el('h2',title),btn('닫기',()=>d.close()))
 const pane=el('div',null,'miPane')
 d.append(h,pane);document.body.append(d);d.onclose=()=>d.remove();d.showModal()
 return {d,pane}
}
function scene(s,src,portrait,edit=false){
 const box=el('div',null,'miScene')
 box.dataset.frame=s.frame;box.dataset.bg=s.bg
 const pic=el('div',null,'miPic')
 const [a,b]=palettes[s.bg].split(' ')
 pic.style.background='linear-gradient(165deg,'+a+','+b+')'
 if(src){
  const img=el('img');img.src=src;img.alt='프로필 배경';img.draggable=false
  img.style.objectPosition=s.x+'% '+s.y+'%';pic.append(img)
 }else{
  const background=el('img')
  background.alt='';background.src=landscape(s.bg);background.style.imageRendering='pixelated';background.draggable=false
  pic.append(background)
  for(let i=0;i<10;i++){
   const star=el('span',s.bg===2?'🌸':s.bg===5?'❄':'✦')
   star.style.cssText='left:'+((i*47+8)%98)+'%;top:'+(i*37%82)+'%;animation-delay:-'+i*.8+'s'
   pic.append(star)
  }
 }
 pic.style.transform='scale('+s.zoom/100+')';pic.style.transformOrigin=s.x+'% '+s.y+'%'
 pic.style.filter='brightness('+s.light+'%) blur('+Math.max(s.mode===2?5:0,s.blur)+'px)'
 box.append(pic)
 if(s.mode!==1){const art=el('div',null,'miAvatar');art.innerHTML=portrait;box.append(art)}
 if(s.frame)box.append(el('b',trims[s.frame],'miTrim'))
 if(src&&!edit){
  const zoom=btn('⛶ 원본 보기',()=>{
   const {pane}=modal('배경 사진',true),img=el('img');img.src=src;img.className='miOriginal';img.alt='프로필 배경';pane.append(img)
  },'miZoom')
  box.onclick=()=>zoom.click();box.append(zoom)
 }
 return box
}
async function imageFile(file){
 if(!file||!/^image\/(png|jpeg|webp|gif)$/i.test(file.type))throw Error('JPG, PNG, WebP, GIF 이미지를 선택해 줘.')
 if(file.size>15*1024*1024)throw Error('원본 사진은 15MB까지 가능해.')
 const gif=file.type==='image/gif'
 if(gif&&file.size>5242880)throw Error('GIF는 5MB 이하로 올려 줘.')
 const image=await createImageBitmap(file)
 try{
  if(image.width*image.height>36000000)throw Error('이미지 해상도가 너무 커.')
  if(gif)return file
  const canvas=document.createElement('canvas'),scale=Math.min(1,1920/Math.max(image.width,image.height))
  canvas.width=Math.max(1,Math.round(scale*image.width));canvas.height=Math.max(1,Math.round(scale*image.height))
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.88))
  if(!blob||blob.type!=='image/webp')throw Error('이 브라우저에서는 사진 변환을 지원하지 않아.')
  return blob
 }finally{image.close()}
}
export function setupMini({profiles,presence,art,title,reviews,whisper,stop,playing}){
 const dialog=$('#forestProfileDialog'),content=$('#forestProfileContent')
 const nick=id=>profiles()[id]?.nickname||presence()[id]?.nickname||'길드원'
 const portrait=id=>art(profiles()[id]?.avatar)
 const online=id=>presence()[id]?.online&&Date.now()-presence()[id].lastSeen<3600000
 let clean=()=>{},session=0
 dialog.addEventListener('close',()=>{session++;clean()})
 async function edit(){
  const id=me()
  const {d,pane}=modal('프로필 꾸미기',true)
  pane.textContent='내 프로필을 불러오는 중…'
  let data,src='',file,clear=false,seq=0,dispose=()=>{},loading=false
  d.addEventListener('close',()=>{dispose();if(src)URL.revokeObjectURL(src)})
  try{
   data=await api('edit',id)
   if(data.photo){const blob=await api('photo',id,{rev:data.rev});if(d.open)src=URL.createObjectURL(blob)}
  }catch(e){pane.textContent=e.message;return}
  if(!d.open)return
  let s={...base(),...data.settings},active=0
  const shell=el('div',null,'miEditor'),left=el('aside'),right=el('section'),tabs=el('nav'),fields=el('div',null,'miFields'),foot=el('footer'),note=el('small')
  note.setAttribute('role','status')
  const bgm=el('div',null,'miMusic')
  pane.replaceChildren(shell,foot);shell.append(left,right);right.append(tabs,fields,bgm)
  function preview(){
   const pic=scene(s,src,portrait(id),true)
   pic.dataset.petUser=id
   left.replaceChildren(pic,el('strong',nick(id)),el('small',statuses[s.status]),el('p',s.bio||'나를 소개해 봐!'),el('div',s.badges.map(i=>badges[i][0]).join(' · '),'miBadges'))
   let start
   pic.onpointerdown=e=>{if(!src&&s.zoom===100)return;pic.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,s.x,s.y]}
   pic.onpointermove=e=>{
    if(!start)return
    const clamp=v=>Math.max(0,Math.min(100,Math.round(v)))
    s.x=clamp(start[2]-(e.clientX-start[0])*100/pic.clientWidth);s.y=clamp(start[3]-(e.clientY-start[1])*100/pic.clientHeight)
    const layer=$('.miPic',pic)
    layer.style.transformOrigin=$('img',pic).style.objectPosition=s.x+'% '+s.y+'%'
   }
   pic.onlostpointercapture=()=>{start=null}
  }
  function replace(blob){
   seq++;loading=false
   if(src)URL.revokeObjectURL(src)
   file=blob;src=blob?URL.createObjectURL(blob):'';clear=!blob
   Object.assign(s,{x:50,y:50,zoom:100,light:100,blur:0})
   preview()
  }
  async function take(input){
   if(!input)return
   const request=++seq;loading=true;note.textContent='이미지 준비 중…'
   try{const blob=await imageFile(input);if(request!==seq||!d.open)return;replace(blob);note.textContent='사진을 드래그해 위치를 맞춰 봐.';show(0)}
   catch(e){if(request===seq)note.textContent=e.message}finally{if(request===seq)loading=false}
  }
  d.ondragover=e=>e.preventDefault()
  d.ondrop=e=>{e.preventDefault();take(e.dataTransfer.files[0])}
  d.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();take(e.clipboardData.files[0])}}
  const options=['배경','테두리','소개','배지','BGM']
  function select(key,labels){
   const sel=el('select');sel.setAttribute('aria-label',key==='mode'?'배경 모드':'상태 메시지')
   labels.forEach((v,i)=>sel.add(new Option(v,i)));sel.value=s[key]
   sel.onchange=()=>{s[key]=+sel.value;preview()};fields.append(sel)
  }
  function show(i){
   active=i;fields.replaceChildren();dispose();bgm.replaceChildren()
   Array.from(tabs.children).forEach((b,k)=>b.setAttribute('aria-pressed',i===k))
   if(i===0){
    const input=el('input');input.type='file';input.accept='image/jpeg,image/png,image/webp,image/gif';input.hidden=true
    input.onchange=()=>take(input.files[0])
    fields.append(input,btn('＋ 사진 선택 · 드롭 · Ctrl+V',()=>input.click(),'miDrop'),el('small','사진 15MB · GIF 5MB 이하. 저장하면 길드원에게 공개돼.'))
    select('mode',['캐릭터와 펫','사진만','감성 블러'])
    for(const [key,label,min,max] of [['zoom','확대',100,300],['light','밝기',40,150],['blur','흐림',0,12]]){
     const row=el('label',label),r=el('input');r.type='range';r.min=min;r.max=max;r.value=s[key];r.oninput=()=>{s[key]=+r.value;preview()};row.append(r);fields.append(row)
    }
    fields.append(btn('기본 배경으로',()=>{s.bg=s.mode=0;replace();show(0)}))
   }
   if(i<=1){
    const grid=el('div',null,'miChoices')
    ;(i?frames:backgrounds).forEach((name,k)=>{
     const b=btn((i?trims:scenes)[k]+' '+name,()=>{if(i)s.frame=k;else{s.bg=k;replace()}preview();show(i)})
     b.disabled=i===1&&k===11&&!data.enabled[15]
     b.setAttribute('aria-pressed',i?s.frame===k:!src&&s.bg===k)
     grid.append(b)
    });fields.append(grid)
   }
   if(i===2){
    const bio=el('textarea'),count=el('small')
    bio.rows=3;bio.placeholder='내 이야기 한 줄';bio.value=s.bio
    bio.oninput=()=>{s.bio=bio.value;count.textContent=[...s.bio].length+' / 60자 · 최대 두 줄';preview()}
    fields.append(el('b','자기소개'),bio,count,el('b','상태 메시지'));bio.oninput();select('status',statuses)
   }
   if(i===3){
    fields.append(el('small','대표 배지 최대 3개 · 접속 시간, 새벽 접속, 광장 채팅, 역할별 전적은 이번 버전부터 집계해.'))
    const grid=el('div',null,'miChoices')
    badges.forEach(([name,hint],k)=>{
     const has=s.badges.includes(k),locked=!data.enabled[k]
     const b=btn((k===18&&locked?'❓ 히든 배지':name),()=>{
      if(has)s.badges=s.badges.filter(v=>v!==k)
      else if(s.badges.length<3)s.badges.push(k)
      else return note.textContent='배지는 3개까지 선택할 수 있어.'
      preview();show(3)
     })
     b.title=hint;b.append(el('small',hint));b.disabled=locked&&!has;b.setAttribute('aria-pressed',has);grid.append(b)
    });fields.append(grid)
   }
   if(i===4){
    const url=el('input'),start=el('input'),loop=el('input'),label=el('label','반복 재생 ')
    url.type='url';url.placeholder='https://youtu.be/…';url.value=s.video?'https://youtu.be/'+s.video:''
    start.type='number';start.min=0;start.max=86400;start.value=s.start
    loop.type='checkbox';loop.checked=s.loop;label.append(loop)
    url.oninput=()=>{
     dispose();bgm.replaceChildren()
     try{const v=youtube(url.value);s.video=v.video;start.value=s.start=v.start;note.textContent=''}
     catch(e){s.video=null;note.textContent=e.message}
    }
    start.oninput=()=>s.start=Number(start.value);loop.onchange=()=>s.loop=loop.checked
    fields.append(el('b','유튜브 동영상 주소'),url,el('b','시작 시간 (초)'),start,label,el('small','공개 프로필에서 YouTube 플레이어가 열려. 자동 재생이 제한되면 재생 버튼을 눌러 줘.'),btn('▶ 미리 듣기',()=>{if(!s.video)return note.textContent='유튜브 링크를 확인해 줘.';dispose();dispose=music(bgm,{...s},true)}),btn('음악 지우기',()=>{s.video='';s.start=0;show(4)}))
   }
  }
  options.forEach((name,i)=>tabs.append(btn(name,()=>show(i))))
  const save=btn('적용하기',async()=>{
   if(loading)return
   if(s.video===null||!Number.isInteger(s.start)||s.start<0||s.start>86400)return note.textContent='BGM 주소와 시작 시간을 확인해 줘.'
   if([...s.bio].length>60||s.bio.split('\n').length>2)return note.textContent='자기소개는 60자, 두 줄까지 가능해.'
   note.textContent='저장 중…'
   try{await api('save',id,{settings:{...s},clear,rev:data.rev},file);if(d.open){d.close();open(id)}}
   catch(e){note.textContent=e.message}
  },'miPrimary')
  foot.append(note,btn('초기화',()=>{if(confirm('모든 설정을 초기화할까? 적용해야 저장돼.')){s=base();replace();show(active)}}),save)
  preview();show(0)
 }
 async function book(owner){
  const {pane}=modal(nick(owner)+'의 방명록')
  const list=el('section'),form=el('div',null,'miPost'),field=el('textarea'),label=el('label','비밀글 '),secret=el('input'),note=el('small')
  field.rows=2;field.placeholder='방명록에 글 남기기 · 200자 이내';field.maxLength=200
  secret.type='checkbox';label.append(secret)
  let reply=null
  function compose(p){
   reply=p;note.textContent=p?nick(p.author)+'님에게 답글 작성 중':'최근 글 50개 · 비밀글은 두 사람만 볼 수 있어.'
   secret.disabled=!!p;secret.checked=!!p?.private;cancel.hidden=!p
   if(p)field.focus()
  }
  const cancel=btn('답글 취소',()=>compose(null))
  const send=btn('등록',async()=>{
   if(!field.value.trim())return
   const text=field.value
   const r=await api('post',owner,{body:text,id:reply?.id,secret:secret.checked})
   if(field.value===text)field.value=''
   compose(null);draw(r.items)
  },'miPrimary')
  compose(null);form.append(field,note,label,cancel,send);pane.append(form,list)
  function draw(items){
   list.replaceChildren()
   if(!items.length)list.textContent='아직 방명록이 비어 있어.'
   function line(p){
    const a=el('article',null,'miEntry'+(p.parent?' miReply':'')),av=el('div')
    av.innerHTML=portrait(p.author)
    const card=el('div')
    card.append(el('b',(p.private?'🔒 ':'')+nick(p.author)),el('small',time(p.created)),el('p',p.body))
    if(!p.parent&&[owner,p.author].includes(me()))card.append(btn('답글',()=>compose(p)))
    if([owner,p.author].includes(me()))card.append(btn('삭제',async()=>{
     if(!confirm('이 글과 연결된 답글을 삭제할까?'))return
     draw((await api('delete',owner,{id:p.id})).items);compose(null)
    }))
    a.append(av,card);list.append(a)
   }
   for(const root of items.filter(p=>!p.parent)){line(root);items.filter(p=>p.parent===root.id).reverse().forEach(line)}
  }
  draw((await api('book',owner)).items)
 }
 function invite(id){
  const {pane,d}=modal('게임 초대')
  const game=el('select'),code=el('input')
  for(const [k,n] of Object.entries({mafia:'마피아',speedquiz:'스피드퀴즈','image-liar':'이미지 라이어'}))game.add(new Option(n,k))
  code.placeholder='방 코드 6자리';code.maxLength=6
  pane.append(game,code,btn('초대 보내기',async()=>{
   const room=code.value.trim().toUpperCase()
   if(!(game.value==='image-liar'?/^\d{6}$/:/^[A-Z0-9]{6}$/).test(room))throw Error('방 코드를 확인해 줘.')
   await api('invite',id,{game:game.value,id:room});d.close()
  },'miPrimary'))
 }
 async function open(id){
  if(!id)return
  stop();clean()
  const key=++session,mine=id===me(),name=nick(id)
  let src='',dispose=()=>{}
  clean=()=>{dispose();if(src)URL.revokeObjectURL(src)}
  $('#forestProfileHeading').textContent='미니 프로필'
  content.replaceChildren(el('p','프로필을 불러오는 중…'))
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  let data,warning=''
  try{data=await api('view',id)}catch(e){data={};warning=e.message}
  if(key!==session||!dialog.open)return
  const s={...base(),...data.settings}
  const card=el('section',null,'miCard'),social=el('section',null,'miSocial')
  content.replaceChildren(card,social)
  const pic=scene(s,'',portrait(id));pic.dataset.petUser=id
  const status=!online(id)&&!data.playing?'⚪ 오프라인':data.playing?('🎮 '+data.playing+' 플레이 중'):statuses[s.status]
  const stats=window.miniStats?.(id)
  card.append(pic,el('strong',name,'forest-profile-name'))
  const titleSlot=el('div');titleSlot.innerHTML=title(id);card.append(titleSlot)
  card.append(el('small',(stats?'Lv. '+stats.level+'  ·  ':'')+status),el('p',s.bio,'miBio'))
  const tray=el('div',null,'miBadges')
  for(const i of s.badges){
   const b=el('span',badges[i][0]);b.title=badges[i][1];b.tabIndex=0;tray.append(b)
  }
  card.append(tray)
  if(stats)card.append(el('small',stats.games+'판 · '+stats.wins+'승 · 승률 '+Math.round(stats.rate)+'%'))
  if(data.joined||data.created)card.append(el('small',data.joined?'가입일 '+date(data.joined):date(data.created)+' 프로필 개설'))
  if(warning)card.append(el('small',warning))
  if(data.photo)api('photo',id,{rev:data.rev}).then(blob=>{
   if(key!==session||!pic.isConnected)return
   src=URL.createObjectURL(blob);const full=scene(s,src,portrait(id));full.dataset.petUser=id;pic.replaceWith(full)
  }).catch(()=>{card.append(el('small','사진을 불러오지 못했어.'))})
  const row=el('div',null,'miCounts'),heart=btn('♥ '+(data.likes||0),async b=>{
   const r=await api('like',id)
   b.textContent='♥ '+r.likes;b.disabled=true;b.classList.add('miBeat');b.title='오늘 좋아요 완료'
  },'miLike')
  heart.disabled=!!(mine||data.liked||warning);heart.title=mine?'받은 좋아요':data.liked?'오늘 좋아요 완료':'하루 한 번 좋아요'
  row.append(el('b','TODAY '+(data.today||0)+'   /   TOTAL '+(data.total||0)),heart)
  if(mine)social.append(btn('🧸 아바타',()=>{dialog.close();$('.gm-nav-character').click()}))
  const action=btn(mine?'🎨 프로필 꾸미기':'💌 귓속말',()=>{
   dialog.close()
   if(mine)edit()
   else{location.hash='lounge';setTimeout(()=>whisper(id,name),80)}
  },'miPrimary')
  action.id='forestProfileAction';action.disabled=!mine&&!online(id)
  social.append(row,action,btn('📖 방명록',()=>book(id)))
  if(!mine)social.append(btn('게임 초대',()=>invite(id)))
  reviews.preview(id,name,social)
  const box=el('div',null,'miMusic');social.append(box)
  if(!s.video){
   const guide=el('div',null,'miEmpty')
   guide.append(el('b',mine?'내 취향을 담아 봐':'방명록에 인사를 남겨 봐'),el('small',mine?'사진과 GIF를 배경으로 쓰고, 유튜브 링크로 음악을 설정할 수 있어.':'공개글과 두 사람만 읽을 수 있는 비밀글을 남길 수 있어.'))
   social.append(guide)
  }
  dispose=music(box,s)
  if(!mine)social.append(btn('프로필 신고',async b=>{
   const reason=prompt('운영자에게 신고할 사유를 적어 줘. (120자 이내)')
   if(!reason?.trim())return
   await api('report',id,{body:reason.slice(0,120)});b.disabled=true;b.textContent='신고 접수 완료'
  },'miReport'))
 }
 function directory(){
  const {d,pane}=modal('길드원 프로필')
  const query=el('input'),list=el('section');query.placeholder='닉네임 검색'
  function search(){
   list.replaceChildren()
   for(const id of Object.keys(profiles()).filter(k=>nick(k).includes(query.value.trim())).sort((a,b)=>Number(!!online(b))-Number(!!online(a))||nick(a).localeCompare(nick(b),'ko')).slice(0,80)){
    list.append(btn((online(id)?'🟢 ':'⚪ ')+nick(id),()=>{d.close();open(id)},'miContact'))
   }
  }
  pane.append(query,list);query.oninput=search;search()
 }
 async function rankings(){
  const {d,pane}=modal('인기 프로필 TOP 10')
  pane.textContent='랭킹 집계 중…'
  const ranks=await api('rank')
  const nav=el('nav'),list=el('div');pane.replaceChildren(nav,list)
  const names=['오늘 방문','누적 좋아요','주간 인기']
  function render(i){
   Array.from(nav.children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
   list.replaceChildren(el('small',['한국 시간 자정부터 집계','계정별 하루 1회','월요일부터 방문 1점 · 좋아요 2점'][i]))
   ranks[i].forEach(({owner,score},k)=>list.append(btn((k+1)+'위　'+nick(owner)+'　·　'+score+['명','개','점'][i],()=>{d.close();open(owner)},'miContact')))
   if(!ranks[i].length)list.append(el('p','아직 집계된 기록이 없어.'))
  }
  names.forEach((name,i)=>nav.append(btn(name,()=>render(i))));render(0)
 }
 async function inbox(){
  const {d,pane}=modal('프로필 알림')
  pane.textContent='알림 확인 중…'
  const {items,reports}=await api('inbox')
  pane.replaceChildren();bell.textContent='🔔 알림'
  for(const r of reports){
   const row=el('div',null,'miPost')
   row.append(el('p',nick(r.owner)+' 신고 · '+r.reason),btn('프로필 확인',()=>{d.close();open(r.owner)}))
   for(const reset of [false,true])row.append(btn(reset?'신고된 설정 삭제':'처리 완료',async()=>{
    if(reset&&!confirm('해당 프로필의 사진과 설정을 모두 삭제할까?'))return
    await api('moderate',r.owner,{id:r.id,reset});row.remove()
   }))
   pane.append(row)
  }
  if(!items.length)pane.append(el('p','아직 도착한 알림이 없어.'))
  for(const a of items){
   const text={like:'좋아요를 눌렀어',book:'방명록을 남겼어',reply:'답글을 남겼어',invite:'게임에 초대했어'}[a.kind]
   const b=btn((a.seen?'':'🟣 ')+nick(a.actor)+' 님이 '+text,()=>{
    if(a.kind==='invite'){
     if(!/^(mafia|speedquiz|image-liar)\/[A-Z0-9]{6}$/.test(a.extra))return
     const [game,room]=a.extra.split('/')
     if(confirm(room+' 방에 참가할까?')){d.close();window.miniJoin(game,room)}
    }else{d.close();a.kind==='like'?open(a.actor):book(a.extra)}
   },'miContact')
   b.append(el('small',time(a.created)));pane.append(b)
  }
 }
 const tools=el('div',null,'miTools'),bell=btn('🔔 알림',inbox)
 tools.append(btn('내 프로필',()=>open(me())),btn('길드원 찾기',directory),btn('🏆 인기',rankings),bell)
 $('#lounge .section-heading').append(tools)
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-mini-edit]'))edit()
  if(e.target.closest('[data-mini-self]'))open(me())
  const member=e.target.closest('[data-member-uid]')
  if(member&&!e.target.closest('button'))open(member.dataset.memberUid)
 })
 let pending=false,last=''
 async function pulse(){
  if(document.hidden||!me()||pending)return
  pending=true
  try{
   const game=playing();const r=await api('pulse',me(),{playing:game,joined:Date.parse(getAuth().currentUser?.metadata.creationTime)})
   last=game
   const count=r.items.filter(a=>!a.seen).length+r.reports.length
   bell.textContent='🔔 알림'+(count?' '+count:'')
  }catch{}finally{pending=false}
 }
 setInterval(pulse,60000)
 setInterval(()=>{if(playing()!==last)pulse()},5000)
 window.addEventListener('guild-firebase-ready',pulse)
 document.addEventListener('visibilitychange',pulse)
 window.addEventListener('mini-match',e=>api('match',me(),{id:e.detail}).catch(()=>{}))
 pulse()
 return {open,chat:()=>api('chat').catch(()=>{})}
}
