import React, { useEffect, useState } from 'react'
import { Briefcase, CheckCircle2, ChevronRight, Eye, EyeOff, Hash, KeyRound, LogOut, Mail, MapPin, Phone, X } from 'lucide-react'
import { changePassword, getProfile, logout, Profile, SessionExpired } from '../api'
import { ErrorBox, PageShell, Spinner } from '../ui'

const cap = (s: string | null) => (s ? s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : null)

const Row: React.FC<{ icon: React.ComponentType<{ className?: string }>; label: string; value: string | null }> = ({ icon: Icon, label, value }) => (
  <li className="flex items-center gap-3 px-4 py-3">
    <span className="rounded-lg bg-gray-100 p-2 text-gray-500"><Icon className="h-4 w-4" /></span>
    <div className="min-w-0">
      <div className="text-[11px] text-gray-400">{label}</div>
      <div className="truncate text-sm text-gray-800">{value || '—'}</div>
    </div>
  </li>
)

const PasswordField: React.FC<{
  label: string
  value: string
  onChange: (v: string) => void
  autoComplete: string
  show: boolean
  onToggle: () => void
}> = ({ label, value, onChange, autoComplete, show, onToggle }) => (
  <label className="block text-sm font-medium text-gray-700">
    {label}
    <div className="relative mt-1">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        maxLength={128}
        className="block w-full rounded-xl border border-gray-200 px-3 py-2.5 pr-10 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
      />
      <button type="button" onClick={onToggle} className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400" aria-label={show ? 'Hide passwords' : 'Show passwords'}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  </label>
)

const RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'An upper-case letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'A lower-case letter', test: (p) => /[a-z]/.test(p) },
  { label: 'A number', test: (p) => /\d/.test(p) },
]

const ChangePasswordSheet: React.FC<{ onClose: () => void; onDone: () => void; onSignOut: (notice?: string) => void }> = ({ onClose, onDone, onSignOut }) => {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const rulesOk = RULES.every((r) => r.test(next))
  const mismatch = confirm.length > 0 && confirm !== next

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!current) return setError('Enter your current password.')
    if (!rulesOk) return setError('The new password does not meet the rules below.')
    if (next !== confirm) return setError('The new passwords do not match.')
    if (next === current) return setError('The new password must be different from the current one.')
    setBusy(true)
    setError('')
    try {
      await changePassword(current, next)
      onDone()
    } catch (err) {
      if (err instanceof SessionExpired) onSignOut(err.message)
      else setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => !busy && onClose()}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Change password</h2>
          <button type="button" onClick={onClose} disabled={busy} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4">
          <PasswordField label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" show={show} onToggle={() => setShow((v) => !v)} />
          <PasswordField label="New password" value={next} onChange={setNext} autoComplete="new-password" show={show} onToggle={() => setShow((v) => !v)} />
          {next && (
            <ul className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
              {RULES.map((r) => (
                <li key={r.label} className={`flex items-center gap-1 ${r.test(next) ? 'text-emerald-600' : 'text-gray-400'}`}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> {r.label}
                </li>
              ))}
            </ul>
          )}
          <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" show={show} onToggle={() => setShow((v) => !v)} />
          {mismatch && <p className="-mt-2 text-xs text-red-600">Passwords do not match.</p>}

          {error && <ErrorBox message={error} />}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Change password'}
          </button>
        </div>
      </form>
    </div>
  )
}

export const ProfilePage: React.FC<{ onBack: () => void; onSignOut: (notice?: string) => void }> = ({ onBack, onSignOut }) => {
  const [p, setP] = useState<Profile | null>(null)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [changing, setChanging] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    getProfile()
      .then(setP)
      .catch((e) => (e instanceof SessionExpired ? onSignOut(e.message) : setError((e as Error).message)))
  }, [onSignOut])

  const initials = (p?.name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')

  return (
    <PageShell title="My Profile" onBack={onBack}>
      {error && <ErrorBox message={error} />}
      {!p && !error ? (
        <Spinner />
      ) : p && (
        <>
          <section className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
            {p.photo_url ? (
              <img src={p.photo_url} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-brand-50" />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-base font-bold text-white ring-2 ring-brand-50">{initials}</span>
            )}
            <div className="min-w-0">
              <div className="truncate text-base font-semibold text-gray-900">{p.name}</div>
              <div className="truncate text-xs text-gray-500">{cap(p.designation) ?? cap(p.role)}</div>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <ul className="divide-y divide-gray-100">
              <Row icon={Hash} label="Employee ID" value={p.employee_no} />
              <Row icon={MapPin} label="Station" value={p.station} />
              <Row icon={Briefcase} label="Role" value={cap(p.role)} />
              <Row icon={Phone} label="Phone" value={p.phone} />
              <Row icon={Mail} label="Email" value={p.email} />
            </ul>
          </section>

          <p className="px-1 text-center text-xs text-gray-400">Something wrong? Ask HR to update your details.</p>

          {notice && (
            <div className="flex items-start gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
            </div>
          )}

          <button
            onClick={() => { setNotice(''); setChanging(true) }}
            className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-sm hover:bg-gray-50"
          >
            <span className="rounded-lg bg-gray-100 p-2 text-gray-500"><KeyRound className="h-4 w-4" /></span>
            <span className="flex-1 text-sm font-medium text-gray-800">Change password</span>
            <ChevronRight className="h-5 w-5 text-gray-400" />
          </button>

          <button
            onClick={() => { setSigningOut(true); logout().finally(() => onSignOut()) }}
            disabled={signingOut}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm font-semibold text-red-700 shadow-sm ring-1 ring-red-100 hover:bg-red-50 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </>
      )}
      {changing && (
        <ChangePasswordSheet
          onClose={() => setChanging(false)}
          onSignOut={onSignOut}
          onDone={() => { setChanging(false); setNotice('Password changed. Use the new password next time you sign in.') }}
        />
      )}
    </PageShell>
  )
}
