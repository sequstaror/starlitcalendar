const $ = s => document.querySelector(s)
const paths = {
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l4 3',
  star:'M12 2.7l2.9 6 6.7 1-4.8 4.6 1.1 6.7-5.9-3.1L6.1 21l1.1-6.7L2.4 9.7l6.7-1Z',
  photo:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M3 16l5-5 4 4 3-3 6 6M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  spark:'M10 3Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 3M19 2v6m-3-3h6',
  search:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  sync:'M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 16-1L21 10M3 14l1 2a8.5 8.5 0 0 0 16-1',
  settings:'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  circle:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',close:'M6 6l12 12M18 6L6 18',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M8 3v4m8-4v4M3 10h18M8 15h2',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
  bell:'M5 11a7 7 0 0 1 14 0q0 4 2 6H3q2-2 2-6M10 21h4M12 2v2'
}
document.querySelectorAll('i[data-i]').forEach(i=>i.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[i.dataset.i]+'"/></svg>')
const esc = s => String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const logo = (n,size=16) => '<img alt="" width="'+size+'" height="'+size+'" src="./icons/'+n.toLowerCase()+'.svg">'
const palette = ['#73e1c3','#f4ad89','#d1d5e0','#83b8ff','#99ceff','#dadfec','#769fff','#ac94ff','#ff98b9','#b3dc72','#ff9e9a','#66cfff']
const zones={'Asia/Shanghai':'北京时间','UTC':'UTC',[Intl.DateTimeFormat().resolvedOptions().timeZone]:'本地时间'}
zones['Asia/Shanghai']='北京时间'
let zone=Object.hasOwn(zones,localStorage.zone)?localStorage.zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'
function stamp(value){
  if(value.length===10)return value
  return new Date(value).toLocaleString('sv-SE',{timeZone:zone}).slice(0,16)
}
const today=()=>stamp(new Date().toISOString()).slice(0,10)
const key=(y,m,d)=>new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10)
const weekday=d=>L('周'+'日一二三四五六'[new Date(d).getUTCDay()],weekdayEN[new Date(d).getUTCDay()])
const label=d=>L(Number(d.slice(5,7))+'月'+Number(d.slice(-2))+'日',monthName(+d.slice(5,7)-1)+' '+Number(d.slice(-2)))
let plans=[],records=[],releases=[],stage='',data,events=[],names=[],vendor='',mode=location.hash==='#models'?'档案':location.hash==='#mine'?'我的':location.hash==='#new'?'AI 上新':location.hash==='#plans'?'预告':'月历',selected=today(),month=selected.slice(0,7)
const query=()=>$('.search input').value.trim().toLowerCase()
const title=e=>english?enTitle(e.title):e.zh||e.auto||(e.related&&e.kind==='模型发布'?e.related.map(r=>r.title).join(' / '):e.title)
function launches(){
  const specialist=$('#usage').value==='专业模型'
  return releases.filter(r=>r.scope!=='其他动态'&&(r.scope==='专业模型')===specialist)
}
const clock=e=>e.plan?tr(e.status):e.when.slice(11)||tr('仅日期')
const tag=e=>e.plan?planTag(e):e.state?badge(e):'<span class="tag '+(e.kind.includes('发布')?'green':'')+'">'+esc(tr(e.kind))+'</span>'
const notice=s=>{$('#toast').textContent=s;$('#toast').hidden=false;setTimeout(()=>$('#toast').hidden=true,3500)}
const fresh=()=>mode==='AI 上新'||$('#type').value==='AI 上新'
const weights={
  'MiniMax H3 Image':'https://huggingface.co/MiniMaxAI/MiniMax-H3-Image',
  'Qwen4-35B-A3B':'https://huggingface.co/Qwen/Qwen4-35B-A3B',
  'Qwen-Image-2512':'https://huggingface.co/Qwen/Qwen-Image-2512'
}
const badge=e=>'<span class="tag '+(e.stage==='预告'?'soon':e.stage==='预览'?'beta':e.state==='已开放'?'green':'')+'">'+esc(tr(e.state))+'</span>'
const channels=e=>e.channels.map(s=>'<span class="channel">'+esc(tr(s))+'</span>').join('')
const fold=s=>s.toLowerCase().replace(/[\s‑–-]/g,'')
function menu(id,all,items){
  const el=$(id),old=el.value
  el.innerHTML='<option value="">'+tr(all)+'</option>'+[...new Set(items)].map(x=>'<option value="'+esc(x)+'">'+esc(tr(x))+'</option>').join('')
  if(items.includes(old))el.value=old
}
function matches(e){
  if(vendor&&e.company!==vendor)return false
  if(e.state&&mode!=='我的'){
    if($('#usage').value&&$('#usage').value!=='专业模型'&&e.kind!==$('#usage').value)return false
    if($('#access').value&&!e.channels.includes($('#access').value))return false
    if(stage==='可用'){
      if(!['已开放','分批开放','限量开放','公开预览','限量预览'].includes(e.state))return false
    }else if(stage&&stage!==e.stage)return false
  }else if(mode!=='我的'){
    const kind=$('#type').value
    if(kind==='未来日程'){if(!e.plan||!planActive(e))return false}
    else if(kind==='已下线'){if(!retired(e))return false}
    else if(kind&&kind!==e.kind)return false
  }
  return searchMatch(e)
}
let briefMode=localStorage.summaryMode==='brief'
function releaseNote(r){
  if(english&&r.plan)return planSummary(r)
  if(english&&isChinese(r.excerpt)&&!r.brief)return sourceText(r.excerpt)
  if(r.brief)return briefMode?r.brief:r.excerpt||r.brief
  // 新采集的公告尚未人工拆分。卡面只保留不含渠道和计费说明的句子，原文留在详情。
  const sentences=(r.excerpt||'').split(/(?<=[。！？])|(?<=\.)\s+/)
  const visible=r.state?sentences.filter(s=>!/\b(?:api|pricing|price|costs?|free|paid|subscription|per million|available (?:on|via|in|through))\b|[$¥￥]|美元|人民币|每百万|套餐|价格|计费|收费|免费|付费|定价|费用|入口|开放平台|可在|网页端|客户端|可通过|接入|调用方式|AI Studio/i.test(s)):sentences
  const note=(briefMode?visible[0]:visible.join(' ').trim())||''
  if(!r.state)return note
  // 未整理的上新仅使用已有分类，不推断旗舰、轻量等定位。
  const kind=r.scope==='模型'||r.scope==='专业模型' ? (r.kind.endsWith('模型')?r.kind:r.kind+'模型') : r.kind
  if(english)return note||tr(r.kind)
  if(!note)return kind
  return note.slice(0,30).includes(kind)?note:kind+' · '+note
}
function linkWarning(e){
  const links=e.links||e.sameDay||[e.url]
  const broken=links.filter(l=>data.broken?.[(l.url||l).split('#')[0]])
  return broken.length?'<span class="tag end">'+(broken.length<links.length?L("部分链接失效","Some links unavailable"):L("原文链接失效","Source unavailable"))+'</span>':''
}
function preview(e){
  if(e.related?.length>1)return e.related.map(r=>enTitle(r.title)+' · '+releaseNote(r)).join('\n\n')
  if(e.related)return releaseNote(e.related[0])
  if(e.state)return releaseNote(e)
  if(!english&&e.summaryZh)return releaseNote({...e,excerpt:e.summaryZh})
  if(!english&&title(e)!==e.title)return briefMode?'':e.title
  return releaseNote(e)||''
}
function releasePage(rows){
  $('#launches').innerHTML='<div class="caption"><b>'+L(rows.length+' 项上新',quantity(rows.length,'release'))+'</b><span>'+L("按最早一条相关公告的日期倒序 · 开放状态以公告当时为准","Newest first by initial announcement · Availability at that time")+'</span></div>'+
    (rows.map(e=>'<button class="release" data-id="'+e.id+'"><span class="meta">'+logo(e.company,21)+e.company+mark(e)+'<time>'+e.when+'</time></span>'+
      '<strong>'+highlight(title(e))+'</strong><span class="labels">'+badge(e)+linkWarning(e)+'<span class="tag">'+esc(tr(e.kind))+'</span></span>'+
      '<span class="blurb">'+highlight(preview(e))+'</span>'+
      '<span class="via">'+(e.links.length>1?L('合并 '+e.links.length+' 条官方消息',e.links.length+' official sources'):L('查看官方消息','View announcement'))+'　↗</span></button>').join('')||
      '<div class="empty">'+L("暂无匹配的上新记录","No matching releases")+'</div>')
  const count=new Set(rows.flatMap(e=>e.links.map(l=>l.url))).size
  $('#summary').textContent=L('涉及 '+count+' 条官方消息',quantity(count,'official source'))
}
const retired=e=>e.plan&&e.kind==='模型下线'&&e.confirmed
const planTag=e=>'<span class="tag '+(e.kind==='模型下线'?'end':e.kind.startsWith('官方')?'beta':'soon')+'">'+esc(tr(retired(e)?'已下线':e.kind))+'</span>'
const planDates=e=>e.stamp?e.stamp+(e.end?L(" 至 "," to ")+e.end:''):e.window||tr('日期待定')
const planActive=e=>e.stamp&&(e.end||e.stamp)>=today()&&!e.confirmed&&!e.cancelled
function calendarData(){
  if(fresh())return launches()
  return [...events,...plans.filter(e=>e.day&&!e.cancelled)].sort((a,b)=>b.when.localeCompare(a.when))
}
function agenda(){
  const rows=plans.filter(e=>!retired(e)&&matches(e))
  const upcoming=rows.filter(planActive)
  const archive=rows.filter(e=>e.result||e.stamp&&!planActive(e))
  const previews=new Set(releases.filter(e=>e.stage!=='发布').flatMap(e=>e.links.map(l=>l.url)))
  const old=events.filter(e=>matches(e)&&(previews.has(e.url)||e.kind==='预告 / 预览'))
  const group=(caption,items)=>items.length?'<div class="listhead">'+tr(caption)+' · '+items.length+'</div>'+items.map(e=>
    '<button class="card" data-id="'+e.id+'"><span class="meta">'+logo(e.company)+e.company+tag(e)+'</span><strong>'+highlight(title(e))+'</strong><span class="sub">'+esc(e.plan?tr(e.window||e.status):L('公告日 ','Announced ')+e.day)+'</span></button>').join(''):''
  const months=new Map()
  for(const e of upcoming){
    const m=e.stamp.slice(0,7)
    if(!months.has(m))months.set(m,[])
    months.get(m).push(e)
  }
  $('#left').className='list schedule'
  $('#left').innerHTML=Array.from(months,([m,items])=>'<div class="listhead">'+monthText(+m.slice(0,4),+m.slice(5))+' · '+items.length+'</div>'+items.map(e=>
    '<button class="row appointment" data-id="'+e.id+'"><span class="when"><b>'+e.day.slice(-2)+'</b>'+(e.end?' – '+e.end.slice(8):' '+weekday(e.day))+'</span>'+
    '<span class="meta">'+logo(e.company)+e.company+'</span><span>'+planTag(e)+' '+highlight(enTitle(e.title.replace(' · '+e.kind,'')))+(e.status==='计划中'?'':' · '+esc(tr(e.status)))+'</span></button>').join('')).join('')||
    '<div class="empty">'+L("暂无匹配的已排期事件","No matching scheduled events")+'</div>'
  $('#dayTitle').innerHTML='<h2>'+L("预告与进展","Announcements & updates")+'</h2><div class="sub">'+L("时间范围和待定消息不填入具体日期","Only confirmed dates appear on the calendar.")+'</div>'
  $('#feed').innerHTML=group('时间范围',rows.filter(e=>!e.result&&!e.stamp&&e.window))+group('日期待定',rows.filter(e=>!e.result&&!e.stamp&&!e.window))+group(L("已到期与变更","Past events & changes"),archive)+group(L("预告与预览原文","Announcements & previews"),old)||'<div class="empty">'+L("暂无其他预告","No other announcements")+'</div>'
  $('#summary').textContent=english?upcoming.length+' scheduled · '+rows.filter(e=>!e.result&&!e.stamp).length+' undated':'已排期 '+upcoming.length+' 项　·　未定日 '+rows.filter(e=>!e.result&&!e.stamp).length+' 项'
}
function planDetail(e){
  const notice=e.notice?L("公告日　","Announced ")+stamp(e.notice):L("公告日未提供","Announcement date unavailable")
  const past=(e.history||[]).map(h=>'<div class="sub">'+stamp(h.at)+L(" 核对 · "," checked · ")+esc(h.model||'')+L(" 原定 "," originally ")+esc(tr(h.previous))+(h.end?L(" 至 "," to ")+h.end:'')+'</div>').join('')
  panel('<div class="meta">'+logo(e.company,22)+e.company+planTag(e)+'</div><h2>'+esc(title(e))+'</h2>'+
    '<div class="labels"><span class="tag soon">'+esc(tr(e.status))+'</span>'+esc(planDates(e))+'</div>'+
    '<p>'+esc(planSummary(e))+'</p><div class="sub">'+notice+'<br>'+L("最近核对　","Last checked ")+stamp(e.verified)+' · '+tr(zones[zone])+'</div>'+past+
    '<a class="external" target="_blank" rel="noopener noreferrer" href="'+esc(e.url)+'">'+L("查看官方日程 ↗","Official schedule ↗")+'</a>'+
    (e.result?' <a target="_blank" rel="noopener noreferrer" href="'+esc(e.result)+'">'+L("后续公告 · ","Follow-up · ")+stamp(e.resultDate)+' ↗</a>':'')+
    (e.day&&!e.cancelled?' <button id="locate">'+L("在月历中查看","View in calendar")+'</button>':''))
  if($('#locate'))$('#locate').onclick=()=>{$('dialog').close();mode='月历';$('.search input').value='';$('#type').value=planActive(e)?'未来日程':retired(e)?'已下线':'';navigate(e.day)}
}
function index(){
  events=data.events.map(e=>({...e,raw:e,when:stamp(e.stamp)})).sort((a,b)=>b.when.localeCompare(a.when))
  releases=data.releases.map(e=>({...e,when:stamp(e.stamp)})).sort((a,b)=>b.when.localeCompare(a.when))
  const byUrl=new Map(events.map(e=>[e.url,e]))
  for(const release of releases){
    if(english)englishRelease(release)
    for(const link of release.links){
      const event=byUrl.get(link.url)
      if(event)(event.related??=[]).push(release)
      if(!english&&!release.brief&&event?.summaryZh&&release.excerpt===event.excerpt)release.excerpt=event.summaryZh
    }
  }
  // 同一篇公告中的其他型号不参与这张卡片的搜索。
  for(const r of releases){
    r.searchTitles=r.links.map(l=>byUrl.get(l.url)?.related?.length>1
      ?l.title.split(' / ').find(t=>t.startsWith(r.title+' (')):l.title)
  }
  plans=(data.plans||[]).map(e=>({...e,when:e.stamp})).sort((a,b)=>a.when.localeCompare(b.when))
  records=events.concat(releases,plans)
  records.forEach((e,i)=>{e.id=i;e.day=e.when.slice(0,10)})
  // 只合并同一天、对应完全相同上新项的公告，保留后续渠道开放记录。
  const groups=new Map()
  for(const e of events){
    if(!e.related)continue
    const key=e.day+'/'+e.related.map(r=>r.id).join(',')
    if(!groups.has(key))groups.set(key,[])
    e.sameDay=groups.get(key)
    e.sameDay.push(e.url)
  }
  buildLives()
}
function uniqueStories(items){
  const seen=new Set()
  return items.filter(e=>{
    if(!e.sameDay)return true
    if(seen.has(e.sameDay))return false
    seen.add(e.sameDay)
    return true
  })
}
function render(reset=false){
  if(!data)return
  prepareSearch()
  const mine=mode==='我的',archive=mode==='档案',future=$('#type').value==='未来日程'
  const q=query(),page=mode==='AI 上新',schedule=mode==='预告',timeline=mode==='时间线'
  const list=timeline||!!q&&!fresh()&&!schedule&&!future
  const hash=archive?'#models':mine?'#mine':page?'#new':schedule?'#plans':''
  if(hash!==location.hash)history.replaceState(null,'',location.pathname+hash)
  $('#lifespan').hidden=!archive
  $('#switchPlans').hidden=!(schedule||future)
  $('#switchPlans span').textContent=tr(schedule?'切换月历':'日程列表')
  $('#shelf').hidden=!mine
  $('#vendors').hidden=mine&&shelfTab==='管理'
  $('#type').hidden=archive||mine||page||schedule
  $('#jump').hidden=!timeline
  $('#switchView span').textContent=page?tr('切换月历'):L('上新卡片','Release cards')
  $('#refine').hidden=!fresh()
  $('#launches').hidden=!page
  $('.layout').hidden=page||mine||archive
  $('#stages').innerHTML=['','可用','发布','预览','预告'].filter(v=>v!=='预告'||releases.some(r=>r.scope!=='其他动态'&&r.stage===v)).map(v=>'<button data-stage="'+v+'" aria-pressed="'+(stage===v)+'">' +tr(v||'全部')+'</button>').join('')
  document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',mode===b.dataset.mode))
  document.querySelectorAll('[data-v]').forEach(b=>{b.classList.toggle('active',vendor===b.dataset.v);b.setAttribute('aria-pressed',vendor===b.dataset.v)})
  $('#zone').textContent=tr(zones[zone])+L("　·　仅日期的公告保留原始日期"," · Date-only entries keep the original date")
  $('.arrows').hidden=list||page||schedule||mine
  if(archive){
    $('.arrows').hidden=true
    $('h1').textContent=L("模型生命周期","Model lifecycle")
    renderLives()
    return
  }
  if(mine){
    $('h1').textContent=tr('关注与收藏')
    showShelf()
    return
  }
  if(schedule){
    $('h1').textContent=tr('未来日程')
    agenda()
    return
  }
  if(page){
    $('h1').textContent=tr('AI 上新')
    releasePage(launches().filter(matches))
    return
  }
  const source=timeline&&!fresh()&&!['未来日程','已下线'].includes($('#type').value)?events:calendarData()
  const filtered=uniqueStories(source.filter(matches))
  const days=new Map()
  for(const e of filtered){
    let d=e.day
    do{
      if(!days.has(d))days.set(d,[])
      days.get(d).push(e)
      if(list||!e.end||d>=e.end)break
      d=key(+d.slice(0,4),+d.slice(5,7),+d.slice(-2)+1)
    }while(d<=e.end)
  }
  const dates=Array.from(days.keys()).sort().reverse()
  let shown=dates.filter(d=>list||d.startsWith(month))
  if(reset){
    const pick=arr=>future?arr.at(-1):arr.find(d=>d<=today())||arr.at(-1)
    selected=pick(shown)||pick(dates)||month+'-01'
    if(!list&&!shown.length&&dates.length){
      month=selected.slice(0,7)
      shown=dates.filter(d=>d.startsWith(month))
    }
  }
  const [y,m]=month.split('-').map(Number)
  $('h1').textContent=list?(q?L("搜索结果","Search results"):L("全部时间线","Timeline")):monthText(y,m)
  if(timeline){
    menu('#jump','跳至月份',dates.map(d=>d.slice(0,7)))
    if(reset)$('#jump').value=''
  }
  const left=$('#left')
  left.className=list?'list':''
  if(list){
    left.innerHTML=(shown.map(d=>'<div class="listhead" data-month="'+d.slice(0,7)+'">'+d+'　'+weekday(d)+'</div>'+days.get(d).map(e=>
      '<button class="row" data-id="'+e.id+'"><time>'+clock(e)+'</time><span class="meta">'+logo(e.company)+e.company+mark(e)+'</span><span>'+(e.state?badge(e)+' ':'')+highlight(title(e))+'</span></button>').join('')).join('')||'<div class="empty">'+L("暂无匹配的官方记录","No matching announcements")+'</div>')
  }else{
    const offset=(new Date(month+'-01').getUTCDay()+6)%7
    const weeks=Math.max(5,Math.ceil((offset+new Date(Date.UTC(y,m,0)).getUTCDate())/7))
    let cells=''
    for(let j=0;j<weeks*7;j++){
      const d=key(y,m,j+1-offset),all=days.get(d)||[]
      const counts={}
      for(const e of all)counts[e.company]=(counts[e.company]||0)+1
      const companies=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])
      const chips=companies.slice(0,3).map(n=>'<span class="chip '+(all.some(e=>e.company===n&&e.plan&&!e.confirmed)?'planned':'')+'" style="--c:'+palette[names.indexOf(n)]+'">'+logo(n,14)+'<span>'+n+'</span><em>'+(counts[n]>1?counts[n]:'')+'</em></span>').join('')
      const desc=d+' · '+L(all.length+' 条 ',quantity(all.length,'event')+' ')+companies.join(' ')
      cells+='<button data-day="'+d+'" aria-label="'+desc+'" aria-pressed="'+(d===selected)+'" title="'+desc+'" class="cell '+(d===selected?'selected ':'')+(d===today()?'current ':'')+(d.startsWith(month)?'':'other')+'"><span class="inner"><span class="date"><b>'+Number(d.slice(-2))+'</b><small>'+(all.length?L(all.length+' 条',String(all.length)):'')+'</small></span><span class="chips">'+chips+'</span></span></button>'
    }
    left.innerHTML='<div class="week">'+[...'一二三四五六日'].map((x,i)=>'<span>'+L('周'+x,weekdayEN[(i+1)%7])+'</span>').join('')+'</div><div class="grid" style="grid-template-rows:repeat('+weeks+',1fr)">'+cells+'</div>'
  }
  const chosen=days.get(selected)||[]
  $('#dayTitle').innerHTML='<div class="sectionTitle"><h2>'+label(selected)+' · '+weekday(selected)+'</h2><span>'+L(chosen.length+' 条动态',quantity(chosen.length,'event'))+'</span></div><div class="sub">'+selected.slice(0,4)+L(' 年　/　',' / ')+tr(zones[zone])+L(" · 按时间倒序"," · Newest first")+'</div>'
  function cards(arr){
    return arr.map(e=>'<button class="card" data-id="'+e.id+'"><span class="meta">'+logo(e.company,19)+e.company+mark(e)+tag(e)+linkWarning(e)+'<time>'+clock(e)+'</time></span><strong>'+highlight(title(e))+'</strong><span class="original'+(e.related||e.state?' rich':'')+'">'+highlight(preview(e))+'</span></button>').join('')
  }
  let feed=cards(chosen)||'<div class="empty">'+L("当天暂无匹配的消息","No matching updates for this day")+'</div>'
  if(!chosen.length&&selected===today()&&mode==='月历'&&!vendor&&!q&&!$('#type').value){
    const latest=events[0]?.day
    feed='<div class="empty">'+L('今天暂未收录新动态','No updates collected for today yet')+
      '<div class="sub" id="syncHint">'+esc($('#status').textContent)+'</div>'+
      (latest?'<div class="sub">'+L('最近一条动态发布于 ','Latest announcement: ')+latest+'</div>':'')+'</div>'
  }
  if(!list&&chosen.length<3){
    const prev=selected<=today()&&dates.find(d=>d<selected)
    if(prev)feed+='<div class="listhead">'+L("此前动态　","Earlier updates · ")+prev+'</div>'+cards(days.get(prev))
  }
  $('#feed').innerHTML=feed
  const count=new Set(shown.flatMap(d=>days.get(d))).size
  const summary=fresh()?' 项上新　·　当前范围共 '+filtered.length+' 项':' 条记录'+(list?'':'　·　虚线表示计划日程')
  $('#summary').textContent=english?(list?'Matches: ':'This month: ')+count+(fresh()?' of '+filtered.length+' releases':list?'':' · Dashed borders indicate scheduled events'):(list?'匹配':'本月')+' '+count+summary
}
function change(reset=false){
  render(reset)
  $('#left').scrollTop=$('#feed').scrollTop=0
}
function navigate(d){
  selected=d;month=d.slice(0,7);change()
}
function panel(html){
  $('#panel').innerHTML=html
  for(const a of $('#panel').querySelectorAll('a[href]')){
    const status=data?.broken?.[a.href.split('#')[0]]
    if(status)a.append(L(' · 链接失效（',' · Broken link (')+status+L('）',')'))
  }
  $('dialog').showModal()
  $('dialog').scrollTop=0
}
function detail(e){
  if(e.plan)return planDetail(e)
  if(e.state||e.related){
    const items=e.state?[e]:e.related
    const links=[...new Map(items.flatMap(r=>r.links).map(l=>[l.url,l])).values()]
    const primary=[e.url,...links.map(l=>l.url)].find(url=>url&&!data.broken?.[url.split('#')[0]])||links[0].url
    const source=e.url?e:events.find(event=>event.url===primary)||events.find(event=>links.some(l=>l.url===event.url))
    const content=items.map(r=>
      (items.length>1?'<h3>'+esc(enTitle(r.title))+'</h3>':'')+
      '<div class="labels">'+(e.state?'':badge(r))+'<span class="tag">'+esc(tr(r.kind))+'</span></div>'+
      '<p>'+esc(sourceText(r.excerpt)||L("官方未提供摘要，详情见原文。","See the original announcement for details."))+'</p>'+
      (r.channels.length||r.accessNote?'<div class="accessInfo"><div class="labels"><b>'+L("使用入口与费用","Access & pricing")+'</b>'+channels(r)+'</div>'+
        (r.accessNote?'<p>'+esc(r.accessNote)+'</p>':'')+'</div>':'')+
      (Object.hasOwn(weights,r.title)?'<a href="'+weights[r.title]+'" target="_blank" rel="noopener noreferrer">'+L("查看模型权重 ↗","Model weights ↗")+'</a>':'')).join('')
    const name=items.length===1?enTitle(items[0].title):title(e)
    panel('<div class="meta">'+logo(e.company,22)+e.company+tag(e)+'</div><h2>'+esc(name)+'</h2>'+content+
      '<div class="sub">'+(items.every(r=>r.stage==='预告')?L("官方预告仅记录公告日，尚不能据此判断已开放。","This is an announcement. Availability has not been confirmed."):L("开放范围与价格以发布时为准，可能随地区、套餐和时间变化。","Access and prices reflect the announcement and may vary by region, plan and date."))+'</div>'+
      (source?.excerpt?'<details><summary>'+L("公告摘录 · 最近核对 ","Source excerpt · Last checked ")+stamp(source.verified)+'</summary><p id="excerpt">'+esc(sourceText(source.excerpt))+'</p></details>':'')+
      '<h3>'+L("官方来源 · ","Official sources · ")+links.length+'</h3>'+links.map(l=>'<a class="source" href="'+esc(l.url)+'" target="_blank" rel="noopener noreferrer"><div><small>'+stamp(l.stamp)+(l.stamp.length===10?L(" · 仅日期"," · Date only"):' · '+tr(zones[zone]))+'</small>'+esc(enTitle(l.title))+'</div>↗</a>').join('')+
      '<div class="actions"><a class="external" target="_blank" rel="noopener noreferrer" href="'+esc(primary)+'">'+L("查看官方原文 ↗","View original ↗")+'</a><button id="locate">'+L("在月历中查看","View in calendar")+'</button></div>')
    $('#locate').onclick=()=>{
      $('dialog').close();mode='月历';resetFilters()
      $('#type').value=e.state&&e.scope!=='其他动态'?'AI 上新':''
      if(e.scope==='专业模型')$('#usage').value='专业模型'
      $('.search input').value='';navigate(e.day)
    }
    if(source?.excerpt)translateExcerpt(source.excerpt)
    return
  }
  panel('<div class="meta">'+logo(e.company,22)+e.company+tag(e)+'</div><h2>'+highlight(title(e))+'</h2>'+
   (!english&&(e.zh||e.auto)?'<p>'+esc(e.title)+'</p>':'')+
   '<div class="sub">'+(e.kind===L("仓库创建","Repository created")?L("仓库创建","Repository created"):L("官方记录","Official announcement"))+'　'+e.when+(e.when.length===10?L(" · 仅日期，未采用时刻"," · No publication time provided"):' · '+tr(zones[zone]))+'</div>'+
   (!english&&e.summaryZh?'<p>'+esc(e.summaryZh)+'</p>':'')+
   (e.excerpt?'<p id="excerpt">'+esc(sourceText(e.excerpt))+'</p>':'')+
   '<div class="sub">'+esc(e.url.includes('aistudio.google.com/docs/changelog')?L("Gemini API 日志","Gemini API changelog"):new URL(e.url).hostname)+L(" · 最近核对 "," · Last checked ")+stamp(e.verified)+'</div>'+
   '<a class="external" target="_blank" rel="noopener noreferrer" href="'+esc(e.url)+'">'+L("查看官方原文 ↗","View original ↗")+'</a>')
  if(e.excerpt&&!e.summaryZh)translateExcerpt(e.excerpt)
}
const brandNames={
  Gemini:/双子座|双子星/g,Claude:/克劳德|克洛德/g,Grok:/格罗克/g,ChatGPT:/聊天\s*GPT/gi,
  OpenAI:/开放人工智能/g,DeepSeek:/深度求索/g,Qwen:/通义千问|千问/g,MiniMax:/迷你最大/g,
  Codex:/法典/g,'Nano Banana':/纳米香蕉/g,Antigravity:/反重力/g,Google:/谷歌/g,Microsoft:/微软/g,Apple:/苹果/g
}
async function translateZh(text){
  let translated=await translator.translate(text)
  for(const [name,alias] of Object.entries(brandNames)){
    if(text.includes(name))translated=translated.replace(alias,name)
  }
  return translated
}
function translateExcerpt(text){
  if(!english&&translator&&!/[\u4e00-\u9fa5]/.test(text)){
    const el=$('#excerpt')
    translateZh(text).then(t=>{const p=document.createElement('p');p.textContent='机译 · '+t;el.before(p)}).catch(()=>{})
  }
}
function settings(){
  if(!data)return
  panel('<h3>'+L("来源与设置","Sources & settings")+'</h3><label>'+L("显示时区　","Time zone ")+'<select id="tz">'+Object.entries(zones).map(([k,v])=>'<option value="'+k+'">'+tr(v)+'</option>').join('')+'</select></label> <button id="translate" '+(english?'hidden':'')+'>'+(translator?'已开启本地翻译':'开启本地翻译')+'</button><p class="sub">'+L("星历为独立整理的非官方网站，信息以厂商原文为准。每 15 分钟计划采集一次，发布可能延迟。刷新只检查网站已有更新。关注、收藏和上传的壁纸仅存于当前浏览器。各来源提供的历史范围不同，失败时保留上次结果。采集时自动补译，机译仅供参考。可选的浏览器补译可能需要下载语言包。","Starlit Calendar is independent. Check official sources for details. Updates are scheduled every 15 minutes and may be delayed. Refresh checks the published data. Follows, bookmarks and custom wallpapers stay in this browser. Coverage varies by source. Previous data is kept if a sync fails.")+'</p>'+
  '<label>'+L("中文摘要　","Summary ")+'<select id="summaryMode"><option value="detail">'+L("详细","Detailed")+'</option><option value="brief">'+L("简洁","Brief")+'</option></select></label>'+
  '<p class="sub">'+L("详细模式介绍用途、改进和适用人群，简洁模式只看要点。点开卡片可查看使用入口与费用。","Detailed summaries describe the release and who it is for. Brief summaries show the key point. Open a release for access and pricing.")+'</p>'+
  (!english&&data.translationPending?'<p class="sub">还有 '+esc(data.translationPending)+' 段内容待译，暂时显示原文。下次采集会重试。</p>':'')+
  (data.gemini?.error?'<p>'+L("Gemini API 日志同步异常 · ","Gemini API sync failed · ")+esc(english?tr('本次采集失败，保留历史记录'):data.gemini.error)+'</p>':'')+
  names.map(n=>{
    const s=data.sources[n]
    return '<div class="source">'+logo(n,21)+'<div><a target="_blank" rel="noopener noreferrer" href="'+esc(s.link)+'">'+n+' ↗</a><small>'+tr(s.label)+' · '+(s.success?stamp(s.success):L("尚未同步","Not synced yet"))+'</small>'+(s.error?'<small class="error">'+esc(english?tr('本次采集失败，保留历史记录'):s.error)+'</small>':'')+'</div>'+events.filter(e=>e.company===n).length+L(' 条','')+'</div>'
  }).join('')+[[L("七天回查 · 新增来源","7-day review · Additional sources"),data.feeds],[L("官方日程来源","Official schedules"),data.calendars]].map(([heading,group])=>'<h3>'+heading+'</h3>'+Object.entries(group||{}).map(([n,s])=>
    '<div class="source"><div><a href="'+esc(s.link)+'" target="_blank" rel="noopener noreferrer">'+esc(tr(n))+' ↗</a><small>'+(s.success?stamp(s.success):L("尚未同步","Not synced yet"))+'</small>'+(s.error?'<small class="error">'+esc(english?tr('本次采集失败，保留历史记录'):s.error)+'</small>':'')+'</div></div>').join('')).join(''))
  $('#tz').value=zone
  $('#summaryMode').value=briefMode?'brief':'detail'
  $('#summaryMode').onchange=e=>{
    localStorage.summaryMode=e.target.value
    briefMode=e.target.value==='brief'
    render()
  }
  $('#tz').onchange=e=>{zone=localStorage.zone=e.target.value;index();change();settings()}
  $('#translate').onclick=()=>enableTranslation(true)
}
let translator
async function enableTranslation(manual){
  const btn=$('#translate')
  try{
    const opts={sourceLanguage:'en',targetLanguage:'zh-Hans'}
    let state=await Translator.availability(opts)
    if(state==='unavailable'){
      opts.targetLanguage='zh'
      state=await Translator.availability(opts)
    }
    if(english||!manual&&state!=='available')return
    if(btn)btn.textContent='正在准备…'
    translator??=await Translator.create(opts)
    if(btn)btn.textContent='已开启本地翻译'
    const batch=events
    for(const r of releases){
      if(events!==batch)return
      if(!r.excerpt||/[\u4e00-\u9fa5]/.test(r.excerpt))continue
      const translated=await translateZh(r.excerpt).catch(()=>null)
      if(!translated)continue
      if(events!==batch)return
      r.excerpt='机译 · '+translated
      for(const b of document.querySelectorAll('.card[data-id],.release[data-id]')){
        const e=records[b.dataset.id]
        const text=b.querySelector('.rich,.blurb')
        if(text&&(e===r||e.related?.includes(r)))text.innerHTML=highlight(preview(e))
      }
    }
    for(const e of batch){
      if(events!==batch)break
      if(e.zh||e.auto||e.kind==='仓库创建'||/[一-龥]/.test(e.title)||e.related?.some(r=>r.title===e.title)||/\([\w.-]+\)$/.test(e.title))continue
      e.auto=await translateZh(e.title).catch(()=>null)
      if(!e.auto)continue
      if(events!==batch||english)return
      e.raw.auto=e.auto
      for(const b of document.querySelectorAll('[data-id="'+e.id+'"]')){
        if(b.matches('.row'))b.lastElementChild.innerHTML=highlight(e.auto)
        else if(b.matches('.card')){
          b.querySelector('strong').innerHTML=highlight(e.auto)
          const original=b.querySelector('.original')
          if(original)original.innerHTML=highlight(preview(e))
        }
      }
    }
  }catch{
    if(btn?.isConnected){btn.textContent='本地翻译不可用';$('#panel p').textContent='当前浏览器无法使用本地中译。可尝试浏览器菜单中的网页翻译，或查看原文。'}
  }
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button')
  if(!b||!data)return
  const d=b.dataset
  if('id'in d){
    const e=records[d.id]
    markRead(e.state?e.links.map(l=>l.url):e.sameDay||[updateKey(e)])
    detail(e);personal(e);lifeLinks(e)
  }
  if('save'in d)togglePersonal(saved,d.save)
  if('watch'in d)togglePersonal(watching,d.watch)
  if(d.tab){shelfTab=d.tab;vendor='';$('.search input').value='';change()}
  if('stage'in d){stage=d.stage;change(true)}
  if(d.day){navigate(d.day);$('.selected')?.focus({preventScroll:true})}
  if('v'in d){vendor=vendor===d.v?'':d.v;change(true)}
  if(d.mode){
    const before=mode;mode=d.mode;
    if(mode==='档案')lifeFilter=$('#type').value==='已下线'?'已下线':'全部'
    $('.search input').value=''
    $('#type').value=''
    if(mode==='我的'){
      vendor=''
      shelfTab=watching.size?'动态':saved.size?'收藏':'管理'
    }
    if(before==='档案'||before==='我的'||before==='预告'||before==='AI 上新'||before==='时间线')month=today().slice(0,7)
    resetFilters();change(true)
  }
})
$('#switchView').onclick=()=>{
  const toMonth=mode==='AI 上新'
  mode=toMonth?'月历':'AI 上新'
  $('#type').value=toMonth?'AI 上新':''
  if(toMonth)month=today().slice(0,7)
  change(true)
}
$('#jump').onchange=()=>{
  const m=$('#jump').value
  const head=$('#left [data-month="'+m+'"]')
  if(!head){change(true);return}
  const row=head.nextElementSibling
  selected=records[row.dataset.id].day
  $('#left').scrollTop+=head.getBoundingClientRect().top-$('#left').getBoundingClientRect().top-1
  render()
  $('#feed').scrollTop=0
}
$('#settings').onclick=$('#status').onclick=settings
function sourceCoverage(){
  const tracked=[
    ['OpenAI',L('官方新闻、ChatGPT 更新、Codex CLI 正式版、API 弃用公告','News, ChatGPT updates, stable Codex CLI releases and API deprecations')],
    ['Anthropic',L('新闻中心、研究、Claude Code 正式版、Claude API 弃用公告','News, research, stable Claude Code releases and Claude API deprecations')],
    ['xAI',tr('Grok 新闻与产品动态')],
    ['Google',L('AI 博客、Gemini 专栏、Gemini API 模型发布与退役','AI and Gemini blogs, Gemini API launches and retirements')],
    ['Microsoft',tr('Microsoft Foundry 博客')],
    ['Apple',tr('机器学习研究')],
    ['DeepSeek',tr('API 更新日志')],
    ['Qwen',L('Hugging Face 模型仓库创建记录、Qwen Code 正式版','Hugging Face model repositories and stable Qwen Code releases')],
    ['MiniMax',tr('模型发布日志')],
    ['NVIDIA',L('官方博客、GTC 和 CES 日程','Official blog and GTC and CES schedules')],
    ['AMD',tr('新闻稿 · AI 相关')],
    ['Intel',tr('新闻稿 · AI 相关')]
  ]
  return '<h3>'+L('目前监控','What we track')+'</h3><p>'+
    L('星历计划每 15 分钟检查 24 个官方来源。每次同步回查最近 7 天，并分批核对旧公告中标明日期的修订。','We schedule checks of 24 official sources every 15 minutes. Each sync revisits the last 7 days and checks older articles in batches for dated corrections.')+
    '</p><details class="coverage"><summary>'+L('查看 12 家厂商的监控范围','See coverage by company')+'</summary>'+
    tracked.map(([name,scope])=>'<div>'+logo(name,16)+'<b>'+name+'</b><span>'+esc(scope)+'</span></div>').join('')+
    '</details><h3>'+L('尚未覆盖','What we don’t track')+'</h3><p>'+
    L('暂未覆盖社交账号、Google DeepMind 和 Qwen 独立博客、DeepSeek 模型仓库及 Gemini CLI。工具发版只收录指定仓库的正式版。','Social posts, the standalone Google DeepMind and Qwen blogs, DeepSeek model repositories and Gemini CLI are not tracked. Only stable tool releases from selected repositories are included.')+
    '</p><p class="sub">'+L('同步可能延迟，历史收录范围有限。日期精度和开放范围以原始公告为准。','Updates can be delayed and historical coverage is limited. Check the original announcement for timing and availability.')+'</p>'
}
$('.authorInfo').onclick=e=>{
  if(!e.target.matches('button'))return
  const info={
    about:[
      L('仰望星空，记录智能时代的每一次闪耀。','Looking up at the stars, we capture each bright moment in the age of AI.'),
      L('星历诞生于一个简单的想法，希望通过一张日历，轻松了解全球 AI 的每一次重要进展。','Starlit Calendar began with a simple idea. What if one calendar could make it easy to follow every major AI development around the world?'),
      L('星历是一份独立维护的 AI 发布动态日历。目前汇总 12 家厂商的公开信息，你可以按日期回顾各家厂商的模型发布与产品更新，也可以关注感兴趣的厂商，查看接下来的官方活动、新闻。','Starlit Calendar is an independently maintained calendar of AI releases. It brings together public announcements from 12 companies. Browse model launches and product updates by date, or follow companies that interest you to see upcoming events and the latest news.'),
    ],
    disclaimer:L('星历与所收录的厂商没有隶属或合作关系。自动翻译、摘要和分类可能有误，收录也可能遗漏或延迟。预告和开放时间可能调整，请以厂商官方原文为准。各品牌名称和商标归其权利人所有。','Starlit Calendar is independent of the companies listed. Automated translations, summaries and categories may contain errors. Coverage may be incomplete or delayed, and schedules can change. Check the original announcements for details. Brand names and trademarks belong to their respective owners.'),
    privacy:L('关注、收藏、阅读偏好和自定义壁纸保存在当前浏览器中。清除网站数据会删除这些内容。打开外部链接后，相关平台按各自的隐私政策处理访问数据。赞助由 Patreon 处理，星历不收集支付信息。','Your follows, bookmarks, preferences and custom wallpapers are stored in this browser. Clearing site data removes them. External sites handle visits under their own privacy policies. Patreon processes your payment. Starlit Calendar does not collect payment details.')
  }
  $('#author').hidePopover()
  $('#authorButton').focus()
  const paragraphs=[].concat(info[e.target.id])
  panel('<h2>'+esc(e.target.textContent)+'</h2>'+paragraphs.map((text,i)=>
    '<p'+(i===0&&e.target.id==='about'?' class="aboutLead"':'')+'>'+esc(text)+'</p>').join('')+
    (e.target.id==='about'?sourceCoverage():''))
}
$('#close').onclick=()=>$('dialog').close()
$('dialog').onclick=e=>{if(e.target===$('dialog'))$('dialog').close()}
$('.search input').oninput=()=>change(true)
function resetFilters(){stage='';$('#access').value=$('#usage').value=''}
$('#usage').onchange=$('#access').onchange=()=>change(true)
$('#type').onchange=()=>{resetFilters();change(true)}
$('#today').onclick=()=>{mode='月历';resetFilters();$('.search input').value='';vendor='';$('#type').value='';navigate(today())}
for(const [id,inc] of [['prev',-1],['next',1]])$('#'+id).onclick=()=>{
  let [y,m]=month.split('-').map(Number)
  gotoMonth(key(y,m+inc,1).slice(0,7))
}
function gotoMonth(target){
  month=target
  const options=calendarData().filter(e=>e.day.startsWith(month)&&matches(e))
  navigate((month>today().slice(0,7)?options.at(-1):options[0])?.day||month+'-01')
}
$('#chooseMonth').onclick=()=>{
  let year=Number(month.slice(0,4))
  panel('<div class="year"><button id="backYear" aria-label="'+L("上一年","Previous year")+'">‹</button><strong aria-live="polite"></strong><button id="forwardYear" aria-label="'+L("下一年","Next year")+'">›</button></div><div class="months" role="group" aria-label="'+L("选择月份","Choose a month")+'"></div>')
  function showYear(){
    $('.year strong').textContent=year+L(' 年','')
    $('#backYear').disabled=year<=1000
    $('#forwardYear').disabled=year>=9999
    $('.months').innerHTML=Array.from({length:12},(_,i)=>{
      const value=year+'-'+String(i+1).padStart(2,'0')
      return '<button data-pick="'+value+'" aria-pressed="'+(value===month)+'">'+L((i+1)+' 月',monthName(i))+'</button>'
    }).join('')
  }
  $('#backYear').onclick=()=>{year--;showYear()}
  $('#forwardYear').onclick=()=>{year++;showYear()}
  $('.months').onclick=ev=>{
    const value=ev.target.dataset.pick
    if(value){$('dialog').close();gotoMonth(value)}
  }
  showYear()
  $('.months [aria-pressed=true]').focus()
}
document.onkeydown=e=>{
  if(e.key==='Escape'&&!$('#ambient').hidden){leaveAmbient();return}
  if(e.key==='/'&&!document.body.classList.contains('immersed')&&!$('dialog').open&&!e.target.matches('input')){e.preventDefault();$('.search input').focus()}
}
let timer,version='',loading=false,lastRead=0,calendarDay=today()
function refreshDay(){
  const now=today()
  if(now===calendarDay)return
  if(mode==='月历'&&selected===calendarDay&&!query()){
    selected=now
    month=now.slice(0,7)
  }
  calendarDay=now
  render()
}
setInterval(refreshDay,60000)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)return
  refreshDay()
  if(Date.now()-lastRead>60000)load()
})
function showStatus(next){
  const sources=[...Object.values(next.sources),next.gemini||{},...Object.values(next.calendars||{}),...Object.values(next.feeds||{})]
  const errors=sources.filter(s=>s.error||!s.success).length
  const last=sources.map(s=>s.success).filter(Boolean).sort().at(-1)
  const stale=last&&Date.now()-Date.parse(last)>45*60*1000
  const status=next.busy?L('同步中…','Syncing…'):
    stale?L('同步延迟 ','Sync delayed ')+stamp(last).slice(5):
    errors?L(errors+' 个来源异常',quantity(errors,'source')+' offline'):
    L('已检查 ','Checked ')+stamp(last).slice(5)
  $('#status').innerHTML='<span class="dot '+(errors||stale?'warn':'')+'"></span>'+esc(status)
  if($('#syncHint'))$('#syncHint').textContent=status
  return stale
}
function populateFilters(){
  showStatus(data)
  $('#vendors').innerHTML=['',...names].map(n=>'<button data-v="'+n+'">'+(n?logo(n)+n:tr('全部厂商'))+'</button>').join('')
  menu('#type','全部类型',['AI 上新','未来日程','已下线',...data.events.map(e=>e.kind)])
  const main=data.releases.filter(r=>['模型','独立工具','开放计划'].includes(r.scope))
  menu('#usage','主要上新',[...main.map(e=>e.kind),'专业模型'])
  menu('#access','全部渠道',data.releases.filter(r=>r.scope!=='其他动态').flatMap(e=>e.channels))
}
const clientVersion=new URL(document.currentScript.src).searchParams.get('v')
async function load(manual=false){
  if(loading)return
  loading=true
  $('#sync').disabled=true
  clearTimeout(timer)
  try{
    const delayed=data&&showStatus(data)
    const path=manual||delayed?'./data.json?check='+Math.floor(Date.now()/60000):'./data.json'
    const res=await fetch(path,{cache:'no-cache',signal:AbortSignal.timeout(30000)})
    if(!res.ok)throw Error()
    const next=await res.json()
    if(version&&next.generatedAt<version)throw Error('Older snapshot')
    const stale=showStatus(next)
    lastRead=Date.now()
    const v=next.generatedAt
    if(clientVersion&&next.clientVersion&&clientVersion!==next.clientVersion){
      if(manual){
        const url=new URL(location.href)
        url.searchParams.set('v',next.clientVersion)
        location.replace(url)
        return
      }
      if(data?.clientVersion!==next.clientVersion)notice(L("星历界面已更新，点击右上角刷新加载新版","New interface available. Click refresh to load it."))
    }else if(manual)notice(stale?L("网站采集延迟，正在显示上次数据","Sync delayed. Showing the last snapshot."):version===v?L("网站暂无更新","No new site data"):L("已载入最新数据","Latest data loaded"))
    if(version!==v){
      data=next;names=Object.keys(data.sources)
      populateFilters()
      index()
      checkUpdates()
      render()
      version=v
    }
    if(!english&&'Translator'in window&&next.translationPending&&!events.some(e=>e.tried)){if(events[0])events[0].tried=true;enableTranslation(false)}
    timer=setTimeout(load,(stale?2:5)*60*1000)
  }catch{
    $('#status').textContent=data?L("更新失败 · 保留旧数据","Update failed · Showing previous data"):L("数据未加载","Data unavailable")
    if($('#syncHint'))$('#syncHint').textContent=$('#status').textContent
    if(!data)$('#left').innerHTML='<p role="alert">'+L("暂时无法读取日历，请检查网络后点击右上角刷新。","Calendar unavailable. Check your connection and refresh.")+'</p>'
    if(manual)notice(L("刷新失败，请稍后重试","Refresh failed. Please try again later."))
    timer=setTimeout(load,60000)
  }finally{
    loading=false
    $('#sync').disabled=false
  }
}
$('#sync').onclick=()=>load(true)
// 用原文链接、计划标识和型号保存偏好，排序和重新同步不会改变关联。
function readList(key){
  try{
    const list=JSON.parse(localStorage.getItem(key))
    return new Set(Array.isArray(list)?list.filter(v=>typeof v==='string'):[])
  }catch{return new Set()}
}
const saved=readList('stars'),watching=readList('watching')
let shelfTab=watching.size?'动态':saved.size?'收藏':'管理'
window.addEventListener('storage',ev=>{
  if(!['stars','watching'].includes(ev.key))return
  const set=ev.key==='stars'?saved:watching
  set.clear()
  for(const value of readList(ev.key))set.add(value)
  refreshPersonalButtons()
  updateBadge()
  render()
})
const favoriteKey=e=>e.plan?JSON.stringify(['plan',e.source,e.key]):e.state?JSON.stringify(['release',e.company,fold(e.title),e.stage]):e.url
const target=e=>e.state||e.related?.length!==1?e:e.related[0]
const savedItem=e=>saved.has(favoriteKey(target(e)))
const watchKey=(company,term='')=>company+'|'+term
const watchTitle=e=>e.title.replace(/\s*(更新|发布)$/,'').trim()
function watchButton(company,term=''){
  const k=watchKey(company,term),active=watching.has(k)
  return '<button class="follow" data-watch="'+esc(k)+'" aria-pressed="'+active+'">'+(active?L("✓ 已关注 ","✓ Following "):L("＋ 关注 ","+ Follow "))+esc(enTitle(term||company))+'</button>'
}
function bookmark(e){
  return '<button class="bookmark" data-save="'+esc(favoriteKey(target(e)))+'" aria-pressed="'+savedItem(e)+'">'+(savedItem(e)?L("★ 已收藏","★ Saved"):L("☆ 收藏","☆ Save"))+'</button>'
}
function mark(e){
  return savedItem(e)?'<span class="gold" aria-label="'+L("已收藏","Saved")+'">★</span>':''
}
function personal(e){
  const items=e.state?[e]:e.related||[]
  $('#panel .meta').insertAdjacentHTML('afterend','<div class="personal">'+bookmark(e)+watchButton(e.company)+
    items.map(r=>watchButton(r.company,watchTitle(r))).join('')+'</div>')
}
function following(e){
  if(watching.has(watchKey(e.company)))return true
  const fields=[e.title,enTitle(e.title),e.zh,e.excerpt,e.model,...(e.related||[]).map(r=>r.title),...(e.lives||[]).map(m=>m.name)].filter(Boolean).map(fold)
  for(const k of watching){
    const company=k.split('|')[0],term=k.slice(company.length+1)
    if((!company||e.company===company)&&term&&fields.some(s=>s.includes(fold(term))))return true
  }
  return false
}
function showShelf(){
  const favorites=shelfTab==='收藏',manage=shelfTab==='管理'
  const entries=manage?[]:favorites?records.filter(e=>target(e)===e&&savedItem(e)):events.concat(plans).filter(following)
  const list=uniqueStories(entries.filter(matches)).sort((a,b)=>b.when.localeCompare(a.when))
  const topics=[...watching].filter(k=>!k.endsWith('|'))
  const toolbar='<div class="shelfBar">'+['动态','收藏','管理'].map((t,i)=>'<button data-tab="'+t+'" aria-pressed="'+(shelfTab===t)+'">'+[L("关注动态","Following"),L("我的收藏","Saved"),L("管理关注","Manage")][i]+'</button>').join('')+'</div>'
  const options=manage?'<div class="subscriptions"><h3>'+L("关注厂商","Follow companies")+'</h3><div class="personal">'+names.map(n=>watchButton(n)).join('')+'</div>'+
    '<h3>'+L("型号与关键词","Models & keywords")+'</h3><form id="topicForm"><input type="text" aria-label="'+L("关注关键词","Keyword")+'" maxlength="60" placeholder="'+L("例如 Claude Opus 或 Gemini","e.g. Claude Opus or Gemini")+'" required><button>'+L("添加关注","Follow")+'</button></form>'+
    '<div class="personal">'+topics.map(k=>watchButton(k.split('|')[0],k.slice(k.indexOf('|')+1))).join('')+'</div><p class="sub">'+L("在详情中关注型号，或添加关键词追踪整个系列。点击已关注的项目即可取消。","Follow a model in its details or add a keyword to follow a whole series. Select a followed item to unfollow it.")+'</p></div>':''
  const feed=manage?'':list.map(e=>'<div class="savedRow"><button class="card" data-id="'+e.id+'"><span class="meta">'+logo(e.company)+e.company+tag(e)+'<time>'+esc(tr(e.when||'日期待定'))+'</time></span><strong>'+highlight(title(e))+'</strong><span class="original rich">'+highlight(preview(e))+'</span></button>'+(favorites?bookmark(e):'')+'</div>').join('')
  $('#shelf').innerHTML=toolbar+(manage?options:feed||'<div class="empty">'+(entries.length?L("暂无匹配结果","No results found"):favorites?L("打开任意消息，点「☆ 收藏」就能留在这里。","Open an item and choose ☆ Save to keep it here."):L("在消息详情里关注型号，或到「管理关注」选择厂商和关键词。","Follow a model from its details, or choose companies and keywords under Manage."))+'</div>')
  $('#summary').textContent=english?(manage?'Following: '+watching.size:favorites?'Saved: '+list.length:'Updates: '+list.length):manage?'已关注 '+watching.size+' 项':list.length+' 条'+(favorites?'收藏':'相关动态')
  if(manage)$('#topicForm').onsubmit=ev=>{
    ev.preventDefault()
    const input=$('#topicForm input'),term=input.value.trim()
    if(!fold(term)||term.includes('|')){notice(L("请输入有效关键词，请勿使用竖线","Enter a keyword without the vertical bar."));return}
    if(!topics.some(k=>k[0]==='|'&&fold(k.slice(1))===fold(term)))togglePersonal(watching,watchKey('',term))
    else notice(L("已关注该关键词","Already following this keyword"))
  }
}
function togglePersonal(set,k){
  const active=set.has(k)
  if(active)set.delete(k)
  else set.add(k)
  try{localStorage.setItem(set===saved?'stars':'watching',JSON.stringify([...set]))}
  catch{if(active)set.add(k);else set.delete(k);notice(L("保存失败，请检查浏览器存储空间","Could not save. Check your browser storage."));return}
  if(set===saved&&!active)notice(L("已添加到「关注与收藏 · 我的收藏」","Added to Saved"))
  if(set===watching&&!active)notice(L("已添加到「关注与收藏 · 关注动态」","Added to Following"))
  refreshPersonalButtons()
  updateBadge()
  render()
}
function refreshPersonalButtons(){
  for(const b of document.querySelectorAll('#panel .personal button')){
    const k=b.dataset.watch
    const active=k?watching.has(k):saved.has(b.dataset.save)
    b.setAttribute('aria-pressed',String(active))
    b.textContent=k?(active?L("✓ 已关注 ","✓ Following "):L("＋ 关注 ","+ Follow "))+enTitle(k.slice(k.indexOf('|')+1)||k.split('|')[0]):(active?L("★ 已收藏","★ Saved"):L("☆ 收藏","☆ Save"))
  }
}

const wallNames=['','星夜琴声','回旋','月光奏鸣曲','白夜','海上暮色','序曲','金色大厅','弦与键','华尔兹','小提琴协奏曲','独奏','终章','星际气闸','光影 · 夜晚','光影 · 白昼']
const builtin=wallNames.length-1
const customWalls=new Map()
const wallUrl=i=>customWalls.get(i)?.url||'./walls/'+i+(i>12?'.mp4':'.webp')
const movingWall=i=>i>builtin?customWalls.get(i)?.video:i>12
let wallDB
function addWall(key,file){
  const id=builtin+key
  wallNames[id]=file.name
  customWalls.set(id,{url:URL.createObjectURL(file),video:file.type.startsWith('video/')})
  return id
}
async function loadWalls(){
  try{
    const db=indexedDB.open('xingli-walls',1)
    db.onupgradeneeded=()=>db.result.createObjectStore('files',{autoIncrement:true})
    await new Promise((resolve,reject)=>{
      db.onerror=reject
      db.onsuccess=()=>{
        wallDB=db.result
        const cursor=wallDB.transaction('files').objectStore('files').openCursor()
        cursor.onerror=reject
        cursor.onsuccess=()=>{
          const row=cursor.result
          if(!row)return resolve()
          addWall(row.key,row.value)
          row.continue()
        }
      }
    })
  }catch{wallDB=null}
  const id=+localStorage.lastWall
  showWall(localStorage.wallMode==='off'?0:localStorage.wallMode==='fixed'&&wallNames[id]?id:randomWall())
  if($('#walls'))wallGallery()
}
function saveWall(file,id){
  return new Promise((resolve,reject)=>{
    const tx=wallDB.transaction('files','readwrite'),store=tx.objectStore('files')
    const request=file?store.add(file):store.delete(id-builtin)
    tx.onabort=reject
    tx.oncomplete=()=>resolve(request.result)
  })
}
async function checkWall(file){
  if(!/^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|webm))$/.test(file.type))throw Error()
  const url=URL.createObjectURL(file)
  try{
    if(file.type.startsWith('image/')){
      const img=new Image()
      img.src=url
      await img.decode()
    }else{
      const video=document.createElement('video')
      video.muted=true
      await new Promise((resolve,reject)=>{
        video.onloadeddata=()=>video.videoWidth?resolve():reject()
        video.onerror=reject
        video.src=url
      })
    }
  }finally{URL.revokeObjectURL(url)}
}
function wallGallery(){
  $('#walls').innerHTML=wallNames.map((name,i)=>i&&name?'<button data-wall="'+i+'" title="'+esc(tr(name))+'" aria-label="'+esc(tr(name))+'">'+
    (i<=builtin?'<img loading="lazy" alt="" src="./walls/thumb/'+i+'.webp">'+(movingWall(i)?'<span>'+L("▶ 动态","▶ Video")+'</span>':''):
    (movingWall(i)?'<video muted playsinline preload="metadata" src="'+wallUrl(i)+'#t=0.2"></video><span>'+L("▶ 动态","▶ Video")+'</span>':'<img loading="lazy" alt="" src="'+wallUrl(i)+'">'))+'</button>':'').join('')
  $('#uploadWall').disabled=!wallDB
  $('#wallHint').textContent=wallDB?L("图片和视频仅保存在此浏览器，自动加入随机壁纸。","Your files stay in this browser and join the wallpaper rotation."):L("浏览器存储暂不可用，仍可使用内置壁纸。","Browser storage unavailable. Built-in wallpapers still work.")
  updateWallControls()
}
const root=document.documentElement
let wallId=0,manualPause=matchMedia('(prefers-reduced-motion: reduce)').matches
function tint(media){
  // 只采样一次，避免视频播放时界面颜色闪烁。
  const canvas=document.createElement('canvas')
  canvas.width=48;canvas.height=27
  const ctx=canvas.getContext('2d')
  ctx.drawImage(media,0,0,48,27)
  const pixels=ctx.getImageData(0,0,48,27).data
  let x=0,y=0
  for(let i=0;i<pixels.length;i+=4){
    const [r,g,b]=pixels.subarray(i,i+3)
    const delta=Math.max(r,g,b)-Math.min(r,g,b)
    if(delta<14)continue
    x+=2*r-g-b
    y+=Math.sqrt(3)*(g-b)
  }
  const hue=Math.hypot(x,y)<500?168:Math.round(Math.atan2(y,x)*180/Math.PI+360)%360
  root.style.setProperty('--hue',hue)
}
function syncVideo(){
  const video=$('#wall video')
  if(!video)return
  if(document.hidden||manualPause)video.pause()
  else video.play().catch(()=>{if(video.isConnected&&!document.hidden&&video.paused){manualPause=true;updateWallControls()}})
}
document.addEventListener('visibilitychange',syncVideo)
function randomWall(){
  const previous=wallId||Number(localStorage.lastWall)
  const ids=wallNames.map((_,i)=>i).filter(i=>i&&wallNames[i]&&i!==previous&&(!movingWall(i)||localStorage.wallMode==='all'))
  return ids[Math.floor(Math.random()*ids.length)]
}
function showWall(i){
  const holder=$('#wall')
  holder.querySelector('video')?.pause()
  holder.replaceChildren()
  wallId=i
  root.classList.toggle('tinted',!!i)
  updateWallControls()
  if(!i)return
  localStorage.lastWall=i
  const moving=movingWall(i)
  const media=document.createElement(moving?'video':'img')
  if(moving){
    media.muted=true;media.loop=true;media.playsInline=true;media.preload='auto'
  }else media.alt=''
  media.addEventListener(moving?'loadeddata':'load',()=>{
    if(!media.isConnected)return
    tint(media)
    media.classList.add('ready')
  },{once:true})
  media.onerror=()=>{
    if(!media.isConnected)return
    notice(L("壁纸加载失败，已切换为备用背景","Could not load wallpaper. Using a fallback."))
    showWall(i===5?0:5)
  }
  holder.append(media)
  media.src=wallUrl(i)
  syncVideo()
}
function updateWallControls(){
  if(!$('#walls'))return
  $('#wallName').textContent=tr(wallNames[wallId]||'纯色背景')
  $('#wallPause').hidden=!movingWall(wallId)
  $('#removeWall').hidden=!customWalls.has(wallId)
  $('#wallPause').textContent=manualPause?L("播放","Play"):L("暂停","Pause")
  $('#wallMode').value=localStorage.wallMode||'random'
  $('#wallMode option[value="fixed"]').disabled=!wallId
  $('#walls').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.wall)===wallId))
}
function glass(value){
  const pct=Math.min(94,Math.max(44,Number(value)||64))
  root.style.setProperty('--glass',pct+'%')
  if($('#opacity'))$('#opacity').textContent=pct+'%'
}
$('dialog').addEventListener('close',()=>{
  if(!$('dialog').open&&$('#walls'))$('#panel').replaceChildren()
})
$('#wallSettings').onclick=()=>{
  panel('<h3>'+L("壁纸与外观","Appearance")+'</h3><div class="wallBar"><b id="wallName"></b><button id="wallPause"></button><button id="shuffle">'+L("换一张","Shuffle")+'</button></div>'+
    '<div id="walls"></div><div class="wallBar"><button id="uploadWall">'+L("＋ 添加壁纸","+ Add wallpaper")+'</button><button id="removeWall" hidden>'+L("移除当前壁纸","Remove wallpaper")+'</button></div>'+
    '<input id="wallFile" hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm" multiple><div class="sub" role="status" id="wallHint"></div>'+
    '<label class="wallBar">'+L("打开网页时","On startup")+'<select id="wallMode"><option value="random">'+L("随机静态壁纸","Random image")+'</option><option value="all">'+L("随机全部壁纸","Random image or video")+'</option><option value="fixed">'+L("固定当前","Pin current")+'</option><option value="off">'+L("纯色背景","Solid background")+'</option></select></label>'+
    '<label class="wallBar">'+L("面板浓度","Panel opacity")+'<input type="range" min="44" max="94" value="'+(Number(localStorage.glass)||64)+'"><output id="opacity"></output></label>'+
    '<div class="sub">'+L("点缩略图可预览。选择「","Select a thumbnail to preview. Choose “")+L("固定当前","Pin current")+L("」可在下次打开时保留。","” to keep it next time.")+'</div>')
  glass(localStorage.glass)
  wallGallery()
  $('#uploadWall').onclick=()=>$('#wallFile').click()
  $('#wallFile').onchange=async ev=>{
    const input=ev.target,button=$('#uploadWall'),hint=$('#wallHint')
    const files=Array.from(input.files)
    if(!files.length)return
    button.disabled=true
    hint.textContent=L("正在读取壁纸…","Loading wallpapers…")
    let added=0,last
    for(const file of files){
      try{
        await checkWall(file)
        last=addWall(await saveWall(file),file)
        added++
      }catch{continue}
    }
    input.value=''
    if(last){
      if(localStorage.wallMode==='off')localStorage.wallMode='fixed'
      showWall(last)
    }
    if($('#walls'))wallGallery()
    hint.textContent=english?'Added '+added+' of '+files.length+'. '+(added<files.length?'Check file format or storage space.':'Select Pin current to keep this wallpaper.'):'已添加 '+added+' 张'+(added<files.length?'，另有 '+(files.length-added)+' 个文件未添加，请检查格式或存储空间。':'。选择「'+L("固定当前","Pin current")+L("」可在下次打开时保留。","” to keep it next time.")+'')
  }
  $('#removeWall').onclick=async()=>{
    const id=wallId
    if(!customWalls.has(id)||!confirm(L('从壁纸库移除「'+wallNames[id]+'」？电脑上的原文件会保留。','Remove '+wallNames[id]+' from this browser? The original file will be kept.')))return
    try{await saveWall(null,id)}catch{$('#wallHint').textContent=L("无法移除，请检查浏览器存储。","Could not remove. Check your browser storage.");return}
    const url=wallUrl(id)
    customWalls.delete(id)
    delete wallNames[id]
    if(id===wallId)showWall(randomWall())
    if($('#walls'))wallGallery()
    URL.revokeObjectURL(url)
  }
  $('#walls').onclick=ev=>{
    const button=ev.target.closest('button')
    if(!button)return
    if(localStorage.wallMode==='off')localStorage.wallMode='random'
    showWall(+button.dataset.wall)
  }
  $('#shuffle').onclick=()=>{
    if(localStorage.wallMode==='off')localStorage.wallMode='random'
    showWall(randomWall())
  }
  $('#wallPause').onclick=()=>{manualPause=!manualPause;syncVideo();updateWallControls()}
  $('#wallMode').onchange=e=>{
    localStorage.wallMode=e.target.value
    if(e.target.value==='off')showWall(0)
    else if(!wallId||(e.target.value==='random'&&movingWall(wallId)))showWall(randomWall())
    updateWallControls()
  }
  $('.wallBar input').oninput=e=>glass(localStorage.glass=e.target.value)
}
glass(localStorage.glass)
setupLanguage()
initFeatures()
loadWalls()
load()
