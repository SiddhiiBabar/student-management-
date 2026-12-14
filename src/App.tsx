import { useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen, GraduationCap, LayoutDashboard, Menu, Search,
  Users, X, Info, ArrowUpRight, Mail, LoaderCircle, CheckCircle2,
  AlertCircle, Server, Cloud, Database, Network,
  Trash2, Eye, EyeOff, TriangleAlert,
} from 'lucide-react'
import { deleteStudent, getStudents, isDemoMode } from './lib/api'
import type { Student } from './types'
import { Approvals, ManageRecords, Notices } from './Academics'

type Notice = { type: 'success' | 'error'; message: string } | null

function App({ onLogout }: { onLogout: () => void }) {
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const location = useLocation()
  const navigate = useNavigate()

  const refreshStudents = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      setStudents(await getStudents())
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load students.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refreshStudents() }, [refreshStudents])
  useEffect(() => { setSidebarOpen(false) }, [location.pathname])

  const pageTitle = location.pathname === '/records' ? 'Student records'
    : location.pathname === '/students' ? 'Students'
    : location.pathname === '/approvals' ? 'Approvals'
    : location.pathname === '/notices' ? 'Notices'
    : location.pathname === '/about' ? 'About project' : 'Dashboard'

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><GraduationCap size={23} /></div>
          <div><strong>Campus<span>Desk</span></strong><small>STUDENT PORTAL</small></div>
          <button className="icon-button close-sidebar" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={19} /></button>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          <NavLink to="/" end><LayoutDashboard size={18} />Dashboard</NavLink>
          <NavLink to="/students"><Users size={18} />Students</NavLink>
          <NavLink to="/approvals"><CheckCircle2 size={18} />Approvals</NavLink>
          <NavLink to="/records"><BookOpen size={18} />Student records</NavLink>
          <NavLink to="/notices"><Mail size={18} />Notices</NavLink>
          <div className="nav-caption nav-caption-spaced">INFORMATION</div>
          <NavLink to="/about"><Info size={18} />About project</NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="college-icon"><BookOpen size={18} /></div>
          <div><strong>MCA College Project</strong><small>Student Management v1.0</small></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
            <div className="breadcrumb">Workspace <span>/</span> <strong>{pageTitle}</strong></div>
          </div>
          <div className="topbar-right">
            {isDemoMode && <span className="demo-badge"><span />Demo mode</span>}
            <button className="secondary-button" onClick={onLogout}>Log out</button>
          </div>
        </header>

        <div className="page-content">
          {notice && <div className={`global-notice ${notice.type}`}><CheckCircle2 size={17} />{notice.message}<button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16} /></button></div>}
          <Routes>
            <Route path="/" element={<Dashboard students={students} loading={loading} error={loadError} onRetry={refreshStudents} onAdd={() => navigate('/approvals')} />} />
            <Route path="/students" element={<StudentsPage students={students} loading={loading} error={loadError} onRetry={refreshStudents} onChanged={() => { setNotice({ type: 'success', message: 'Student deleted successfully.' }); void refreshStudents() }} />} />
            <Route path="/approvals" element={<Approvals onChanged={refreshStudents} />} />
            <Route path="/records" element={<ManageRecords students={students} onChanged={refreshStudents} />} />
            <Route path="/notices" element={<Notices canPost />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<Dashboard students={students} loading={loading} error={loadError} onRetry={refreshStudents} onAdd={() => navigate('/approvals')} />} />
          </Routes>
          <footer className="footer"><span>© 2026 CampusDesk</span><span>Student Management System <i>•</i> MCA Project</span></footer>
        </div>
      </main>
    </div>
  )
}

function PageHeading({ eyebrow, title, description, action }: {
  eyebrow: string; title: string; description: string; action?: React.ReactNode
}) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>
}

function Dashboard({ students, loading, error, onRetry, onAdd }: {
  students: Student[]; loading: boolean; error: string; onRetry: () => void; onAdd: () => void
}) {
  return <>
    <PageHeading eyebrow="OVERVIEW" title="Dashboard" description="Welcome back. Here's what's happening with your students."
      action={<button className="primary-button" onClick={onAdd}><CheckCircle2 size={17} />Sign up requests</button>} />
    {error ? <ErrorState message={error} onRetry={onRetry} /> : <>
      <section className="stats-grid">
        <div className="stat-card"><div className="stat-top"><span>Total students</span><div className="stat-icon blue"><Users size={19} /></div></div><div className="stat-value">{loading ? '—' : students.length.toLocaleString()}</div><div className="stat-foot"><span className="stat-dot" />Student records in the system</div></div>
        <div className="stat-card"><div className="stat-top"><span>Latest record</span><div className="stat-icon violet"><GraduationCap size={19} /></div></div><div className="stat-value stat-text">{loading ? '—' : students[0]?.name ?? 'No students yet'}</div><div className="stat-foot">Most recently added student</div></div>
      </section>
      <section className="panel">
        <div className="panel-heading"><div><h2>Recently added students</h2><p>Your 5 most recent student records</p></div><NavLink className="text-link" to="/students">View all <ArrowUpRight size={15} /></NavLink></div>
        {loading ? <LoadingState label="Loading recent students..." /> : students.length === 0 ? <EmptyState title="No students yet" message="Approve a sign up request to get started." /> :
          <StudentTable students={students.slice(0, 5)} />}
      </section>
    </>}
  </>
}

function StudentsPage({ students, loading, error, onRetry, onChanged }: {
  students: Student[]; loading: boolean; error: string; onRetry: () => void; onChanged: () => void
}) {
  const [query, setQuery] = useState('')
  const [toDelete, setToDelete] = useState<Student | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true); setDeleteError('')
    try { await deleteStudent(toDelete.id); setToDelete(null); onChanged() }
    catch (e) { setDeleteError(e instanceof Error ? e.message : 'Could not delete student.') }
    finally { setDeleting(false) }
  }
  const filtered = useMemo(() => students.filter((student) =>
    `${student.name} ${student.email}`.toLowerCase().includes(query.trim().toLowerCase())
  ), [students, query])
  return <>
    <PageHeading eyebrow="DIRECTORY" title="Students" description="Browse and search all registered student records." />
    <section className="panel">
      <div className="panel-heading students-heading"><div><h2>All students <span className="count-pill">{students.length}</span></h2><p>Student directory, sorted newest first</p></div>
        <label className="search-box"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or email..." aria-label="Search students" />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={15} /></button>}</label>
      </div>
      {error ? <ErrorState message={error} onRetry={onRetry} /> : loading ? <LoadingState label="Loading students..." /> :
        filtered.length === 0 ? <EmptyState title={query ? 'No matching students' : 'No students found'} message={query ? 'Try a different name or email address.' : 'Student records will appear here once added.'} /> :
        <StudentTable students={filtered} onDelete={(student) => { setDeleteError(''); setToDelete(student) }} />}
      {!loading && !error && filtered.length > 0 && <div className="table-foot">Showing <strong>{filtered.length}</strong> of <strong>{students.length}</strong> students</div>}
    </section>
    {toDelete && <div className="modal-backdrop" onClick={() => !deleting && setToDelete(null)}>
      <div className="modal-card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-icon"><TriangleAlert size={22} /></div>
        <h3>Delete this student?</h3>
        <p><strong>{toDelete.name}</strong> ({toDelete.email}) will be removed permanently, along with their profile, marks and attendance. This cannot be undone.</p>
        {deleteError && <div className="form-alert error">{deleteError}</div>}
        <div className="modal-actions">
          <button className="secondary-button" onClick={() => setToDelete(null)} disabled={deleting}>Cancel</button>
          <button className="danger-button" onClick={confirmDelete} disabled={deleting}>{deleting ? 'Deleting...' : 'Yes, delete'}</button>
        </div>
      </div>
    </div>}
  </>
}

function PasswordCell({ value }: { value?: string }) {
  const [show, setShow] = useState(false)
  if (!value) return <span className="muted-note" title="Saved before this feature existed. Reset it from Student records.">Not available</span>
  return <span className="password-cell"><code>{show ? value : '•'.repeat(Math.min(value.length, 10))}</code>
    <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button></span>
}

function StudentTable({ students, onDelete }: { students: Student[]; onDelete?: (student: Student) => void }) {
  return <div className="table-wrap"><table><thead><tr><th className="id-col">ID</th><th>STUDENT NAME</th><th>EMAIL ADDRESS</th>{onDelete && <><th>PASSWORD</th><th className="action-col">ACTION</th></>}</tr></thead><tbody>
    {students.map((student, index) => <tr key={`${student.id}-${index}`}><td><span className="id-value">#{student.id}</span></td><td><div className="student-name-cell"><div className="student-avatar">{student.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')}</div><strong>{student.name}</strong></div></td><td><span className="email-cell"><Mail size={14} />{student.email}</span></td>
      {onDelete && <><td><PasswordCell value={student.password} /></td><td className="action-col"><button className="delete-button" onClick={() => onDelete(student)}><Trash2 size={14} />Delete</button></td></>}</tr>)}
  </tbody></table></div>
}

function AboutPage() {
  const stages = [
    { icon: <Network size={21} />, title: 'Browser', sub: 'React frontend', detail: 'Student portal UI' },
    { icon: <Cloud size={21} />, title: 'Application Load Balancer', sub: 'AWS ALB', detail: 'Distributes incoming traffic' },
    { icon: <Server size={21} />, title: 'EC2 Auto Scaling Group', sub: 'Python Flask', detail: 'Hosts the REST API' },
    { icon: <Database size={21} />, title: 'Amazon RDS', sub: 'MySQL database', detail: 'Stores student records' },
  ]
  return <>
    <PageHeading eyebrow="PROJECT INFORMATION" title="About the project" description="An overview of the Student Management System and its cloud architecture." />
    <section className="panel about-panel"><div className="about-intro-icon"><GraduationCap size={25} /></div><div className="eyebrow">MCA COLLEGE PROJECT</div><h2>Student Management System</h2><p className="about-description">The Student Management System is a lightweight web application designed to manage student records in a simple and organized way. It provides a dashboard to view student statistics, a form to add new students, and a searchable directory to browse records.</p><div className="about-tags"><span>React + TypeScript</span><span>Python Flask API</span><span>MySQL</span><span>AWS</span></div></section>
    <section className="panel architecture-panel"><div className="panel-heading"><div><h2>Application architecture</h2><p>Planned deployment architecture for the production application.</p></div><span className="architecture-label">AWS DEPLOYMENT</span></div>
      <div className="architecture-flow">{stages.map((stage, index) => <div className="architecture-part" key={stage.title}><div className="architecture-node"><div className="architecture-icon">{stage.icon}</div><strong>{stage.title}</strong><span>{stage.sub}</span><small>{stage.detail}</small></div>{index < stages.length - 1 && <div className="flow-arrow"><ArrowUpRight size={18} /></div>}</div>)}</div>
      <div className="architecture-note"><Info size={16} /><span>The browser communicates with the Flask API through relative <code>/api/students</code> endpoints. Flask connects to Amazon RDS MySQL.</span></div>
    </section>
    <section className="panel tech-panel"><h2>Technology stack</h2><div className="tech-grid"><div><strong>Frontend</strong><span>React, TypeScript, Vite</span></div><div><strong>Backend</strong><span>Python Flask (external)</span></div><div><strong>Database</strong><span>Amazon RDS MySQL</span></div><div><strong>Infrastructure</strong><span>AWS ALB, EC2 Auto Scaling</span></div></div></section>
  </>
}

function LoadingState({ label }: { label: string }) {
  return <div className="state-block"><LoaderCircle className="spin state-loader" size={25} /><strong>{label}</strong><span>Please wait a moment.</span></div>
}
function EmptyState({ title, message }: { title: string; message: string }) {
  return <div className="state-block"><div className="empty-icon"><Users size={23} /></div><strong>{title}</strong><span>{message}</span></div>
}
function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="state-block error-state"><div className="empty-icon error-icon"><AlertCircle size={23} /></div><strong>Couldn't load student data</strong><span>{message}</span><button className="secondary-button" onClick={onRetry}>Try again</button></div>
}

export default App