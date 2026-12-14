export interface Student {
  id: number
  name: string
  email: string
  password?: string
}

export interface User {
  role: 'admin' | 'student'
  name: string
  id?: number
  email?: string
}

export interface CreateStudent {
  password: string
  name: string
  email: string
}