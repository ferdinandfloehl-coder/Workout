// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from '../src/App'
import { createStore } from '../src/storage'

beforeEach(()=>{
  vi.setSystemTime(new Date(2026,10,30,12))
  vi.spyOn(window,'scrollTo').mockImplementation(()=>{})
  localStorage.clear()
})
afterEach(()=>{
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('configures a week, resumes confirmed sets after remount, and shows the original plan after changing splits',()=>{
  const store = createStore(localStorage)
  const launch = () => render(<App initial={store.read()} store={store}/>)
  const click = (name:string|RegExp) => fireEvent.click(screen.getByRole('button',{name}))
  const first = launch()
  click('Settings')
  click('Biceps')
  click('Triceps')
  expect(screen.getByText('Schedule preview')).toBeTruthy()
  expect(screen.getByText('Mon · Full body')).toBeTruthy()
  click('Save training plan')
  click('Open workout')
  click('Start workout')
  expect(screen.getByRole('heading',{name:'Trial set'})).toBeTruthy()
  click('Save set')
  expect(screen.getByRole('heading',{name:'Working set 1'})).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Completed reps'),{target:{value:'11'}})
  click('Save set')
  expect(screen.getByRole('heading',{name:'Working set 2'})).toBeTruthy()
  first.unmount()

  launch()
  click('Resume workout')
  expect(screen.getByRole('heading',{name:'Working set 2'})).toBeTruthy()
  expect(store.read().active?.entries.map(e=>[e.kind,e.reps])).toEqual([['trial',8],['work',11]])
  expect(screen.getAllByText(/11 reps · 2 RIR/)).toHaveLength(1)
  click('Save set')
  click('Finish workout')
  expect(store.read().sessions[0].entries).toHaveLength(3)
  click('Settings')
  fireEvent.change(screen.getByLabelText('Training split'),{target:{value:'ppl'}})
  click('Save training plan')
  expect(screen.getByText('Push / pull / legs')).toBeTruthy()
  click('History')
  const history = screen.getByRole('main')
  expect(within(history).getByText(/Full body · 75 kg body weight/)).toBeTruthy()
  expect(within(history).getAllByText(/3 sets × 8–12 reps/).length).toBeGreaterThan(0)
  expect(within(history).getAllByText(/11 reps · 2 RIR/)).toHaveLength(1)
})
