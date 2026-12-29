import api from './api'

export interface OrdenServicio {
  id: number
  proyecto_id: number
  asistente_id: number
  numero_orden?: string
  siaf?: string
  descripcion: string
  tipo_asistente: string
  fecha_inicio: string
  duracion_dias: number
  estado: string
  conformidad_ip?: boolean
  fecha_conformidad?: string
  comentario_ip?: string
  revisado_por_id?: number
  doc_informe_path?: string
  doc_data_bruta_path?: string
  doc_original_path?: string
  doc_nombre?: string
  observaciones?: string
  created_at: string
  updated_at?: string
  // Calculados
  fecha_fin?: string
  dias_restantes?: number
  alerta?: 'vencido' | 'critico' | 'nuevo_servicio' | 'proximo' | null
}

export interface OrdenCreate {
  proyecto_id: number
  asistente_id: number
  numero_orden?: string
  siaf?: string
  descripcion: string
  tipo_asistente: string
  fecha_inicio: string
  duracion_dias?: number
  observaciones?: string
}

const ordenesService = {
  async getByProyecto(proyectoId: number, tipoAsistente?: string, estado?: string): Promise<OrdenServicio[]> {
    const params: any = {}
    if (tipoAsistente) params.tipo_asistente = tipoAsistente
    if (estado) params.estado = estado
    const r = await api.get(`/ordenes/proyecto/${proyectoId}`, { params })
    return r.data
  },

  async getMisOrdenes(): Promise<OrdenServicio[]> {
    const r = await api.get('/ordenes/mis-ordenes')
    return r.data
  },

  async getAlertas(proyectoId: number): Promise<OrdenServicio[]> {
    const r = await api.get(`/ordenes/alertas/${proyectoId}`)
    return r.data
  },

  async create(data: OrdenCreate): Promise<OrdenServicio> {
    const r = await api.post('/ordenes/', data)
    return r.data
  },

  async update(id: number, data: Partial<OrdenCreate & { estado: string }>): Promise<OrdenServicio> {
    const r = await api.put(`/ordenes/${id}`, data)
    return r.data
  },

  async darConformidad(id: number, aprobada: boolean, comentario?: string): Promise<OrdenServicio> {
    const r = await api.put(`/ordenes/${id}/conformidad`, { aprobada, comentario })
    return r.data
  },

  async subirDocumento(id: number, tipoDoc: string, file: File): Promise<OrdenServicio> {
    const fd = new FormData()
    fd.append('tipo_doc', tipoDoc)
    fd.append('file', file)
    const r = await api.put(`/ordenes/${id}/subir-documento`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return r.data
  },

  async renovar(id: number): Promise<OrdenServicio> {
    const r = await api.post(`/ordenes/${id}/renovar`)
    return r.data
  },

  async suspender(id: number): Promise<OrdenServicio> {
    const r = await api.put(`/ordenes/${id}/suspender`)
    return r.data
  },

  async delete(id: number): Promise<void> {
    await api.delete(`/ordenes/${id}`)
  },
}

export default ordenesService
