// ODDモジュールCRUD APIテスト
import request from 'supertest';
import { app } from '../src/app'; // 実装予定のExpressアプリ

describe('ODD Module CRUD API', () => {
  describe('GET /api/modules', () => {
    it('全てのODDモジュールを取得できる', async () => {
      const response = await request(app)
        .get('/api/modules')
        .expect(200);
      
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('GET /api/modules/:moduleId', () => {
    it('指定したモジュールIDのODDモジュールを取得できる', async () => {
      const moduleId = '001';
      const response = await request(app)
        .get(`/api/modules/${moduleId}`)
        .expect(200);
      
      expect(response.body).toHaveProperty('module_id', moduleId);
      expect(response.body).toHaveProperty('rows');
      expect(Array.isArray(response.body.rows)).toBe(true);
    });

    it('存在しないモジュールIDの場合404を返す', async () => {
      const moduleId = 'non-existent';
      await request(app)
        .get(`/api/modules/${moduleId}`)
        .expect(404);
    });
  });

  describe('POST /api/modules', () => {
    it('新しいODDモジュールを作成できる', async () => {
      const newModule = {
        module_id: 'test_module_001',
        rows: [
          { role: 'id', content_or_condition: 'test_module' },
          { role: 'definition_type', content_or_condition: 'module' },
          { role: 'title-EN', content_or_condition: 'Test Module' },
          { role: 'title-JP', content_or_condition: 'テストモジュール' }
        ]
      };

      const response = await request(app)
        .post('/api/modules')
        .send(newModule)
        .expect(201);

      expect(response.body).toHaveProperty('module_id', newModule.module_id);
      expect(response.body).toHaveProperty('rows');
      expect(response.body.rows).toHaveLength(4);
    });

    it('重複するモジュールIDの場合409を返す', async () => {
      const duplicateModule = {
        module_id: '001', // 既存のモジュールID
        rows: [
          { role: 'id', content_or_condition: 'duplicate_module' }
        ]
      };

      await request(app)
        .post('/api/modules')
        .send(duplicateModule)
        .expect(409);
    });

    it('必須フィールドが不足している場合400を返す', async () => {
      const invalidModule = {
        // module_idが不足
        rows: [
          { role: 'id', content_or_condition: 'invalid_module' }
        ]
      };

      await request(app)
        .post('/api/modules')
        .send(invalidModule)
        .expect(400);
    });
  });

  describe('PUT /api/modules/:moduleId', () => {
    it('既存のODDモジュールを更新できる', async () => {
      const moduleId = '002';
      const updatedModule = {
        rows: [
          { role: 'id', content_or_condition: 'updated_weather_module' },
          { role: 'definition_type', content_or_condition: 'module' },
          { role: 'labels', content_or_condition: 'updated_weather' },
          { role: 'include_and', content_or_condition: 'rain_intensity_type: [light, moderate]' }
        ]
      };

      const response = await request(app)
        .put(`/api/modules/${moduleId}`)
        .send(updatedModule)
        .expect(200);

      expect(response.body).toHaveProperty('module_id', moduleId);
      expect(response.body.rows).toHaveLength(4);
      
      // 更新内容の確認
      const idRow = response.body.rows.find((row: any) => row.role === 'id');
      expect(idRow?.content_or_condition).toBe('updated_weather_module');
    });

    it('存在しないモジュールIDの場合404を返す', async () => {
      const moduleId = 'non-existent';
      const updatedModule = {
        rows: [{ role: 'id', content_or_condition: 'test' }]
      };

      await request(app)
        .put(`/api/modules/${moduleId}`)
        .send(updatedModule)
        .expect(404);
    });
  });

  describe('DELETE /api/modules/:moduleId', () => {
    it('指定したモジュールIDのODDモジュールを削除できる', async () => {
      const moduleId = '003';
      
      await request(app)
        .delete(`/api/modules/${moduleId}`)
        .expect(204);

      // 削除確認
      await request(app)
        .get(`/api/modules/${moduleId}`)
        .expect(404);
    });

    it('存在しないモジュールIDの場合404を返す', async () => {
      const moduleId = 'non-existent';
      
      await request(app)
        .delete(`/api/modules/${moduleId}`)
        .expect(404);
    });
  });

  describe('GET /api/modules/:moduleId/export', () => {
    it('指定したモジュールの階層構造をJSONでエクスポートできる', async () => {
      const moduleId = '001';
      
      const response = await request(app)
        .get(`/api/modules/${moduleId}/export`)
        .expect(200);

      expect(response.body).toHaveProperty('module_id', moduleId);
      expect(response.body).toHaveProperty('title-EN');
      expect(response.body).toHaveProperty('title-JP');
      expect(response.body).toHaveProperty('definition_type');
      expect(response.body).toHaveProperty('include_or');
      expect(response.body).toHaveProperty('exclude_or');
    });

    it('存在しないモジュールIDの場合404を返す', async () => {
      const moduleId = 'non-existent';
      
      await request(app)
        .get(`/api/modules/${moduleId}/export`)
        .expect(404);
    });
  });
});
