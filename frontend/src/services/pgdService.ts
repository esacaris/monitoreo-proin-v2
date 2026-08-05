import api from './api'

export interface PGDData {
  id?: number
  proyecto_id: number
  version?: string
  descripcion_datos?: string
  formatos_software?: string
  reutilizacion_datos?: string
  metodologia_recoleccion?: string
  estructura_nomenclatura?: string
  control_versiones?: string
  aseguramiento_calidad?: string
  documentacion_asociada?: string
  consideraciones_eticas?: string
  propiedad_intelectual?: string
  almacenamiento_proteccion?: string
  riesgos_seguridad?: string
  seleccion_preservacion?: string
  restricciones_compartir?: string
  tiempo_uso_exclusivo?: string
  responsables_datos?: string
  responsable_implementacion?: string
  recursos_necesarios?: string
  estado?: string
  created_at?: string
  updated_at?: string
  conjuntos_datos?: ConjuntoDatos[]
}

export interface ConjuntoDatos {
  id?: number
  pgd_id?: number
  proyecto_id: number
  tipo_coar?: string
  tipo_coar_url?: string
  descripcion?: string
  formato?: string
  software?: string
  volumen_estimado?: string
  tecnica_caracterizacion?: string
  ubicacion_nextcloud?: string
  doi?: string
  licencia?: string
  created_at?: string
}

const pgdService = {
  async getPGD(proyectoId: number): Promise<PGDData | null> {
    try {
      const r = await api.get(`/pgd/${proyectoId}`)
      return r.data
    } catch (e: any) {
      if (e.response?.status === 404) return null
      throw e
    }
  },

  async createPGD(data: PGDData): Promise<PGDData> {
    const r = await api.post('/pgd/', data)
    return r.data
  },

  async updatePGD(id: number, data: Partial<PGDData>): Promise<PGDData> {
    const r = await api.put(`/pgd/${id}`, data)
    return r.data
  },

  exportPDFUrl(id: number): string {
    return `/api/v1/pgd/${id}/exportar-pdf`
  },

  async addConjuntoDatos(pgdId: number, data: ConjuntoDatos): Promise<ConjuntoDatos> {
    const r = await api.post(`/pgd/${pgdId}/conjuntos-datos`, data)
    return r.data
  },

  async getConjuntosDatos(pgdId: number): Promise<ConjuntoDatos[]> {
    const r = await api.get(`/pgd/${pgdId}/conjuntos-datos`)
    return r.data
  },
}

export default pgdService
