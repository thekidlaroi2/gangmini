(()=>{
  const launch=document.getElementById('kidLaunch'), dialog=document.getElementById('kidTalk')
  const root=document.getElementById('kidReader').attachShadow({mode:'open'})
  const art=launch.querySelector('svg').outerHTML
  root.innerHTML=`<link rel="stylesheet" href="./assets/talk/panel.css?v=1">
    <header>${art}<strong>KID TALK</strong><span>길드원 릴레이 인터뷰</span><button id="close" aria-label="닫기">×</button></header>
    <div class="grid"><aside><label>회차 목록</label><nav aria-label="회차 목록"></nav></aside>
    <article tabindex="0" aria-label="인터뷰 본문"><div class="tools"><select aria-label="회차 선택"></select>
    <span id="source"></span><button id="zoom" aria-pressed="false">큰 글씨</button><button id="copy">링크 복사</button><progress max="1" value="0" aria-label="읽은 분량"></progress></div><main></main></article></div>`
  const $=s=>root.querySelector(s),main=$('main'),article=$('article'),select=$('select')
  const pad=i=>String(i).padStart(2,'0')
  function add(parent,type,text,cls){
    const el=document.createElement(type)
    el.textContent=text
    if(cls)el.className=cls
    parent.append(el)
    return el
  }
  const gate=document.createElement('form')
  gate.id='gate'
  gate.innerHTML=`<div>${art}<div class="tag">KID TALK　/　입장 퀴즈</div>
  <h1>길드 디코 3F에 도도피시방 아래에 무슨 채널이 있나요?</h1>
  <label for="answer">채널 이름</label>
  <div class="entry"><input id="answer" type="text" placeholder="정답을 입력해 줘" maxlength="40" autocomplete="off" required><button type="submit">입장하기 →</button></div>
  <p role="status" id="status"></p></div>`
  root.append(gate)
  let episodes,restore='',copyTimer,attempt=0
  const answer=$('#answer'),submit=$('#gate button')
  function lock(){
    attempt++
    document.getElementById('kidReader').removeAttribute('data-reading');episodes=null
    main.replaceChildren();$('nav').replaceChildren();select.replaceChildren()
    $('#source').textContent=''
    $('.grid').hidden=true;gate.hidden=false
    answer.value='';submit.disabled=false;$('#status').textContent=''
  }
  lock()
  gate.onsubmit=async e=>{
    e.preventDefault()
    if(submit.disabled||!answer.value.trim())return
    const id=++attempt
    submit.disabled=true
    $('#status').textContent='확인 중…'
    try{
      const response=await fetch('https://gangmini-image-liar.comfortingdrive8192.chatgpt.site/talk',{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',body:JSON.stringify({answer:answer.value.trim()}),signal:AbortSignal.timeout(12000)})
      if(!response.ok)throw Error(response.status===403?'wrong':'network')
      const data=await response.json()
      if(id!==attempt||!dialog.open)return
      document.getElementById('kidReader').setAttribute('data-reading','');episodes=data
      for(let n=data.length;n>0;n--){
        const ep=data[n-1],b=add($('nav'),'button','')
        add(b,'span',pad(n));b.append(ep.name+' 편')
        if(n===data.length)add(b,'i','최신')
        b.onclick=()=>browse(n)
        select.add(new Option(n+'회 '+ep.name+' 편',n))
      }
      gate.hidden=true;$('.grid').hidden=false;answer.value=''
      route()
    }catch(err){
      if(id!==attempt)return
      $('#status').textContent=err.message==='wrong'?'정답이 아니야. 채널 이름을 다시 확인해 줘.':'연결을 확인하고 다시 시도해 줘.'
      answer.select()
    }finally{if(id===attempt)submit.disabled=false}
  }
  function progress(){
    const max=article.scrollHeight-article.clientHeight
    $('progress').value=max>0?article.scrollTop/max:1
  }
  function browse(n){
    history.replaceState(history.state,'','#kid-talk/'+n)
    render(n)
  }
  function render(n){
    const ep=episodes[n-1]
    if(!ep)return browse(episodes.length)
    select.value=String(n)
    $('nav').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-current',String(n===episodes.length-i)))
    $('#source').textContent=n+'회 · '+ep.name+' 편'
    main.replaceChildren()
    const title=add(main,'div','','title'),head=add(title,'div','')
    add(head,'div','EP. '+pad(n)+'   /   '+ep.items.length+'문답','tag')
    add(head,'h1',ep.name+' 편')
    title.insertAdjacentHTML('beforeend',art)
    if(ep.opening)add(main,'p',ep.opening,'intro')
    ep.items.forEach(({question,talk},i)=>{
      const section=add(main,'section',''),heading=add(section,'h2','')
      add(heading,'span','Q'+pad(i+1))
      heading.append(question)
      for(const [kind,text] of talk){
        if(kind==='note'){add(section,'p',text,'note');continue}
        const line=add(section,'div','','line '+kind)
        add(line,'b',kind==='host'?'🐧 더키':ep.name)
        add(line,'p',text)
      }
    })
    const foot=add(main,'footer','')
    if(n>1)add(foot,'button','← '+(n-1)+'회 '+episodes[n-2].name).onclick=()=>browse(n-1)
    if(n<episodes.length)add(foot,'button',(n+1)+'회 '+episodes[n].name+' →').onclick=()=>browse(n+1)
    else add(foot,'button','맨 위로 ↑').onclick=()=>article.scrollTop=0
    article.scrollTop=0
    article.focus({preventScroll:true})
    requestAnimationFrame(progress)
    clearTimeout(copyTimer);$('#copy').textContent='링크 복사'
  }
  function route(){
    const match=location.hash.match(/^#kid-talk(?:\/(\d+))?$/)
    if(!match){if(dialog.open)dialog.close();return}
    if(!dialog.open)dialog.showModal()
    if(!episodes){answer.focus();return}
    render(Number(location.hash.split('/')[1])||episodes.length)
  }
  select.onchange=()=>browse(+select.value)
  $('#zoom').onclick=()=>{
    const on=$('#zoom').getAttribute('aria-pressed')!=='true'
    $('#zoom').setAttribute('aria-pressed',String(on))
    main.style.setProperty('--body',on?'19px':'16px');progress()
  }
  $('#copy').onclick=async()=>{
    const url=new URL(location.href);url.hash='kid-talk/'+(select.value||'')
    try{await navigator.clipboard.writeText(url.href);$('#copy').textContent='복사 완료';clearTimeout(copyTimer);copyTimer=setTimeout(()=>$('#copy').textContent='링크 복사',1600)}
    catch{prompt('회차 링크',url.href)}
  }
  $('#close').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    lock()
    if(location.hash.startsWith('#kid-talk'))history.replaceState(history.state,'',location.pathname+location.search+restore)
    restore='';launch.focus({preventScroll:true})
  }
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  launch.onclick=()=>{restore=location.hash}
  article.onscroll=progress
  new ResizeObserver(progress).observe(main)
  window.addEventListener('hashchange',route)
  route()
})()
