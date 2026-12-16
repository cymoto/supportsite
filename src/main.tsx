import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'

// The editing key used to be saved in the browser. Signing in with Google replaced it, so clear it out.
localStorage.removeItem('sup-write-key')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
