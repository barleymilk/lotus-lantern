'use strict'
const $=s=>document.querySelector(s)
const demo=location.protocol==='file:' || location.pathname.toLowerCase()==='/demo' || new URLSearchParams(location.search).has('demo')
// A bare ?demo flag can bypass the server's query-value header rule.
if(demo){
  const robots=document.createElement('meta')
  robots.name='robots'
  robots.content='noindex, follow'
  document.head.append(robots)
}
const key=demo?'garden-preview':'garden-live'
const names=['연분홍','주홍','금빛','옥빛','연보라','백련']
let nextDemoId=1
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
        const id=Number.isSafeInteger(item.id)&&item.id>=nextDemoId?item.id:nextDemoId
        nextDemoId=id+1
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
      saveDemo()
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
  renderActions(row)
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
    detail.textContent=(row.fulfilled_at?'★ 이뤄진 소원':names[row.color]+' 연등')+' · '+lanternCaption(row)+' · 빛 '+(row.lights||0)+'개'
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
  $('#dance').hidden=$('#guide').hidden=$('#pulse').hidden=$('#home').hidden=!rows.length
  $('#empty').hidden=rows.length>0||!initialized
  $('#pages').hidden=lastPage()===0
  $('#page').textContent=(page+1)+' / '+(lastPage()+1)
  view.set(rows.slice(page*pageSize,(page+1)*pageSize),animate)
}
function goTo(index){
  page=(index+lastPage()+1)%(lastPage()+1)
  view.reset();refresh()
  if(!demo&&initialized)changed()
}
function zoom(value){
  enlarged=value
  view.enlarge(value)
  $('#enlarge').textContent=value?'글귀 축소':'글귀 확대'
}
function pick(id,onlyMine=false,direction=0){
  const index=rows.findIndex(e=>e.id===id)
  const row=rows[index]
  if(row && Math.floor(index/pageSize)!==page)goTo(Math.floor(index/pageSize))
  selected=row?.id??0
  mineOnly=onlyMine&&mine.has(selected)
  const message=row?note(row):''
  view.select(selected,message,direction)
  zoom(false)
  document.body.classList.toggle('reading',!!row)
  updateControls()
  $('#space').setAttribute('aria-label',row?message:'연등이 떠 있는 하늘. 방향키로 연등을 선택할 수 있어요.')
}
function move(dir){
  const group=mineOnly?myRows():rows
  if(!group.length)return
  const i=selected?group.findIndex(r=>r.id===selected)+dir:page*pageSize
  pick(group[(i+group.length)%group.length].id,mineOnly,selected?dir:0)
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
  nextDemoId=rows.length+1
  rows=rows.filter(r=>!readSetting(r.id,'hidden'))
  if(demo){
    restoreMine();initialized=true
    for(const row of rows){
      try{
        const saved=JSON.parse(readSetting(row.id,'effect'))
        if(saved)applyChange(saved)
      }catch{}
    }
  }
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
  if(selected&&selected!==pendingId)pick(selected)
  for(const sheet of document.querySelectorAll('#scheduleSheet[open],#dateSheet[open],#shareSheet[open],#starSheet[open]'))sheet.close()
  showDue()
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
      cloud=connectCloud(config,changed,identityChanged,applyChange,removeWish)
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
          if(removed.has(row.id)||readSetting(row.id,'hidden'))continue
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
    if(!cloud||initialized)await loadEffects()
    openRequestedWish()
    showDue()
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
  const returnDate=draftDate
  if(returnDate&&returnDate<futureDate(0,1)){
    $('#warning').textContent='다시 볼 날짜를 내일 이후로 지정해 주세요.'
    return
  }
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
  const entry={...JSON.parse(payload),id:demo?nextDemoId++:pendingId,created_at:new Date().toISOString()}
  const originalPage=page
  $('#write').disabled=true
  const saving=setTimeout(()=>notice('연등을 저장하고 있어요…',0),1200)
  try{
    $('#compose').close()
    rows.push(entry)
    page=lastPage()
    refresh()
    pick(entry.id)
    view.ignite();chime()
    if(!demo){
      const headers={'Content-Type':'application/json'}
      if(cloud)headers.Authorization=await cloud.authorization()
      const response=await fetch('/api/lanterns',{method:'POST',headers,body:JSON.stringify({...JSON.parse(payload),token,actor:cloud?undefined:localActor()}),signal:AbortSignal.timeout(18000)})
      if(!response.ok)throw Error(response.status===429?'rate':response.status===401?'auth':'post')
      const savedEntry=await response.json()
      if(!Number.isSafeInteger(savedEntry.id)||savedEntry.id<=0)throw Error('post')
      if(selected===entry.id)selected=savedEntry.id
      Object.assign(entry,savedEntry)
    }
    const saved=remember(entry)
    // Wait for the real id so a failed launch never leaves a reminder behind.
    const scheduled=returnDate&&saved&&writeSetting(entry.id,'date',returnDate)
    setDraftDate('')
    token=null
    $('#wish').value=''
    if(selected===entry.id)mineOnly=true
    refresh()
    if(!saved)notice('연등을 띄웠지만 이 브라우저에 목록을 저장하지 못했어요.',4000)
    else if(returnDate&&!scheduled)notice('연등을 띄웠지만 다시 볼 날짜를 저장하지 못했어요.',4000)
    else notice(scheduled?returnDate+'에 다시 만나요.':'하늘에 연등을 띄웠어요.',1700)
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
let preview=null
const reducedMotion=matchMedia('(prefers-reduced-motion:reduce)')
function settings(){
  return {color,wish:$('#wish').value,paused:reducedMotion.matches}
}
function updatePreview(){
  const info=settings()
  $('#chars').textContent=info.wish.length+' / 30'
  preview?.set(info)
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
  $('#reset').onclick=()=>preview?.reset()
  $('#compose').onclose=()=>{
    if($('#compose').open)return
    preview?.dispose()
    preview=null
  }
}
function openForm(){
  preview?.dispose();preview=null
  pick();$('#warning').textContent='';$('#compose').showModal()
  updatePreview()
  try{
    preview=LanternEditor.open($('#single'),settings())
  }catch(error){
    console.error(error)
    $('#warning').textContent='연등 미리보기를 열지 못했어요. 창을 닫고 다시 열어 주세요.'
  }
}
function introduce(){
  const intro=$('#intro')
  const reduced=reducedMotion.matches
  let timer
  function enter(skip){
    clearTimeout(timer)
    if(!skip&&!reduced)view.reveal()
    document.body.classList.remove('opening')
    intro.inert=true
    if(skip||reduced)intro.remove()
    else setTimeout(()=>intro.remove(),750)
  }
  $('#skipIntro').onclick=()=>enter(true)
  if(requestedId)enter(true)
  else timer=setTimeout(()=>enter(false),2750)
}

// One anonymous account per browser in the shared sky. Preview wishes
// and actions are kept in this tab only.
const requestedId=Number(new URLSearchParams(location.search).get('lantern'))
let openedLink=false
const acting=new Set()
function wishKey(id,kind){return key+'-'+kind+'-'+id}
function readSetting(id,kind){
  try{return (demo?sessionStorage:localStorage).getItem(wishKey(id,kind))}catch{return null}
}
function writeSetting(id,kind,value){
  try{
    const storage=demo?sessionStorage:localStorage
    if(value)storage.setItem(wishKey(id,kind),value)
    else storage.removeItem(wishKey(id,kind))
    return true
  }catch{return false}
}
function openRequestedWish(){
  if(openedLink)return
  openedLink=true
  if(Number.isSafeInteger(requestedId)&&requestedId){
    if(rows.some(r=>r.id===requestedId))pick(requestedId)
    else notice('링크에 있는 연등을 찾지 못했어요.')
  }
  showDue()
}
function localActor(){
  let actor=readSetting(0,'actor')
  if(!actor){
    actor=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
    if(!writeSetting(0,'actor',actor))throw Error('storage')
  }
  return actor
}
async function loadEffects(){
  const ids=rows.slice(page*pageSize,(page+1)*pageSize).map(r=>r.id).filter(id=>id!==pendingId)
  if(!ids.length)return
  let list
  if(cloud)list=await cloud.effects(ids)
  else{
    const response=await fetch('/api/lanterns?effects&ids='+ids.join(','),{cache:'no-store',signal:AbortSignal.timeout(12000)})
    if(!response.ok)throw Error('effects')
    list=await response.json()
  }
  if(!Array.isArray(list))throw Error('effects')
  const present=new Set(list.map(row=>row.id))
  for(const id of ids)if(!present.has(id))removeWish(id)
  for(const data of list)applyChange(data)
}
function applyChange(data){
  const row=rows.find(r=>r.id===data.id)
  if(!row)return
  if((row.lights||0)>=(data.lights||0)&&(!data.fulfilled_at||row.fulfilled_at))return
  row.lights=Math.max(row.lights||0,data.lights||0)
  row.fulfilled_at ||= data.fulfilled_at
  if(row.fulfilled_at&&selected===row.id){
    for(const sheet of document.querySelectorAll('#scheduleSheet[open],#dateSheet[open]'))sheet.close()
  }
  updateControls()
  if($('#collection').open)showMine()
}
function canSchedule(row){
  return !!row&&mine.has(row.id)&&row.id!==pendingId&&!row.fulfilled_at
}
function renderActions(row){
  const own=mine.has(row.id)
  const done=!!row.fulfilled_at
  const busy=acting.has(row.id)
  const sent=!!readSetting(row.id,'sent')
  $('#wishActions').hidden=row.id===pendingId
  $('#support').hidden=own||done
  $('#support').disabled=busy||sent
  $('#support').textContent=sent?'빛을 보탰어요':'빛 보태기'
  $('#lightCount').textContent=(done?'★ ':'')+'✧ '+(row.lights||0)
  $('#lightCount').setAttribute('aria-label',(done?'이뤄진 소원, ':'')+'보탠 빛 '+(row.lights||0)+'개')
  $('#makeStar').hidden=!own||done
  $('#makeStar').disabled=busy
  const schedule=$('#schedule')
  schedule.hidden=!canSchedule(row)
  if(!schedule.hidden)schedule.textContent=readSetting(row.id,'date')?'예약 확인':'날짜 지정'
  $('#shareWish').hidden=!canShare(row)
  $('#manage').hidden=row.id===pendingId
  $('#manage').textContent=own?'삭제':'신고'
  $('#manage').disabled=busy
}
async function wishAction(action){
  const id=selected
  const row=rows.find(r=>r.id===id)
  if(!row||acting.has(id)||id===pendingId||row.fulfilled_at)return
  const star=action==='fulfill'
  if(mine.has(id)!==star)return
  acting.add(id)
  updateControls()
  try{
    let result
    if(!demo)result=await sendAction(id,action)
    else{
      result={id,lights:(row.lights||0)+(star?0:1),fulfilled_at:star?new Date().toISOString():null}
      if(!writeSetting(id,'effect',JSON.stringify(result)))throw Error('storage')
    }
    if(!star)writeSetting(id,'sent','1')
    applyChange(result)
    if(selected===id){
      if(star){pick();view.fulfill(id)}
      else view.support(id)
      chime(star ? .86 : 1.2)
    }
    notice(star?'소원이 별이 되었어요.':'이 소원에 빛을 보탰어요.')
  }catch{notice('저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.')}
  finally{acting.delete(id);updateControls()}
}
function wishLink(id){
  const link=new URL(demo?'/demo':'/',location.href)
  link.searchParams.set('lantern',id)
  return link.href
}
function canShare(row){
  return !!row&&mine.has(row.id)&&row.id!==pendingId&&!privateNotes.has(row.id)&&(!demo||!!row.wish)
}
function setupShare(){
  const sheet=$('#shareSheet'),input=$('#wishUrl')
  let target
  const valid=()=>sheet.open&&target?.id===selected&&canShare(target)
  $('#shareWish').onclick=()=>{
    target=rows.find(row=>row.id===selected)
    if(!canShare(target))return
    sheet.querySelector('p').textContent=demo?'미리보기에서는 내 소원 문구만 공유해요.':'링크를 열면 내 연등의 공개된 소원이 보여요.'
    input.value=demo?target.wish:wishLink(target.id)
    input.setAttribute('aria-label',demo?'소원 문구':'연등 주소')
    $('#copyLink').textContent=demo?'문구 복사':'링크 복사'
    $('#sendLink').hidden=typeof navigator.share!=='function'
    sheet.showModal()
  }
  $('#copyLink').onclick=async()=>{
    if(!valid())return
    try{
      await navigator.clipboard.writeText(input.value)
      sheet.close();notice(demo?'소원 문구를 복사했어요.':'연등 링크를 복사했어요.')
    }catch{input.select();sheet.querySelector('p').textContent='선택한 내용을 직접 복사해 주세요.'}
  }
  $('#sendLink').onclick=async()=>{
    if(!valid())return
    try{
      const payload=demo?{text:target.wish}:{url:wishLink(target.id),text:target.fulfilled_at?'별이 된 내 소원을 만나 보세요.':'내 연등에 빛을 보태 주세요.'}
      await navigator.share({title:'소원의 하늘',...payload})
      sheet.close()
    }catch(e){if(e.name!=='AbortError')sheet.querySelector('p').textContent='내용을 복사해 공유해 주세요.'}
  }
}
function futureDate(months,days,now=new Date()){
  const date=new Date(koreaDate.format(now)+'T00:00:00Z')
  const day=date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth()+months+1,0)
  date.setUTCDate(Math.min(day,date.getUTCDate())+days)
  return date.toISOString().slice(0,10)
}
function showDue(){
  const today=koreaDate.format(new Date())
  const target=myRows().find(row=>{
    const date=readSetting(row.id,'date')
    return date&&date<=today
  })
  const button=$('#dueWish')
  button.hidden=!target
  if(!target)return
  button.textContent='다시 볼 소원이 있어요 ›'
  button.onclick=()=>{
    writeSetting(target.id,'date',null)
    pick(target.id,true);showDue()
  }
}
function calendar(id,date){
  const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Lotus Lantern//Sky//KO',
    'BEGIN:VEVENT','UID:lantern-'+id+'-'+date+'@'+location.hostname,'DTSTAMP:'+stamp,
    'DTSTART;VALUE=DATE:'+date.replaceAll('-',''),'SUMMARY:소원의 하늘 · 내 연등 다시 보기',
    'URL:'+wishLink(id),'DESCRIPTION:'+wishLink(id),'END:VEVENT','END:VCALENDAR','']
  return lines.join('\r\n')
}
let draftDate=''
function setDraftDate(date){
  draftDate=date
  $('#draftDate').textContent=date?date.replaceAll('-','. '):'지정 안 함'
  $('#chooseDate').classList.toggle('scheduled',!!date)
}
function setupDates(){
  const sheet=$('#dateSheet'),input=$('#returnDate'),schedule=$('#scheduleSheet')
  const canEdit=()=>canSchedule(rows.find(row=>row.id===selected))
  if(demo){
    $('#dateHint').textContent='미리보기에서 정한 날짜는 이 탭에서만 유지돼요.'
    $('#exportDate').hidden=true
  }
  // A null target edits the draft. Existing lanterns save independently by id.
  let target=null
  function openPicker(date,id=null){
    target=id
    input.min=futureDate(0,1)
    input.value=date||futureDate(1,0)
    $('#clearDate').hidden=id!==null||!date
    $('#saveDate').textContent=id===null?'선택 완료':date?'변경 저장':'예약하기'
    $('#saveDateError').textContent=''
    sheet.showModal()
  }
  $('#chooseDate').onclick=()=>openPicker(draftDate)
  for(const button of sheet.querySelectorAll('[data-days],[data-months]')){
    button.onclick=()=>{input.value=futureDate(Number(button.dataset.months||0),Number(button.dataset.days||0))}
  }
  $('#clearDate').onclick=()=>{setDraftDate('');sheet.close()}
  $('#saveDate').onclick=()=>{
    input.min=futureDate(0,1)
    if(!input.reportValidity())return
    if(target===null){
      setDraftDate(input.value)
    }else{
      if(target!==selected||!canEdit())return sheet.close()
      if(!writeSetting(target,'date',input.value)){
        $('#saveDateError').textContent='다시 볼 날짜를 저장하지 못했어요.'
        return
      }
      showDue();updateControls()
      notice(input.value+'에 다시 만나요.')
    }
    sheet.close()
  }
  const savedDate=()=>canEdit()&&readSetting(selected,'date')
  $('#schedule').onclick=()=>{
    if(!canEdit())return
    const date=readSetting(selected,'date')
    if(!date)return openPicker('',selected)
    $('#scheduledDate').textContent=date+'에 다시 만나요.'
    $('#dateError').textContent=''
    schedule.showModal()
  }
  $('#changeDate').onclick=()=>{
    schedule.close()
    if(canEdit())openPicker(readSetting(selected,'date'),selected)
  }
  $('#cancelDate').onclick=()=>{
    if(!savedDate())return
    if(!writeSetting(selected,'date',null)){
      $('#dateError').textContent='예약을 해제하지 못했어요.'
      return
    }
    schedule.close();showDue();updateControls()
    notice('예약을 해제했어요.')
  }
  $('#exportDate').onclick=()=>{
    const date=savedDate()
    if(!date||demo)return
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([calendar(selected,date)],{type:'text/calendar;charset=utf-8'}))
    link.download='lantern-'+date+'.ics'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    schedule.close()
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)showDue()})
}

let music,bell,soundOn=true
function chime(rate=1){
  if(!soundOn||document.hidden||!bell)return
  bell.currentTime=0
  bell.playbackRate=rate
  bell.play().catch(()=>{})
}
function setupSound(){
  const button=$('#sound')
  function playMusic(){
    if(!soundOn||document.hidden||!music?.paused)return
    music.play().catch(e=>{
      // Autoplay may need a user gesture. Keep the preference enabled until then.
      if(!soundOn||e.name==='NotAllowedError'||e.name==='AbortError')return
      setSound(false);notice('소리를 재생할 수 없어요.')
    })
  }
  function setSound(on){
    soundOn=on
    button.setAttribute('aria-pressed',String(on))
    button.title=on?'소리 끄기':'소리 켜기'
    if(!on||document.hidden){music?.pause();bell?.pause();return}
    if(!music){
      music=new Audio('/garden/sky.mp3')
      music.loop=true;music.volume=.32
      bell=new Audio('/garden/chime.mp3');bell.volume=.48
    }
    playMusic()
  }
  button.onclick=()=>{
    setSound(!soundOn)
    writeSetting(0,'sound',soundOn?'on':'off')
    chime()
  }
  function resume(event){
    if(!button.contains(event.target))playMusic()
  }
  for(const type of ['pointerup','click','keydown'])document.addEventListener(type,resume,true)
  document.addEventListener('visibilitychange',()=>setSound(soundOn))
  setSound(readSetting(0,'sound')!=='off')
}
function saveDemo(exclude){
  const saved=myRows().filter(r=>r.id!==exclude).map(({id,color,nickname,created_at,wish})=>({id,color,nickname,created_at,wish:wish||''}))
  sessionStorage.setItem(key,JSON.stringify(saved))
}
const removed=new Set()
function removeWish(id){
  if(!Number.isSafeInteger(id)||id===pendingId)return
  removed.add(id)
  if(!rows.some(row=>row.id===id))return
  if(selected===id){
    for(const sheet of document.querySelectorAll('dialog.sheet[open]'))sheet.close()
    pick()
  }
  rows=rows.filter(r=>r.id!==id)
  mine.delete(id);privateNotes.delete(id)
  for(const name of ['date','effect','sent'])writeSetting(id,name,null)
  if(!cloud&&!demo){
    try{
      localStorage.removeItem(key+':'+id)
      if(Number(localStorage.getItem(key))===id)localStorage.removeItem(key)
    }catch{}
  }
  page=selected?Math.floor(rows.findIndex(row=>row.id===selected)/pageSize):Math.min(page,lastPage())
  refresh();showDue()
  if($('#collection').open)$('#collection').close()
}
async function sendAction(id,action){
  if(cloud)return cloud.act(id,action)
  const response=await fetch('/api/lanterns',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({actor:localActor(),id,action}),signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('action')
  return response.json()
}
function setupModeration(){
  const sheet=$('#manageSheet'),confirm=$('#confirmManage'),reason=$('#reportReason')
  let id,own
  $('#manage').onclick=()=>{
    if(!selected||selected===pendingId||acting.has(selected)||confirm.disabled)return
    id=selected;own=mine.has(id)
    sheet.classList.toggle('removing',own)
    $('#manageTitle').textContent=own?'연등을 삭제할까요?':'연등 신고'
    $('#manageInfo').textContent=own?'소원과 보탠 빛이 하늘에서 사라져요. 삭제한 연등은 복구할 수 없어요.':
      demo?'체험판에서는 이 탭에서만 연등이 숨겨져요.':'이 브라우저에서 연등을 숨기고 운영자에게 신고 사유를 전달해요.'
    reason.hidden=own||demo;reason.value=demo?'other':''
    confirm.textContent=own?'삭제하기':demo?'숨기기':'신고하기'
    $('#manageError').textContent=''
    sheet.showModal()
  }
  $('#abortManage').onclick=()=>sheet.close()
  confirm.onclick=async()=>{
    if(confirm.disabled||!sheet.open||selected!==id||mine.has(id)!==own)return
    if(!own&&!reason.value){$('#manageError').textContent='신고 사유를 선택해 주세요.';reason.focus();return}
    const action=own?'delete':reason.value
    confirm.disabled=true;acting.add(id)
    try{
      if(!demo)await sendAction(id,action)
      else if(own)saveDemo(id)
      const hidden=own||writeSetting(id,'hidden','1')
      removeWish(id)
      sheet.close()
      notice(own?'연등을 삭제했어요.':!hidden?'이 화면에서만 숨겼어요.':demo?'연등을 숨겼어요.':'신고를 접수하고 연등을 숨겼어요.')
    }catch{
      const message=own?'삭제하지 못했어요. 다시 시도해 주세요.':'신고하지 못했어요. 다시 시도해 주세요.'
      if(sheet.open)$('#manageError').textContent=message
      else notice(message)
    }finally{acting.delete(id);confirm.disabled=false;updateControls()}
  }
}

function setupActions(){
  $('#about').onclick=()=>$('#aboutSheet').showModal()
  setupModeration()
  for(const sheet of document.querySelectorAll('dialog.sheet')){
    sheet.querySelector('.row button').onclick=()=>sheet.close()
  }
  // Opening an action during launch must keep that lantern in focus.
  $('#wishActions').addEventListener('click',()=>{
    const row=rows.find(r=>r.id===selected)
    if(row)view.select(row.id,note(row))
  },true)
  $('#support').onclick=()=>wishAction('support')
  $('#makeStar').onclick=()=>$('#starSheet').showModal()
  $('#confirmStar').onclick=()=>{$('#starSheet').close();wishAction('fulfill')}
  setupShare();setupDates();setupSound()
}

function boot(){
  let dayReady=false
  const background=()=>{
    paintSky($('#night'),false)
    dayReady=document.body.classList.contains('day')
    if(dayReady)paintSky($('#day'),true)
  }
  background()
  let resizeTimer
  window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(background,160)})
  try{ view=LanternEditor.createSky($('#space'),pick) }
  catch(e){document.body.classList.remove('opening');$('#intro').remove();console.error(e);notice('3D 화면을 보려면 WebGL 2가 지원되는 브라우저에서 열어 주세요.',0);$('#write').disabled=true;return}
  for(let i=0;i<names.length;i++){
    const b=document.createElement('button')
    b.type='button';b.setAttribute('aria-label',names[i]);b.title=names[i]
    b.style.setProperty('--c',LanternEditor.swatches[i]);b.onclick=()=>choose(i)
    $('.colors').append(b)
  }
  setupActions();setupEditor();choose(0);refresh();introduce()
  const theme=day=>{
    if(day&&!dayReady){paintSky($('#day'),true);dayReady=true}
    document.body.classList.toggle('day',day)
    $('#dayBtn').setAttribute('aria-pressed',day)
    $('#nightBtn').setAttribute('aria-pressed',!day)
    view.theme(Number(day))
  }
  $('#dayBtn').onclick=()=>theme(true)
  $('#nightBtn').onclick=()=>theme(false)
  $('#pulse').onclick=()=>view.pulse()
  function setDance(enabled){
    $('#dance').setAttribute('aria-pressed',String(enabled))
    $('#dance span').textContent=enabled?'춤 멈추기':'연등의 춤'
    view.dance(enabled)
  }
  $('#dance').onclick=()=>setDance($('#dance').getAttribute('aria-pressed')!=='true')
  $('#home').onclick=()=>{setDance(false);view.reset()}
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
    if(document.body.classList.contains('opening')){
      if(e.key==='Escape')$('#skipIntro').click()
      return
    }
    if($('dialog[open]'))return
    if(e.key==='Escape'){
      if(document.body.classList.contains('clean'))$('#toggle').click()
      else pick()
    }
    if(e.key==='ArrowLeft')move(-1)
    if(e.key==='ArrowRight')move(1)
  })
  if(demo){
    samples();openRequestedWish()
    $('#status').textContent='미리보기'
  }else{
    startShared()
    window.addEventListener('storage',e=>{
      if(e.key?.startsWith(key+'-hidden-')&&e.newValue)removeWish(Number(e.key.slice((key+'-hidden-').length)))
      if(e.key?.startsWith(key+'-date-')){showDue();updateControls()}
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
