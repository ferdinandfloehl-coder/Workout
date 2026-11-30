import { useState, type FormEvent } from 'react'
import { newId } from '../id'
import { Check, ChevronRight, Clock3, Dumbbell, Plus, Undo2 } from 'lucide-react'
import { calibrate, lastWorkouts, loadLabel } from '../domain/progression'
import { loads } from '../domain/planner'
import { nextSet, removeEntry, saveEntry } from '../domain/sessions'
import type { Day, Entry, Profile, Session, Target } from '../domain/types'
import { TargetEditor } from './Week'

export function Prescription({target:t}: {target:Target}) {
  return <p className="prescription-line">{t.sets} sets × {t.min}–{t.max} reps <span>·</span> {t.kg===null?'Calibrate load':loadLabel(t.exercise,t.kg)} <span>·</span> {t.rir} RIR <span>·</span> {t.rest}s rest</p>
}
export function EntryText({entry:e,target:t,weight}: {entry:Entry;target:Target;weight:number}) {
  return <>{e.kind==='skip'?'Skipped work set':<>{e.kind==='work'?'Work':e.kind==='warmup'?'Warm-up':'Trial'} · {loadLabel(t.exercise,e.kg)}{t.exercise.load==='added'&&` (${Number((weight+e.kg).toFixed(2))} kg body + load)`} · {e.reps} reps · {e.rir??'Unsure'} RIR{e.failed?' · Failed attempt':''}</>}</>
}
function Logger({target:t,session,profile,onChange}: {target:Target;session:Session;profile:Profile;onChange:(s:Session)=>boolean}) {
  const entries = session.entries.filter(e=>e.exerciseId===t.exercise.id)
  const trial = entries.filter(e=>e.kind==='trial').at(-1)
  const available = loads(t.exercise,profile)
  const check = calibrate(t,profile,trial)
  const setNumber = nextSet(session,t.exercise.id)
  const initial = ():Entry => ({
    id:newId(),exerciseId:t.exercise.id,kind:t.kg===null&&!trial?'trial':'work',
    kg:t.kg??check.kg,reps:t.repGoals?.[setNumber-1]??t.min,rir:t.rir,failed:false,
  })
  const [entry,setEntry] = useState(initial)
  const [undo,setUndo] = useState<{before?:Entry; after:Entry}|null>(null)
  const isExisting = entries.some(e=>e.id===entry.id)
  function record(e:Entry) {
    const saved = saveEntry(session,e)
    const savedTrial = e.kind==='trial'?e:trial
    const next = nextSet(saved,t.exercise.id)
    const newCheck = calibrate(t,profile,savedTrial)
    if (!onChange(saved)) return
    setUndo({before:entries.find(item=>item.id===e.id),after:e})
    setEntry({...initial(),kind:'work',kg:t.kg??newCheck.kg,reps:t.repGoals?.[next-1]??t.min})
  }
  function submit(event:FormEvent) {
    event.preventDefault()
    record(entry)
  }
  function undoEntry() {
    if (!undo) return
    if (!onChange(undo.before?saveEntry(session,undo.before):removeEntry(session,undo.after.id))) return
    setEntry(undo.after)
    setUndo(null)
  }
  const fixed = t.exercise.load==='bodyweight'
  return <div className="log-area">
    {t.kg===null&&<div className="instruction"><strong>First-session weight check</strong><p>{check.message}</p>
      {available.length>1&&<p className="muted">Available loads: {available.join(', ')} kg {t.exercise.load}.</p>}</div>}
    <form onSubmit={submit} className="logger">
      <div className="section-heading"><h3>{isExisting?'Edit saved set':entry.kind==='work'?`Working set ${setNumber}`:entry.kind==='trial'?'Trial set':'Warm-up set'}</h3>
        <select aria-label="Set type" value={entry.kind==='skip'?'work':entry.kind} onChange={e=>setEntry({...entry,kind:e.target.value as Entry['kind']})}><option value="work">Working</option><option value="warmup">Warm-up</option><option value="trial">Trial</option></select></div>
      <div className="log-fields">
        {!fixed&&<label>kg {t.exercise.load}<input aria-label={`kg ${t.exercise.load}`} type="number" inputMode="decimal" required min="0" max="1000" step=".001" value={Number.isNaN(entry.kg)?'':entry.kg} onChange={e=>setEntry({...entry,kg:e.target.valueAsNumber})}/></label>}
        <label>Completed reps<input type="number" inputMode="numeric" required min="0" max="200" value={Number.isNaN(entry.reps)?'':entry.reps} onChange={e=>setEntry({...entry,reps:e.target.valueAsNumber})}/></label>
        <label>RIR<select value={entry.rir??''} onChange={e=>setEntry({...entry,rir:e.target.value===''?null:+e.target.value})}><option value="">Unsure</option>{Array.from({length:11},(_,i)=><option key={i} value={i}>{i}{i===10?'+':''}</option>)}</select></label>
      </div>
      <label className="check"><input type="checkbox" checked={entry.failed} onChange={e=>setEntry({...entry,failed:e.target.checked,rir:e.target.checked?0:entry.rir})}/> Failed rep attempt</label>
      <div className="log-buttons"><button className="button primary"><Check size={18}/> {isExisting?'Update set':'Save set'}</button>
        {isExisting?<button className="button quiet" type="button" onClick={()=>setEntry(initial())}>Cancel</button>:<button className="button quiet" type="button" onClick={()=>record({...entry,kind:'skip',kg:t.kg??check.kg,reps:0,rir:null,failed:false})}>Skip working set</button>}</div>
    </form>
    {entries.length>0&&<div className="saved-entries"><div className="section-heading"><strong>Saved sets</strong><div className="actions"><button className="button small quiet" onClick={undoEntry} disabled={!undo}><Undo2 size={15}/> Undo</button><button className="button small quiet" onClick={()=>setEntry({...initial(),kind:'work'})}><Plus size={15}/> Add set</button></div></div>
      {entries.map((e,i)=><div className="entry-row" key={e.id}><span><b>{i+1}.</b> <EntryText entry={e} target={t} weight={session.weight}/></span><div className="actions"><button className="text-button" onClick={()=>setEntry(e.kind==='skip'?{...initial(),id:e.id,kind:'work'}:{...e})}>Edit</button><button className="text-button" onClick={()=>{const updated=removeEntry(session,e.id);if(onChange(updated)){setEntry({...initial(),kind:'work',reps:t.repGoals?.[nextSet(updated,t.exercise.id)-1]??t.min});setUndo(null)}}}>Remove</button></div></div>)}</div>}
  </div>
}

export function Today({day,active,history,profile,onStart,onChange,onDone,onWeek,onEdit}: {
  day:Day|undefined; active:Session|null;history:Session[];profile:Profile;
  onStart:(day:Day)=>void;onChange:(s:Session)=>boolean;onDone:()=>void;onWeek:()=>void;onEdit:(target:Target,previousId:string)=>void
}) {
  const [selected,setSelected]=useState<string|null>(null)
  const [editing,setEditing]=useState<string|null>(null)
  const workout = active?.day??day
  const next = active?.day.targets.find(t=>nextSet(active,t.exercise.id)<=t.sets)
  const selectedId = selected??next?.exercise.id??workout?.targets[0]?.exercise.id
  const count = active?.entries.filter(e=>e.kind==='work'&&e.reps>0).length??0
  const planned = workout?.targets.reduce((sum,t)=>sum+t.sets,0)??0
  if (!workout) return <section className="panel blank"><CalendarRest/><h2>Rest day</h2><p>Choose a scheduled session in Week if you want to train today.</p><button className="button primary" onClick={onWeek}>View weekly schedule</button></section>
  return <div className="today-wrap">
    <section className="panel today-header"><div className="workout-icon"><Dumbbell size={24}/></div>
      <div><p className="eyebrow">{active?'IN PROGRESS':'WORKOUT PRESCRIPTION'}</p><h2>{workout.title}</h2><p className="muted">{new Date(workout.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})} · {workout.targets.length} exercises · {profile.minutes} min</p></div>
      {!active&&planned>0&&<button className="button primary" onClick={()=>{setEditing(null);onStart(workout)}}>Start workout <ChevronRight size={17}/></button>}
    </section>
    {active&&<div className="progress-strip"><span>{count} / {planned} working sets logged</span><progress max={planned||1} value={Math.min(count,planned)}/></div>}
    <details className="rir"><summary>What is RIR?</summary><p>Reps in reserve (RIR) means how many more clean reps you think you could have done. Use 0 if you couldn’t do another clean rep. Count completed reps only and mark failed attempts separately.</p></details>
    {workout.targets.map(t=>{
      const id=t.exercise.id
      const open=id===selectedId
      const last=lastWorkouts(id,history)[0]
      const done=active?nextSet(active,id)-1:0
      return <section className="panel lift" key={id}>
        <button className="lift-toggle" aria-expanded={open} onClick={()=>setSelected(open?'':id)}><div><h3>{t.exercise.name}</h3><Prescription target={t}/></div><span>{active&&`${done}/${t.sets}`} <ChevronRight size={18}/></span></button>
        {(open||!active)&&<div className="lift-body">
          {last&&<p className="last-session"><strong>Last session</strong> {last.entries.map((e,i)=><span key={e.id}>{i>0?' · ':''}{e.kind==='skip'?'Skipped':`${e.reps} reps at ${loadLabel(t.exercise,e.kg)} (${e.rir??'unsure'} RIR)`}</span>)}{t.exercise.load==='added'&&` · Body weight ${last.weight} kg`}</p>}
          {t.recommendation&&<p className="recommendation">{t.recommendation}</p>}
          {t.repGoals&&<p className="muted">Rep targets per set · {t.repGoals.join(' / ')}</p>}
          {active?<Logger target={t} session={active} profile={profile} onChange={onChange}/>:<>
            <button className="text-button" onClick={()=>setEditing(editing===id?null:id)}>Override target</button>
            {editing===id&&<TargetEditor target={t} profile={profile} used={workout.targets.map(x=>x.exercise.id)} onClose={()=>setEditing(null)} onSave={target=>{onEdit(target,id);setEditing(null)}}/>}
          </>}
        </div>}
      </section>
    })}
    {!planned&&<p className="panel">This session has no eligible exercises. Check your equipment in Settings.</p>}
    {active&&<div className="finish"><button className="button primary" onClick={onDone}><Check size={17}/> Finish workout</button></div>}
  </div>
}
function CalendarRest() { return <Clock3 size={28}/> }
