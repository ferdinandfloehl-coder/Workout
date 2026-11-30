import { History as HistoryIcon } from 'lucide-react'
import type { Session } from '../domain/types'
import { splits } from '../domain/splits'
import { EntryText, Prescription } from './Today'

export function History({sessions}: {sessions:Session[]}) {
  if (!sessions.length) return <section className="panel blank"><HistoryIcon size={28}/><h2>No completed workouts yet</h2><p>Finish a workout to see its original prescription alongside your logged sets.</p></section>
  return <div className="stack history-list">{sessions.slice().reverse().map(s=><details className="panel" key={s.id} open={s.id===sessions.at(-1)?.id}>
    <summary><div><h2>{s.day.title}</h2><p className="muted">{s.day.date} · {splits[s.split]?.label??s.split} · {s.weight} kg body weight</p></div></summary>
    {s.day.targets.map(t=><article className="history-exercise" key={t.exercise.id}><h3>{t.exercise.name}</h3><p className="eyebrow">PRESCRIBED</p><Prescription target={t}/>
      {t.repGoals&&<p className="muted">Rep targets · {t.repGoals.join(' / ')}</p>}
      <p className="eyebrow">LOGGED</p>{s.entries.filter(e=>e.exerciseId===t.exercise.id).map(e=><div className="entry-row" key={e.id}><EntryText entry={e} target={t} weight={s.weight}/></div>)}
      {!s.entries.some(e=>e.exerciseId===t.exercise.id)&&<p className="muted">No sets logged.</p>}
    </article>)}
  </details>)}</div>
}
