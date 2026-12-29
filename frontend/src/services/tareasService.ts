import api from './api'

export interface TareaDiaria {
  id: number
  proyecto_id: number
  asignado_por_id: number
  asignado_a_id: number
  fecha: string
  descripcion: string
  objetivo_relacionado?: string
  prioridad: string
  estado: string
  hora_limite?: string
  cumplida: boolean
  fecha_cumplimiento?: string
  comentario_cumplimiento?: string
  evidencia_nextcloud_path?: string
  evidencia_nombre?: string
  revisada: boolean
  aprobada?: boolean
  comentario_revision?: string
  created_at: string
}

export interface TareaCreate {
  proyecto_id: number
  asignado_a_id: number
  fecha: string
  descripcion: string
  objetivo_relacionado?: string
  prioridad?: string
  hora_limite?: string
}

export interface TareaResumen {
  total: number
  completadas: number
  no_cumplidas: number
  pendientes: number
  porcentaje_cumplimiento: number
}

const tareasService = {
  async getTareasByFecha(fecha: string): Promise<TareaDiaria[]> {
    const r = await api.get(`/tareas/fecha/${fecha}`)
    return r.data
  },

  async getMisTareas(fecha?: string): Promise<TareaDiaria[]> {
    const params = fecha ? { fecha } : {}
    const r = await api.get('/tareas/mis-tareas', { params })
    return r.data
  },

  async getTareasEquipoHoy(proyectoId: number, fecha?: string): Promise<TareaDiaria[]> {
    const r = await api.get(`/tareas/equipo/${proyectoId}/hoy`, { params: fecha ? { fecha } : {} })
    return r.data
  },

  async createTarea(data: TareaCreate): Promise<TareaDiaria> {
    const r = await api.post('/tareas/', data)
    return r.data
  },

  async cumplirTarea(id: number, cumplida: boolean, comentario?: string, file?: File): Promise<{ aviso?: string }> {
    const formData = new FormData()
    formData.append('cumplida', String(cumplida))
    if (comentario) formData.append('comentario', comentario)
    if (file) formData.append('evidencia', file)
    const r = await api.put(`/tareas/${id}/cumplir`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return r.data
  },

  async revisarTarea(id: number, aprobada: boolean, comentario?: string): Promise<TareaDiaria> {
    const r = await api.put(`/tareas/${id}/revisar`, { aprobada, comentario })
    return r.data
  },

  async getResumen(proyectoId: number, fecha?: string): Promise<TareaResumen> {
    const params = fecha ? { fecha } : {}
    const r = await api.get(`/tareas/resumen/${proyectoId}`, { params })
    return r.data
  },

  async deleteTarea(id: number): Promise<void> {
    await api.delete(`/tareas/${id}`)
  },
}

export default tareasService
