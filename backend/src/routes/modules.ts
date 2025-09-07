// ODDモジュール API ルーター
import express from 'express';
import { Database } from '../database';
import { CreateModuleRequest, UpdateModuleRequest } from '../types';

const router = express.Router();
let db: Database;

// データベースを初期化する関数
const initializeDatabase = async () => {
  if (!db) {
    db = new Database();
    await db.initializeSchema();
  }
};

// エクスポート用のJSONハイラーキ変換
const convertToHierarchicalExport = (module: any) => {
  const result: any = {
    module_id: module.module_id
  };
  
  // 各ROLEの内容を抽出
  module.rows.forEach((row: any) => {
    switch (row.role) {
      case 'title-EN':
      case 'title-JP':
      case 'definition_type':
        result[row.role] = row.content_or_condition;
        break;
      case 'include_or':
      case 'include_and':
      case 'exclude_or':
      case 'exclude_and':
        if (!result[row.role]) {
          result[row.role] = [];
        }
        // 簡単な解析（実際はもっと複雑な処理が必要）
        result[row.role].push(row.content_or_condition);
        break;
    }
  });
  
  return result;
};

// 簡易パーサ: "key: [a, b]; other: [x]" / "label: true" を配列に分解
const parseConditionLine = (line?: string): Array<{ key: string; values?: string[]; booleanTrue?: boolean; raw: string }> => {
  if (!line) return [];
  return line
    .split(';')
    .map(s => s.trim())
    .filter(Boolean)
    .map(segment => {
      const mArr = segment.match(/^([^:]+):\s*\[(.+)\]$/);
      if (mArr) {
        const key = mArr[1].trim();
        const values = mArr[2].split(',').map(v => v.trim());
        return { key, values, raw: segment };
      }
      const mBool = segment.match(/^([^:]+):\s*true$/i);
      if (mBool) {
        const key = mBool[1].trim();
        return { key, booleanTrue: true, raw: segment };
      }
      // それ以外（比較式など）は raw のまま扱う
      const colon = segment.indexOf(':');
      const key = colon > 0 ? segment.slice(0, colon).trim() : segment.trim();
      return { key, raw: segment };
    });
};

// 既存条件の選択肢を収集
const collectOptionsFromModules = (modules: any[]) => {
  const conceptToValues = new Map<string, Set<string>>();
  const labels = new Set<string>();
  const moduleIds: string[] = [];

  modules.forEach(m => {
    moduleIds.push(m.module_id);
    m.rows?.forEach((row: any) => {
      if (row.role === 'labels' && row.content_or_condition) {
        row.content_or_condition.split(';').map((s: string) => s.trim()).filter(Boolean).forEach((lb: string) => labels.add(lb));
      }
      if (['include_and','include_or','exclude_and','exclude_or'].includes(row.role)) {
        parseConditionLine(row.content_or_condition).forEach(tok => {
          if (tok.values && tok.values.length) {
            if (!conceptToValues.has(tok.key)) conceptToValues.set(tok.key, new Set());
            tok.values.forEach(v => conceptToValues.get(tok.key)!.add(v));
          }
        });
      }
    });
  });

  const concepts: Record<string, string[]> = {};
  conceptToValues.forEach((set, key) => { concepts[key] = Array.from(set).sort(); });
  return { concepts, labels: Array.from(labels).sort(), modules: moduleIds.sort(), roles: ['include_and','include_or','exclude_and','exclude_or'] };
};

// モジュール間の簡易ツリー（labels を true 参照した場合に子リンク化）
const buildModuleTree = (modules: any[]) => {
  const labelToModuleId = new Map<string, string>();
  const moduleIdSet = new Set<string>(modules.map(m => m.module_id));
  modules.forEach(m => {
    const lbRow = m.rows?.find((r: any) => r.role === 'labels');
    if (lbRow?.content_or_condition) {
      lbRow.content_or_condition.split(';').map((s: string) => s.trim()).filter(Boolean).forEach((lb: string) => {
        labelToModuleId.set(lb, m.module_id);
      });
    }
  });

  const nodes = modules.map(m => {
    const titles: Record<string, string> = {};
    m.rows?.forEach((r: any) => {
      if (r.role === 'title-EN' || r.role === 'title-JP') titles[r.role] = r.content_or_condition;
    });
    const children = new Set<string>();
    m.rows?.forEach((r: any) => {
      if (['include_and','include_or','exclude_and','exclude_or'].includes(r.role)) {
        parseConditionLine(r.content_or_condition).forEach(tok => {
          if (tok.booleanTrue) {
            if (labelToModuleId.has(tok.key)) {
              children.add(labelToModuleId.get(tok.key)!);
            } else if (moduleIdSet.has(tok.key)) {
              children.add(tok.key);
            }
          }
        });
      }
    });
    return { module_id: m.module_id, titles, children: Array.from(children) };
  });
  return nodes;
};

// GET /api/modules - 全モジュール取得
router.get('/', async (req, res) => {
  try {
    await initializeDatabase();
    const modules = await db.getAllModules();
    res.json(modules);
  } catch (error) {
    console.error('Error fetching modules:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/modules/options - 既存条件の選択肢
router.get('/__meta/options', async (req, res) => {
  try {
    await initializeDatabase();
    const modules = await db.getAllModules();
    const opts = collectOptionsFromModules(modules);
    res.json(opts);
  } catch (error) {
    console.error('Error fetching options:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/modules/:moduleId - 指定モジュール取得
router.get('/:moduleId', async (req, res) => {
  try {
    await initializeDatabase();
    const { moduleId } = req.params;
    const module = await db.getModuleById(moduleId);
    
    if (!module) {
      return res.status(404).json({ error: 'Module not found' });
    }
    
    res.json(module);
  } catch (error) {
    console.error('Error fetching module:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/modules - モジュール作成
router.post('/', async (req, res) => {
  try {
    await initializeDatabase();
    const moduleData: CreateModuleRequest = req.body;
    
    // バリデーション
    if (!moduleData.module_id || !moduleData.rows) {
      return res.status(400).json({ error: 'Missing required fields: module_id, rows' });
    }
    
    // 重複チェック
    const existingModule = await db.getModuleById(moduleData.module_id);
    if (existingModule) {
      return res.status(409).json({ error: 'Module already exists' });
    }
    
    const createdModule = await db.createModule(moduleData);
    res.status(201).json(createdModule);
  } catch (error) {
    console.error('Error creating module:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/modules/:moduleId - モジュール更新
router.put('/:moduleId', async (req, res) => {
  try {
    await initializeDatabase();
    const { moduleId } = req.params;
    const updateData: UpdateModuleRequest = req.body;
    
    // バリデーション
    if (!updateData.rows) {
      return res.status(400).json({ error: 'Missing required field: rows' });
    }
    
    const updatedModule = await db.updateModule(moduleId, updateData);
    
    if (!updatedModule) {
      return res.status(404).json({ error: 'Module not found' });
    }
    
    res.json(updatedModule);
  } catch (error) {
    console.error('Error updating module:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/modules/:moduleId - モジュール削除
router.delete('/:moduleId', async (req, res) => {
  try {
    await initializeDatabase();
    const { moduleId } = req.params;
    const deleted = await db.deleteModule(moduleId);
    
    if (!deleted) {
      return res.status(404).json({ error: 'Module not found' });
    }
    
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting module:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/modules/:moduleId/export - モジュールエクスポート
router.get('/:moduleId/export', async (req, res) => {
  try {
    await initializeDatabase();
    const { moduleId } = req.params;
    const module = await db.getModuleById(moduleId);
    
    if (!module) {
      return res.status(404).json({ error: 'Module not found' });
    }
    
    const exportData = convertToHierarchicalExport(module);
    res.json(exportData);
  } catch (error) {
    console.error('Error exporting module:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/modules/__meta/tree - 登録要素のツリー
router.get('/__meta/tree', async (req, res) => {
  try {
    await initializeDatabase();
    const modules = await db.getAllModules();
    const tree = buildModuleTree(modules);
    res.json(tree);
  } catch (error) {
    console.error('Error building tree:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
