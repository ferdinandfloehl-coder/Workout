import { describe, expect, it } from 'vitest'
import { exercises } from '../src/domain/exercises'
import { defaultProfile, eligible, generateWeek, loads, makeTarget, swaps, volume } from '../src/domain/planner'
import { recommend } from '../src/domain/progression'
import { nextSet, saveEntry, startSession } from '../src/domain/sessions'
import type { Entry, Profile, Session, Target } from '../src/domain/types'
import { createStore } from '../src/storage'

const week = '2026-11-30'
const profile: Profile = {...defaultProfile, priorities:['Biceps','Triceps'],dumbbells:[8,10,11,14]}
const exercise = (id:string) => exercises.find(e=>e.id===id)!
const curl = {...makeTarget(exercise('db-curl'),profile),kg:10}
const row = {...makeTarget(exercise('db-row'),profile),kg:10}
const entry = (t:Target,i:number,reps:number,overrides:Partial<Entry>={}):Entry =>
  ({id:`${t.exercise.id}-${i}`,exerciseId:t.exercise.id,kind:'work',kg:10,reps,rir:2,failed:false,...overrides})
function logged(entries:Entry[]):Session {
  return {...startSession('log',{date:week,title:'Full body',targets:[curl,row]},profile),ended:true,entries}
}

describe('planning',()=>{
  it('plans three arm-focused days with dumbbells and no bench and filters every swap',()=>{
    const plan = generateWeek(profile,week,week)
    expect(plan.map(day=>day.date)).toEqual(['2026-11-30','2026-12-02','2026-12-04'])
    expect(plan[0].targets.slice(0,2).map(t=>[t.exercise.direct,t.sets])).toEqual([['Biceps',3],['Triceps',3]])
    const selected = plan.flatMap(day=>day.targets.flatMap(t=>[t.exercise,...swaps(t.exercise,profile,day.targets.map(item=>item.exercise.id))]))
    expect(selected.every(e=>eligible(e,profile)&&e.equipment.join()==='dumbbells')).toBe(true)
    expect(selected.map(e=>e.id)).not.toContain('db-bench')
  })
  it('carries upper/lower rotation forward and computes actual symmetric plate loads',()=>{
    expect(generateWeek({...profile,split:'upper'},'2026-12-07',week)[0].title).toBe('Lower body')
    expect(loads(exercise('bb-row'),{...profile,bar:20,plates:[{kg:1.25,pairs:2},{kg:5,pairs:1}]})).toEqual([20,22.5,25,30,32.5,35])
  })
})

describe('progression',()=>{
  it('uses each exercise’s own data for independent recommendations',()=>{
    const last = logged([entry(curl,1,13),entry(curl,2,12),entry(row,1,6),entry(row,2,7)])
    expect(recommend(curl,profile,[last])).toMatchObject({kg:11,message:expect.stringContaining('13 / 12')})
    expect(recommend(row,profile,[last])).toMatchObject({kg:10,message:expect.stringContaining('6 / 7')})
    expect(recommend(row,profile,[last,last]).kg).toBe(8)
  })
  it('suggests one more rep and handles missing effort, skips and large jumps',()=>{
    const session = logged([entry(curl,1,12),entry(curl,2,10)])
    expect(recommend(curl,profile,[session])).toMatchObject({kg:10,reps:[12,11]})
    for(const patch of [{rir:null},{kind:'skip' as const},{failed:true,rir:0}]) {
      const uncertain = logged([entry(curl,1,12),entry(curl,2,12,patch)])
      expect(recommend(curl,profile,[uncertain]).kg).toBe(10)
    }
    const success = logged([entry(curl,1,12),entry(curl,2,12)])
    expect(recommend(curl,{...profile,dumbbells:[10,14]},[success])).toMatchObject({kg:10,message:expect.stringContaining('40% jump')})
  })
})

describe('storage and history',()=>{
  it('resumes at the right set and retains the original split, prescription and completed volume',()=>{
    const memory = new Map<string,string>()
    const adapter = {getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>{memory.set(k,v)}}
    const store = createStore(adapter)
    const day = {date:week,title:'Full body',targets:[structuredClone(curl),structuredClone(row)]}
    const active = startSession('session',day,profile)
    const first = entry(curl,1,11)
    store.write({...store.read(),profile,active:saveEntry(saveEntry(active,first),first)})
    const reopened = createStore(adapter).read()
    expect(reopened.active?.entries).toEqual([first])
    expect(nextSet(reopened.active!,curl.exercise.id)).toBe(2)
    const complete = {...saveEntry(reopened.active!,entry(row,1,9)),ended:true}
    store.write({...reopened,active:null,sessions:[complete],profile:{...profile,split:'ppl'}})
    day.targets[0].sets=9
    const history = store.read().sessions[0]
    expect(history.split).toBe('full')
    expect(history.day.targets[0].sets).toBe(2)
    expect(history.entries).toHaveLength(2)
    expect(volume([history.day],[history]).Biceps).toEqual({plannedDirect:2,plannedIndirect:2,doneDirect:1,doneIndirect:1})
  })
})
