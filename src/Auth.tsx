import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import App from './App'
import { StudentPanel } from './Academics'
import { api, getMe, login, logout, isDemoMode } from './lib/api'
import type { User } from './types'

export default function Auth() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const navigate = useNavigate()
  useEffect(() => { getMe().then(setUser).catch(() => setUser(null)).finally(() => setReady(true)) }, [])
  const signOut = async () => {
    try { await logout(); setUser(null); navigate('/') } catch { window.alert('Logout failed. Please try again.') }
  }
  if (!ready) return <div className="auth-screen">Loading...</div>
  if (!user) return <Login onLogin={(u) => { navigate('/'); setUser(u) }} />
  if (user.role === 'admin') return <App onLogout={signOut} />
  return <StudentPanel user={user} onLogout={signOut} />
}

function Signup({ onBack }: { onBack: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [message, setMessage] = useState('')
  const [show, setShow] = useState(false)
  const [done, setDone] = useState(false)
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    try { await api('/api/signup', form); setDone(true); setMessage('Request sent. You can log in after the admin approves it.') }
    catch (e) { setMessage((e as Error).message) }
  }
  return <div className="auth-screen"><section className="panel auth-card">
    <h1>Student sign up</h1>
    {message && <p role="status">{message}</p>}
    {!done && <form onSubmit={submit}>
      {(['name', 'email', 'password'] as const).map((key) => <div className="field" key={key}><label htmlFor={key}>{key === 'name' ? 'Full name' : key === 'email' ? 'Email' : 'Password (6+ characters)'}</label><input id={key} type={key === 'password' ? (show ? 'text' : 'password') : key === 'email' ? 'email' : 'text'} minLength={key === 'password' ? 6 : undefined} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></div>)}
      <button type="button" className="secondary-button" onClick={() => setShow(!show)}>{show ? 'Hide password' : 'Show password'}</button>
      <button className="primary-button">Sign up</button>
    </form>}
    <button className="secondary-button" onClick={onBack}>Back to login</button>
  </section></div>
}

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [signup, setSignup] = useState(false)
  const [role, setRole] = useState<User['role']>('admin')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(''); setBusy(true)
    try { onLogin(await login(role, username.trim(), password)) }
    catch (err) { setError(err instanceof Error ? err.message : 'Login failed.') }
    finally { setBusy(false) }
  }
  if (signup) return <Signup onBack={() => setSignup(false)} />
  return <div className="auth-screen">
    <section className="panel auth-card">
      <div className="auth-head"><GraduationCap size={28} /><h1>CampusDesk</h1></div>
      <div className="role-tabs">
        {(['admin', 'student'] as const).map((r) => <button type="button" key={r} aria-pressed={role === r} onClick={() => { setRole(r); setError('') }}>{r === 'admin' ? 'Admin' : 'Student'}</button>)}
      </div>
      <form onSubmit={submit}>
        {error && <div className="form-alert error">{error}</div>}
        <div className="field"><label htmlFor="user">{role === 'admin' ? 'Username' : 'Email'}</label><input id="user" value={username} onChange={(e) => setUsername(e.target.value)} required /></div>
        <div className="field"><label htmlFor="pass">Password</label><input id="pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        <button className="primary-button" disabled={busy}>{busy ? 'Logging in...' : 'Log in'}</button>
      </form>
      {role === 'student' && <button type="button" className="secondary-button" onClick={() => setSignup(true)}>New student? Sign up</button>}
      {isDemoMode && <p>Demo: admin / admin123</p>}
    </section>
  </div>
}
