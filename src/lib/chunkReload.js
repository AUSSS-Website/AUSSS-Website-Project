// A deploy renames every code-split chunk (assets/<Page>-<hash>.js) and the
// old files are gone. A tab opened before the deploy still asks for the old
// names when it moves to another page, the import fails, and without help the
// page went white. Vite reports such a failure as a `vite:preloadError` event:
// the answer is to load the page afresh, which brings the new names.
//
// Only once in a short while: if the fresh page fails as well, something else
// is wrong, and the error is left to reach the error boundary (AppErrorBoundary),
// which says so instead of reloading for ever.

const KEY = 'ausss:chunk-reload-at'
const WINDOW_MS = 10_000

function storage() {
  try {
    return window.sessionStorage
  } catch {
    return null // storage switched off: no reload, the boundary takes it
  }
}

/** True (and the page reloading) when a fresh load is worth a try. */
export function reloadForNewDeploy(now = Date.now()) {
  const store = storage()
  if (!store) return false
  const last = Number(store.getItem(KEY)) || 0
  if (now - last < WINDOW_MS) return false
  store.setItem(KEY, String(now))
  window.location.reload()
  return true
}

/** Does this error look like a chunk that could not be fetched? */
export function isChunkLoadError(error) {
  const text = String(error?.message || error || '')
  return /dynamically imported module|Importing a module script failed|module script|Unable to preload CSS|error loading dynamically imported/i.test(
    text,
  )
}

export function installChunkReload() {
  window.addEventListener('vite:preloadError', (event) => {
    // preventDefault keeps the failed import from throwing while the page
    // reloads; without a reload it must throw, so the boundary can show it.
    if (reloadForNewDeploy()) event.preventDefault()
  })
}
