import {getAuth} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'
const endpoint='https://gangmini-image-liar.comfortingdrive8192.chatgpt.site/pets'
const names=('펫 삼색냥 코기 솜토끼 햄찌 홍여우 판다 레서판다 너굴이 다람이 밤곰 고슴이 꽃사슴 수달 몽실양 생쥐 코알라 사자 호랑이 코끼리 기린 알파카 밀크소 돼지 포니 늑대 '+
'펭귄 병아리 오리 부엉이 앵무새 파랑새 홍학 공작 큰부리새 백조 돌고래 범고래 물범 흰긴수염고래 상어 문어 해파리 불가사리 꽃게 거북이 해마 금붕어 복어 우파루파 가오리 '+
'초록용 유니콘 불사조 그리핀 페가수스 꼬마유령 슬라임 박쥐 예티 꼬마악마 버섯요정 새싹이 나무정령 도토리 선인장 꿀벌 나비 무당벌레 달팽이 애벌레 개구리 도마뱀 공룡 카멜레온 악어 '+
'딸기토끼 레몬삐약 복숭아냥 포도곰 수박멍 컵케이크 도넛 푸딩 아이스크림 식빵 구름양 달토끼 별고양이 햇살사자 눈사람 로봇 비행접시 외계인 우주멍 로켓펭귄 해적수달 마법사냥 기사햄찌 간호오리 요리판다').split(' ')
const $=id=>document.getElementById('pet'+id),dialog=$('Dialog'),art=window.petArt
const image=id=>'<img src="'+art[id]+'" alt="">'
$('Line').innerHTML=[3,5,26,1].map(image).join('')
let companions={},busy=false,only=false,state,selected=3,user,unsubscribe,refreshId=0
const nickname=id=>state?.names[id]||names[id]
const selector='.forest-actor[data-uid],[data-pet-user],.mafia-player-slot[data-sticker-uid],.profile-avatar,[data-member-uid]'
function sync(){
 for(const el of document.querySelectorAll(selector)){
  const actor=el.matches('.forest-actor')
  const uid=el.dataset.petUser||el.dataset.uid||el.dataset.stickerUid||el.dataset.memberUid||window.guildFirebase?.uid
  const pet=companions[uid]
  const target=actor?el:el.matches('svg')?el:el.querySelector('svg.pixel-character')
  if(!target)continue
  const old=target.querySelector('.gmPet,.petSvg')
  if(old&&pet&&old.dataset.key===pet.id+':'+pet.name)continue
  old?.remove()
  if(!pet||!art[pet.id])continue
  const pic=actor?document.createElement('img'):document.createElementNS('http://www.w3.org/2000/svg','image')
  pic.dataset.key=pet.id+':'+pet.name
  if(actor){
   pic.className='gmPet';pic.src=art[pet.id];pic.alt=pic.title=pet.name||names[pet.id]
  }else for(const [key,value] of Object.entries({class:'petSvg',href:art[pet.id],width:'36%',height:'36%',x:'64%',y:'63%','aria-label':pet.name||names[pet.id]}))pic.setAttribute(key,value)
  target.append(pic)
 }
}
let pending=false
new MutationObserver(records=>{
 if(!pending&&records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&!n.matches('.gmPet,.petSvg')&&(n.matches(selector+',svg.pixel-character')||n.querySelector(selector+',svg.pixel-character'))))){
  pending=true;requestAnimationFrame(()=>{pending=false;sync()})
 }
}).observe(document.body,{childList:true,subtree:true})
async function refresh(){
 if(document.hidden)return
 const seq=++refreshId
 try{
 const res=await fetch(endpoint,{cache:'no-store',credentials:'omit'})
 if(!res.ok)throw Error()
 const list=await res.json()
 if(seq===refreshId){companions=list;sync()}
 $('Banner').dataset.online='yes'
 }catch{$('Banner').dataset.online='no';if(dialog.open&&!state)$('Msg').textContent='펫 서버 연결 확인 중 · 도감만 볼 수 있어.'}
}
window.myPetArt=()=>art[companions[window.guildFirebase?.uid]?.id]
refresh();setInterval(refresh,30000);document.addEventListener('visibilitychange',refresh)
document.addEventListener('click',e=>{
 const target=e.target.closest('.gmPet,#petBig,.petSvg')
 if(!target)return
 e.stopPropagation()
 const r=target.getBoundingClientRect(),heart=document.createElement('span')
 heart.className='gmHeart';heart.textContent='♥'
 heart.style.left=r.left+r.width*.5+'px';heart.style.top=r.top+'px'
 ;(dialog.open?dialog:document.body).append(heart)
 setTimeout(()=>heart.remove(),850)
},true)
function render(){
 const have=state?.owned[selected],active=state?.active===selected
 $('Stage').innerHTML='<button id="petBig" aria-label="쓰다듬기">'+image(selected)+'</button><strong></strong><small></small>'
 $('Stage').querySelector('strong').textContent=nickname(selected)
 $('Stage').querySelector('small').textContent=names[selected]+' · '+(active?'동행 중':have?'보유 '+have+'마리':'미보유')+'　|　100종 모두 1% · 중복 가능'
 const free=state?.draws===0
 $('Controls').innerHTML=(state?'<b>🎟 '+state.tickets+'장</b><button id="petDraw" '+(!free&&!state.tickets?'disabled':'')+'>'+(free?'첫 무료 뽑기':'뽑기권 1장 사용')+'</button>':'')+
 (have?'<button id="petEquip">'+(active?'동행 해제':'동행하기')+'</button><button id="petRename">이름 변경</button>':'')
 $('Count').textContent=Object.keys(state?.owned||{}).length+' / 100종'
 $('All').setAttribute('aria-pressed',!only);$('Owned').setAttribute('aria-pressed',only)
 const grid=$('Grid');grid.replaceChildren()
 for(let id=1;id<=100;id++){
  const count=state?.owned[id]
  if(only&&!count)continue
  const b=document.createElement('button')
  b.className=(count?'have ':'')+(selected===id?'selected':'')
  b.innerHTML=image(id)+(count?'<i>'+(state.active===id?'♥ ':'')+'×'+count+'</i>':'')
  b.append(nickname(id));b.onclick=()=>{if(!busy){selected=id;render();dialog.scrollTop=0}}
  grid.append(b)
 }
 if(!grid.children.length)grid.innerHTML='<p>아직 함께하는 펫이 없어.</p>'
}
function admin(){
 if(!state?.admin||unsubscribe)return
 $('Admin').innerHTML='<details><summary>운영자 · 이벤트 뽑기권 지급</summary><form><select required></select><input name="code" required maxlength="36" placeholder="지급 코드"><input name="qty" type="number" min="1" max="100" required value="1"><button>지급</button></form><small>계정마다 코드당 한 번만 지급돼. 한글, 영문, 숫자, -와 _ 사용 가능</small></details>'
 const form=$('Admin').querySelector('form'),select=form.querySelector('select')
 unsubscribe=window.guildFirebase.listenProfiles(profiles=>{
  const before=select.value
  select.replaceChildren(new Option('계정 선택',''))
  for(const [uid,p] of Object.entries(profiles))select.add(new Option((p.nickname||'플레이어')+' · '+uid,uid))
  select.value=before
 })
 form.onsubmit=e=>{
  e.preventDefault()
  if(!busy&&confirm(select.selectedOptions[0].text+' 계정에 '+form.qty.value+'장 지급할까?'))run('grant',{target:select.value,event:form.code.value.trim(),qty:+form.qty.value})
 }
}
async function run(type,data={}){
 if(busy)return
 busy=true
 const draw=type==='draw'
 $('Msg').textContent=draw?'어떤 친구가 나올까?':'계정 확인 중…'
 let timer
 if(draw){$('Stage').classList.add('drawing');timer=setInterval(()=>{$('Big').firstChild.src=art[1+Math.floor(Math.random()*100)]},95)}
 try{
 const send=async(action,body)=>{
  if(!user||user.isAnonymous||user.uid!==window.guildFirebase?.uid||getAuth().currentUser?.uid!==user.uid)throw Error('계정을 연동하면 첫 뽑기가 무료야.')
  const jwt=await user.getIdToken()
  const res=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',body:JSON.stringify({jwt,type:action,...body}),signal:AbortSignal.timeout(15000)})
  const result=await res.json()
  if(!res.ok)throw Error(result.error||'잠시 후 다시 열어 줘.')
  return result
 }
 let result=await send(type,data)
 if(draw)await new Promise(r=>setTimeout(r,900))
 if(type==='grant')result=await send('status',{})
 state=result
 if(result.last)selected=result.last
 else if(type==='status')selected=state.active||+Object.keys(state.owned)[0]||3
 ++refreshId
 companions[user.uid]=state.active?{id:state.active,name:state.names[state.active]||''}:null
 sync();admin()
 $('Msg').textContent=draw?names[selected]+' 획득! '+(state.draws===1?'첫 펫과 동행을 시작했어.':'총 '+state.owned[selected]+'마리'):type==='grant'?'뽑기권 지급 완료':state.draws&&!state.tickets?'다음 뽑기에는 이벤트 뽑기권이 필요해.':'계정당 첫 1회 무료 · 뽑기권은 코인으로 구매할 수 없어.'
 }catch(e){$('Msg').textContent=e instanceof TypeError||e.name==='TimeoutError'?'연결을 확인하고 다시 열어 줘.':e.message}
 finally{clearInterval(timer);$('Stage').classList.remove('drawing');busy=false;render();dialog.scrollTop=0}
}
$('Open').onclick=()=>{
 state=null;only=false;selected=3;render();dialog.showModal()
 try{user=getAuth().currentUser}catch{user=null}
 if($('Banner').dataset.online==='no')refresh()
 run('status')
}
$('Close').onclick=()=>{if(!busy)dialog.close()}
dialog.oncancel=e=>{if(busy)e.preventDefault()}
dialog.onclose=()=>{unsubscribe?.();unsubscribe=null;$('Admin').replaceChildren()}
$('Owned').onclick=()=>{if(!busy){only=true;render()}}
$('All').onclick=()=>{if(!busy){only=false;render()}}
$('Controls').onclick=e=>{
 if(!state||busy)return
 if(e.target.id==='petDraw')run('draw',{expected:state.draws})
 if(e.target.id==='petEquip')run('equip',{id:state.active===selected?0:selected})
 if(e.target.id==='petRename'){
 const name=prompt('한글, 영문, 숫자 10자 이내 · 비우면 기본 이름',nickname(selected))
 if(name!==null)run('rename',{id:selected,name:name.trim()})
 }
}
