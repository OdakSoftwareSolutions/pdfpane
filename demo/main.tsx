import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.js'
import '../src/styles.css'
import './demo.css'

const container = document.getElementById('root')
if (!container) throw new Error('Demo root element is missing')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
