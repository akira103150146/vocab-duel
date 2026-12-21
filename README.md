# 單字對決 Vocab Duel

兩人同螢幕的英文單字搶答對戰，也可單人練習（純靜態網頁，無後端）。

- 玩家 1：A S D F　玩家 2：J K L ;（手機／平板直接點自己那一邊）
- 模式：快速對戰、擂台賽（贏的留台上）、單人練習；畫面：並排、面對面
- 單人練習：1 2 3 4（或 A S D F）作答；答錯／時間到會停下來看答案，按 Enter 或「下一題」繼續；結算顯示正確率，可按「錯題再練」只練錯的題；每份講義＋題數各記一個最佳分數（瀏覽器 localStorage）
- 每題倒數 36 秒（`index.html` 內 `const LIMIT`）
- 首頁講義依日期新到舊排，可用程度按鈕（`sets/index.json` 的 `level`）和搜尋框篩選
- 離線可玩：開過一次後，沒網路也能開啟並使用所有題庫（`sw.js`）
- 抽題像發牌：出過最少次的先出、各題型輪流抽、同一局不重複考同一個字；紀錄存在瀏覽器 localStorage（每份講義分開）

## 新增一份講義（最快做法）

```
python tools/add_set.py 新講義.json --id lesson2 --desc "簡述" --date 2027-01 --level B2
git add -A && git commit -m "add lesson2" && git push
```
`add_set.py` 會檢查格式（每題 1 正解＋3 個不同的錯誤選項、填空題要有 ___）、複製到 `sets/`、更新 `sets/index.json`。首頁的「選擇講義」會出現新卡片，上次選的講義會記在瀏覽器裡。

## 換課文＝新增一個題庫 JSON（手動）

1. 複製 `sets/robots.json` 成 `sets/新名字.json`，改內容。
2. 在 `sets/index.json` 加一行：`{"id":"新名字","title":"課文標題","file":"新名字.json"}`。
3. push 到 `main`。有兩個以上題庫時，首頁會出現「課文」下拉選單；也可用網址 `?set=新名字` 直接開。

## JSON 格式

```json
{
  "title": "課文標題", "subtitle": "單字＋句型",
  "words":  [{"w":"assist","pos":"v","zh":"協助","def":"to help someone do something"}],
  "cloze":  [{"q":"Robots ___ users.","ans":"remind","wrong":["assist","admit","replace"],"note":"可省略，預設用答案填回句子"}],
  "form":   [{"q":"…___…","ans":"proposed","wrong":["proposal","propose","proposing"],"note":"講解"}],
  "poly":   [{"word":"line","q":"Please wait in line.","ans":"排隊","wrong":["界線","一行字","電線"]}],
  "modal":  [{"q":"You ___ bring lunch.","ans":"don't have to","wrong":["must","must not","are required to"],"note":"講解"}]
}
```

- `words` 會自動產生「英英解釋」和「中翻英」兩種題（沒寫 `def` 的字只出中翻英）；中文意思重疊的字不會互當干擾選項；`labels.form` 可改「詞性變化」按鈕的名稱；`pos` 用來挑同詞性的干擾選項（adj／v／n）。
- 其他題型每題固定 1 個正解＋3 個 `wrong`。
- 某一類題型是空陣列，首頁會自動隱藏該題型。
- 本機測試要用伺服器開（`python -m http.server`），直接點開 html 讀不到 JSON。

## 課堂模式（lesson.html）

週一初級班「過去式反射訓練」的課堂工具：流程計時、口令、週末抽問、時間卡對戰、題型小測、角色扮演。
- 動詞來自 `sets/verbs-irregular.json`（本週 24 字，或全部不規則動詞）；時間卡決定時態（過去約 6 成、現在與未來各約 2 成）。
- 「中文提示」開關：關閉後只顯示英文，設定存在瀏覽器（`vd_hint`）。
- 網址：`lesson.html?t=duel`（可用 t=flow／cmd／ask／duel／quiz／role 直接開某個分頁）。
