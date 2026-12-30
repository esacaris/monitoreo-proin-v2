import { useState, useEffect } from 'react'
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, Grid, InputLabel, MenuItem,
  Paper, Select, Step, StepLabel, Stepper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { Add as AddIcon, ShoppingCart as CartIcon } from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { mensajeError } from '../services/errores'

interface SolicitudCompra {
  id: number
  descripcion: string
  tipo: string
  costo_referencial?: number
  costo_total?: number
  etapa_actual: string
  estado: string
  created_at: string
  seguimientos?: SeguimientoCompra[]
}

interface SeguimientoCompra {
  id: number; oficina: string; orden: number; estado: string
  fecha_ingreso?: string; responsable?: string; observaciones?: string
}

const FLUJO_BIENES = [
  'emision_oficio', 'igi', 'vicerrectorado', 'dga', 'abastecimiento',
  'presupuesto', 'planificacion', 'estudio_mercado', 'emision_orden',
  'recepcion_almacen', 'conformidad',
]
const FLUJO_SERVICIOS = [
  'emision_oficio', 'igi', 'vicerrectorado', 'dga', 'abastecimiento',
  'presupuesto', 'planificacion', 'estudio_mercado', 'emision_orden',
  'informe_culminacion', 'conformidad',
]

const ETAPA_LABELS: Record<string, string> = {
  emision_oficio: 'Emisión Oficio', igi: 'DIGIN', vicerrectorado: 'Vicerrectorado',
  dga: 'DGA', abastecimiento: 'Abastecimiento', presupuesto: 'Presupuesto',
  planificacion: 'Planificación', estudio_mercado: 'Estudio Mercado',
  emision_orden: 'Emisión Orden', recepcion_almacen: 'Recepción Almacén',
  informe_culminacion: 'Informe Culminación', conformidad: 'Conformidad',
}

const ESTADO_SOLICITUD: Record<string, 'default' | 'warning' | 'success' | 'error'> = {
  en_tramite: 'warning', aprobada: 'success', rechazada: 'error',
  completada: 'success', cancelada: 'default',
}

const today = () => new Date().toISOString().slice(0, 10)

export default function Compras() {
  const { proyectoId, isMonitor, isIP, isAsistenteAdmin } = useAuth()
  const canCreate = isMonitor || isIP || isAsistenteAdmin
  const [compras, setCompras] = useState<SolicitudCompra[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [createDialog, setCreateDialog] = useState(false)
  const [detailDialog, setDetailDialog] = useState<SolicitudCompra | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    descripcion: '', tipo: 'bien',
    costo_referencial: '', costo_total: '',
    clasificador: '', cantidad: '', unidad_medida: '',
    numero_oficio: '', observaciones: '',
    fecha_solicitud: today(),
  })

  const load = () => {
    if (!proyectoId) return
    setLoading(true)
    api.get(`/compras/proyecto/${proyectoId}`)
      .then(r => setCompras(r.data))
      .catch(() => setError('Error al cargar las solicitudes.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [proyectoId])

  const handleCreate = async () => {
    if (!proyectoId) return
    setSaving(true)
    try {
      await api.post('/compras/', {
        ...form,
        proyecto_id: proyectoId,
        costo_referencial: form.costo_referencial ? Number(form.costo_referencial) : undefined,
        costo_total: form.costo_total ? Number(form.costo_total) : undefined,
        cantidad: form.cantidad ? Number(form.cantidad) : undefined,
      })
      setSuccess('Solicitud creada correctamente.')
      setCreateDialog(false)
      setForm({ descripcion: '', tipo: 'bien', costo_referencial: '', costo_total: '', clasificador: '', cantidad: '', unidad_medida: '', numero_oficio: '', observaciones: '', fecha_solicitud: today() })
      load()
    } catch {
      setError('Error al crear la solicitud. Revise los campos.')
    } finally {
      setSaving(false)
    }
  }

  const openDetail = async (c: SolicitudCompra) => {
    try {
      const r = await api.get(`/compras/${c.id}`)
      setDetailDialog(r.data)
    } catch {
      setDetailDialog(c)
    }
  }

  const resolverEtapa = async (estado: 'aprobado' | 'rechazado') => {
    if (!detailDialog) return
    if (estado === 'rechazado' && !confirm('¿Rechazar el trámite? Quedará cerrado.')) return
    try {
      const r = await api.put(`/compras/${detailDialog.id}/etapa/${detailDialog.etapa_actual}`, { estado })
      setDetailDialog(r.data)
      load()
    } catch (e) {
      setDetailDialog(null)
      setError(mensajeError(e))
    }
  }

  const flujo = detailDialog?.tipo === 'bien' ? FLUJO_BIENES : FLUJO_SERVICIOS
  const etapaIdx = detailDialog ? flujo.indexOf(detailDialog.etapa_actual) : -1

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight="bold">Compras y Servicios</Typography>
        {canCreate && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateDialog(true)}>
            Nueva Solicitud
          </Button>
        )}
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {loading ? (
        <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
      ) : compras.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center' }}>
          <CartIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
          <Typography color="text.secondary">No hay solicitudes de compra/servicio.</Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 'bold', bgcolor: 'grey.50' } }}>
                <TableCell>Descripción</TableCell>
                <TableCell>Tipo</TableCell>
                <TableCell>Costo Ref.</TableCell>
                <TableCell>Etapa Actual</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Fecha</TableCell>
                <TableCell></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {compras.map((c) => (
                <TableRow key={c.id} hover>
                  <TableCell>{c.descripcion}</TableCell>
                  <TableCell>
                    <Chip label={c.tipo === 'bien' ? 'Bien' : 'Servicio'} size="small"
                      color={c.tipo === 'bien' ? 'info' : 'secondary'} />
                  </TableCell>
                  <TableCell>{c.costo_referencial ? `S/ ${c.costo_referencial.toLocaleString('es-PE')}` : '—'}</TableCell>
                  <TableCell>{ETAPA_LABELS[c.etapa_actual] ?? c.etapa_actual ?? '—'}</TableCell>
                  <TableCell>
                    <Chip label={c.estado} size="small" color={ESTADO_SOLICITUD[c.estado] ?? 'default'} />
                  </TableCell>
                  <TableCell>{new Date(c.created_at).toLocaleDateString('es-PE')}</TableCell>
                  <TableCell>
                    <Button size="small" onClick={() => openDetail(c)}>Ver flujo</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Crear solicitud */}
      <Dialog open={createDialog} onClose={() => setCreateDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Nueva Solicitud de Compra / Servicio</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Descripción" required value={form.descripcion}
                onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Tipo</InputLabel>
                <Select value={form.tipo} onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))} label="Tipo">
                  <MenuItem value="bien">Bien</MenuItem>
                  <MenuItem value="servicio">Servicio</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Fecha Solicitud" type="date"
                InputLabelProps={{ shrink: true }} value={form.fecha_solicitud}
                onChange={e => setForm(f => ({ ...f, fecha_solicitud: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField fullWidth size="small" label="Costo Referencial (S/)" type="number"
                value={form.costo_referencial}
                onChange={e => setForm(f => ({ ...f, costo_referencial: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField fullWidth size="small" label="Costo Total (S/)" type="number"
                value={form.costo_total}
                onChange={e => setForm(f => ({ ...f, costo_total: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField fullWidth size="small" label="Cantidad" type="number"
                value={form.cantidad}
                onChange={e => setForm(f => ({ ...f, cantidad: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField fullWidth size="small" label="Unidad Medida" value={form.unidad_medida}
                onChange={e => setForm(f => ({ ...f, unidad_medida: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Clasificador Presupuestal" value={form.clasificador}
                onChange={e => setForm(f => ({ ...f, clasificador: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="N° Oficio (si ya tiene)" value={form.numero_oficio}
                onChange={e => setForm(f => ({ ...f, numero_oficio: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Observaciones" multiline rows={2}
                value={form.observaciones}
                onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialog(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreate} disabled={saving || !form.descripcion}>
            {saving ? 'Guardando...' : 'Crear Solicitud'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Detalle / flujo */}
      <Dialog open={!!detailDialog} onClose={() => setDetailDialog(null)} maxWidth="md" fullWidth>
        <DialogTitle>
          Flujo de {detailDialog?.tipo === 'bien' ? 'Adquisición' : 'Contratación de Servicio'}
        </DialogTitle>
        <DialogContent>
          {detailDialog && (
            <>
              <Typography variant="body2" color="text.secondary" mb={1}>{detailDialog.descripcion}</Typography>
              {detailDialog.costo_referencial && (
                <Typography variant="body2" mb={3}>
                  Costo referencial: <strong>S/ {detailDialog.costo_referencial.toLocaleString('es-PE')}</strong>
                </Typography>
              )}
              <Stepper activeStep={etapaIdx} alternativeLabel>
                {flujo.map((etapa) => (
                  <Step key={etapa}>
                    <StepLabel>{ETAPA_LABELS[etapa]}</StepLabel>
                  </Step>
                ))}
              </Stepper>
              {detailDialog.seguimientos && detailDialog.seguimientos.length > 0 && (
                <Box mt={3}>
                  <Typography variant="subtitle2" gutterBottom>Seguimiento por etapa</Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Oficina</TableCell>
                          <TableCell>Estado</TableCell>
                          <TableCell>Fecha Ingreso</TableCell>
                          <TableCell>Responsable</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {detailDialog.seguimientos.map(s => (
                          <TableRow key={s.id}>
                            <TableCell>{ETAPA_LABELS[s.oficina] ?? s.oficina}</TableCell>
                            <TableCell>
                              <Chip label={s.estado} size="small"
                                color={s.estado === 'aprobado' ? 'success' : s.estado === 'en_revision' ? 'warning' : 'default'} />
                            </TableCell>
                            <TableCell>{s.fecha_ingreso ? new Date(s.fecha_ingreso).toLocaleDateString('es-PE') : '—'}</TableCell>
                            <TableCell>{s.responsable || '—'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailDialog(null)}>Cerrar</Button>
          {canCreate && detailDialog?.estado === 'en_tramite' && (
            <>
              <Button color="error" onClick={() => resolverEtapa('rechazado')}>Rechazar trámite</Button>
              <Button variant="contained" onClick={() => resolverEtapa('aprobado')}>
                Aprobar etapa: {ETAPA_LABELS[detailDialog.etapa_actual]}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  )
}
