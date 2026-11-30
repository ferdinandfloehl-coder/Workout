export const muscles = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'] as const
export type Muscle = typeof muscles[number]
export type Equipment = 'dumbbells' | 'barbell' | 'bench' | 'rack' | 'pullup'
export type Load = 'per hand' | 'total barbell' | 'added' | 'bodyweight'
export type Pattern = 'push' | 'pull' | 'legs'
export interface Exercise {
  id: string
  name: string
  pattern: Pattern
  direct: Muscle
  indirect: Muscle[]
  equipment: Equipment[]
  load: Load
  isolation?: boolean
}
export interface Profile {
  experience: 'New' | 'Intermediate' | 'Advanced'
  height: number
  weight: number
  days: number[]
  minutes: number
  split: string
  priorities: Muscle[]
  strict: boolean
  equipment: Equipment[]
  dumbbells: number[]
  bar: number
  plates: { kg: number; pairs: number }[]
  recent: Record<string, number>
}
export interface Target {
  exercise: Exercise
  sets: number
  min: number
  max: number
  rest: number
  rir: number
  kg: number | null
  manualLoad?: boolean
  repGoals?: number[]
  recommendation?: string
}
export interface Day {
  date: string
  title: string
  targets: Target[]
}
export interface Entry {
  id: string
  exerciseId: string
  kind: 'work' | 'warmup' | 'skip' | 'trial'
  kg: number
  reps: number
  rir: number | null
  failed: boolean
}
export interface Session {
  id: string
  day: Day
  split: string
  weight: number
  entries: Entry[]
  ended: boolean
}
