import React, { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, LogIn, LogOut, MapPin } from 'lucide-react'
import { AttendanceMonth, getAttendance, SessionExpired, ShiftSummary } from '../api'
import { currentMonth, fmtDuration, minutesBetween, monthLabel, nairobiStamp, shiftMonth, timeOf } from '../format'
import { ErrorBox, PageShell, Spinner } from '../ui'

export const ShiftCard: React.FC<{ s: ShiftSummary; today: string }> = ({ s, today }) => {
  const day = s.check_in ? new Date(`${s.check_in.slice(0, 10)}T00:00:00`) : null
  const isToday = s.check_in?.slice(0, 10) === today
  const mins = s.check_in && s.check_out ? minutesBetween(s.check_in, s.check_out) : null
  // Still open and started within the last 24h = on shift (covers overnight shifts).
  const onShift = !s.check_out && !!s.check_in && minutesBetween(s.check_in, `${nairobiStamp()}:00`) < 24 * 60

  return (
    <li className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm">
      <div className={`flex w-12 shrink-0 flex-col items-center justify-center rounded-xl ${isToday ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700'}`}>
        <span className="text-[10px] font-semibold uppercase">{day?.toLocaleDateString(undefined, { weekday: 'short' })}</span>
        <span className="text-lg font-bold leading-none">{day?.getDate()}</span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1 text-xs text-gray-500">
            <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{s.station_name}</span>
          </span>
          {mins != null ? (
            <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-gray-700">{fmtDuration(mins)}</span>
          ) : onShift ? (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> On shift
            </span>
          ) : (
            <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">No check-out</span>
          )}
        </div>
        <div className="mt-2 flex items-center gap-2 text-sm tabular-nums">
          <span className="flex items-center gap-1 text-gray-800">
            <LogIn className="h-4 w-4 text-emerald-600" /> {timeOf(s.check_in)}
          </span>
          <span className="h-px flex-1 bg-gray-200" />
          <span className="flex items-center gap-1 text-gray-800">
            <LogOut className="h-4 w-4 text-red-500" /> {s.check_out ? timeOf(s.check_out) : '—'}
          </span>
        </div>
      </div>
    </li>
  )
}

/** Month opened from the Attendance page arrives as ?month=YYYY-MM in the hash. */
const monthFromHash = () => {
  const m = window.location.hash.match(/month=(\d{4}-\d{2})/)?.[1]
  return m && m <= currentMonth() ? m : currentMonth()
}

export const ShiftHistoryPage: React.FC<{ onBack: () => void; onSignOut: (notice?: string) => void }> = ({ onBack, onSignOut }) => {
  const [month, setMonth] = useState(monthFromHash)
  const [data, setData] = useState<AttendanceMonth | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const isCurrent = month >= currentMonth()
  const today = nairobiStamp().slice(0, 10)

  useEffect(() => {
    setLoading(true)
    setError('')
    getAttendance(month)
      .then(setData)
      .catch((e) => (e instanceof SessionExpired ? onSignOut(e.message) : setError((e as Error).message)))
      .finally(() => setLoading(false))
  }, [month, onSignOut])

  return (
    <PageShell title="Shift History" onBack={onBack}>
      <div className="flex items-center justify-between rounded-2xl bg-white px-2 py-2 shadow-sm">
        <button onClick={() => setMonth((m) => shiftMonth(m, -1))} className="rounded-full p-2 text-gray-600 hover:bg-gray-100" aria-label="Previous month">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-sm font-semibold text-gray-900">{monthLabel(month)}</span>
        <button onClick={() => setMonth((m) => shiftMonth(m, 1))} disabled={isCurrent} className="rounded-full p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30" aria-label="Next month">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {error && <ErrorBox message={error} />}

      {loading ? (
        <Spinner />
      ) : data && (
        data.shifts.length === 0 ? (
          <p className="rounded-2xl bg-white px-5 py-10 text-center text-sm text-gray-400 shadow-sm">No shifts in {monthLabel(month)}.</p>
        ) : (
          <>
            <p className="px-1 text-xs text-gray-500">
              {data.shifts.length} shift{data.shifts.length === 1 ? '' : 's'} · {fmtDuration(data.total_minutes)} total
            </p>
            <ul className="space-y-2">
              {data.shifts.map((s) => <ShiftCard key={s.id} s={s} today={today} />)}
            </ul>
          </>
        )
      )}
    </PageShell>
  )
}
