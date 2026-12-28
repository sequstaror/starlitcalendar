import json
import releases
import updates
import localize
import plans
import sqlite3
import threading
import time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPException
from datetime import datetime, timezone, timedelta
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.error import HTTPError
from sources import SOURCES, fetch, display_kind, is_access_program, program_excerpt, program_model

ROOT = Path(__file__).resolve().parent
DB = ROOT / "calendar.sqlite"
ZH = json.loads((ROOT/"zh.json").read_text("utf8"))
busy = threading.Lock()

def init():
    with sqlite3.connect(DB) as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS events (
          company TEXT, stamp TEXT, title TEXT, url TEXT PRIMARY KEY,
          excerpt TEXT, kind TEXT, first_seen TEXT, verified TEXT);
        CREATE INDEX IF NOT EXISTS by_date ON events(stamp);
        CREATE TABLE IF NOT EXISTS link_checks (
          url TEXT PRIMARY KEY, checked TEXT, status INTEGER);
        CREATE TABLE IF NOT EXISTS plans (
          source TEXT, item TEXT, body TEXT, verified TEXT, PRIMARY KEY(source,item));
        CREATE TABLE IF NOT EXISTS reviews (
          company TEXT, stamp TEXT, title TEXT, url TEXT PRIMARY KEY, attempted TEXT, success TEXT);
        CREATE TABLE IF NOT EXISTS sync (
          company TEXT PRIMARY KEY, attempted TEXT, success TEXT, error TEXT);
        """)

def collect(name):
    if name in plans.PAGES:
        return plans.fetch(name)
    if name=="Gemini API":
        return releases.fetch_gemini()
    with sqlite3.connect(DB,timeout=20) as db:
        previous=db.execute("SELECT success FROM sync WHERE company=?",(name,)).fetchone()
        start,end=updates.window(datetime.now(timezone.utc),previous and previous[0])
        if name in updates.FEEDS:
            return updates.fetch(name,start,end,build_opener(OfficialRedirect),lambda rows: updates.watch(db,rows))
    # UTC timestamps late on the preceding day already fall in the Beijing window.
    floor=(datetime.fromisoformat(start)-timedelta(days=1)).date().isoformat()
    rows=fetch(name,floor)
    if name=="OpenAI":
        for i,(company,stamp,title,url,excerpt,kind) in enumerate(rows):
            if not is_access_program(title,excerpt) or url.rstrip("/") in releases.CATALOG.get(name,{}):
                continue
            with sqlite3.connect(DB) as db:
                previous=db.execute("SELECT excerpt FROM events WHERE url=?",(url,)).fetchone()
            if previous and previous[0].startswith(excerpt+"\n") and program_model(previous[0]):
                excerpt=previous[0]
            else:
                excerpt=program_excerpt(url,excerpt,build_opener(OfficialRedirect))
            rows[i]=(company,stamp,title,url,excerpt,kind)
    return rows

def refresh(name):
    schedule = name in plans.PAGES
    try:
        try:
            rows=collect(name)
        except (OSError,HTTPException) as exc:
            if isinstance(exc,HTTPError) and exc.code not in (408,500,502,503,504):
                raise
            time.sleep(3)
            rows=collect(name)
        error = ""
    except Exception as e:
        rows = []
        error = str(e)[:160] or type(e).__name__
    now = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(DB,timeout=20) as db:
        if schedule:
            plans.save(db,name,rows,now)
        else:
            entries=[]
            for company,stamp,title,url,excerpt,kind in rows:
                event=dict(company=company,stamp=stamp,title=title,url=url,excerpt=excerpt,kind=kind,zh=ZH.get(title))
                entry=plans.announcement(event)
                if entry:
                    entries.append(entry)
            plans.save(db,name,entries,now)
            db.executemany("""
                INSERT INTO events VALUES (?,?,?,?,?,?,?,?)
                ON CONFLICT(url) DO UPDATE SET stamp=excluded.stamp, title=excluded.title,
                excerpt=excluded.excerpt, kind=excluded.kind, verified=excluded.verified
            """, [(*r,now,now) for r in rows])
        db.execute("""INSERT INTO sync VALUES (?,?,?,?)
            ON CONFLICT(company) DO UPDATE SET attempted=excluded.attempted,
            success=coalesce(excluded.success,success),error=excluded.error""",
            (name,now,None if error else now,error))
    print(name,len(rows),"ERROR" if error else "OK",flush=True)

def sync():
    if busy.acquire(False):
        try:
            with ThreadPoolExecutor(6) as pool:
                list(pool.map(refresh,[*SOURCES,"Gemini API",*plans.PAGES,*updates.FEEDS]))
            with sqlite3.connect(DB,timeout=20) as db:
                updates.watch(db,db.execute("SELECT company,stamp,title,url FROM events").fetchall())
            updates.review(DB,build_opener(OfficialRedirect),datetime.now(timezone.utc))
            snapshot(translate=True)
        finally:
            busy.release()

HOSTS={urlsplit(s[1]).netloc for s in [*SOURCES.values(),*plans.PAGES.values()]} | {
    "help.openai.com","developers.googleblog.com","aistudio.google.com","www.minimax.cn","github.com",
    "qwenlm.github.io","platform.minimaxi.com","spacexsi.com"}

class OfficialRedirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        target=urlsplit(newurl)
        if target.scheme=="https" and target.netloc in HOSTS:
            return super().redirect_request(req,fp,code,msg,headers,newurl)

def check_link(url):
    try:
        if urlsplit(url).scheme!="https" or urlsplit(url).netloc not in HOSTS:
            return None
        with build_opener(OfficialRedirect).open(Request(url,headers={"User-Agent":"Mozilla/5.0 AI-Calendar/1.0"}),timeout=8) as response:
            return response.status
    except HTTPError as e:
        e.close()
        return e.code if e.code in (404,410) else None
    except (OSError,ValueError,HTTPException):
        return None

def check_links(limit=8):
    data=snapshot()
    urls={e["url"].split("#")[0] for e in data["events"]+data["plans"]}
    urls.update(l["url"].split("#")[0] for r in data["releases"] for l in r["links"])
    with sqlite3.connect(DB,timeout=20) as db:
        checked=dict(db.execute("SELECT url,checked FROM link_checks"))
        now=datetime.now(timezone.utc)
        cutoff=(now-timedelta(days=7)).isoformat()
        due=sorted((u for u in urls if checked.get(u,"")<cutoff),key=lambda u:(checked.get(u,""),u))
        for url in due[:limit]:
            status=check_link(url)
            db.execute("""INSERT INTO link_checks VALUES (?,?,?) ON CONFLICT(url) DO UPDATE
                SET checked=excluded.checked,status=coalesce(excluded.status,status)""",(url,now.isoformat(),status))
            db.commit()

def snapshot(translate=False):
    with sqlite3.connect(DB) as db:
        db.row_factory=sqlite3.Row
        state={r["company"]:dict(r) for r in db.execute("SELECT * FROM sync")}
        broken=dict(db.execute("SELECT url,status FROM link_checks WHERE status IN (404,410)"))
        events=[dict(r,zh=ZH.get(r["title"],"")) for r in db.execute("SELECT * FROM events ORDER BY stamp DESC")]
        schedule=plans.snapshot(db,datetime.now(timezone.utc).date().isoformat(),events)
    for e in events:
        e["kind"]=display_kind(e)
    cards=releases.build(events)
    pending=localize.apply(events,cards,ZH)
    if translate:
        localize.update(pending)
        return
    return dict(events=events,releases=cards,translationPending=len(pending),plans=schedule,broken=broken,
        feeds={name:dict(link=url,**state.get(name,{})) for name,url in updates.FEEDS.items()},
        calendars={name:dict(link=url,**state.get(name,{})) for name,(_,url) in plans.PAGES.items()},gemini=state.get("Gemini API",{}),busy=busy.locked(),sources={
        n:dict(label=v[0],link=v[1] if n!="Qwen" else "https://huggingface.co/Qwen",**state.get(n,{}))
        for n,v in SOURCES.items()})
