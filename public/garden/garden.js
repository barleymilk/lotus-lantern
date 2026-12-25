'use strict'
const $=s=>document.querySelector(s)
const demo=location.protocol==='file:' || location.pathname.toLowerCase()==='/demo' || new URLSearchParams(location.search).has('demo')
const key=demo?'garden-preview':'garden-live'
const names=['연분홍','주홍','금빛','옥빛','연보라','백련']
let rows=[],color=0,view,selected=0,mineOnly=false,posting=false,timer,token,oldPayload
let cloud=null, ownerCursor=0, identity=0, syncTimer
const privateNotes=new Map()
const mine=new Set()
const myRows=()=>rows.filter(r=>mine.has(r.id))
const note=row=>row.wish||privateNotes.get(row.id)||'마음에 간직한 소원'

const koreaDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'})
function lanternCaption(row){
  const author=row.nickname||'익명'
  const date=Date.parse(row.created_at)
  return Number.isFinite(date)?author+' · '+koreaDate.format(date).replaceAll('-','.'):author
}

function restoreMine(){
  try{
    if(demo){
      const entries=JSON.parse(sessionStorage.getItem(key)||'[]')
      if(!Array.isArray(entries))return
      for(const item of entries){
        if(!item||!Number.isInteger(item.color)||!names[item.color]||
            typeof item.wish!=='string'||item.wish.length>30)continue
        const id=rows.length+1
        rows.push({id,nickname:item.nickname,color:item.color,wish:item.wish,created_at:item.created_at})
        mine.add(id)
      }
    }else{
      // Existing installations have a single last ID. New IDs use independent
      // keys so two tabs submitting at the same time cannot overwrite each other.
      const last=Number(localStorage.getItem(key))
      if(Number.isSafeInteger(last)&&last>0)mine.add(last)
      for(const name of Object.keys(localStorage)){
        if(!name.startsWith(key+':'))continue
        const id=Number(name.slice(key.length+1))
        if(Number.isSafeInteger(id)&&id>0)mine.add(id)
      }
    }
  }catch{} // Storage may be unavailable in private browsing.
}
function remember(entry){
  mine.add(entry.id)
  if(cloud)return true
  try{
    if(demo){
      const saved=myRows().map(r=>({color:r.color,nickname:r.nickname,created_at:r.created_at,wish:r.wish||privateNotes.get(r.id)||''}))
      sessionStorage.setItem(key,JSON.stringify(saved))
    }else localStorage.setItem(key+':'+entry.id,'1')
    return true
  }catch{return false}
}
function updateControls(){
  const own=myRows()
  const count=own.length
  $('#mine').hidden=!count
  $('#mine').textContent='내 연등 '+count+'개'
  $('#reopen').hidden=!mine.has(selected)||count<2
  $('#prev').hidden=$('#next').hidden=(mineOnly?count:rows.length)<2
  if(!selected)return
  const row=rows.find(r=>r.id===selected)
  if(!row)return
  const index=own.findIndex(r=>r.id===selected)
  const label=index<0?'':mineOnly?'내 연등 '+(index+1)+' / '+count+' · ':'내 연등 · '
  $('#caption').textContent=label+lanternCaption(row)
}
function showMine(){
  const own=myRows().reverse()
  if(own.length===1){pick(own[0].id,true);return}
  if(!own.length)return
  const dialog=$('#collection')
  $('#collectionTitle').textContent='내 연등 '+own.length+'개'
  const list=$('#entries')
  list.replaceChildren()
  for(const row of own){
    const item=document.createElement('button')
    const label=document.createElement('span')
    label.textContent=note(row)
    const detail=document.createElement('small')
    detail.textContent=names[row.color]+' 연등 · '+lanternCaption(row)
    item.style.setProperty('--tone',LanternEditor.swatches[row.color])
    if(row.id===selected)item.setAttribute('aria-current','true')
    item.append(label,detail)
    item.onclick=()=>{dialog.close();pick(row.id,true)}
    list.append(item)
  }
  if(!dialog.open)dialog.showModal()
  list.scrollTop=0
  list.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})
}
function notice(s,delay=3500){
  clearTimeout(timer)
  $('#notice').textContent=s;$('#notice').hidden=false
  if(delay)timer=setTimeout(()=>$('#notice').hidden=true,delay)
}
const pendingId=-1000
const pageSize=64
let page=0, enlarged=false
const lastPage=()=>Math.max(0,Math.ceil(rows.length/pageSize)-1)
function refresh(animate=false){
  $('#total').textContent=rows.length.toLocaleString('ko-KR')
  updateControls()
  $('#guide').hidden=$('#pulse').hidden=$('#home').hidden=!rows.length
  $('#empty').hidden=rows.length>0||!initialized
  $('#pages').hidden=lastPage()===0
  $('#page').textContent=(page+1)+' / '+(lastPage()+1)
  view.set(rows.slice(page*pageSize,(page+1)*pageSize),animate)
}
function goTo(index){
  page=(index+lastPage()+1)%(lastPage()+1)
  view.reset();refresh()
}
function zoom(value){
  enlarged=value
  view.enlarge(value)
  $('#enlarge').textContent=value?'글귀 축소':'글귀 확대'
}
function pick(id,onlyMine=false){
  const index=rows.findIndex(e=>e.id===id)
  const row=rows[index]
  if(row && Math.floor(index/pageSize)!==page)goTo(Math.floor(index/pageSize))
  selected=row?.id??0
  mineOnly=onlyMine&&mine.has(selected)
  const message=row?note(row):''
  view.select(selected,message)
  zoom(false)
  document.body.classList.toggle('reading',!!row)
  updateControls()
  $('#space').setAttribute('aria-label',row?message:'연등이 떠 있는 하늘. 방향키로 연등을 선택할 수 있어요.')
}
function move(dir){
  const group=mineOnly?myRows():rows
  if(!group.length)return
  const i=selected?group.findIndex(r=>r.id===selected)+dir:page*pageSize
  pick(group[(i+group.length)%group.length].id,mineOnly)
}
function choose(i){
  color=i
  $('#tone').textContent=names[i]
  $('.stage').style.setProperty('--petal',LanternEditor.swatches[i])
  updatePreview()
  Array.from($('.colors').children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
}
function samples(){
  const wishes=['당신의 봄이 길기를','가족 모두 건강하길','올해는 꼭 합격하기','매일 한 번 더 웃기','좋은 인연을 만나길','친구의 새 출발을 응원해','다시 함께 걷는 날까지','우리 집 고양이 오래오래 건강하길','어제보다 조금 더 용감해지길','보고 싶은 사람을 만나는 한 해','부모님의 평안','소중한 오늘을 기억하기',
    '아빠랑 다시 바다 보러 가기','작은 책방을 열고 싶어요','오늘 밤은 푹 잠들기를','먼 곳의 너도 잘 지내길',
    '엄마랑 둘이 떠나는 첫 여행','동생의 첫 출근을 응원해','올봄엔 꼭 꽃을 피워 주렴','우리가 만든 노래가 들리길',
    '처음 뛸 마라톤 무사히 완주','할머니와 오래 손잡고 걷기','나에게 조금 더 다정하기','모두 무사히 집에 닿기를',
    '올겨울엔 온 가족이 한 식탁에 모이길',
    '수영장 끝까지 혼자 헤엄쳐 보기',
    '낯선 도시에서도 좋은 친구를 만나길',
    '올해 안에 내 첫 소설을 완성하고 싶다',
    '우리 엄마도 좋아하는 일을 찾았으면',
    '바닷가 작은 집에서 한 달 살아 보기',
    '아버지와 설악산 정상에서 사진 찍기',
    '우리 강아지 생일을 열 번 더 챙겨 주고 싶어',
    '떨지 않고 무대에서 첫 곡을 연주하길',
    '비 오는 날에도 네 마음은 맑았으면',
    '오래 미뤄 온 사과를 건넬 용기가 생기길',
    '졸업하고도 매년 우리 넷이 만났으면 좋겠다',
    '서두르지 않고 내 속도로 걷기',
    '창가에 심은 바질이 무럭무럭 자라길',
    '할아버지 고향에 같이 가 보고 싶어요',
    '오늘 애쓴 만큼 내일은 편안하기를',
    '첫 손님이 우리 빵을 맛있게 드셨으면',
    '언젠가 오로라 아래에서 손을 잡자',
    '이번 크리스마스에 첫눈이 내리길',
    '아픈 무릎이 나아서 다시 춤출 수 있길',
    '내 편지가 그리운 사람에게 닿기를',
    '우리 밴드 첫 공연에 객석이 가득 차길',
    '올해는 자전거 타는 법을 배우고 싶어',
    '먼 곳에서 공부하는 언니가 외롭지 않길',
    '내일 급식에 좋아하는 반찬이 나오면 좋겠다',
    '처음 빚은 그릇에 따뜻한 밥을 담고 싶다',
    '아이와 함께 밤하늘의 별자리 찾기',
    '좋은 기억은 오래 아픈 기억은 짧게',
    '우리 동네 길고양이들이 따뜻하게 겨울나길',
    '사진으로만 보던 풍경을 내 눈에 담기',
    '우리 집에 웃음소리가 자주 들렸으면',
    '다시 시작하는 나를 믿어 주기']
  const tones=[0,3,2,1,4,5,0,1,2,4,3,2,0]
  const authors='달빛고래 작은별 봄의조각 새벽공기 구름한점 민들레 은하수 초록잎 보름달 여름밤 들꽃 노을빛 파도소리 책갈피 꿈결 흰구름 산책길 첫걸음 햇살 한소절 바람결 손잡이 온기 별마루 귤껍질 물결 초승달 연필심 라일락 모래성 단풍잎 두부 은방울 파란우산 솔바람 별사탕 느린달팽이 작은화분 밤기차 토닥이 새벽빵 수평선 겨울딸기 조약돌 종이배 작은북 풀잎 하늘빛 초코우유 달항아리 반달곰 흰나비 소나기 필름한장 도란도란 첫페이지'.split(' ')
  rows=Array.from({length:wishes.length},(_,i)=>({
    id:demo?i+1:-(i+1),color:tones[i%tones.length],wish:wishes[i%wishes.length],
    nickname:authors[i%authors.length],
    created_at:new Date(Date.UTC(2026,11,25-Math.floor(i/4))).toISOString()
  }))
  if(demo){restoreMine();initialized=true}
  refresh()
}
function changed(){
  if(document.hidden||syncTimer)return
  syncTimer=setTimeout(()=>{syncTimer=null;sync().catch(()=>{})},120)
}
function identityChanged(){
  identity++;ownerCursor=0
  privateNotes.clear();mine.clear()
  if($('#collection').open)$('#collection').close()
  if(selected&&selected!==pendingId)pick()
  updateControls();changed()
}
async function loadOwn(){
  const revision=identity
  let batch
  do{
    batch=await cloud.owned(ownerCursor)
    if(revision!==identity)return
    for(const item of batch){
      mine.add(item.id)
      if(item.private_wish)privateNotes.set(item.id,item.private_wish)
      ownerCursor=item.id
    }
  }while(batch.length===500)
  updateControls()
}
async function startShared(){
  $('#write').disabled=true
  try{
    const res=await fetch('/api/lanterns?config=1',{cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(!res.ok)throw Error('config')
    const config=await res.json()
    if(config.mode==='supabase'){
      const {connectCloud}=await import('./cloud.js')
      cloud=connectCloud(config,changed,identityChanged)
      document.addEventListener('visibilitychange',changed)
      window.addEventListener('online',changed)
    }else if(config.mode==='local'){samples();restoreMine()}
    else throw Error('config')
    $('#write').disabled=false
    poll()
  }catch{
    $('#status').textContent='연결 확인 중'
    setTimeout(startShared,5000)
  }
}
let queue=Promise.resolve(),initialized=false,readCursor=0
function sync(){
  // Serialize reads so a POST racing a background refresh cannot skip a row.
  queue=queue.catch(()=>{}).then(async()=>{
    let batch
    do{
      if(posting)return
      const after=readCursor
      const response=await fetch('/api/lanterns?after='+after,{cache:'no-store',signal:AbortSignal.timeout(18000)})
      if(!response.ok)throw Error('read')
      batch=await response.json()
      if(!Array.isArray(batch))throw Error('data')
      // A local launch stays in the scene until its POST resolves.
      if(posting)return
      if(batch.length){
        const following=!selected && page===lastPage()
        readCursor=batch.at(-1).id
        const existing=new Map(rows.map(row=>[row.id,row]))
        for(const row of batch){
          const previous=existing.get(row.id)
          if(previous)Object.assign(previous,row)
          else rows.push(row)
        }
        rows.sort((a,b)=>a.id<0&&b.id<0?b.id-a.id:a.id-b.id)
        if(selected)page=Math.floor(rows.findIndex(row=>row.id===selected)/pageSize)
        if(following)page=lastPage()
        refresh(initialized)
      }
    }while(batch.length===500)
    if(cloud)await loadOwn()
    initialized=true
    $('#empty').hidden=rows.length>0
    $('#status').textContent=cloud?.online?'실시간 연결됨':'함께 보는 중';$('#status').className='live'
  }).catch(e=>{
    $('#status').textContent='재연결 중';$('#status').className='';throw e
  })
  return queue
}
async function poll(){
  try{if(!document.hidden)await sync()}catch{}finally{setTimeout(poll,cloud?(cloud.online?60000:8000):3000)}
}
async function submit(event){
  event.preventDefault()
  if(posting)return
  const wish=$('#wish').value.trim()
  if(/(https?:\/\/|www\.|시발|씨발|개새끼|병신|좆같|죽어라)/i.test(wish.replace(/\s/g,''))){
    $('#warning').textContent='공개 소원에서 링크나 부적절한 표현을 지워 주세요.'
    return
  }
  const nickname=$('#nickname').value.trim()||null
  if(nickname!==null&&(typeof nickname!=='string'||nickname.length>10||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(nickname)||/(https?:\/\/|www\.|시발|씨발|개새끼|병신|좆같|죽어라)/i.test(nickname.replace(/\s/g,'')))){
    $('#warning').textContent='닉네임은 링크나 부적절한 표현 없이 10자 이내로 입력해 주세요.'
    return
  }
  const payload=JSON.stringify({color,share:true,nickname,wish:wish||null})
  if(!token||payload!==oldPayload){
    token=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
    oldPayload=payload
  }
  posting=true;$('#form').inert=true;$('#post').disabled=true;$('#warning').textContent=''
  const entry={...JSON.parse(payload),id:demo?rows.length+1:pendingId,created_at:new Date().toISOString()}
  const originalPage=page
  $('#write').disabled=true
  const saving=setTimeout(()=>notice('연등을 저장하고 있어요…',0),1200)
  try{
    $('#compose').close()
    rows.push(entry)
    page=lastPage()
    refresh()
    pick(entry.id)
    view.ignite()
    if(!demo){
      const headers={'Content-Type':'application/json'}
      if(cloud)headers.Authorization=await cloud.authorization()
      const response=await fetch('/api/lanterns',{method:'POST',headers,body:JSON.stringify({...JSON.parse(payload),token}),signal:AbortSignal.timeout(18000)})
      if(!response.ok)throw Error(response.status===429?'rate':response.status===401?'auth':'post')
      const savedEntry=await response.json()
      if(!Number.isSafeInteger(savedEntry.id)||savedEntry.id<=0)throw Error('post')
      if(selected===entry.id)selected=savedEntry.id
      Object.assign(entry,savedEntry)
    }
    const saved=remember(entry)
    token=null
    $('#wish').value=''
    if(selected===entry.id)mineOnly=true
    refresh()
    notice(saved?'하늘에 연등을 띄웠어요.':'연등을 띄웠지만 이 브라우저에 목록을 저장하지 못했어요.',saved?1700:4000)
  }catch(error){
    rows=rows.filter(row=>row!==entry)
    pick()
    goTo(originalPage)
    $('#notice').hidden=true
    if($('#collection').open)$('#collection').close()
    openForm()
    $('#warning').textContent=error.message==='rate'?'잠시 기다린 뒤 다시 띄워 주세요.':
      error.message==='auth'?'익명 로그인에 실패했어요. 브라우저의 사이트 데이터 설정을 확인해 주세요.':
      '저장을 확인할 수 없어요. 연결 후 다시 눌러 주세요.'
  }finally{
    clearTimeout(saving)
    posting=false
    $('#form').inert=false;$('#post').disabled=false;$('#write').disabled=false
    if(!demo)changed()
  }
}
let preview=null,paused=matchMedia('(prefers-reduced-motion:reduce)').matches
function settings(){
  return {color,wish:$('#wish').value,wind:Number($('#breeze').value),paused}
}
function updatePreview(){
  const info=settings()
  $('#chars').textContent=info.wish.length+' / 30'
  preview?.set(info)
}
function playState(){
  const button=$('#pause')
  button.title=paused?'재생':'일시 정지'
  button.setAttribute('aria-label',button.title)
  button.querySelector('path').setAttribute('d',paused?'M7 4l12 8-12 8Z':'M9 5v14M15 5v14')
  updatePreview()
}
const nameStarts='달빛 별빛 새벽 노을 햇살 봄날 은빛 바람 구름 이슬 밤하늘 여름 겨울 가을 초록 꽃잎'.split(' ')
const nameEnds='고래 토끼 여우 나비 다람쥐 수달 고양이 소나무 연꽃 파도 민들레 숲 호수 반딧불 조각 편지'.split(' ')
function randomNickname(current){
  const count=nameStarts.length*nameEnds.length
  const nameAt=i=>nameStarts[Math.floor(i/nameEnds.length)]+nameEnds[i%nameEnds.length]
  const index=Math.floor(Math.random()*count)
  const name=nameAt(index)
  return name===current?nameAt((index+1)%count):name
}
function setupEditor(){
  $('#randomName').onclick=()=>{
    const input=$('#nickname')
    input.value=randomNickname(input.value.trim())
  }
  $('#compose').oncancel=e=>{if(posting)e.preventDefault()}
  $('#wish').oninput=updatePreview
  $('#breeze').oninput=updatePreview
  $('#reset').onclick=()=>preview?.reset()
  $('#pause').onclick=()=>{paused=!paused;playState()}
  $('#glb').onclick=async()=>{
    if(!preview)return
    $('#glb').disabled=true
    try{await preview.save()}
    catch{ $('#warning').textContent='연등 파일을 저장할 수 없어요.' }
    finally{$('#glb').disabled=false}
  }
  $('#compose').onclose=()=>{
    if($('#compose').open)return
    preview?.dispose()
    preview=null
  }
}
function openForm(){
  preview?.dispose();preview=null
  pick();$('#warning').textContent='';$('#compose').showModal()
  playState()
  try{
    preview=LanternEditor.open($('#single'),settings())
  }catch(error){
    console.error(error)
    $('#warning').textContent='연등 미리보기를 열지 못했어요. 창을 닫고 다시 열어 주세요.'
  }
}
function boot(){
  const background=()=>{paintSky($('#night'),false);paintSky($('#day'),true)}
  background()
  let resizeTimer
  window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(background,160)})
  try{ view=LanternEditor.createSky($('#space'),pick) }
  catch(e){console.error(e);notice('3D 화면을 보려면 WebGL 2가 지원되는 브라우저에서 열어 주세요.',0);$('#write').disabled=true;return}
  for(let i=0;i<names.length;i++){
    const b=document.createElement('button')
    b.type='button';b.setAttribute('aria-label',names[i]);b.title=names[i]
    b.style.setProperty('--c',LanternEditor.swatches[i]);b.onclick=()=>choose(i)
    $('.colors').append(b)
  }
  setupEditor();choose(0);refresh()
  const theme=day=>{
    document.body.classList.toggle('day',day)
    $('#dayBtn').setAttribute('aria-pressed',day)
    $('#nightBtn').setAttribute('aria-pressed',!day)
    view.theme(Number(day))
  }
  $('#dayBtn').onclick=()=>theme(true)
  $('#nightBtn').onclick=()=>theme(false)
  $('#pulse').onclick=()=>view.pulse()
  $('#home').onclick=()=>view.reset()
  $('#guide').onclick=()=>move(1)
  $('#prev').onclick=()=>move(-1)
  $('#next').onclick=()=>move(1)
  $('#older').onclick=()=>goTo(page-1)
  $('#newer').onclick=()=>goTo(page+1)
  $('#enlarge').onclick=()=>zoom(!enlarged)
  $('#write').onclick=openForm;$('#close').onclick=()=>$('#compose').close()
  $('#form').onsubmit=submit;$('#mine').onclick=$('#reopen').onclick=showMine
  $('#hideList').onclick=()=>$('#collection').close()
  $('#dismiss').onclick=()=>pick()
  $('#toggle').onclick=()=>{
    const clean=document.body.classList.toggle('clean')
    $('#toggle').title=clean?'도구 보기':'화면 가득 보기'
    $('#toggle').setAttribute('aria-label',$('#toggle').title)
  }
  window.addEventListener('keydown',e=>{
    if($('#compose').open||$('#collection').open)return
    if(e.key==='Escape'){
      if(document.body.classList.contains('clean'))$('#toggle').click()
      else pick()
    }
    if(e.key==='ArrowLeft')move(-1)
    if(e.key==='ArrowRight')move(1)
  })
  if(demo){
    samples()
    $('#status').textContent='미리보기'
  }else{
    startShared()
    window.addEventListener('storage',e=>{
      if(cloud)return
      if(e.key!==null&&e.key!==key&&!e.key.startsWith(key+':'))return
      mine.clear();restoreMine()
      if(!mine.has(selected))mineOnly=false
      updateControls()
      if($('#collection').open)$('#collection').close()
    })
    if(new URLSearchParams(location.search).get('from')==='studio'){
      $('#return').hidden=false
      try{
        const draft=JSON.parse(sessionStorage.getItem('gardenEditor'))
        sessionStorage.removeItem('gardenEditor')
        if(draft){choose(draft.color);$('#wish').value=draft.wish}
      }catch{}
    }
  }
}
boot()
