import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase.js'
import { frameSuffix } from '../lib/photoFrame.js'

// Every PostgREST read/write the portal makes, plus the react-query hooks
// around them. Keys include the uid so switching accounts never shows the
// previous account's rows even before the cache is cleared.

const keys = {
  profile: (uid) => ['profile', uid],
  assignments: (uid) => ['assignments', uid],
  myVerification: (uid) => ['verification', 'mine', uid],
  pendingVerification: () => ['verification', 'pending'],
}

// Shape fixed by the contract; term is !inner so the is_current filter on the
// embedded row actually drops non-current assignments instead of nulling them.
const ASSIGNMENT_SELECT =
  'id, status, position:positions(id,key,title,short_title,level,can_assign_tasks,committee:committees(id,slug,name,abbr,color,logo,kind)), term:terms!inner(id,label,is_current)'

function unwrap({ data, error }) {
  if (error) throw error
  return data
}

async function fetchProfile(uid) {
  return unwrap(
    await supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
  )
}

async function fetchAssignments(uid) {
  const rows = unwrap(
    await supabase
      .from('assignments')
      .select(ASSIGNMENT_SELECT)
      .eq('profile_id', uid)
      .eq('status', 'active')
      .eq('term.is_current', true),
  )
  return rows || []
}

// Latest request only: the UI cares about "is one pending / what was decided".
async function fetchMyVerification(uid) {
  return unwrap(
    await supabase
      .from('verification_requests')
      .select('id, status, message, created_at, decided_at')
      .eq('profile_id', uid)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  )
}

// verification_requests has two FKs to profiles (profile_id, decided_by), so
// the embed must name the column or PostgREST refuses it as ambiguous.
async function fetchPendingVerifications() {
  const rows = unwrap(
    await supabase
      .from('verification_requests')
      .select(
        'id, message, created_at, profile_id, profile:profiles!verification_requests_profile_id_fkey(full_name,email,membership_status)',
      )
      .eq('status', 'pending')
      .order('created_at', { ascending: true }),
  )
  return rows || []
}

async function updateProfile(uid, patch) {
  return unwrap(
    await supabase.from('profiles').update(patch).eq('id', uid).select().single(),
  )
}

// ---- the photo a person chooses ---------------------------------------------

// Stored in the public `avatars` bucket under the person's own folder, which
// holds two files at most:
//
//   the photo      the framed square every page shows (photo_path, and its
//                  public address in avatar_url). Its name carries its frame
//                  (src/lib/photoFrame.js), so Reframe opens where it was left.
//   the original   the whole picture it was cut from, kept so the photo can be
//                  reframed later. Its name is random and has nothing to do
//                  with the photo's, so the photo's public address never leads
//                  to it; only its owner can list the folder and find it.
//
// Photos chosen before reframing existed have no original: the photo itself
// is the picture to reframe from, and stays as the original once reframed.
//
// Every change uploads the new files under new names (a year of caching means
// a name is never reused), points the profile at them, and only then clears
// the rest of the folder, so a failed save never leaves the profile without a
// picture.
const AVATARS = 'avatars'

async function upload(bucket, path, blob) {
  const { error } = await bucket.upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: false,
    cacheControl: '31536000',
  })
  if (error) throw error
}

// Everything in the person's folder except the files named in `keep`.
async function clearFolder(bucket, uid, keep = []) {
  const { data, error } = await bucket.list(uid, { limit: 100 })
  if (error || !data) return
  const stale = data.map((o) => `${uid}/${o.name}`).filter((path) => !keep.includes(path))
  if (stale.length) await bucket.remove(stale).catch(() => {})
}

// `photo` is the framed square and `frame` where it sits. `original` is a new
// whole picture to keep; without one (a reframe), `keepOriginal` names the
// one already kept.
async function setProfilePhoto({ uid, photo, frame, original, keepOriginal }) {
  const bucket = supabase.storage.from(AVATARS)
  const photoPath = `${uid}/${crypto.randomUUID()}${frameSuffix(frame)}.jpg`
  const originalPath = original ? `${uid}/${crypto.randomUUID()}.jpg` : keepOriginal || null
  const added = []
  let row
  try {
    if (original) {
      await upload(bucket, originalPath, original)
      added.push(originalPath)
    }
    await upload(bucket, photoPath, photo)
    added.push(photoPath)
    row = await updateProfile(uid, {
      photo_path: photoPath,
      avatar_url: bucket.getPublicUrl(photoPath).data.publicUrl,
    })
  } catch (err) {
    if (added.length) await bucket.remove(added).catch(() => {})
    throw err
  }
  await clearFolder(bucket, uid, [photoPath, originalPath].filter(Boolean))
  return row
}

// The whole picture the current photo was cut from, to reframe it: the kept
// original, or the photo itself when it has none. { blob, path }.
export async function fetchPhotoOriginal(uid, photoPath) {
  const bucket = supabase.storage.from(AVATARS)
  const { data: list, error: listError } = await bucket.list(uid, { limit: 100 })
  if (listError) throw listError
  const other = (list || []).map((o) => `${uid}/${o.name}`).find((path) => path !== photoPath)
  const path = other || photoPath
  const { data, error } = await bucket.download(path)
  if (error) throw error
  return { blob: data, path }
}

// Back to the picture of the account they sign in with, when it has one (the
// portal's default; the public site never shows it), else a grey disc with
// their first name (src/components/PersonDisc.jsx). The original goes with
// the photo.
async function clearProfilePhoto({ uid, fallbackUrl }) {
  const row = await updateProfile(uid, { photo_path: null, avatar_url: fallbackUrl || null })
  await clearFolder(supabase.storage.from(AVATARS), uid)
  return row
}

// The members who opted in to the directory, with this term's positions.
async function fetchDirectory() {
  return unwrap(await supabase.rpc('directory')) || []
}

async function requestVerification(uid, message) {
  return unwrap(
    await supabase
      .from('verification_requests')
      .insert({ profile_id: uid, message: message || null })
      .select()
      .single(),
  )
}

// decision: 'approved' | 'declined'. new_status only matters on approve; the
// RPC defaults it to 'active' when omitted.
async function decideVerification({ request_id, decision, new_status }) {
  const args = { request_id, decision }
  if (new_status) args.new_status = new_status
  return unwrap(await supabase.rpc('decide_verification', args))
}

// Takes a decision back: the request is pending again and, after an approval,
// the member's status is what it was before. `decision` names the decision
// being taken back ('approved' | 'declined'), and the database refuses when
// that is not how the request stands: a request can be decided again after an
// undo, and an Undo left open in another tab must not take back the later
// decision. It also refuses, each time in a sentence, a decision someone else
// made, and an undo that would overwrite something newer (migration
// 20261011120001).
async function undoVerification({ request_id, decision }) {
  return unwrap(await supabase.rpc('undo_verification_decision', { request_id, decision }))
}

// ---- hooks ----------------------------------------------------------------

export function useProfile(uid) {
  return useQuery({
    queryKey: keys.profile(uid),
    queryFn: () => fetchProfile(uid),
    enabled: Boolean(uid),
  })
}

// The same row for a page that only watches it: it never starts the read by
// itself, so mounting it changes nothing, and it sees a save the moment the
// cache has it. The sign-in check (AuthProvider) does the reading through
// useProfile above. A second useProfile on a page would ask again each time
// the page mounts, and while the read is failing that never ends: the check
// takes the page down to ask, then puts it back, and it asks again.
// `refetch()` on what this returns asks once, when the reader says so.
export function useLoadedProfile(uid) {
  return useQuery({
    queryKey: keys.profile(uid),
    queryFn: () => fetchProfile(uid),
    enabled: false,
  })
}

export function useAssignments(uid) {
  return useQuery({
    queryKey: keys.assignments(uid),
    queryFn: () => fetchAssignments(uid),
    enabled: Boolean(uid),
  })
}

export function useMyVerification(uid) {
  return useQuery({
    queryKey: keys.myVerification(uid),
    queryFn: () => fetchMyVerification(uid),
    enabled: Boolean(uid),
  })
}

// `enabled` lets the dashboard skip the query for non-EB members, whose RLS
// would just return an empty list anyway.
export function usePendingVerifications(enabled = true) {
  return useQuery({
    queryKey: keys.pendingVerification(),
    queryFn: fetchPendingVerifications,
    enabled,
  })
}

export function useUpdateProfile(uid) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch) => updateProfile(uid, patch),
    onSuccess: (row) => {
      qc.setQueryData(keys.profile(uid), row)
      // the name and the directory switch show elsewhere in the portal
      qc.invalidateQueries({ queryKey: ['names'] })
      qc.invalidateQueries({ queryKey: ['directory'] })
    },
  })
}

// Photo changes show in every byline, so the cached names go too.
export function useProfilePhoto(uid) {
  const qc = useQueryClient()
  const onSuccess = (row) => {
    qc.setQueryData(keys.profile(uid), row)
    qc.invalidateQueries({ queryKey: ['names'] })
    qc.invalidateQueries({ queryKey: ['directory'] })
  }
  return {
    set: useMutation({ mutationFn: (args) => setProfilePhoto({ uid, ...args }), onSuccess }),
    clear: useMutation({ mutationFn: (args) => clearProfilePhoto({ uid, ...args }), onSuccess }),
  }
}

// The refusal ("Members only.", 42501) is final: asking again a second later
// gets the same answer, so it is shown at once. Any other failure keeps the
// one retry every portal query has.
export function useDirectory() {
  return useQuery({
    queryKey: ['directory'],
    queryFn: fetchDirectory,
    retry: (failures, error) => error?.code !== '42501' && failures < 1,
  })
}

export function useRequestVerification(uid) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (message) => requestVerification(uid, message),
    onSuccess: (row) => {
      // The row that came back is this person's latest request, so the page
      // shows it as pending at once. Waiting for a refetch left the form up,
      // with its button live, long enough to send a second request.
      qc.setQueryData(keys.myVerification(uid), row)
      qc.invalidateQueries({ queryKey: keys.pendingVerification() })
    },
  })
}

// What a decision changes, and so what an undo changes back: the queue, the
// member's own view of their request, and their profile.
function afterVerificationChange(qc) {
  qc.invalidateQueries({ queryKey: keys.pendingVerification() })
  qc.invalidateQueries({ queryKey: ['verification', 'mine'] })
  qc.invalidateQueries({ queryKey: ['profile'] })
}

export function useDecideVerification() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: decideVerification,
    onSuccess: () => afterVerificationChange(qc),
  })
}

// Gives the account's email to a member already on the roster: the roster
// links the two, the account gets the member's status, and the request is
// approved (migration 20261206210001). Resolves to the new status.
async function linkVerificationToRoster({ request_id, roster_entry }) {
  return unwrap(await supabase.rpc('link_verification_to_roster', { request_id, roster_entry }))
}

export function useLinkVerificationToRoster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: linkVerificationToRoster,
    onSuccess: () => {
      afterVerificationChange(qc)
      qc.invalidateQueries({ queryKey: ['roster'] })
    },
  })
}

// Roster members whose name or email matches `q`, best first (the Roster
// page's own search, rpc/search_roster). EB only.
export async function searchRosterMembers(q) {
  const res = unwrap(await supabase.rpc('search_roster', { q, page_size: 8 }))
  return res?.rows || []
}

// mutate({ request_id, decision }). The page that offers the undo keeps the
// request's row itself, so nothing is written into the cache here.
export function useUndoVerification() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: undoVerification,
    onSuccess: () => afterVerificationChange(qc),
  })
}
