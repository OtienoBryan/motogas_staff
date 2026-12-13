import React, { useEffect, useState } from 'react'
import { AlertTriangle, ChevronDown, Megaphone, Pin } from 'lucide-react'
import { getNotices, markNoticesRead, SessionExpired, StaffNotice } from '../api'
import { dateOf } from '../format'
import { ErrorBox, PageShell, Spinner } from '../ui'

const LONG = 260 // characters shown before "Read more"

const NoticeCard: React.FC<{ n: StaffNotice; isNew: boolean }> = ({ n, isNew }) => {
  const [open, setOpen] = useState(false)
  const important = n.priority === 'important'
  const long = n.body.length > LONG
  const text = long && !open ? `${n.body.slice(0, LONG).trimEnd()}…` : n.body

  return (
    <li className={`relative overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ${important ? 'ring-rose-100' : 'ring-gray-100'}`}>
      <span className={`absolute inset-y-0 left-0 w-1 ${important ? 'bg-rose-500' : 'bg-brand-300'}`} />
      <div className="flex flex-wrap items-center gap-1.5">
        {n.pinned && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
            <Pin className="h-3 w-3" /> Pinned
          </span>
        )}
        {important && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
            <AlertTriangle className="h-3 w-3" /> Important
          </span>
        )}
        {n.for_station && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">Your station</span>}
        {isNew && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">New</span>}
        <span className="ml-auto text-[11px] text-gray-400">{dateOf(n.created_at)}</span>
      </div>
      <h3 className="mt-2 text-sm font-semibold text-gray-900">{n.title}</h3>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-600">{text}</p>
      {long && (
        <button onClick={() => setOpen((v) => !v)} className="mt-1 inline-flex items-center gap-0.5 text-xs font-semibold text-brand-700">
          {open ? 'Show less' : 'Read more'} <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} />
        </button>
      )}
      {n.expires_on && <div className="mt-2 text-[11px] text-gray-400">Until {dateOf(n.expires_on)}</div>}
    </li>
  )
}

export const NoticesPage: React.FC<{ onBack: () => void; onSignOut: (notice?: string) => void }> = ({ onBack, onSignOut }) => {
  const [notices, setNotices] = useState<StaffNotice[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getNotices()
      .then((r) => {
        setNotices(r.notices) // keeps the "New" marks for this visit
        if (r.unread > 0) markNoticesRead().catch(() => undefined)
      })
      .catch((e) => (e instanceof SessionExpired ? onSignOut(e.message) : setError((e as Error).message)))
  }, [onSignOut])

  return (
    <PageShell title="Notice Board" onBack={onBack}>
      {error && <ErrorBox message={error} />}
      {!notices && !error ? (
        <Spinner />
      ) : notices && notices.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl bg-white px-6 py-12 text-center shadow-sm">
          <span className="rounded-2xl bg-brand-50 p-3 text-brand-600"><Megaphone className="h-6 w-6" /></span>
          <p className="mt-3 text-sm font-medium text-gray-700">No notices right now</p>
          <p className="mt-1 text-xs text-gray-400">Announcements from HR will appear here.</p>
        </div>
      ) : (
        notices && (
          <ul className="space-y-3">
            {notices.map((n) => <NoticeCard key={n.id} n={n} isNew={!n.is_read} />)}
          </ul>
        )
      )}
    </PageShell>
  )
}
