-- OpenODD条件範囲作成Webアプリケーション - データベーススキーマ
-- OpenODD v1.0.0準拠

-- ODDモジュールテーブル
CREATE TABLE odd_modules (
    module_id TEXT PRIMARY KEY,              -- モジュール識別子（例: "001", "bad_weather_module"）
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ODDモジュール行テーブル（各モジュールの詳細データ）
CREATE TABLE odd_module_rows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    module_id TEXT NOT NULL,                 -- 外部キー: odd_modules.module_id
    role TEXT NOT NULL,                      -- 行の役割: id, definition_type, title-XX, include_XX, exclude_XX, labels等
    content_or_condition TEXT,               -- 条件内容
    order_index INTEGER DEFAULT 0,          -- 表示順序
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (module_id) REFERENCES odd_modules (module_id) ON DELETE CASCADE
);

-- インデックス作成（検索パフォーマンス向上）
CREATE INDEX idx_module_rows_module_id ON odd_module_rows (module_id);
CREATE INDEX idx_module_rows_role ON odd_module_rows (role);

-- サンプルデータ（テスト用）
INSERT INTO odd_modules (module_id) VALUES 
    ('001'),
    ('002'),
    ('003');

INSERT INTO odd_module_rows (module_id, role, content_or_condition, order_index) VALUES
    -- Module 001 (Main ODD)
    ('001', 'id', 'odd_main_module', 1),
    ('001', 'definition_type', 'odd', 2),
    ('001', 'reference', 'taxonomy_example.csv', 3),
    ('001', 'title-EN', 'ODD for ADS v0.23', 4),
    ('001', 'title-JP', 'ADS v0.23 向け ODD', 5),
    ('001', 'include_or', 'road_type: [town_expressway, town_collector, town_arterial]', 6),
    ('001', 'exclude_or', 'bad_weather: true', 7),
    ('001', 'exclude_or', 'bad_connectivity: true', 8),
    ('001', 'exclude_or', 'road_type: [town_expressway]; zone_type: [work_zone]', 9),
    
    -- Module 002 (Bad Weather)
    ('002', 'id', 'bad_weather_module', 1),
    ('002', 'definition_type', 'module', 2),
    ('002', 'labels', 'bad_weather', 3),
    ('002', 'include_and', 'rain_intensity_type: [convective, orographic]', 4),
    
    -- Module 003 (Bad Connectivity)
    ('003', 'id', 'bad_connectivity_module', 1),
    ('003', 'definition_type', 'module', 2),
    ('003', 'labels', 'bad_connectivity', 3),
    ('003', 'include_or', 'downlink_latency: > 10 msec; downlink_throughput: < 1 Mbps', 4);
