import { useState, useEffect } from 'react'
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, Grid, InputLabel, MenuItem,
  Paper, Select, Step, StepLabel, Stepper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Typography, Tooltip,
} from '@mui/material'
import { Add as AddIcon, ShoppingCart as CartIcon } from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

interface SolicitudCompra {
  id: number
  descripcion: string
  tipo: string
  monto_estimado?: number
  etapa_actual: string
  proveedor?: string
  created_at: string
  seguimientos?: SeguimientoCompra[]
}

interface SeguimientoCompra {
  id: number
  oficina: string
  orden: number
  estado: string
  fecha_inicio?: string
  fecha_fin?: string
  observaciones?: string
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
  emision_oficio: 'Emisión Oficio', igi: 'IGI', vicerrectorado: 'Vicerrectorado',
  dga: 'DGA', abastecimiento: 'Abastecimiento', presupuesto: 'Presupuesto',
  planificacion: 'Planificación', estudio_mercado: 'Estudio de Mercado',
  emision_orden: 'Emisión de Orden', recepcion_almacen: 'Recepción Almacén',
  informe_culminacion: 'Informe Culminación', conformidad: 'Conformidad',
}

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
  const [form, setForm] = useState({ descripcion: '', tipo: 'bien', monto_estimado: '', proveedor: '' })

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
        monto_estimado: form.monto_estimado ? Number(form.monto_estimado) : undefined,
      })
      setSuccess('Solicitud creada correctamente.')
      setCreateDialog(false)
      setForm({ descripcion: '', tipo: 'bien', monto_estimado: '', proveedor: '' })
      load()
    } catch {
      setError('Error al crear la solicitud.')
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
                <TableCell>Monto Est.</TableCell>
                <TableCell>Proveedor</TableCell>
                <TableCell>Etapa Actual</TableCell>
                <TableCell>Fecha</TableCell>
                <TableCell>Ver</TableCell>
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
                  <TableCell>{c.monto_estimado ? `S/ ${c.monto_estimado.toLocaleString('es-PE')}` : '—'}</TableCell>
                  <TableCell>{c.proveedor || '—'}</TableCell>
                  <TableCell>
                    <Chip label={ETAPA_LABELS[c.etapa_actual] ?? c.etapa_actual} size="small"
                      color={c.etapa_actual === 'conformidad' ? 'success' : 'default'} />
                  </TableCell>
                  <TableCell>{new Date(c.created_at).toLocaleDateString('es-PE')}</TableCell>
                  <TableCell>
                    <Button size="small" onClick={() => openDetail(c)}>Flujo</Button>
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
              <TextField fullWidth size="small" label="Descripción" value={form.descripcion}
                onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} required />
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
              <TextField fullWidth size="small" label="Monto Estimado (S/)" type="number"
                value={form.monto_estimado} onChange={e => setForm(f => ({ ...f, monto_estimado: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Proveedor (opcional)" value={form.proveedor}
                onChange={e => setForm(f => ({ ...f, proveedor: e.target.value }))} />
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
        <DialogTitle>Flujo de {detailDialog?.tipo === 'bien' ? 'Adquisición' : 'Contratación'}</DialogTitle>
        <DialogContent>
          {detailDialog && (
            <>
              <Typography variant="body2" color="text.secondary" mb={3}>{detailDialog.descripcion}</Typography>
              <Stepper activeStep={etapaIdx} alternativeLabel>
                {flujo.map((etapa) => (
                  <Step key={etapa}>
                    <StepLabel>{ETAPA_LABELS[etapa]}</StepLabel>
                  </Step>
                ))}
              </Stepper>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailDialog(null)}>Cerrar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
