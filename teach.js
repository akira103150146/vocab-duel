/* via 的上課頁：首頁 → 課程總覽 → 白板帶課（五步驟）→ 下課報告 */
let CFG, INDEX, L = null;          // 設定、課程清單、目前課程
let run = null;                    // 上課狀態（存 localStorage，重新整理可接續）
let swap = {};                     // 這一步改用哪個活動：{步驟: 活動編號}
let hint = store.get("vt_hint", false), tick = null, paused = false, fitZ = 0;

/* ================= 首頁 ================= */
const clsOf = id => CFG.classes.find(c => c.id === id) || {name: id};
const examOf = l => CFG.exams[l.exam] || {name: l.exam, about: "", parts: []};
const go = q => { history.pushState(null, "", q ? "?" + q : location.pathname); route(); };
function link(text, cls, fn) { const b = el("button", cls, text); b.onclick = fn; return b; }

/* 首頁＝今天的課：每班取今天或之後最近的一堂（都過了就取最後一堂）；今天有兩班以上的課時讓外師選班 */
function todayLesson() {
  const t = today(), per = CFG.classes.map(c => { const a = INDEX.filter(l => l.class === c.id).sort((x, y) => x.date < y.date ? -1 : 1); return a.find(l => l.date >= t) || a[a.length - 1]; }).filter(Boolean);
  const choices = INDEX.filter(l => l.date === t);   // 今天所有的課（同一班排了兩堂也要都列出來）
  const pick = choices[0] || per.sort((x, y) => Math.abs(new Date(x.date) - new Date(t)) - Math.abs(new Date(y.date) - new Date(t)))[0] || null;
  return {pick, label: pick ? dayLabel(pick.date) : "", choices};
}
const dayLabel = d => d === today() ? "Today" : d > today() ? "Next: " + niceDate(d) : niceDate(d);
const SITE = "九章英文教學系統";   // 分頁標題
const SHOW_ALL = false;   // 外師畫面先不顯示 All lessons 入口（過去的課、之後的課、單字對決、動詞遊戲）；老師自己打 ?all=1 還是能開。要恢復改 true
const minor = (cls, ...kids) => { const d = el("div", "minor" + (cls ? " " + cls : "")); d.append(...kids); return d; };
function chooseClass(list) {   // 今天有兩班以上的課
  document.title = SITE;
  const p = $("page"); p.innerHTML = "";
  const top = el("div", "top"); top.append(el("h1", "", "Today's lessons"), el("span", "soft", niceDate(today()))); p.append(top);
  list.forEach(l => { const b = link("", "row", () => go("l=" + l.id)); b.innerHTML = `<b>${esc(clsOf(l.class).name)}</b><small>${esc(l.title)} · ${l.minutes} min</small>`; p.append(b); });
  if (SHOW_ALL) p.append(minor("end", link("All lessons ›", "", () => go("all=1"))));
}

function allLessons() {
  document.title = SITE;
  const p = $("page"), t = today();
  p.innerHTML = "";
  const top = el("div", "top");
  top.append(el("h1", "", "All lessons"), el("span", "soft", niceDate(t)));
  p.append(top);
  // 每班最近的一堂：今天或之後最近的，沒有就用最後一堂
  const side = el("div", "side"), row = el("div", "hometop");
  side.innerHTML = `<a href="duel.html"><b>Word duel</b><small>All word lists. Students can play on their phones.</small></a><a href="lesson.html"><b>Verb drills</b><small>18 whiteboard games for tenses and verb forms.</small></a><a href="verbs.html"><b>Verb games</b><small>Three quick games for one player.</small></a>`;
  const next = CFG.classes.map(c => { const a = INDEX.filter(l => l.class === c.id).sort((x, y) => x.date < y.date ? -1 : 1); return a.find(l => l.date >= t) || a[a.length - 1]; })
    .filter(Boolean).sort((x, y) => Math.abs(new Date(x.date) - new Date(t)) - Math.abs(new Date(y.date) - new Date(t)));
  if (!next.length) p.append(el("div", "card", "No lesson yet. Ask the agent to prepare one."));
  next.forEach((l, i) => {
    if (i === 1) p.append(el("h2", "", "Other classes"));
    if (i) { const b = link("", "row", () => go("l=" + l.id)); b.innerHTML = `<b>${esc(clsOf(l.class).name)}</b><small>${esc(l.title)} · ${niceDate(l.date)}</small>`; p.append(b); return; }
    const c = el("div", "card hero");
    c.innerHTML = `<span class="tag">${esc(clsOf(l.class).name)}</span><span class="tag">Exam: ${esc(examOf(l).name)}</span><span class="soft">${l.date === t ? "Today" : niceDate(l.date)}</span><h1>${esc(l.title)}</h1><div class="soft">${l.words} words · ${esc(l.focus)} · ${l.minutes} minutes</div>`;
    c.append(link("Open this lesson", "btn", () => go("l=" + l.id)));
    row.append(c, side); p.append(row);
  });
  if (!next.length) { row.append(side); p.append(row); }
  const list = (name, a) => { if (!a.length) return; p.append(el("h2", "", name)); a.forEach(l => { const b = link("", "row", () => go("l=" + l.id)); b.innerHTML = `<b>${esc(l.title)}</b><small>${esc(clsOf(l.class).name)} · ${niceDate(l.date)}</small>`; p.append(b); }); };
  const rest = INDEX.filter(l => !next.includes(l)).sort((a, b) => a.date < b.date ? -1 : 1);
  list("Coming up", rest.filter(l => l.date >= t)); list("Past lessons", rest.filter(l => l.date < t).reverse());
  p.append(minor("end", link("‹ Today's lesson", "", () => go(""))));
}

/* ================= 課程總覽 ================= */
const lastReview = () => { const r = store.get("vt_review_" + L.class, null); return r && r.lesson !== L.id ? r.items : []; };
function overview() {
  document.title = SITE;
  const p = $("page"), mins = L.steps.reduce((a, s) => a + s.min, 0), back = lastReview(); p.innerHTML = "";
  const top = el("div", "top"); top.append(el("h1", "", L.title), el("span", "soft", `${clsOf(L.class).name} · ${dayLabel(L.date)} · ${mins} min`)); p.append(top);
  const c = el("div", "card"); c.append(el("div", "", "Goal: " + L.goal));
  const ul = el("ul", "steps");
  L.steps.forEach((s, i) => {
    const li = el("li"), acts = s.acts.filter(a => !a.swap && !(a.type === "flip" && !a.items.length)).map(a => a.title).join(", ");
    const extra = s.key === "warm" && back.length ? ` · ${back.length} from last time` : s.key === "exam" && L.sheet ? " · Handout Part 3" : "";
    li.innerHTML = `<i>${i + 1}</i><div><b>${esc(CFG.steps[s.key].name)}</b><small>${esc(acts + extra)}</small></div><span>${s.min} min</span>`; ul.append(li);
  });
  c.append(ul);
  const saved = store.get("vt_run", null), can = saved && saved.id === L.id && Date.now() - saved.start < 8 * 36e5 && !saved.done;
  if (can) c.append(link("Continue", "btn big", () => start(saved)));
  c.append(link(can ? "Start again" : "Start", can ? "btn w" : "btn big", () => start()));
  p.append(c);
  // 上課前的資料：一行小連結（帶法、講義；有來源網址時加 Source；沒有系統講義的課列出老師印的紙本）
  const a = (t, href) => Object.assign(el("a", "", t), {href, target: "_blank", rel: "noopener"});
  const k = minor("", "Before class:", a("Teacher guide", `guide.html?l=${L.id}`));
  if (L.sheet) k.append("·", a("Student handout", `sheet.html?l=${L.id}`));
  if (L.source && /^https?:/.test(L.source.url || "")) k.append("·", a("Source", L.source.url));
  p.append(k);
  if (L.paper) p.append(minor("", "On paper: " + L.paper.join(" · ")));
  if (SHOW_ALL) p.append(minor("end", link("All lessons ›", "", () => go("all=1"))));
}

/* ================= 上課 ================= */
const step = () => L.steps[run.s], pathOf = s => swap[s] !== undefined ? [swap[s]] : L.steps[s].acts.map((a, i) => i).filter(i => { const a = L.steps[s].acts[i]; return !a.swap && !(a.type === "flip" && !flipItems(a).length); });
const act = () => step().acts[pathOf(run.s)[run.a]];
const cid = () => [run.s, pathOf(run.s)[run.a], run.i].join("-");      // 目前這一張的代號
const st = () => run.st[cid()] || (run.st[cid()] = {});                 // 目前這一張的作答狀態
const save = () => store.set("vt_run", run);
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function full(on) { try { const d = document, e = d.documentElement, r = on ? (e.requestFullscreen || e.webkitRequestFullscreen).call(e) : isFull() ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : 0; if (r && r.catch) r.catch(() => {}); } catch (x) {} }

function start(old) {
  swap = old ? old.swap || {} : {};
  run = old || {id: L.id, start: Date.now(), s: 0, a: 0, i: 0, st: {}, used: {}, miss: {}, stars: 0, seed: Math.random(), score: {}, max: 0, back: lastReview().slice(0, 6), swap};
  document.body.classList.add("on"); full(true); paused = false; guard();
  clearInterval(tick); tick = setInterval(() => { if (!paused && !document.hidden) { run.used[run.s] = (run.used[run.s] || 0) + 1; if (run.used[run.s] % 5 === 0) save(); drawTime(); } }, 1000);
  draw(true);
}
function leave() { clearInterval(tick); drill(null); document.body.classList.remove("on"); $("sheet").classList.remove("open"); full(false); unguard(); route(); }
/* 瀏覽器／白板的「上一頁」：上課時等於 ❮，不會被踢出白板。
   上課中在網址後面墊幾格同網址的歷史紀錄（最多 4 格，state.board＝第幾格），按一次上一頁用掉一格、退一張。
   只在外師點畫面或按鍵時補格：Chrome 會跳過「沒有使用者操作就加上去」的紀錄，按上一頁時才補會被跳過。離開白板時一次收回。 */
let skipPop = false, seen = 0;                       // seen：目前所在的格子，用來分辨上一頁和下一頁
const depth = () => (history.state && history.state.board) || 0;
function guard() { if (document.body.classList.contains("on") && depth() < 4) history.pushState({board: depth() + 1}, "", location.href); seen = depth(); }
function unguard() { const n = depth(); if (n) { skipPop = true; history.go(-n); } }
function onBack() {
  if (depth() && $("sheet").classList.contains("open")) { $("sheet").classList.remove("open"); return; }   // 格子用完時選單一直開著：再按就會離開網頁
  if (depth() && !$("bback").disabled) back(); else $("bmore").onclick();   // 墊的格子用完或已在第一張：打開選單（可以從這裡離開）
}

/* 每種活動：n＝有幾張、draw＝畫一張、rev＝要不要先按「Show answer」、pick＝要先作答 */
const wordOf = k => L.words.find(w => w.w === k);
const slots = (t, off) => esc(t).replace(/\[\[(.+?)\]\]/g, (m, x) => `<span class="slot${off ? " off" : ""}">${x}</span>`);
const flipItems = a => a.type === "flip" && !a.swap ? [...run.back.map(x => ({...x, last: true})), ...a.items] : a.items;
const speakBtn = t => { const b = el("button", "speak", "🔊"); b.setAttribute("aria-label", "Listen"); b.onclick = () => say(t); return b; };
function options(box, opts, ans, onPick) {
  const g = el("div", "opts"), s = st();
  opts.forEach(o => { const b = el("button", "opt", o); if (s.pick) { if (o === ans) b.classList.add("right"); else if (o === s.pick) b.classList.add("wrong"); }
    b.onclick = () => { if (s.pick) return; s.pick = o; if (o !== ans) flag(true); if (onPick) onPick(o === ans); draw(); }; g.append(b); });
  box.append(g);
}
const R = {
  flip: {n: a => flipItems(a).length, rev: true, key: (a, i) => flipItems(a)[i].back, draw(box, a, i, r) {
    const x = flipItems(a)[i]; box.append(el("div", "why", x.last ? "From last time" : a.ask || ""), el("div", x.front.length > 24 ? "mid" : "big", x.front), el("div", "zh", hint ? x.zh || "" : ""));
    const d = el("div", (x.back.length > 24 ? "mid" : "big") + " ans" + (r ? "" : " hid"), x.back); if (r) d.append(speakBtn(x.back)); box.append(d); }},
  fix: {n: a => a.items.length, rev: true, key: (a, i) => a.items[i].k || a.items[i].good, draw(box, a, i, r) {
    const x = a.items[i]; box.append(el("div", "why", "Find the mistake and fix it."), el("div", "mid ans", x.bad)); const g = el("div", "mid good" + (r ? "" : " hid"), x.good); if (r) g.append(speakBtn(x.good)); box.append(g, el("div", "why" + (r ? "" : " hid"), x.why)); }},
  words: {n: () => L.words.length, rev: true, key: (a, i) => L.words[i].w, draw(box, a, i, r) {
    const w = L.words[i]; box.append(el("div", "pic", w.pic || ""), el("div", "mid", w.def)); const d = el("div", "big ans" + (r ? "" : " hid"), w.w); if (r) d.append(speakBtn(w.w + ". " + w.ex));
    box.append(d, el("div", "zh" + (r && hint ? "" : " hid"), w.zh), el("div", "mid" + (r ? "" : " hid"), w.ex)); }},
  drill: {n: () => 1, draw() {}}, video: {n: () => 1, draw() {}},
  forms: {n: a => a.groups.length * 2, rev: true, draw(box, a, i, r) {   // 三態：先看著唸，再遮起來說
    const G = a.groups[i / 2 | 0], mem = i % 2, g = el("div", "forms"); box.append(el("div", "why", G.name + (mem ? " · Now from memory!" : " · Listen and repeat")));
    ["base", "past", "past participle"].forEach(t => g.append(el("i", "", t)));
    G.words.forEach(k => wordOf(k).forms.split(" – ").forEach((f, n) => g.append(el(n ? "b" : "span", n && mem && !r ? "hid" : "", f)))); box.append(g);
    box.append(speakBtn(G.say || G.words.map(k => wordOf(k).forms.replace(/ – /g, ", ")).join(". "))); }},
  match: {n: () => Math.ceil(L.words.length / 4), ready: (a, i) => (st().done || []).length >= L.words.slice(i * 4, i * 4 + 4).length, draw(box, a, i) {
    const s = st(), W = L.words.slice(i * 4, i * 4 + 4); s.done = s.done || []; box.append(el("div", "why", "Tap a word, then tap its meaning."));
    const g = el("div", "opts"); g.style.gridTemplateColumns = "2fr 5fr"; const A = mix(W, run.seed + "a" + i), B = mix(W, run.seed + "b" + i);
    A.forEach((w, n) => { const l = el("button", "opt" + (s.done.includes(w.w) ? " right" : s.sel === w.w ? " sel" : ""), w.w); l.onclick = () => { if (!s.done.includes(w.w)) { s.sel = w.w; draw(); } };
      const m = B[n], q = el("button", "opt" + (s.done.includes(m.w) ? " right" : s.bad === m.w ? " wrong" : ""), m.def); q.style.fontSize = "24px";
      q.onclick = () => { if (!s.sel || s.done.includes(m.w)) return; if (s.sel === m.w) { s.done.push(m.w); s.sel = s.bad = null; } else { s.bad = m.w; flag(true, s.sel); } draw(); }; g.append(l, q); });
    box.append(g); }},
  role: {n: a => a.scenes.length * 3, draw(box, a, i) {
    const s = a.scenes[i / 3 | 0], k = i % 3; box.append(el("div", "why", s.title + " · " + ["Read it together", "Now without the key words", "Swap roles. Use your own ideas!"][k]));
    const g = el("div", "lines"); s.lines.forEach(([w, t]) => { const n = el("i", w, s[w]), d = el("div"); d.innerHTML = slots(t, k > 0); g.append(n, d); }); box.append(g);
    if (k === 2) { const d = el("div", "ideas"); s.ideas.forEach(x => d.append(el("span", "", x))); box.append(d); }
    if (k === 0) box.append(speakBtn(s.lines.map(l => l[1].replace(/\[\[|\]\]/g, "")).join(" "))); }},
  keep: {n: a => a.items.length, rev: true, draw(box, a, i, r) {
    const x = a.items[i]; const l = el("div", "mid", x.line); l.append(speakBtn(x.line)); box.append(el("div", "why", "React first, then ask a question."), l, el("div", "big ans" + (r ? "" : " hid"), x.react), el("div", "mid ans" + (r ? "" : " hid"), x.ask), el("div", "why" + (r ? "" : " hid"), "One good answer. Others can be right too.")); }},
  chain: {n: a => a.items.length, rev: true, draw(box, a, i, r) {
    const d = el("div", "strip"); a.items.forEach((x, n) => d.append(el("div", n === i ? "on" : "", x.pic))); const x = a.items[i];
    box.append(el("div", "why", "Tell the story. One sentence each."), d, el("div", "big", x.verb), el("div", "mid ans" + (r ? "" : " hid"), x.model)); }},
  mc: {n: a => a.items.length, pick: true, key: (a, i) => a.items[i].k || a.items[i].ans, draw(box, a, i) {
    const x = a.items[i], q = el("div", "mid"); q.innerHTML = esc(x.q).replace("___", st().pick ? `<span class="good">${esc(x.ans)}</span>` : '<span class="blank"></span>'); if (x.q.includes("\n")) q.style.cssText = "text-align:left;width:fit-content;margin:8px auto";
    box.append(q); options(box, mix([x.ans, ...x.wrong], run.seed + cid()), x.ans); box.append(el("div", "why" + (st().pick ? "" : " hid"), x.why || "·")); }},
  cloze: {n: a => a.items.length, pick: true, key: (a, i) => a.items[i].k || a.items[i].ans, draw(box, a, i) {
    const p = el("div", "para"); p.innerHTML = esc(a.text).replace(/\((\d+)\)/g, (m, n) => { n = +n - 1; const done = n < i || (n === i && st().pick); return done ? `<b class="good">${esc(a.items[n].ans)}</b>` : n === i ? `<b>(${n + 1}) ____</b>` : `(${n + 1}) ____`; });
    const x = a.items[i]; box.append(p); options(box, mix([x.ans, ...x.wrong], run.seed + cid()), x.ans); box.append(el("div", "why" + (st().pick ? "" : " hid"), x.why || "·")); }},
  listen: {n: a => a.items.length, pick: true, key: (a, i) => a.items[i].k || a.items[i].ans, draw(box, a, i) {   // 先聽再選；選完才出現文字
    const x = a.items[i], s = st(), b = el("button", "listen", "🔊 Listen"); b.onclick = () => talk(x.script);
    box.append(el("div", "why", SPEECH ? "Listen twice, then choose." : "Read the script aloud twice, then students choose."), b, el("div", "mid", x.q)); options(box, mix([x.ans, ...x.wrong], run.seed + cid()), x.ans);
    const d = el("div", "script" + (s.pick || !SPEECH ? "" : " hid"), x.script); box.append(d); }},   // 朗讀關掉時 via 自己唸
  read: {n: a => a.items.length, pick: true, key: (a, i) => a.items[i].k || a.items[i].ans, draw(box, a, i) {
    const x = a.items[i], p = el("div", "para note"); if (a.head) p.append(el("b", "", a.head)); p.append(el("div", "", a.text.replace(/\n\s*\n/g, "\n")));
    const two = el("div", "two"), q = el("div"); two.append(p, q); box.append(two); q.append(el("div", "mid", x.q)); options(q, mix([x.ans, ...x.wrong], run.seed + cid()), x.ans); q.append(el("div", "why" + (st().pick ? "" : " hid"), x.why || "·")); }},
  bank: {n: a => a.items.length, pick: true, key: (a, i) => a.items[i].k || a.items[i].ans, draw(box, a, i) {   // 文意選填、篇章結構：用過的選項會拿掉
    const p = el("div", "para"), x = a.items[i]; p.innerHTML = esc(a.text).replace(/\((\d+)\)/g, (m, n) => { n = +n - 1; return n < i || (n === i && st().pick) ? `<b class="good">${esc(a.items[n].ans)}</b>` : n === i ? `<b>(${n + 1}) ____</b>` : `(${n + 1}) ____`; });
    box.append(p); options(box, mix(a.bank, run.seed + a.title).filter(o => !a.items.slice(0, i).some(y => y.ans === o)), x.ans);
    const g = box.lastChild; g.classList.add(Math.max(...a.bank.map(o => o.length)) > 30 ? "one" : "small"); box.append(el("div", "why" + (st().pick ? "" : " hid"), x.why || "·")); }},
  order: {n: a => a.items.length, rev: true, key: (a, i) => a.items[i].k || a.items[i].ans, draw(box, a, i, r) {
    const x = a.items[i], s = st(), n = x.chunks.length; s.put = s.put || []; let ord, t = 0; do ord = mix(x.chunks.map((c, j) => j), run.seed + cid() + t++); while (ord.every((v, j) => v === j) && t < 9);
    box.append(el("div", "why", "Tap the parts in the right order. Tap again to take one back."));
    const b = el("div", "build"); s.put.forEach(j => { const c = el("button", "chunk", x.chunks[j]); c.onclick = () => { if (!r) { s.put = s.put.filter(v => v !== j); draw(); } }; b.append(c); }); box.append(b);
    const g = el("div", "build"); g.style.border = 0; ord.filter(j => !s.put.includes(j)).forEach(j => { const c = el("button", "chunk", x.chunks[j]); c.onclick = () => { if (r) return; s.put.push(j); if (s.put.length === n) { s.ok = s.put.every((v, k) => v === k); s.rev = true; if (!s.ok) flag(true); } draw(); }; g.append(c); }); box.append(g);
    const d = el("div", "mid " + (s.ok ? "good" : "ans") + (r ? "" : " hid"), x.ans); if (r) d.append(speakBtn(x.ans)); box.append(d); }},
  trans: {n: a => a.items.length, rev: true, key: (a, i) => a.items[i].k || a.items[i].en, draw(box, a, i, r) {
    const x = a.items[i], z = el("div", "mid", x.zh); z.style.fontFamily = "var(--zh)"; box.append(el("div", "why", "Write it on the handout first."), z, el("div", "why", x.hint ? "Use: " + x.hint : ""), el("div", "mid ans" + (r ? "" : " hid"), x.en));
    (x.alt || []).forEach(t => box.append(el("div", "why" + (r ? "" : " hid"), "Also right: " + t))); }},
  duel: {n: a => a.n + 1, pick: true, key: (a, i) => duelQ(a)[i] && duelQ(a)[i].k, draw(box, a, i) {
    const key = run.s + "-" + a.mode, sc = run.score[key] || (run.score[key] = {r: 0, b: 0, hp: a.n - 3}), Q = duelQ(a), turn = i % 2 ? "b" : "r", boss = a.mode === "boss";
    if (boss) box.append(el("div", "hearts", "♥".repeat(Math.max(0, sc.hp)) + "♡".repeat(a.n - 3 - Math.max(0, sc.hp))));
    else { const t = el("div", "teams"); [["r", "Red "], ["b", "Blue "]].forEach(([k, n]) => t.append(el("span", k + (i < a.n && k === turn ? " turn" : ""), n + sc[k]))); box.append(t); }
    if (i >= a.n || (boss && sc.hp <= 0 && !st().pick)) { box.append(el("div", "pic", "🏆"), el("div", "big", boss ? (sc.hp <= 0 ? "You beat the boss!" : "The boss got away!") : sc.r === sc.b ? "It’s a tie!" : (sc.r > sc.b ? "Red" : "Blue") + " team wins!")); st().pick = st().pick || "-"; return; }
    const x = Q[i], q = el("div", "mid"); q.innerHTML = esc(x.q).replace("___", st().pick ? `<span class="good">${esc(x.ans)}</span>` : '<span class="blank"></span>'); box.append(el("div", "why", x.tag), q);
    options(box, x.opts, x.ans, ok => { if (ok) boss ? sc.hp-- : sc[turn]++; }); }}
};
/* 對決題：單字、句子填空、動詞變化、句型輪流出，不重複考同一個字 */
function duelQ(a) {
  if (duelQ.c && duelQ.seed === run.seed && duelQ.n === a.n) return duelQ.c;
  const s = run.seed + "duel", d = L.duel || {}, W = L.words, near = w => mix(W.filter(x => x !== w), s + w.w).sort((x, y) => (y.pos === w.pos) - (x.pos === w.pos)).slice(0, 3).map(x => x.w);
  const pool = [
    mix(W, s + 1).map((w, i) => ({tag: "Which word is it?", q: hint && i % 2 ? w.zh : w.def, ans: w.w, opts: [w.w, ...near(w)], k: w.w})),
    mix(d.cloze || [], s + 2).map(c => ({tag: "Fill in the blank", q: c.q, ans: c.ans, opts: [c.ans, ...c.wrong], k: (W.find(w => c.ans.slice(0, 3) === w.w.slice(0, 3)) || {w: c.ans}).w})),
    mix(d.form || [], s + 3).map(c => ({tag: "Verb form", q: c.q, ans: c.ans, opts: [c.ans, ...c.wrong], k: c.ans})),
    mix(d.modal || [], s + 4).map(c => ({tag: "Sentence pattern", q: c.q, ans: c.ans, opts: [c.ans, ...c.wrong], k: c.k || c.ans}))];
  const out = [], used = new Set(); let t = 0;
  while (out.length < a.n && pool.some(p => p.length)) { const p = pool[t++ % 4], x = p.shift(); if (!x || used.has(x.k)) continue; used.add(x.k); x.opts = mix(x.opts, s + out.length); out.push(x); }
  a.n = out.length; duelQ.c = out; duelQ.seed = run.seed; duelQ.n = a.n; return out;
}

/* 動詞練習：把 lesson.html 的一個活動放進這一步。畫面重畫時不重新載入，分數才不會不見 */
function drill(a) {
  const d = $("drill"), key = a ? run.s + "-" + run.a + "-" + (a.t || a.yt) : ""; document.body.classList.toggle("drill", !!a);
  if (d.dataset.k === key) return; d.dataset.k = key; d.innerHTML = ""; if (!a) return;
  const p = el("p"), f = el("iframe"); p.append(el("b", "", a.title), a.how || ""); f.title = a.title; f.allow = "autoplay; screen-wake-lock";
  if (a.type === "video") { f.allow = "autoplay; encrypted-media; fullscreen"; f.referrerPolicy = "strict-origin-when-cross-origin"; }
  f.src = a.type === "video" ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(a.yt)}?rel=0&cc_load_policy=1&cc_lang_pref=en&start=${a.start | 0}${a.end ? "&end=" + (a.end | 0) : ""}`
    : `lesson.html?embed=1&t=${a.t}&p=${a.p || "w1"}&m=${a.m || ""}&h=${hint ? 1 : 0}`; d.append(p, f);
  if (a.type === "drill") f.onload = () => { try { ["click", "keydown"].forEach(t => f.contentWindow.addEventListener(t, e => { if (e.isTrusted) guard(); }, true)); } catch (e) {} };   // 在練習裡點，也補上一頁的格子
}
window.drillMiss = (k, c) => { if (run && !run.done) { run.miss[k] = c; save(); } };   // 練習裡答錯的，也進下次暖身

/* 念對話：W／M 兩種聲音（沒有第二種聲音時用高低音分開） */
function talk(t) {
  try { speechSynthesis.cancel(); const V = speechSynthesis.getVoices().filter(v => /^en[-_]US/.test(v.lang));
    t.split("\n").forEach(l => { const m = /^(\w+):\s*/.exec(l), man = m && /^(M|B|Man|Boy)$/.test(m[1]), u = new SpeechSynthesisUtterance(l.slice(m ? m[0].length : 0)); u.lang = "en-US"; u.rate = .85; u.pitch = man ? .75 : 1.15;
      const v = V.find(v => (man ? /guy|david|mark|male|andrew|brian/i : /aria|zira|jenny|female|ava|emma|samantha/i).test(v.name) && !(man && /female/i.test(v.name))); if (v) { u.voice = v; u.pitch = 1; } speechSynthesis.speak(u); }); } catch (e) {}
}

/* 標記「下次複習」：存成可以直接拿來暖身的卡片 */
function card(k) {
  const w = wordOf(k); if (w) return {front: w.def, back: w.w, zh: w.zh};
  const a = act(), x = (a.items || [])[run.i] || {}, y = a.type === "flip" ? flipItems(a)[run.i] : null, d = a.type === "duel" ? duelQ(a)[run.i] : null;
  if (y) return {front: y.front, back: y.back, zh: y.zh || ""};
  if (d) return {front: d.q, back: d.ans, zh: ""};
  return {front: x.bad || (x.script ? x.script + "\n" + x.q : x.q) || x.zh || (x.chunks ? mix(x.chunks, k).join(" / ") : k), back: x.good || x.ans || x.en || k, zh: ""};
}
const curKey = () => { const r = R[act().type]; return r.key ? r.key(act(), run.i) : null; };
function flag(on, k) { k = k || curKey(); if (!k) return; if (on) run.miss[k] = card(k); else delete run.miss[k]; save(); }

/* 畫面 */
const count = () => R[act().type].n(act());
const needRev = () => R[act().type].rev && !st().rev && !(act().type === "forms" && run.i % 2 === 0), needPick = () => { const r = R[act().type]; return (r.pick && !st().pick) || (r.ready && !r.ready(act(), run.i)); };
const last = () => run.i >= count() - 1 && run.a >= pathOf(run.s).length - 1;
function draw(reset) {
  const a = act(), r = R[a.type], g = $("stage"); if (a.type === "duel") duelQ(a);
  run.max = Math.max(run.max, run.s); g.innerHTML = ""; drill(["drill", "video"].includes(a.type) ? a : null);
  const p = el("div", "p"), m = el("div", "meta"); m.append(el("span", "", a.title), el("span", "", Math.min(run.i + 1, a.type === "duel" ? a.n : 99) + " / " + (a.type === "duel" ? a.n : count()))); p.append(m);
  r.draw(p, a, run.i, !!st().rev); g.append(p);
  const rail = $("rail"); rail.innerHTML = "";
  L.steps.forEach((s, i) => { const b = link(`${i + 1} ${CFG.steps[s.key].name}${i < run.max && i !== run.s ? " ✓" : ""}`, i === run.s ? "now" : i < run.max ? "ok" : "", () => jump(i)); rail.append(b); });
  const ns = L.steps[run.s + 1];
  $("bnext").textContent = needRev() ? "Show answer" : !last() ? "Next ▶" : ns ? `${CFG.steps[ns.key].name} ▶` : "Finish ✓";
  $("bnext").disabled = needPick();
  $("bback").disabled = !run.s && !run.a && !run.i;
  $("bstar").textContent = "★ " + run.stars; $("bhint").textContent = "中文 " + (hint ? "on" : "off"); $("bhint").className = hint ? "on" : "";
  const k = curKey(); $("bflag").style.visibility = k ? "" : "hidden"; $("bflag").className = k && run.miss[k] ? "on" : ""; $("bflag").textContent = k && run.miss[k] ? "⚑ Saved" : "⚑ Review again";
  $("bswap").style.display = step().acts.length > 1 ? "" : "none";
  drawTime(); save(); fit(reset);
}
function drawTime() {
  const left = step().min * 60 - (run.used[run.s] || 0), t = Math.abs(left), b = $("btime");
  b.textContent = (paused ? "❚❚ " : left < 0 ? "+" : "") + (t / 60 | 0) + ":" + String(t % 60).padStart(2, "0"); b.className = paused ? "off" : left < 0 ? "over" : "";
}
function jump(s) { if (s === run.s && !run.i && !run.a) return; run.s = s; run.a = 0; run.i = 0; draw(true); }
function next() {
  if (needPick()) return;
  if (act().type === "duel" && st().pick === "-") run.i = count() - 1;   // 已經分出勝負
  if (needRev()) { st().rev = true; draw(); return; }
  if (run.i < count() - 1) { run.i++; draw(); return; }
  if (run.a < pathOf(run.s).length - 1) { run.a++; run.i = 0; draw(true); return; }
  if (run.s < L.steps.length - 1) { jump(run.s + 1); return; }
  finish();
}
function back() {
  if (run.i) run.i--; else if (run.a) { run.a--; run.i = count() - 1; } else if (run.s) { run.s--; run.a = pathOf(run.s).length - 1; run.i = count() - 1; }
  draw(true);
}
function sheet(title, items) {
  const s = $("sheet"), d = el("div"); s.innerHTML = ""; d.append(el("h3", "", title));
  items.forEach(([t, cls, f]) => d.append(link(t, cls, () => { s.classList.remove("open"); f(); }))); d.append(link("Close", "", () => s.classList.remove("open")));
  s.append(d); s.classList.add("open"); s.onclick = e => { if (e.target === s) s.classList.remove("open"); };
}
$("bnext").onclick = next; $("bback").onclick = back;
$("btime").onclick = () => { paused = !paused; drawTime(); };
$("bstar").onclick = () => { run.stars++; draw(); };
$("bhint").onclick = () => { hint = !hint; store.set("vt_hint", hint); const f = $("drill").querySelector("iframe"); try { if (f) f.contentWindow.setHint(hint); } catch (e) {} draw(true); };
$("bflag").onclick = () => { const k = curKey(); flag(!run.miss[k]); draw(); };
$("bswap").onclick = () => {
  const s = run.s, A = L.steps[s].acts, set = v => { if (v === undefined) delete swap[s]; else swap[s] = v; run.swap = swap; run.a = 0; run.i = 0; draw(true); };
  const main = A.filter(a => !a.swap);
  sheet("Choose an activity", [[main.map(a => a.title).join(" + "), swap[s] === undefined ? "on" : "", () => set()], ...A.map((a, i) => [a.title, swap[s] === i ? "on" : "", () => set(i), a.swap]).filter(x => x[3]).map(x => x.slice(0, 3))]);
};
$("bmore").onclick = () => sheet("Lesson", [[isFull() ? "Exit full screen" : "Full screen", "", () => full(!isFull())], ["Finish the lesson now", "", finish], ["Leave (you can continue later)", "", leave]]);

/* 自動放大：與課堂模式同一個做法 */
function fit(reset) {
  const g = $("stage"), box = $("fit"), W = box.clientWidth - 24, H = box.clientHeight - 10; if (W <= 0 || H <= 0 || !run) return;
  const wid = z => Math.min(W / z, 1040), top = Math.max(1, W / 860); g.style.zoom = 1;
  const ok = z => { g.style.width = wid(z) + "px"; return g.scrollHeight * z <= H * .985 && g.scrollWidth <= wid(z) + 1; };
  let z = reset || !fitZ ? top : fitZ; if (!reset && z < top && ok(z) && g.scrollHeight * z < H * .62) z = top;
  if (!ok(z)) { let lo = .5, hi = z; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; ok(m) ? lo = m : hi = m; } z = lo; }
  const put = () => { g.style.width = wid(z) + "px"; g.style.zoom = z; }; put();
  for (let i = 0; i < 12 && box.scrollHeight > box.clientHeight + 1; i++) { z *= .96; put(); }   // 放大後字寬會有小差距，多折一行時再縮一點
  fitZ = z;
}
addEventListener("resize", () => fit(true));
document.addEventListener("fullscreenchange", () => fit(true));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fit(true));
let lastTap = 0;
document.addEventListener("click", e => { if (!document.body.classList.contains("on") || !e.isTrusted) return; guard(); const t = performance.now(); if (t - lastTap < 250) { e.stopPropagation(); e.preventDefault(); } else lastTap = t; }, true);
document.addEventListener("contextmenu", e => { if (document.body.classList.contains("on")) e.preventDefault(); });
document.addEventListener("keydown", e => { if (!document.body.classList.contains("on")) return; if (e.isTrusted) guard(); if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); next(); } else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); if (!$("bback").disabled) back(); } });

/* ================= 下課 ================= */
function finish() {
  clearInterval(tick); drill(null); run.done = true; save(); full(false); document.body.classList.remove("on"); $("sheet").classList.remove("open"); unguard();
  const items = Object.entries(run.miss).map(([k, c]) => ({...c, k})), used = Object.values(run.used).reduce((a, b) => a + b, 0), min = Math.max(1, Math.round(used / 60));
  store.set("vt_review_" + L.class, {lesson: L.id, date: today(), items: items.map(({k, ...c}) => c)});
  const doneSteps = L.steps.filter((s, i) => run.used[i] > 5).map(s => s.key);
  const report = ["LESSON REPORT", "lesson: " + L.id, "class: " + L.class, "date: " + today(), "minutes: " + min, "steps done: " + (doneSteps.join(", ") || "-"), "stars: " + run.stars, "review next time: " + (items.map(x => x.k).join("; ") || "nothing"), "teacher notes: "].join("\n");
  const p = $("page"); p.innerHTML = ""; const top = el("div", "top"); top.append(el("h1", "", "Lesson finished"), el("span", "soft", min + " min · ★ " + run.stars)); p.append(top);
  const c = el("div", "card"); c.append(el("b", "", items.length ? "Review next time" : "Nothing was marked for review.")); const ch = el("div", "chips"); items.forEach(x => ch.append(el("span", "", x.k))); c.append(ch);
  c.append(el("p", "soft", "These come back in the next warm-up on this computer. Copy the report too, so the next lesson can be planned around them. You can add notes at the end; please do not write student names."));
  const ta = el("textarea"); ta.value = report; c.append(ta);
  const b = link("Copy report", "btn", async () => { try { await navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand("copy"); } b.textContent = "Copied ✓"; }); c.append(b);
  c.append(link("Back to today's lesson", "btn w", () => go(""))); p.append(c); scrollTo(0, 0);
}

/* ================= 開始 ================= */
async function route() {
  if (param("all")) { L = null; allLessons(); return; }
  let id = param("l");
  if (!id) { const T = todayLesson(); if (T.choices.length >= 2) { L = null; chooseClass(T.choices); return; } if (!T.pick) { L = null; allLessons(); return; } id = T.pick.id; }
  if (!L || L.id !== id) { try { L = await getJSON("lessons/" + id + ".json"); } catch (e) { L = null; $("page").innerHTML = '<div class="card">This lesson could not be found.</div>'; $("page").append(link("Today's lesson", "btn", () => go(""))); return; } }
  overview(); scrollTo(0, 0);
}
addEventListener("popstate", () => {
  if (skipPop) { skipPop = false; return; }                      // 離開白板時自己收回 guard，不用重畫
  if (!document.body.classList.contains("on")) { route(); return; }
  const d = depth(), fwd = d > seen; seen = d;
  if (!fwd) onBack();                                              // 「下一頁」（或往回滑後又滑回來）：不動卡片
});
(async () => {
  try { [CFG, INDEX] = await Promise.all([getJSON("lessons/config.json"), getJSON("lessons/index.json")]); }
  catch (e) { $("page").innerHTML = '<div class="card">Could not load the lessons. Check the internet and refresh.</div>'; return; }
  route();
})();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
