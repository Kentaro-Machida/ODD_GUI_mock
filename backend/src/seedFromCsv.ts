import fs from 'fs'
import path from 'path'
import { parse } from 'csv-parse/sync'
import { Database } from './database'

type Row = { MODULE_ID: string; ROLE: string; CONTENT_OR_CONDITION?: string }

async function main() {
  const csvPath = process.argv[2] || path.join(__dirname, '../../samples/ODD_Modules_CSV_example__preview_.csv')
  const csv = fs.readFileSync(csvPath, 'utf-8')
  const records = parse(csv, { columns: true, skip_empty_lines: true }) as Row[]

  const dbPath = path.resolve(__dirname, '..', 'database', 'odd_app.db')
  const db = new Database(dbPath)
  await db.initializeSchema()

  // 既存データをクリア（モジュール再現のため）
  // 注意: 本番では削除ポリシーに合わせて変更
  await new Promise<void>((resolve, reject) => {
    ;(db as any).db.serialize(() => {
      ;(db as any).db.run('DELETE FROM odd_module_rows')
      ;(db as any).db.run('DELETE FROM odd_modules', (err: any) => (err ? reject(err) : resolve()))
    })
  })

  // MODULE_IDごとに行をまとめる
  const byModule = new Map<string, Row[]>()
  records.forEach(r => {
    const key = r.MODULE_ID.trim()
    if (!byModule.has(key)) byModule.set(key, [])
    byModule.get(key)!.push(r)
  })

  for (const [moduleId, rows] of byModule.entries()) {
    // まずモジュールを作成
    await new Promise<void>((resolve, reject) => {
      ;(db as any).db.run('INSERT INTO odd_modules (module_id) VALUES (?)', [moduleId], (err: any) => (err ? reject(err) : resolve()))
    })
    // 次に行を挿入
    let order = 1
    for (const r of rows) {
      await new Promise<void>((resolve, reject) => {
        ;(db as any).db.run(
          'INSERT INTO odd_module_rows (module_id, role, content_or_condition, order_index) VALUES (?, ?, ?, ?)',
          [moduleId, r.ROLE, r.CONTENT_OR_CONDITION ?? null, order],
          (err: any) => (err ? reject(err) : resolve())
        )
      })
      order++
    }
  }

  console.log(`Seeded ${byModule.size} modules from CSV.`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})


