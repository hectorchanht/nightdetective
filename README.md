# Night Detective

**[繁體中文](README.md) | [English](README.en.md)**

**JadeFall series（玉降系列）**：Night Detective 是 JadeFall 系列其中一作（系列名在前，遊戲名在後：`JadeFall 系列 — 夜案 Night Detective`）。共用的 canon、核心怪物／元素、美術聖經及 pixel-fx 均存於系列層級，不在本 repo。

https://nightdetective.dawnstudio.app/ 的線上網站檔案；本 repo 是部署來源。

**Pipeline（自 2026-11-30 起，G1）：** Cloudflare Pages 以 git 連接本 repo；每次 push 到 `main` 都會自動部署。要推出新 build：匯出 artifact，把檔案寫入本機 dist 鏡像，然後以此指令 push：

    ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py nightdetective <dist-dir> "<message>"

切勿直接上載此項目（以 git 連接的項目會拒絕 pages-deploy-dir.py）。
基準 commit = 2026-11-30 線上網站逐 byte 相同的快照。

**固定測試（GAME FOCUS LOCK + 難度準則，2026-12-07）：** `cd tests && npm ci && node focus-lock.mjs`（本機 build）或 `node focus-lock.mjs --url https://nightdetective.dawnstudio.app/`（線上）。以下情況即告失敗：共用鎖定開關消失／不再切換圖示、回合中途有任何東西在棋盤上移動或閃現、回合開始時不再鎖定，或「地獄夜」不再改變其數值（index.html 內的 `DIFFS` 是唯一的數值表）。

**圖示法則（Hector 2026-12-24，conv-1771）：** 畫面只顯示符號與數字；符號的文字是其 `aria-label`，案件文字只在詳情面板（`openSheet`）顯示。
- 符號經 `sg(id, size, words)` 取自共用的 [Dawn Glyph Lib](https://dawnstudio.app/lib/dawn-glyph/v1/dawn-glyph.js)；欠缺的符號先在該處加入，再調高 `?v=`。若 lib 未能載入，則改為顯示文字。
- 新的案件、場景、線索或問題，須在其文字旁加上 `g:"<glyph id>"`。同一疑犯的三條問題須用三個不同符號。
- 問題先閱讀（`readq`，免費）；其面板內的按鈕才是發問（`ask`，消耗效率）。按住線索即可閱讀。
- 案件未結時，錯誤的判決只顯示被指控者，絕不顯示真兇。
- 除標題外，畫面上唯一保留的文字是等級字母 S–D（`#gradeseal`，`data-design-lint="skip"`）：它是標記，不是文字。

固定測試：`cd tests && npm test`（`icon-law.mjs`：每個畫面、四種語言、三種手機尺寸；加上 `--url https://nightdetective.dawnstudio.app/` 即測試線上網站）。

**按鈕單一來源（conv-676）：** 按鈕的外觀（填色、邊框、陰影、按下／選中狀態）只存在於 `index.html` 的 `.btn` 區塊：`.btn` + 一種外觀（`ghost`、`red`、`line`、`spent`、`night`、`lamp`、`empty`；`flat` = 沒有下緣厚邊；`sign` = 只有圖示）。按鈕自己的 class（`.qbtn`、`.spot`、`.stage`……）只負責尺寸與位置。不是按鈕的空位使用 `.holder`。固定測試：`cd tests && npm run test:one-button`；fleet lint（T36）以同一標準判定。

**在共用 Mac 或上行網絡不穩時執行完整測試：** `tests/suite-online.sh [log]` 等待共用 lib 有回應，取得主機的 suite lock，執行 `npm test`；若測試失敗，只有在執行期間網絡曾中斷時才會重跑。

**下一步只有一個金掣（Supercell gate，2027-01-01）：** 首頁以 `.btn.gold` 標示下一宗未破案件，其餘案件用較細 `line` 掣；新玩家首案由首位有線索之疑犯開場，首條有線索之問題亦為金色，三撳得首條線索。`tests/first-case.mjs` 守住。

## 存檔與新手禮包

案件進度存於 `nightdetective.save`（共用 Dawn Save，另有 `.bak` 及 `.corrupt`）；舊鍵 `yean-save-v1` 只讀一次，不改動。新手禮包用共用 Dawn Pack，位於 ⚙，破首案後出現：線索券 ×3（於線索面板指出該線索關乎誰）及玉燈。`tests/save-pack.mjs` 守住：舊進度保留、壞檔有備份、印出等於實發、只可買一次。
