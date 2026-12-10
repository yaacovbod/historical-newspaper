'use client'

import { useState } from 'react'
import type { SecondaryFormData } from '@/lib/types'
import SourcesList from './SourcesList'
import ConceptsSelector from './ConceptsSelector'

interface Props {
  onSubmit: (data: SecondaryFormData) => void
  loading: boolean
  concepts?: string[]
  clusterTitle: string
}

const inputClass = 'w-full px-3 py-2 rounded-xl text-sm'
const inputStyle = { background: '#faf7f2', border: '1px solid #c9b99a', color: '#2c1810' }
const labelClass = 'block text-sm font-medium mb-1'
const labelStyle = { color: '#5c3d1e' }

const SUB_TOPIC_PLACEHOLDERS: Record<SecondaryFormData['subGenre'], string> = {
  interview: 'לדוגמה: ראיון עם חיים וייצמן על אירועי השבת השחורה',
  opinion: 'לדוגמה: האם להמשיך במאבק המזוין בבריטים?',
  background: 'לדוגמה: ההיסטוריה של גשר בנות יעקב',
}

export default function SecondaryForm({ onSubmit, loading, concepts, clusterTitle }: Props) {
  const [topic, setTopic] = useState('')
  const [subTopic, setSubTopic] = useState('')
  const [subGenre, setSubGenre] = useState<SecondaryFormData['subGenre']>('interview')
  const [authorGender, setAuthorGender] = useState<SecondaryFormData['authorGender']>('male')
  const [selectedConcepts, setSelectedConcepts] = useState<string[]>([])
  const [sources, setSources] = useState<string[]>([''])
  const [notes, setNotes] = useState('')
  const [stance, setStance] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onSubmit({
      articleType: 'secondary',
      cluster: clusterTitle,
      topic,
      subTopic,
      subGenre,
      authorGender,
      stance: subGenre === 'opinion' ? stance.trim() : undefined,
      selectedConcepts,
      sources: sources.filter(Boolean).join('\n\n---\n\n'),
      notes: notes || undefined,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className={labelClass} style={labelStyle}>נושא / סוגיה (הכתבה הראשית)</label>
        <input
          type="text"
          value={topic}
          onChange={e => setTopic(e.target.value)}
          required
          className={inputClass}
          style={inputStyle}
          placeholder="לדוגמה: הגירת יהודים לארץ ישראל"
        />
      </div>

      <div>
        <label className={labelClass} style={labelStyle}>סוגת כתבת המשנה</label>
        <select
          value={subGenre}
          onChange={e => setSubGenre(e.target.value as SecondaryFormData['subGenre'])}
          className={inputClass}
          style={inputStyle}
        >
          <option value="interview">ראיון</option>
          <option value="opinion">מאמר דעה / פרשנות</option>
          <option value="background">כתבת רקע (ההיסטוריה של מקום, דמות או ארגון)</option>
        </select>
      </div>

      <div>
        <label className={labelClass} style={labelStyle}>זווית כתבת המשנה</label>
        <input
          type="text"
          value={subTopic}
          onChange={e => setSubTopic(e.target.value)}
          required
          className={inputClass}
          style={inputStyle}
          placeholder={SUB_TOPIC_PLACEHOLDERS[subGenre]}
        />
      </div>

      {subGenre === 'opinion' && (
        <div>
          <label htmlFor="stance" className={labelClass} style={labelStyle}>העמדה שלי</label>
          <textarea
            id="stance"
            value={stance}
            onChange={e => setStance(e.target.value)}
            required
            rows={2}
            maxLength={300}
            className="w-full px-3 py-2 rounded-xl text-sm resize-y"
            style={inputStyle}
            placeholder="לדוגמה: המאבק המזוין בבריטים חייב להימשך, כי רק הוא יפתח את שערי הארץ לפליטים"
          />
          <p className="text-xs mt-0.5" style={{ color: '#8a6a50' }}>
            כתבו במשפט אחד או שניים מה אתם טוענים ולמה. המאמר ייבנה סביב העמדה שלכם.
          </p>
        </div>
      )}

      <div>
        <label className={labelClass} style={labelStyle}>מין הכותב</label>
        <div className="flex gap-4">
          {(['male', 'female'] as const).map(g => (
            <label key={g} className="flex items-center gap-1 cursor-pointer text-sm" style={{ color: '#5c3d1e' }}>
              <input
                type="radio"
                name="authorGender"
                value={g}
                checked={authorGender === g}
                onChange={() => setAuthorGender(g)}
              />
              {g === 'male' ? 'זכר' : 'נקבה'}
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className={labelClass} style={labelStyle}>מושגים לשילוב</label>
        <ConceptsSelector selected={selectedConcepts} onChange={setSelectedConcepts} concepts={concepts} />
      </div>

      <div>
        <label className={labelClass} style={labelStyle}>מקורות</label>
        <SourcesList sources={sources} onChange={setSources} maxSources={2} />
      </div>

      <div>
        <label className={labelClass} style={labelStyle}>הערות נוספות <span style={{ fontWeight: 400, color: '#8a6a50' }}>(אופציונלי)</span></label>
        <textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          rows={3}
          maxLength={250}
          className="w-full px-3 py-2 rounded-xl text-sm resize-y"
          style={inputStyle}
          placeholder="הוראות מיוחדות, הדגשות, בקשות ספציפיות..."
        />
        <div className="text-left text-xs mt-0.5" style={{ color: notes.length > 200 ? '#c0392b' : '#8a6a50' }}>
          {notes.length}/250
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="px-6 py-2 rounded-xl font-medium transition-opacity hover:opacity-80 disabled:opacity-40"
        style={{ background: '#8b4513', color: '#fff' }}
      >
        {loading ? 'מייצר...' : 'צור כתבת משנה'}
      </button>
    </form>
  )
}
