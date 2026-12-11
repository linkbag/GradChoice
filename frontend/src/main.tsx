import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Apply the optional webfont once its stylesheet arrives. System fonts can
// render the app immediately, including on networks that block Google Fonts.
const siteFont = document.querySelector<HTMLLinkElement>('#site-font')
if (siteFont) {
  if (siteFont.sheet) siteFont.media = 'all'
  else siteFont.addEventListener('load', () => { siteFont.media = 'all' }, { once: true })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
