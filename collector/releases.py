import html
import json
import re
import urllib.request
from sources import is_access_program, program_model
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

CATALOG = json.loads(Path(__file__).with_name("catalog.json").read_text("utf8"))
GEMINI = "https://aistudio.google.com/docs/changelog"

def gemini_notes(page):
    blocks = re.split(r"(?m)^## [A-Za-z]+ \d+, \d{4} \{#(\d{1,2}-\d{1,2}-\d{4})\}", html.unescape(page))
    for anchor, section in zip(blocks[1::2], blocks[2::2]):
        entries,notes = [],[]
        for part in re.split(r"(?m)^\*\s+\*\*", section)[1:]:
            match = re.match(r"((?:Gemini|Genie|Lyria) [^(*\n]+?) \(\x60([\w.-]+)\x60\)[^*\n]*\*\*:\s*Released\b",part)
            if not match:
                match=re.match(r"[^\n*]+\*\*:\s*Released\s+\[([^\]]+)\]\(/docs/models/[^)]+\)\s+\(\x60([\w.-]+)\x60\)",part)
            if match:
                entries.append(match[1]+" ("+match[2]+")")
                body=re.sub(r"\[([^\]]+)\]\([^)]+\)",r"\1",part[match.end():].split("\n\n")[0])
                text=" ".join(body.replace(chr(96),"").split())
                if text.startswith(entries[-1]):
                    text=text[len(entries[-1]):].strip()
                notes.append(entries[-1]+" · "+(text[:500]+"…" if len(text)>500 else text))
        day = datetime.strptime(anchor,"%m-%d-%Y").date().isoformat()
        upcoming = re.search(r"\*\s+\*\*(Upcoming [^*]+?\(effective\s+[^)]+\))\*\*:\s*([^\n]+)",section)
        if upcoming and not entries:
            yield "Google",day," ".join(upcoming[1].split()),GEMINI+"#"+anchor," ".join(upcoming[2].split()),"预告 / 预览"
        if entries:
            yield "Google",day," / ".join(entries),GEMINI+"#"+anchor,"\n".join(notes),"模型发布"

def fetch_gemini():
    req=urllib.request.Request(GEMINI,headers={"User-Agent":"Mozilla/5.0 AI-Calendar/1.0"})
    with urllib.request.urlopen(req,timeout=16) as r:
        if urlsplit(r.url).netloc!="aistudio.google.com" or not r.url.startswith("https://"):
            raise ValueError("非预期日志地址")
        rows=list(gemini_notes(r.read(6000000).decode("utf8")))
    if not rows:
        raise ValueError("未识别到 Gemini 发布日志")
    return rows

def category(name):
    for pattern,kind in [
        ("compute at rack scale","基础设施"),("image|nano banana|图片|图像","图像"),
        ("transcribe|voice|speech|music|tts|音频|语音","音频"),
        ("hailuo|t2v|i2v|video|视频|^MiniMax H3$","视频"),
        ("vision|live|omni|multimodal|多模态|VL-","多模态"),
        ("code|coding|antigravity|编程","编程"),
        ("agent|智能体","智能体"),(r"\bAPI\b|plugin|插件","开发工具"),
        ("gpt|gemini|grok|claude|qwen|deepseek|MiniMax M|llm|文本","语言模型")
    ]:
        if re.search(pattern,name,re.I):
            return kind
    return "AI 应用"

def picks(e):
    company,title,body=e["company"],e["title"],e["excerpt"]
    if e["kind"]=="仓库创建" or re.search(r"停止服务|下线|弃用|deprecat|retir(?:e|ing)|discontinu|bug fix|安全修复|小版本修复",title,re.I):
        return
    catalog=CATALOG.get(company,{})
    curated=catalog.get(e["url"].rstrip("/")) or catalog.get(title) or catalog.get(title.replace("‑","-"))
    if curated:
        yield from curated
        return
    if e["kind"] in ("研究","技术"):
        return
    if e["url"].startswith(GEMINI+"#"):
        if e["kind"] not in ("模型发布","开发"):
            return
        for entry in title.split(" / "):
            name,_,model=entry.removesuffix(")").rpartition(" (")
            if model in catalog:
                yield from catalog[model]
            else:
                note=next((line for line in body.splitlines() if "("+model+")" in line),body)
                yield name or entry,category(name or entry),"官方发布","API",note
        return
    if re.search("Claude Conjectures",title,re.I):
        return
    if e["kind"]=="模型发布" and re.match(r"^(Introducing|Announcing|Meet) ",title,re.I):
        models=re.split(r",? and |, | / ",title.split(" ",1)[1])
        if len(models)>1 and all(re.fullmatch(r"(?:Claude |Gemini |GPT[-‑]|Grok |Qwen)[\w.‑ -]+",m) for m in models):
            for model in models:
                yield model,category(model),"官方发布","",body
            return
    if company=="OpenAI" and is_access_program(title,body):
        yield title.removeprefix("Introducing "),"开放计划","开放范围待核实","",body
        first=program_model(body)
        if first:
            yield first[1],"语言模型","开放范围待核实","",body
        return
    if company=="MiniMax" and e["kind"]=="模型发布":
        names=title.split(" / ")
        if re.fullmatch(r"MiniMax[- ]M[\d.]+",title) and re.search(re.escape(title[8:])+r"-highspeed\b",body,re.I):
            names.append(title+"-highspeed")
        for name in names:
            channel="开源" if "开源" in body else "API" if "API" in body else ""
            state="开放范围待核实" if re.search("internal|内部",name,re.I) else "测试版" if "Beta" in name else "已开放" if "立即体验" in body else "官方发布"
            yield name,category(name),state,channel,body
        return
    if company=="DeepSeek" and e["kind"] in ("更新日志","模型发布"):
        if title in ("deepseek-chat","deepseek-reasoner","deepseek-coder"):
            m=re.search(r"升级为 (DeepSeek-[\w.-]+)",body)
            if not m:
                return
            title=m[1]
        elif not re.search(r"^DeepSeek-[VR]\d|^(发布|开放).*API",title):
            return
        channels=[c for c in ("网页端","APP","API") if c in body or c in title]
        state="公开预览" if "公测" in body or "实验性质" in body else "已开放" if re.search("上线|同步变更|开放给开发者|升级为",body) else "官方发布"
        yield title,category(title),state,"·".join(channels),body
        return
    if company=="xAI":
        m=re.match(r"^(?:Introducing |Announcing |Open Release of )?(Grok(?:[- ](?:Voice |Code Fast )?\d[\d.]*(?: Fast| Beta| Vision Preview)?)?)(?: (?:on|in) (.+)| Beta Release| Release| — .*|$)",title)
        if m and not (m[1]=="Grok" and m[2]):
            name=m[1]
            state="测试版" if re.search("Beta|Preview",name) else "官方发布"
            yield name,category(name),state,m[2] or ("开源" if title.startswith("Open Release") else ""),body
            return
    # 保守识别新公告，仅凭产品被提及或仓库创建不推断发布。
    if re.search(r"\b(report|partnership|study|program|survey|conference|benchmark|investment|research paper|roadshow|recap|fund|initiative|policy|case study)\b|合作|报告|融资|峰会|教程",title,re.I):
        return
    product=r"\b(GPT|ChatGPT|Codex|Gemini|Claude|Grok|Qwen|DeepSeek|MiniMax|Copilot|Antigravity|Agent|API|LLM|model|app|plugin|tool|SDK|assistant|image|video|voice|AI)\b|模型|智能体|助手|功能|插件|工具|应用"
    future=r"coming soon|coming to|will (?:launch|release|be available)|upcoming|save the date|即将|预告|将于"
    intro=r"^(introducing|announcing|launching|meet) |now available|generally available|public preview|new model|adds? (?:new |support for )|推出|正式发布|新增|上线|开放下载|开源发布"
    if e["kind"]!="模型发布" and not (re.search(product,title,re.I) and re.search(future+"|"+intro,title,re.I)):
        return
    state="官方发布"
    for pattern,status in [(future,"官方预告"),("limited preview|early access|邀请测试","限量预览"),("public preview|open beta|公测","公开预览"),("preview|beta|预览","测试版"),("now available|generally available|已开放|正式上线|开放下载","已开放")]:
        if re.search(pattern,title,re.I):
            state=status
            break
    channels=[c for pattern,c in [(r"\bAPI\b","API"),("open.source|开源","开源"),("open.weights|开放权重","开放权重"),("local deployment|本地部署","本地部署"),("网页端|on the web","网页端"),(r"\biOS\b|Android|客户端","客户端")] if re.search(pattern,title+" "+body,re.I)]
    name=re.sub("^(Introducing|Announcing|Meet|Launching) ","",title,flags=re.I)
    yield name,category(name),state,"·".join(channels),body or e.get("zh","") or ""

def scope(event,name,kind):
    if kind=="开放计划":
        return kind
    if kind=="语言模型" and re.fullmatch(r"GPT[-‑][\w-]+(?:\.\d+)?",name,re.I):
        return "模型"
    if name in ("Google Antigravity","Skydive"):
        return "独立工具"
    if kind in ("开发工具","基础设施","云平台","AI 应用"):
        return "其他动态"
    if re.search(r"embedding|biomedicine|生物医学|嵌入模型",name,re.I):
        return "专业模型"
    if event["kind"]=="模型发布" or re.match(r"^(?:Grok(?:[- ]|$)|DeepSeek[- ](?:V|R|Coder)|Gemini 3 Pro$)",name):
        return "模型"
    if kind in ("语言模型","多模态","图像","音频","视频") and re.search(r"\bmodel\b|新模型",event["title"],re.I):
        return "模型"
    return "其他动态"

def build(events):
    groups={}
    for e in sorted(events,key=lambda x:x["stamp"]):
        entries=list(picks(e))
        if not entries and e["kind"]=="模型发布":
            entries=[(e["title"],category(e["title"]),"开放范围待核实","",e["excerpt"])]
        for name,kind,state,channels,note,*extra in entries:
            brief=extra[0] if extra else ""
            access=extra[1] if len(extra)>1 else ""
            stage="预告" if state=="官方预告" else "预览" if "预览" in state or "内测" in state or state=="测试版" else "发布"
            key=(e["company"],re.sub(r"[\s‑–-]+","",name).casefold(),stage)
            row=groups.setdefault(key,dict(company=e["company"],stamp=e["stamp"],title=name,kind=kind,
                state=state,stage=stage,channels=[],excerpt=note,brief=brief,accessNote=access,
                scope=scope(e,name,kind),links=[]))
            if state=="已开放":
                row["state"]=state
            if not row["excerpt"] or (brief and not row["brief"]):
                row["excerpt"]=note
                row["brief"]=brief
                row["accessNote"]=access
            for channel in channels.split("·"):
                if channel and channel not in row["channels"]:
                    row["channels"].append(channel)
            if name=="MiniMax-Internal-Model" and e["company"]=="MiniMax" and e["stamp"]=="2026-12-11":
                row["links"].append(dict(title="MiniMax 内部模型（MIM）开启小范围内测",url="https://www.minimax.cn/news/mim",stamp=e["stamp"]))
            if not any(link["url"]==e["url"] for link in row["links"]):
                row["links"].append({k:e[k] for k in ("title","url","stamp")})
    return list(groups.values())
