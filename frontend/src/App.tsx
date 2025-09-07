import { useEffect, useState } from 'react'
import './App.css'
import { listModules, createModule, exportModule, fetchOptions, fetchTree, type ODDModule, type ODDModuleRow, type OptionsResponse, type TreeNode } from './api'
import DndOddBuilder from './components/DndOddBuilder'

function App() {
  const [modules, setModules] = useState<ODDModule[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [exportCache, setExportCache] = useState<Record<string, any>>({})
  const [exportLoading, setExportLoading] = useState<Record<string, boolean>>({})
  const [options, setOptions] = useState<OptionsResponse | null>(null)
  const [tree, setTree] = useState<TreeNode[]>([])
  const [moduleSearch, setModuleSearch] = useState('')

  const [moduleId, setModuleId] = useState('new_module')
  const [titleEN, setTitleEN] = useState('New Module')
  const [titleJP, setTitleJP] = useState('新規モジュール')
  const [labelsText, setLabelsText] = useState('')
  const [includeAnd, setIncludeAnd] = useState<string[]>([])
  const [includeOr, setIncludeOr] = useState<string[]>([])
  const [excludeAnd, setExcludeAnd] = useState<string[]>([])
  const [excludeOr, setExcludeOr] = useState<string[]>([])
  const [openPanel, setOpenPanel] = useState<null | 'include_and' | 'include_or' | 'exclude_and' | 'exclude_or'>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await listModules()
      setModules(data)
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load modules')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    ;(async () => {
      try {
        const [opts, t] = await Promise.all([fetchOptions(), fetchTree()])
        setOptions(opts)
        setTree(t)
      } catch {}
    })()
  }, [])

  const onCreate = async () => {
    setLoading(true)
    setError(null)
    try {
      const rowsForCreate: ODDModuleRow[] = [
        { role: 'id', content_or_condition: moduleId },
        { role: 'definition_type', content_or_condition: 'module' }
      ]

      const normalizedLabels = labelsText.split(';').map(s => s.trim()).filter(Boolean).join(';')
      if (!normalizedLabels) throw new Error('labels を1つ以上入力してください')
      rowsForCreate.push({ role: 'labels', content_or_condition: normalizedLabels })

      const joiner = (arr: string[]) => arr.filter(Boolean).join('; ')
      if (includeAnd.length) rowsForCreate.push({ role: 'include_and', content_or_condition: joiner(includeAnd) })
      if (includeOr.length) rowsForCreate.push({ role: 'include_or', content_or_condition: joiner(includeOr) })
      if (excludeAnd.length) rowsForCreate.push({ role: 'exclude_and', content_or_condition: joiner(excludeAnd) })
      if (excludeOr.length) rowsForCreate.push({ role: 'exclude_or', content_or_condition: joiner(excludeOr) })

      if (titleEN.trim()) rowsForCreate.push({ role: 'title-EN', content_or_condition: titleEN.trim() })
      if (titleJP.trim()) rowsForCreate.push({ role: 'title-JP', content_or_condition: titleJP.trim() })

      const payload: ODDModule = { module_id: moduleId, rows: rowsForCreate }
      await createModule(payload)
      await load()
    } catch (e: any) {
      setError(e?.message ?? 'Failed to create module')
    } finally {
      setLoading(false)
    }
  }

  const onExport = async (id: string) => {
    try {
      const data = await exportModule(id)
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${id}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      alert('エクスポートに失敗しました')
    }
  }

  const ensureExportLoaded = async (id: string) => {
    if (exportCache[id] || exportLoading[id]) return
    setExportLoading(prev => ({ ...prev, [id]: true }))
    try {
      const data = await exportModule(id)
      setExportCache(prev => ({ ...prev, [id]: data }))
    } catch (e) {
      // 失敗時は何もしない（詳細は行データ表示にフォールバック）
    } finally {
      setExportLoading(prev => ({ ...prev, [id]: false }))
    }
  }

  return (
    <div>
      <h1 style={{ marginBottom: 16 }}>OpenODD モジュール管理（MVP）</h1>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      <section className="section">
        <h2 style={{ marginBottom: 8 }}>新規モジュール作成</h2>
        <div className="form-grid">
          <label>module_id</label>
          <input value={moduleId} onChange={e => setModuleId(e.target.value)} />

          <label>title-EN</label>
          <input value={titleEN} onChange={e => setTitleEN(e.target.value)} />

          <label>title-JP</label>
          <input value={titleJP} onChange={e => setTitleJP(e.target.value)} />

          <label>labels（必須; ;区切り）</label>
          <input value={labelsText} onChange={e => setLabelsText(e.target.value)} placeholder="bad_weather;custom_label" />

          <label>include_and（labelsのみ）</label>
          <div>
            <button type="button" className="selectTrigger" onClick={() => setOpenPanel(openPanel === 'include_and' ? null : 'include_and')}>labels から選択</button>
            {openPanel === 'include_and' && options && (
              <div className="optionPanel">
                <div className="optionGroup">
                  <div className="optionGroupTitle">labels</div>
                  <ul className="optionList">
                    {options.labels.map(lb => (
                      <li key={lb}>
                        <label>
                          <input type="checkbox" checked={includeAnd.includes(`${lb}: true`)} onChange={(e) => {
                            const v = `${lb}: true`
                            setIncludeAnd(prev => e.target.checked ? Array.from(new Set([...prev, v])) : prev.filter(x => x !== v))
                          }} /> {lb}
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          <label>include_or</label>
          <div>
            <button type="button" className="selectTrigger" onClick={() => setOpenPanel(openPanel === 'include_or' ? null : 'include_or')}>labels から選択</button>
            {openPanel === 'include_or' && options && (
              <div className="optionPanel">
                <div className="optionGroup">
                  <div className="optionGroupTitle">labels</div>
                  <ul className="optionList">
                    {options.labels.map(lb => (
                      <li key={lb}>
                        <label>
                          <input type="checkbox" checked={includeOr.includes(`${lb}: true`)} onChange={(e) => {
                            const v = `${lb}: true`
                            setIncludeOr(prev => e.target.checked ? Array.from(new Set([...prev, v])) : prev.filter(x => x !== v))
                          }} /> {lb}
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          <label>exclude_and</label>
          <div>
            <button type="button" className="selectTrigger" onClick={() => setOpenPanel(openPanel === 'exclude_and' ? null : 'exclude_and')}>labels から選択</button>
            {openPanel === 'exclude_and' && options && (
              <div className="optionPanel">
                <div className="optionGroup">
                  <div className="optionGroupTitle">labels</div>
                  <ul className="optionList">
                    {options.labels.map(lb => (
                      <li key={lb}>
                        <label>
                          <input type="checkbox" checked={excludeAnd.includes(`${lb}: true`)} onChange={(e) => {
                            const v = `${lb}: true`
                            setExcludeAnd(prev => e.target.checked ? Array.from(new Set([...prev, v])) : prev.filter(x => x !== v))
                          }} /> {lb}
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          <label>exclude_or</label>
          <div>
            <button type="button" className="selectTrigger" onClick={() => setOpenPanel(openPanel === 'exclude_or' ? null : 'exclude_or')}>labels から選択</button>
            {openPanel === 'exclude_or' && options && (
              <div className="optionPanel">
                <div className="optionGroup">
                  <div className="optionGroupTitle">labels</div>
                  <ul className="optionList">
                    {options.labels.map(lb => (
                      <li key={lb}>
                        <label>
                          <input type="checkbox" checked={excludeOr.includes(`${lb}: true`)} onChange={(e) => {
                            const v = `${lb}: true`
                            setExcludeOr(prev => e.target.checked ? Array.from(new Set([...prev, v])) : prev.filter(x => x !== v))
                          }} /> {lb}
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <button onClick={onCreate} disabled={loading}>作成</button>
        </div>
        <small>ROLE として `id`, `definition_type`, `labels(必須)`, `title-EN`, `title-JP`, `include_*`, `exclude_*` を保存します。</small>
      </section>

      <section>
        <h2>登録ツリー</h2>
        {!tree.length ? <p>読み込み中...</p> : (
          <ul>
            {tree.map(n => (
              <li key={n.module_id}>
                <strong>{n.module_id}</strong>
                {n.titles && (n.titles['title-JP'] || n.titles['title-EN']) && (
                  <span style={{ marginLeft: 8, color: '#555' }}>
                    {n.titles['title-JP'] || n.titles['title-EN']}
                  </span>
                )}
                {n.children?.length ? (
                  <ul>
                    {n.children.map(cid => (
                      <li key={cid}>{cid}</li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <DndOddBuilder />

      <section>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>モジュール一覧</h2>
          <input
            placeholder="検索 (module_id / role / 内容)"
            value={moduleSearch}
            onChange={e => setModuleSearch(e.target.value)}
            className="searchInput"
            style={{ flex: '0 0 360px' }}
          />
        </div>
        {loading ? <p>読み込み中...</p> : (
          <ul>
            {modules
              .filter(m => {
                if (!moduleSearch.trim()) return true
                const q = moduleSearch.toLowerCase()
                if (m.module_id.toLowerCase().includes(q)) return true
                return m.rows?.some(r =>
                  (r.role || '').toLowerCase().includes(q) ||
                  (r.content_or_condition || '').toLowerCase().includes(q)
                )
              })
              .map(m => (
              <li key={m.module_id} style={{ marginBottom: 8 }}>
                <strong>{m.module_id}</strong>
                <button style={{ marginLeft: 8 }} onClick={() => onExport(m.module_id)}>エクスポート</button>
                <details style={{ marginTop: 4 }} onToggle={(e) => {
                  if ((e.target as HTMLDetailsElement).open) ensureExportLoaded(m.module_id)
                }}>
                  <summary>詳細（エクスポートビュー）</summary>
                  <pre style={{ background: '#f6f8fa', padding: 8, overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                    {JSON.stringify(exportCache[m.module_id] ?? m, null, 2)}
                  </pre>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default App
