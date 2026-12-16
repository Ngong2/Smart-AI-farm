import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

const preloadReloadKey = 'smart-farm-preload-reload'
let reloading = false

window.addEventListener('vite:preloadError', (event) => {
  if (!reloading) {
    try {
      // Reload at most once for this entry bundle, even if the asset is still missing.
      if (sessionStorage.getItem(preloadReloadKey) === import.meta.url) return
      sessionStorage.setItem(preloadReloadKey, import.meta.url)
    } catch {
      return
    }

    reloading = true
    window.location.reload()
  }
  event.preventDefault()
})

class PageErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main className="mx-auto max-w-6xl px-5 py-12">
        <h1 className="text-xl font-semibold">Couldn’t load this page</h1>
        <button
          type="button"
          className="mt-4 rounded-md bg-farm-forest px-4 py-2 font-semibold text-white"
          onClick={() => window.location.reload()}
        >
          Reload page
        </button>
      </main>
    )
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PageErrorBoundary>
      <App />
    </PageErrorBoundary>
  </StrictMode>,
)
