// SQLiteデータベース接続とクエリ処理
import sqlite3 from 'sqlite3';
import path from 'path';
import { ODDModule, ODDModuleRow } from './types';

export class Database {
  private db: sqlite3.Database;

  constructor(dbPath?: string) {
    // テスト時はメモリ内DB / それ以外は dist からの相対で /app/database 配下を参照
    const defaultPath = process.env.NODE_ENV === 'test'
      ? ':memory:'
      : path.resolve(__dirname, '..', 'database', 'odd_app.db');

    this.db = new sqlite3.Database(dbPath || defaultPath);
  }

  initializeSchema(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        // テーブル作成
        this.db.run(`
          CREATE TABLE IF NOT EXISTS odd_modules (
            module_id TEXT PRIMARY KEY,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);
        
        this.db.run(`
          CREATE TABLE IF NOT EXISTS odd_module_rows (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            module_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content_or_condition TEXT,
            order_index INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (module_id) REFERENCES odd_modules (module_id) ON DELETE CASCADE
          )
        `);

        if (process.env.NODE_ENV === 'test') {
          // テスト用サンプルデータ挿入
          this.db.run(`INSERT OR IGNORE INTO odd_modules (module_id) VALUES ('001'), ('002'), ('003')`);
          
          const sampleRows = [
            ['001', 'id', 'odd_main_module', 1],
            ['001', 'definition_type', 'odd', 2],
            ['001', 'title-EN', 'ODD for ADS v0.23', 3],
            ['001', 'title-JP', 'ADS v0.23 向け ODD', 4],
            ['001', 'include_or', 'road_type: [town_expressway, town_collector, town_arterial]', 5],
            ['001', 'exclude_or', 'bad_weather: true', 6],
            ['002', 'id', 'bad_weather_module', 1],
            ['002', 'definition_type', 'module', 2],
            ['002', 'labels', 'bad_weather', 3],
            ['002', 'include_and', 'rain_intensity_type: [convective, orographic]', 4],
            ['003', 'id', 'bad_connectivity_module', 1],
            ['003', 'definition_type', 'module', 2],
            ['003', 'labels', 'bad_connectivity', 3],
            ['003', 'include_or', 'downlink_latency: > 10 msec; downlink_throughput: < 1 Mbps', 4]
          ];

          sampleRows.forEach(row => {
            this.db.run(`
              INSERT OR IGNORE INTO odd_module_rows (module_id, role, content_or_condition, order_index) 
              VALUES (?, ?, ?, ?)
            `, row);
          });
        }

        resolve();
      });
    });
  }

  // 全モジュール取得
  getAllModules(): Promise<ODDModule[]> {
    return new Promise((resolve, reject) => {
      this.db.all(`
        SELECT m.module_id, m.created_at, m.updated_at,
               r.id, r.role, r.content_or_condition, r.order_index
        FROM odd_modules m
        LEFT JOIN odd_module_rows r ON m.module_id = r.module_id
        ORDER BY m.module_id, r.order_index
      `, (err, rows: any[]) => {
        if (err) return reject(err);
        
        const moduleMap = new Map<string, ODDModule>();
        
        rows.forEach(row => {
          if (!moduleMap.has(row.module_id)) {
            moduleMap.set(row.module_id, {
              module_id: row.module_id,
              created_at: row.created_at,
              updated_at: row.updated_at,
              rows: []
            });
          }
          
          if (row.id) {
            moduleMap.get(row.module_id)!.rows.push({
              id: row.id,
              module_id: row.module_id,
              role: row.role,
              content_or_condition: row.content_or_condition,
              order_index: row.order_index,
              created_at: row.created_at,
              updated_at: row.updated_at
            });
          }
        });
        
        resolve(Array.from(moduleMap.values()));
      });
    });
  }

  // 指定モジュール取得
  getModuleById(moduleId: string): Promise<ODDModule | null> {
    return new Promise((resolve, reject) => {
      this.db.all(`
        SELECT m.module_id, m.created_at, m.updated_at,
               r.id, r.role, r.content_or_condition, r.order_index
        FROM odd_modules m
        LEFT JOIN odd_module_rows r ON m.module_id = r.module_id
        WHERE m.module_id = ?
        ORDER BY r.order_index
      `, [moduleId], (err, rows: any[]) => {
        if (err) return reject(err);
        if (rows.length === 0) return resolve(null);
        
        const module: ODDModule = {
          module_id: rows[0].module_id,
          created_at: rows[0].created_at,
          updated_at: rows[0].updated_at,
          rows: []
        };
        
        rows.forEach(row => {
          if (row.id) {
            module.rows.push({
              id: row.id,
              module_id: row.module_id,
              role: row.role,
              content_or_condition: row.content_or_condition,
              order_index: row.order_index,
              created_at: row.created_at,
              updated_at: row.updated_at
            });
          }
        });
        
        resolve(module);
      });
    });
  }

  // モジュール作成
  createModule(module: { module_id: string; rows: Omit<ODDModuleRow, 'id' | 'module_id' | 'created_at' | 'updated_at'>[] }): Promise<ODDModule> {
    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        this.db.run('BEGIN TRANSACTION');
        
        // モジュール作成
        this.db.run(`
          INSERT INTO odd_modules (module_id) VALUES (?)
        `, [module.module_id], (err) => {
          if (err) {
            this.db.run('ROLLBACK');
            return reject(err);
          }
          
          // 行データ作成
          let completed = 0;
          module.rows.forEach((row, index) => {
            this.db.run(`
              INSERT INTO odd_module_rows (module_id, role, content_or_condition, order_index)
              VALUES (?, ?, ?, ?)
            `, [module.module_id, row.role, row.content_or_condition, row.order_index || index + 1], (err) => {
              if (err) {
                this.db.run('ROLLBACK');
                return reject(err);
              }
              
              completed++;
              if (completed === module.rows.length) {
                this.db.run('COMMIT');
                this.getModuleById(module.module_id).then(result => {
                  if (result) resolve(result);
                  else reject(new Error('Failed to retrieve created module'));
                }).catch(reject);
              }
            });
          });
        });
      });
    });
  }

  // モジュール更新
  updateModule(moduleId: string, updateData: { rows: Omit<ODDModuleRow, 'id' | 'module_id' | 'created_at' | 'updated_at'>[] }): Promise<ODDModule | null> {
    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        this.db.run('BEGIN TRANSACTION');
        
        // 既存の行データを削除
        this.db.run(`DELETE FROM odd_module_rows WHERE module_id = ?`, [moduleId], (err) => {
          if (err) {
            this.db.run('ROLLBACK');
            return reject(err);
          }
          
          // モジュール更新時刻を更新
          this.db.run(`
            UPDATE odd_modules SET updated_at = CURRENT_TIMESTAMP WHERE module_id = ?
          `, [moduleId], (err) => {
            if (err) {
              this.db.run('ROLLBACK');
              return reject(err);
            }
            
            // 新しい行データを挿入
            let completed = 0;
            updateData.rows.forEach((row, index) => {
              this.db.run(`
                INSERT INTO odd_module_rows (module_id, role, content_or_condition, order_index)
                VALUES (?, ?, ?, ?)
              `, [moduleId, row.role, row.content_or_condition, row.order_index || index + 1], (err) => {
                if (err) {
                  this.db.run('ROLLBACK');
                  return reject(err);
                }
                
                completed++;
                if (completed === updateData.rows.length) {
                  this.db.run('COMMIT');
                  this.getModuleById(moduleId).then(result => {
                    resolve(result); // null も許可（更新対象が見つからない場合）
                  }).catch(reject);
                }
              });
            });
          });
        });
      });
    });
  }

  // モジュール削除
  deleteModule(moduleId: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      this.db.run(`DELETE FROM odd_modules WHERE module_id = ?`, [moduleId], function(err) {
        if (err) return reject(err);
        resolve(this.changes > 0);
      });
    });
  }

  close(): void {
    this.db.close();
  }
}
