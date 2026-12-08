import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import PreviewRouter from './PreviewRouter'
import App from './App'
import './index.css'
import { reloadForNewVersion } from './lib/lazy'

// a file of an older version went missing after a deploy: load the new version once
window.addEventListener('vite:preloadError', (e) => {
  if (reloadForNewVersion()) e.preventDefault()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {import.meta.env.VITE_PREVIEW ? (
      <PreviewRouter>
        <App />
      </PreviewRouter>
    ) : (
      <BrowserRouter>
        <App />
      </BrowserRouter>
    )}
  </StrictMode>,
)
