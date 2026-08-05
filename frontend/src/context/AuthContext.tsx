import React, { createContext, useState, useContext, useEffect } from 'react'
import authService, { User } from '../services/authService'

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

  const logout = () => {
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
    proyectoId: user?.proyecto_id ?? authService.getProyectoId(),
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
