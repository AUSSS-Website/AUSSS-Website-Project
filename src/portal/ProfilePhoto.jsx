import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthProvider.jsx'
import { useProfilePhoto } from './queries.js'
import { resizeImageToBlob } from './officerQueries.js'
import { Avatar } from './Avatar.jsx'
import { ConfirmButton, ErrorText, SaveStatus, outlineBtnCls } from './portalUi.jsx'
import { errorText } from '../lib/errorText.js'

// The signed-in person's own photo: the one picture of them the whole site
// uses. The portal shows it beside their name, and for whoever holds an
// officer or board position the public pages show it on every card that names
// them (src/lib/people.js reads it through rpc/people_public).
//
// The profile page and the committee page editor both put this up, so there
// is one place a photo is kept and changing it in either changes it
// everywhere. It is saved the moment it is chosen: it is a file, not a field
// of the form around it.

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
  // From the moment a file is chosen: the picture is made smaller before it is
  // sent, and on a slow phone that takes a moment of its own.
  const [saving, setSaving] = useState(false)
  const busy = saving || photo.clear.isPending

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

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setDone('')
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setError('Choose a JPEG, PNG or WebP image.')
      return
    }
    setSaving(true)
    try {
      // A file the browser cannot open as a picture fails here, before
      // anything is sent.
      const blob = await resizeImageToBlob(file, 512, 0.85).catch(() => null)
      if (!blob) {
        setError('That image could not be read. Choose another one.')
        return
      }
      await photo.set.mutateAsync({ blob, previousPath: profile.photo_path })
      setDone('Photo saved.')
      onChange?.()
    } catch (err) {
      setError(errorText(err, 'Could not save the photo.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setError('')
    setDone('')
    refocus.current = true
    try {
      await photo.clear.mutateAsync({
        previousPath: profile.photo_path,
        fallbackUrl: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
      })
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
            accept="image/jpeg,image/png,image/webp"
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
            {saving ? 'Saving…' : profile.photo_path ? 'Change photo' : 'Choose a photo'}
          </button>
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
        <div className="mt-2">
          <SaveStatus saved={done} />
          <ErrorText>{error}</ErrorText>
        </div>
      </div>
    </div>
  )
}
