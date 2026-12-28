import sqlite3
from unittest.mock import patch
from urllib.error import HTTPError
import app
import sources
import releases
import plans

def check_updates():
    from datetime import datetime
    import updates
    now=datetime.fromisoformat("2026-12-27T16:01:00+00:00")
    start,end=updates.window(now)
    assert (start,end)==("2026-12-22","2026-12-28")
    assert updates.window(now,"2026-12-15T18:00:00Z")[0]=="2026-12-16"
    assert updates.day("2026-12-21T16:00:00Z")==start
    page="<h1>December 22, 2026</h1><h2>A</h2><p>First</p><h2>B</h2><p>Next</p><h1>December 21, 2026</h1><h2>C</h2>"
    with patch.object(updates,"read",return_value=page):
        news=updates.fetch("ChatGPT",start,end,None)
        assert len(news)==2 and news[0][3]!=news[1][3]
    article='<article data-listing-row="abc"><time>Dec 23, 2026</time><h3><a href="/research/demo">Demo</a></h3><p>Research</p></article>'
    assert next(updates.research(article))[2:5]==("Demo","https://www.anthropic.com/research/demo","Research")
    def release(version):
        return (f'<section id="release-v{version}"><a href="/QwenLM/qwen-code/releases/tag/v{version}">X</a>'
                '<relative-time datetime="2026-12-22T16:00:00Z"></relative-time></section>')
    with patch.object(updates,"read",side_effect=[release("1.1.0-beta")*10+'<a href="/QwenLM/qwen-code/releases?page=2">Next</a>',release("1.0.0")]):
        rows=updates.fetch("Qwen Code",start,end,None)
        assert len(rows)==1 and rows[0][2]=="Qwen Code 1.0.0"
    old=("Google","2026-12-01","Demo","https://blog.google/demo/","original","动态")
    note="<p>Editor’s note: On December 23, 2026, we updated this post.</p>"
    assert not list(updates.revisions(*old[:4],"<p>December 23, 2026</p>",start,end))
    assert not list(updates.revisions(*old[:4],note,"2026-12-24",end))
    db=sqlite3.connect(":memory:")
    with patch.object(sqlite3,"connect",return_value=db):
        app.init()
        with patch.object(app,"collect",return_value=[old]):
            app.refresh("Google")
        updates.watch(db,[old])
        for _ in range(2):
            db.execute("UPDATE reviews SET attempted=''")
            with patch.object(updates,"read",return_value=note):
                updates.review(app.DB,None,now)
        assert list(db.execute("SELECT stamp FROM events ORDER BY stamp"))==[("2026-12-01",),("2026-12-23",)]
        assert db.execute("SELECT excerpt FROM events WHERE url=?",(old[3],)).fetchone()[0]=="original"
        with patch.object(updates,"window",return_value=(start,end)), patch.object(updates,"read",return_value=page):
            app.refresh("ChatGPT")
            app.refresh("ChatGPT")
        assert db.execute("SELECT COUNT(*) FROM events").fetchone()[0]==4
        with patch.object(updates,"read",return_value="<html>error</html>"):
            app.refresh("ChatGPT")
        assert app.snapshot()["feeds"]["ChatGPT"]["error"]
        assert db.execute("SELECT COUNT(*) FROM events").fetchone()[0]==4
    db.close()
    data=[("2026-10-01","older",f"/{i}","","动态") for i in range(201)]
    data.append(("2026-12-23","late","/late","","动态"))
    with patch.object(sources,"feed_items",return_value=data):
        assert sources.fetch("OpenAI",start)[-1][2]=="late"


def check():
    check_updates()
    with patch.object(sqlite3,"connect",return_value=sqlite3.connect(":memory:")):
        app.init()
        rows=[("Apple","2025-01-01","test","https://machinelearning.apple.com/test","","研究")]
        with patch.object(app,"fetch",return_value=rows):
            app.refresh("Apple")
            app.refresh("Apple")
        before=app.snapshot()
        assert len(before["events"])==1
        with patch.object(app.time,"sleep"), patch.object(app,"fetch",side_effect=OSError("offline")) as failed:
            app.refresh("Apple")
            assert failed.call_count==2
        after=app.snapshot()
        assert after["events"]==before["events"]
        assert after["sources"]["Apple"]["error"]=="offline"
        assert after["sources"]["Apple"]["success"]==before["sources"]["Apple"]["success"]
        with patch.object(app.time,"sleep"), patch.object(app,"fetch",side_effect=[TimeoutError(),rows]):
            app.refresh("Apple")
        assert not app.snapshot()["sources"]["Apple"]["error"]
        with patch.object(app,"fetch",side_effect=HTTPError("https://example.org",429,"limited",{},None)) as limited:
            app.refresh("Apple")
            assert limited.call_count==1
        link=before["events"][0]["url"]
        with patch.object(app,"build_opener") as opener:
            assert app.check_link("https://openai.com.example.org/") is None
            opener.assert_not_called()
            for status in (403,429,500,404,410):
                opener.return_value.open.side_effect=HTTPError(link,status,"",{},None)
                assert app.check_link(link)==(status if status in (404,410) else None)
            app.check_links()
            assert app.snapshot()["broken"]=={link:410}
            with patch.object(app,"check_link",return_value=200) as retry:
                app.check_links()
                retry.assert_not_called()
                sqlite3.connect(app.DB).execute("UPDATE link_checks SET checked='2000-01-01'")
                app.check_links()
                assert not app.snapshot()["broken"]
    xml="<rss><item><title>sample</title><pubDate>Thu, 01 Jan 2026 18:00:00 GMT</pubDate></item></rss>"
    assert next(sources.parse("Apple",xml))[0]=="2026-01-01"
    assert next(sources.parse("Google",xml))[0]=="2026-01-01T18:00:00+00:00"
    assert not list(sources.parse("Google",xml.replace("pubDate","updated")))
    for name in ("AMD","Intel"):
        assert not list(sources.parse(name,xml.replace("</item>","<link>https://example.org</link></item>")))
        try:
            list(sources.parse(name,"<rss><channel/></rss>"))
        except ValueError:
            pass
        else:
            raise AssertionError("空订阅不能被标记为同步成功")
    try:
        sources.validate("OpenAI","https://openai.com.example.org")
    except ValueError:
        pass
    else:
        raise AssertionError("来源校验失败")
    def event(company,title,url,kind="动态"):
        return dict(company=company,title=title,url=url,stamp="2026-02-01",kind=kind,excerpt="")
    # A program and its first model share one source. Case studies are not launches.
    voy=event("OpenAI","Introducing OpenAI Voyager","https://openai.com/index/voyager","发布")
    cyber=event("OpenAI","Introducing GPT‑6.2 Cyber and cyber-critical models in Daybreak","https://openai.com/index/introducing-gpt-6-2-cyber","产品")
    cyber["excerpt"]="Meet GPT-6.2 Cyber, OpenAI’s newest cybersecurity model for security teams."
    study=event("OpenAI","GPT-Ada helps physicists make progress on decades-old problems","paper","产品")
    study["excerpt"]="In two preprints, physicists describe their results."
    pair=event("Anthropic","Introducing Claude Opus 5.6 and Claude Sonnet 5.6","claude","发布")
    for e in (voy,cyber,study,pair):
        e["kind"]=sources.display_kind(e)
        assert app.ZH[e["title"]]
    assert study["kind"]=="研究" and cyber["kind"]=="模型发布"
    news={r["title"]:r for r in releases.build([voy,cyber,study,pair])}
    assert set(news)=={"OpenAI Voyager","GPT-Ada","GPT-6.2 Cyber","Claude Opus 5.6","Claude Sonnet 5.6"}
    assert news["OpenAI Voyager"]["scope"]=="开放计划"
    assert news["GPT-Ada"]["scope"]=="模型" and news["GPT-Ada"]["state"]=="限量开放"
    assert news["GPT-Ada"]["links"]==news["OpenAI Voyager"]["links"]
    assert all(r["brief"] and r["accessNote"] for r in news.values())
    demo=event("OpenAI","Introducing OpenAI Demo","https://openai.com/index/demo","发布")
    demo["excerpt"]="A new program providing access to AI models."
    from unittest.mock import MagicMock
    opener=MagicMock()
    response=opener.open.return_value.__enter__.return_value
    response.url=demo["url"]
    response.read.return_value=b"<p>The first model we are making available is <strong>GPT-Demo</strong>.</p>"
    demo["excerpt"]=sources.program_excerpt(demo["url"],demo["excerpt"],opener)
    assert [r["title"] for r in releases.build([demo])]==["OpenAI Demo","GPT-Demo"]
    assert sources.program_excerpt("https://example.org","summary",opener)=="summary"
    assert opener.open.call_count==1
    pair["title"]="Introducing Claude Opus 0.1 and Claude Sonnet 0.1"
    assert len(releases.build([pair]))==2
    assert sources.display_kind(dict(cyber,title="Introducing GPT-Demo in Test",kind="动态"))=="模型发布"
    import localize
    sample=dict(study,zh="",title="Future headline",excerpt="New details")
    original="Introducing Claude Opus 5.6 and Claude Sonnet 5.6 in Daybreak Red"
    masked,brands=localize.protect(original)
    assert localize.restore(masked,brands)==original and "Claude" not in masked
    assert not localize.restore("ZXT1",brands)
    assert localize.clean("New Gemini model","双子座的新模式")=="Gemini的新模型"
    assert not localize.clean("New GPT-Demo model","新的模型")
    with patch.object(localize,"auto",{}):
        pending=localize.apply([sample],[],{})
        assert pending=={"Future headline","New details"}
        with patch.object(localize,"translate",side_effect=OSError("unavailable")), patch("builtins.print"):
            localize.update(pending)
        assert not localize.auto and sample["excerpt"]=="New details"
        localize.auto[localize.digest(sample["title"])]="测试标题"
        localize.auto[localize.digest(sample["excerpt"])]="测试说明"
        assert not localize.apply([sample],[],{})
        assert sample["auto"]=="测试标题" and sample["summaryZh"]=="机译 · 测试说明"
        assert localize.apply([dict(sample,excerpt="Edited details")],[],{})=={"Edited details"}
    rows=[
        event("Qwen","Qwen4","a","仓库创建"),
        event("OpenAI","Case study with GPT","b"),
        event("xAI","Introducing Grok 4.6","c"),
        event("xAI","Grok 4.6 on Microsoft Foundry","d"),
        event("Anthropic","Introducing Claude Fable 5.2 and Claude Mythos 5.2","e"),
        event("Google","Gemini demo is coming soon","f"),
        event("OpenAI","API bug fix","g"),
        event("MiniMax","MiniMax H3 Image","h","模型发布")
    ]
    cards={r["title"]:r for r in releases.build(rows)}
    assert len(cards)==5 and len(cards["Grok 4.6"]["links"])==2
    assert cards["Claude Fable 5.2"]["state"]!=cards["Claude Mythos 5.2"]["state"]
    assert cards["Gemini demo is coming soon"]["stage"]=="预告"
    assert "开放权重" in cards["MiniMax H3 Image"]["channels"]
    for company in releases.CATALOG.values():
        for group in company.values():
            for item in group:
                assert len(item) in (6,7) and 0<len(item[5])<=50,item[0]
                for summary in item[4:6]:
                    first=summary.split("。")[0][:30]
                    assert any(word in first for word in ("模型","助手","智能体","工具","平台","功能","插件","接口","应用","托管服务","搜索引擎","计算方案","服务更新","合作预告","采购方式更新","合作计划")), (item[0],first)
                for term in ("美元","计费","定价","费用","免费","价格","付费","套餐","API","Google AI Studio"):
                    assert term not in item[4]+item[5],(item[0],term)
    examples=[
        event("Google","Introducing EmbeddingGemma for Biomedicine","a","模型发布"),
        event("Google","A more helpful creative agent in Google Flow","b"),
        event("Google","New updates to SynthID Detector","c"),
        event("Google","A new era of intelligence with Gemini 3","d","发布"),
        event("xAI","Grok 4.1 Fast and Agent Tools API","e","模型发布"),
        event("OpenAI","Introducing GPT‑6.3 Astra","f","模型发布")
    ]
    entries={r["title"]:r for r in releases.build(examples)}
    assert entries["EmbeddingGemma for Biomedicine"]["scope"]=="专业模型"
    for name in ("Google Flow Agent","Verify AI API","SynthID Detector","Agent Tools API"):
        assert entries[name]["scope"]=="其他动态"
    assert entries["Google Antigravity"]["scope"]=="独立工具"
    assert entries["Grok 4.1 Fast"]["scope"]=="模型"
    astra=entries["GPT-6.3 Astra"]
    assert "视觉设计" in astra["brief"] and "订阅用户" in astra["excerpt"]
    assert all(astra[k].startswith("面向高难度工作的旗舰模型") for k in ("excerpt","brief"))
    assert "gpt-6.3-astra" in astra["accessNote"] and "Plus" in astra["accessNote"]
    assert "输入 8 美元、输出 40 美元" in astra["accessNote"]
    same=[event("OpenAI",title,str(i),"模型发布") for i,title in enumerate(["Introducing GPT-5","Introducing GPT-5 for developers"])]
    merged,=releases.build([*same,same[0]])
    assert len(merged["links"])==2 and merged["title"]=="GPT-5"
    assert len(releases.build([*same,event("OpenAI","Introducing GPT-5.1","new","模型发布")]))==2
    mim=dict(event("MiniMax","MiniMax-Internal-Model","log","模型发布"),stamp="2026-12-11")
    item,=releases.build([mim])
    assert item["stage"]=="预览" and "申请已结束" in item["state"]
    assert {l["url"] for l in item["links"]}=={"log","https://www.minimax.cn/news/mim"}
    sample=dict(event("MiniMax","MiniMax M9.1","log","模型发布"),excerpt="MiniMax-M9.1 / M9.1-highspeed")
    assert len(releases.build([sample]))==2
    unknown=event("DeepSeek","未识别型号","test","模型发布")
    assert releases.build([unknown])[0]["state"]=="开放范围待核实"
    page='<h2 id="时间-2024-12-26">时间</h2><h3>deepseek-chat</h3><li>V3</li><h2 id="时间2024-12-10">时间</h2><h3>deepseek-chat</h3><p>V2</p>'
    dates=list(sources.parse("DeepSeek",page))
    assert [(d[0],d[3]) for d in dates]==[("2024-12-26","V3"),("2024-12-10","V2")]
    log="## November 18, 2026 {#11-18-2026}\n* **Gemini Neon (`gemini-4-neon`) generally available (GA)**: Released\n* **Gemini Old deprecation**: Deprecated"
    notes=list(releases.gemini_notes(log))
    assert len(notes)==1 and notes[0][1]=="2026-11-18" and "Old" not in notes[0][2]
    log+="\n* **Lyria 4 (\x60lyria-4\x60)**: Released song generation\n* **New model**: Released [Example](/docs/models/example) (\x60example-1\x60) for images."
    company,day,title,url,excerpt,kind=next(releases.gemini_notes(log))
    bundle=dict(event(company,title,url,kind),excerpt=excerpt)
    assert {x["title"] for x in releases.build([bundle])}=={"Gemini Neon","Lyria 4","Example"}
    assert sources.display_kind(event("OpenAI","Introducing GPT‑6.3 Astra","x","产品"))=="模型发布"
    assert sources.display_kind(event("Google","Gemini Neon","x","发布"))=="模型发布"
    for headline,expected in [("GPT-6 System Card","研究"),("New updates to SynthID Detector","产品更新"),
                              ("Introducing a partner network","动态"),("Grok 4.6 on Microsoft Foundry","产品更新"),
                              ("Gemini Pro retirement","更新日志"),("GPT-5 benchmark results","研究")]:
        assert sources.display_kind(event("OpenAI",headline,"x"))==expected,headline
    assert sources.display_kind(event("OpenAI","Research with GPT","x","产品"))=="动态"
    assert sources.display_kind(event("OpenAI","Introducing ChatGPT Wallet","x","产品"))=="发布"
    assert not plans.announcement(event("Google","Looking back at January 2, 2027","x"))
    tentative=plans.announcement(event("Google","Demo will launch in Q1 2027","x"))
    assert tentative["stamp"]=="" and tentative["window"]=="Q1 2027"
    assert plans.announcement(event("Google","Demo 即将推出","x"))["stamp"]==""
    initial=plans.announcement(event("Google","Demo will launch on January 2, 2027","x"))
    delayed=plans.announcement(event("Google","Demo postponed to January 8, 2027","x"))
    with patch.object(sqlite3,"connect",return_value=sqlite3.connect(":memory:")) as connect:
        app.init()
        db=connect()
        plans.save(db,"Google",[initial],"2026-12-01")
        plans.save(db,"Google",[delayed],"2026-12-02")
        plans.save(db,"Google",[delayed],"2026-12-03")
        current=plans.snapshot(db,"2026-12-04")[0]
        assert current["status"]=="日期变更" and current["stamp"]=="2027-01-08"
        assert len(current["history"])==1 and current["history"][0]["previous"]=="2027-01-02"
        assert plans.snapshot(db,"2027-01-09")[0]["status"]=="等待确认"
        for title,state in [("Demo is now available","已开放"),("Demo 已取消","已取消"),("Demo Pro is now available","等待确认")]:
            followup=dict(event("Google",title,"new"),stamp="2027-01-10")
            assert plans.snapshot(db,"2027-01-10",[followup])[0]["status"]==state
        with patch.object(app.time,"sleep"), patch.object(plans,"fetch",side_effect=OSError("offline")):
            app.refresh("NVIDIA GTC")
        assert len(app.snapshot()["plans"])==1
        heading="<tr><th>Model</th><th>Release date</th><th>Shutdown date</th><th>Replacement</th></tr>"
        old="<tr><td>demo</td><td>2024-01-01</td><td>2025-02-01</td><td>new (routes to new)</td></tr>"
        page="<table>"+heading+old.replace("demo","tentative")+"</table>\n### Deprecated models {#old}\n<table>"+heading+old+"</table>"
        plans.save(db,"Gemini 退役",plans.parse("Gemini 退役",page),"2026-12-01")
        imported=[p for p in plans.snapshot(db,"2026-12-01") if p["source"]=="Gemini 退役"]
        assert len(imported)==1 and imported[0]["status"]=="已下线" and imported[0]["models"]==["demo"]
        item=imported[0]["items"][0]
        assert item["released"]=="2024-01-01" and item["replacement"]=="new" and item["redirect"]
    table=("<table><tr><th>API model name</th><th>Current state</th><th>Notice</th><th>Date</th></tr>"
           "<tr><td>claude-demo</td><td>Active</td><td>N/A</td><td>March 1, 2025</td></tr></table>")
    assert not list(plans.parse("Claude API",table))
    assert not next(plans.parse("Claude API",table.replace("Active","Deprecated")))["confirmed"]
    assert next(plans.parse("Claude API",table.replace("Active","Retired")))["confirmed"]
    old="<tr><td>2025-01-02</td><td>demo-1</td><td>demo-2</td><td>2024-11-02</td></tr>"
    table="<table><tr><th>Shutdown date</th><th>Affected model or feature</th><th>Next</th><th>Notice</th></tr>"+old+old.replace("demo-1","/v1/test")+"</table>"
    assert [p["title"] for p in plans.parse("OpenAI API",table) if p["confirmed"]]==["demo-1"]
    assert list(plans.parse("NVIDIA CES","NVIDIA at CES 2027 January 5–9 | Las Vegas"))[0]["end"]=="2027-01-09"
    print("PASS")

if __name__=="__main__":
    check()
