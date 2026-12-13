import React, { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { clearToken, getToken, login } from './api'
import { Brand } from './ui'
import { HomeScreen, Route } from './pages/Home'
import { AttendancePage } from './pages/AttendancePage'
import { LeavesPage } from './pages/LeavesPage'
import { LeaveHistoryPage } from './pages/LeaveHistoryPage'
import { ShiftHistoryPage } from './pages/ShiftHistoryPage'
import { NoticesPage } from './pages/NoticesPage'
import { ProfilePage } from './pages/ProfilePage'

/* ── login ── */

const LoginScreen: React.FC<{ onDone: () => void; notice?: string }> = ({ onDone, notice }) => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(notice ?? '')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) return setError('Enter your email address and password.')
    setBusy(true)
    try {
      await login(email.trim(), password)
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-brand-700 to-brand-900 px-5 pb-10 pt-16">
      <Brand />
      <form onSubmit={submit} className="mx-auto mt-10 w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl">
        <h1 className="text-center text-lg font-semibold text-gray-900">Sign in</h1>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Email address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            inputMode="email"
            autoComplete="username"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="w-full rounded-lg border border-gray-300 px-3 py-3 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
            placeholder="name@company.com"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="w-full rounded-lg border border-gray-300 px-3 py-3 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-700 py-3 text-base font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
        >
          {busy && <Loader2 className="h-5 w-5 animate-spin" />} Sign in
        </button>
        <p className="text-center text-xs text-gray-400">Forgot your password? Ask HR.</p>
      </form>
    </div>
  )
}

/* ── pages: #/attendance, #/shift-history, #/leaves, #/leave-history, #/profile (the phone's back button works) ── */

const ROUTES: Route[] = ['home', 'attendance', 'shift-history', 'notices', 'leaves', 'leave-history', 'profile']
const routeFromHash = (): Route => {
  const r = window.location.hash.replace(/^#\/?/, '').split('?')[0] as Route
  return ROUTES.includes(r) ? r : 'home'
}

function useHashRoute() {
  const [route, setRoute] = useState<Route>(routeFromHash)
  useEffect(() => {
    const on = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = useCallback((r: Route, query = '') => {
    window.location.hash = r === 'home' ? '' : `/${r}${query ? `?${query}` : ''}`
    window.scrollTo(0, 0)
  }, [])
  // Back from an inner page: use history so the phone's back button and ours behave the same.
  const back = useCallback(() => {
    if (window.history.length > 1 && routeFromHash() !== 'home') window.history.back()
    else go('home')
  }, [go])
  return { route, go, back }
}

const App: React.FC = () => {
  const [signedIn, setSignedIn] = useState(() => !!getToken())
  const [notice, setNotice] = useState<string | undefined>()
  const { route, go, back } = useHashRoute()

  const signOut = useCallback((msg?: string) => {
    clearToken()
    setNotice(msg)
    setSignedIn(false)
    window.location.hash = ''
  }, [])

  if (!signedIn) {
    return <LoginScreen notice={notice} onDone={() => { setNotice(undefined); setSignedIn(true) }} />
  }
  switch (route) {
    case 'attendance':
      return <AttendancePage onBack={back} onHistory={(m) => go('shift-history', `month=${m}`)} onSignOut={signOut} />
    case 'shift-history':
      return <ShiftHistoryPage onBack={back} onSignOut={signOut} />
    case 'leaves':
      return <LeavesPage onBack={back} onHistory={() => go('leave-history')} onSignOut={signOut} />
    case 'leave-history':
      return <LeaveHistoryPage onBack={back} onSignOut={signOut} />
    case 'notices':
      return <NoticesPage onBack={back} onSignOut={signOut} />
    case 'profile':
      return <ProfilePage onBack={back} onSignOut={signOut} />
    default:
      return <HomeScreen go={go} onSignOut={signOut} />
  }
}

export default App
