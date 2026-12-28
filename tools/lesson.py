"""課程檔工具：檢查 → 產生單字對決題庫 → 更新 lessons/index.json。
用法：
  python tools/lesson.py check lessons/2027-01-18-night-market.json
  python tools/lesson.py build lessons/2027-01-18-night-market.json     # 檢查通過才會寫入
  python tools/lesson.py pdf   lessons/…json 輸出資料夾                  # 講義、解答、帶法 PDF（需要 Chrome）
課程檔格式見 lessons/2027-01-18-night-market.json（完整範例）。"""
import json, pathlib, re, subprocess, sys, functools, http.server, threading, tempfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
KEYS = ["warm", "words", "say", "exam", "duel"]
TYPES = {"flip", "fix", "words", "match", "role", "keep", "chain", "mc", "cloze", "order", "trans", "duel", "drill", "forms", "video", "listen", "read", "bank"}
DRILLS = {"abq", "keep", "ask", "flash", "triple", "say", "kw", "duel", "fix", "quiz", "ed", "pp", "pat", "spell", "conf", "cmd", "role"}   # lesson.html 的活動代號
norm = lambda s: re.sub(r"[^a-z0-9' ]", "", s.lower().replace("’", "'")).split()

def check(L, cfg):
    e, w = [], []
    need = lambda c, m: c or e.append(m)
    for k in ("id", "class", "date", "title", "level", "exam", "focus", "goal", "words", "steps", "duel"): need(L.get(k), f"缺 {k}")
    if e: return e, w
    need(re.fullmatch(r"\d{4}-\d\d-\d\d-[a-z0-9-]+", L["id"]) and L["id"].startswith(L["date"]), "id 要是 日期-英文名，例 2026-12-28-night-market")
    need(L["class"] in [c["id"] for c in cfg["classes"]], f"班級 {L['class']} 不在 lessons/config.json")
    need(L["exam"] in cfg["exams"], f"考試 {L['exam']} 不在 lessons/config.json")
    need([s["key"] for s in L["steps"]] == KEYS, f"steps 要依序是 {KEYS}")
    W = L["words"]; need(8 <= len(W) <= 24, f"單字 {len(W)} 個，建議 8–24"); need(len({x['w'] for x in W}) == len(W), "單字重複")
    for x in W:
        for k in ("w", "pos", "zh", "def", "ex"): need(x.get(k), f"單字 {x.get('w')} 缺 {k}")
        need(any(re.search(r"\b" + re.escape(f[:2].lower()), x.get("ex", "").lower()) for f in [x["w"], *x.get("forms", x["w"]).split(" – ")]), f"例句沒有用到 {x['w']}")
        need("forms" not in x or len(x["forms"].split(" – ")) == 3, f"{x['w']} 的 forms 要寫成 go – went – gone")
        need(not re.search(rf"\b{re.escape(x['w'].lower())}\b", x.get("def", "").lower()), f"{x['w']} 的英文解釋裡出現答案")
    def mc(x, where, blank=True):
        a, b = x.get("ans"), x.get("wrong", [])
        need(a and len(b) == 3 and len({a, *b}) == 4, f"{where}：要 1 個答案＋3 個不同的錯誤選項"); need(not blank or x.get("q", "").count("___") == 1, f"{where}：題目要剛好一個 ___")
        if a and b and len(a) > 1.8 * max(map(len, b)) and len(a) > 20: w.append(f"{where}：正解明顯比其他選項長，容易被猜到")
    for s in L["steps"]:
        need(any(not a.get("swap") for a in s["acts"]), f"{s['key']} 沒有主要活動"); need(1 <= s.get("min", 0) <= 40, f"{s['key']} 分鐘數不對")
        for k in ("do", "say", "watch", "exam"): need(s.get("guide", {}).get(k), f"{s['key']} 的 guide 缺 {k}")
        for a in s["acts"]:
            t, n = a["type"], f"{s['key']}/{a.get('title')}"; need(t in TYPES, f"{n}：沒有 {t} 這種活動"); it = a.get("items", [])
            if t == "listen": [(mc(x, f"{n} #{i+1}", False), need(x.get("script") and x.get("q"), f"{n} #{i+1}：缺 script 或 q")) for i, x in enumerate(it)]
            if t == "read": need(a.get("text") and it, f"{n}：缺文章或題目"); [(mc(x, f"{n} #{i+1}", False), need(x.get("q"), f"{n} #{i+1}：缺題目")) for i, x in enumerate(it)]
            if t == "bank":
                b, z = a.get("bank", []), [x.get("ans") for x in it]
                need(len(set(b)) == len(b) > len(z) and set(z) <= set(b) and len(set(z)) == len(z), f"{n}：bank 要包含每個答案各一次，再多 1–2 個選項，不可重複"); need(re.findall(r"\((\d+)\)", a.get("text", "")) == [str(i+1) for i in range(len(it))], f"{n}：文章編號和題數不合")
            if t == "mc": [mc(x, f"{n} #{i+1}") for i, x in enumerate(it)]
            if t == "cloze":
                [mc(x, f"{n} #{i+1}", False) for i, x in enumerate(it)]; need(re.findall(r"\((\d+)\)", a["text"]) == [str(i+1) for i in range(len(it))], f"{n}：文章編號和題數不合")
            if t == "order":
                for x in it:
                    need(norm(" ".join(x["chunks"])) == norm(x["ans"]), f"{n}：依序排好的 chunks 拼不出答案 → {x['ans']}")
                    if sum(c[0].isupper() and not c.startswith("I") for c in x["chunks"]) > 1: w.append(f"{n}：有兩個大寫開頭的片段，確認只有一種排法")
            if t == "trans": [need(x.get("zh") and x.get("en"), f"{n}：缺中文或英文") for x in it]
            if t == "video": need(re.fullmatch(r"[\w-]{11}", a.get("yt", "")) and a.get("how"), f"{n}：要有 11 碼的 yt 和 how（看影片時要找什麼）")
            if t == "drill": need(a.get("t") in DRILLS and a.get("how"), f"{n}：t 要是 {sorted(DRILLS)} 之一，並寫 how（一句操作說明）")
            if t == "forms": need(all(any(x["w"] == k and x.get("forms") for x in W) for g in a["groups"] for k in g["words"]), f"{n}：有動詞不在 words 或缺 forms")
            if t in ("flip",): [need(x.get("front") and x.get("back"), f"{n}：卡片缺一面") for x in it]
            if t == "fix": [need(x.get("bad") != x.get("good") and x.get("why"), f"{n}：錯句和正句相同，或缺理由") for x in it]
            if t == "role": [need(len(c["lines"]) >= 4 and any("[[" in l[1] for l in c["lines"]) and c.get("ideas"), f"{n}：{c['title']} 台詞太少、沒有 [[ ]] 或缺 ideas") for c in a["scenes"]]
    for k in ("cloze", "form", "modal"): [mc(x, f"duel.{k} #{i+1}") for i, x in enumerate(L["duel"].get(k, []))]
    need(sum(len(L["duel"].get(k, [])) for k in ("cloze", "form", "modal")) >= 10, "duel 題目少於 10 題")
    S = L.get("sheet")
    if S:
        b = S["bank"]; need(all(x["ans"] in b["words"] and x["q"].count("___") == 1 for x in b["items"]), "講義 Part 1：答案不在框內或空格數不對"); need(len({x["ans"] for x in b["items"]}) == len(b["items"]) == len(b["words"]) - 2, "講義 Part 1：框內要比題目多 2 個字，答案不可重複")
        need(len(re.findall(r"\(\d+\) \{", S["verbs"]["text"])) == len(S["verbs"]["ans"]), "講義 Part 2：空格和答案數不合")
        [mc(x, f"閱讀 #{i+1}", False) for i, x in enumerate(S["reading"]["items"])]; [mc(x, f"公告 #{i+1}", False) for i, x in enumerate(S.get("notice", {}).get("items", []))]
        n = len(norm(" ".join(S["reading"]["paras"]))); (90 <= n <= 430) or w.append(f"閱讀文章 {n} 字，太短或太長")
    return e, w

def build(L):
    m = sum(s["min"] for s in L["steps"])
    fix = lambda s: s.replace("’", "'")
    pos = {"adj": "adj", "v": "v", "n": "n"}
    clean = lambda a: [{k: ([fix(t) for t in v] if isinstance(v, list) else fix(v)) for k, v in x.items()} for x in a]
    d = {"title": L["title"], "subtitle": L["focus"], "labels": {"form": "動詞變化"}, "words": [{"w": x["w"], "pos": pos.get(x["pos"], "n"), "zh": x["zh"], "def": x["def"]} for x in L["words"]],
         "cloze": clean(L["duel"].get("cloze", [])), "form": clean(L["duel"].get("form", [])), "poly": [], "modal": clean(L["duel"].get("modal", []))}
    dump = lambda p, x: p.write_text(json.dumps(x, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")
    dump(ROOT / "sets" / f"{L['id']}.json", d)
    def upsert(p, ent):
        a = json.loads(p.read_text(encoding="utf-8")) if p.exists() else []; dump(p, [x for x in a if x["id"] != ent["id"]] + [ent])
    upsert(ROOT / "sets" / "index.json", {"id": L["id"], "title": L["title"], "desc": f"{len(L['words'])} 字・{L['focus']}・" + "、".join(x["w"] for x in L["words"][:4]) + "…", "date": L["date"][:7], "level": L["level"].replace("–", "-"), "file": f"{L['id']}.json"})
    upsert(ROOT / "lessons" / "index.json", {"id": L["id"], "class": L["class"], "date": L["date"], "title": L["title"], "exam": L["exam"], "focus": L["focus"], "words": len(L["words"]), "minutes": m})
    (ROOT / "index.html").write_bytes((ROOT / "teach.html").read_bytes())   # 首頁＝今天的課（index.html 和 teach.html 同一份）
    print(f"OK：{L['title']}　{len(L['words'])} 字、{m} 分鐘 → lessons/index.json、sets/{L['id']}.json")

def pdf(L, out):
    out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True)
    h = functools.partial(type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h); threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}/"
    for name, url in (("講義_學生", f"sheet.html?l={L['id']}"), ("講義_解答", f"sheet.html?l={L['id']}&key=1"), ("帶法_via", f"guide.html?l={L['id']}")):
        if name.startswith("講義") and not L.get("sheet"): continue
        f = out / f"{L['id']}_{name}.pdf"
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
            subprocess.run([r"C:\Program Files\Google\Chrome\Application\chrome.exe", "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--user-data-dir={t}", "--virtual-time-budget=8000", f"--print-to-pdf={f}", base + url], check=True, capture_output=True)
        print(f)
    srv.shutdown()

if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("check", "build", "pdf"): sys.exit(__doc__)
    L = json.loads(pathlib.Path(sys.argv[2]).read_text(encoding="utf-8")); cfg = json.loads((ROOT / "lessons/config.json").read_text(encoding="utf-8"))
    e, w = check(L, cfg)
    for x in w: print("注意：", x)
    if e: print("\n".join("錯誤： " + x for x in e)); sys.exit(1)
    if sys.argv[1] == "check": print("檢查通過")
    elif sys.argv[1] == "build": build(L)
    else: pdf(L, sys.argv[3])
