import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthProvider.jsx'
import { fetchPhotoOriginal, useProfilePhoto } from './queries.js'
import { Avatar } from './Avatar.jsx'
import PhotoFramer from './PhotoFramer.jsx'
import { framedPhoto, loadPicture, originalPhoto } from './photoCanvas.js'
import { CENTRED, frameFromPath, largerGooglePicture } from '../lib/photoFrame.js'
import { ConfirmButton, ErrorText, SaveStatus, outlineBtnCls } from './portalUi.jsx'
import { PHOTO_ACCEPT, isPhotoFile } from '../lib/decodeImage.js'
import { errorText } from '../lib/errorText.js'

// The signed-in person's own photo: the one picture of them the whole site
// uses. The portal shows it beside their name, and for whoever holds an
// officer or board position the public pages show it on every card that names
// them (src/lib/people.js reads it through rpc/people_public).
//
// The profile page and the committee page editor both put this up, so there
// is one place a photo is kept and changing it in either changes it
// everywhere. A chosen picture opens in the framer (PhotoFramer.jsx) and is
// saved from there: it is a file, not a field of the form around it. Reframe
// opens the whole picture it was cut from again, and the Google account's
// picture can be taken as the photo, framed like any other. Until they choose
// one, the portal shows the sign-in account's picture (the public site never
// does), and without that a grey disc with their first name
// (src/components/PersonDisc.jsx).

// The portal's pills are under 44px tall to the eye. This ::after gives a
// finger the difference without changing how they look.
const tapCls = "relative after:absolute after:inset-x-0 after:-inset-y-[10px] after:content-['']"

// `onChange` runs after a photo is saved or removed, for a page that shows the
// public cards (the committee editor's preview) to read them again.
export default function ProfilePhoto({ hint, onChange }) {
  const { user, profile } = useAuth()
  const photo = useProfilePhoto(user?.id)
  const inputRef = useRef(null)
  const chooseRef = useRef(null)
  const [error, setError] = useState('')
  // What the last change did, said under the buttons until the next one starts.
  const [done, setDone] = useState('')
  // While a save is under way: the photo and the original are drawn before
  // they are sent, and on a slow phone that takes a moment of its own.
  const [saving, setSaving] = useState(false)
  // Opening a picture to frame it: the file read, or the original fetched.
  const [opening, setOpening] = useState('')
  // The framer while it is open: { img, done, frame, keepOriginal, title }.
  // keepOriginal is set on a reframe, which sends only a new photo.
  const [framer, setFramer] = useState(null)
  const [framerError, setFramerError] = useState('')
  const busy = saving || Boolean(opening) || photo.clear.isPending
  const googlePicture = user?.user_metadata?.picture || user?.user_metadata?.avatar_url || ''

  // A picture let go of when the framer closes or this goes away.
  useEffect(() => () => framer?.done(), [framer])

  // Remove takes itself away once it has worked, and the keyboard's place with
  // it. The focus goes to the button left beside it, once that button is live
  // again, and only if nothing else has taken the focus meanwhile.
  const refocus = useRef(false)
  const hasPhoto = Boolean(profile?.photo_path)
  useEffect(() => {
    if (!refocus.current || hasPhoto || busy) return
    refocus.current = false
    if (document.activeElement === document.body) chooseRef.current?.focus()
  }, [hasPhoto, busy])

  if (!user || !profile) return null

  const openFramer = async (kind, load, extra) => {
    setError('')
    setDone('')
    setFramerError('')
    setOpening(kind)
    try {
      const loaded = await load()
      setFramer({ frame: CENTRED, ...extra, ...loaded })
    } catch (err) {
      setError(
        kind === 'google'
          ? 'Your Google photo could not be loaded. Try again, or choose a photo.'
          : kind === 'reframe'
            ? errorText(err, 'Your photo could not be opened. Try again.')
            : 'That image could not be read. Choose another one.',
      )
    } finally {
      setOpening('')
    }
  }

  const pick = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!isPhotoFile(file)) {
      setDone('')
      setError('Choose a JPEG, PNG, WebP or HEIC image.')
      return
    }
    openFramer('file', () => loadPicture(file), { title: 'Frame your photo' })
  }

  const useGoogle = () =>
    openFramer('google', () => loadPicture(largerGooglePicture(googlePicture)), {
      title: 'Frame your Google photo',
    })

  const reframe = () =>
    openFramer(
      'reframe',
      async () => {
        const { blob, path } = await fetchPhotoOriginal(user.id, profile.photo_path)
        return { ...(await loadPicture(blob)), keepOriginal: path }
      },
      { title: 'Reframe your photo', frame: frameFromPath(profile.photo_path), reframe: true },
    )

  const closeFramer = () => setFramer(null)

  const save = async (frame) => {
    setFramerError('')
    setSaving(true)
    try {
      const img = framer.img
      const blob = await framedPhoto(img, frame)
      if (framer.reframe) {
        await photo.set.mutateAsync({ photo: blob, frame, keepOriginal: framer.keepOriginal })
      } else {
        const original = await originalPhoto(img)
        await photo.set.mutateAsync({ photo: blob, frame, original })
      }
      setFramer(null)
      setError('')
      setDone('Photo saved.')
      onChange?.()
    } catch (err) {
      setFramerError(errorText(err, 'Could not save the photo.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setError('')
    setDone('')
    refocus.current = true
    try {
      await photo.clear.mutateAsync({ fallbackUrl: googlePicture || null })
      setDone('Photo removed.')
      onChange?.()
    } catch (err) {
      refocus.current = false
      setError(errorText(err, 'Could not remove the photo.'))
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-5">
      <Avatar name={profile.full_name} src={profile.avatar_url} size="lg" />
      {/* Never narrower than 12rem: on a small phone the words and the
          buttons go under the photo, where they have the panel's width. */}
      <div className="min-w-[12rem] flex-1">
        {hint}
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-5">
          <input
            ref={inputRef}
            type="file"
            accept={PHOTO_ACCEPT}
            onChange={pick}
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose a photo"
          />
          <button
            ref={chooseRef}
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className={`${outlineBtnCls} ${tapCls}`}
          >
            {opening === 'file' ? 'Opening…' : profile.photo_path ? 'Change photo' : 'Choose a photo'}
          </button>
          {profile.photo_path && (
            <button
              type="button"
              disabled={busy}
              onClick={reframe}
              className={`${outlineBtnCls} ${tapCls}`}
            >
              {opening === 'reframe' ? 'Opening…' : 'Reframe'}
            </button>
          )}
          {/* Removing deletes the stored file, so it asks twice, like every
              other remove in the portal. */}
          {profile.photo_path && (
            <ConfirmButton
              label="Remove"
              busyLabel="Removing…"
              busy={photo.clear.isPending}
              disabled={busy}
              onConfirm={remove}
              className={`${outlineBtnCls} ${tapCls}`}
              keepWidth
            />
          )}
        </div>
        {/* The picture of the Google account they sign in with, taken as
            their photo only when they ask for it. */}
        {googlePicture && (
          <button
            type="button"
            disabled={busy}
            onClick={useGoogle}
            className={`mt-3 text-xs font-semibold text-soft/60 underline decoration-line/30 underline-offset-4 hover:text-ink disabled:opacity-40 ${tapCls}`}
          >
            {opening === 'google' ? 'Opening…' : 'Use my Google photo'}
          </button>
        )}
        <div className="mt-2">
          <SaveStatus saved={done} />
          <ErrorText>{error}</ErrorText>
        </div>
      </div>
      {framer && (
        <PhotoFramer
          img={framer.img}
          initialFrame={framer.frame}
          title={framer.title}
          saving={saving}
          error={framerError}
          onSave={save}
          onCancel={closeFramer}
        />
      )}
    </div>
  )
}
