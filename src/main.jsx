import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// "/" shows the landing page, "#/app" shows the khata app. Each loads only its own code.
const Landing = lazy(() => import('./landing/Landing.jsx'))
const App = lazy(() => import('./App.jsx'))

const inApp = () => window.location.hash.startsWith('#/app')

function Root() {
  const [app, setApp] = useState(inApp)
  useEffect(() => {
    const on = () => setApp(inApp())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const start = () => {
    window.location.hash = '/app'
    window.scrollTo(0, 0)
  }
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center bg-paper text-2xl font-extrabold text-ink">बोलके खाता…</div>}>
      {app ? <App /> : <Landing onStart={start} />}
    </Suspense>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
