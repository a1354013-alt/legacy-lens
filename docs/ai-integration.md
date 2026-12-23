# AI 智慧分析 MVP

## 啟用方式

伺服器預設停用 AI。將下表變數設在後端程序或正式環境的秘密管理服務，再重啟伺服器。docker-compose.prod.yml 僅向 app 注入 AI 設定，示範環境預設不傳入金鑰。請勿使用 VITE_ 前綴、提交 .env、以建置參數傳遞金鑰，或對外分享展開變數後的 Compose 設定。

| 變數 | 預設 | 作用 |
| --- | --- | --- |
| AI_ENABLED | false | 只有 true 啟用 |
| AI_PROVIDER | both | openai、gemini 或 both |
| OPENAI_API_KEY、OPENAI_MODEL | 無 | OpenAI 金鑰及支援嚴格 JSON Schema 的 Chat Completions 模型 ID |
| GEMINI_API_KEY、GEMINI_MODEL | 無 | Gemini 金鑰及支援 JSON Schema 的 generateContent 模型 ID，省略 models/ |
| AI_TIMEOUT_MS | 30000 | 整次請求含重試，1000 到 90000 毫秒 |
| AI_MAX_RETRIES | 1 | 額外嘗試 0 到 2 次 |
| AI_MAX_INPUT_TOKENS | 12000 | 每次送出前的估算上限，512 到 50000 |
| AI_MAX_OUTPUT_TOKENS | 1800 | 每次請求輸出上限，128 到 8192 |

供應商需同時設定模型與金鑰才會列出。無效數值回到預設。模型名稱限英數、點、底線和連字號。若只需要 Gemini，設定 AI_ENABLED=true、AI_PROVIDER=gemini 並提供 GEMINI_API_KEY 與 GEMINI_MODEL。啟用前請確認供應商的資料處理條款與帳號支出限制。

## 使用與資料邊界

1. 在分析工作區開啟「AI 智慧分析」，選擇供應商與分析版本。
2. 核對本次外送內容，勾選同意後按「產生 AI 分析」。切換選項或送出後會清除同意。開啟頁面、匯入與完成靜態分析都不會呼叫付費服務。
3. 查看專案摘要與 P1 至 P3 優先順序。點選有來源的位置會開啟該版快照。若檔案雜湊已不同，只顯示快照保存的證據。複製內容可能包含內部路徑與風險標題，分享前請自行審閱。

外部請求只包含固定指示、結構契約、數量與分類。風險依嚴重程度排序，保留原陣列索引。風險、建置診斷及流程各最多取 20 筆，識別碼如 risk/4 僅在該快照內有效。專案名稱、版本 ID、原始碼、SQL、路徑、行號、標題、自由輸入文字及函式名稱均不送出。

模型只選擇摘要重點、證據 ID、優先級、理由、改善策略及信心。伺服器使用 Zod 驗證供應商封包與嚴格 JSON，拒絕截斷、未知欄位、重複或無效證據、漏掉首要高風險的回覆。繁中解讀由已定義的文案搭配原始靜態證據組成。模型無法輸入任意函式、欄位或相依名稱。此設計限制了自由敘述能力，優先順序仍需人工覆核。最多返回 10 項建議，完整風險清單請查看靜態分析。

## 後端介面

兩項 tRPC 程序都需要登入。瀏覽器只使用專案現有的 tRPC client。

- analysis.aiOptions 查詢回傳可用名稱陣列，空陣列代表未啟用。這項查詢不會連線至供應商。
- analysis.aiAdvice 是 mutation，輸入範例如下。後端會驗證專案擁有者、版本與明確同意，不接受客戶端指定的提示、網址、金鑰或原始碼。

```json
{"projectId": 12, "runId": 45, "provider": "openai", "consent": true}
```

成功回應包含 status=ready、runId、runNumber、provider、totals、advice 與 references。advice 包含 version、summary、actions、limitations。每筆 action 對應一筆由伺服器解析的 reference，含來源位置、嚴重度和解讀。停用回傳 status=disabled。無快照時回報 BAD_REQUEST，連線或驗證失敗時回報經過濾的 BAD_GATEWAY。結果保留在頁面記憶體，未寫回資料庫或加入靜態報告。

[OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) 使用 Authorization Bearer、store=false、max_completion_tokens 與 [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) 的 response_format.json_schema。 [Gemini generateContent](https://aistudio.google.com/api-reference/generate-content/generate-content) 使用 x-goog-api-key、generationConfig.responseMimeType、responseJsonSchema 和 maxOutputTokens。沒有設定預設模型，也不自動切換供應商。

每個 tRPC 限流身分每 10 分鐘最多 6 次 AI 請求，與靜態分析分開計算。HTTP 429、500、502、503、504 或網路失敗才有限重試，間隔 400、800 毫秒。輸入以序列化請求每個 UTF-8 位元組估算一個 token，含結構契約，並非精確計費。重試可能重複計費。後端日誌 AI token usage 記錄供應商、模型、版本 ID、嘗試序號及回覆提供的用量。缺漏的數值、逾時與未完成請求無法據此結算。未實作跨實例總支出帳本。

## 驗收

- Phase 0 的 PR #11 與 #12 已合併至 main。MySQL 8.4 的五項遷移測試通過，包含 0016 在錯誤基準資料下先拒絕、修正後升級，以及無 routine 權限的帳號。Demo MySQL 8.0 使用共用 socket，TCP 健康檢查避免暫時伺服器誤判。Docker Smoke 已通過。
- 更新 mysql2 後，使用 caching_sha2_password 的外部資料庫需配置可信 TLS 或預先提供受信任的 serverPublicKey，並確保遷移與應用程式使用相同連線設定。CI 從自己的 MySQL 容器取得公鑰。未變更 0016 SQL。
- 執行 pnpm test 涵蓋 Mock Provider、模擬 HTTP、路由權限、關閉與失敗隔離、介面同意、複製及版本跳轉。測試未使用真實外部模型，實際模型支援、費用與建議品質尚未實測。

- 功能分支通過 pnpm lint、pnpm check、pnpm test（63 個檔案、481 項測試）與 pnpm build。使用兩組隨機測試金鑰重新建置，在 14 個前端產物逐檔搜尋均未發現測試金鑰。Phase 0 使用 GitHub Actions Node 22 與本機 Node 24.15.0，後者超出專案宣告範圍。套件掃描通過 high 門檻，仍有 19 項中度及 2 項低度公告。
