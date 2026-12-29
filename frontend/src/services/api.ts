/**
 * Configuración base de Axios
 */
import axios from 'axios'

// Ruta relativa: nginx (o el proxy de Vite) la dirige al backend desde cualquier equipo de la red
const API_URL = import.meta.env.VITE_API_URL || '/api/v1'

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Interceptor para agregar token de autenticación
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    if (config.data instanceof FormData) {
      // axios convertiría el FormData a JSON si se mantiene la cabecera por defecto
      delete config.headers['Content-Type']
    } else if (config.method === 'post' && config.data && typeof config.data === 'object') {
      // Los campos opcionales vacíos ('') no son fechas ni números válidos
      config.data = Object.fromEntries(Object.entries(config.data).filter(([, v]) => v !== ''))
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Interceptor para manejar errores globales
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      // Token inválido o expirado
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api
