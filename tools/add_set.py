"""把一份題庫 JSON 加進遊戲：檢查格式 → 複製到 sets/ → 更新 sets/index.json。
用法：python tools/add_set.py 我的題庫.json --id lesson2 --desc "簡述" --date 2027-01 --level B2
（--id 省略時用檔名；同 id 再執行＝更新）"""
import argparse, json, pathlib, shutil, sys
ap = argparse.ArgumentParser(); ap.add_argument("file"); ap.add_argument("--id"); ap.add_argument("--title")
ap.add_argument("--desc", default=""); ap.add_argument("--date", default=""); ap.add_argument("--level", default="")
a = ap.parse_args()
src = pathlib.Path(a.file); d = json.loads(src.read_text(encoding="utf-8"))
root = pathlib.Path(__file__).resolve().parent.parent; err = []
for w in d.get("words", []):
    for k in ("w", "pos", "zh"):  # def（英英解釋）可省略
        if not w.get(k): err.append(f"words 缺 {k}: {w}")
for kind in ("cloze", "form", "poly", "modal"):
    for i, c in enumerate(d.get(kind, [])):
        if "q" not in c or "ans" not in c or len(c.get("wrong", [])) != 3: err.append(f"{kind}[{i}] 需要 q、ans、3 個 wrong")
        elif c["ans"] in c["wrong"] or len(set(c["wrong"])) != 3: err.append(f"{kind}[{i}] 選項重複：{c['ans']}")
        elif kind in ("cloze", "form", "modal") and "___" not in c["q"]: err.append(f"{kind}[{i}] 題目沒有 ___")
if len(d.get("words", [])) and len(d["words"]) < 4: err.append("words 至少 4 個才能出干擾選項")
if err: print("\n".join(err)); sys.exit(1)
sid = a.id or src.stem; (root / "sets").mkdir(exist_ok=True)
dst = root / "sets" / f"{sid}.json"
if src.resolve() != dst.resolve(): shutil.copyfile(src, dst)
ip = root / "sets" / "index.json"; idx = json.loads(ip.read_text(encoding="utf-8")) if ip.exists() else []
old = next((e for e in idx if e["id"] == sid), {})
ent = {"id": sid, "title": a.title or d.get("title", sid), "desc": a.desc or old.get("desc", ""), "date": a.date or old.get("date", ""),
       "level": a.level or old.get("level", ""), "file": f"{sid}.json"}
idx = [e for e in idx if e["id"] != sid] + [ent]; ip.write_text(json.dumps(idx, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"OK：{sid}（單字 {len(d.get('words',[]))}、填空 {len(d.get('cloze',[]))}、詞性 {len(d.get('form',[]))}、多義 {len(d.get('poly',[]))}、句型 {len(d.get('modal',[]))}）→ git add/commit/push 後上線")
