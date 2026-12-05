import { Component } from 'react'
import { useLocation } from 'react-router-dom'
import { isChunkLoadError, reloadForNewDeploy } from '../lib/chunkReload.js'

// The last line of defence: an error while drawing a page used to unmount the
// whole site and leave a white page. This keeps a message and a way out on
// screen instead. Moving to another address clears it.
class Boundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error) {
    console.error('Page failed to render:', error)
    // A chunk from an older deploy that slipped past the preload handler.
    if (isChunkLoadError(error)) reloadForNewDeploy()
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.pathname !== this.props.pathname) {
      this.setState({ error: null })
    }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="flex min-h-screen items-center justify-center bg-page px-6 text-center">
        <div className="max-w-md">
          <h1 className="text-2xl font-semibold text-ink">This page did not load</h1>
          <p className="mt-3 text-soft/70">
            The site may have been updated while it was open. Reloading usually fixes it.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full bg-accent px-5 py-2.5 font-semibold text-white"
            >
              Reload the page
            </button>
            <a href="/" className="font-semibold text-accent underline-offset-2 hover:underline">
              Go to the home page
            </a>
          </div>
        </div>
      </main>
    )
  }
}

export default function AppErrorBoundary({ children }) {
  const { pathname } = useLocation()
  return <Boundary pathname={pathname}>{children}</Boundary>
}
