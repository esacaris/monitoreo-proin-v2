import api from './api'
import { User, RegisterData } from './authService'

const usuariosService = {
  async getAll(): Promise<User[]> {
    const r = await api.get('/usuarios/')
    return r.data
  },

  async getByProyecto(proyectoId: number): Promise<User[]> {
    const r = await api.get(`/usuarios/proyecto/${proyectoId}`)
    return r.data
  },

  async create(data: RegisterData): Promise<User> {
    const r = await api.post('/usuarios/', data)
    return r.data
  },

  async update(id: number, data: Partial<RegisterData>): Promise<User> {
    const r = await api.put(`/usuarios/${id}`, data)
    return r.data
  },

  async delete(id: number): Promise<void> {
    await api.delete(`/usuarios/${id}`)
  },
}

export default usuariosService
