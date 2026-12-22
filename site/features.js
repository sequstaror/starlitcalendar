// 搜索别名只用于匹配，不改写原题、型号和关注记录。
const synonyms=[
  ['google','谷歌'],['microsoft','微软'],['apple','苹果'],['nvidia','英伟达'],['intel','英特尔'],
  ['qwen','通义千问','千问','阿里巴巴'],['deepseek','深度求索'],['minimax','稀宇科技'],
  ['gemini','双子座'],['claude','克劳德'],['antigravity','反重力'],['nanobanana','纳米香蕉'],
  ['视频生成','生成视频','文生视频','图生视频','video generation','视频创作'],
  ['图像生成','生成图片','图片生成','文生图','image generation'],
  ['开源','open source'],['开放权重','open weights'],['免费','free tier','free of charge','限免']
]
const brands=['openai','chatgpt','codex','anthropic','claude','gemini','google','antigravity','deepseek','minimax','microsoft','nvidia','qwen','grok']
function nearWord(a,b){
  if(Math.abs(a.length-b.length)>1)return false
  let i=0
  while(i<a.length&&a[i]===b[i])i++
  if(a.length>b.length)return a.slice(i+1)===b.slice(i)
  if(b.length>a.length)return a.slice(i)===b.slice(i+1)
  return a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)
}
let terms=[],hit
function prepareSearch(){
  terms=[]
  const words=query().normalize('NFKC').replace(/\b(flow agent|verify ai|nano banana|open source|open weights)\b/g,s=>s.replace(' ','')).replace(/(\d{4})\s*[年/-]\s*(\d{1,2})(?:\s*[月/-]\s*(\d{1,2})日?)?月?/g,
    (_,y,m,d)=>y+'-'+m.padStart(2,'0')+(d?'-'+d.padStart(2,'0'):''))
  for(const word of words.split(/\s+/).filter(Boolean)){
    if(/^\d{4}(?:-\d\d(?:-\d\d)?|年)$/.test(word)){
      terms.push({date:word.replace('年','')})
      continue
    }
    const k=fold(word)
    if(!k)continue
    const options=synonyms.find(group=>group.some(alias=>fold(alias)===k))||[word]
    const near=/^[a-z]{5,}$/.test(k)&&!brands.some(b=>b.includes(k))&&brands.find(b=>nearWord(k,b))
    terms.push({words:[...options,...(near?[near]:[])].map(fold)})
  }
  const patterns=terms.flatMap(t=>t.words||[]).map(s=>[...s].map(c=>c.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&')).join('[\\s‑–-]*'))
  hit=patterns.length?new RegExp('('+patterns.join('|')+')','gi'):null
}
function highlight(value){
  if(!hit)return esc(value)
  return String(value||'').split(hit).map((s,i)=>i%2?'<mark>'+esc(s)+'</mark>':esc(s)).join('')
}
function searchMatch(e){
  if(!terms.length)return true
  const dates=e.steps?e.steps.map(s=>s.date):[e.day]
  const fields=[e.company,enTitle(e.title),tr(e.kind),tr(e.state),e.channels?.map(tr),e.title,e.zh,e.auto,e.summaryZh,e.excerpt,e.brief,e.accessNote,e.day,e.kind,e.channels,e.state,e.scope,e.name,e.api,
    ...(e.steps||[]).flatMap(s=>[s.label,s.text]),...(e.related||[]).flatMap(r=>[r.title,r.brief,r.excerpt,r.accessNote,r.state,r.kind,r.channels]),
    ...(e.searchTitles||[])]
  if(e.state||e.related){
    for(const r of e.related||[e]){
      if(r.kind==='视频'&&r.scope==='模型'&&!/^GPT-Live/.test(r.title))fields.push('视频生成')
      if(r.kind==='图像'&&r.scope==='模型')fields.push('图像生成')
    }
  }
  const text=fold(fields.join('|').normalize('NFKC'))
  return terms.every(t=>t.date?dates.some(d=>d?.startsWith(t.date)):t.words.some(w=>text.includes(w)))
}

let ambientTimer,ambientScroll,planFocus='',lifeFilter='全部',lives=[]
function initFeatures(){
  $('#switchPlans').onclick=()=>{
    const toCalendar=mode==='预告'
    if(!toCalendar)planFocus=selected
    mode=toCalendar?'月历':'预告'
    $('#type').value=toCalendar?'未来日程':''
    if(toCalendar){
      const active=plans.filter(matches)
      const keep=active.some(e=>e.day<=planFocus&&(e.end||e.day)>=planFocus)
      navigate(keep?planFocus:active[0]?.day||today())
    }else{
      change()
      const entry=plans.find(e=>planActive(e)&&e.day<=planFocus&&(e.end||e.day)>=planFocus&&matches(e))
      if(entry)$('#left [data-id="'+entry.id+'"]')?.scrollIntoView({block:'nearest'})
    }
  }
  $('#immerse').onclick=()=>{
    const tick=()=>{
      const now=stamp(new Date().toISOString()),day=now.slice(0,10)
      $('#ambient time').textContent=now.slice(11)
      $('#ambient span').textContent=english?weekday(day)+', '+label(day)+', '+day.slice(0,4):day.slice(0,4)+' 年 '+label(day)+'　星期'+weekday(day).slice(1)
    }
    tick()
    ambientTimer=setInterval(tick,1000)
    ambientScroll=window.scrollY
    document.body.classList.add('immersed')
    $('#ambient').hidden=false
    $('#ambient').focus({preventScroll:true})
  }
  $('#ambient').onclick=leaveAmbient
  $('#updates').onclick=()=>showUpdates(false)
  $('#lifespan').onclick=ev=>{
    const filter=ev.target.closest('[data-life-filter]')
    if(filter){lifeFilter=filter.dataset.lifeFilter;renderLives()}
  }
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-life]')
    if(b)showLife(lives[+b.dataset.life])
  })
}
function leaveAmbient(){
  clearInterval(ambientTimer)
  document.body.classList.remove('immersed')
  $('#ambient').hidden=true
  window.scrollTo(0,ambientScroll)
  $('#immerse').focus({preventScroll:true})
}

// 首次打开仅建立基准。保留尚未读过的消息，区分补录与新发布。
const visitAt=new Date().toISOString()
const previousVisit=localStorage.getItem('lastVisit')
let unread=new Map(),priorUnread
const updateKey=e=>e.plan?JSON.stringify([e.source,e.key,e.stamp,e.end,e.status,e.models]):e.url
function checkUpdates(){
  let prior
  try{prior=JSON.parse(localStorage.getItem('inbox'))}catch{}
  const current=new Map([...events,...plans].map(e=>[updateKey(e),e]))
  const known=new Set(prior?.known||[])
  unread=new Map((prior?.pending||[]).filter(([key])=>current.has(key)))
  if(!priorUnread){
    priorUnread=new Set(unread.keys())
    localStorage.setItem('lastVisit',visitAt)
  }
  if(prior){
    const since=previousVisit||visitAt
    for(const [key,e] of current){
      if(known.has(key))continue
      const old=e.stamp.length>10?Date.parse(e.stamp)<Date.parse(since):e.day<stamp(since).slice(0,10)
      unread.set(key,e.plan?'日程更新':old?'历史补录':'新公告')
    }
  }
  localStorage.setItem('inbox',JSON.stringify({known:[...current.keys()],pending:[...unread]}))
  updateBadge()
  if($('#inbox')&&$('dialog').open)showUpdates($('#onlyWatch').getAttribute('aria-pressed')==='true')
}
function pendingRows(){
  return uniqueStories(events.concat(plans).filter(e=>unread.has(updateKey(e))))
}
function updateBadge(){
  const b=$('#updates b'),rows=pendingRows()
  b.hidden=!rows.length
  b.textContent=rows.length>99?'99+':rows.length
  $('#updates').title=rows.length?english?rows.length+' unread · '+rows.filter(following).length+' followed':rows.length+L(" 条","")+'未读 · '+rows.filter(following).length+L(" 条","")+'与关注有关':tr(''+L("新消息","Notifications")+'')
}
function markRead(keys){
  if(!keys.some(k=>unread.has(k)))return
  const state=JSON.parse(localStorage.getItem('inbox'))
  if(!state)return
  state.pending=state.pending.filter(([k])=>!keys.includes(k))
  localStorage.inbox=JSON.stringify(state)
  unread=new Map(state.pending)
  updateBadge()
}
window.addEventListener('storage',ev=>{
  if(ev.key==='inbox'&&ev.newValue){
    unread=new Map(JSON.parse(ev.newValue).pending)
    updateBadge()
  }
})
function showUpdates(only){
  if(!data)return
  const all=pendingRows(),watched=all.filter(following)
  const earlier=e=>priorUnread.has(updateKey(e))
  const list=(only?watched:all).sort((a,b)=>earlier(a)-earlier(b))
  const old=list.filter(earlier).length
  const groups=new Map()
  for(const e of list){
    if(!groups.has(e.company))groups.set(e.company,[])
    groups.get(e.company).push(e)
  }
  panel('<div id="inbox"><h2>'+L("新消息","Notifications")+'</h2><div class="sub">'+(previousVisit?L("上次访问 ","Last visit: ")+stamp(previousVisit)+' · '+tr(zones[zone]):L("已从本次访问开始记录新消息","Tracking new announcements from this visit"))+'<br>'+L("新增未读 ","New: ")+(list.length-old)+L(" 条 · 此前未读 "," · Earlier: ")+old+L(" 条","")+'</div>'+
    '<div class="shelfBar"><button id="allUpdates" aria-pressed="'+!only+'">'+L("未读 ","Unread ")+all.length+'</button><button id="onlyWatch" aria-pressed="'+only+'">'+L("我的关注 ","Following ")+watched.length+'</button><button id="markRead" '+(list.length?'':'disabled')+'>'+L("本页已读","Mark page as read")+'</button></div>'+
    ([...groups].map(([company,items])=>'<h3 class="meta">'+logo(company)+company+' · '+items.length+'</h3>'+items.map(e=>
      '<button class="card" data-id="'+e.id+'"><span class="meta"><span class="tag">'+tr(earlier(e)?'此前未读':unread.get(updateKey(e)))+'</span>'+(following(e)?'<span class="tag green">'+L("已关注","Following")+'</span>':'')+
      '<time>'+esc(e.when||tr('日期待定'))+'</time></span><strong>'+esc(title(e))+'</strong></button>').join('')).join('')||'<div class="empty">'+(only?L("关注的内容暂无未读消息","No unread updates from your follows"):L("暂无未读消息","All caught up"))+'</div>')+'</div>')
  $('#onlyWatch').onclick=()=>showUpdates(true)
  $('#allUpdates').onclick=()=>showUpdates(false)
  $('#markRead').onclick=()=>{
    markRead(list.flatMap(e=>e.sameDay||[updateKey(e)]))
    showUpdates(only)
  }
}

// 厂商和完整型号同时相符才合并。保留快照日期及 Preview、Mini 等后缀。
function buildLives(){
  const byId=new Map()
  function find(company,name){
    const key=company+'|'+fold(name.replace(/\s*(更新|发布)$/,''))
    if(!byId.has(key))byId.set(key,{company,name,steps:[],state:'已有记录',date:''})
    return byId.get(key)
  }
  function add(m,date,label,text,url){
    if(!date||m.steps.some(s=>s.date===date&&s.label===label&&s.url===url))return
    m.steps.push({date,label,text,url})
    if(date>m.date)m.date=date
  }
  for(const r of releases){
    if(!['模型','专业模型'].includes(r.scope))continue
    const name=watchTitle(r)
    const base=r.company==='DeepSeek'?name.replace(/-\d{4}$/,''):name
    const m=find(r.company,base)
    r.life=m
    const update=base!==name||/更新$/.test(r.title)
    const label=update?'版本更新':r.stage==='预告'?'官方预告':r.stage==='预览'?'预览与测试':'发布公告'
    if(!m.release||r.when>=m.release.when){
      m.release=r
      m.state=r.state
    }
    add(m,r.when,label,(update?name+' · ':'')+sourceText(r.excerpt)+' '+(r.accessNote||''),r.links[0].url)
    if(!update&&['已开放','分批开放','限量开放','限量预览','公开预览'].includes(r.state)){
      add(m,r.when,r.state,L("收录渠道 · ","Channels · ")+r.channels.map(tr).join(L('、',', '))+L("。开放范围以当时公告为准。",". Availability reflects the original announcement."),r.links[0].url)
    }
    for(const l of r.links.slice(1))add(m,stamp(l.stamp),'相关公告',l.title,l.url)
    // Gemini 的显示名与 API 型号可能不同，使用同一条日志中明确给出的 ID。
    for(const l of r.links){
      if(!l.url.startsWith('https://aistudio.google.com/docs/changelog#'))continue
      const part=l.title.split(' / ').find(x=>x.startsWith(r.title+' ('))
      if(part)byId.set(r.company+'|'+fold(part.slice(r.title.length+2,-1)),m)
    }
  }
  for(const p of plans){
    if(p.kind!=='模型下线'){
      const m=p.topic&&byId.get(p.company+'|'+fold(p.topic))
      if(m&&p.notice){
        p.lives=[m]
        add(m,stamp(p.notice),'官方预告',p.title,p.url)
        if(p.resultDate)add(m,stamp(p.resultDate),p.status,p.title,p.result)
        else if(p.day)add(m,p.day,p.status,p.title,p.url)
      }
      continue
    }
    p.lives=[]
    for(const row of p.items||[]){
      for(const id of row.title.split(/\s*,\s*/)){
        const m=find(p.company,id)
        p.lives.push(m)
        m.api=id
        m.plan=p
        m.state=p.confirmed?'已下线':p.status==='等待确认'?'等待确认':p.day?'计划下线':'下线日期待定'
        const scope=p.company==='Google'?'Gemini API':p.source
        m.scope=scope
        m.redirect=row.redirect
        m.replacement=row.replacement
        if(row.released&&!m.steps.some(s=>s.date.startsWith(row.released)&&s.label==='发布公告'))add(m,row.released,'首次发布',tr(scope)+L(' 记录的发布日期。',' release date.'),p.url)
        add(m,p.notice,'下线公告',tr(scope)+L(' 公布停用安排。',' announced the retirement schedule.'),p.url)
        for(const h of row.history||[])add(m,stamp(h.at),'发现日期变更',L("此前安排为 ","Previously scheduled for ")+h.previous+L("。此处显示网站核对时间。",". The timestamp shows when the site checked the source."),p.url)
        const summary=row.redirect?L("原型号已停止提供，旧请求按官方规则转至替代型号。","The original model has been retired. Requests are redirected to the replacement."):p.confirmed?L("官方已确认该型号在此 API 范围内下线。","Retirement is confirmed for this API."):p.status==='等待确认'?L("原定日期已过，尚无下线确认。","The scheduled date has passed. Retirement is unconfirmed."):p.tentative?L("官方暂定或最早可能下线日，仍可能调整。","This is a tentative or earliest possible date and may change."):L("官方计划日期，尚未确认下线。","Scheduled date. Retirement has not been confirmed.")
        add(m,p.day,m.state,summary,p.url)
      }
    }
  }
  lives=[...new Set(byId.values())].sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name))
  lives.forEach((m,i)=>{m.id=i;m.steps.sort((a,b)=>a.date.localeCompare(b.date))})
}
function lifeLinks(e){
  const items=e.lives||[e.life,...(e.related||[]).map(r=>r.life)].filter(Boolean)
  if(!items.length)return
  const links=items.map(m=>'<button data-life="'+m.id+'">'+esc(enTitle(m.name))+' ↗</button>').join('')
  $('#panel').insertAdjacentHTML('beforeend','<div class="lifeLinks"><h3>'+L("模型生命周期","Model lifecycle")+'</h3>'+links+'</div>')
}
function renderLives(){
  const matches=lives.filter(m=>(!vendor||m.company===vendor)&&searchMatch(m))
  const filters=['全部','计划下线','已下线']
  const include=(m,f)=>f==='全部'||(f==='已下线'?m.plan?.confirmed:m.plan&&!m.plan.confirmed)
  const filtered=matches.filter(m=>include(m,lifeFilter))
  $('#lifespan').innerHTML='<div class="shelfBar">'+filters.map(f=>'<button data-life-filter="'+f+'" aria-pressed="'+(f===lifeFilter)+'">'+tr(f)+' '+matches.filter(m=>include(m,f)).length+'</button>').join('')+'</div>'+
    '<div class="sub">'+L("按最近记录的日期倒序 · 下线仅指所列 API 的具体型号，其他渠道可能不同。","Latest record first · Retirements apply only to the listed API. Other channels may differ.")+'</div>'+
    (filtered.map(m=>'<button class="modelRow" data-life="'+m.id+'"><span class="meta">'+logo(m.company)+m.company+'</span><strong>'+highlight(enTitle(m.name))+'</strong><span class="tag '+(m.plan?.confirmed?'end':m.plan?'soon':'')+'">'+esc(tr(m.state))+'</span><time>'+esc(m.plan?m.plan.day||tr('日期待定'):m.date.slice(0,10))+'</time><span>›</span></button>').join('')||'<div class="empty">'+L("暂无匹配的型号","No matching models")+'</div>')
  $('#summary').textContent=L(filtered.length+' 个型号',quantity(filtered.length,'model'))
}
function showLife(m){
  const steps=m.steps.map(s=>'<li><time>'+esc(s.date)+'</time><b>'+esc(tr(s.label))+'</b><a target="_blank" rel="noopener noreferrer" href="'+esc(s.url)+'">'+L("官方原文 ↗","Source ↗")+'</a><p>'+esc(enTitle(s.text))+'</p></li>').join('')
  panel('<div class="meta">'+logo(m.company,20)+m.company+'<span class="tag '+(m.plan?.confirmed?'end':'')+'">'+esc(tr(m.state))+'</span></div><h2>'+esc(enTitle(m.name))+'</h2>'+
    (m.api?'<div class="sub">'+esc(tr(m.scope))+' · '+esc(m.api)+'</div>':'')+
    '<div class="personal">'+watchButton(m.company,m.name)+'</div>'+
    '<ol class="steps">'+steps+'</ol>'+
    (m.plan&&!m.plan.day?'<p>'+L("官方尚未给出下线日期。","No retirement date has been announced. ")+'<a target="_blank" rel="noopener noreferrer" href="'+esc(m.plan.url)+'">'+L("查看公告 ↗","View notice ↗")+'</a></p>':'')+
    (m.replacement?'<p>'+L("公告所列替代方案　","Recommended replacement: ")+esc(sourceText(m.replacement))+'</p>':'')+
    '<div class="sub">'+L("只展示已收录的官方记录。未公布的日期和阶段留空，开放状态以对应渠道的公告为准。","Only recorded official announcements are shown. Missing dates and stages are left blank. Check each channel for availability.")+'</div>'+
    (m.release?'<button class="related" data-id="'+m.release.id+'">'+L("查看上新详情","Release details")+'</button>':''))
}
