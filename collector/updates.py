"""Supplemental official feeds and dated corrections. Dates without times stay local."""
import gzip
import re
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPException
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit
from urllib.request import Request

from sources import field, parse, plain, validate

REPOS = {
    "Codex CLI": ("OpenAI", "openai/codex", "rust-v"),
    "Claude Code": ("Anthropic", "anthropics/claude-code", "v"),
    "Qwen Code": ("Qwen", "QwenLM/qwen-code", "v"),
}
FEEDS = {
    "ChatGPT": "https://help.openai.com/en/articles/6825453-chatgpt-release-notes",
    "Anthropic Research": "https://www.anthropic.com/research",
    "Gemini Blog": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/rss/",
    **{name: f"https://github.com/{repo}/releases" for name, (_,repo,_) in REPOS.items()},
}
BJ = timezone(timedelta(hours=8))


def window(now, success=None):
    today = now.astimezone(BJ).date()
    start = today - timedelta(days=6)
    if success:
        start = min(start, datetime.fromisoformat(success).astimezone(BJ).date())
    return start.isoformat(), today.isoformat()


def day(stamp):
    if len(stamp)==10:
        return stamp
    return datetime.fromisoformat(stamp).astimezone(BJ).date().isoformat()


def read(opener, url, limit=6000000):
    req = Request(url, headers={"User-Agent":"Mozilla/5.0 AI-Calendar/1.0",
                                "Accept-Encoding":"gzip", "Cache-Control":"no-cache"})
    with opener.open(req, timeout=16) as response:
        if urlsplit(response.url).netloc != urlsplit(url).netloc or not response.url.startswith("https://"):
            raise ValueError("Unexpected redirect")
        stream = gzip.GzipFile(fileobj=response) if response.headers.get("Content-Encoding")=="gzip" else response
        raw = stream.read(limit+1)
    if len(raw)>limit:
        raise ValueError("Response too large")
    return raw.decode("utf8")


def chat(page):
    sections = re.split(r"<h1\b[^>]*>(.*?)</h1>", page, flags=re.S)
    for heading, section in zip(sections[1::2],sections[2::2]):
        try:
            date = datetime.strptime(plain(heading), "%B %d, %Y").date().isoformat()
        except ValueError:
            continue
        parts = re.split(r"<h2\b[^>]*>(.*?)</h2>", section, flags=re.S)
        for heading, body in zip(parts[1::2],parts[2::2]):
            title = plain(heading)
            slug = re.sub("[^a-z0-9]+","-",title.lower()).strip("-")
            if slug:
                url = FEEDS["ChatGPT"]+"#"+date+"-"+slug
                yield "OpenAI",date,title,url,field(r"<p\b[^>]*>(.*?)</p>",body)[:650],"产品更新"


def research(page):
    for row in re.findall(r'<(?:article|li) [^>]*data-listing-row=.*?</(?:article|li)>',page,re.S):
        href = field(r'href="(/research/[^"]+)"',row)
        title = field(r"<h3\b[^>]*>(.*?)</h3>",row)
        stamp = field(r"<time\b[^>]*>(.*?)</time>",row)
        if href and title and stamp:
            date = datetime.strptime(stamp,"%b %d, %Y").date().isoformat()
            yield "Anthropic",date,title,"https://www.anthropic.com"+href,field(r"</h3>.*?<p\b[^>]*>(.*?)</p>",row)[:650],"研究"


def versions(name, start, opener):
    company,repo,prefix = REPOS[name]
    for page in range(1,21):
        html = read(opener,FEEDS[name]+(f"?page={page}" if page>1 else ""))
        items = re.findall(r'<section [^>]*id="release-([^"]+)"[^>]*>(.*?)</section>',html,re.S)
        if not items:
            raise ValueError("Invalid release list")
        dates = []
        for tag,block in items:
            date = field(r'<relative-time [^>]*datetime="([^"]+)"',block)
            stamp = datetime.fromisoformat(date).astimezone(timezone.utc).isoformat()
            dates.append(day(stamp))
            if ">Pre-release<" in block or not re.fullmatch(prefix+r"\d+\.\d+\.\d+",tag):
                continue
            link = FEEDS[name]+"/tag/"+tag
            if f'href="/{repo}/releases/tag/{tag}"' not in block:
                raise ValueError("Unexpected release URL")
            note = field(r'markdown-body[^>]*>.*?<li\b[^>]*>(.*?)</li>',block)
            note = re.split(r"\s+\(\s*#\d+",note)[0].strip()
            yield company,stamp,name+" "+tag[len(prefix):],link,note[:450],"更新日志"
        if max(dates)<start or f'href="/{repo}/releases?page={page+1}"' not in html:
            return
    raise ValueError("Release history incomplete")


def fetch(name, start, end, opener, watch=None):
    if name in REPOS:
        rows = list(versions(name,start,opener))
    else:
        page = read(opener,FEEDS[name])
        if name=="Gemini Blog":
            rows = []
            for stamp,title,url,body,kind in parse("Google",page):
                validate("Google",url)
                if len(stamp)>10:
                    stamp = datetime.fromisoformat(stamp).astimezone(timezone.utc).isoformat()
                rows.append(("Google",stamp,title,url,body[:650],kind or "动态"))
        else:
            rows = list(chat(page) if name=="ChatGPT" else research(page))
        if not rows:
            raise ValueError("No recognized entries in "+name)
        if watch and name=="Gemini Blog":
            watch(rows)
    return [r for r in rows if start<=day(r[1])<=end]


def revisions(company, stamp, title, url, page, start, end):
    # Only an explicitly dated editorial note can create a new calendar event.
    notes = {}
    for raw in re.findall(r"<p\b[^>]*>(.*?)</p>",page,re.S|re.I):
        line = plain(raw)
        match = re.match(r"^(?:Editor[’']?s note|Update(?:d)?|Correction)\b.{0,32}?\b([A-Za-z]+ \d{1,2}, 20\d\d)\b",line,re.I)
        if not match:
            continue
        for fmt in ("%B %d, %Y","%b %d, %Y"):
            try:
                date = datetime.strptime(match[1].title(),fmt).date().isoformat()
                break
            except ValueError:
                continue
        else:
            continue
        if start<=date<=end and date>stamp[:10]:
            notes.setdefault(date,[]).append(line)
    for date, lines in notes.items():
        yield company,date,"Update: "+title,url+"#update-"+date," ".join(dict.fromkeys(lines))[:650],"产品更新"


def watch(db, rows):
    db.executemany("""INSERT INTO reviews(company,stamp,title,url,attempted,success)
        VALUES(?,?,?,?,'','') ON CONFLICT(url) DO UPDATE SET title=excluded.title WHERE title<>excluded.title""",
        [r[:4] for r in rows if "#" not in r[3] and urlsplit(r[3]).netloc in
         ("blog.google","openai.com","www.anthropic.com","blogs.nvidia.com","devblogs.microsoft.com")])


def review(path, opener, now):
    cutoff = (now-timedelta(days=1)).isoformat()
    with sqlite3.connect(path,timeout=20) as db:
        due = db.execute("""SELECT company,stamp,title,url,success FROM reviews
            WHERE attempted<? ORDER BY attempted,stamp DESC LIMIT 24""",(cutoff,)).fetchall()
    def inspect(row):
        company,stamp,title,url,last = row
        try:
            validate(company,url)
            return list(revisions(company,stamp,title,url,read(opener,url),*window(now,last)))
        except (OSError,HTTPException,ValueError) as exc:
            print("::warning::Article check failed",url,type(exc).__name__,flush=True)
            return None
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(inspect,due))
    with sqlite3.connect(path,timeout=20) as db:
        for row, result in zip(due,results):
            stamp = now.isoformat()
            if result:
                db.executemany("""INSERT INTO events VALUES (?,?,?,?,?,?,?,?)
                    ON CONFLICT(url) DO UPDATE SET title=excluded.title,excerpt=excluded.excerpt,
                    verified=excluded.verified""",[(*r,stamp,stamp) for r in result])
            db.execute("UPDATE reviews SET attempted=?,success=? WHERE url=?",
                       (stamp,stamp if result is not None else row[4],row[3]))
    print("Article checks",len(due),"updates",sum(len(r or []) for r in results),flush=True)
