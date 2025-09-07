# OpenODD 条件範囲作成 Web アプリケーション

OpenODD（Operational Design Domain）のモジュール（ODD Modules）をGUI（フォーム/ドラッグ&ドロップ）で作成・編集し、階層JSONをエクスポートできるフルスタックアプリです。ASAM OpenODDのODD表（CSV）からのシードにも対応します。

- バックエンド: Node.js + Express + SQLite
- フロントエンド: React + Vite
- デプロイ/起動: Docker Compose

---

## クイックスタート（Docker Compose）
前提: Docker デーモンが稼働。ポート 3001(API)/5173(Front) が未使用。

```bash
# プロジェクト直下
docker compose up -d --build

# 動作確認
curl http://localhost:3001/health        # → {"status":"OK", ...}
# フロント（ブラウザ）
http://localhost:5173/
```

- 初回起動時に `samples/ODD_Modules_CSV_example__preview_.csv` から 20 モジュールを自動シードします。
- DB は `/app/database/odd_app.db`（ホスト側は `./database` に永続化）に作成されます。

停止:
```bash
docker compose down
```

---

## ディレクトリ構成
- `backend/`  Express + SQLite（API・シード）
- `frontend/` React + Vite（GUI）
- `samples/`  ODD Modules CSV（シード元）
- `database/` SQLite 永続化先

---

## 使い方（フロント）
1) 新規モジュール作成（フォーム）
- `module_id` を入力
- `labels` は必須（`;` 区切りで複数可）
- `include_/exclude_` は「labels から選択」で展開→複数選択して保存

2) ドラッグ&ドロップ（D&D ビルダー）
- `module_id / title-* / labels（; 区切り）` を入力
- 既存 labels パレットから各 ROLE（include_/exclude_）ゾーンへドラッグ
- `D&Dで作成` で保存

3) モジュール一覧
- 右側の検索で `module_id / role / 内容` を部分一致フィルタ
- 詳細（エクスポートビュー）で階層JSONを表示・ダウンロード

4) 登録ツリー
- `label: true`/`module_id: true` 参照を子リンクとして簡易ツリー表示

---

## バックエンド API（抜粋）
- GET `/api/modules` — 全件
- GET `/api/modules/:moduleId` — 詳細
- POST `/api/modules` — 作成（ROLE行の配列を渡す）
- PUT `/api/modules/:moduleId` — 更新
- DELETE `/api/modules/:moduleId` — 削除
- GET `/api/modules/:moduleId/export` — 階層JSON
- GET `/api/modules/__meta/options` — 候補（concepts/labels/modules）
- GET `/api/modules/__meta/tree` — 簡易ツリー

POST 例:
```json
{
  "module_id": "new_module_X",
  "rows": [
    { "role": "id", "content_or_condition": "new_module_X" },
    { "role": "definition_type", "content_or_condition": "module" },
    { "role": "labels", "content_or_condition": "bad_weather;custom_label" },
    { "role": "title-EN", "content_or_condition": "New Module" },
    { "role": "include_and", "content_or_condition": "bad_weather: true" }
  ]
}
```

---

## 内部ロジック（概要）
- データは `odd_modules`（モジュール）と `odd_module_rows`（ROLE行）で保持。
- `/__meta/options` は既存データから `labels` 等を集計し候補提供。
- エクスポートは `title-EN/J P`、`definition_type`、`include_/exclude_` を統合し階層JSON生成。
- シード: 起動時に CSV → DB を投入（20モジュール）。

---

## ローカル開発（任意）
バックエンド:
```bash
cd backend
npm install
npm run build
npm start   # http://localhost:3001
```
フロントエンド:
```bash
cd frontend
npm install
npm run dev -- --host   # http://localhost:5173
```

---

## トラブルシューティング
- ポート衝突: 3001/5173 使用プロセスを停止
- API未応答: `docker logs odd-backend` でシード/DBエラー確認
- フロントがAPIに繋がらない: `VITE_API_BASE`（compose既定: `http://localhost:3001`）確認

---

## ライセンス
MIT（予定）
