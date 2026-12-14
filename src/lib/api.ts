import type { CreateStudent, Student, User } from '../types'

// Demo data is intentionally enabled only on hostnames containing "lovable".
export const isDemoMode =
  typeof window !== 'undefined' && window.location.hostname.includes('lovable')

let demoStudents: Student[] = [
  { id: 1048, name: 'Aarav Sharma', email: 'aarav.sharma@example.com' },
  { id: 1047, name: 'Priya Patil', email: 'priya.patil@example.com' },
  { id: 1046, name: 'Rohan Deshmukh', email: 'rohan.d@example.com' },
  { id: 1045, name: 'Ananya Kulkarni', email: 'ananya.k@example.com' },
  { id: 1044, name: 'Kabir Joshi', email: 'kabir.j@example.com' },
  { id: 1043, name: 'Meera Shah', email: 'meera.shah@example.com' },
]

async function readJson<T>(response: Response): Promise<T> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('Something went wrong. Please try again.')
  }

  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body &&
      typeof (body as { error?: unknown }).error === 'string'
        ? (body as { error: string }).error
        : 'Something went wrong. Please try again.'
    throw new Error(message)
  }
  return body as T
}

export async function getStudents(): Promise<Student[]> {
  if (isDemoMode) {
    await new Promise((resolve) => setTimeout(resolve, 250))
    return [...demoStudents].sort((a, b) => b.id - a.id)
  }

  const response = await fetch('/api/students', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
  return readJson<Student[]>(response)
}

export async function createStudent(payload: CreateStudent): Promise<Student> {
  if (isDemoMode) {
    await new Promise((resolve) => setTimeout(resolve, 350))
    const student = { id: Math.max(0, ...demoStudents.map((item) => item.id)) + 1, name: payload.name, email: payload.email }
    demoStudents = [student, ...demoStudents]
    return student
  }

  const response = await fetch('/api/students', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  })
  return readJson<Student>(response)
}

let demoUser: User | null = null

async function post<T>(url: string, data: object): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(data),
  })
  return readJson<T>(response)
}

export async function getMe(): Promise<User | null> {
  if (isDemoMode) return demoUser
  return (await readJson<{ user: User | null }>(await fetch('/api/me'))).user
}

export async function login(role: User['role'], username: string, password: string): Promise<User> {
  if (!isDemoMode) return post<User>('/api/login', { role, username, password })
  const student = demoStudents.find((item) => item.email === username)
  if (role === 'admin' && username === 'admin' && password === 'admin123') demoUser = { role, name: 'Admin' }
  else if (role === 'student' && student && password === 'student123') demoUser = { role, ...student }
  else throw new Error('Wrong username or password')
  return demoUser
}

export async function logout(): Promise<void> {
  if (isDemoMode) demoUser = null
  else await post('/api/logout', {})
}

export async function api<T>(url: string, data?: object): Promise<T> {
  if (isDemoMode) throw new Error('This feature is not available in demo mode.')
  if (data) return post<T>(url, data)
  return readJson<T>(await fetch(url))
}

export async function deleteStudent(id: number): Promise<void> {
  if (isDemoMode) {
    demoStudents = demoStudents.filter((item) => item.id !== id)
    return
  }
  await readJson(await fetch(`/api/students/${id}`, { method: 'DELETE', headers: { Accept: 'application/json' } }))
}
