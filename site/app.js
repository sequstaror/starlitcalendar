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
let zone=Object.hasOwn(zones,localStorage.zone)?localStorage.zone:'Asia/Shanghai'
function stamp(value){
  if(value.length===10)return value
  return new Date(value).toLocaleString('sv-SE',{timeZone:zone}).slice(0,16)
}
const today=()=>stamp(new Date().toISOString()).slice(0,10)
const key=(y,m,d)=>new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10)
const weekday=d=>'日一二三四五六'[new Date(d).getUTCDay()]
const label=d=>Number(d.slice(5,7))+'月'+Number(d.slice(-2))+'日'
let plans=[],records=[],releases=[],stage='',data,events=[],names=[],vendor='',mode=location.hash==='#models'?'档案':location.hash==='#mine'?'我的':location.hash==='#new'?'AI 上新':location.hash==='#plans'?'预告':'月历',selected=today(),month=selected.slice(0,7)
const query=()=>$('.search input').value.trim().toLowerCase()
const title=e=>e.zh||e.auto||(e.related&&e.kind==='模型发布'?e.related.map(r=>r.title).join(' / '):e.title)
function launches(){
  const specialist=$('#usage').value==='专业模型'
  return releases.filter(r=>r.scope!=='其他动态'&&(r.scope==='专业模型')===specialist)
}
const clock=e=>e.plan?e.status:e.when.slice(11)||'仅日期'
const tag=e=>e.plan?planTag(e):e.state?badge(e):'<span class="tag '+(e.kind.includes('发布')?'green':'')+'">'+esc(e.kind)+'</span>'
const notice=s=>{$('#toast').textContent=s;$('#toast').hidden=false;setTimeout(()=>$('#toast').hidden=true,3500)}
const fresh=()=>mode==='AI 上新'||$('#type').value==='AI 上新'
const weights={
  'MiniMax H3 Image':'https://huggingface.co/MiniMaxAI/MiniMax-H3-Image',
  'Qwen4-35B-A3B':'https://huggingface.co/Qwen/Qwen4-35B-A3B',
  'Qwen-Image-2512':'https://huggingface.co/Qwen/Qwen-Image-2512'
}
const badge=e=>'<span class="tag '+(e.stage==='预告'?'soon':e.stage==='预览'?'beta':e.state==='已开放'?'green':'')+'">'+esc(e.state)+'</span>'
const channels=e=>e.channels.map(s=>'<span class="channel">'+esc(s)+'</span>').join('')
const fold=s=>s.toLowerCase().replace(/[\s‑–-]/g,'')
function menu(id,all,items){
  const el=$(id),old=el.value
  el.innerHTML='<option value="">'+all+'</option>'+[...new Set(items)].map(x=>'<option>'+esc(x)+'</option>').join('')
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
  if(r.brief)return briefMode?r.brief:r.excerpt||r.brief
  // 新采集的公告尚未人工拆分。卡面只保留不含渠道和计费说明的句子，原文留在详情。
  const sentences=(r.excerpt||'').split(/(?<=[。！？])|(?<=\.)\s+/)
  const visible=r.state?sentences.filter(s=>!/\b(?:api|pricing|price|costs?|free|paid|subscription|per million|available (?:on|via|in|through))\b|[$¥￥]|美元|人民币|每百万|套餐|价格|计费|收费|免费|付费|定价|费用|入口|开放平台|可在|网页端|客户端|可通过|接入|调用方式|AI Studio/i.test(s)):sentences
  const note=(briefMode?visible[0]:visible.join(' ').trim())||''
  if(!r.state)return note
  // 未整理的上新仅使用已有分类，不推断旗舰、轻量等定位。
  const kind=r.scope==='模型'||r.scope==='专业模型' ? (r.kind.endsWith('模型')?r.kind:r.kind+'模型') : r.kind
  if(!note)return kind
  return note.slice(0,30).includes(kind)?note:kind+' · '+note
}
function linkWarning(e){
  const links=e.links||e.sameDay||[e.url]
  const broken=links.filter(l=>data.broken?.[(l.url||l).split('#')[0]])
  return broken.length?'<span class="tag end">'+(broken.length<links.length?'部分链接失效':'原文链接失效')+'</span>':''
}
function preview(e){
  if(e.related?.length>1)return e.related.map(r=>r.title+' · '+releaseNote(r)).join('\n\n')
  if(e.related)return releaseNote(e.related[0])
  if(e.state)return releaseNote(e)
  if(title(e)!==e.title)return briefMode?'':e.title
  return releaseNote(e)||''
}
function releasePage(rows){
  $('#launches').innerHTML='<div class="caption"><b>'+rows.length+' 项上新</b><span>按最早一条相关公告的日期倒序 · 开放状态以公告当时为准</span></div>'+
    (rows.map(e=>'<button class="release" data-id="'+e.id+'"><span class="meta">'+logo(e.company,21)+e.company+mark(e)+'<time>'+e.when+'</time></span>'+
      '<strong>'+highlight(e.title)+'</strong><span class="labels">'+badge(e)+linkWarning(e)+'<span class="tag">'+esc(e.kind)+'</span></span>'+
      '<span class="blurb">'+highlight(preview(e))+'</span>'+
      '<span class="via">'+(e.links.length>1?'合并 '+e.links.length+' 条官方消息':'查看官方消息')+'　↗</span></button>').join('')||
      '<div class="empty">暂无匹配的上新记录</div>')
  $('#summary').textContent='涉及 '+new Set(rows.flatMap(e=>e.links.map(l=>l.url))).size+' 条官方消息'
}
const retired=e=>e.plan&&e.kind==='模型下线'&&e.confirmed
const planTag=e=>'<span class="tag '+(e.kind==='模型下线'?'end':e.kind.startsWith('官方')?'beta':'soon')+'">'+esc(retired(e)?'已下线':e.kind)+'</span>'
const planDates=e=>e.stamp?e.stamp+(e.end?' 至 '+e.end:''):e.window||'日期待定'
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
  const group=(caption,items)=>items.length?'<div class="listhead">'+caption+' · '+items.length+'</div>'+items.map(e=>
    '<button class="card" data-id="'+e.id+'"><span class="meta">'+logo(e.company)+e.company+tag(e)+'</span><strong>'+highlight(title(e))+'</strong><span class="sub">'+esc(e.plan?(e.window||e.status):'公告日 '+e.day)+'</span></button>').join(''):''
  const months=new Map()
  for(const e of upcoming){
    const m=e.stamp.slice(0,7)
    if(!months.has(m))months.set(m,[])
    months.get(m).push(e)
  }
  $('#left').className='list schedule'
  $('#left').innerHTML=Array.from(months,([m,items])=>'<div class="listhead">'+m.replace('-',' 年 ')+' 月　·　'+items.length+' 项</div>'+items.map(e=>
    '<button class="row appointment" data-id="'+e.id+'"><span class="when"><b>'+e.day.slice(-2)+'</b>'+(e.end?' – '+e.end.slice(8):' 周'+weekday(e.day))+'</span>'+
    '<span class="meta">'+logo(e.company)+e.company+'</span><span>'+planTag(e)+' '+highlight(e.title.replace(' · '+e.kind,''))+(e.status==='计划中'?'':' · '+esc(e.status))+'</span></button>').join('')).join('')||
    '<div class="empty">暂无匹配的已排期事件</div>'
  $('#dayTitle').innerHTML='<h2>预告与进展</h2><div class="sub">时间范围和待定消息不填入具体日期</div>'
  $('#feed').innerHTML=group('时间范围',rows.filter(e=>!e.result&&!e.stamp&&e.window))+group('日期待定',rows.filter(e=>!e.result&&!e.stamp&&!e.window))+group('已到期与变更',archive)+group('预告与预览原文',old)||'<div class="empty">暂无其他预告</div>'
  $('#summary').textContent='已排期 '+upcoming.length+' 项　·　未定日 '+rows.filter(e=>!e.result&&!e.stamp).length+' 项'
}
function planDetail(e){
  const notice=e.notice?'公告日　'+stamp(e.notice):'公告日未提供'
  const past=(e.history||[]).map(h=>'<div class="sub">'+stamp(h.at)+' 核对 · '+esc(h.model||'')+' 原定 '+esc(h.previous)+(h.end?' 至 '+h.end:'')+'</div>').join('')
  panel('<div class="meta">'+logo(e.company,22)+e.company+planTag(e)+'</div><h2>'+esc(e.title)+'</h2>'+
    '<div class="labels"><span class="tag soon">'+esc(e.status)+'</span>'+esc(planDates(e))+'</div>'+
    '<p>'+esc(e.excerpt)+'</p><div class="sub">'+notice+'<br>最近核对　'+stamp(e.verified)+' · '+zones[zone]+'</div>'+past+
    '<a class="external" target="_blank" rel="noopener noreferrer" href="'+esc(e.url)+'">查看官方日程 ↗</a>'+
    (e.result?' <a target="_blank" rel="noopener noreferrer" href="'+esc(e.result)+'">后续公告 · '+stamp(e.resultDate)+' ↗</a>':'')+
    (e.day&&!e.cancelled?' <button id="locate">在月历中查看</button>':''))
  if($('#locate'))$('#locate').onclick=()=>{$('dialog').close();mode='月历';$('.search input').value='';$('#type').value=planActive(e)?'未来日程':retired(e)?'已下线':'';navigate(e.day)}
}
function index(){
  events=data.events.map(e=>({...e,raw:e,when:stamp(e.stamp)})).sort((a,b)=>b.when.localeCompare(a.when))
  releases=data.releases.map(e=>({...e,when:stamp(e.stamp)})).sort((a,b)=>b.when.localeCompare(a.when))
  const byUrl=new Map(events.map(e=>[e.url,e]))
  for(const release of releases){
    for(const link of release.links){
      const event=byUrl.get(link.url)
      if(event)(event.related??=[]).push(release)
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
  $('#switchPlans span').textContent=schedule?'切换月历':'日程列表'
  $('#shelf').hidden=!mine
  $('#vendors').hidden=mine&&shelfTab==='管理'
  $('#type').hidden=archive||mine||page||schedule
  $('#jump').hidden=!timeline
  $('#switchView span').textContent=page?'切换月历':'上新卡片'
  $('#refine').hidden=!fresh()
  $('#launches').hidden=!page
  $('.layout').hidden=page||mine||archive
  $('#stages').innerHTML=['','可用','发布','预览','预告'].filter(v=>v!=='预告'||releases.some(r=>r.scope!=='其他动态'&&r.stage===v)).map(v=>'<button data-stage="'+v+'" aria-pressed="'+(stage===v)+'">'+(v||'全部')+'</button>').join('')
  document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',mode===b.dataset.mode))
  document.querySelectorAll('[data-v]').forEach(b=>{b.classList.toggle('active',vendor===b.dataset.v);b.setAttribute('aria-pressed',vendor===b.dataset.v)})
  $('#zone').textContent=zones[zone]+'　·　仅日期的公告保留原始日期'
  $('.arrows').hidden=list||page||schedule||mine
  if(archive){
    $('.arrows').hidden=true
    $('h1').textContent='模型生命周期'
    renderLives()
    return
  }
  if(mine){
    $('h1').textContent='关注与收藏'
    showShelf()
    return
  }
  if(schedule){
    $('h1').textContent='未来日程'
    agenda()
    return
  }
  if(page){
    $('h1').textContent='AI 上新'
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
  $('h1').textContent=list?(q?'搜索结果':'全部时间线'):y+' 年 '+m+' 月'
  if(timeline){
    menu('#jump','跳至月份',dates.map(d=>d.slice(0,7)))
    if(reset)$('#jump').value=''
  }
  const left=$('#left')
  left.className=list?'list':''
  if(list){
    left.innerHTML=(shown.map(d=>'<div class="listhead" data-month="'+d.slice(0,7)+'">'+d+'　周'+weekday(d)+'</div>'+days.get(d).map(e=>
      '<button class="row" data-id="'+e.id+'"><time>'+clock(e)+'</time><span class="meta">'+logo(e.company)+e.company+mark(e)+'</span><span>'+(e.state?badge(e)+' ':'')+highlight(title(e))+'</span></button>').join('')).join('')||'<div class="empty">暂无匹配的官方记录</div>')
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
      const desc=d+' · '+all.length+' 条 '+companies.join(' ')
      cells+='<button data-day="'+d+'" aria-label="'+desc+'" aria-pressed="'+(d===selected)+'" title="'+desc+'" class="cell '+(d===selected?'selected ':'')+(d===today()?'current ':'')+(d.startsWith(month)?'':'other')+'"><span class="inner"><span class="date"><b>'+Number(d.slice(-2))+'</b><small>'+(all.length?all.length+' 条':'')+'</small></span><span class="chips">'+chips+'</span></span></button>'
    }
    left.innerHTML='<div class="week">'+[...'一二三四五六日'].map(x=>'<span>周'+x+'</span>').join('')+'</div><div class="grid" style="grid-template-rows:repeat('+weeks+',1fr)">'+cells+'</div>'
  }
  const chosen=days.get(selected)||[]
  $('#dayTitle').innerHTML='<div class="sectionTitle"><h2>'+label(selected)+' · 周'+weekday(selected)+'</h2><span>'+chosen.length+' 条动态</span></div><div class="sub">'+selected.slice(0,4)+' 年　/　'+zones[zone]+' · 按时间倒序</div>'
  function cards(arr){
    return arr.map(e=>'<button class="card" data-id="'+e.id+'"><span class="meta">'+logo(e.company,19)+e.company+mark(e)+tag(e)+linkWarning(e)+'<time>'+clock(e)+'</time></span><strong>'+highlight(title(e))+'</strong><span class="original'+(e.related||e.state?' rich':'')+'">'+highlight(preview(e))+'</span></button>').join('')
  }
  let feed=cards(chosen)||'<div class="empty">当天暂无匹配的消息</div>'
  if(!list&&chosen.length<3){
    const prev=selected<=today()&&dates.find(d=>d<selected)
    if(prev)feed+='<div class="listhead">此前动态　'+prev+'</div>'+cards(days.get(prev))
  }
  $('#feed').innerHTML=feed
  const count=new Set(shown.flatMap(d=>days.get(d))).size
  const summary=fresh()?' 项上新　·　当前范围共 '+filtered.length+' 项':' 条记录'+(list?'':'　·　虚线表示计划日程')
  $('#summary').textContent=(list?'匹配':'本月')+' '+count+summary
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
    if(status)a.append(' · 链接失效（'+status+'）')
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
      (items.length>1?'<h3>'+esc(r.title)+'</h3>':'')+
      '<div class="labels">'+(e.state?'':badge(r))+'<span class="tag">'+esc(r.kind)+'</span></div>'+
      '<p>'+esc(r.excerpt||'官方未提供摘要，详情见原文。')+'</p>'+
      (r.channels.length||r.accessNote?'<div class="accessInfo"><div class="labels"><b>使用入口与费用</b>'+channels(r)+'</div>'+
        (r.accessNote?'<p>'+esc(r.accessNote)+'</p>':'')+'</div>':'')+
      (Object.hasOwn(weights,r.title)?'<a href="'+weights[r.title]+'" target="_blank" rel="noopener noreferrer">查看模型权重 ↗</a>':'')).join('')
    const name=items.length===1?items[0].title:title(e)
    panel('<div class="meta">'+logo(e.company,22)+e.company+tag(e)+'</div><h2>'+esc(name)+'</h2>'+content+
      '<div class="sub">'+(items.every(r=>r.stage==='预告')?'官方预告仅记录公告日，尚不能据此判断已开放。':'开放范围与价格以发布时为准，可能随地区、套餐和时间变化。')+'</div>'+
      (source?.excerpt?'<details><summary>公告摘录 · 最近核对 '+stamp(source.verified)+'</summary><p id="excerpt">'+esc(source.excerpt)+'</p></details>':'')+
      '<h3>官方来源 · '+links.length+'</h3>'+links.map(l=>'<a class="source" href="'+esc(l.url)+'" target="_blank" rel="noopener noreferrer"><div><small>'+stamp(l.stamp)+(l.stamp.length===10?' · 仅日期':' · '+zones[zone])+'</small>'+esc(l.title)+'</div>↗</a>').join('')+
      '<div class="actions"><a class="external" target="_blank" rel="noopener noreferrer" href="'+esc(primary)+'">查看官方原文 ↗</a><button id="locate">在月历中查看</button></div>')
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
   (e.zh||e.auto?'<p>'+esc(e.title)+'</p>':'')+
   '<div class="sub">'+(e.kind==='仓库创建'?'仓库创建':'官方记录')+'　'+e.when+(e.when.length===10?' · 仅日期，未采用时刻':' · '+zones[zone])+'</div>'+
   (e.excerpt?'<p id="excerpt">'+esc(e.excerpt)+'</p>':'')+
   '<div class="sub">'+esc(e.url.includes('aistudio.google.com/docs/changelog')?'Gemini API 日志':new URL(e.url).hostname)+' · 最近核对 '+stamp(e.verified)+'</div>'+
   '<a class="external" target="_blank" rel="noopener noreferrer" href="'+esc(e.url)+'">查看官方原文 ↗</a>')
  if(e.excerpt)translateExcerpt(e.excerpt)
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
  if(translator&&!/[\u4e00-\u9fa5]/.test(text)){
    const el=$('#excerpt')
    translateZh(text).then(t=>{const p=document.createElement('p');p.textContent='机译 · '+t;el.before(p)}).catch(()=>{})
  }
}
function settings(){
  if(!data)return
  panel('<h3>来源与设置</h3><label>显示时区　<select id="tz">'+Object.entries(zones).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label> <button id="translate">'+(translator?'已开启本地翻译':'开启本地翻译')+'</button><p class="sub">星历为独立整理的非官方网站，信息以厂商原文为准。每 30 分钟计划采集一次，发布可能延迟。刷新只检查网站已有更新。关注、收藏和上传的壁纸仅存于当前浏览器。各来源提供的历史范围不同，失败时保留上次结果。浏览器本地翻译可能需要下载语言包。</p>'+
  '<label>中文摘要　<select id="summaryMode"><option value="detail">详细</option><option value="brief">简洁</option></select></label>'+
  '<p class="sub">详细模式介绍用途、改进和适用人群，简洁模式只看要点。点开卡片可查看使用入口与费用。</p>'+
  (data.gemini?.error?'<p>Gemini API 日志同步异常 · '+esc(data.gemini.error)+'</p>':'')+
  names.map(n=>{
    const s=data.sources[n]
    return '<div class="source">'+logo(n,21)+'<div><a target="_blank" rel="noopener noreferrer" href="'+esc(s.link)+'">'+n+' ↗</a><small>'+s.label+' · '+(s.success?stamp(s.success):'尚未同步')+'</small>'+(s.error?'<small class="error">'+esc(s.error)+'</small>':'')+'</div>'+events.filter(e=>e.company===n).length+' 条</div>'
  }).join('')+'<h3>官方日程来源</h3>'+Object.entries(data.calendars||{}).map(([n,s])=>
    '<div class="source"><div><a href="'+esc(s.link)+'" target="_blank" rel="noopener noreferrer">'+esc(n)+' ↗</a><small>'+(s.success?stamp(s.success):'尚未同步')+'</small>'+(s.error?'<small class="error">'+esc(s.error)+'</small>':'')+'</div></div>').join(''))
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
    if(!manual&&state!=='available')return
    if(btn)btn.textContent='正在准备…'
    translator??=await Translator.create(opts)
    if(btn)btn.textContent='已开启本地翻译'
    const batch=events
    for(const r of releases){
      if(events!==batch)return
      if(!r.excerpt||/[\u4e00-\u9fa5]/.test(r.excerpt))continue
      const translated=await translateZh(r.excerpt)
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
      if(e.related||e.zh||e.auto||['Qwen','MiniMax','DeepSeek'].includes(e.company))continue
      e.auto=await translateZh(e.title)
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
  panel('<div class="year"><button id="backYear" aria-label="上一年">‹</button><strong aria-live="polite"></strong><button id="forwardYear" aria-label="下一年">›</button></div><div class="months" role="group" aria-label="选择月份"></div>')
  function showYear(){
    $('.year strong').textContent=year+' 年'
    $('#backYear').disabled=year<=1000
    $('#forwardYear').disabled=year>=9999
    $('.months').innerHTML=Array.from({length:12},(_,i)=>{
      const value=year+'-'+String(i+1).padStart(2,'0')
      return '<button data-pick="'+value+'" aria-pressed="'+(value===month)+'">'+(i+1)+' 月</button>'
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
let timer,version='',loading=false
async function load(manual=false){
  if(loading)return
  loading=true
  $('#sync').disabled=true
  clearTimeout(timer)
  try{
    const res=await fetch('./data.json',{cache:'no-cache',signal:AbortSignal.timeout(30000)})
    if(!res.ok)throw Error()
    const next=await res.json()
    const sources=[...Object.values(next.sources),next.gemini||{},...Object.values(next.calendars||{})],errors=sources.filter(s=>s.error).length
    const last=sources.map(s=>s.success).filter(Boolean).sort().at(-1)
    $('#status').innerHTML='<span class="dot '+(errors?'warn':'')+'"></span>'+(errors?errors+' 个来源异常':last?'更新于 '+stamp(last).slice(5):'等待更新')
    const v=next.generatedAt
    if(manual)notice(version===v?'已是网站最新版本':'已载入最新数据')
    if(version!==v){
      const first=!data
      version=v
      data=next;names=Object.keys(data.sources)
      if(first)$('#vendors').innerHTML=['',...names].map(n=>'<button data-v="'+n+'">'+(n?logo(n)+n:'全部厂商')+'</button>').join('')
      menu('#type','全部类型',['AI 上新','未来日程','已下线',...data.events.map(e=>e.kind)])
      const main=next.releases.filter(r=>r.scope==='模型'||r.scope==='独立工具')
      menu('#usage','主要上新',[...main.map(e=>e.kind),'专业模型'])
      menu('#access','全部渠道',next.releases.filter(r=>r.scope!=='其他动态').flatMap(e=>e.channels))
      index()
      checkUpdates()
      if(first&&mode==='月历'&&events.length&&!calendarData().some(e=>e.day.startsWith(month)))navigate(events[0].day)
      else render()
    }
    if('Translator'in window&&!events.some(e=>e.auto)&&!events.some(e=>e.tried)){if(events[0])events[0].tried=true;enableTranslation(false)}
    timer=setTimeout(load,15*60*1000)
  }catch{
    $('#status').textContent=data?'更新失败 · 保留旧数据':'数据未加载'
    if(!data)$('#left').innerHTML='<p role="alert">暂时无法读取日历，请检查网络后点击右上角刷新。</p>'
    if(manual)notice('刷新失败，请稍后重试')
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
  return '<button class="follow" data-watch="'+esc(k)+'" aria-pressed="'+active+'">'+(active?'✓ 已关注 ':'＋ 关注 ')+esc(term||company)+'</button>'
}
function bookmark(e){
  return '<button class="bookmark" data-save="'+esc(favoriteKey(target(e)))+'" aria-pressed="'+savedItem(e)+'">'+(savedItem(e)?'★ 已收藏':'☆ 收藏')+'</button>'
}
function mark(e){
  return savedItem(e)?'<span class="gold" aria-label="已收藏">★</span>':''
}
function personal(e){
  const items=e.state?[e]:e.related||[]
  $('#panel .meta').insertAdjacentHTML('afterend','<div class="personal">'+bookmark(e)+watchButton(e.company)+
    items.map(r=>watchButton(r.company,watchTitle(r))).join('')+'</div>')
}
function following(e){
  if(watching.has(watchKey(e.company)))return true
  const fields=[e.title,e.zh,e.excerpt,e.model,...(e.related||[]).map(r=>r.title),...(e.lives||[]).map(m=>m.name)].filter(Boolean).map(fold)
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
  const toolbar='<div class="shelfBar">'+['动态','收藏','管理'].map((t,i)=>'<button data-tab="'+t+'" aria-pressed="'+(shelfTab===t)+'">'+['关注动态','我的收藏','管理关注'][i]+'</button>').join('')+'</div>'
  const options=manage?'<div class="subscriptions"><h3>关注厂商</h3><div class="personal">'+names.map(n=>watchButton(n)).join('')+'</div>'+
    '<h3>型号与关键词</h3><form id="topicForm"><input type="text" aria-label="关注关键词" maxlength="60" placeholder="例如 Claude Opus 或 Gemini" required><button>添加关注</button></form>'+
    '<div class="personal">'+topics.map(k=>watchButton(k.split('|')[0],k.slice(k.indexOf('|')+1))).join('')+'</div><p class="sub">在详情中关注型号，或添加关键词追踪整个系列。点击已关注的项目即可取消。</p></div>':''
  const feed=manage?'':list.map(e=>'<div class="savedRow"><button class="card" data-id="'+e.id+'"><span class="meta">'+logo(e.company)+e.company+tag(e)+'<time>'+esc(e.when||'日期待定')+'</time></span><strong>'+highlight(title(e))+'</strong><span class="original rich">'+highlight(preview(e))+'</span></button>'+(favorites?bookmark(e):'')+'</div>').join('')
  $('#shelf').innerHTML=toolbar+(manage?options:feed||'<div class="empty">'+(entries.length?'暂无匹配结果':favorites?'打开任意消息，点「☆ 收藏」就能留在这里。':'在消息详情里关注型号，或到「管理关注」选择厂商和关键词。')+'</div>')
  $('#summary').textContent=manage?'已关注 '+watching.size+' 项':list.length+' 条'+(favorites?'收藏':'相关动态')
  if(manage)$('#topicForm').onsubmit=ev=>{
    ev.preventDefault()
    const input=$('#topicForm input'),term=input.value.trim()
    if(!fold(term)||term.includes('|')){notice('请输入有效关键词，请勿使用竖线');return}
    if(!topics.some(k=>k[0]==='|'&&fold(k.slice(1))===fold(term)))togglePersonal(watching,watchKey('',term))
    else notice('已关注该关键词')
  }
}
function togglePersonal(set,k){
  const active=set.has(k)
  if(active)set.delete(k)
  else set.add(k)
  try{localStorage.setItem(set===saved?'stars':'watching',JSON.stringify([...set]))}
  catch{if(active)set.add(k);else set.delete(k);notice('保存失败，请检查浏览器存储空间');return}
  if(set===saved&&!active)notice('已添加到「关注与收藏 · 我的收藏」')
  if(set===watching&&!active)notice('已添加到「关注与收藏 · 关注动态」')
  refreshPersonalButtons()
  updateBadge()
  render()
}
function refreshPersonalButtons(){
  for(const b of document.querySelectorAll('#panel .personal button')){
    const k=b.dataset.watch
    const active=k?watching.has(k):saved.has(b.dataset.save)
    b.setAttribute('aria-pressed',String(active))
    b.textContent=k?(active?'✓ 已关注 ':'＋ 关注 ')+(k.slice(k.indexOf('|')+1)||k.split('|')[0]):(active?'★ 已收藏':'☆ 收藏')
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
  $('#walls').innerHTML=wallNames.map((name,i)=>i&&name?'<button data-wall="'+i+'" title="'+esc(name)+'" aria-label="'+esc(name)+'">'+
    (i<=builtin?'<img loading="lazy" alt="" src="./walls/thumb/'+i+'.webp">'+(movingWall(i)?'<span>▶ 动态</span>':''):
    (movingWall(i)?'<video muted playsinline preload="metadata" src="'+wallUrl(i)+'#t=0.2"></video><span>▶ 动态</span>':'<img loading="lazy" alt="" src="'+wallUrl(i)+'">'))+'</button>':'').join('')
  $('#uploadWall').disabled=!wallDB
  $('#wallHint').textContent=wallDB?'图片和视频仅保存在此浏览器，自动加入随机壁纸。':'浏览器存储暂不可用，仍可使用内置壁纸。'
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
    notice('壁纸加载失败，已切换为备用背景')
    showWall(i===5?0:5)
  }
  holder.append(media)
  media.src=wallUrl(i)
  syncVideo()
}
function updateWallControls(){
  if(!$('#walls'))return
  $('#wallName').textContent=wallNames[wallId]||'纯色背景'
  $('#wallPause').hidden=!movingWall(wallId)
  $('#removeWall').hidden=!customWalls.has(wallId)
  $('#wallPause').textContent=manualPause?'播放':'暂停'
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
  panel('<h3>壁纸与外观</h3><div class="wallBar"><b id="wallName"></b><button id="wallPause"></button><button id="shuffle">换一张</button></div>'+
    '<div id="walls"></div><div class="wallBar"><button id="uploadWall">＋ 添加壁纸</button><button id="removeWall" hidden>移除当前壁纸</button></div>'+
    '<input id="wallFile" hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm" multiple><div class="sub" role="status" id="wallHint"></div>'+
    '<label class="wallBar">打开网页时<select id="wallMode"><option value="random">随机静态壁纸</option><option value="all">随机全部壁纸</option><option value="fixed">固定当前</option><option value="off">纯色背景</option></select></label>'+
    '<label class="wallBar">面板浓度<input type="range" min="44" max="94" value="'+(Number(localStorage.glass)||64)+'"><output id="opacity"></output></label>'+
    '<div class="sub">点缩略图可预览。选择「固定当前」可在下次打开时保留。</div>')
  glass(localStorage.glass)
  wallGallery()
  $('#uploadWall').onclick=()=>$('#wallFile').click()
  $('#wallFile').onchange=async ev=>{
    const input=ev.target,button=$('#uploadWall'),hint=$('#wallHint')
    const files=Array.from(input.files)
    if(!files.length)return
    button.disabled=true
    hint.textContent='正在读取壁纸…'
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
    hint.textContent='已添加 '+added+' 张'+(added<files.length?'，另有 '+(files.length-added)+' 个文件未添加，请检查格式或存储空间。':'。选择「固定当前」可在下次打开时保留。')
  }
  $('#removeWall').onclick=async()=>{
    const id=wallId
    if(!customWalls.has(id)||!confirm('从壁纸库移除「'+wallNames[id]+'」？电脑上的原文件会保留。'))return
    try{await saveWall(null,id)}catch{$('#wallHint').textContent='无法移除，请检查浏览器存储。';return}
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
initFeatures()
loadWalls()
load()
