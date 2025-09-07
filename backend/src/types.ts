// OpenODD データ型定義

export interface ODDModuleRow {
  id?: number;
  module_id: string;
  role: string;
  content_or_condition?: string;
  order_index: number;
  created_at?: string;
  updated_at?: string;
}

export interface ODDModule {
  module_id: string;
  rows: ODDModuleRow[];
  created_at?: string;
  updated_at?: string;
}

export interface CreateModuleRequest {
  module_id: string;
  rows: Omit<ODDModuleRow, 'id' | 'module_id' | 'created_at' | 'updated_at'>[];
}

export interface UpdateModuleRequest {
  rows: Omit<ODDModuleRow, 'id' | 'module_id' | 'created_at' | 'updated_at'>[];
}

export interface ExportModule {
  module_id: string;
  [key: string]: any; // 動的な条件構造
}
