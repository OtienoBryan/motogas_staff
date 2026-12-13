import React from 'react'
import { ArrowLeft, Home, Loader2, LogOut } from 'lucide-react'
import { logout } from './api'

/** MotorGas logo (checkin/public/logo.svg). */
export const Logo: React.FC<{ className?: string }> = ({ className = 'h-12 w-12' }) => (
  <img src="/logo.svg" alt="MotorGas" className={`rounded-xl bg-white object-contain p-1 ${className}`} />
)

export const Brand = () => (
  <div className="flex flex-col items-center gap-3 text-white">
    <Logo className="h-24 w-24 shadow-lg" />
    <div className="text-sm font-medium text-brand-50">Staff check-in</div>
  </div>
)

export const Spinner: React.FC<{ className?: string }> = ({ className = 'py-16' }) => (
  <div className={`flex justify-center ${className}`}><Loader2 className="h-7 w-7 animate-spin text-brand-700" /></div>
)

export const ErrorBox: React.FC<{ message: string }> = ({ message }) => (
  <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{message}</p>
)

/** Straight to the home screen (route '' in the hash router). */
const goHome = () => {
  window.location.hash = ''
  window.scrollTo(0, 0)
}

/** Layout for the inner pages: red header with a back button and title. */
export const PageShell: React.FC<{ title: string; onBack: () => void; children: React.ReactNode; right?: React.ReactNode }> = ({
  title, onBack, children, right,
}) => (
  <div className="min-h-screen bg-gray-100 pb-10">
    <header className="sticky top-0 z-10 bg-brand-700 px-3 py-3 text-white shadow">
      <div className="mx-auto flex max-w-md items-center gap-2">
        <button onClick={onBack} className="rounded-full p-2 hover:bg-white/15" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h1>
        {right}
        <button onClick={goHome} className="rounded-full p-2 hover:bg-white/15" aria-label="Home" title="Home">
          <Home className="h-5 w-5" />
        </button>
      </div>
    </header>
    <main className="mx-auto max-w-md space-y-4 px-4 pt-4">{children}</main>
  </div>
)

/** Confirmation pop-up (replaces the browser's window.confirm). */
export const ConfirmModal: React.FC<{
  title: string
  message?: string
  confirmLabel: string
  tone?: 'danger' | 'brand'
  icon?: React.ReactNode
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}> = ({ title, message, confirmLabel, tone = 'brand', icon, busy, onConfirm, onCancel }) => {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6" onClick={() => !busy && onCancel()}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-xl">
        {icon && (
          <span className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${tone === 'danger' ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-700'}`}>
            {icon}
          </span>
        )}
        <h2 className="mt-3 text-base font-semibold text-gray-900">{title}</h2>
        {message && <p className="mt-1 text-sm text-gray-500">{message}</p>}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl bg-gray-100 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            autoFocus
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-70 ${
              tone === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-600 hover:bg-brand-700'
            }`}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Sign out button + its confirmation pop-up. */
export const SignOutButton: React.FC<{ onSignOut: (notice?: string) => void }> = ({ onSignOut }) => {
  const [asking, setAsking] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const cancel = React.useCallback(() => setAsking(false), [])
  return (
    <>
      <button
        onClick={() => setAsking(true)}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm font-semibold text-red-600 shadow-sm ring-1 ring-red-100 transition hover:bg-red-50 active:scale-[0.99]"
      >
        <LogOut className="h-4 w-4" /> Sign out
      </button>
      {asking && (
        <ConfirmModal
          title="Sign out?"
          message="You will need your email address and password to sign in again."
          confirmLabel="Sign out"
          tone="danger"
          icon={<LogOut className="h-6 w-6" />}
          busy={busy}
          onCancel={cancel}
          onConfirm={() => {
            setBusy(true)
            logout().finally(() => onSignOut())
          }}
        />
      )}
    </>
  )
}
