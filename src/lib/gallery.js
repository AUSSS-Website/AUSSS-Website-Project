// The public gallery: one snapshot document, live from the database.
//
// The PNSD officers edit albums and photos in the portal (src/portal/pages/gallery);
// the public site reads the result through rpc/gallery_public() and never sees the
// tables. This module turns that document into the album objects GalleryPage renders
// and decides what to show while it loads:
//
//   1. the snapshot the build baked in (scripts/prerender.mjs fetches it and hands it
//      to entry-server.jsx, so crawlers and preview bots see real albums),
//   2. else the last snapshot this browser saw (localStorage), for an instant paint,
//
// then the live document replaces both as soon as it arrives.
//
// An album the board archived (at the term rollover, or one at a time in the editor)
// carries its term ('2026-27'): it leaves /gallery for /gallery/archive, and its own
// page stays where it was.
import { useEffect, useMemo, useState } from 'react'
import { restRpc, supabaseRestEnabled } from './supabaseRest.js'
import { readJson } from './localCache.js'

const CACHE_KEY = 'ausss-gallery-snapshot'
const TRAIL_COUNT = 50
const GLOBAL_KEY = '__AUSSS_GALLERY__'

export const GALLERY_ARCHIVE_TITLE = 'Gallery archive'
export const GALLERY_ARCHIVE_DESCRIPTION =
  'Albums from earlier AUSSS terms, term by term: camps, campaigns, assemblies and exchanges in pictures.'

const STORAGE_BASE = `${(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')}/storage/v1/object/public/gallery/`

// '<album id>/<photo id>' -> the public URL of its thumb (600 px) or full (1600 px) file.
export function photoUrl(path, size = 'thumb') {
  return `${STORAGE_BASE}${path}-${size}.jpg`
}

// One album in the shape GalleryPage and seo/pages.js read. `cover` is the thumb URL
// (album cards), `coverFull` the 1600 px file (share cards), `aliases` the old slugs
// that should redirect here, `term` the term it is archived under (null while it is
// in the gallery).
function normalizeAlbum(a) {
  const photos = (Array.isArray(a.photos) ? a.photos : []).map((p) => ({
    id: p.id,
    thumb: photoUrl(p.path, 'thumb'),
    full: photoUrl(p.path, 'full'),
    w: p.w,
    h: p.h,
    featured: Boolean(p.featured),
    label: p.label || '',
  }))
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    blurb: a.blurb || '',
    cover: a.cover ? photoUrl(a.cover, 'thumb') : photos[0]?.thumb,
    coverFull: a.cover ? photoUrl(a.cover, 'full') : photos[0]?.full,
    count: photos.length,
    aliases: Array.isArray(a.aliases) ? a.aliases : [],
    term: a.term || null,
    photos,
  }
}

// The document rpc/gallery_public() returns -> normalised album list.
export function albumsFromSnapshot(doc) {
  const list = doc && Array.isArray(doc.albums) ? doc.albums : []
  return list.map(normalizeAlbum).filter((a) => a.count > 0)
}

// The albums in the gallery itself, in shelf order.
export function currentAlbums(albums) {
  return albums.filter((a) => !a.term)
}

// The archive: [{ term: '2026-27', albums: [...] }], the latest term first, each
// term's albums in shelf order.
export function archivedByTerm(albums) {
  const groups = []
  for (const a of albums) {
    if (!a.term) continue
    let g = groups.find((x) => x.term === a.term)
    if (!g) {
      g = { term: a.term, albums: [] }
      groups.push(g)
    }
    g.albums.push(a)
  }
  return groups.sort((x, y) => y.term.localeCompare(x.term))
}

// Square thumbs for the cursor trail on the gallery index: up to 50 photos
// drawn at random from all the albums it is given, in a random order (user
// request 2026-12-06: a new mix on every visit). `random` returns numbers in
// [0, 1), as Math.random does; useGallery hands it a seeded one so the mix
// holds still for the rest of the visit.
export function trailFrom(albums, random = Math.random) {
  const all = albums.flatMap((a) => a.photos.map((p) => p.thumb)).filter(Boolean)
  // Fisher-Yates, stopped once the first TRAIL_COUNT places are drawn.
  const n = Math.min(TRAIL_COUNT, all.length)
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(random() * (all.length - i))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  return all.slice(0, n)
}

// A small seeded random number generator (mulberry32): the same seed gives
// the same numbers.
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function fetchGallerySnapshot() {
  return restRpc('gallery_public', {})
}

// Live albums, or an empty list when the backend is not configured or has none yet.
export async function fetchGalleryAlbums() {
  if (!supabaseRestEnabled) return []
  return albumsFromSnapshot(await fetchGallerySnapshot())
}

// Current slug, or an alias of it (a link shared before a rename).
export function findAlbum(albums, slug) {
  if (!slug) return { album: null, redirectTo: null }
  const direct = albums.find((a) => a.slug === slug)
  if (direct) return { album: direct, redirectTo: null }
  const alias = albums.find((a) => a.aliases.includes(slug))
  return alias ? { album: null, redirectTo: alias.slug } : { album: null, redirectTo: null }
}

function initialAlbums() {
  const baked = typeof globalThis !== 'undefined' ? globalThis[GLOBAL_KEY] : null
  if (Array.isArray(baked) && baked.length > 0) return baked
  return readJson(CACHE_KEY, [])
}

// Used by entry-server.jsx: the prerender fetched the live albums once and every
// rendered page should start from them.
export function setBakedGallery(albums) {
  globalThis[GLOBAL_KEY] = albums
}

// { albums, trail, loading }. `loading` is true until the live fetch has settled, so
// a page for a brand-new album can wait instead of saying "not found".
export function useGallery() {
  const [albums, setAlbums] = useState(initialAlbums)
  const [loading, setLoading] = useState(supabaseRestEnabled)
  // The visit's shuffle, drawn once the page is in the browser. The gallery
  // page is pre-rendered, and a mix drawn while it was built would be the same
  // for everyone (and differ from what the browser then drew): until this is
  // set the trail is empty, which nobody sees, since it shows on pointer moves.
  const [seed, setSeed] = useState(null)
  useEffect(() => setSeed(Math.floor(Math.random() * 2 ** 32)), [])

  useEffect(() => {
    if (!supabaseRestEnabled) return
    let alive = true
    fetchGalleryAlbums()
      .then((live) => {
        if (!alive || live.length === 0) return
        setAlbums(live)
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(live))
        } catch {
          /* cache write is best-effort */
        }
      })
      .catch(() => {
        /* keep whatever we had: baked or cached */
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  // Just after a rollover the gallery can be empty; the archive's photos fill the trail.
  // The same list for every render of the visit, so the trail is not set up again.
  const trail = useMemo(() => {
    if (seed === null) return []
    const current = currentAlbums(albums)
    return trailFrom(current.length > 0 ? current : albums, seeded(seed))
  }, [albums, seed])

  return { albums, trail, loading }
}
