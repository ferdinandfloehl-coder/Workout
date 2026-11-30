import { loads } from './planner'
import type { Entry, Exercise, Profile, Session, Target } from './types'

export function loadLabel(e: Exercise, kg: number) {
  if (e.load==='bodyweight') return 'Body weight'
  if (e.load==='added') return kg ? `+${kg} kg added` : 'Body weight'
  return `${kg} kg ${e.load}`
}

export function lastWorkouts(id: string, sessions: Session[]) {
  return sessions.filter(s=>s.ended && s.day.targets.some(t=>t.exercise.id===id)
    && s.entries.some(e=>e.exerciseId===id && ['work','skip'].includes(e.kind))).slice().reverse().map(s=>({
      target:s.day.targets.find(t=>t.exercise.id===id)!,
      entries:s.entries.filter(e=>e.exerciseId===id && ['work','skip'].includes(e.kind)),
      weight:s.weight,
    }))
}

export function calibrate(t: Target, p: Profile, trial?: Entry) {
  const options = loads(t.exercise,p)
  const light = options[0] ?? 0
  if (!trial) return {kg:light, message:`Try ${loadLabel(t.exercise,light)} for up to ${t.min} clean reps. Stop with about ${Math.max(2,t.rir)} reps in reserve and save this as a trial.`}
  const lower = options.filter(kg=>kg<trial.kg).at(-1)
  const higher = options.find(kg=>kg>trial.kg)
  const result = `Trial: ${loadLabel(t.exercise,trial.kg)} for ${trial.reps} reps, ${trial.rir ?? 'unsure'} RIR.`
  if (trial.rir===null) return {kg:trial.kg,message:`${result} Repeat the trial and estimate effort before choosing a working load.`}
  if (trial.failed || trial.reps<t.min || trial.rir<Math.max(1,t.rir-1)) {
    return {kg:lower??trial.kg,message:lower!==undefined
      ? `${result} Rest and try ${loadLabel(t.exercise,lower)}.`
      : `${result} This is already the lightest listed option. Try an easier exercise if you cannot reach the range comfortably.`}
  }
  if (trial.rir>t.rir+2 && higher!==undefined) {
    if (higher<=trial.kg*1.1) return {kg:higher,message:`${result} Rest and try ${loadLabel(t.exercise,higher)}.`}
    return {kg:trial.kg,message:`${result} The next option is ${loadLabel(t.exercise,higher)}. If this trial felt very easy, rest and select that load for another trial. Stop early if you reach the target effort before ${t.min} reps.`}
  }
  return {kg:trial.kg,message:`${result} Use this load for your first working set and stop at the target effort. You can adjust it before saving.`}
}

function comparable(entries: Entry[], count: number, kg: number) {
  return entries.length>=count && entries.every(e=>e.kind==='work' && e.kg===kg && e.rir!==null)
}

export function recommend(t: Target, p: Profile, history: Session[]) {
  const previous = lastWorkouts(t.exercise.id, history)
  const last = previous[0]
  const options = loads(t.exercise,p)
  const base = {kg:t.kg, reps:Array<number>(t.sets).fill(t.min), message:t.kg===null?'Check a manageable trial load before your working sets.':'Start at the lower end of the rep range.'}
  if (!last) return base
  const work = last.entries.filter(e=>e.kind==='work')
  const observed = work[0]?.kg
  const numbers = last.entries.map(e=>e.kind==='skip'?'skipped':e.reps).join(' / ')
  const summary = `Last time: ${numbers}.`
  if (observed===undefined) return {...base,message:`${summary} Keep the existing prescription until you have working sets to compare.`}
  if (!options.includes(observed) && t.exercise.load!=='added') return {...base,message:`${summary} The logged load is outside your current inventory. Use the current prescription or recalibrate.`}
  const kg = observed
  const hold = {...base,kg,reps:base.reps.map((rep,i)=>Math.min(t.max,Math.max(rep,work[i]?.reps??rep)))}
  const preserve = last.target.kg!==null && (options.includes(last.target.kg) || t.exercise.load==='added') ? last.target.kg : t.kg
  if (!comparable(last.entries,Math.max(last.target.sets,t.sets),kg)) {
    return {...hold,kg:preserve??(last.entries.some(e=>e.kind==='skip' || e.rir===null)?null:kg),
      message:`${summary} Keep your prescription. Progression needs every prescribed set at one load with effort recorded.`}
  }
  const prior = previous[1]
  const hardMiss = (e: Entry, min: number, rir: number) => e.reps<min && (e.failed || e.rir!<=rir)
  const misses = work.filter(e=>hardMiss(e,t.min,t.rir)).length
  const lower = options.filter(weight=>weight<kg).at(-1)
  const higher = options.find(weight=>weight>kg)
  if (misses && prior && comparable(prior.entries,prior.target.sets,kg)
    && prior.entries.some(e=>hardMiss(e,prior.target.min,prior.target.rir)) && lower!==undefined) {
    return {...base,kg:lower,message:`Use ${loadLabel(t.exercise,lower)}. ${summary} You had sets below range at this load in two sessions (${prior.entries.map(e=>e.reps).join(' / ')} before that).`}
  }
  if (misses) {
    const prescribed = preserve ?? kg
    return {...hold,kg:prescribed,message:`Keep ${loadLabel(t.exercise,prescribed)}. ${summary} ${misses} set(s) fell below ${t.min} reps at the target effort or harder. Aim for ${t.min} after a full rest.`}
  }
  const reached = work.every(e=>e.reps>=Math.max(t.max,last.target.max) && !e.failed
    && e.rir!>=Math.max(0,t.rir-1,last.target.rir-1))
  if (reached && higher!==undefined && higher<=kg*1.1) {
    return {...base,kg:higher,message:`Try ${loadLabel(t.exercise,higher)}. ${summary} Every set reached the top of the range with enough reps in reserve. Restart at ${t.min} reps.`}
  }
  if (reached) {
    const reason = higher===undefined ? 'Your inventory has no higher listed load.'
      : `The next available load, ${loadLabel(t.exercise,higher)}, is a ${Math.round(100*(higher-kg)/kg)}% jump. Build up to ${t.max+2} reps at the current load, or trial the heavier load after a warm-up.`
    return {...hold,message:`Keep ${loadLabel(t.exercise,kg)}. ${summary} ${reason}`}
  }
  const index = hold.reps.findIndex((rep,i)=>rep<t.max && work[i]?.rir!==null && (work[i]?.rir??-1)>=t.rir && !work[i]?.failed)
  if (index>=0) hold.reps[index]++
  return {...hold,message:`Keep ${loadLabel(t.exercise,kg)}. ${summary} ${index>=0?`Aim for ${hold.reps[index]} reps on set ${index+1}.`:'Repeat those reps and build toward the top of the range at the target effort.'}`}
}
