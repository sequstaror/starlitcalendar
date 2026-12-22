// Internal filters, bookmarks and source IDs use the same keys in both languages.
let english = localStorage.language ? localStorage.language === 'en' : !/^zh\b/i.test(navigator.language||"zh")
const L = (zh,en) => english ? en : zh
const labels = {
  '作者与赞助':'Creator & support','哔哩哔哩':'Bilibili','按月赞助':'Monthly support',
  '赞美伟大的开源精神，但我的生活还要继续，希望您能赞助我，以支持我未来不断产出内容，感激不尽！':'Long live open source! I still have bills to pay, though. If you’d like to help me keep creating, I’d be grateful for your support!',
  '如果您有建议或想法，欢迎发邮件给我':'Email me your ideas or feedback',
  '关于星历':'About','免责声明':'Disclaimer','隐私说明':'Privacy',
  'MiniMax 内部模型（MIM）开启小范围内测':'Limited beta for the MiniMax Internal Model (MIM)',
  '美国超级智能基础设施的地面建设与太空计划':'US superintelligence infrastructure on Earth and in space',
  '更新接口 /chat/completions JSON 输出':'JSON output for the /chat/completions endpoint.',
  'Claude Opus 5.5 在 Claude Platform 和主要云平台开放。':'Claude Opus 5.5 is available on Claude Platform and major clouds.',
  'Claude Opus 4.6 改进了编程、任务规划和大型代码库处理能力。':'Claude Opus 4.6 improves coding, task planning and work on large codebases.',
  '开发者博客介绍 Google Antigravity 的跨平台公开预览。':'The developer blog describes the cross-platform public preview of Google Antigravity.',
  'Google 发布 Gemini 3，并推出智能体开发平台 Google Antigravity。':'Google released Gemini 3 and introduced Google Antigravity, an agent development platform.',
  '星历':'Starlit Calendar','AI 发布日历':'AI Releases','星历 · AI 发布日历':'Starlit Calendar · AI Releases',
  '搜索模型、厂商、日期…':'Search models, companies, dates…','空格组合搜索，例如 谷歌 2026年12月 视频生成':'Combine terms, e.g. Google 2026-12 video generation',
  '搜索模型、厂商、日期或消息':'Search models, companies, dates or news',
  '新消息':'Notifications','关注与收藏':'Following & saved','沉浸壁纸 · 点击画面或按 Esc 退出':'Wallpaper mode · Click or press Esc to exit',
  '沉浸壁纸':'Wallpaper mode','壁纸与外观':'Appearance','查看数据来源和同步状态':'Sources and sync status',
  '读取中':'Loading…','检查网站更新':'Check for updates','立即同步':'Sync now','来源与设置':'Sources & settings',
  '上个月':'Previous month','选择年月':'Choose month and year','下个月':'Next month','今天':'Today','时间线跳转月份':'Jump to month',
  '月历':'Calendar','时间线':'Timeline','AI 上新':'AI Releases','生命周期':'Lifecycle','未来日程':'Upcoming',
  '消息类型':'Event type','按厂商筛选':'Filter by company','日程列表':'Agenda','公告阶段':'Release stage','切换月历':'Calendar view',
  '上新用途':'Release category','使用渠道':'Access channel','退出沉浸壁纸':'Exit wallpaper mode','关闭':'Close',
  '全部类型':'All types','全部厂商':'All companies','专业模型':'Specialized models','主要上新':'Main releases','全部渠道':'All channels',
  '北京时间':'Beijing time','本地时间':'Local time','跳至月份':'Jump to month','全部':'All','可用':'Available','发布':'Released','预览':'Preview','预告':'Announced',
  '仅日期':'Date only','产品更新':'Product update','仓库创建':'Repository created','动态':'News','开发':'Development','技术':'Technology','更新日志':'Changelog','模型发布':'Model release','研究':'Research','预告 / 预览':'Announcement / preview',
  '临时服务已结束':'Service ended','公开预览':'Public preview','内测申请已结束':'Applications closed','分批开放':'Rolling out','官方发布':'Released','官方预告':'Announced','已公告弃用':'Deprecated','已开放':'Available','测试版':'Beta','开放计划':'Access program','限量开放':'Limited access','限量预览':'Limited preview',
  'AI 应用':'AI app','云平台':'Cloud','图像':'Image','基础设施':'Infrastructure','多模态':'Multimodal','开发工具':'Developer tools','智能体':'Agent','编程':'Coding','视频':'Video','语言模型':'Language model','音频':'Audio',
  'Google 搜索':'Google Search','定向内测':'Private beta','客户端':'App','开放权重':'Open weights','开源':'Open source','本地部署':'Self-hosted','模型下载':'Download','申请访问':'By request','网页端':'Web',
  'API 变更':'API change','官方发布会':'Keynote','官方活动':'Event','官方计划':'Official plan','模型下线':'Model retirement','预计上线':'Expected launch',
  '已下线':'Retired','日期待定':'Date TBD','时间范围':'Time window','暂定':'Tentative','计划中':'Scheduled','已取消':'Cancelled','等待确认':'Awaiting confirmation',
  '官方新闻':'Official news','新闻中心':'Newsroom','Grok 新闻与产品动态':'Grok news and updates','Google AI 博客':'Google AI Blog','Microsoft Foundry 博客':'Microsoft Foundry Blog','机器学习研究':'Machine Learning Research','API 更新日志':'API changelog','Hugging Face 模型仓库创建':'Hugging Face repositories','模型发布日志':'Model release notes','官方博客':'Official blog','新闻稿 · AI 相关':'AI press releases','Gemini 退役':'Gemini retirements',
  '日程更新':'Schedule update','历史补录':'Added to archive','新公告':'New announcement','此前未读':'Earlier','已关注':'Following',
  '已有记录':'Recorded','版本更新':'Update','预览与测试':'Preview & testing','发布公告':'Release announced','相关公告':'Related announcement','计划下线':'Retiring','下线日期待定':'Retirement date TBD','首次发布':'First release','下线公告':'Retirement notice','发现日期变更':'Date changed',
  '星夜琴声':'Starry nocturne','回旋':'Rondo','月光奏鸣曲':'Moonlight sonata','白夜':'White night','海上暮色':'Ocean twilight','序曲':'Overture','金色大厅':'Golden hall','弦与键':'Strings & keys','华尔兹':'Waltz','小提琴协奏曲':'Violin concerto','独奏':'Solo','终章':'Finale','星际气闸':'Airlock','光影 · 夜晚':'Light & shadow · Night','光影 · 白昼':'Light & shadow · Day','纯色背景':'Solid background',
  'Search Live 视觉回复':'Search Live visual responses','Foundry 托管智能体':'Foundry hosted agents','Microsoft Foundry 插件':'Microsoft Foundry plugin','Gemini API 对话中途指令':'Gemini API mid-conversation instructions',
  'ChatGPT for Healthcare 电脑操作':'ChatGPT for Healthcare computer use','OpenAI 模型接入 Google Cloud':'OpenAI models on Google Cloud','OpenAI 模型将接入 Google Cloud':'OpenAI models coming to Google Cloud',
  '发布全家桶应用 API':'DeepSeek app API suite','开放自研搜索 API':'DeepSeek Search API','GTC 2027 主题演讲':'GTC 2027 keynote','Gemini 4 提示缓存与计费规则调整':'Gemini 4 prompt caching and billing changes',
  'API 接口更新':'API update','API 上线硬盘缓存技术':'Disk caching for the API','deepseek-coder & deepseek-chat 升级为 DeepSeek V2.5 模型':'deepseek-coder and deepseek-chat upgraded to DeepSeek V2.5',
  'DeepSeek API 创新采用硬盘缓存，价格再降一个数量级':'DeepSeek introduced disk caching to reduce API costs.',
  '官方模型仓库的创建记录，不能据此判断首次公开时间。':'Repository creation date. The first public release date may differ.',
  '按美国当地日期展示。活动日程不代表具体型号的上线承诺。':'US local dates. An event does not confirm a specific model launch.',
  '美国圣何塞当地日期，具体发布内容以官方演讲为准。':'Local date in San Jose, California. See the keynote for confirmed announcements.',
  '本次采集失败，保留历史记录':'Sync failed. Previous records retained.'
}
function tr(key){
  return english && Object.hasOwn(labels,key) ? labels[key] : key
}
function enTitle(text){
  if(!english||!text)return text
  return tr(text).replace(/ 更新$/,' update').replace(/ 发布$/,' release').replace(/ 等 (\d+) 组/,' ($1 groups)').replace(/ · (模型下线|API 变更)$/,(all,k)=>' · '+tr(k))
}
const isChinese = text => /[\u3400-\u9fff]/.test(text)
function sourceText(text){
  if(!english||!text)return text
  const result=tr(text)
  return isChinese(result)?'Original (Chinese) · '+result:result
}
function planSummary(e){
  if(english && e.models?.length)return 'Applies only to the listed API. '+e.models.join(', ')
  return sourceText(e.excerpt)
}
function englishRelease(r){
  const entry=Object.hasOwn(releaseEN,r.title)&&releaseEN[r.title]
  if(!entry)return
  r.excerpt=entry[0]
  r.brief=r.excerpt.split(/(?<=\.) (?=[A-Z])/)[0]
  r.accessNote=entry[1]
}
const monthName=(i,format='short')=>new Intl.DateTimeFormat('en',{month:format,timeZone:'UTC'}).format(Date.UTC(2020,i,1))
const monthText=(y,m)=>L(y+' 年 '+m+' 月',monthName(m-1,'long')+' '+y)
const quantity=(n,noun)=>n+' '+noun+(n===1?'':'s')
const weekdayEN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
function setupLanguage(){
  const button=$('#language')
  const bindings=[]
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
  while(walker.nextNode()){
    const node=walker.currentNode,key=node.nodeValue.trim()
    if(Object.hasOwn(labels,key))bindings.push(()=>node.nodeValue=tr(key))
  }
  for(const el of document.querySelectorAll('[aria-label],[title],[placeholder]')){
    for(const attr of ['aria-label','title','placeholder']){
      const key=el.getAttribute(attr)
      if(key)bindings.push(()=>el.setAttribute(attr,tr(key)))
    }
  }
  function refresh(){
    document.documentElement.lang=L('zh-CN','en')
    document.title=tr('星历 · AI 发布日历')
    document.querySelector('meta[name="description"]')?.setAttribute('content',L('星历汇总 AI 厂商官方动态，按日期查看模型发布、产品更新、未来日程与下线记录。','Track AI model launches, product updates, events and retirements with links to official announcements.'))
    for(const bind of bindings)bind()
    button.textContent=L('EN','中文')
    button.lang=L('en','zh-CN')
    button.title=L('Switch to English','切换至中文')
    button.setAttribute('aria-label',button.title)
  }
  refresh()
  button.onclick=()=>{
    english=!english
    localStorage.language=L('zh','en')
    refresh()
    if(data){
      populateFilters()
      index()
      updateBadge()
      render()
      if(!english&&'Translator' in window)enableTranslation(false)
    }
  }
}
