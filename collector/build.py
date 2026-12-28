"""Build a read-only Pages site from the public history and official feeds."""
import gc
import hashlib
import json
import sqlite3
import sys
import tempfile
from pathlib import Path
from contextlib import closing
from datetime import datetime, timezone
from urllib.parse import urlsplit

import app

HISTORY = app.ROOT / 'history.json'
OUTPUT = app.ROOT.parent / 'site' / 'data.json'
FIELDS = {
    'events': 'company,stamp,title,url,excerpt,kind,first_seen,verified',
    'plans': 'source,item,body,verified',
    'sync': 'company,attempted,success,error',
    'reviews': 'company,stamp,title,url,attempted,success',
    'link_checks': 'url,checked,status',
}


def export(db):
    state = {}
    for table, fields in FIELDS.items():
        rows = db.execute(f'SELECT {fields} FROM {table} ORDER BY 1,2,3')
        state[table] = [list(row) for row in rows]
    for row in state['sync']:
        if row[-1]:
            row[-1] = '暂时无法更新'
    return state


def restore(db, state):
    state.setdefault("reviews",[])
    for table, fields in FIELDS.items():
        marks = ','.join('?' for _ in fields.split(','))
        db.executemany(f'INSERT INTO {table} ({fields}) VALUES ({marks})', state[table])
    db.commit()


def content(state):
    # 核对时间会随每次采集变化，在内容、旧文回查进度变化或跨日时提交。
    return ([row[:-1] for row in state['events']], [row[:-1] for row in state['plans']],
            [(url, status) for url, _, status in state['link_checks'] if status in (404, 410)],
            [(row[0], row[-1]) for row in state['sync']], state.get('date'), state.get('reviews'))


def validate(data):
    if not data['events']:
        raise ValueError('拒绝发布空日历')
    urls = [e['url'] for e in data['events'] + data['plans']]
    urls.extend(p['result'] for p in data['plans'] if p.get('result'))
    urls.extend(link['url'] for r in data['releases'] for link in r['links'])
    for url in urls:
        u = urlsplit(url)
        if u.scheme != 'https' or u.netloc not in app.HOSTS:
            raise ValueError('非白名单链接 ' + str(u.netloc))


def version_assets(site):
    # Only the disposable Pages build changes index.html, never a local checkout.
    page = site / "index.html"
    html = page.read_text("utf8")
    assets = ["app.js", "features.js", "i18n.js", "release-en.js", "style.css"]
    digest = hashlib.sha256(html.encode())
    for name in assets:
        digest.update((site / name).read_bytes())
    version = digest.hexdigest()[:16]
    for name in assets:
        ref = f'"./{name}"'
        if html.count(ref) != 1:
            raise ValueError("检查页面资源引用 " + name)
        html = html.replace(ref, f'"./{name}?v={version}"')
    page.write_text(html, "utf8")
    return version


def build(update, pages=False):
    previous = json.loads(HISTORY.read_text('utf8'))
    with tempfile.TemporaryDirectory(dir=app.ROOT) as folder:
        app.DB = Path(folder) / 'calendar.sqlite'
        app.init()
        with closing(sqlite3.connect(app.DB)) as db:
            restore(db, previous)
            if update:
                app.sync()
                if not db.execute("SELECT 1 FROM sync WHERE error='' LIMIT 1").fetchone():
                    raise RuntimeError('所有来源同步失败，保留已发布版本')
                app.check_links()
            state = export(db)
            data = app.snapshot()
        # Windows 上先释放 sqlite3 循环引用持有的临时文件。
        gc.collect()
        validate(data)
        now = datetime.now(timezone.utc).isoformat()
        state['date'] = now[:10]
        for group in (data['sources'],data['feeds'],data['calendars'],{'Gemini API':data['gemini']}):
            for source in group.values():
                if source.get('error'):
                    source['error'] = '本次采集失败，保留历史记录'
        data['generatedAt'] = now
        if pages:
            data['clientVersion'] = version_assets(OUTPUT.parent)
        OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
        if update and content(previous) != content(state):
            HISTORY.write_text(json.dumps(state, ensure_ascii=False, indent=1)+'\n', encoding='utf8')
        print('Events', len(data['events']), 'releases', len(data['releases']), 'plans', len(data['plans']))


if __name__ == '__main__':
    build('--sync' in sys.argv, '--pages' in sys.argv)
