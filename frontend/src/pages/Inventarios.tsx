import { useState, useEffect } from 'react'
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Grid, Paper, Tab, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Tabs, TextField,
  Typography, FormControl, InputLabel, Select, MenuItem,
} from '@mui/material'
import { Add as AddIcon, Inventory as InvIcon } from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

interface Material {
  id: number; nombre: string; descripcion?: string; cantidad: number
  unidad: string; estado: string; ubicacion?: string; created_at: string
}

interface Insumo {
  id: number; nombre: string; descripcion?: string; cantidad_inicial: number
  cantidad_actual: number; unidad: string; created_at: string
}

const ESTADO_OPTS = ['disponible', 'en_uso', 'en_mantenimiento', 'dado_de_baja', 'agotado']
const UNIDAD_OPTS = ['unidades', 'kg', 'g', 'mg', 'L', 'mL', 'µL', 'piezas', 'cajas', 'frascos']

export default function Inventarios() {
  const { proyectoId, isMonitor, isIP, isAsistenteAdmin } = useAuth()
  const canCreate = isMonitor || isIP || isAsistenteAdmin
  const [tab, setTab] = useState(0)
  const [materiales, setMateriales] = useState<Material[]>([])
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [dialog, setDialog] = useState(false)
  const [saving, setSaving] = useState(false)
  const [matForm, setMatForm] = useState({ nombre: '', descripcion: '', cantidad: '', unidad: 'unidades', estado: 'disponible', ubicacion: '' })
  const [insForm, setInsForm] = useState({ nombre: '', descripcion: '', cantidad_inicial: '', unidad: 'unidades' })

  const loadMateriales = () => {
    if (!proyectoId) return
    api.get(`/inventarios/materiales/${proyectoId}`).then(r => setMateriales(r.data)).catch(() => {})
  }
  const loadInsumos = () => {
    if (!proyectoId) return
    api.get(`/inventarios/insumos/${proyectoId}`).then(r => setInsumos(r.data)).catch(() => {})
  }

  useEffect(() => {
    if (!proyectoId) return
    setLoading(true)
    Promise.all([
      api.get(`/inventarios/materiales/${proyectoId}`),
      api.get(`/inventarios/insumos/${proyectoId}`),
    ]).then(([m, i]) => {
      setMateriales(m.data)
      setInsumos(i.data)
    }).catch(() => setError('Error al cargar inventarios.'))
    .finally(() => setLoading(false))
  }, [proyectoId])

  const handleCreate = async () => {
    if (!proyectoId) return
    setSaving(true)
    try {
      if (tab === 0) {
        await api.post('/inventarios/materiales', {
          ...matForm, proyecto_id: proyectoId, cantidad: Number(matForm.cantidad),
        })
        loadMateriales()
      } else {
        await api.post('/inventarios/insumos', {
          ...insForm, proyecto_id: proyectoId, cantidad_inicial: Number(insForm.cantidad_inicial),
          cantidad_actual: Number(insForm.cantidad_inicial),
        })
        loadInsumos()
      }
      setSuccess('Registro creado correctamente.')
      setDialog(false)
      setMatForm({ nombre: '', descripcion: '', cantidad: '', unidad: 'unidades', estado: 'disponible', ubicacion: '' })
      setInsForm({ nombre: '', descripcion: '', cantidad_inicial: '', unidad: 'unidades' })
    } catch {
      setError('Error al crear el registro.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight="bold">Inventarios</Typography>
        {canCreate && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog(true)}>
            {tab === 0 ? 'Agregar Material' : 'Agregar Insumo'}
          </Button>
        )}
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Paper sx={{ mb: 3 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Materiales y Equipos" />
          <Tab label="Insumos de Laboratorio" />
        </Tabs>
      </Paper>

      {loading ? (
        <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
      ) : tab === 0 ? (
        materiales.length === 0 ? (
          <Paper sx={{ p: 6, textAlign: 'center' }}>
            <InvIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
            <Typography color="text.secondary">Sin materiales registrados.</Typography>
          </Paper>
        ) : (
          <TableContainer component={Paper}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ '& th': { fontWeight: 'bold', bgcolor: 'grey.50' } }}>
                  <TableCell>Nombre</TableCell>
                  <TableCell>Descripción</TableCell>
                  <TableCell>Cantidad</TableCell>
                  <TableCell>Unidad</TableCell>
                  <TableCell>Ubicación</TableCell>
                  <TableCell>Estado</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {materiales.map((m) => (
                  <TableRow key={m.id} hover>
                    <TableCell>{m.nombre}</TableCell>
                    <TableCell>{m.descripcion || '—'}</TableCell>
                    <TableCell>{m.cantidad}</TableCell>
                    <TableCell>{m.unidad}</TableCell>
                    <TableCell>{m.ubicacion || '—'}</TableCell>
                    <TableCell>
                      <Chip label={m.estado} size="small"
                        color={m.estado === 'disponible' ? 'success' : m.estado === 'dado_de_baja' ? 'error' : 'default'} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )
      ) : (
        insumos.length === 0 ? (
          <Paper sx={{ p: 6, textAlign: 'center' }}>
            <InvIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
            <Typography color="text.secondary">Sin insumos registrados.</Typography>
          </Paper>
        ) : (
          <TableContainer component={Paper}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ '& th': { fontWeight: 'bold', bgcolor: 'grey.50' } }}>
                  <TableCell>Nombre</TableCell>
                  <TableCell>Descripción</TableCell>
                  <TableCell>Cantidad Inicial</TableCell>
                  <TableCell>Cantidad Actual</TableCell>
                  <TableCell>Unidad</TableCell>
                  <TableCell>Stock</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {insumos.map((ins) => {
                  const pct = Math.round((ins.cantidad_actual / ins.cantidad_inicial) * 100)
                  return (
                    <TableRow key={ins.id} hover>
                      <TableCell>{ins.nombre}</TableCell>
                      <TableCell>{ins.descripcion || '—'}</TableCell>
                      <TableCell>{ins.cantidad_inicial}</TableCell>
                      <TableCell>{ins.cantidad_actual}</TableCell>
                      <TableCell>{ins.unidad}</TableCell>
                      <TableCell>
                        <Chip
                          label={`${pct}%`} size="small"
                          color={pct > 50 ? 'success' : pct > 20 ? 'warning' : 'error'}
                        />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )
      )}

      <Dialog open={dialog} onClose={() => setDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{tab === 0 ? 'Agregar Material / Equipo' : 'Agregar Insumo'}</DialogTitle>
        <DialogContent>
          {tab === 0 ? (
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid item xs={12}>
                <TextField fullWidth size="small" label="Nombre" required value={matForm.nombre}
                  onChange={e => setMatForm(f => ({ ...f, nombre: e.target.value }))} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth size="small" label="Descripción" value={matForm.descripcion}
                  onChange={e => setMatForm(f => ({ ...f, descripcion: e.target.value }))} />
              </Grid>
              <Grid item xs={6}>
                <TextField fullWidth size="small" label="Cantidad" type="number" value={matForm.cantidad}
                  onChange={e => setMatForm(f => ({ ...f, cantidad: e.target.value }))} />
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Unidad</InputLabel>
                  <Select value={matForm.unidad} label="Unidad"
                    onChange={e => setMatForm(f => ({ ...f, unidad: e.target.value }))}>
                    {UNIDAD_OPTS.map(u => <MenuItem key={u} value={u}>{u}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Estado</InputLabel>
                  <Select value={matForm.estado} label="Estado"
                    onChange={e => setMatForm(f => ({ ...f, estado: e.target.value }))}>
                    {ESTADO_OPTS.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <TextField fullWidth size="small" label="Ubicación" value={matForm.ubicacion}
                  onChange={e => setMatForm(f => ({ ...f, ubicacion: e.target.value }))} />
              </Grid>
            </Grid>
          ) : (
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid item xs={12}>
                <TextField fullWidth size="small" label="Nombre" required value={insForm.nombre}
                  onChange={e => setInsForm(f => ({ ...f, nombre: e.target.value }))} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth size="small" label="Descripción" value={insForm.descripcion}
                  onChange={e => setInsForm(f => ({ ...f, descripcion: e.target.value }))} />
              </Grid>
              <Grid item xs={6}>
                <TextField fullWidth size="small" label="Cantidad Inicial" type="number" value={insForm.cantidad_inicial}
                  onChange={e => setInsForm(f => ({ ...f, cantidad_inicial: e.target.value }))} />
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Unidad</InputLabel>
                  <Select value={insForm.unidad} label="Unidad"
                    onChange={e => setInsForm(f => ({ ...f, unidad: e.target.value }))}>
                    {UNIDAD_OPTS.map(u => <MenuItem key={u} value={u}>{u}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreate} disabled={saving}>
            {saving ? 'Guardando...' : 'Guardar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
