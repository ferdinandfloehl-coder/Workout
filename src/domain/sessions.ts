import type { Day, Entry, Profile, Session } from './types'

export function startSession(id: string, day: Day, profile: Profile): Session {
  return {id,day:structuredClone(day),split:profile.split,weight:profile.weight,entries:[],ended:false}
}
export function saveEntry(session: Session, entry: Entry): Session {
  const exists = session.entries.some(item=>item.id===entry.id)
  return {...session,entries:exists?session.entries.map(item=>item.id===entry.id?entry:item):[...session.entries,entry]}
}
export function removeEntry(session: Session, id: string): Session {
  return {...session,entries:session.entries.filter(e=>e.id!==id)}
}
export function nextSet(session: Session, exerciseId: string) {
  return session.entries.filter(e=>e.exerciseId===exerciseId && (e.kind==='work' || e.kind==='skip')).length+1
}
