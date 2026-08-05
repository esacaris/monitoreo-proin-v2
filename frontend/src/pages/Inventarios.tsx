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

interface InventarioItem {
  id: number; descripcion: string; tipo?: string; marca?: string
  cantidad: number; evaluacion?: string; observaciones?: string
  responsable?: string; numero_registro?: string; created_at: string
}

const EVALUACION_OPTS = ['C', 'NC']

const today = () => new Date().toISOString().slice(0, 10)

export default function Inventarios() {
  const { proyectoId, isMonitor, isIP, isAsistenteAdmin } = useAuth()
  const canCreate = isMonitor || isIP || isAsistenteAdmin
  const [tab, setTab] = useState(0)
  const [materiales, setMateriales] = useState<InventarioItem[]>([])
  const [insumos, setInsumos] = useState<InventarioItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [dialog, setDialog] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    descripcion: '', tipo: '', marca: '', cantidad: '',
    evaluacion: 'C', observaciones: '', responsable: '',
    numero_registro: '', fecha_ingreso: today(),
  })

  const loadAll = () => {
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
  }

  useEffect(() => { loadAll() }, [proyectoId])

  const handleCreate = async () => {
    if (!proyectoId) return
    setSaving(true)
    const endpoint = tab === 0 ? '/inventarios/materiales' : '/inventarios/insumos'
    try {
      await api.post(endpoint, {
        ...form,
        proyecto_id: proyectoId,
        cantidad: Number(form.cantidad),
        tipo: tab === 0 ? (form.tipo || 'material') : (form.tipo || 'insumo'),
      })
      setSuccess('Registro creado correctamente.')
      setDialog(false)
      setForm({ descripcion: '', tipo: '', marca: '', cantidad: '', evaluacion: 'C', observaciones: '', responsable: '', numero_registro: '', fecha_ingreso: today() })
      loadAll()
    } catch {
      setError('Error al crear el registro.')
    } finally {
      setSaving(false)
    }
  }

  const items = tab === 0 ? materiales : insumos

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
          <Tab label={`Materiales y Equipos (${materiales.length})`} />
          <Tab label={`Insumos de Laboratorio (${insumos.length})`} />
        </Tabs>
      </Paper>

      {loading ? (
        <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
      ) : items.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center' }}>
          <InvIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
          <Typography color="text.secondary">
            {tab === 0 ? 'Sin materiales/equipos registrados.' : 'Sin insumos registrados.'}
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 'bold', bgcolor: 'grey.50' } }}>
                <TableCell>N° Reg.</TableCell>
                <TableCell>Descripción</TableCell>
                <TableCell>Tipo / Marca</TableCell>
                <TableCell>Cantidad</TableCell>
                <TableCell>Evaluación</TableCell>
                <TableCell>Responsable</TableCell>
                <TableCell>Observaciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id} hover>
                  <TableCell>{item.numero_registro || '—'}</TableCell>
                  <TableCell>{item.descripcion}</TableCell>
                  <TableCell>
                    <Typography variant="body2">{item.tipo || '—'}</Typography>
                    {item.marca && <Typography variant="caption" color="text.secondary">{item.marca}</Typography>}
                  </TableCell>
                  <TableCell>{item.cantidad}</TableCell>
                  <TableCell>
                    <Chip
                      label={item.evaluacion || '—'} size="small"
                      color={item.evaluacion === 'C' ? 'success' : item.evaluacion === 'NC' ? 'error' : 'default'}
                    />
                  </TableCell>
                  <TableCell>{item.responsable || '—'}</TableCell>
                  <TableCell sx={{ maxWidth: 200 }}>
                    <Typography variant="caption" noWrap>{item.observaciones || '—'}</Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={dialog} onClose={() => setDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{tab === 0 ? 'Agregar Material / Equipo' : 'Agregar Insumo'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="N° Registro" value={form.numero_registro}
                onChange={e => setForm(f => ({ ...f, numero_registro: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Fecha Ingreso" type="date"
                InputLabelProps={{ shrink: true }} value={form.fecha_ingreso}
                onChange={e => setForm(f => ({ ...f, fecha_ingreso: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Descripción" required value={form.descripcion}
                onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label={tab === 0 ? 'Tipo (material/equipo)' : 'Tipo'} value={form.tipo}
                onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Marca" value={form.marca}
                onChange={e => setForm(f => ({ ...f, marca: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <TextField fullWidth size="small" label="Cantidad" type="number" required value={form.cantidad}
                onChange={e => setForm(f => ({ ...f, cantidad: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Evaluación</InputLabel>
                <Select value={form.evaluacion} label="Evaluación"
                  onChange={e => setForm(f => ({ ...f, evaluacion: e.target.value }))}>
                  <MenuItem value="C">C — Conforme</MenuItem>
                  <MenuItem value="NC">NC — No Conforme</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Responsable" value={form.responsable}
                onChange={e => setForm(f => ({ ...f, responsable: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Observaciones" multiline rows={2} value={form.observaciones}
                onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreate}
            disabled={saving || !form.descripcion || !form.cantidad}>
            {saving ? 'Guardando...' : 'Guardar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
