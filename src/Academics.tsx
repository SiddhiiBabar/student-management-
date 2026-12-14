import { useCallback, useEffect, useState } from 'react'
import { Award, BookOpen, CalendarCheck, CalendarDays, GraduationCap, Hash, LogOut, Mail, Megaphone, Phone, UserRound } from 'lucide-react'
import { api } from './lib/api'
import type { Student, User } from './types'

type Score = { subject: string; got: number; max: number }
type Details = { profile: Record<string, string>; marks: Score[]; attendance: Score[] }
type Notice = { id: number; title: string; message: string; date: string }
type Field = [key: string, label: string, type?: string]

const percent = (got: number, max: number) => Math.round((got / max) * 100)
const profileFields: Field[] = [['roll_no', 'Roll number'], ['course', 'Course'], ['semester', 'Semester'], ['phone', 'Phone']]

function useLoad<T>(url: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    setError('')
    if (url) api<T>(url).then(setData).catch((e: Error) => setError(e.message))
  }, [url])
  useEffect(() => { setData(null); load() }, [load])
  return { data, error, load }
}

function SaveForm({ title, url, fields, initial = {}, onSaved }: {
  title: string; url: string; fields: Field[]; initial?: Record<string, string>; onSaved: () => void
}) {
  const [values, setValues] = useState(initial)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true); setStatus('')
    try { await api(url, values); setStatus('Saved successfully.'); onSaved() }
    catch (e) { setStatus((e as Error).message) }
    finally { setBusy(false) }
  }
  return <section className="panel block"><h2>{title}</h2><form className="grid-form" onSubmit={submit}>
    {fields.map(([key, label, type]) => <label key={key}>{label}<input type={type === 'password' && show ? 'text' : type ?? 'text'} min={0} required={title !== 'Profile' && key !== 'password'} value={values[key] ?? ''} onChange={(e) => setValues({ ...values, [key]: e.target.value })} /></label>)}
    {fields.some(([, , type]) => type === 'password') && <button type="button" className="secondary-button" onClick={() => setShow(!show)}>{show ? 'Hide password' : 'Show password'}</button>}
    <button className="primary-button" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
  </form>{status && <p role="status">{status}</p>}</section>
}

function ScoreTable({ title, rows, attendance }: { title: string; rows: Score[]; attendance?: boolean }) {
  const got = rows.reduce((sum, r) => sum + r.got, 0)
  const max = rows.reduce((sum, r) => sum + r.max, 0)
  return <section className="panel block"><h2>{title}{max > 0 && `: ${percent(got, max)}%`}</h2>
    {rows.length === 0 ? <p>Nothing added yet.</p> : <div className="table-wrap"><table>
      <thead><tr><th>Subject</th><th>{attendance ? 'Attended' : 'Marks'}</th><th>Percentage</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.subject}><td>{r.subject}</td><td>{r.got} / {r.max}</td>
        <td className={attendance && r.got / r.max < 0.75 ? 'low' : ''}>{percent(r.got, r.max)}%{attendance && r.got / r.max < 0.75 && ' (below 75%)'}</td></tr>)}</tbody>
    </table></div>}</section>
}

export function ManageRecords({ students, onChanged }: { students: Student[]; onChanged: () => void }) {
  const [id, setId] = useState('')
  const { data, error, load } = useLoad<Details>(id && `/api/students/${id}/details`)
  const base = `/api/students/${id}`
  return <>
    <h1>Student records</h1>
    <section className="panel block grid-form"><label>Select student<select value={id} onChange={(e) => setId(e.target.value)}>
      <option value="">Choose...</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
    </select></label></section>
    {error && <p role="alert">{error}</p>}
    {data && <div key={id}>
      <SaveForm title="Edit name or reset password" url={`${base}/account`} fields={[['name', 'Name'], ['password', 'New password (blank = no change)', 'password']]} initial={{ name: students.find((s) => String(s.id) === id)?.name ?? '' }} onSaved={onChanged} />
      <SaveForm title="Profile" url={`${base}/profile`} fields={profileFields} initial={data.profile} onSaved={load} />
      <SaveForm title="Add or update marks" url={`${base}/marks`} fields={[['subject', 'Subject'], ['got', 'Marks obtained', 'number'], ['max', 'Maximum marks', 'number']]} onSaved={load} />
      <SaveForm title="Add or update attendance" url={`${base}/attendance`} fields={[['subject', 'Subject'], ['got', 'Lectures attended', 'number'], ['max', 'Total lectures', 'number']]} onSaved={load} />
      <ScoreTable title="Marks" rows={data.marks} />
      <ScoreTable title="Attendance" rows={data.attendance} attendance />
    </div>}
  </>
}

export function Notices({ canPost }: { canPost?: boolean }) {
  const { data, error, load } = useLoad<Notice[]>('/api/notices')
  const [version, setVersion] = useState(0)
  return <>
    {canPost && <SaveForm key={version} title="Post a notice" url="/api/notices" fields={[['title', 'Title'], ['message', 'Message']]} onSaved={() => { load(); setTimeout(() => setVersion((v) => v + 1), 1200) }} />}
    <section className="panel block"><h2>Notices</h2>
      {error && <p role="alert">{error}</p>}
      {data?.length === 0 && <p>No notices yet.</p>}
      {data?.map((n) => <article key={n.id}><h3>{n.title}</h3><p>{n.message}</p><small>{n.date}</small></article>)}
    </section>
  </>
}

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')
const sum = (rows: Score[], key: 'got' | 'max') => rows.reduce((t, r) => t + r[key], 0)

function Progress({ rows, attendance }: { rows: Score[]; attendance?: boolean }) {
  return <div className="sp-bars">{rows.map((r) => {
    const p = percent(r.got, r.max)
    const tone = attendance ? (p < 75 ? 'bad' : 'good') : (p >= 75 ? 'good' : p >= 40 ? 'mid' : 'bad')
    return <div className="sp-bar-row" key={r.subject}>
      <div className="sp-bar-top"><strong>{r.subject}</strong><span>{r.got} / {r.max} <b className={tone}>{p}%</b></span></div>
      <div className="sp-track"><div className={`sp-fill ${tone}`} style={{ width: `${Math.min(p, 100)}%` }} /></div>
      {attendance && p < 75 && <small className="sp-warn">Below the 75% requirement</small>}
    </div>
  })}</div>
}

function SpCard({ icon, title, children, className = '' }: { icon: React.ReactNode; title: string; children: React.ReactNode; className?: string }) {
  return <section className={`sp-card ${className}`}><div className="sp-card-head"><span className="sp-card-icon">{icon}</span><h2>{title}</h2></div>{children}</section>
}

export function StudentPanel({ user, onLogout }: { user: User; onLogout: () => void }) {
  const { data, error } = useLoad<Details>(`/api/students/${user.id}/details`)
  const notices = useLoad<Notice[]>('/api/notices')
  const first = user.name.trim().split(/\s+/)[0]
  const marksPct = data && sum(data.marks, 'max') ? percent(sum(data.marks, 'got'), sum(data.marks, 'max')) : null
  const attPct = data && sum(data.attendance, 'max') ? percent(sum(data.attendance, 'got'), sum(data.attendance, 'max')) : null
  const profile = data ? [
    [Mail, 'Email', user.email], [Hash, 'Roll number', data.profile.roll_no], [BookOpen, 'Course', data.profile.course],
    [CalendarDays, 'Semester', data.profile.semester], [Phone, 'Phone', data.profile.phone],
  ] as const : []
  return <div className="sp-page">
    <header className="sp-top"><div className="sp-top-in">
      <div className="sp-brand"><span><GraduationCap size={20} /></span>Campus<b>Desk</b></div>
      <div className="sp-user"><div className="sp-avatar sm">{initials(user.name)}</div><span className="sp-user-name">{user.name}</span>
        <button className="sp-logout" onClick={onLogout}><LogOut size={15} />Log out</button></div>
    </div></header>
    <main className="sp-main">
      <section className="sp-hero">
        <div className="sp-avatar">{initials(user.name)}</div>
        <div className="sp-hero-text"><small>STUDENT PORTAL</small><h1>Welcome back, {first}!</h1><p>Here is your academic summary at a glance.</p>
          {data && (data.profile.course || data.profile.semester) && <div className="sp-chips">{data.profile.course && <span>{data.profile.course}</span>}{data.profile.semester && <span>Semester {data.profile.semester}</span>}</div>}</div>
      </section>
      {error && <p className="sp-error" role="alert">{error}</p>}
      {!data && !error && <p className="sp-loading">Loading your details...</p>}
      {data && <>
        <div className="sp-stats">
          <div className="sp-stat"><span className="sp-stat-icon blue"><Award size={20} /></span><div><small>Overall marks</small><strong>{marksPct === null ? '—' : `${marksPct}%`}</strong></div></div>
          <div className="sp-stat"><span className={`sp-stat-icon ${attPct !== null && attPct < 75 ? 'red' : 'green'}`}><CalendarCheck size={20} /></span><div><small>Overall attendance</small><strong>{attPct === null ? '—' : `${attPct}%`}</strong></div></div>
          <div className="sp-stat"><span className="sp-stat-icon violet"><BookOpen size={20} /></span><div><small>Subjects</small><strong>{data.marks.length}</strong></div></div>
        </div>
        <div className="sp-grid">
          <SpCard icon={<UserRound size={17} />} title="My profile"><dl className="sp-profile">
            {profile.map(([Icon, label, value]) => <div key={label}><Icon size={16} /><dt>{label}</dt><dd>{value || 'Not added'}</dd></div>)}
          </dl></SpCard>
          <SpCard icon={<Megaphone size={17} />} title="Notices">
            {notices.error && <p className="sp-error">{notices.error}</p>}
            {notices.data?.length === 0 && <p className="sp-empty">No notices yet.</p>}
            <div className="sp-notices">{notices.data?.map((n) => <article key={n.id}><div><h3>{n.title}</h3><small>{n.date}</small></div><p>{n.message}</p></article>)}</div>
          </SpCard>
        </div>
        <SpCard icon={<Award size={17} />} title="Marks" className="sp-wide">
          {data.marks.length === 0 ? <p className="sp-empty">Your marks have not been added yet.</p> : <Progress rows={data.marks} />}
        </SpCard>
        <SpCard icon={<CalendarCheck size={17} />} title="Attendance" className="sp-wide">
          {data.attendance.length === 0 ? <p className="sp-empty">Your attendance has not been added yet.</p> : <Progress rows={data.attendance} attendance />}
        </SpCard>
      </>}
    </main>
  </div>
}

export function Approvals({ onChanged }: { onChanged: () => void }) {
  const { data, error, load } = useLoad<Student[]>('/api/pending')
  const [failed, setFailed] = useState('')
  const decide = async (id: number, action: 'approve' | 'reject') => {
    setFailed('')
    try { await api(`/api/pending/${id}`, { action }); load(); onChanged() }
    catch (e) { setFailed((e as Error).message) }
  }
  return <section className="panel block"><h2>Sign up requests</h2>
    {(error || failed) && <p role="alert">{error || failed}</p>}
    {data?.length === 0 && <p>No pending requests.</p>}
    {data?.map((s) => <p key={s.id}>{s.name} ({s.email}){' '}
      <button className="primary-button" onClick={() => decide(s.id, 'approve')}>Approve</button>{' '}
      <button className="secondary-button" onClick={() => decide(s.id, 'reject')}>Reject</button></p>)}
  </section>
}
