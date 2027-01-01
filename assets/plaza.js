const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const plaza=$('#lounge'),map=$('#forestMap')
const games={mafia:'마피아',speedquiz:'스피드퀴즈','image-liar':'이미지 라이어'}
const tabs=['lounge','games','gm-profile','gm-shop-panel']
function route(){
 const hash=location.hash.slice(1)
 const tab=tabs.includes(hash)?hash:hash==='image-liar'?'games':'lounge'
 document.body.dataset.tab=tab
 all('.gm-main-nav a').forEach(a=>{
  if(a.hash==='#'+tab)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 })
 if(tab!=='gm-shop-panel')$('#gm-shop-dialog')?.close()
 if(tab!=='lounge')exitFull()
 window.scrollTo({top:0,behavior:'instant'})
 if(tab==='lounge'&&!$('dialog[open],#modal.open'))map.focus({preventScroll:true})
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]')
 if(!a||!tabs.includes(a.hash.slice(1))||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
 e.preventDefault()
 if(location.hash!==a.hash)history.pushState(null,'',a.hash)
 route()
})
window.addEventListener('hashchange',route)
const full=$('#full')
function syncFull(){
 const on=!!document.fullscreenElement||plaza.classList.contains('wide')
 full.textContent=on?'↙ 축소':'⛶ 전체화면'
 document.body.classList.toggle('expanded',on)
}
async function exitFull(){
 if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{})
 plaza.classList.remove('wide');syncFull()
}
document.addEventListener('fullscreenchange',syncFull)
full.onclick=async()=>{
 if(document.body.classList.contains('expanded'))return exitFull()
 try{await document.documentElement.requestFullscreen()}catch{plaza.classList.add('wide')}
 syncFull();map.focus({preventScroll:true})
}
route()
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.keyCode===229||e.ctrlKey||e.altKey||e.metaKey)return
 if(e.key==='Escape'&&!$('dialog[open],#modal.open')){
  if(e.target.id==='lobbyChatInput'){e.preventDefault();map.focus({preventScroll:true})}
  else if(plaza.classList.contains('wide'))exitFull()
  return
 }
 if(e.key!=='Enter'||e.target.closest('input,textarea,select,button,a,[contenteditable=true],.forest-actor'))return
 const scope=$('dialog[open]')||$('#modal.open')||plaza
 const input=scope.querySelector('#sqInput,.sq-wait-chat input,.gm-wc-input,textarea[data-chat-input],#lobbyChatInput')
 if(!input||input.disabled||!scope.getClientRects().length)return
 e.preventDefault()
 if(input.id==='lobbyChatInput'&&$('#forestChat.collapsed'))$('#forestChatToggle').click()
 input.focus({preventScroll:true})
})
const portal=document.createElement('dialog')
portal.id='roomPortal'
portal.innerHTML='<header><strong>🎮 미니게임 포탈</strong><button aria-label="닫기">✕</button></header><div id="launchers"></div><h3>대기 중인 방</h3><div id="rooms"></div><small>이미지 라이어는 광장 공개를 선택한 방만 표시돼.</small>'
document.body.append(portal)
portal.querySelector('button').onclick=()=>portal.close()
function button(label,click){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;return b
}
const lists={},seen=new Set()
window.miniJoin=openGame
function openGame(game,code){
 portal.close()
 const card=$('[data-game="'+game+'"]')
 if(!card)return
 if(game==='image-liar'){
  card.dataset.room=code||''
 }
 card.click()
 if(!code||game==='image-liar')return
 const mafia=game==='mafia',field=$(mafia?'#mafiaRoomCode':'#sqJoinCode')
 if(field){field.value=code;$(mafia?'#joinMafiaRoom':'#sqJoin').click()}
}
for(const [id,name] of Object.entries(games))$('#launchers').append(button(name,()=>openGame(id)))
window.addInvite=(anchor,game,code)=>{
 if(!anchor||!code)return
 anchor.after(button('초대 링크',async e=>{
  const link=location.origin+location.pathname+'#join/'+game+'/'+code
  try{await navigator.clipboard.writeText(link);e.target.textContent='복사 완료'}catch{prompt('친구에게 보낼 초대 링크',link)}
 }))
}
function draw(){
 const rooms=$('#rooms');rooms.replaceChildren()
 for(const r of Object.values(lists).flat()){
  const row=document.createElement('div'),label=document.createElement('span')
  label.textContent=games[r.game]+' · '+r.host+'  '+r.count+'/'+r.max+'명'
  const join=button(r.count>=r.max?'가득 참':'따라가기',()=>openGame(r.game,r.code))
  join.disabled=r.count>=r.max
  const copy=document.createElement('small');copy.textContent=r.code
  row.append(label,copy,join);window.addInvite(copy,r.game,r.code);rooms.append(row)
 }
 if(!rooms.children.length)rooms.textContent='아직 대기 중인 방이 없어. 위에서 게임을 골라 방을 만들어 봐!'
}
function update(game,rows){
 const first=!lists[game]
 lists[game]=rows.map(r=>({...r,game}))
 for(const r of rows){
  const key=game+r.code
  if(!first&&!seen.has(key)){
   const box=$('#roomAlert')
   box.replaceChildren(button('📣 '+r.host+' · '+games[game]+' 방 개설 →',()=>openGame(game,r.code)))
   clearTimeout(box.timer);box.timer=setTimeout(()=>box.replaceChildren(),30000)
   box.dataset.key=key
  }
  seen.add(key)
 }
 const box=$('#roomAlert')
 if(box.dataset.key?.startsWith(game)&&!rows.some(r=>game+r.code===box.dataset.key))box.replaceChildren()
 if(portal.open)draw()
}
let loading=false
async function liarRooms(){
 if(loading||document.hidden)return
 loading=true
 try{
  const res=await fetch('https://gangmini-image-liar.comfortingdrive8192.chatgpt.site/plaza',{credentials:'omit',cache:'no-store'})
  if(res.ok)update('image-liar',(await res.json()).map(r=>({...r,max:12})))
 }catch{}finally{loading=false}
}
$('#forestGame').onclick=$('#portal').onclick=()=>{draw();portal.showModal();liarRooms()}
let connected
function connect(){
 const fb=window.guildFirebase
 if(!fb||connected===fb)return
 connected=fb
 fb.listenMafiaRooms(rs=>update('mafia',rs.map(r=>({host:r.hostNickname,code:r.roomId,count:Object.keys(r.players||{}).length,max:12}))))
 fb.speedQuiz.listenRooms(rs=>update('speedquiz',Object.values(rs).filter(r=>r?.status==='waiting'&&Date.now()-r.updatedAt<1800000).map(r=>({host:Object.values(r.slots||{}).find(p=>p.uid===r.hostUid)?.nickname||'방장',code:r.roomId,count:Object.keys(r.slots||{}).length,max:r.maxPlayers}))))
 const match=location.hash.match(/^#join\/(mafia|speedquiz|image-liar)\/([A-Z0-9]{6})$/)
 if(match){
  history.replaceState(null,'','#lounge')
  if(confirm(games[match[1]]+' '+match[2]+' 방에 참가할까?'))openGame(match[1],match[2])
 }
}
window.addEventListener('guild-firebase-ready',connect)
connect();liarRooms();setInterval(()=>{if(document.body.dataset.tab==='lounge')liarRooms()},12000)
