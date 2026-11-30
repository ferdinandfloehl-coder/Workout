import { createRoot } from 'react-dom/client'
import { App } from './App'
import { createStore } from './storage'
import './styles.css'

const root = createRoot(document.getElementById('root')!)
try {
  const store=createStore(localStorage)
  root.render(<App initial={store.read()} store={store}/>)
} catch {
  root.render(<main className="main"><h1>Training data could not be opened</h1><p>Check browser storage access or open the app in the version that created your data.</p></main>)
}
