const TOKEN_KEY = 'motorgas_checkin_token'

export interface ShiftSummary {
  id: number
  station_name: string
  check_in: string | null // 'YYYY-MM-DD HH:mm:ss' (Nairobi time)
  check_out: string | null
}

export interface Me {
  staff: { id: number; name: string; employee_no: string; station: string | null }
  now: string
  open_shift: ShiftSummary | null
  done_today: boolean
  recent: ShiftSummary[]
  unread_notices?: number
}

export class SessionExpired extends Error {}

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), init.body instanceof FormData ? 60000 : 20000)
  let res: Response
  try {
    res = await fetch(`/api/portal${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        // FormData (photo uploads) sets its own multipart Content-Type.
        ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    })
  } catch {
    throw new Error('No connection. Check your internet and try again.')
  } finally {
    clearTimeout(timer)
  }
  const body = await res.json().catch(() => ({}))
  if (res.status === 401 && path !== '/login') {
    clearToken()
    throw new SessionExpired('Your session has ended. Please sign in again.')
  }
  if (!res.ok) {
    const msg = Array.isArray(body?.message) ? [...new Set(body.message as string[])].join(' ') : body?.message
    if (res.status === 429) throw new Error('Too many attempts. Please wait a minute and try again.')
    throw new Error(msg || 'Something went wrong. Please try again.')
  }
  return body as T
}

export async function login(email: string, password: string) {
  const r = await request<{ token: string; staff: { id: number; name: string; employee_no: string } }>('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  localStorage.setItem(TOKEN_KEY, r.token)
  return r
}

export const getMe = () => request<Me>('/me')

export interface AttendanceMonth {
  month: string
  days_worked: number
  total_minutes: number
  shifts: ShiftSummary[]
}
export const getAttendance = (month: string) => request<AttendanceMonth>(`/attendance?month=${month}`)

export interface LeaveBalance {
  type_id: number
  name: string
  entitled: number | null
  taken: number
  pending: number
  remaining: number | null
}
export interface MyLeave {
  id: number
  leave_type_id: number
  type_name: string | null
  start_date: string
  end_date: string
  is_half_day: boolean
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | string
  reason: string | null
  has_attachment: boolean
  days: number
}
export const getLeaves = (year: number) => request<{ year: number; balances: LeaveBalance[]; leaves: MyLeave[] }>(`/leaves?year=${year}`)

export interface LeaveRequest {
  leave_type_id: number
  start_date: string
  end_date: string
  reason?: string
  attachment?: File | null
}
export const requestLeave = (r: LeaveRequest) => {
  const f = new FormData()
  f.append('leave_type_id', String(r.leave_type_id))
  f.append('start_date', r.start_date)
  f.append('end_date', r.end_date)
  if (r.reason?.trim()) f.append('reason', r.reason.trim())
  if (r.attachment) f.append('attachment', r.attachment, r.attachment.name)
  return request<{ id: number; status: string }>('/leaves', { method: 'POST', body: f })
}
export const getLeaveAttachmentLink = (id: number) => request<{ url: string }>(`/leaves/${id}/attachment`)

export const changePassword = (current_password: string, new_password: string) =>
  request<{ message: string }>('/password', { method: 'POST', body: JSON.stringify({ current_password, new_password }) })

export interface StaffNotice {
  id: number
  title: string
  body: string
  priority: 'normal' | 'important'
  pinned: boolean
  for_station: boolean // posted for your station only
  expires_on: string | null
  created_at: string // 'YYYY-MM-DD HH:mm:ss' Nairobi
  updated_at: string
  is_read: boolean
}
export const getNotices = () => request<{ unread: number; notices: StaffNotice[] }>('/notices')
export const markNoticesRead = () => request<{ unread: number }>('/notices/read-all', { method: 'POST' })

export interface Profile {
  name: string
  employee_no: string
  role: string | null
  designation: string | null
  department: string | null
  station: string | null
  phone: string | null
  email: string | null
  employment_type: string | null
  photo_url: string | null
}
export const getProfile = () => request<Profile>('/profile')

/** Revoke the token on the server (best effort), then forget it locally. */
export async function logout() {
  await request('/logout', { method: 'POST' }).catch(() => undefined)
  clearToken()
}

export type Coords = { latitude: number; longitude: number }
const punchForm = (c: Coords, photo: Blob) => {
  const f = new FormData()
  f.append('photo', photo, 'photo.jpg')
  f.append('latitude', String(c.latitude))
  f.append('longitude', String(c.longitude))
  return f
}

export const checkIn = (c: Coords, photo: Blob) =>
  request<{ check_in: string; station_name: string }>('/check-in', { method: 'POST', body: punchForm(c, photo) })
export const checkOut = (c: Coords, photo: Blob) =>
  request<{ check_in: string; check_out: string }>('/check-out', { method: 'POST', body: punchForm(c, photo) })

/** Thrown when the location can't be read; the message tells the person what to do. */
export class LocationError extends Error {}

export type LocationState =
  | { status: 'idle' | 'locating' }
  | { status: 'ready'; coords: Coords; accuracy: number; at: number }
  | { status: 'error'; message: string; fatal: boolean } // fatal = blocked / insecure: retrying won't help

const FRESH_MS = 2 * 60 * 1000 // a fix younger than this is used straight away

const explain = (e: GeolocationPositionError) =>
  e.code === e.PERMISSION_DENIED
    ? 'Location is blocked for this site. Allow location in your browser settings (tap the lock icon next to the address), then try again.'
    : e.code === e.POSITION_UNAVAILABLE
      ? 'Your location is not available. Turn on Location / GPS on your phone and try again.'
      : 'Getting your location is taking too long. Make sure Location / GPS is on and try again.'

/**
 * Keeps the phone's location warm while the app is open, so check-in doesn't wait for GPS.
 * A quick network fix arrives first; GPS updates refine it. waitForFix() returns immediately when a
 * recent fix exists, otherwise waits for the next one.
 */
export class LocationTracker {
  state: LocationState = { status: 'idle' }
  private watchId: number | null = null
  private listeners = new Set<(s: LocationState) => void>()
  private waiters: { resolve: (c: Coords) => void; reject: (e: Error) => void }[] = []

  subscribe(fn: (s: LocationState) => void) {
    this.listeners.add(fn)
    fn(this.state)
    return () => { this.listeners.delete(fn) }
  }

  private set(next: LocationState) {
    this.state = next
    this.listeners.forEach((fn) => fn(next))
    if (next.status === 'ready') {
      this.waiters.splice(0).forEach((w) => w.resolve(next.coords))
    } else if (next.status === 'error' && next.fatal) {
      this.waiters.splice(0).forEach((w) => w.reject(new LocationError(next.message)))
    }
  }

  private onPosition = (p: GeolocationPosition) => {
    const prev = this.state
    // Keep a more accurate recent fix rather than replacing it with a rougher one.
    if (prev.status === 'ready' && Date.now() - prev.at < 30000 && p.coords.accuracy > prev.accuracy * 1.5) return
    this.set({ status: 'ready', coords: { latitude: p.coords.latitude, longitude: p.coords.longitude }, accuracy: p.coords.accuracy, at: Date.now() })
  }

  private onError = (e: GeolocationPositionError) => {
    const fatal = e.code === e.PERMISSION_DENIED
    // A timeout while we already have a usable fix is not worth reporting.
    if (!fatal && this.state.status === 'ready') return
    this.set({ status: 'error', message: explain(e), fatal })
  }

  start() {
    if (this.watchId != null) return
    if (!window.isSecureContext) {
      return this.set({ status: 'error', message: 'Location only works on a secure (https://) address. Open the check-in app using its https link.', fatal: true })
    }
    if (!('geolocation' in navigator)) {
      return this.set({ status: 'error', message: 'This browser cannot share location. Please use Chrome or Safari on your phone.', fatal: true })
    }
    if (this.state.status !== 'ready') this.set({ status: 'locating' })
    // Fast, rough fix (Wi-Fi / network, or a cached one) ...
    navigator.geolocation.getCurrentPosition(this.onPosition, () => undefined, { enableHighAccuracy: false, maximumAge: FRESH_MS, timeout: 5000 })
    // ... while GPS keeps refining it.
    this.watchId = navigator.geolocation.watchPosition(this.onPosition, this.onError, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 })
  }

  stop() {
    if (this.watchId != null) navigator.geolocation.clearWatch(this.watchId)
    this.watchId = null
  }

  /** The current location: instant if a recent fix exists, else waits up to `timeoutMs`. */
  waitForFix(timeoutMs = 20000): Promise<Coords> {
    const s = this.state
    if (s.status === 'ready' && Date.now() - s.at < FRESH_MS) return Promise.resolve(s.coords)
    if (s.status === 'error' && s.fatal) return Promise.reject(new LocationError(s.message))
    this.stop()
    this.start() // make sure we're actively locating
    return new Promise<Coords>((resolve, reject) => {
      const waiter = { resolve, reject }
      this.waiters.push(waiter)
      setTimeout(() => {
        const i = this.waiters.indexOf(waiter)
        if (i < 0) return
        this.waiters.splice(i, 1)
        const cur = this.state
        // Accept an older fix rather than failing outright.
        if (cur.status === 'ready') resolve(cur.coords)
        else reject(new LocationError(cur.status === 'error' ? cur.message : 'Getting your location is taking too long. Make sure Location / GPS is on and try again.'))
      }, timeoutMs)
    })
  }
}

export const locationTracker = new LocationTracker()
