# OpenODD タクソノミーと ODD テーブル実装ガイド（エージェント向け）

本書は **ASAM OpenODD v1.0.0** に準拠したタクソノミー（Taxonomy）および ODD（モジュール）表の**タブular（CSV/スプレッドシート）表現**を、実装担当エージェントに向けて簡潔に整理したものです。人可読かつ機械処理可能な形での仕様理解を目的とします。

---

## 1. 用語と位置づけ（超要約）

* **Taxonomy（タクソノミー）**: ODD で使用する概念（概念 ID・階層・型・単位・多言語名称等）の**語彙表**。1 概念 = 表の 1 行。
* **COD/OD（現行/運用ドメイン）**: 実測・集計データの**計測テーブル**（本書ではフォーマットの要点のみ言及）。
* **ODD（モジュール）**: INCLUDE/EXCLUDE などの論理で ODD 条件を**モジュールとして定義する表**。1 モジュール = 複数行（役割ごと）。

> 本書では **Taxonomy 表**と **ODD（モジュール）表**を中心に解説します。

---

## 2. Taxonomy（タクソノミー）表の仕様

### 2.1 表の粒度

* 単一表（例: `TaxonomyElements.csv`）で**1 概念を 1 行**として表現。
* 多言語名や説明は **言語コード（例: `EN`, `JP`）をサフィックス**に持つ列を繰り返し追加。

### 2.2 主要カラム（最小構成）

| 列名                    | 意味・ルール                                                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `CONCEPT_ID`          | **主キー**。英語の一意ハンドル（例: `weather`, `wind_speed`）。他ファイルからの参照名にもなる。                                                    |
| `PARENT_ID`           | 親概念の `CONCEPT_ID`。階層（record/categorical の内包関係）を表す。                                                                |
| `TYPE`                | `float` / `integer` / `boolean` / `categorical` / `categorical_literal` / `record` / **ユーザ定義型（他の `CONCEPT_ID`）**。 |
| `UNIT_TYPE`           | 数量型のみ必須（例: `velocity`, `precipitation_rate`, `angle`）。非数量型は空。                                                     |
| `AFFILIATION_SOURCE`  | 任意。出典規格や参照元（例: `ISO 34503`）。                                                                                      |
| `AFFILIATION_CONCEPT` | 任意。参照元における概念名/ID。                                                                                                 |
| `CONCEPT_NAME_XX`     | 概念の表示名（言語別）。                                                                                                      |
| `DESCRIPTION_XX`      | 概念の説明文（言語別）。                                                                                                      |
| `RANGE_EXPRESSION`    | `categorical_literal` などの境界式（必要時）。                                                                                |
| `COMMENTS_XX`         | 任意メモ（言語別）。                                                                                                        |
| `INSTRUCTIONS`        | 任意。インポート元/エクスポート先ファイル名等のヒント。                                                                                      |

### 2.3 型と単位の考え方

* **数量列は単位必須**。単位はタクソノミー上の**単位タイプ**（`UNIT_TYPE`）で指定し、**実データ側**（COD/OD など）の列名に具体単位を付与（例: `RAIN_RATE;mm/hr`）。
* `record` は**入れ物**。値を持たず、子要素（属性）に分解。
* `categorical` は**列挙型**、その要素は `categorical_literal` 行として子に列挙。

### 2.4 最小サンプル（抜粋）

```
CONCEPT_ID,PARENT_ID,TYPE,UNIT_TYPE,CONCEPT_NAME_EN,CONCEPT_NAME_JP,DESCRIPTION_EN,DESCRIPTION_JP
environmental_conditions,,record,,Environmental Conditions,環境条件,Concepts related to environment,環境条件に関する概念
weather,environmental_conditions,record,,Weather,天候,Weather related concepts,天候に関する概念
wind,weather,record,,Wind,風,Wind related concepts,風に関する概念
wind_speed,wind,float,velocity,Wind Speed,風速,Wind speed measured by sensors,センサーで計測される風速
wind_speed_level,wind,categorical,,Wind Speed Level,風速レベル,Categorization by wind speed,風速による区分
low,wind_speed_level,categorical_literal,,Low,低速,,
medium,wind_speed_level,categorical_literal,,Medium,中速,,
high,wind_speed_level,categorical_literal,,High,高速,,
```

---

## 3. ODD（モジュール）表の仕様

### 3.1 表の粒度

* 単一表（例: `ODD_Modules.csv`）に**複数モジュール**を含め、**モジュール 1 件 = 複数行**で表現。
* **同一モジュールの全行は共通の `MODULE_ID`** を持つ。

### 3.2 主要カラム

| 列名                     | 役割   | 値の例 / ルール                                                                                                                                                                                  |
| ---------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `MODULE_ID`            | 識別子  | 伝送単位内で一意。英語の可読 ID を推奨（例: `odd_main_module`）。                                                                                                                                               |
| `ROLE`                 | 行の種別 | `id` / `definition_type`（`odd` or `module` 等）/ `reference` / `title-XX` / `description-XX` / `tags-XX` / `labels` / `include_and` / `include_or` / `exclude_and` / `exclude_or` / `export` |
| `CONTENT_OR_CONDITION` | 内容   | `ROLE` に応じた値（下記）。                                                                                                                                                                          |

### 3.3 `CONTENT_OR_CONDITION` の記法

* `include_*` / `exclude_*` は\*\*「概念名: 式」\*\*の並び。複数条件は `;` 区切り。概念名の代わりに **`CONCEPT_ID`** 指定も可。

  * 例: `road_type: [town_expressway, town_arterial]; zone_type: [work_zone]`
  * 例: `wind_speed: > 50 km/h`
* `labels` はモジュールが付与する**ラベル集合**（`;` 区切り）。
* `reference` は参照タクソノミーファイル（例: `taxonomy.csv` や `taxonomy.yml`）。
* `definition_type` は `odd`（ODD のエントリ）または通常の `module` など。

### 3.4 設計チェックリスト

* [ ] 各 `include_*` / `exclude_*` は**タクソノミーの概念**に整合。
* [ ] 数量条件の単位は**明示**（例: `km/h`, `mm/h`, `msec`, `Mbps`）。
* [ ] **モジュール間参照の循環**を作らない。
* [ ] 多言語タイトル/説明（`title-XX`, `description-XX`）は必要言語のみで可。
* [ ] ODD エクスポートは**タクソノミー表とセット**（モジュール表だけでは不可）。

---

## 4. CSV ヘッダーのテンプレート

### 4.1 Taxonomy

```
CONCEPT_ID,PARENT_ID,TYPE,UNIT_TYPE,AFFILIATION_SOURCE,AFFILIATION_CONCEPT,CONCEPT_NAME_EN,CONCEPT_NAME_JP,DESCRIPTION_EN,DESCRIPTION_JP,RANGE_EXPRESSION,COMMENTS_EN,INSTRUCTIONS
```

### 4.2 ODD（モジュール）

```
MODULE_ID,ROLE,CONTENT_OR_CONDITION
```

---

## 5. ODD テーブルの CSV 例（最小）

> ダウンロード可能な `odd_modules_example.csv` を同梱しています（本書末尾の「付録: サンプル」参照）。

```
MODULE_ID,ROLE,CONTENT_OR_CONDITION
001,id,odd_main_module
001,definition_type,odd
001,reference,taxonomy_example.csv
001,title-EN,ODD for ADS v0.23
001,title-JP,ADS v0.23 向け ODD
001,include_or,road_type: [town_expressway, town_collector, town_arterial]
001,exclude_or,bad_weather: true
001,exclude_or,bad_connectivity: true
001,exclude_or,road_type: [town_expressway]; zone_type: [work_zone]
002,id,bad_weather_module
002,definition_type,module
002,labels,bad_weather
002,include_and,rain_intensity_type: [convective, orographic]
003,id,bad_connectivity_module
003,definition_type,module
003,labels,bad_connectivity
003,include_or,downlink_latency: > 10 msec; downlink_throughput: < 1 Mbps
```

---

## 6. COD/OD 表の要点（参照）

* 列 `TEMPORAL_EXTENT`（非 null）・`SPATIAL_EXTENT`（非 null）は**必須**。
* 数量列は**列ヘッダーに単位**を付与（例: `RAIN_RATE; mm/hr`）。
* カテゴリ列は**タクソノミーの列挙値**を使用。
* 欠損は **unknown** と同義で、空欄で可（既定値は設けない）。

---

## 7. 実装 Tips

* **スキーマバリデーション**: `CONCEPT_ID` の一意性、`PARENT_ID` の整合、`TYPE` と `UNIT_TYPE` の対応をチェック。
* **単位変換**: 実データ側（COD/OD）で単位が揺れる場合、前処理で正規化してから ODD 条件判定に流す。
* **言語依存フィールドの非依存化**: 意思決定ロジックは `CONCEPT_ID` と数式表現に依存させ、`CONCEPT_NAME_XX` / `DESCRIPTION_XX` は UI 表示専用に分離。

---

## 8. 付録: サンプル

* `odd_modules_example.csv`（本書の ODD 例）
* `taxonomy_example.csv`（簡易タクソノミー例 — 任意）

> これらの CSV は、列名・記法を最小限に保ちつつ、仕様と互換になるよう意図しています。実運用では組織の命名規約・対象地域・センサー能力に合わせて拡張してください。
