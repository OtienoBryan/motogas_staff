import React, { useCallback, useEffect, useState } from 'react'
import { CalendarCheck, ChevronRight, Clock, Loader2, LogIn, LogOut, Luggage, MapPin, UserRound } from 'lucide-react'
import { checkIn, checkOut, getMe, LocationState, locationTracker, logout, Me, SessionExpired } from '../api'
import { CameraCapture } from '../CameraCapture'
import { fmtDuration, minutesBetween, nairobiStamp, timeOf } from '../format'
import { Logo, Spinner } from '../ui'
import { InstallCard } from '../install'

export type Route = 'home' | 'attendance' | 'leaves' | 'leave-history' | 'shift-history' | 'profile'

/** Current Nairobi time, ticking every second. */
function useNairobiClock() {
  const fmt = () =>
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).format(new Date())
  const [t, setT] = useState(fmt)
  useEffect(() => {
    const id = setInterval(() => setT(fmt()), 1000)
    return () => clearInterval(id)
  }, [])
  return t
}

const greeting = () => {
  const h = Number(nairobiStamp().slice(11, 13))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

/** Small line under the button showing whether the location is ready. */
const LocationStatus: React.FC<{ loc: LocationState }> = ({ loc }) => {
  const base = 'mt-2 flex items-center justify-center gap-1 text-[11px]'
  if (loc.status === 'ready') {
    return <p className={`${base} text-emerald-700`}><MapPin className="h-3.5 w-3.5" /> Location ready (±{Math.max(1, Math.round(loc.accuracy))} m)</p>
  }
  if (loc.status === 'error') {
    return <p className={`${base} ${loc.fatal ? 'text-red-600' : 'text-amber-700'}`}><MapPin className="h-3.5 w-3.5 shrink-0" /> {loc.message}</p>
  }
  return <p className={`${base} text-gray-400`}><Loader2 className="h-3.5 w-3.5 animate-spin" /> Finding your location…</p>
}

type NavItem = {
  route: Route
  label: string
  hint: string
  icon: React.ComponentType<{ className?: string }>
  tile: string // icon tile colours
  accent: string // left edge + chevron colours
}
const NAV: NavItem[] = [
  { route: 'attendance', label: 'Attendance', hint: 'Shifts, hours & calendar', icon: CalendarCheck, tile: 'bg-brand-50 text-brand-700', accent: 'bg-brand-200' },
  { route: 'leaves', label: 'Leaves', hint: 'Request leave & balances', icon: Luggage, tile: 'bg-amber-50 text-amber-600', accent: 'bg-amber-200' },
  { route: 'profile', label: 'Profile', hint: 'Your details & password', icon: UserRound, tile: 'bg-sky-50 text-sky-600', accent: 'bg-sky-200' },
]

export const HomeScreen: React.FC<{ onSignOut: (notice?: string) => void; go: (r: Route) => void }> = ({ onSignOut, go }) => {
  const clock = useNairobiClock()
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [camera, setCamera] = useState<'in' | 'out' | null>(null) // camera open for this action
  const [sending, setSending] = useState('') // label while sending ('' = idle)
  const [loc, setLoc] = useState<LocationState>(locationTracker.state)
  const [signingOut, setSigningOut] = useState(false)

  const handle = useCallback(
    (e: unknown) => {
      if (e instanceof SessionExpired) return onSignOut(e.message)
      setError((e as Error).message)
    },
    [onSignOut],
  )

  const load = useCallback(() => getMe().then(setMe).catch(handle).finally(() => setLoading(false)), [handle])

  useEffect(() => {
    load()
    // Start finding the location now, so it's ready by the time they tap Check in.
    locationTracker.start()
    const unsub = locationTracker.subscribe(setLoc)
    // Refresh when the app comes back to the foreground; pause GPS in the background to save battery.
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        load()
        locationTracker.start()
      } else {
        locationTracker.stop()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      unsub()
      locationTracker.stop()
    }
  }, [load])

  /** Step 1: open the camera straight away (location keeps loading in the background). */
  const punch = (kind: 'in' | 'out') => {
    if (kind === 'out' && !window.confirm('Check out now?')) return
    setError('')
    setSuccess('')
    // Only stop here if location can't work at all (blocked / not https): no point taking a photo.
    if (loc.status === 'error' && loc.fatal) return setError(loc.message)
    locationTracker.start()
    setCamera(kind)
  }

  /** Step 2: photo taken. Use the (usually already known) location and send both. */
  const submit = async (photo: Blob) => {
    if (!camera) return
    const kind = camera
    try {
      setSending('Getting your location…')
      const coords = await locationTracker.waitForFix()
      setSending(kind === 'in' ? 'Checking in…' : 'Checking out…')
      if (kind === 'in') {
        const r = await checkIn(coords, photo)
        setSuccess(`Checked in at ${timeOf(r.check_in)} · ${r.station_name}`)
      } else {
        const r = await checkOut(coords, photo)
        setSuccess(`Checked out at ${timeOf(r.check_out)} · worked ${fmtDuration(minutesBetween(r.check_in, r.check_out))}`)
      }
      setCamera(null)
      void load() // refresh status in the background; the success message shows immediately
    } catch (e) {
      setCamera(null)
      handle(e)
    } finally {
      setSending('')
    }
  }

  if (loading && !me) return <Spinner className="min-h-screen items-center" />

  const open = me?.open_shift
  const elapsed = open?.check_in && me ? fmtDuration(minutesBetween(open.check_in, me.now)) : ''
  const initials = (me?.staff.name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')

  return (
    <div className="min-h-screen bg-gray-100 pb-10">
      {camera && (
        <CameraCapture
          title={camera === 'in' ? 'Check-in photo' : 'Check-out photo'}
          stampLines={[
            `${me?.staff.name ?? ''} · ID ${me?.staff.employee_no ?? ''}`,
            `${camera === 'in' ? 'CHECK IN' : 'CHECK OUT'} · ${nairobiStamp()}`,
          ]}
          busyLabel={sending || undefined}
          onCancel={() => setCamera(null)}
          onConfirm={submit}
        />
      )}

      <header className="bg-gradient-to-br from-brand-700 via-brand-700 to-brand-900 px-5 pb-16 pt-5 text-white">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <Logo className="h-12 w-12 shrink-0 shadow" />
          <div className="min-w-0 flex-1">
            <div className="text-sm text-brand-100">{greeting()},</div>
            <div className="truncate text-xl font-bold">{me?.staff.name ?? ''}</div>
            <div className="mt-0.5 flex items-center gap-1 text-xs text-brand-100">
              <MapPin className="h-3 w-3" /> {me?.staff.station ?? 'No station assigned'}
            </div>
          </div>
          <button
            onClick={() => go('profile')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20 text-sm font-bold ring-2 ring-white/30 hover:bg-white/30"
            aria-label="Profile"
          >
            {initials}
          </button>
        </div>
      </header>

      <main className="mx-auto -mt-10 max-w-md space-y-4 px-4">
        {/* Check-in card */}
        <section className="rounded-2xl bg-white px-4 py-4 text-center shadow-lg">
          <div className="flex items-center justify-center gap-1 text-[10px] font-medium uppercase tracking-wide text-gray-400">
            <Clock className="h-3 w-3" /> Nairobi time
          </div>
          <div className="font-mono text-3xl font-bold tabular-nums text-gray-900">{clock}</div>
          <div className="text-xs text-gray-500">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>

          <div className="mt-3">
            {open ? (
              <span className="inline-flex flex-col items-center rounded-xl bg-brand-50 px-3 py-1.5 text-xs text-brand-900">
                <span><span className="font-semibold">Checked in</span> at {timeOf(open.check_in)} · {open.station_name}</span>
                <span className="text-[11px] text-brand-800">On shift for {elapsed}</span>
              </span>
            ) : me?.done_today ? (
              <span className="inline-block rounded-xl bg-gray-100 px-3 py-1.5 text-xs text-gray-600">Shift complete for today. See you next shift!</span>
            ) : (
              <span className="inline-block rounded-xl bg-gray-100 px-3 py-1.5 text-xs text-gray-600">You are not checked in</span>
            )}
          </div>

          {open ? (
            <button
              onClick={() => punch('out')}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 py-3 text-base font-semibold text-white active:scale-[0.99]"
            >
              <LogOut className="h-5 w-5" /> Check out
            </button>
          ) : (
            <button
              onClick={() => punch('in')}
              disabled={me?.done_today || !me?.staff.station}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-base font-semibold text-white hover:bg-brand-700 active:scale-[0.99] disabled:bg-gray-300"
            >
              <LogIn className="h-5 w-5" /> Check in
            </button>
          )}

          {!me?.staff.station && !open && (
            <p className="mt-2 text-[11px] text-amber-700">You have no station assigned yet. Please ask HR.</p>
          )}
          {!me?.done_today && <LocationStatus loc={loc} />}

          {success && <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-900">{success}</p>}
          {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
        </section>

        <InstallCard />

        {/* Shortcuts */}
        <section>
          <div className="space-y-2.5">
            {NAV.map(({ route, label, hint, icon: Icon, tile, accent }) => (
              <button
                key={route}
                onClick={() => go(route)}
                className="group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl bg-white py-3 pl-4 pr-3 text-left shadow-sm ring-1 ring-gray-100 transition hover:shadow-md active:scale-[0.99]"
              >
                <span className={`absolute inset-y-0 left-0 w-1 ${accent}`} />
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tile}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-gray-900">{label}</span>
                  <span className="block truncate text-xs text-gray-500">{hint}</span>
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-400 transition group-hover:bg-gray-100 group-hover:text-gray-600">
                  <ChevronRight className="h-4 w-4" />
                </span>
              </button>
            ))}

            <button
              onClick={() => {
                if (!window.confirm('Sign out of the check-in app?')) return
                setSigningOut(true)
                logout().finally(() => onSignOut())
              }}
              disabled={signingOut}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm font-semibold text-red-600 shadow-sm ring-1 ring-red-100 transition hover:bg-red-50 active:scale-[0.99] disabled:opacity-60"
            >
              {signingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />} Sign out
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}
