import {getAuth} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'

const api='https://gangmini-image-liar.comfortingdrive8192.chatgpt.site/reviews'
const linked=()=>!!window.guildFirebase&&window.guildFirebase.account().anonymous===false
async function request(target,op,params={}){
  let jwt
  if(linked()){
    const user=getAuth().currentUser
    if(!user||user.uid!==window.guildFirebase.uid)throw Error('다시 로그인해 주세요.')
    jwt=await user.getIdToken()
  }
  const res=await fetch(api,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',body:JSON.stringify({target,op,jwt,...params}),signal:AbortSignal.timeout(12000)})
  const result=await res.json()
  if(!res.ok)throw Error(result.error||'한줄평을 확인하지 못했어요.')
  return result
}
const stamp=time=>new Date(time).toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
const top=items=>items.reduce((best,item)=>item.hearts>(best?.hearts||0)?item:best,null)
const mystery='<svg viewBox="0 0 48 48" aria-label="익명 캐릭터"><path fill="#a185bc" d="M8 45v-5a16 12 0 0132 0v5Z"/><circle cx="24" cy="18" r="15" fill="#82619e"/><text x="24" y="26" text-anchor="middle" font-size="22" font-weight="900" fill="white">?</text></svg>'
export function setupReviews({profile,art,title,esc}){
  const dialog=document.createElement('dialog')
  dialog.id='gmReviews'
  dialog.setAttribute('aria-labelledby','rvHeading')
  document.body.append(dialog)
  const alert=document.createElement('button')
  alert.type='button';alert.id='rvNotice';alert.hidden=true;alert.setAttribute('aria-live','polite')
  document.querySelector('#lounge .section-heading').append(alert)
  const ownId=()=>window.guildFirebase?.uid
  const mine=()=>current?.id===ownId()
  const get=s=>dialog.querySelector(s)
  let current,noticeSeq=0,timer
  async function notify(){
    if(document.hidden||!linked()||dialog.open)return
    const seq=++noticeSeq
    try{
      const {unread}=await request(ownId(),'unread')
      if(seq!==noticeSeq)return
      alert.hidden=!unread;alert.textContent='💬 새 한줄평 '+unread+'개'
    }catch{}
  }
  async function seen(session){
    if(!mine()||!linked())return
    alert.hidden=true;noticeSeq++
    const ids=session.items.filter(x=>x.fresh).map(x=>x.id)
    for(let i=0;i<ids.length;i+=80){
      try{await request(session.id,'seen',{ids:ids.slice(i,i+80)})}catch{break}
    }
  }
  function summarize(session){
    if(!session.button?.isConnected)return
    session.button.textContent='💬 한줄평 '+session.items.length+'개'
    const pinned=session.items.find(x=>x.pinned)
    session.quote.hidden=!pinned
    session.quote.textContent=pinned?'📌 '+pinned.body:''
  }
  function preview(id,name,content){
    const button=document.createElement('button'),quote=document.createElement('p')
    button.type='button';button.className='rvLaunch';button.textContent='💬 한줄평'
    quote.hidden=true;quote.className='rvQuote'
    content.insertBefore(quote,content.querySelector('#forestProfileAction'))
    content.append(button)
    const session={id,name,button,quote,items:[]}
    button.onclick=()=>open(id,name,button,quote)
    request(id,'list').then(({items})=>{
      if(button.isConnected&&current?.button!==button){session.items=items;summarize(session)}
    }).catch(()=>{})
  }
  function draw(){
    const {items,sort}=current
    const best=top(items),own=items.find(x=>x.mine)
    get('#rvTotal').textContent='전체 '+items.length+'개'
    for(const b of dialog.querySelectorAll('[data-sort]'))b.setAttribute('aria-pressed',String(sort===b.dataset.sort))
    const ordered=[...items].sort((a,b)=>b.pinned-a.pinned||Number(b===best)-Number(a===best)||(sort==='hearts'?b.hearts-a.hearts:0)||b.created-a.created)
    const disabled=linked()?'':'disabled'
    get('#rvList').innerHTML=ordered.map(item=>{
      const person=item.uid?profile(item.uid):null
      const label=!item.uid?'익명':person?.nickname||'길드원'
      return `<section data-key="${esc(item.id)}" class="rvCard ${item.pinned?'rvPinned':item===best?'rvBest':''}">
        <div class="rvBy"><div class="rvArt">${item.uid?art(person?.avatar):mystery}</div>
        <div class="rvName">${item.uid?title(item.uid):''}<strong>${esc(label)}</strong>${item.mine?' · 나':''}</div>
        <div class="rvLabels">${item.fresh?' <small>NEW</small>':''}${item.pinned?' <small>📌 대표</small>':''}${item===best?' <small>🏆 베스트</small>':''}</div></div>
        <p>${esc(item.body)}</p>
        <div class="rvFoot"><button data-action="heart" aria-pressed="${!!item.liked}" aria-label="좋아요 ${item.hearts}개" ${disabled}>${item.liked?'♥':'♡'} ${item.hearts}</button>
        <time>${stamp(item.created)}${item.edited?' · 수정됨':''}</time>
        ${mine()&&linked()?'<button data-action="pin">'+(item.pinned?'대표 해제':'대표 지정')+'</button>':''}
        ${item.mine?'<button data-action="edit">수정</button>':''}
        ${item.mine||mine()&&linked()?'<button data-action="delete">삭제</button>':''}</div>
      </section>`
    }).join('')||'<p class="rvEmpty">아직 받은 한줄평이 없어요.</p>'
    const editor=get('#rvEditor')
    editor.hidden=!linked()||mine()||!!own&&!current.edit
    get('#rvHint').textContent=!linked()?'계정을 연동하면 한줄평을 쓰거나 좋아요를 누를 수 있어요.':mine()?'마음에 드는 한줄평을 프로필에 대표로 걸어 보세요.':own&&!current.edit?'내가 쓴 한줄평은 수정하거나 삭제할 수 있어요.':'한 사람에게 한 개씩 남길 수 있어요. 모든 길드원이 볼 수 있어요.'
    get('#rvSave').textContent=current.edit?'수정 완료':'등록'
    get('#rvCancel').hidden=!current.edit
    summarize(current)
  }
  function resetEditor(){
    current.edit=null;get('#rvEditor').reset();get('#rvCount').textContent='0 / 50'
  }
  async function sync(op,params){
    const s=current
    if(!s||s.busy)return
    s.busy=true;dialog.setAttribute('aria-busy','true')
    const status=get('#rvStatus')
    status.textContent=op==='list'&&!s.ready?'불러오는 중…':''
    try{
      const result=await request(s.id,op,params)
      if(current!==s)return
      status.textContent='';s.items=result.items;s.ready=true
      if(['edit','create','delete'].includes(op))resetEditor()
      draw()
      if(op==='list')seen(s)
      if(op==='create'||op==='edit'){status.textContent='저장했어요.';dialog.scrollTop=0}
    }catch(e){
      if(current!==s)return
      status.textContent=e.message||'잠시 후 다시 시도해 주세요.'
      if(!s.ready)get('#rvList').innerHTML='<button data-action="retry">다시 시도</button>'
    }finally{
      s.busy=false
      if(current===s)dialog.removeAttribute('aria-busy')
    }
  }
  function open(id,name,button,quote){
    if(!id||dialog.open)return
    current={id,name,button,quote,items:[],sort:'new'}
    dialog.innerHTML=`<header><div><small>GANGMINI　/　한줄평</small><h2 id="rvHeading">${esc(name)}님의 한줄평</h2></div><button id="rvClose" aria-label="닫기">×</button></header>
    <div class="rvBody"><p id="rvHint"></p>
    <form id="rvEditor" hidden><input id="rvText" aria-label="한줄평 내용" placeholder="기억에 남는 순간이나 고마운 마음을 남겨 봐요" required autocomplete="off">
    <div class="rvFoot"><label><input type="checkbox" id="rvAnon"> 익명으로 작성</label><span id="rvCount">0 / 50</span><button type="button" id="rvCancel">취소</button><button id="rvSave">등록</button></div></form>
    <div id="rvStatus" role="status"></div><nav><strong id="rvTotal"></strong><button data-sort="new">최신순</button><button data-sort="hearts">인기순</button></nav><div id="rvList"></div></div>`
    get('#rvClose').onclick=()=>dialog.close()
    get('#rvText').oninput=e=>{const input=e.target
      if(!e.isComposing)input.value=Array.from(input.value).slice(0,50).join('')
      get('#rvCount').textContent=Array.from(input.value).length+' / 50'
    }
    get('#rvEditor').onsubmit=e=>{
      e.preventDefault()
      const body=get('#rvText').value.trim(),anonymous=get('#rvAnon').checked
      if(!body||Array.from(body).length>50){get('#rvStatus').textContent='1~50자로 입력해 주세요.';return}
      if(current.edit&&!current.edit.uid&&!anonymous&&!confirm('수정하면 닉네임과 아바타가 공개돼요. 계속할까요?'))return
      sync(current.edit?'edit':'create',{id:current.edit?.id,body,anonymous})
    }
    dialog.showModal();dialog.scrollTop=0;sync('list')
    timer=setInterval(()=>{if(!document.hidden&&current?.ready&&!current.edit&&!get('#rvText').value)sync('list')},20000)
  }
  dialog.onclick=e=>{
    const b=e.target.closest('button')
    if(!b||!current||current.busy)return
    if(b.dataset.sort){current.sort=b.dataset.sort;draw();return}
    if(b.id==='rvCancel'){resetEditor();draw();return}
    const op=b.dataset.action
    if(op==='retry')return sync('list')
    const id=b.closest('[data-key]')?.dataset.key,item=current.items.find(i=>i.id===id)
    if(!item)return
    if(op==='edit'){
      current.edit=item;draw()
      get('#rvText').value=item.body;get('#rvText').focus();get('#rvAnon').checked=!item.uid
      get('#rvCount').textContent=Array.from(item.body).length+' / 50';dialog.scrollTop=0
    }else if(op==='delete'){
      if(confirm('이 한줄평을 삭제할까요?'))sync(op,{id})
    }else if(op==='pin'||op==='heart')sync(op,{id,on:!(op==='pin'?item.pinned:item.liked)})
  }
  dialog.onclose=()=>{current=null;clearInterval(timer);dialog.replaceChildren();notify()}
  function openMine(){const id=ownId();if(id)open(id,profile(id)?.nickname||'나')}
  alert.onclick=openMine
  document.addEventListener('visibilitychange',notify)
  window.addEventListener('guild-firebase-ready',notify)
  setInterval(notify,60000);notify()
  return {preview,openMine}
}
