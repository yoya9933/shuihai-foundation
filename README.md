<div align="center">

# 🌊 水海基金會官網

**財團法人成大水利海洋研究發展文教基金會官方網站與內容管理系統**

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![Cloudflare D1](https://img.shields.io/badge/Cloudflare_D1-SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://developers.cloudflare.com/d1/)
[![JavaScript](https://img.shields.io/badge/JavaScript-ESM-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/zh-TW/docs/Web/JavaScript)
[![Node.js Test](https://img.shields.io/badge/Node.js-Test_Runner-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)

🌐 **正式網站**：[foundation-a-scholarships-2026.ncku-9946.chatgpt.site](https://foundation-a-scholarships-2026.ncku-9946.chatgpt.site)

</div>

---

## ✨ 功能特色

- **完整基金會官網頁面**：涵蓋首頁、關於基金會、獎學金資訊、最新公告、組織章程、組織架構、人事名單（研究人員／宣導講師等）、表單下載與聯絡我們。
- **輕量級管理後台（`/admin.html`）**：
  - 支援管理員首次初始化設定、登入／登出與密碼變更（`bcryptjs` 雜湊驗證與同源防護）。
  - 線上管理網站內容條目、獎學金資訊與檔案上傳。
  - 人員名單與排序管理，透過 SQLite 單一原子語句與版本號檢查避免併發覆寫。
- **靜態頁面建置與動態 API 整合**：透過 `esbuild` 與自訂建置腳本將頁面模板與 Cloudflare Worker 打包，兼具高速載入與動態資料更新能力。
- **自動化測試**：內建 Node.js Test Runner 與 Miniflare 測試套件，驗證內容與人員管理流程。

## 📁 專案結構

```text
shuihai-foundation/
├── drizzle/                    # Cloudflare D1 SQL 遷移檔
│   ├── 0000_personnel.sql      # 人員資料表遷移
│   └── 0001_content.sql        # 網站內容資料表遷移
├── public/                     # 官網前端頁面、樣式與靜態資源
│   ├── index.html              # 首頁
│   ├── about.html              # 關於基金會
│   ├── scholarships.html       # 獎學金資訊
│   ├── announcements.html      # 最新公告
│   ├── charter.html            # 組織章程
│   ├── organization.html       # 組織架構
│   ├── personnel.html          # 人員名單
│   ├── downloads.html          # 表單與文件下載
│   ├── contact.html            # 聯絡我們
│   ├── admin.html              # 後台管理介面
│   └── assets/                 # 圖片、章程與原始文件
├── worker/                     # Cloudflare Worker 後端 API
│   ├── index.js                # 路由與 API 入口
│   ├── auth.js                 # 管理員認證與 Session
│   ├── content.js              # 內容讀寫與檔案服務
│   ├── personnel.js            # 人員資料管理
│   └── scholarship-seed.js     # 獎學金初始資料
├── scripts/                    # 頁面模板與建置腳本
│   ├── build.mjs
│   └── layout.mjs
├── tests/                      # 單元與整合測試
│   ├── content.test.mjs
│   └── personnel.test.mjs
└── package.json
```

## 🚀 快速開始

### 環境需求

- Node.js 20+
- npm

### 安裝與本機開發

```bash
# 1. 安裝相依套件
npm install

# 2. 建置靜態頁面與 Worker 執行檔
npm run build

# 3. 套用本機 D1 資料庫遷移
npm run db:migrate

# 4. 啟動本機開發伺服器（預設 http://127.0.0.1:4173）
npm run dev
```

### 執行測試

```bash
npm test
```
