import html
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from http.client import HTTPException
from urllib.parse import urljoin, urlsplit

# 每个入口只接受列出的官方域名
SOURCES = {
    "OpenAI": ("官方新闻", "https://openai.com/news/rss.xml"),
    "Anthropic": ("新闻中心", "https://www.anthropic.com/news"),
    "xAI": ("Grok 新闻与产品动态", "https://x.ai/news", "spacexsi.com"),
    "Google": ("Google AI 博客", "https://blog.google/innovation-and-ai/technology/ai/rss/"),
    "Microsoft": ("Microsoft Foundry 博客", "https://devblogs.microsoft.com/foundry/feed/"),
    "Apple": ("机器学习研究", "https://machinelearning.apple.com/rss.xml"),
    "DeepSeek": ("API 更新日志", "https://api-docs.deepseek.com/zh-cn/updates/"),
    "Qwen": ("Hugging Face 模型仓库创建", "https://huggingface.co/api/models?author=Qwen&sort=createdAt&limit=50"),
    "MiniMax": ("模型发布日志", "https://platform.minimax.cn/docs/release-notes/models", "platform.minimaxi.com"),
    "NVIDIA": ("官方博客", "https://blogs.nvidia.com/feed/"),
    "AMD": ("新闻稿 · AI 相关", "https://ir.amd.com/news-events/press-releases/rss"),
    "Intel": ("新闻稿 · AI 相关", "https://www.intc.com/news-events/press-releases/rss")
}

def plain(s):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", s or "")).replace("\u200b", "").split())

def field(pattern, s):
    match = re.search(pattern, s, re.S)
    return plain(match[1]) if match else ""

def parse(name, s):
    if name == "Qwen":
        for m in json.loads(s):
            if re.fullmatch(r"Qwen/[\w.-]+", m["id"]):
                yield m["createdAt"], m["id"][5:], "/"+m["id"], "官方模型仓库的创建记录，不能据此判断首次公开时间。", "仓库创建"
    elif name == "DeepSeek":
        for block in re.split(r'<h2 [^>]*id="(?=时间-?\d{4}-\d\d-\d\d")',s)[1:]:
            anchor=block.split('"',1)[0]
            yield anchor[-10:],field(r"<h3[^>]*>(.*?)</h3>",block),"#"+anchor,field(r"<(?:p|li)>(.*?)</(?:p|li)>",block),"更新日志"
    elif name == "MiniMax":
        for block in re.split(r'<h2 [^>]*id="(?=20\d\d-年)', s)[1:]:
            anchor = block.split('"')[0]
            if re.fullmatch(r"\d{4}-年-\d+-月-\d+-日", anchor):
                y,m,d = re.findall(r"\d+", anchor)
                title = field(r"<h2[^>]*>(.*?)</h2>",block)
                yield f"{y}-{int(m):02}-{int(d):02}", title, "#"+anchor, plain(block.split("</h2>",2)[-1]).split("了解更多")[0][:300], "模型发布"
    elif name == "Anthropic":
        for row in re.findall(r'<li [^>]*data-listing-row=.*?</li>', s, re.S):
            time = field(r"<time[^>]*>(.*?)</time>", row)
            if time:
                day = datetime.strptime(time,"%b %d, %Y").date().isoformat()
                yield day, field(r"<h3[^>]*>(.*?)</h3>",row), field(r'href="([^"]+)"',row), field(r"<p[^>]*>(.*?)</p>",row), ""
    elif name == "xAI":
        for row in re.findall(r'<a [^>]*href="/news/[^"]+".*?</a>',s,re.S):
            day = field(r'<time dateTime="([\d-]+)"',row)
            title = field(r'</time></span></span><span[^>]*>(.*?)</span>',row) or field(r'_model">([^<]+)',row)
            if day and title:
                yield day,title,field(r'href="([^"]+)"',row),"",""
        for block in s.split('<time dateTime="')[1:]:
            title = field(r'<h2[^>]*>(.*?)</h2>',block)
            link = field(r'data-track="news.(?:featured|next)"[^>]*href="([^"]+)"', block)
            if title and link:
                yield block[:10],title,link,"",""
    else:
        items=ET.fromstring(s).findall(".//item")
        if name in ("AMD","Intel") and not any(
            item.findtext("title") and item.findtext("pubDate") and item.findtext("link") for item in items
        ):
            raise ValueError("未识别到新闻列表，请检查官方来源")
        for item in items:
            title = plain(item.findtext("title"))
            if name in ("AMD","Intel") and not re.search(r"\bAI\b|artificial intelligence|instinct|gaudi|inference|machine learning",title,re.I):
                continue
            stamp = item.findtext("pubDate")
            if not stamp:
                continue
            dt = parsedate_to_datetime(stamp)
            if dt.tzinfo is None:
                continue
            when = dt.date().isoformat() if name == "Apple" or not any((dt.hour,dt.minute,dt.second)) else dt.isoformat()
            category = {"Research":"研究","Release":"发布","Product":"动态","Engineering":"技术"}.get(item.findtext("category"),"")
            yield when,title,item.findtext("link"),plain(item.findtext("description")),category

def validate(name, url):
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.netloc not in (urlsplit(SOURCES[name][1]).netloc,*SOURCES[name][2:]):
        raise ValueError("非预期来源域名")

def program_model(text):
    return re.search(r"\bfirst model [^.]{0,100}?\bis (GPT[-‑][\w-]+(?:\.\d+)?)\b",text,re.I)

def is_access_program(title,excerpt):
    return (re.match(r"^Introducing OpenAI [\w -]+$",title)
            and re.search(r"\bprogram\b.*\baccess to\b.*\b(?:AI capabilities|models?)\b",excerpt,re.I))

def program_excerpt(link,excerpt,opener):
    # The RSS introduction can omit the first model named in the announcement.
    if program_model(excerpt):
        return excerpt
    try:
        validate("OpenAI",link)
        request=urllib.request.Request(link,headers={"User-Agent":"Mozilla/5.0 AI-Calendar/1.0"})
        with opener.open(request,timeout=8) as r:
            validate("OpenAI",r.url)
            page=r.read(3000000).decode("utf8","ignore")
        for paragraph in re.findall(r"<p\b[^>]*>(.*?)</p>",page,re.S):
            line=plain(paragraph)
            if program_model(line):
                return excerpt+"\n"+line[:350]
    except (OSError,ValueError,HTTPException):
        pass
    return excerpt

def feed_items(name, start):
    url = SOURCES[name][1]
    for _ in range(20):
        validate(name,url)
        req = urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0 AI-Calendar/1.0","Cache-Control":"no-cache"})
        with urllib.request.urlopen(req,timeout=16) as r:
            validate(name,r.url)
            page = r.read(6000000).decode("utf8")
            more = re.search(r'<([^>]+)>;\s*rel="next"',r.headers.get("Link",""))
        last = None
        for item in parse(name,page):
            yield item
            last = item[0]
        if name!="Qwen" or not start or not more or not last or last[:10]<start:
            return
        url=more[1]
        validate(name,url)
        if urlsplit(url).path!="/api/models":
            raise ValueError("Unexpected model list URL")
    raise ValueError("Model history incomplete")

def fetch(name, start=""):
    url = SOURCES[name][1]
    rows = {}
    for stamp,title,link,excerpt,kind in feed_items(name,start):
        if not (link and stamp and title):
            continue
        link = urljoin(url,link)
        validate(name,link)
        dt = datetime.fromisoformat(stamp)
        if dt.tzinfo:
            stamp = dt.astimezone(timezone.utc).isoformat()
        elif len(stamp)!=10:
            continue
        if len(rows)>=200 and (not start or stamp[:10]<start):
            continue
        if not kind:
            if re.search(r"\b(preview|upcoming|coming soon|save the date)\b", title,re.I):
                kind = "预告 / 预览"
            elif re.search(r"\b(API|SDK|CLI|developer)\b",title,re.I):
                kind = "开发"
            elif re.search(r"\b(introducing|release|launches|announcing|unveils)\b",title,re.I):
                kind = "发布"
            elif name=="Apple":
                kind = "研究"
            else:
                kind = "动态"
        rows[link]=(name,stamp,title,link,excerpt[:650],kind)

    if not rows and name not in ("AMD","Intel"):
        raise ValueError("没有识别出有效记录，请检查官方页面结构")
    return list(rows.values())


def display_kind(event):
    kind=event["kind"]
    title=event["title"].replace("‑","-").strip()
    if kind=="仓库创建":
        return kind
    if re.match(r"^Gemini API CLI \(",title):
        return "开发"
    if re.search(r"停止服务|下线|弃用|deprecat|retir(?:e|ing)|discontinu|bug fix|安全修复|小版本修复",title,re.I):
        return "更新日志"
    body=event.get("excerpt","")
    if re.search(r"\bsystem card\b|\bresearch (?:breakthroughs|findings|paper)\b|\bbenchmark results\b|研究成果|发布论文",title,re.I):
        return "研究"
    if re.search(r"\b(?:preprints?|peer-reviewed papers?)\b",body,re.I) and not re.match(r"Introducing ",title,re.I):
        return "研究"
    if re.match(r"^(?:Enable|Disable) Preview Features\b",title,re.I):
        return "产品更新"
    if re.search(r"\b(roadshow|partner network|partnership|funding round)\b|^Introducing the .* Program$",title,re.I):
        return "动态"
    if kind in ("研究","技术","预告 / 预览","模型发布"):
        return kind
    if re.search(r"\b(repository update|new updates to|what.s new in|adds? new|(?:now |generally )+available (?:in|on)|expands? to|is expanding to|feature update)\b|功能更新|新增功能|修复问题",title,re.I):
        return "产品更新"
    if (re.match(r"^(Introducing|Announcing|Meet) (?:GPT-|Claude |Gemini |Grok |Qwen|DeepSeek-|MiniMax )",title,re.I)
            and re.search(r"\b(?:new(?:est)?|first|latest) (?:[\w-]+ ){0,3}models?\b",body,re.I)):
        return "模型发布"
    model=r"(?:GPT[- ]\w|Claude (?:Opus|Sonnet|Haiku|Mythos|Fable)|Gemini (?:\d|Neon|Helium|Carbon|Hydrogen)|Grok(?:[- ](?:Voice |Code Fast )?\d|$)|EmbeddingGemma|Images \d|Azure Speech LLM|DeepSeek-[VR]\d|Qwen\d)"
    if re.search(r"^(?:(?:Introducing|Open Release of|Announcing) )?"+model,title,re.I):
        if re.search(r"\b(helps?|demonstrate|benchmark|review|vs|evaluation|report|safety|research)\b|评测|报告",title,re.I):
            return "动态" if kind=="产品" else kind
        if re.search(r"\b(on|in|pricing|updates?)\b|更新|升级",title,re.I):
            return "更新日志" if kind=="更新日志" else "产品更新"
        return "模型发布"
    if kind in ("产品","动态") and re.match(r"Introducing |Meet ",title,re.I):
        return "发布"
    if kind=="产品":
        return "动态"
    return kind
