import React, { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, History, Paperclip, Plus, X } from 'lucide-react'
import { getLeaves, LeaveBalance, MyLeave, requestLeave, SessionExpired } from '../api'
import { dateOf, fmtDays, nairobiStamp } from '../format'
import { STATUS } from './LeaveHistoryPage'
import { ErrorBox, PageShell, Spinner } from '../ui'

// One accent colour per leave type (cycled); full class names so Tailwind keeps them.
const ACCENTS = ['bg-brand-500', 'bg-sky-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500', 'bg-cyan-500', 'bg-indigo-500', 'bg-lime-600']

const BalanceRow: React.FC<{ b: LeaveBalance; index: number; onOpen: () => void }> = ({ b, index, onOpen }) => {
  const accent = ACCENTS[index % ACCENTS.length]
  const left = b.entitled && b.remaining != null ? Math.max(0, Math.min(100, (b.remaining / b.entitled) * 100)) : 0
  return (
    <li>
      <button onClick={onOpen} className="block w-full rounded-2xl bg-white px-4 py-3 text-left shadow-sm ring-1 ring-gray-100 hover:bg-gray-50 active:scale-[0.99]">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${accent}`} />
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-800">{b.name}</span>
          <span className="shrink-0 text-sm tabular-nums">
            <span className="font-bold text-gray-900">{b.remaining == null ? '—' : fmtDays(b.remaining)}</span>
            {b.entitled != null && <span className="text-gray-400"> / {fmtDays(b.entitled)}</span>}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" />
        </div>
        {b.entitled != null && (
          <div className="ml-[18px] mr-6 mt-2 h-1 overflow-hidden rounded-full bg-gray-100">
            <div className={`h-full rounded-full ${accent}`} style={{ width: `${left}%` }} />
          </div>
        )}
        <div className="ml-[18px] mr-6 mt-1.5 flex justify-between text-[11px] text-gray-400">
          <span>
            {fmtDays(b.taken)} taken
            {b.pending > 0 && <span className="text-amber-600"> · {fmtDays(b.pending)} pending</span>}
          </span>
          <span>days left</span>
        </div>
      </button>
    </li>
  )
}

/** Pop-up with one leave type's balance and its requests for the year. */
const LeaveTypeSheet: React.FC<{ b: LeaveBalance; index: number; year: number; leaves: MyLeave[]; onClose: () => void }> = ({
  b, index, year, leaves, onClose,
}) => {
  const accent = ACCENTS[index % ACCENTS.length]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const stats: { label: string; value: string; tone?: string }[] = [
    { label: 'Left', value: b.remaining == null ? '—' : fmtDays(b.remaining) },
    { label: 'Taken', value: fmtDays(b.taken) },
    { label: 'Pending', value: fmtDays(b.pending), tone: b.pending > 0 ? 'text-amber-600' : undefined },
  ]

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
        <div className="flex items-center gap-2 px-5 pb-3 pt-5">
          <span className={`h-3 w-3 shrink-0 rounded-full ${accent}`} />
          <h2 className="min-w-0 flex-1 truncate text-base font-semibold text-gray-900">{b.name}</h2>
          <span className="text-xs text-gray-400">{year}</span>
          <button onClick={onClose} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>

        <div className="mx-5 grid grid-cols-3 gap-2">
          {stats.map((x) => (
            <div key={x.label} className="rounded-xl bg-gray-50 px-3 py-2 text-center">
              <div className={`text-lg font-bold tabular-nums ${x.tone ?? 'text-gray-900'}`}>{x.value}</div>
              <div className="text-[11px] text-gray-500">{x.label}</div>
            </div>
          ))}
        </div>
        {b.entitled != null && <p className="mx-5 mt-2 text-center text-[11px] text-gray-400">{fmtDays(b.entitled)} days a year</p>}

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto border-t border-gray-100 px-5 pb-6">
          {leaves.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">No {b.name.toLowerCase()} in {year}.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {leaves.map((l) => {
                const st = STATUS[l.status] ?? { label: l.status, tone: 'bg-gray-100 text-gray-600' }
                return (
                  <li key={l.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-gray-800">
                        {l.start_date === l.end_date ? dateOf(l.start_date) : `${dateOf(l.start_date)} – ${dateOf(l.end_date)}`}
                      </div>
                      <div className="text-xs text-gray-500">
                        {fmtDays(l.days)} day{l.days === 1 ? '' : 's'}{l.is_half_day ? ' (half day)' : ''}
                      </div>
                      {l.reason && <div className="mt-0.5 truncate text-xs text-gray-400">{l.reason}</div>}
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${st.tone}`}>{st.label}</span>
                  </li>
                )
              })}
            </ul>
          )}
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
  const [openType, setOpenType] = useState<number | null>(null)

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
              <ul className="space-y-2.5">
                {balances.map((b, i) => (
                  <BalanceRow key={b.type_id} b={b} index={i} onOpen={() => setOpenType(b.type_id)} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      {(() => {
        const i = balances.findIndex((b) => b.type_id === openType)
        if (i < 0) return null
        const b = balances[i]
        return (
          <LeaveTypeSheet
            b={b}
            index={i}
            year={year}
            onClose={() => setOpenType(null)}
            leaves={leaves
              .filter((l) => l.leave_type_id === b.type_id && l.start_date.slice(0, 4) <= String(year) && l.end_date.slice(0, 4) >= String(year))
              .sort((p, q) => q.start_date.localeCompare(p.start_date))}
          />
        )
      })()}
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
