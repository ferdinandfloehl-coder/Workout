import { useState } from 'react'
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, Dumbbell, ListChecks, SlidersHorizontal, Target as TargetIcon } from 'lucide-react'
import { makeTarget, offsetDate, swaps, volume } from '../domain/planner'
import { loadLabel } from '../domain/progression'
import { splits } from '../domain/splits'
import type { Day, Profile, Session, Target } from '../domain/types'

const shortDate = (d:string) => new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})
const iso = (d:string) => new Date(d+'T12:00:00')
export function TargetEditor({target:t,profile,used,onSave,onClose}: {target:Target;profile:Profile;used:string[];onSave:(t:Target)=>void;onClose:()=>void}) {
  const [draft,setDraft] = useState(t)
  const options = swaps(t.exercise, profile, used)
  return <form className="target-editor" onSubmit={e=>{e.preventDefault();onSave(draft)}}>
    <label>Exercise<select value={draft.exercise.id} onChange={e=>setDraft(e.target.value===t.exercise.id?t:{...makeTarget(options.find(item=>item.id===e.target.value)!,profile),sets:draft.sets})}>
      <option value={t.exercise.id}>{t.exercise.name}</option>{options.map(e=><option value={e.id} key={e.id}>{e.name}</option>)}
    </select></label>
    <div className="fields target-fields">
      {([['sets','Working sets',1,12],['min','Min reps',1,draft.max],['max','Max reps',draft.min,50],['rest','Rest (sec)',15,600],['rir','Target RIR',draft.exercise.isolation?0:1,5]] as const).map(([key,label,min,max])=><label key={key}>{label}<input type="number" min={min} max={max} required value={draft[key]} onChange={e=>setDraft({...draft,[key]:+e.target.value})}/></label>)}
      {draft.exercise.load!=='bodyweight'&&<label>Load (kg {draft.exercise.load})<input type="number" step=".001" min="0" max="1000" placeholder="Auto" value={draft.kg??''} onChange={e=>setDraft({...draft,kg:e.target.value===''?null:+e.target.value,manualLoad:e.target.value!==''})}/></label>}
    </div>
    <div className="actions"><button type="button" className="button quiet" onClick={onClose}>Cancel</button><button className="button primary">Save target</button></div>
  </form>
}
export function Week({week,today,days,profile,sessions,active,configured,onWeek,onSettings,onToday,onDay}: {
  week:string; today:string; days:Day[]; profile:Profile; sessions:Session[]; active:Session|null; configured:boolean
  onWeek:(date:string)=>void; onSettings:()=>void; onToday:(date?:string)=>void; onDay:(day:Day)=>void
}) {
  const [selected,setSelected] = useState(today)
  const [editing,setEditing] = useState<string|null>(null)
  const day = days.find(d=>d.date===selected) ?? days.find(d=>d.date===today) ?? days[0]
  const current = active?.day ?? days.find(d=>d.date===today) ?? days.find(d=>d.date>=today)
  const weekly = sessions.filter(s=>s.day.date>=week && s.day.date<=offsetDate(week,6))
  const totals = volume(days,weekly)
  const direct = Object.entries(totals).filter(([,n])=>n.plannedDirect||n.plannedIndirect||n.doneDirect||n.doneIndirect)
  const work = days.flatMap(d=>d.targets).reduce((sum,t)=>sum+t.sets,0)
  const selectedIndex = day ? days.indexOf(day)+1 : 0
  const heroTitle = active ? 'Pick up where you left off.' : 'Your training, in focus.'
  return <>
    <section className="hero has-image">
      <div className="hero-content"><p className="hero-label"><span/> {active?'WORKOUT IN PROGRESS':'TRAINING PLAN'}</p>
      <h2>{heroTitle}</h2><p>{active ? active.day.title+' · Your confirmed sets are saved.' : 'Your schedule, working sets, and next session.'}</p>
      <button className="button hero-button" onClick={()=>onToday(current?.date)}>{active?'Resume workout':'View workout'} <ArrowRight size={17}/></button></div>
    </section>
    <div className="summary-grid">
      <div className="stat"><span className="stat-icon"><CalendarDays size={19}/></span><div><span>Training split</span><strong>{splits[profile.split].label}</strong></div></div>
      <div className="stat"><span className="stat-icon"><ListChecks size={19}/></span><div><span>Scheduled sessions</span><strong>{days.length} days <small>/ week</small></strong></div></div>
      <div className="stat"><span className="stat-icon"><TargetIcon size={19}/></span><div><span>Planned working sets</span><strong>{work} sets <small>/ week</small></strong></div></div>
    </div>
    <div className="week-grid">
      <section className="panel schedule">
        <div className="section-heading"><div><h2>Weekly schedule</h2><p>{shortDate(week)} – {shortDate(offsetDate(week,6))}, {iso(week).getFullYear()}</p></div><div className="actions"><button aria-label="Previous week" className="icon-button" onClick={()=>onWeek(offsetDate(week,-7))}><ChevronLeft size={18}/></button><button aria-label="Next week" className="icon-button" onClick={()=>onWeek(offsetDate(week,7))}><ChevronRight size={18}/></button></div></div>
        <div className="calendar">{Array.from({length:7},(_,i)=>{
          const date=offsetDate(week,i)
          const planned=days.find(d=>d.date===date)
          const done=weekly.some(s=>s.ended&&s.day.date===date)
          return <button key={date} type="button" className={'calendar-day'+(date===day?.date?' selected':'')} aria-label={`${shortDate(date)}, ${planned?.title??'rest day'}${done?', completed':''}`} aria-pressed={date===day?.date} disabled={!planned} onClick={()=>{setSelected(date);setEditing(null)}}>
            <span>{iso(date).toLocaleDateString('en-US',{weekday:'short'})}</span><strong>{iso(date).getDate()}</strong><i className={planned?'scheduled':''}/>
          </button>
        })}</div>
        {day&&<><div className="workout-heading"><div className="workout-icon"><Dumbbell size={21}/></div><div><p className="eyebrow">SESSION {selectedIndex} {day.date===today&&'· TODAY'}</p><h3>{day.title}</h3><p className="muted workout-meta"><Clock3 size={14}/> {profile.minutes} min <span>·</span> {day.targets.length} exercises</p></div><button className="button quiet open-workout" onClick={()=>onToday(day.date)}>Open workout <ChevronRight size={16}/></button></div>
          <div className="exercise-list">{day.targets.map(t=><div key={t.exercise.id}>
            <div className="exercise-row"><div><strong>{t.exercise.name}</strong><small>{t.exercise.direct}{profile.priorities.includes(t.exercise.direct)?' · Priority':''}</small></div><span className="set-count">{t.sets} × {t.min}–{t.max}</span><button className="icon-button plain" aria-label={`Edit ${t.exercise.name}`} onClick={()=>setEditing(editing===t.exercise.id?null:t.exercise.id)}><SlidersHorizontal size={16}/></button></div>
            {editing===t.exercise.id&&<TargetEditor target={t} profile={profile} used={day.targets.map(item=>item.exercise.id)} onClose={()=>setEditing(null)} onSave={item=>{onDay({...day,targets:day.targets.map(target=>target.exercise.id===t.exercise.id?item:target)});setEditing(null)}}/>}
          </div>)}</div>
          {!day.targets.length&&<p>No exercises fit this session’s equipment. Update your inventory in Settings.</p>}
          <details className="prescription"><summary>View prescription details</summary>{day.targets.map(t=><p key={t.exercise.id}>{t.exercise.name} · {t.kg===null?'First-session calibration':loadLabel(t.exercise,t.kg)} · {t.rest}s rest · {t.rir} RIR</p>)}</details>
        </>}
      </section>
      <aside className="stack">
        <section className="panel volume"><div className="section-heading"><div><h2>Muscle volume</h2><p>Working sets this week</p></div><span className="stat-icon"><TargetIcon size={19}/></span></div>
          <div className="volume-legend"><span><i/> Direct</span><span><i/> Indirect</span><span>Done / planned</span></div>
          {direct.map(([m,v])=><div className="volume-row" key={m}><div><strong>{m}</strong><span><b>{v.doneDirect}/{v.plannedDirect}</b> <em>{v.doneIndirect}/{v.plannedIndirect}</em></span></div><div className="bar"><i style={{width:`${100*v.plannedDirect/Math.max(12,v.plannedDirect+v.plannedIndirect)}%`}}/><i style={{width:`${100*v.plannedIndirect/Math.max(12,v.plannedDirect+v.plannedIndirect)}%`}}/></div></div>)}
          {!direct.length&&<p className="muted">Sets will appear here when you plan or log a workout.</p>}
        </section>
        <section className="panel plan-panel"><span className="stat-icon"><SlidersHorizontal size={18}/></span><h2>{configured?'Training preferences':'Make it your plan'}</h2><p>{configured?(profile.priorities.join(', ')||'Balanced muscle priorities'):'This starter week is editable. Set your schedule, equipment, and muscle priorities.'}</p><button className="button quiet wide" onClick={onSettings}>{configured?'Edit training plan':'Set up training'} <ChevronRight size={17}/></button></section>
      </aside>
    </div>
  </>
}
