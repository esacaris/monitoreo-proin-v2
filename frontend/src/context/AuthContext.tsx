import React, { createContext, useState, useContext, useEffect } from 'react'
import authService, { User } from '../services/authService'
import api from '../services/api'

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  isAuthenticated: boolean
  isMonitor: boolean
  isIP: boolean
  isAsistenteAdmin: boolean
  isAsistenteTecnico: boolean
  proyectoId: number | null
  /** Proyectos visibles y selección activa (el Monitor no pertenece a ninguno). */
  proyectos: { id: number; codigo: string; titulo: string }[]
  elegirProyecto: (id: number) => void
  recargarProyectos: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const initAuth = async () => {
      if (authService.isAuthenticated()) {
        try {
          const currentUser = await authService.getCurrentUser()
          setUser(currentUser)
        } catch {
          authService.logout()
        }
      }
      setLoading(false)
    }
    initAuth()
  }, [])

  const login = async (username: string, password: string) => {
    await authService.login({ username, password })
    const currentUser = await authService.getCurrentUser()
    setUser(currentUser)
  }

  const [proyectos, setProyectos] = useState<AuthContextType['proyectos']>([])
  const [elegido, setElegido] = useState<number | null>(Number(localStorage.getItem('proyecto_activo')) || null)

  const recargarProyectos = () => {
    api.get('/proyectos/').then(r => setProyectos(r.data)).catch(() => setProyectos([]))
  }

  useEffect(() => { if (user) recargarProyectos() }, [user])

  const elegirProyecto = (id: number) => {
    localStorage.setItem('proyecto_activo', String(id))
    setElegido(id)
  }

  const logout = () => {
    setProyectos([])
    authService.logout()
    setUser(null)
  }

  const role = user?.role ?? authService.getRole() ?? ''

  const value: AuthContextType = {
    user,
    loading,
    login,
    logout,
    isAuthenticated: !!user,
    isMonitor: role === 'monitor',
    isIP: role === 'investigador_principal',
    isAsistenteAdmin: role === 'asistente_administrativo',
    isAsistenteTecnico: role === 'asistente_tecnico',
    proyectoId: user?.proyecto_id
      ?? proyectos.find(p => p.id === elegido)?.id
      ?? proyectos[0]?.id
      ?? null,
    proyectos,
    elegirProyecto,
    recargarProyectos,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
