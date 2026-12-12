import React, { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, History, Paperclip, Plus, X } from 'lucide-react'
import { getLeaves, LeaveBalance, MyLeave, requestLeave, SessionExpired } from '../api'
import { fmtDays, nairobiStamp } from '../format'
import { ErrorBox, PageShell, Spinner } from '../ui'

// One soft colour per card (cycled); full class names so Tailwind keeps them.
const CARD_COLORS = [
  { bg: 'from-sky-100 to-blue-50', text: 'text-blue-700', bar: 'bg-blue-500', track: 'bg-blue-200/60', dot: 'bg-blue-200/50' },
  { bg: 'from-emerald-100 to-teal-50', text: 'text-emerald-700', bar: 'bg-emerald-500', track: 'bg-emerald-200/60', dot: 'bg-emerald-200/50' },
  { bg: 'from-violet-100 to-purple-50', text: 'text-violet-700', bar: 'bg-violet-500', track: 'bg-violet-200/60', dot: 'bg-violet-200/50' },
  { bg: 'from-amber-100 to-orange-50', text: 'text-orange-700', bar: 'bg-orange-500', track: 'bg-orange-200/60', dot: 'bg-orange-200/50' },
  { bg: 'from-rose-100 to-pink-50', text: 'text-rose-700', bar: 'bg-rose-500', track: 'bg-rose-200/60', dot: 'bg-rose-200/50' },
  { bg: 'from-cyan-100 to-sky-50', text: 'text-cyan-700', bar: 'bg-cyan-500', track: 'bg-cyan-200/60', dot: 'bg-cyan-200/50' },
  { bg: 'from-indigo-100 to-blue-50', text: 'text-indigo-700', bar: 'bg-indigo-500', track: 'bg-indigo-200/60', dot: 'bg-indigo-200/50' },
  { bg: 'from-lime-100 to-green-50', text: 'text-green-700', bar: 'bg-green-500', track: 'bg-green-200/60', dot: 'bg-green-200/50' },
]

const BalanceCard: React.FC<{ b: LeaveBalance; index: number }> = ({ b, index }) => {
  const c = CARD_COLORS[index % CARD_COLORS.length]
  const left = b.entitled && b.remaining != null ? Math.max(0, Math.min(100, (b.remaining / b.entitled) * 100)) : 0
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${c.bg} p-4 shadow-sm`}>
      <div className={`pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full ${c.dot}`} />
      <div className="relative">
        <div className={`truncate text-xs font-semibold ${c.text}`}>{b.name}</div>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="text-2xl font-bold leading-none text-gray-900">{b.remaining == null ? '—' : fmtDays(b.remaining)}</span>
          <span className="text-xs text-gray-500">{b.entitled != null ? `of ${fmtDays(b.entitled)} days` : 'days'}</span>
        </div>
        {b.entitled != null && (
          <div className={`mt-3 h-1.5 overflow-hidden rounded-full ${c.track}`}>
            <div className={`h-full rounded-full ${c.bar}`} style={{ width: `${left}%` }} />
          </div>
        )}
        <div className="mt-2 text-[11px] text-gray-500">
          {fmtDays(b.taken)} taken
          {b.pending > 0 && <span className="ml-1 rounded-full bg-white/70 px-1.5 py-0.5 font-medium text-amber-700">{fmtDays(b.pending)} pending</span>}
        </div>
      </div>
    </div>
  )
}

const MAX_FILE = 10 * 1024 * 1024
const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif'

/** Calendar days from start to end, inclusive (same count the office uses). */
const daysBetween = (a: string, b: string) => {
  const ms = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))
  return Math.round(ms / 86400000) + 1
}

const RequestLeaveSheet: React.FC<{
  balances: LeaveBalance[]
  onClose: () => void
  onDone: () => void
  onSignOut: (notice?: string) => void
}> = ({ balances, onClose, onDone, onSignOut }) => {
  const today = nairobiStamp().slice(0, 10)
  const [typeId, setTypeId] = useState<number | ''>(balances.length === 1 ? balances[0].type_id : '')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const type = balances.find((b) => b.type_id === typeId)
  const days = start && end && end >= start ? daysBetween(start, end) : 0
  const over = type && type.remaining != null && days > type.remaining

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    e.target.value = ''
    if (f && f.size > MAX_FILE) { setError('The attachment is larger than 10 MB.'); return }
    setError('')
    setFile(f)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!typeId) return setError('Choose a leave type.')
    if (!start || !end) return setError('Choose the start and end dates.')
    if (end < start) return setError('The end date cannot be before the start date.')
    setBusy(true)
    setError('')
    try {
      await requestLeave({ leave_type_id: typeId, start_date: start, end_date: end, reason, attachment: file })
      onDone()
    } catch (err) {
      if (err instanceof SessionExpired) onSignOut(err.message)
      else setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const field = 'mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100'

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => !busy && onClose()}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Request leave</h2>
          <button type="button" onClick={onClose} disabled={busy} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block text-sm font-medium text-gray-700">
            Leave type
            <select value={typeId} onChange={(e) => setTypeId(e.target.value ? Number(e.target.value) : '')} className={field} required>
              <option value="">Select leave type</option>
              {balances.map((b) => (
                <option key={b.type_id} value={b.type_id}>
                  {b.name}{b.remaining != null ? ` (${fmtDays(b.remaining)} days left)` : ''}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-gray-700">
              Start date
              <input
                type="date"
                value={start}
                min={today}
                onChange={(e) => { setStart(e.target.value); if (end && e.target.value > end) setEnd(e.target.value) }}
                className={field}
                required
              />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              End date
              <input type="date" value={end} min={start || today} onChange={(e) => setEnd(e.target.value)} className={field} required />
            </label>
          </div>

          {days > 0 && (
            <div className={`rounded-xl px-3 py-2 text-sm ${over ? 'bg-amber-50 text-amber-800' : 'bg-gray-50 text-gray-700'}`}>
              <span className="font-semibold">{days} day{days === 1 ? '' : 's'}</span>
              {over && type && <> · more than the {fmtDays(type.remaining!)} days you have left</>}
            </div>
          )}

          <label className="block text-sm font-medium text-gray-700">
            Reason <span className="font-normal text-gray-400">(optional)</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} className={field} placeholder="e.g. Family matter" />
          </label>

          <div className="text-sm font-medium text-gray-700">
            Attachment <span className="font-normal text-gray-400">(optional · PDF or photo, max 10 MB)</span>
            {file ? (
              <div className="mt-1 flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2.5">
                <Paperclip className="h-4 w-4 shrink-0 text-gray-400" />
                <span className="min-w-0 flex-1 truncate text-sm font-normal text-gray-800">{file.name}</span>
                <button type="button" onClick={() => setFile(null)} className="rounded-full p-1 text-gray-400 hover:bg-gray-100" aria-label="Remove attachment">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 py-3 text-sm font-normal text-gray-600 hover:bg-gray-50">
                <Paperclip className="h-4 w-4" /> Add attachment
                <input type="file" accept={ACCEPT} onChange={pickFile} className="hidden" />
              </label>
            )}
          </div>

          {error && <ErrorBox message={error} />}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? 'Sending…' : 'Send request'}
          </button>
          <p className="text-center text-xs text-gray-400">Your request will be sent for approval.</p>
        </div>
      </form>
    </div>
  )
}

export const LeavesPage: React.FC<{ onBack: () => void; onHistory: () => void; onSignOut: (notice?: string) => void }> = ({ onBack, onHistory, onSignOut }) => {
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear)
  const [balances, setBalances] = useState<LeaveBalance[]>([])
  const [leaves, setLeaves] = useState<MyLeave[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [requesting, setRequesting] = useState(false)
  const [notice, setNotice] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    getLeaves(year)
      .then((r) => { setBalances(r.balances); setLeaves(r.leaves) })
      .catch((e) => (e instanceof SessionExpired ? onSignOut(e.message) : setError((e as Error).message)))
      .finally(() => setLoading(false))
  }, [year, onSignOut])

  useEffect(load, [load])

  const pending = leaves.filter((l) => l.status === 'pending').length

  return (
    <PageShell title="My Leaves" onBack={onBack}>
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => { setNotice(''); setRequesting(true) }}
          disabled={loading || balances.length === 0}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Request leave
        </button>
        <button
          onClick={onHistory}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-gray-800 shadow-sm hover:bg-gray-50"
        >
          <History className="h-4 w-4 text-amber-600" /> History
          {!loading && pending > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-700">{pending}</span>
          )}
        </button>
      </div>

      {notice && (
        <div className="flex items-start gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
        </div>
      )}

      <div className="flex items-center justify-between rounded-2xl bg-white px-2 py-2 shadow-sm">
        <button onClick={() => setYear((y) => y - 1)} className="rounded-full p-2 text-gray-600 hover:bg-gray-100" aria-label="Previous year">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-sm font-semibold text-gray-900">{year}</span>
        <button onClick={() => setYear((y) => y + 1)} disabled={year >= thisYear} className="rounded-full p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30" aria-label="Next year">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {error && <ErrorBox message={error} />}

      {loading ? (
        <Spinner />
      ) : (
        <>
          <section>
            <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Days remaining</h2>
            {balances.length === 0 ? (
              <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-gray-400 shadow-sm">No leave types set up yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {balances.map((b, i) => <BalanceCard key={b.type_id} b={b} index={i} />)}
              </div>
            )}
          </section>
        </>
      )}
      {requesting && (
        <RequestLeaveSheet
          balances={balances}
          onClose={() => setRequesting(false)}
          onSignOut={onSignOut}
          onDone={() => {
            setRequesting(false)
            setNotice('Leave request sent. It shows as Pending in History until it is approved.')
            if (year === thisYear) load()
            else setYear(thisYear)
          }}
        />
      )}
    </PageShell>
  )
}
