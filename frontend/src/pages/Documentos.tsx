import { useState, useEffect, useRef } from 'react'
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Grid, IconButton, Paper, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
  FormControl, InputLabel, Select, MenuItem, Tooltip,
} from '@mui/material'
import {
  Add as AddIcon, Description as DocIcon, Download as DownloadIcon,
  CloudUpload as UploadIcon,
} from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

interface Documento {
  id: number; titulo: string; tipo: string; descripcion?: string
  numero_documento?: string; autor?: string; archivo_nombre: string
  created_at: string
}

const TIPO_LABELS: Record<string, string> = {
  informe_tecnico: 'Informe técnico', informe_financiero: 'Informe financiero', contrato: 'Contrato',
  resolucion: 'Resolución', acta: 'Acta', oficio: 'Oficio', carta: 'Carta',
  orden_servicio: 'Orden de servicio', orden_compra: 'Orden de compra', otro: 'Otro',
}
const TIPO_OPTS = Object.keys(TIPO_LABELS)

export default function Documentos() {
  const { proyectoId, isMonitor, isIP } = useAuth()
  const [documentos, setDocumentos] = useState<Documento[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [dialog, setDialog] = useState(false)
  const [saving, setSaving] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [form, setForm] = useState({ titulo: '', tipo: 'informe_tecnico', descripcion: '', numero_documento: '', autor: '' })
  const fileRef = useRef<HTMLInputElement>(null)

  const load = () => {
    if (!proyectoId) return
    setLoading(true)
    api.get(`/documentos/proyecto/${proyectoId}`)
      .then(r => setDocumentos(r.data))
      .catch(() => setError('Error al cargar documentos.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [proyectoId])

  const handleUpload = async () => {
    if (!proyectoId || !file || !form.titulo) return
    setSaving(true)
    const fd = new FormData()
    fd.append('file', file)
    try {
      const params = Object.fromEntries(
        Object.entries({ proyecto_id: proyectoId, ...form }).filter(([, v]) => v !== ''))
      await api.post('/documentos/upload', fd, { params })
      setSuccess('Documento subido correctamente.')
      setDialog(false)
      setFile(null)
      setForm({ titulo: '', tipo: 'informe_tecnico', descripcion: '', numero_documento: '', autor: '' })
      load()
    } catch {
      setError('Error al subir el documento.')
    } finally {
      setSaving(false)
    }
  }

  const handleDownload = async (doc: Documento) => {
    try {
      const r = await api.get(`/documentos/download/${doc.id}`, { responseType: 'blob' })
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      a.href = url
      a.download = doc.archivo_nombre
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      setError('No se pudo descargar el archivo.')
    }
  }

  const handleDelete = async (doc: Documento) => {
    if (!confirm(`¿Eliminar "${doc.titulo}"?`)) return
    try {
      await api.delete(`/documentos/${doc.id}`)
      load()
    } catch {
      setError('No se pudo eliminar el documento.')
    }
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight="bold">Documentos</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog(true)}>
          Subir Documento
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {loading ? (
        <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
      ) : documentos.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center' }}>
          <DocIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
          <Typography color="text.secondary">No hay documentos cargados.</Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 'bold', bgcolor: 'grey.50' } }}>
                <TableCell>Título</TableCell>
                <TableCell>Tipo</TableCell>
                <TableCell>N° Documento</TableCell>
                <TableCell>Autor</TableCell>
                <TableCell>Fecha</TableCell>
                <TableCell>Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {documentos.map((doc) => (
                <TableRow key={doc.id} hover>
                  <TableCell>{doc.titulo}</TableCell>
                  <TableCell>
                    <Chip label={TIPO_LABELS[doc.tipo] ?? doc.tipo} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell>{doc.numero_documento || '—'}</TableCell>
                  <TableCell>{doc.autor || '—'}</TableCell>
                  <TableCell>{new Date(doc.created_at).toLocaleDateString('es-PE')}</TableCell>
                  <TableCell>
                    <Tooltip title="Descargar">
                      <IconButton size="small" onClick={() => handleDownload(doc)}>
                        <DownloadIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {(isMonitor || isIP) && (
                      <Button size="small" color="error" onClick={() => handleDelete(doc)}>Eliminar</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={dialog} onClose={() => setDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Subir Documento</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Título" required value={form.titulo}
                onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Tipo</InputLabel>
                <Select value={form.tipo} label="Tipo"
                  onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}>
                  {TIPO_OPTS.map(t => <MenuItem key={t} value={t}>{TIPO_LABELS[t]}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="N° Documento" value={form.numero_documento}
                onChange={e => setForm(f => ({ ...f, numero_documento: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Autor" value={form.autor}
                onChange={e => setForm(f => ({ ...f, autor: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Descripción" multiline rows={2} value={form.descripcion}
                onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <input ref={fileRef} type="file" hidden onChange={e => setFile(e.target.files?.[0] || null)} />
              <Button
                variant="outlined" startIcon={<UploadIcon />}
                onClick={() => fileRef.current?.click()}
                fullWidth
              >
                {file ? file.name : 'Seleccionar archivo'}
              </Button>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleUpload} disabled={saving || !file || !form.titulo}>
            {saving ? 'Subiendo...' : 'Subir'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
