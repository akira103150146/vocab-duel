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

週一初級班「過去式反射訓練」的課堂工具，共 18 個活動模式；老師按「⚙ 選擇今天的模式」勾選今天要用的活動（或套用「完整動詞變化」「本週：過去式反射」「會話練習」「中級班週課表」「初級班週課表」「全部」），選擇存在瀏覽器（`vd_modes`），流程計時會依勾選的活動排課表。
- 活動：流程計時、三段回答、接話、週末抽問、先說再翻（含 30 秒速度回合）、時間機器三連句、說說看卡、關鍵字造問句、時間卡對戰、改錯、題型小測、-ed 發音、完成式與被動、動詞後面接什麼、拼字（-s／-ing／-ed）、易混淆動詞（lie／lay、rise／raise、sit／set 等）、口令、角色扮演。多數來自簡報 Monday Talk Weekend Stories（Upper A2）。
- 動詞來自 `sets/verbs-irregular.json`（本週 24 字，或全部不規則動詞）；時間卡決定時態（過去約 6 成、現在與未來各約 2 成）。
- 介面語言：預設英文（方便外師使用），右上角「中文／EN」按鈕切換，設定存在瀏覽器（`vd_lang`）；中文提示開關與介面語言互相獨立。
- 「中文提示」開關：關閉後只顯示英文，設定存在瀏覽器（`vd_hint`）；星星計分在開關旁。
- 白板模式：標題旁的紅色按鈕，進入全螢幕並把活動自動放大到填滿螢幕（65 吋觸控白板用）；下方工具列有活動選單、上／下一個活動、計時、星星、中文提示、帶法說明、全螢幕。設定存在瀏覽器（`vd_board`），也可用 `?board=1` 直接開（全螢幕要再按一次）。
- 網址：`lesson.html?t=duel`（t=flow／abq／keep／ask／flash／triple／say／kw／duel／fix／quiz／ed／cmd／role 直接開某個分頁）。
- 週課表預設組合：「中級班週課表」＝三段回答、完成式與被動、動詞後面接什麼、易混淆動詞、題型小測（暖身＋文法時段，約 26 分鐘）；「初級班週課表」＝接話、角色扮演、動詞後面接什麼、拼字、改錯（對話＋文法時段，約 32 分鐘）。對應「英文班每週課表範本」。
