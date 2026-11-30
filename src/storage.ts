import { defaultProfile, dateKey, monday } from './domain/planner'
import type { Day, Profile, Session } from './domain/types'

export interface StorageAdapter {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}
export interface Data {
  version: 1
  profile: Profile
  configured: boolean
  anchor: string
  overrides: Record<string, Day>
  sessions: Session[]
  active: Session | null
}
const key = 'working-set'
export function createStore(storage: StorageAdapter) {
  return {
    read(): Data {
      const raw = storage.getItem(key)
      if (raw) {
        const data = JSON.parse(raw)
        if (data.version === 1) return data
        throw new Error('This saved format requires a newer app version.')
      }
      return {version:1,profile:structuredClone(defaultProfile),configured:false,anchor:monday(dateKey(new Date())),overrides:{},sessions:[],active:null}
    },
    write(data: Data) {
      storage.setItem(key, JSON.stringify(data))
    },
  }
}
