import { useState, useEffect } from 'react'
import {
  Alert, Box, Button, Card, CardContent, CardHeader, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle, FormControl, Grid,
  InputLabel, MenuItem, Select, Tab, Tabs, TextField, Typography,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
  IconButton, Tooltip, LinearProgress,
} from '@mui/material'
import {
  Add as AddIcon, CheckCircle as ApproveIcon, Cancel as RejectIcon,
  Visibility as ViewIcon, Assignment as InformeIcon,
} from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

interface InformeHito {
  id: number
  hito_id: number
  numero_informe?: string
  periodo_inicio?: string
  periodo_fin?: string
  resumen_cumplimiento_indicadores?: string
  autoanalisis_resultados?: string
  otros_resultados?: string
  problemas_tecnicos?: string
  problemas_admin_fin?: string
  observaciones_supervision?: string
  estado: string
  autor_id?: number
  fecha_envio?: string
  created_at: string
}

interface AvanceTrimestral {
  id: number
  proyecto_id: number
  trimestre: number
  nivel?: string
  actividad?: string
  indicador?: string
  meta_proyecto?: number
  meta_trimestre?: number
  valor_alcanzado?: number
  porcentaje_avance: number
  observaciones?: string
  created_at: string
}

interface Hito {
  id: number
  numero_hito: number
  descripcion: string
  estado: string
}

const ESTADO_COLOR: Record<string, 'default' | 'warning' | 'success' | 'error'> = {
  en_revision: 'warning',
  aprobado: 'success',
  observado: 'error',
}

const NIVEL_OPTS = ['proposito', 'componente', 'actividad']

export default function Informes() {
  const { user, isMonitor, isIP, isAsistenteAdmin, isAsistenteTecnico, proyectoId } = useAuth()
  const [corrigiendo, setCorrigiendo] = useState<number | null>(null)
  const canApprove = isMonitor || isIP
  const canSubmit = isAsistenteAdmin || isAsistenteTecnico || isMonitor || isIP
  const [tab, setTab] = useState(0) // 0=hito, 1=trimestral
  const [informes, setInformes] = useState<InformeHito[]>([])
  const [avances, setAvances] = useState<AvanceTrimestral[]>([])
  const [hitos, setHitos] = useState<Hito[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [viewDialog, setViewDialog] = useState<InformeHito | null>(null)
  const [createHitoDialog, setCreateHitoDialog] = useState(false)
  const [createTrimDialog, setCreateTrimDialog] = useState(false)
  const [selectedHito, setSelectedHito] = useState<number | ''>('')
  const [hitoForm, setHitoForm] = useState({
    numero_informe: '', periodo_inicio: '', periodo_fin: '',
    resumen_cumplimiento_indicadores: '', autoanalisis_resultados: '',
    otros_resultados: '', problemas_tecnicos: '', problemas_admin_fin: '',
    observaciones_supervision: '', fecha_envio: '',
  })
  const [trimForm, setTrimForm] = useState({
    trimestre: 1, nivel: 'actividad', actividad: '', indicador: '',
    meta_proyecto: '', meta_trimestre: '', valor_alcanzado: '', observaciones: '',
  })
  const [saving, setSaving] = useState(false)

  const pid = proyectoId

  const loadHitoInformes = () => {
    if (!pid) return
    setLoading(true)
    api.get(`/hitos/proyecto/${pid}`)
      .then(r => {
        setHitos(r.data)
        const ids: number[] = r.data.map((h: Hito) => h.id)
        return Promise.all(ids.map((hid: number) => api.get(`/informes/hito/${hid}`).then(x => x.data)))
      })
      .then(results => setInformes(results.flat()))
      .catch(() => setError('No se pudieron cargar los informes.'))
      .finally(() => setLoading(false))
  }

  const loadTrimestral = () => {
    if (!pid) return
    setLoading(true)
    api.get(`/informes/trimestral/${pid}`)
      .then(r => setAvances(r.data))
      .catch(() => setError('No se pudieron cargar los avances trimestrales.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (tab === 0) loadHitoInformes()
    else loadTrimestral()
  }, [tab, pid])

  const handleApprove = async (inf: InformeHito, nuevo: 'aprobado' | 'observado') => {
    let observaciones: string | undefined
    if (nuevo === 'observado') {
      observaciones = prompt('Indique qué debe corregirse:') ?? undefined
      if (!observaciones) return
    }
    try {
      await api.put(`/informes/hito/${inf.id}`, { estado: nuevo, observaciones_supervision: observaciones })
      setSuccess(`Informe ${nuevo === 'aprobado' ? 'aprobado' : 'marcado con observaciones'}.`)
      loadHitoInformes()
    } catch {
      setError('Error al actualizar el estado del informe.')
    }
  }

  const handleCreateHito = async () => {
    if (!selectedHito) return
    setSaving(true)
    try {
      const { observaciones_supervision, ...datos } = hitoForm
      const limpio = Object.fromEntries(Object.entries(datos).filter(([, v]) => v !== ''))
      if (corrigiendo) await api.put(`/informes/hito/${corrigiendo}`, limpio)
      else await api.post('/informes/hito', { ...limpio, hito_id: selectedHito })
      setCorrigiendo(null)
      setSuccess('Informe enviado correctamente.')
      setCreateHitoDialog(false)
      setHitoForm({
        numero_informe: '', periodo_inicio: '', periodo_fin: '',
        resumen_cumplimiento_indicadores: '', autoanalisis_resultados: '',
        otros_resultados: '', problemas_tecnicos: '', problemas_admin_fin: '',
        observaciones_supervision: '', fecha_envio: '',
      })
      loadHitoInformes()
    } catch {
      setError('Error al enviar el informe.')
    } finally {
      setSaving(false)
    }
  }

  const handleCreateTrim = async () => {
    if (!pid) return
    setSaving(true)
    try {
      await api.post('/informes/trimestral', {
        ...trimForm,
        proyecto_id: pid,
        meta_proyecto: trimForm.meta_proyecto ? Number(trimForm.meta_proyecto) : undefined,
        meta_trimestre: trimForm.meta_trimestre ? Number(trimForm.meta_trimestre) : undefined,
        valor_alcanzado: trimForm.valor_alcanzado ? Number(trimForm.valor_alcanzado) : undefined,
      })
      setSuccess('Avance trimestral registrado.')
      setCreateTrimDialog(false)
      setTrimForm({ trimestre: 1, nivel: 'actividad', actividad: '', indicador: '', meta_proyecto: '', meta_trimestre: '', valor_alcanzado: '', observaciones: '' })
      loadTrimestral()
    } catch {
      setError('Error al registrar el avance.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight="bold">Informes</Typography>
        {canSubmit && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              if (tab === 1) return setCreateTrimDialog(true)
              setCorrigiendo(null)
              setHitoForm(f => Object.fromEntries(Object.keys(f).map(k => [k, ''])) as typeof f)
              setCreateHitoDialog(true)
            }}
          >
            {tab === 0 ? 'Nuevo Informe de Hito' : 'Registrar Avance Trimestral'}
          </Button>
        )}
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Paper sx={{ mb: 3 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Informes por Hito" />
          <Tab label="Avance Trimestral" />
        </Tabs>
      </Paper>

      {loading && <Box display="flex" justifyContent="center" py={4}><CircularProgress /></Box>}

      {!loading && tab === 0 && (
        <>
          {informes.length === 0 ? (
            <Paper sx={{ p: 6, textAlign: 'center' }}>
              <InformeIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
              <Typography color="text.secondary">No hay informes de hito registrados.</Typography>
            </Paper>
          ) : (
            <TableContainer component={Paper}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 'bold', bgcolor: 'grey.50' } }}>
                    <TableCell>N° Informe</TableCell>
                    <TableCell>Período</TableCell>
                    <TableCell>Hito</TableCell>
                    <TableCell>Fecha Envío</TableCell>
                    <TableCell>Estado</TableCell>
                    <TableCell>Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {informes.map((inf) => {
                    const hito = hitos.find(h => h.id === inf.hito_id)
                    return (
                      <TableRow key={inf.id} hover>
                        <TableCell>{inf.numero_informe || `INF-${inf.id}`}</TableCell>
                        <TableCell>
                          {inf.periodo_inicio && inf.periodo_fin
                            ? `${new Date(inf.periodo_inicio).toLocaleDateString('es-PE')} — ${new Date(inf.periodo_fin).toLocaleDateString('es-PE')}`
                            : '—'}
                        </TableCell>
                        <TableCell>{hito ? `Hito ${hito.numero_hito}: ${hito.descripcion}` : `Hito #${inf.hito_id}`}</TableCell>
                        <TableCell>{inf.fecha_envio ? new Date(inf.fecha_envio).toLocaleDateString('es-PE') : '—'}</TableCell>
                        <TableCell>
                          <Chip
                            label={inf.estado === 'en_revision' ? 'En Revisión' : inf.estado === 'aprobado' ? 'Aprobado' : 'Observado'}
                            color={ESTADO_COLOR[inf.estado] ?? 'default'}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>
                          <Tooltip title="Ver detalle">
                            <IconButton size="small" onClick={() => setViewDialog(inf)}><ViewIcon fontSize="small" /></IconButton>
                          </Tooltip>
                          {inf.estado === 'observado' && inf.autor_id === user?.id && (
                            <Button size="small" onClick={() => {
                              setCorrigiendo(inf.id)
                              setSelectedHito(inf.hito_id)
                              setHitoForm(f => Object.fromEntries(Object.keys(f).map(k => [k, (inf as any)[k] ?? ''])) as typeof f)
                              setCreateHitoDialog(true)
                            }}>Corregir</Button>
                          )}
                          {canApprove && inf.estado === 'en_revision' && (
                            <>
                              <Tooltip title="Aprobar">
                                <IconButton size="small" color="success" onClick={() => handleApprove(inf, 'aprobado')}>
                                  <ApproveIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Observar">
                                <IconButton size="small" color="warning" onClick={() => handleApprove(inf, 'observado')}>
                                  <RejectIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </>
      )}

      {!loading && tab === 1 && (
        <>
          {avances.length === 0 ? (
            <Paper sx={{ p: 6, textAlign: 'center' }}>
              <InformeIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
              <Typography color="text.secondary">No hay avances trimestrales registrados.</Typography>
            </Paper>
          ) : (
            <TableContainer component={Paper}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 'bold', bgcolor: 'grey.50' } }}>
                    <TableCell>Trimestre</TableCell>
                    <TableCell>Nivel</TableCell>
                    <TableCell>Actividad / Indicador</TableCell>
                    <TableCell>Meta Proy.</TableCell>
                    <TableCell>Meta Trim.</TableCell>
                    <TableCell>Alcanzado</TableCell>
                    <TableCell>Avance</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {avances.map((av) => (
                    <TableRow key={av.id} hover>
                      <TableCell>T{av.trimestre}</TableCell>
                      <TableCell><Chip label={av.nivel || '—'} size="small" /></TableCell>
                      <TableCell>
                        <Typography variant="body2">{av.actividad || '—'}</Typography>
                        {av.indicador && <Typography variant="caption" color="text.secondary">{av.indicador}</Typography>}
                      </TableCell>
                      <TableCell>{av.meta_proyecto ?? '—'}</TableCell>
                      <TableCell>{av.meta_trimestre ?? '—'}</TableCell>
                      <TableCell>{av.valor_alcanzado ?? '—'}</TableCell>
                      <TableCell sx={{ minWidth: 120 }}>
                        <Box display="flex" alignItems="center" gap={1}>
                          <LinearProgress value={av.porcentaje_avance} variant="determinate" sx={{ flexGrow: 1 }}
                            color={av.porcentaje_avance >= 100 ? 'success' : av.porcentaje_avance >= 60 ? 'primary' : 'warning'} />
                          <Typography variant="caption">{av.porcentaje_avance}%</Typography>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </>
      )}

      {/* Informe de Hito — dialog */}
      <Dialog open={createHitoDialog} onClose={() => setCreateHitoDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Nuevo Informe de Hito</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Hito</InputLabel>
                <Select value={selectedHito} onChange={e => setSelectedHito(e.target.value as number)} label="Hito">
                  {hitos.map(h => (
                    <MenuItem key={h.id} value={h.id}>Hito {h.numero_hito}: {h.descripcion}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="N° Informe" value={hitoForm.numero_informe}
                onChange={e => setHitoForm(f => ({ ...f, numero_informe: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Período Inicio" type="date" InputLabelProps={{ shrink: true }}
                value={hitoForm.periodo_inicio} onChange={e => setHitoForm(f => ({ ...f, periodo_inicio: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Período Fin" type="date" InputLabelProps={{ shrink: true }}
                value={hitoForm.periodo_fin} onChange={e => setHitoForm(f => ({ ...f, periodo_fin: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth multiline rows={3} size="small" label="Resumen de Cumplimiento de Indicadores"
                value={hitoForm.resumen_cumplimiento_indicadores}
                onChange={e => setHitoForm(f => ({ ...f, resumen_cumplimiento_indicadores: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth multiline rows={3} size="small" label="Autoanálisis de Resultados"
                value={hitoForm.autoanalisis_resultados}
                onChange={e => setHitoForm(f => ({ ...f, autoanalisis_resultados: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth multiline rows={2} size="small" label="Otros Resultados"
                value={hitoForm.otros_resultados}
                onChange={e => setHitoForm(f => ({ ...f, otros_resultados: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth multiline rows={2} size="small" label="Problemas Técnicos"
                value={hitoForm.problemas_tecnicos}
                onChange={e => setHitoForm(f => ({ ...f, problemas_tecnicos: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth multiline rows={2} size="small" label="Problemas Administrativos/Financieros"
                value={hitoForm.problemas_admin_fin}
                onChange={e => setHitoForm(f => ({ ...f, problemas_admin_fin: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Fecha de Envío" type="date" InputLabelProps={{ shrink: true }}
                value={hitoForm.fecha_envio}
                onChange={e => setHitoForm(f => ({ ...f, fecha_envio: e.target.value }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateHitoDialog(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreateHito} disabled={saving || !selectedHito}>
            {saving ? 'Enviando...' : 'Enviar Informe'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Avance Trimestral — dialog */}
      <Dialog open={createTrimDialog} onClose={() => setCreateTrimDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Registrar Avance Trimestral</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Trimestre" type="number" inputProps={{ min: 1 }}
                value={trimForm.trimestre}
                onChange={e => setTrimForm(f => ({ ...f, trimestre: Number(e.target.value) }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Nivel</InputLabel>
                <Select value={trimForm.nivel} onChange={e => setTrimForm(f => ({ ...f, nivel: e.target.value }))} label="Nivel">
                  {NIVEL_OPTS.map(o => <MenuItem key={o} value={o}>{o.charAt(0).toUpperCase() + o.slice(1)}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Actividad" value={trimForm.actividad}
                onChange={e => setTrimForm(f => ({ ...f, actividad: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Indicador" value={trimForm.indicador}
                onChange={e => setTrimForm(f => ({ ...f, indicador: e.target.value }))} />
            </Grid>
            <Grid item xs={4}>
              <TextField fullWidth size="small" label="Meta Proyecto" type="number"
                value={trimForm.meta_proyecto}
                onChange={e => setTrimForm(f => ({ ...f, meta_proyecto: e.target.value }))} />
            </Grid>
            <Grid item xs={4}>
              <TextField fullWidth size="small" label="Meta Trimestre" type="number"
                value={trimForm.meta_trimestre}
                onChange={e => setTrimForm(f => ({ ...f, meta_trimestre: e.target.value }))} />
            </Grid>
            <Grid item xs={4}>
              <TextField fullWidth size="small" label="Valor Alcanzado" type="number"
                value={trimForm.valor_alcanzado}
                onChange={e => setTrimForm(f => ({ ...f, valor_alcanzado: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth multiline rows={2} size="small" label="Observaciones"
                value={trimForm.observaciones}
                onChange={e => setTrimForm(f => ({ ...f, observaciones: e.target.value }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateTrimDialog(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreateTrim} disabled={saving}>
            {saving ? 'Guardando...' : 'Guardar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Ver detalle informe */}
      <Dialog open={!!viewDialog} onClose={() => setViewDialog(null)} maxWidth="md" fullWidth>
        <DialogTitle>
          Detalle del Informe {viewDialog?.numero_informe || `#${viewDialog?.id}`}
        </DialogTitle>
        <DialogContent>
          {viewDialog && (
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              {[
                ['Resumen de cumplimiento', viewDialog.resumen_cumplimiento_indicadores],
                ['Autoanálisis de resultados', viewDialog.autoanalisis_resultados],
                ['Otros resultados', viewDialog.otros_resultados],
                ['Problemas técnicos', viewDialog.problemas_tecnicos],
                ['Problemas admin/financieros', viewDialog.problemas_admin_fin],
                ['Observaciones de supervisión', viewDialog.observaciones_supervision],
              ].map(([label, value]) => value ? (
                <Grid item xs={12} key={label}>
                  <Typography variant="subtitle2" color="text.secondary">{label}</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{value}</Typography>
                </Grid>
              ) : null)}
              <Grid item xs={12}>
                <Chip
                  label={viewDialog.estado === 'en_revision' ? 'En Revisión' : viewDialog.estado === 'aprobado' ? 'Aprobado' : 'Observado'}
                  color={ESTADO_COLOR[viewDialog.estado] ?? 'default'}
                />
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewDialog(null)}>Cerrar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
