"""Offline EN → ZH for public announcements. Keep official originals untouched."""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ENGINE = ROOT / ".translation"
CACHE = ROOT / "auto-zh.json"
URL = "https://argos-net.com/v1/translate-en_zh-1_9.argosmodel"
SHA = "433e7c4f034d87fbe2353161e05f18646d7999452f801a4e1f0378522b9850ab"
BRANDS = re.compile(
    r"\b(?:OpenAI(?: Voyager)?|ChatGPT|Codex|Gemini(?: [A-Z][\w-]*)?|Claude(?: (?:Opus|Sonnet|Haiku|Code))?"
    r"|Daybreak(?: Red| Blue)?|Antigravity|Nano Banana|Grok|Google|Microsoft|Foundry|Apple|DeepSeek|Anthropic"
    r"|Qwen[\w.-]*|MiniMax|NVIDIA|Intel|GPT[-‑][\w.-]+(?: (?:Astra|Sol|Cyber))?)\b")
HAN = re.compile("[一-龥]")
auto = json.loads(CACHE.read_text("utf8")) if CACHE.exists() else {}

def setup():
    import io
    import zipfile
    from urllib.request import Request, urlopen
    request=Request(URL,headers={"User-Agent":"StarlitCalendar/1.0 (Argos Translate; +https://github.com/sequstaror/starlitcalendar)"})
    with urlopen(request, timeout=90) as response:
        content = response.read(80000000)
    if hashlib.sha256(content).hexdigest() != SHA:
        raise ValueError("Unexpected translation model")
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        for name in ("sentencepiece.model","model/model.bin","model/config.json","model/shared_vocabulary.json"):
            target = ENGINE / name
            target.parent.mkdir(exist_ok=True, parents=True)
            target.write_bytes(archive.read("translate-en_zh-1_9/" + name))

def text_for_model(text):
    text = re.split(r"\s+The post .+? appeared first on ", text)[0].strip()
    return text.replace("‑","-").replace("’","'")

def protect(text):
    names={}
    def mark(match):
        key="ZXT"+str(len(names)+1)
        names[key]=match[0]
        return key
    return (text,{}) if "ZXT" in text else (BRANDS.sub(mark,text),names)

def restore(text,names):
    for key,name in reversed(names.items()):
        if key not in text:
            return ""
        text=text.replace(key,name)
    return text

def clean(text, translated):
    translated = re.sub(r"[.。]{3,}","…",translated.replace("▁"," ")).strip()
    if re.search(r"(.{1,24})\1{3,}|<unk>",translated):
        return ""
    for name, alias in (("Gemini","双子座|双子星|双子"),("Claude","克劳德|克洛德"),("Codex","法典"),
                        ("Google","谷歌"),("Microsoft","微软"),("Apple","苹果"),("OpenAI","开放人工智能")):
        if name in text:
            translated = re.sub(alias,name,translated)
    if re.search(r"\bmodels?\b",text,re.I):
        translated = translated.replace("模式","模型")
    translated = re.sub(r"(?<!\d)\.(?!\d|[a-zA-Z])", "。", translated.strip()).replace(",","，")
    translated = re.sub(r"([。，！？]) +",r"\1",translated)
    if not HAN.search(translated) or any(b not in translated for b in BRANDS.findall(text_for_model(text))):
        return ""
    return translated

def translate(texts):
    sys.path.insert(0,str(ENGINE/"lib"))
    try:
        import ctranslate2
        import sentencepiece
    finally:
        sys.path.pop(0)
    # Windows installations can have non-ASCII paths.
    tokenizer = sentencepiece.SentencePieceProcessor(model_proto=(ENGINE/"sentencepiece.model").read_bytes())
    files = {f.name:f.read_bytes() for f in (ENGINE/"model").iterdir() if f.is_file()}
    model = ctranslate2.Translator("en-zh", files=files, device="cpu", intra_threads=3, compute_type="int8")
    for start in range(0,len(texts),16):
        chunk = texts[start:start+16]
        protected = [protect(text_for_model(t)) for t in chunk]
        inputs = [tokenizer.encode(text,out_type=str) for text,_ in protected]
        for original, (_,names), result in zip(chunk,protected,model.translate_batch(inputs,beam_size=3)):
            text=restore(tokenizer.decode(result.hypotheses[0]),names)
            yield original, clean(original,text)

def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()

def fields(event):
    if event["kind"] == "仓库创建":
        return
    for field,key in [("title","auto"),("excerpt","summaryZh")]:
        text = event[field]
        if not text or HAN.search(text) or not re.search("[A-Za-z]",text):
            continue
        if field=="title" and (event["zh"] or re.fullmatch(r"[\w.‑-]+",text) or
                              re.fullmatch(r"Grok (?:Voice |Code Fast )?[\d.]+(?: Fast)?",text) or
                              (event["company"]=="MiniMax" and event["kind"]=="模型发布" and not re.search(r"\b(?:introducing|announcing|released|launches|available)\b",text,re.I)) or
                              (event["kind"]=="模型发布" and re.search(r"\([\w.-]+\)$",text))):
            continue
        yield text,key

def apply(events, releases, manual):
    curated={link["url"] for r in releases if r["brief"] for link in r["links"]}
    missing = set()
    for event in events:
        for text,key in fields(event):
            if key=="summaryZh" and event["url"] in curated:
                continue
            value = manual.get(text) or auto.get(digest(text))
            if value:
                event[key] = ("" if text in manual or key=="auto" else "机译 · ") + value
            else:
                missing.add(text)
    return missing

def update(pending):
    pending = sorted(pending)
    if not pending:
        return
    try:
        new = {digest(t):zh for t,zh in translate(pending) if zh}
        if new:
            data = {**auto,**new}
            tmp = CACHE.with_suffix(".tmp")
            tmp.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=1)+"\n","utf8")
            tmp.replace(CACHE)
            auto.update(new)
        if len(new)<len(pending):
            print("::warning::Translations pending:",len(pending)-len(new))
    except Exception as exc:
        print("::warning::Offline translation unavailable, will retry:",type(exc).__name__,flush=True)

if __name__=="__main__":
    setup()
