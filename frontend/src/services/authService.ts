import api from './api'

export interface LoginCredentials {
  username: string
  password: string
}

export interface RegisterData {
  email: string
  username: string
  password: string
  full_name: string
  role: string
  proyecto_id?: number
  nextcloud_username?: string
  nextcloud_password?: string
  carpeta_tecnica?: string
}

export interface User {
  id: number
  email: string
  username: string
  full_name: string
  role: string
  is_active: boolean
  proyecto_id?: number
  nextcloud_username?: string
  carpeta_tecnica?: string
}

export interface TokenData {
  access_token: string
  token_type: string
  user_role: string
  user_id: number
  proyecto_id?: number
}

const authService = {
  async login(credentials: LoginCredentials): Promise<TokenData> {
    const formData = new FormData()
    formData.append('username', credentials.username)
    formData.append('password', credentials.password)

    const response = await api.post('/auth/login', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })

    const tokenData: TokenData = response.data
    localStorage.setItem('token', tokenData.access_token)
    localStorage.setItem('user_role', tokenData.user_role)
    localStorage.setItem('user_id', String(tokenData.user_id))
    localStorage.removeItem('proyecto_id')
    if (tokenData.proyecto_id != null) {
      localStorage.setItem('proyecto_id', String(tokenData.proyecto_id))
    }
    return tokenData
  },

  async register(data: RegisterData) {
    const response = await api.post('/auth/register', data)
    return response.data
  },

  async getCurrentUser(): Promise<User> {
    const response = await api.get('/auth/me')
    return response.data
  },

  logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('user_role')
    localStorage.removeItem('user_id')
    localStorage.removeItem('proyecto_id')
    localStorage.removeItem('proyecto_activo')
  },

  getToken() {
    return localStorage.getItem('token')
  },

  getRole(): string | null {
    return localStorage.getItem('user_role')
  },

  getUserId(): number | null {
    const id = localStorage.getItem('user_id')
    return id ? parseInt(id) : null
  },

  getProyectoId(): number | null {
    const id = localStorage.getItem('proyecto_id')
    return id ? parseInt(id) : null
  },

  isAuthenticated() {
    return !!this.getToken()
  },

  isMonitor(): boolean {
    return this.getRole() === 'monitor'
  },

  isInvestigadorPrincipal(): boolean {
    return this.getRole() === 'investigador_principal'
  },

  isAsistenteAdmin(): boolean {
    return this.getRole() === 'asistente_administrativo'
  },

  isAsistenteTecnico(): boolean {
    return this.getRole() === 'asistente_tecnico'
  },
}

export default authService
