import { useState, type FormEvent } from 'react'
import { Check, ChevronRight } from 'lucide-react'
import { eligible, generateWeek, loads, weekdays } from '../domain/planner'
import { exercises } from '../domain/exercises'
import { splits } from '../domain/splits'
import { muscles, type Equipment, type Profile } from '../domain/types'

const equipmentOptions: [Equipment,string][] = [['dumbbells','Dumbbells'],['barbell','Barbell + plates'],['bench','Bench'],['rack','Rack'],['pullup','Pull-up bar']]
export function Settings({profile, week, anchor, onSave}: {profile:Profile;week:string;anchor:string;onSave:(p:Profile)=>void}) {
  const [draft,setDraft] = useState(profile)
  const [db,setDb] = useState(profile.dumbbells.join(', '))
  const [plates,setPlates] = useState(profile.plates.flatMap(p=>Array<string>(p.pairs).fill(String(p.kg))).join(', '))
  const [error,setError] = useState('')
  const numbers = (text:string) => text.trim() ? text.split(',').map(n=>Number(n.trim())) : []
  const valid = (values:number[]) => values.length<=40 && values.every(n=>Number.isFinite(n) && n>0 && n<=500 && Math.abs(n*1000-Math.round(n*1000))<1e-6)
  const dbValues = numbers(db)
  const plateValues = numbers(plates)
  const current = {...draft,dumbbells:valid(dbValues)?dbValues:[],
    plates:valid(plateValues)&&plateValues.length<=12?[...new Set(plateValues)].map(kg=>({kg,pairs:plateValues.filter(n=>n===kg).length})):[]}
  const update = <K extends keyof Profile>(key:K,value:Profile[K]) => setDraft(p=>({...p,[key]:value}))
  const toggle = <T,>(list:T[], value:T) => list.includes(value)?list.filter(v=>v!==value):[...list,value]
  const rotatesFrom = current.split === profile.split && [...current.days].sort().join() === [...profile.days].sort().join() ? anchor : week
  const preview = generateWeek(current,week,rotatesFrom)
  function submit(e:FormEvent) {
    e.preventDefault()
    if (!draft.days.length) return setError('Choose at least one training day.')
    if (draft.equipment.includes('dumbbells') && (!dbValues.length || !valid(dbValues))) return setError('Enter valid dumbbell weights in kilograms per hand.')
    if (draft.equipment.includes('barbell') && (!valid(plateValues) || plateValues.length>12)) return setError('Enter up to 12 plate weights, one value per matched pair.')
    if (!preview.some(day=>day.targets.length)) return setError('Add usable free weights or turn off free weights only to include bodyweight exercises.')
    onSave(current)
  }
  return <form className="settings-grid" onSubmit={submit}>
    <div className="stack">
      <section className="panel"><h2>Training profile</h2>
        <div className="fields"><label>Experience<select value={draft.experience} onChange={e=>update('experience',e.target.value as Profile['experience'])}><option>New</option><option>Intermediate</option><option>Advanced</option></select></label>
        <label>Session length (min)<input type="number" min="10" max="180" required value={draft.minutes||''} onChange={e=>update('minutes',+e.target.value)}/></label>
        <label>Height (cm)<input type="number" min="50" max="300" required value={draft.height||''} onChange={e=>update('height',+e.target.value)}/></label>
        <label>Body weight (kg)<input type="number" min="20" max="500" step=".1" required value={draft.weight||''} onChange={e=>update('weight',+e.target.value)}/></label></div>
      </section>
      <section className="panel"><h2>Schedule & priorities</h2>
        <label>Training split<select value={draft.split} onChange={e=>update('split',e.target.value)}>{Object.entries(splits).map(([id,split])=><option key={id} value={id}>{split.label}</option>)}</select></label>
        <p className="field-label">Available days</p><div className="chips">{weekdays.map((name,i)=><button type="button" className="chip" aria-pressed={draft.days.includes(i)} key={name} onClick={()=>update('days',toggle(draft.days,i))}>{name}</button>)}</div>
        <p className="field-label">Priority muscles · up to 3</p><div className="chips">{muscles.map(m=><button type="button" className="chip" key={m} aria-pressed={draft.priorities.includes(m)} disabled={draft.priorities.length===3&&!draft.priorities.includes(m)} onClick={()=>update('priorities',toggle(draft.priorities,m))}>{m}</button>)}</div>
        <p className="muted">Priority muscles move earlier when they fit the split and your equipment. Sessions of at least 35 minutes add one set to each priority lift on schedules with up to four training days.</p>
      </section>
      <section className="panel"><h2>Equipment inventory</h2>
        <label className="check"><input type="checkbox" checked={draft.strict} onChange={e=>update('strict',e.target.checked)}/> Free weights only</label>
        <div className="chips">{equipmentOptions.map(([id,label])=><button type="button" key={id} className="chip" aria-pressed={draft.equipment.includes(id)} onClick={()=>update('equipment',toggle(draft.equipment,id))}>{label}</button>)}</div>
        {draft.equipment.includes('dumbbells')&&<label>Available dumbbells (kg per hand)<input value={db} onChange={e=>setDb(e.target.value)} placeholder="4, 6, 8, 10"/><small>Separate weights with commas. List loads you can use in each hand.</small></label>}
        {draft.equipment.includes('barbell')&&<div className="fields"><label>Empty bar (kg)<input type="number" min="1" max="50" step=".001" value={draft.bar||''} required onChange={e=>update('bar',+e.target.value)}/></label><label>Plate pairs (kg per plate)<input value={plates} onChange={e=>setPlates(e.target.value)} placeholder="1.25, 2.5, 5, 5"/><small>Enter each pair once. Repeat a weight if you own multiple pairs.</small></label></div>}
      </section>
      <section className="panel"><details><summary>Recent working weights (optional)</summary>
        <p className="muted">Select a manageable load you’ve used recently in the working rep range. Blank lifts start with a trial.</p>
        <div className="fields">{exercises.filter(e=>eligible(e,current)&&['per hand','total barbell'].includes(e.load)).map(e=><label key={e.id}>{e.name}<select value={loads(e,current).includes(draft.recent[e.id])?draft.recent[e.id]:''} onChange={ev=>update('recent',{...draft.recent,[e.id]:+ev.target.value})}><option value="">Calibrate</option>{loads(e,current).map(kg=><option key={kg} value={kg}>{kg} kg {e.load}</option>)}</select></label>)}</div>
      </details></section>
    </div>
    <aside className="stack settings-preview"><section className="panel">
      <h2>Schedule preview</h2><p className="muted">Review your actual training days before saving.</p>
      {preview.map(day=><div className="preview-day" key={day.date}><strong>{new Date(day.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})} · {day.title}</strong>
        <ul>{day.targets.map(t=><li key={t.exercise.id}>{t.exercise.name} · {t.sets} sets</li>)}</ul>{!day.targets.length&&<p className="muted">No eligible exercises for this day.</p>}</div>)}
      {error&&<p role="alert" className="error">{error}</p>}
      <button className="button primary wide"><Check size={18}/> Save training plan</button>
    </section><section className="panel"><details><summary>Training evidence <ChevronRight size={16}/></summary>
      <p>ACSM’s 2026 overview found that higher weekly volume can enhance hypertrophy and that reaching momentary failure did not consistently improve it. Robinson and colleagues found a relationship between training closer to failure and hypertrophy, with the exact dose–response still unclear.</p>
      <p>The app starts most lifts at two working sets, 8–12 reps and 2 RIR. Two comparable misses and a 10% ceiling for automatic load increases are app defaults. Edit weekly sets separately from load.</p>
      <p><a href="https://pubmed.ncbi.nlm.nih.gov/41843416/">ACSM position stand</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/38970765/">Robinson et al.</a></p>
    </details></section></aside>
  </form>
}
