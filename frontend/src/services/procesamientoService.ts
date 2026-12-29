import api from './api'

export interface UVVisResult {
  bandgap_ev: number
  transition: string
  r_squared: number
  tauc_plot_base64: string
}

export interface XRDResult {
  n_peaks: number
  scherrer_nm?: number | null
  williamson_hall?: {
    cristallite_size_nm?: number
    microstrain?: number
    wh_plot_base64?: string
    error?: string
  }
  xrd_plot_base64: string
  xy_file_base64?: string
  nextcloud_path?: string
}

export interface ElectroResult {
  [key: string]: any
}

const procesamientoService = {
  async processUVVis(
    proyectoId: number,
    file: File,
    transitionType: 'direct' | 'indirect' = 'direct'
  ): Promise<UVVisResult> {
    const fd = new FormData()
    fd.append('proyecto_id', String(proyectoId))
    fd.append('file', file)
    fd.append('transition', transitionType)
    const r = await api.post('/procesamiento/uv-vis/bandgap', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return r.data
  },

  async processXRD(
    proyectoId: number,
    file: File,
    wavelength: number = 0.154056,
    doWH: boolean = false
  ): Promise<XRDResult> {
    const fd = new FormData()
    fd.append('proyecto_id', String(proyectoId))
    fd.append('file', file)
    fd.append('wavelength_nm', String(wavelength))
    fd.append('do_williamson_hall', String(doWH))
    const r = await api.post('/procesamiento/xrd/convertir', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return r.data
  },

  async processLSV(proyectoId: number, file: File, areaEletrodo: number = 1.0): Promise<ElectroResult> {
    const fd = new FormData()
    fd.append('proyecto_id', String(proyectoId))
    fd.append('file', file)
    fd.append('area_cm2', String(areaEletrodo))
    const r = await api.post('/procesamiento/electroquimica/lsv', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return r.data
  },

  async processCV(proyectoId: number, file: File, scanRate: number): Promise<ElectroResult> {
    const fd = new FormData()
    fd.append('proyecto_id', String(proyectoId))
    fd.append('file', file)
    fd.append('scan_rate_mV_s', String(scanRate))
    const r = await api.post('/procesamiento/electroquimica/cv', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return r.data
  },

  async processEIS(proyectoId: number, file: File): Promise<ElectroResult> {
    const fd = new FormData()
    fd.append('proyecto_id', String(proyectoId))
    fd.append('file', file)
    const r = await api.post('/procesamiento/electroquimica/eis', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return r.data
  },

  async processTafel(proyectoId: number, file: File): Promise<ElectroResult> {
    const fd = new FormData()
    fd.append('proyecto_id', String(proyectoId))
    fd.append('file', file)
    const r = await api.post('/procesamiento/electroquimica/tafel', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return r.data
  },

  async getHistorial(proyectoId: number): Promise<any[]> {
    const r = await api.get(`/procesamiento/historial/${proyectoId}`)
    return r.data
  },
}

export default procesamientoService
