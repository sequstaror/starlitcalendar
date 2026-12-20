"""官方日程与新闻分开存储。日期不能用发现时间替代。"""
import html
import json
import re
import urllib.request
from datetime import datetime
from urllib.parse import urlsplit

from sources import plain

PAGES = {
    "OpenAI API": ("OpenAI", "https://developers.openai.com/api/docs/deprecations"),
    "Gemini 退役": ("Google", "https://ai.google.dev/gemini-api/docs/deprecations"),
    "Claude API": ("Anthropic", "https://platform.claude.com/docs/en/about-claude/model-deprecations"),
    "NVIDIA GTC": ("NVIDIA", "https://www.nvidia.com/gtc/faq/"),
    "NVIDIA CES": ("NVIDIA", "https://www.nvidia.com/en-us/events/ces/")
}

def day(text):
    for fmt in ("%b %d, %Y","%B %d, %Y","%Y-%m-%d","%Y年%m月%d日"):
        try:
            return datetime.strptime(text,fmt).date().isoformat()
        except ValueError:
            pass
    return ""

def parse(name, page):
    company,url=PAGES[name]
    page=re.sub(r"<(script|style).*?</\1>|<!--.*?-->","",page,flags=re.S|re.I)
    base=dict(company=company,url=url)
    if name.startswith("NVIDIA"):
        text=plain(page)
        if name=="NVIDIA GTC":
            m=re.search(r"GTC will take place from (\w+) (\d+)[–-](\d+), (\d{4})",text)
            if m:
                month,start,end,year=m.groups()
                keynote=re.search(r"Keynote: \w+, (\w+ \d+)",text)
                if keynote:
                    yield dict(base,key=year+" keynote",title="GTC "+year+" 主题演讲",kind="官方发布会",
                               stamp=day(keynote[1]+", "+year),excerpt="美国圣何塞当地日期，具体发布内容以官方演讲为准。")
        else:
            m=re.search(r"NVIDIA at CES (\d{4}) (\w+) (\d+)[–-](\d+) \| Las Vegas",text)
            if m:
                year,month,start,end=m.groups()
        if m:
            yield dict(base,key=year,title=name+" "+year,kind="官方活动",stamp=day(f"{month} {start}, {year}"),
                       end=day(f"{month} {end}, {year}"),excerpt="按美国当地日期展示。活动日程不代表具体型号的上线承诺。")
        return
    if company=="Google":
        page=html.unescape(page)
    # 各厂商将已停用型号与计划下线的型号放在不同的表或章节。
    found={}
    for match in re.finditer(r"<table\b[^>]*>(.*?)</table>",page,re.S):
        rows=re.findall(r"<tr\b[^>]*>(.*?)</tr>",match[1],re.S)
        if not rows:
            continue
        def fields(row):
            return [plain(c).strip("‘\x60") for c in re.findall(r"<t[dh]\b[^>]*>(.*?)</t[dh]>",row,re.S)]
        headers=fields(rows[0])
        before=page[max(0,match.start()-2400):match.start()]
        for row in rows[1:]:
            cells=fields(row)
            model=notice=released=replacement=""
            confirmed=redirect=False
            kind="模型下线"
            if company=="OpenAI":
                if headers[:2]==["Shutdown date","Affected model or feature"] and len(cells)==4:
                    target,model,replacement,notice=cells
                    model=model.split(" Historical price")[0].split(" (including")[0]
                    # 旧表也列出 API 路径、控制台功能和训练服务，只取型号。
                    if not re.fullmatch(r"[\w.-]+(?:\s*,\s*[\w.-]+)*(?: \((?:base GPT|Codex) models\))?",model):
                        continue
                    confirmed=True
                elif headers[:1]==["Shutdown date"] and len(cells)==5 and cells[2] in ("Deprecated","Shutdown"):
                    target,model,status,replacement,notice=cells
                    confirmed=status=="Shutdown"
                    if headers[1]!="Affected model":
                        kind="API 变更"
                else:
                    continue
            elif company=="Google":
                if headers[:3]!=["Model","Release date","Shutdown date"] or len(cells)!=4:
                    continue
                model,released,target,replacement=cells
                if not re.fullmatch(r"[\w.-]+",model):
                    continue
                confirmed=bool(re.search(r"### Deprecated models(?:\s+\{#[^}]*\})?\s*$",before))
                redirect=confirmed and bool(re.search(r"\broute[s]?\b",replacement))
                replacement=replacement.split(" (")[0].replace(chr(96),"").strip()
                if replacement=="None":
                    replacement=""
            elif headers[:2]==["API model name","Current state"] and len(cells)==4:
                model,status,notice,target=cells
                if status not in ("Deprecated","Retired"):
                    continue
                confirmed=status=="Retired"
            elif headers[:2]==["Retirement date","Deprecated model"] and len(cells)==3:
                target,model,replacement=cells
                section=plain(before.rsplit("<h3",1)[-1])
                if model in found:
                    found[model]["replacement"]=replacement
                    continue
                if not re.search(r"\b(?:was|were) retired\b",section):
                    continue
                date=re.search(r"(\d{4}-\d\d-\d\d):",section)
                notice=date[1] if date else ""
                confirmed=True
            else:
                continue
            when=day(target)
            if not when and target!="To be announced":
                continue
            found[model]=dict(base,key=model,stamp=when,notice=day(notice),kind=kind,
                title=model,excerpt=model,confirmed=confirmed,released=day(released),
                replacement=replacement,redirect=redirect,tentative=not confirmed and company!="OpenAI")
    yield from found.values()

def fetch(name):
    _,url=PAGES[name]
    req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0 AI-Calendar/1.0"})
    with urllib.request.urlopen(req,timeout=16) as r:
        if urlsplit(r.url).scheme!="https" or urlsplit(r.url).netloc not in (urlsplit(url).netloc,"aistudio.google.com"):
            raise ValueError("官方日程地址异常")
        rows=list(parse(name,r.read(6000000).decode("utf8")))
    if not rows or any(not x["stamp"] and x["kind"].startswith("官方") for x in rows):
        raise ValueError("未识别到有效日程，保留上次数据")
    return rows

DATE=r"(?:[A-Za-z]{3,9} \d{1,2}, \d{4}|\d{4}-\d\d-\d\d|\d{4}年\d{1,2}月\d{1,2}日)"
FUTURE=r"(?:will (?:be (?:released|available)|launch|roll out|start rolling out)|launching|coming (?:soon|to|on)|scheduled for|effective |available starting |postponed to|rescheduled to|即将|将于|定于|推迟至|延期至|调整至|将推出|将上线|计划于|预计于?)"

def announcement(e):
    text=e["title"]+"。"+e["excerpt"]
    m=re.search(FUTURE,text,re.I)
    if not m:
        return
    tail=text[m.end():]
    tail=re.split(r"[。!?\n]|\.\s",tail,1)[0][:90]
    exact=re.search(DATE,tail)
    period=re.search(r"\b(?:Q[1-4] |early |late |mid[- ]|[A-Za-z]+ )?20\d\d\b|20\d\d年(?:\d{1,2}月|第[一二三四]季度|上半年|下半年)?|next month|coming weeks|下个月|未来几周",tail,re.I)
    when=day(exact[0]) if exact else ""
    if exact and not when:
        return
    window=""
    if not when and period:
        window=period[0]
        y=re.search(r"20\d\d",window)
        if y and not re.match(r"(?:Q[1-4]|early|late|mid|January|February|March|April|May|June|July|August|September|October|November|December|20\d\d)",window,re.I):
            window=y[0]
    if not when and not window and not re.search(FUTURE,e["title"],re.I):
        return
    if when and when<e["stamp"][:10]:
        return
    kind="分批开放" if re.search("roll(ing)? out|分批",text,re.I) else "预计上线"
    if re.search(r"pricing changes|定价调整|API changes",text,re.I):
        kind="API 变更"
    if re.search(r"keynote|conference|大会|发布会",e["title"],re.I):
        kind="官方发布会"
    if re.search(r"into orbit|发射入轨",text,re.I):
        kind="官方计划"
    topic=re.split(FUTURE,e["title"],maxsplit=1,flags=re.I)[0].strip(" ：:-")
    return dict(topic=topic,key=e["url"],url=e["url"],company=e["company"],title=e.get("zh") or e["title"],
                excerpt=e["excerpt"],kind=kind,notice=e["stamp"],stamp=when,window=window)

def save(db,source,rows,now):
    for row in rows:
        item=row["key"]
        old=db.execute("SELECT body FROM plans WHERE source=? AND item=?",(source,item)).fetchone()
        if old:
            before=json.loads(old[0])
            prior=before.get("history",[])
            if (before["stamp"],before.get("end"),before.get("window"))!=(row["stamp"],row.get("end"),row.get("window")):
                prior.append(dict(previous=before["stamp"] or before.get("window") or "日期待定",end=before.get("end"),at=now))
            row["history"]=prior
        elif not row.get("confirmed") and row["stamp"] and (row.get("end") or row["stamp"] or "")<now[:10]:
            continue
        db.execute("INSERT OR REPLACE INTO plans VALUES (?,?,?,?)",(source,item,json.dumps(row,ensure_ascii=False),now))

def resolve(plan,events):
    # 只用同一公告或明确匹配完整名称的后续公告确认结果。
    for e in events:
        if e["company"]!=plan["company"] or e["stamp"]<plan["notice"]:
            continue
        same=e["url"]==plan["url"]
        title=e["title"]
        if not same:
            subject=plan.get("topic","")
            if len(subject)<4 or not title.casefold().startswith(subject.casefold()):
                continue
            title=title[len(subject):].strip(" ：:-")
        prefix=r".*?" if same else ""
        if re.match(prefix+r"(?:(?:is |has been )?cancel(?:ed|led)|已取消|取消发布)",title,re.I):
            plan.update(cancelled=True,status="已取消")
        elif re.match(prefix+r"(?:is now available\b|now generally available\b|正式上线|已正式开放)",title,re.I):
            plan.update(confirmed=True,status="已开放")
        else:
            continue
        plan.update(result=e["url"],resultDate=e["stamp"])
        return

def snapshot(db,now,events=()):
    groups={}
    for source,body,verified in db.execute("SELECT source,body,verified FROM plans"):
        p=json.loads(body)
        p.update(verified=verified,plan=True,source=source)
        if "confirmed" not in p:
            groups[source,p["key"]]=p
            continue
        key=(source,p["kind"],p["stamp"],p["notice"],p["confirmed"],p.get("tentative"))
        if key not in groups:
            groups[key]=dict(p,models=[],items=[],history=[])
        group=groups[key]
        group["models"].append(p["title"])
        group["items"].append({k:p.get(k) for k in ("title","released","replacement","redirect","history")})
        group["history"].extend(dict(change,model=p["title"]) for change in p.get("history",[]))
    for p in groups.values():
        if "models" in p:
            names=p["models"]
            p["title"]=names[0].split(" ,")[0]+(f" 等 {len(names)} 组" if len(names)>1 else "")+" · "+p["kind"]
            p["excerpt"]="仅限公告所列 API 范围。"+"、".join(names)
        if p["source"] not in PAGES:
            resolve(p,events)
        if p.get("result"):
            continue
        if p.get("confirmed"):
            p["status"]="已下线" if p["kind"]=="模型下线" else "已停止"
        elif not p["stamp"]:
            p["status"]="时间范围" if p.get("window") else "日期待定"
        elif (p.get("end") or p["stamp"])<now:
            p["status"]="等待确认"
        elif p.get("history"):
            p["status"]="日期变更"
        else:
            p["status"]="暂定" if p.get("tentative") else "计划中"
    return list(groups.values())
