import { exercises } from './exercises'
import { splits } from './splits'
import { muscles, type Day, type Exercise, type Muscle, type Profile, type Target, type Session } from './types'

export const weekdays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
export const defaultProfile: Profile = {
  experience:'New', height:175, weight:75, days:[0,2,4], minutes:45,
  split:'full', priorities:[], strict:true, equipment:['dumbbells'],
  dumbbells:[4,6,8,10,12,14,16,18,20], bar:20, plates:[], recent:{},
}
export function dateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
}
export function offsetDate(key: string, days: number) {
  const date = new Date(key+'T12:00:00')
  date.setDate(date.getDate()+days)
  return dateKey(date)
}
export function monday(key: string) {
  return offsetDate(key,-((new Date(key+'T12:00:00').getDay()+6)%7))
}
export function trainingIndex(week: string, anchor: string, daysPerWeek: number) {
  return Math.round((Date.parse(week)-Date.parse(anchor))/604800000)*daysPerWeek
}
export function eligible(exercise: Exercise, p: Profile): boolean {
  if (p.strict && !['per hand','total barbell'].includes(exercise.load)) return false
  return exercise.equipment.every(item => p.equipment.includes(item)
    && (item !== 'dumbbells' || p.dumbbells.some(kg => kg > 0))
    && (item !== 'barbell' || p.bar > 0))
}
export function swaps(current: Exercise, p: Profile, used: string[]) {
  return exercises.filter(e => e.pattern === current.pattern && !used.includes(e.id) && eligible(e,p))
    .sort((a,b) => Number(b.direct === current.direct)-Number(a.direct === current.direct))
}
export function loads(e: Exercise, p: Profile): number[] {
  if (e.load === 'per hand') return [...new Set(p.dumbbells.filter(kg => kg > 0))].sort((a,b)=>a-b)
  if (e.load === 'bodyweight' || e.load === 'added') return [0]
  let totals = new Set([p.bar])
  for (const {kg,pairs} of p.plates) {
    const previous = [...totals]
    for (let n=1; n<=pairs; n++) {
      for (const total of previous) totals.add(Number((total+2*n*kg).toFixed(3)))
    }
  }
  return [...totals].sort((a,b)=>a-b)
}
export function makeTarget(e: Exercise, p: Profile): Target {
  const recent = p.recent[e.id]
  return {exercise:e, sets:2, min:8, max:12, rest:e.isolation?75:120, rir:2,
    kg:e.load==='bodyweight' || e.load==='added' ? 0 : loads(e,p).includes(recent) ? recent : null}
}
export function generateWeek(p: Profile, week: string, anchor: string): Day[] {
  const rotation = splits[p.split].rotation
  const start = trainingIndex(week,anchor,p.days.length)
  return [...p.days].sort((a,b)=>a-b).map((weekday,index)=>{
    const slot = start+index
    const template = rotation[((slot%rotation.length)+rotation.length)%rotation.length]
    const available = exercises.filter(e => template.patterns.includes(e.pattern) && eligible(e,p))
    const limit = Math.min(p.experience === 'New' ? 6 : 7, Math.max(1, Math.floor(p.minutes/8)))
    const chosen: Exercise[] = []
    const add = (e?: Exercise) => { if(e && chosen.length<limit && !chosen.includes(e)) chosen.push(e) }
    for (const muscle of p.priorities) add(available.find(e => e.direct===muscle))
    for (const pattern of template.patterns) {
      if (!chosen.some(e=>e.pattern===pattern && !e.isolation)) add(available.find(e=>e.pattern===pattern && !e.isolation))
    }
    const remaining = available.filter(e=>!chosen.some(item=>item.direct===e.direct))
    const shift = remaining.length ? ((slot%remaining.length)+remaining.length)%remaining.length : 0
    for (const e of [...remaining.slice(shift),...remaining.slice(0,shift),...available]) {
      if (!chosen.some(item=>item.direct===e.direct)) add(e)
    }
    return {date:offsetDate(week,weekday),title:template.title,targets:chosen.map(e=>({...makeTarget(e,p),
      sets: p.priorities.includes(e.direct) && p.minutes >= 35 && p.days.length<=4 ? 3 : 2}))}
  })
}
export function volume(days: Day[], sessions: Session[]) {
  const result = Object.fromEntries(muscles.map(m=>[m,{plannedDirect:0,plannedIndirect:0,doneDirect:0,doneIndirect:0}])) as Record<Muscle, {plannedDirect:number;plannedIndirect:number;doneDirect:number;doneIndirect:number}>
  for (const {targets} of days) for (const {exercise,sets} of targets) {
    result[exercise.direct].plannedDirect+=sets
    for (const m of exercise.indirect) result[m].plannedIndirect+=sets
  }
  for (const session of sessions) for (const {exercise} of session.day.targets) {
    const count = session.entries.filter(e=>e.exerciseId===exercise.id && e.kind==='work' && e.reps>0).length
    result[exercise.direct].doneDirect+=count
    for (const m of exercise.indirect) result[m].doneIndirect+=count
  }
  return result
}
