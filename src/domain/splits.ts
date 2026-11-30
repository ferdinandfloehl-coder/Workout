import type { Pattern } from './types'

interface WorkoutTemplate {
  title: string
  patterns: Pattern[]
}
export const splits: Record<string, {label: string; rotation: WorkoutTemplate[]}> = {
  full: {label:'Full body', rotation:[{title:'Full body', patterns:['push','pull','legs']}]},
  upper: {label:'Upper / lower', rotation:[{title:'Upper body', patterns:['push','pull']},{title:'Lower body', patterns:['legs']}]},
  ppl: {label:'Push / pull / legs', rotation:[{title:'Push',patterns:['push']},{title:'Pull',patterns:['pull']},{title:'Legs',patterns:['legs']}]},
}
