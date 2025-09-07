import { useEffect, useState } from 'react'
import { createModule, fetchOptions, type ODDModule, type ODDModuleRow, type OptionsResponse } from '../api'

type RoleKey = 'include_and' | 'include_or' | 'exclude_and' | 'exclude_or'

export default function DndOddBuilder() {
  const [options, setOptions] = useState<OptionsResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [moduleId, setModuleId] = useState('dnd_module')
  const [titleEN, setTitleEN] = useState('D&D Module')
  const [titleJP, setTitleJP] = useState('ドラッグ&ドロップモジュール')
  const [labelsText, setLabelsText] = useState('')
  const [roleMap, setRoleMap] = useState<Record<RoleKey, string[]>>({
    include_and: [],
    include_or: [],
    exclude_and: [],
    exclude_or: []
  })

  // 既存labelsの読み込み（ROLEへインポートするためのパレット）
  useEffect(() => {
    (async () => {
      try {
        const o = await fetchOptions()
        setOptions(o)
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load options')
      }
    })()
  }, [])

  // 既存labelsをROLEへD&D
  const onDragStart = (e: React.DragEvent<HTMLDivElement>, label: string) => {
    e.dataTransfer.setData('text/plain', label)
  }

  const onDropToRole = (e: React.DragEvent<HTMLDivElement>, role: RoleKey) => {
    e.preventDefault()
    const label = e.dataTransfer.getData('text/plain')
    if (!label) return
    const token = `${label}: true`
    setRoleMap(prev => {
      const next = { ...prev }
      next[role] = next[role].includes(token) ? next[role] : [...next[role], token]
      return next
    })
  }

  const allowDrop = (e: React.DragEvent<HTMLDivElement>) => e.preventDefault()

  const removeFromRole = (role: RoleKey, token: string) => {
    setRoleMap(prev => ({ ...prev, [role]: prev[role].filter(t => t !== token) }))
  }

  const onCreate = async () => {
    setLoading(true)
    setError(null)
    try {
      const normalizedLabels = labelsText.split(';').map(s => s.trim()).filter(Boolean)
      if (normalizedLabels.length === 0) throw new Error('labels を1つ以上入力してください（; 区切り）')
      const rows: ODDModuleRow[] = [
        { role: 'id', content_or_condition: moduleId },
        { role: 'definition_type', content_or_condition: 'module' },
        { role: 'labels', content_or_condition: normalizedLabels.join(';') }
      ]
      if (titleEN.trim()) rows.push({ role: 'title-EN', content_or_condition: titleEN.trim() })
      if (titleJP.trim()) rows.push({ role: 'title-JP', content_or_condition: titleJP.trim() })
      const keys = Object.keys(roleMap) as RoleKey[]
      keys.forEach((r) => {
        if (roleMap[r].length) rows.push({ role: r, content_or_condition: roleMap[r].join('; ') })
      })
      const payload: ODDModule = { module_id: moduleId, rows }
      await createModule(payload)
      alert('作成しました')
    } catch (e: any) {
      setError(e?.message ?? '作成に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="section">
      <h2 style={{ marginBottom: 8 }}>ドラッグ&ドロップ ビルダー（labels方式）</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <div className="form-grid" style={{ marginBottom: 12 }}>
        <label>module_id</label>
        <input value={moduleId} onChange={e => setModuleId(e.target.value)} />

        <label>title-EN</label>
        <input value={titleEN} onChange={e => setTitleEN(e.target.value)} />

        <label>title-JP</label>
        <input value={titleJP} onChange={e => setTitleJP(e.target.value)} />
      </div>

      <div className="form-grid" style={{ marginBottom: 12 }}>
        <label>labels（必須; ;区切り）</label>
        <input value={labelsText} onChange={e => setLabelsText(e.target.value)} placeholder="bad_weather;custom_label" />
      </div>

      <h3 style={{ margin: '8px 0' }}>既存labels（インポート用）</h3>
      <div className="optionPanel" style={{ minHeight: 96, marginBottom: 12 }}>
        {!options ? '読み込み中...' : (
          <div className="dndPalette" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {options.labels.map(lb => (
              <div key={lb}
                   className="chip"
                   draggable
                   onDragStart={(e) => onDragStart(e, lb)}
                   style={{ padding: '6px 10px', border: '1px solid #d0d7de', borderRadius: 16, background: '#f6f8fa' }}>
                {lb}
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16, marginTop: 16 }}>
        {(Object.keys(roleMap) as RoleKey[]).map(role => (
          <div key={role}>
            <h3 style={{ margin: '8px 0' }}>{role}</h3>
            <div className="dndZone" onDragOver={allowDrop} onDrop={(e) => onDropToRole(e, role)}
                 style={{ minHeight: 100, border: '2px dashed #d0d7de', borderRadius: 8, padding: 8 }}>
              {roleMap[role].length === 0 ? <span style={{ color: '#666' }}>labels をドロップ</span> : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {roleMap[role].map(token => (
                    <span key={token} className="chip" style={{ padding: '4px 8px', border: '1px solid #d0d7de', borderRadius: 12, background: '#fff' }}>
                      {token}
                      <button onClick={() => removeFromRole(role, token)} style={{ marginLeft: 6 }}>×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 12 }}>
        <button onClick={onCreate} disabled={loading}>D&Dで作成</button>
      </div>
    </section>
  )
}


