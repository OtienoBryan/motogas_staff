import React, { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Paperclip } from 'lucide-react'
import { getLeaveAttachmentLink, getLeaves, MyLeave, SessionExpired } from '../api'
import { dateOf, fmtDays } from '../format'
import { ErrorBox, PageShell, Spinner } from '../ui'

export const STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: 'Pending', tone: 'bg-amber-50 text-amber-700' },
  approved: { label: 'Approved', tone: 'bg-emerald-50 text-emerald-700' },
  rejected: { label: 'Rejected', tone: 'bg-red-50 text-red-700' },
  cancelled: { label: 'Cancelled', tone: 'bg-gray-100 text-gray-500' },
}


type Filter = 'all' | 'pending' | 'approved' | 'rejected'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
]

export const LeaveHistoryPage: React.FC<{ onBack: () => void; onSignOut: (notice?: string) => void }> = ({ onBack, onSignOut }) => {
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear)
  const [leaves, setLeaves] = useState<MyLeave[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [opening, setOpening] = useState<number | null>(null)

  useEffect(() => {
    setLoading(true)
    setError('')
    getLeaves(year)
      .then((r) => setLeaves(r.leaves))
      .catch((e) => (e instanceof SessionExpired ? onSignOut(e.message) : setError((e as Error).message)))
      .finally(() => setLoading(false))
  }, [year, onSignOut])

  const openAttachment = async (id: number) => {
    // Open the tab synchronously so pop-up blockers allow it, then point it at the signed link.
    const tab = window.open('', '_blank')
    setOpening(id)
    try {
      const { url } = await getLeaveAttachmentLink(id)
      if (tab) tab.location.href = url
      else window.location.href = url
    } catch (e) {
      tab?.close()
      if (e instanceof SessionExpired) onSignOut(e.message)
      else setError((e as Error).message)
    } finally {
      setOpening(null)
    }
  }

  // Leaves overlapping the chosen year, newest first.
  const inYear = leaves
    .filter((l) => l.start_date.slice(0, 4) <= String(year) && l.end_date.slice(0, 4) >= String(year))
    .sort((a, b) => b.start_date.localeCompare(a.start_date))
  const count = (f: Filter) => (f === 'all' ? inYear.length : inYear.filter((l) => l.status === f).length)
  const shown = filter === 'all' ? inYear : inYear.filter((l) => l.status === filter)

  return (
    <PageShell title="Leave History" onBack={onBack}>
      <div className="flex items-center justify-between rounded-2xl bg-white px-2 py-2 shadow-sm">
        <button onClick={() => setYear((y) => y - 1)} className="rounded-full p-2 text-gray-600 hover:bg-gray-100" aria-label="Previous year">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-sm font-semibold text-gray-900">{year}</span>
        <button onClick={() => setYear((y) => y + 1)} disabled={year >= thisYear} className="rounded-full p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30" aria-label="Next year">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
              filter === f.key ? 'bg-brand-600 text-white' : 'bg-white text-gray-600 shadow-sm hover:bg-gray-50'
            }`}
          >
            {f.label}{!loading && ` (${count(f.key)})`}
          </button>
        ))}
      </div>

      {error && <ErrorBox message={error} />}

      {loading ? (
        <Spinner />
      ) : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
          {shown.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">
              {filter === 'all' ? `No leave in ${year}.` : `No ${filter} leave in ${year}.`}
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {shown.map((l) => {
                const st = STATUS[l.status] ?? { label: l.status, tone: 'bg-gray-100 text-gray-600' }
                return (
                  <li key={l.id} className="px-4 py-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-gray-800">{l.type_name ?? 'Leave'}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${st.tone}`}>{st.label}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-gray-500">
                      {l.start_date === l.end_date ? dateOf(l.start_date) : `${dateOf(l.start_date)} – ${dateOf(l.end_date)}`}
                      {' · '}{fmtDays(l.days)} day{l.days === 1 ? '' : 's'}{l.is_half_day ? ' (half day)' : ''}
                    </div>
                    {l.reason && <div className="mt-0.5 text-xs text-gray-400">{l.reason}</div>}
                    {l.has_attachment && (
                      <button
                        onClick={() => openAttachment(l.id)}
                        disabled={opening === l.id}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline disabled:opacity-50"
                      >
                        <Paperclip className="h-3.5 w-3.5" /> {opening === l.id ? 'Opening…' : 'View attachment'}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </PageShell>
  )
}
