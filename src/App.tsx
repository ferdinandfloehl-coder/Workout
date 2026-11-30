import { useRef, useState } from 'react'
import { newId } from './id'
import { CalendarDays, Dumbbell, History as HistoryIcon, Settings2, ShieldCheck, Zap } from 'lucide-react'
import { dateKey, eligible, generateWeek, monday } from './domain/planner'
import { recommend } from './domain/progression'
import { startSession } from './domain/sessions'
import type { Day, Profile, Target } from './domain/types'
import { createStore, type Data } from './storage'
import { Week } from './views/Week'
import { Today } from './views/Today'
import { History } from './views/History'
import { Settings } from './views/Settings'

const nav = [
  {name:'Week',icon:CalendarDays,title:'Training week',description:'Plan your sessions and track your weekly volume.'},
  {name:'Today',icon:Zap,title:'Today’s workout',description:'Review your targets and log each set.'},
  {name:'History',icon:HistoryIcon,title:'Workout history',description:'Compare your original targets with what you lifted.'},
  {name:'Settings',icon:Settings2,title:'Training settings',description:'Set your schedule, equipment, and muscle priorities.'},
] as const
type View = typeof nav[number]['name']

export function App({initial,store}: {initial:Data;store:ReturnType<typeof createStore>}) {
  const saved = useRef(initial)
  const [data,setData] = useState(initial)
  const [view,setView] = useState<View>('Week')
  const today = dateKey(new Date())
  const currentWeek = monday(today)
  const [week,setWeek] = useState(currentWeek)
  const [workoutDate,setWorkoutDate] = useState(today)
  const [error,setError] = useState('')
  const meta = nav.find(item=>item.name===view)!
  function update(change:(d:Data)=>Data) {
    const next = change(saved.current)
    try {
      store.write(next)
      saved.current = next
      setData(next)
      setError('')
      return true
    } catch {
      setError('Could not save to this device. Free up browser storage or allow local storage, then try again.')
      return false
    }
  }
  function weekAt(key:string) {
    return generateWeek(data.profile,key,data.anchor).map(day=>data.overrides[day.date]??day)
  }
  const days = weekAt(week)
  const day = weekAt(monday(workoutDate)).find(item=>item.date===workoutDate)
  const recommended = day && {...day,targets:day.targets.map(t=>{
    if(t.manualLoad) return {...t,recommendation:'Using your load override.',repGoals:Array<number>(t.sets).fill(t.min)}
    const next = recommend(t,data.profile,data.sessions)
    return {...t,kg:next.kg,repGoals:next.reps,recommendation:next.message}
  })}
  function go(next:View) {
    setView(next)
    if (next==='Today') setWorkoutDate(today)
    window.scrollTo(0,0)
  }
  function openWorkout(date?:string) {
    go('Today')
    setWorkoutDate(date??today)
  }
  function setDay(item:Day) {
    update(d=>({...d,overrides:{...d.overrides,[item.date]:item}}))
  }
  function setTarget(t:Target, previousId:string) {
    if (!day) return
    const {repGoals,recommendation,...edited} = t
    const original = day.targets.find(item=>item.exercise.id===previousId)
    if (original && previousId===t.exercise.id && !t.manualLoad) edited.kg=original.kg
    setDay({...day,targets:day.targets.map(item=>item.exercise.id===previousId?edited:item)})
  }
  function setProfile(profile:Profile) {
    const reset = profile.split!==data.profile.split || [...profile.days].sort().join()!==[...data.profile.days].sort().join()
    const overrides = reset ? {} : Object.fromEntries(Object.entries(data.overrides).filter(([,item])=>item.targets.every(t=>eligible(t.exercise,profile))))
    if (update(d=>({...d,profile,configured:true,anchor:reset?currentWeek:d.anchor,overrides}))) {
      setWeek(currentWeek)
      go('Week')
    }
  }
  function finish() {
    const didSave = update(d=>d.active?{...d,sessions:[...d.sessions,{...d.active,ended:true}],active:null}:d)
    if(didSave) go('History')
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <button className="brand" onClick={()=>go('Week')}><span className="brand-icon"><Dumbbell size={23} strokeWidth={2.5}/></span><span><strong>Working Set</strong><small>Training planner</small></span></button>
      <nav aria-label="Main views">{nav.map(({name,icon:Icon})=><button key={name} className={view===name?'active':''} aria-current={view===name?'page':undefined} onClick={()=>go(name)}><Icon size={20}/><span>{name}</span>{name==='Today'&&data.active&&<i/>}</button>)}</nav>
      <div className="device-note"><ShieldCheck size={17}/><span>Saved on this device</span></div>
    </aside>
    <main className="main">
      <header className="page-heading"><div><h1>{meta.title}</h1><p>{meta.description}</p></div><div className="date-pill"><CalendarDays size={16}/>{new Date(today+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}</div></header>
      {error&&<p className="error" role="alert">{error}</p>}
      {view==='Week'&&<Week week={week} today={today} days={days} profile={data.profile} sessions={data.active?[...data.sessions,data.active]:data.sessions} active={data.active} configured={data.configured} onWeek={setWeek} onSettings={()=>go('Settings')} onToday={openWorkout} onDay={setDay}/>}
      {view==='Today'&&<Today key={data.active?.id??workoutDate} day={recommended} active={data.active} history={data.sessions} profile={data.profile} onStart={item=>update(d=>d.active?d:{...d,active:startSession(newId(),item,d.profile)})} onChange={s=>update(d=>d.active?.id===s.id?{...d,active:s}:d)} onDone={finish} onWeek={()=>go('Week')} onEdit={setTarget}/>}
      {view==='History'&&<History sessions={data.sessions}/>}
      {view==='Settings'&&<Settings profile={data.profile} week={currentWeek} anchor={data.anchor} onSave={setProfile}/>}
    </main>
  </div>
}

