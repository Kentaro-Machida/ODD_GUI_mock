// Express アプリケーション設定
import express from 'express';
import cors from 'cors';
import moduleRoutes from './routes/modules';

export const app = express();

// ミドルウェア設定
app.use(cors());
app.use(express.json());

// APIルート設定
app.use('/api/modules', moduleRoutes);

// ヘルスチェックエンドポイント
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// 404エラーハンドリング
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// エラーハンドリング
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

export default app;
