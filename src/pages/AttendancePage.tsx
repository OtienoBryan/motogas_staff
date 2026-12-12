import React, { useEffect, useMemo, useState } from 'react'
import { CalendarCheck, CalendarX, ChevronLeft, ChevronRight, Clock, History, Timer, X } from 'lucide-react'
import { AttendanceMonth, getAttendance, SessionExpired } from '../api'
import { currentMonth, dateOf, fmtDuration, monthLabel, nairobiStamp, shiftMonth } from '../format'
import { ShiftCard } from './ShiftHistoryPage'
import { ErrorBox, PageShell, Spinner } from '../ui'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

const StatCard: React.FC<{ label: string; value: string; icon: React.ReactNode; tone: string; text: string }> = ({ label, value, icon, tone, text }) => (
  <div className={`rounded-2xl bg-gradient-to-br ${tone} p-3 shadow-sm`}>
    <div className={`flex items-center gap-1 text-[11px] font-semibold ${text}`}>
      {icon} {label}
    </div>
    <div className="mt-1 text-base font-bold leading-tight text-gray-900 tabular-nums">{value}</div>
  </div>
)

/** Month grid: worked days are filled, today is outlined. */
const MonthCalendar: React.FC<{
  month: string
  worked: Set<string>
  today: string
  selected: string | null
  onSelect: (day: string | null) => void
}> = ({ month, worked, today, selected, onSelect }) => {
  const [y, m] = month.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7 // Monday first
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="mb-2 grid grid-cols-7 text-center text-[10px] font-semibold text-gray-400">
        {WEEKDAYS.map((d, i) => <div key={i}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (d == null) return <div key={i} />
          const key = `${month}-${String(d).padStart(2, '0')}`
          const isWorked = worked.has(key)
          const isToday = key === today
          const future = key > today
          const isSelected = key === selected
          return (
            <button
              key={i}
              type="button"
              disabled={future}
              onClick={() => onSelect(isSelected ? null : key)}
              aria-pressed={isSelected}
              className={`flex aspect-square items-center justify-center rounded-lg text-xs tabular-nums transition ${
                isWorked ? 'bg-brand-500 font-semibold text-white hover:bg-brand-700' : future ? 'text-gray-300' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
              } ${isSelected ? 'scale-110 ring-2 ring-gray-900 ring-offset-1' : isToday ? 'ring-2 ring-amber-500 ring-offset-1' : ''}`}
            >
              {d}
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex items-center gap-4 text-[11px] text-gray-500">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand-500" /> Worked</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm ring-2 ring-amber-500" /> Today</span>
        <span className="ml-auto text-gray-400">Tap a day for details</span>
      </div>
    </div>
  )
}

export const AttendancePage: React.FC<{ onBack: () => void; onHistory: (month: string) => void; onSignOut: (notice?: string) => void }> = ({ onBack, onHistory, onSignOut }) => {
  const [month, setMonth] = useState(currentMonth())
  const [data, setData] = useState<AttendanceMonth | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const isCurrent = month >= currentMonth()
  const today = nairobiStamp().slice(0, 10)

  useEffect(() => {
    setSelected(null)
    setLoading(true)
    setError('')
    getAttendance(month)
      .then(setData)
      .catch((e) => (e instanceof SessionExpired ? onSignOut(e.message) : setError((e as Error).message)))
      .finally(() => setLoading(false))
  }, [month, onSignOut])

  const worked = useMemo(() => new Set((data?.shifts ?? []).map((s) => s.check_in?.slice(0, 10)).filter(Boolean) as string[]), [data])
  const completed = (data?.shifts ?? []).filter((s) => s.check_in && s.check_out).length
  const dayShifts = selected ? (data?.shifts ?? []).filter((s) => s.check_in?.slice(0, 10) === selected) : []
  const avg = completed ? Math.round((data?.total_minutes ?? 0) / completed) : 0

  return (
    <PageShell title="My Attendance" onBack={onBack}>
      <button
        onClick={() => onHistory(month)}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-gray-800 shadow-sm hover:bg-gray-50"
      >
        <History className="h-4 w-4 text-brand-600" /> Shift history
        {!loading && data && (
          <span className="rounded-full bg-brand-50 px-1.5 text-[11px] font-semibold text-brand-700">{data.shifts.length}</span>
        )}
      </button>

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
        <>
          <div className="grid grid-cols-3 gap-2">
            <StatCard label="Days" value={String(data.days_worked)} icon={<CalendarCheck className="h-3.5 w-3.5" />} tone="from-emerald-100 to-teal-50" text="text-emerald-700" />
            <StatCard label="Hours" value={fmtDuration(data.total_minutes)} icon={<Clock className="h-3.5 w-3.5" />} tone="from-sky-100 to-blue-50" text="text-blue-700" />
            <StatCard label="Avg / day" value={avg ? fmtDuration(avg) : '—'} icon={<Timer className="h-3.5 w-3.5" />} tone="from-violet-100 to-purple-50" text="text-violet-700" />
          </div>

          <MonthCalendar month={month} worked={worked} today={today} selected={selected} onSelect={setSelected} />

          {selected && (
            <section>
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  {new Date(`${selected}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long' })}, {dateOf(selected)}
                </h2>
                <button onClick={() => setSelected(null)} className="rounded-full p-1 text-gray-400 hover:bg-gray-100" aria-label="Close day details">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {dayShifts.length ? (
                <ul className="space-y-2">
                  {dayShifts.map((s) => <ShiftCard key={s.id} s={s} today={today} />)}
                </ul>
              ) : (
                <div className="flex items-center gap-2 rounded-2xl bg-white px-4 py-4 text-sm text-gray-500 shadow-sm">
                  <CalendarX className="h-4 w-4 text-gray-400" /> No shift on this day.
                </div>
              )}
            </section>
          )}

        </>
      )}
    </PageShell>
  )
}
