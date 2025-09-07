FROM node:20-bullseye-slim AS base

WORKDIR /app

# ビルドに必要なツール（sqlite3 ネイティブビルド対応）
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

# 依存関係インストール
COPY backend/package*.json ./
COPY backend/tsconfig.json ./
COPY backend/jest.config.js ./
ENV npm_config_build_from_source=1
RUN npm ci && npm rebuild sqlite3 --build-from-source

# アプリコード・リソース配置（hostのnode_modulesを含めない）
COPY backend/src ./src
COPY samples/ /app/samples/
COPY database/ /app/database/
# 権限整備（実行ユーザーをnodeに変更）
RUN mkdir -p /app/database && chown -R root:root /app

# ビルド
RUN npm run build

EXPOSE 3001

# 起動時にCSVからシード→サーバー起動（明示パス指定）
CMD ["sh", "-c", "mkdir -p /app/database && node dist/seedFromCsv.js /app/samples/ODD_Modules_CSV_example__preview_.csv && node dist/server.js"]


