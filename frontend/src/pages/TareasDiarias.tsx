import { useEffect, useState, useRef } from 'react'
import {
  Box, Typography, Paper, Button, TextField, Grid, Chip,
  Dialog, DialogTitle, DialogContent, DialogActions,
  FormControl, InputLabel, Select, MenuItem, IconButton,
  Table, TableBody, TableCell, TableHead, TableRow,
  Tabs, Tab, CircularProgress, Alert, Tooltip,
} from '@mui/material'
import {
  Add as AddIcon, CheckCircle as CheckIcon, Cancel as CancelIcon,
  Upload as UploadIcon, Visibility as ViewIcon, ThumbUp, ThumbDown,
} from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import tareasService, { TareaDiaria, TareaCreate } from '../services/tareasService'
import usuariosService from '../services/usuariosService'
import { User } from '../services/authService'

const PRIORIDAD_COLORS: Record<string, 'error' | 'warning' | 'default'> = {
  alta: 'error',
  media: 'warning',
  baja: 'default',
}

function EstadoChip({ tarea }: { tarea: TareaDiaria }) {
  if (tarea.cumplida) return <Chip label="Completada" color="success" size="small" />
  if (tarea.estado === 'no_cumplida') return <Chip label="No cumplida" color="error" size="small" />
  return <Chip label="Pendiente" color="warning" size="small" />
}

export default function TareasDiarias() {
  const { isMonitor, isIP, proyectoId, user } = useAuth()
  const [tab, setTab] = useState(0)
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [tareas, setTareas] = useState<TareaDiaria[]>([])
  const [misTareas, setMisTareas] = useState<TareaDiaria[]>([])
  const [usuarios, setUsuarios] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Dialog crear tarea
  const [dlgCrear, setDlgCrear] = useState(false)
  const [nuevaTarea, setNuevaTarea] = useState<Partial<TareaCreate>>({
    prioridad: 'media',
    fecha,
  })

  // Dialog cumplir tarea
  const [dlgCumplir, setDlgCumplir] = useState(false)
  const [tareaSeleccionada, setTareaSeleccionada] = useState<TareaDiaria | null>(null)
  const [comentarioCumplir, setComentarioCumplir] = useState('')
  const [evidencia, setEvidencia] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Dialog revisar tarea (IP)
  const [dlgRevisar, setDlgRevisar] = useState(false)
  const [comentarioRevision, setComentarioRevision] = useState('')

  const canAssign = isMonitor || isIP

  useEffect(() => {
    if (canAssign && proyectoId) {
      usuariosService.getByProyecto(proyectoId).then(setUsuarios).catch(console.error)
    }
  }, [proyectoId, canAssign])

  const loadTareas = () => {
    setLoading(true)
    const promises: Promise<any>[] = []

    if (canAssign && proyectoId) {
      promises.push(tareasService.getTareasEquipoHoy(proyectoId, fecha).then(setTareas))
    }
    promises.push(tareasService.getMisTareas(fecha).then(setMisTareas))

    Promise.all(promises)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadTareas() }, [fecha, proyectoId])

  const handleCrearTarea = async () => {
    if (!nuevaTarea.descripcion || !nuevaTarea.asignado_a_id || !nuevaTarea.fecha) return
    try {
      await tareasService.createTarea({
        proyecto_id: proyectoId!,
        asignado_a_id: nuevaTarea.asignado_a_id!,
        fecha: nuevaTarea.fecha!,
        descripcion: nuevaTarea.descripcion!,
        objetivo_relacionado: nuevaTarea.objetivo_relacionado,
        prioridad: nuevaTarea.prioridad ?? 'media',
        hora_limite: nuevaTarea.hora_limite,
      })
      setDlgCrear(false)
      setNuevaTarea({ prioridad: 'media', fecha })
      loadTareas()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al crear tarea')
    }
  }

  const handleCumplir = async (cumplida: boolean) => {
    if (!tareaSeleccionada) return
    try {
      const res = await tareasService.cumplirTarea(
        tareaSeleccionada.id, cumplida, comentarioCumplir || undefined, evidencia ?? undefined
      )
      setDlgCumplir(false)
      setComentarioCumplir('')
      setEvidencia(null)
      if (res.aviso) setError(res.aviso)
      loadTareas()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al actualizar tarea')
    }
  }

  const handleRevisar = async (aprobada: boolean) => {
    if (!tareaSeleccionada) return
    try {
      await tareasService.revisarTarea(tareaSeleccionada.id, aprobada, comentarioRevision || undefined)
      setDlgRevisar(false)
      setComentarioRevision('')
      loadTareas()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al revisar tarea')
    }
  }

  const displayTareas = tab === 0 ? (canAssign ? tareas : misTareas) : misTareas

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
        <Typography variant="h5" fontWeight="bold">Tareas Diarias</Typography>
        {canAssign && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDlgCrear(true)} size="small">
            Asignar Tarea
          </Button>
        )}
      </Box>

      {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}

      <Box display="flex" gap={2} mb={2} flexWrap="wrap">
        <TextField
          label="Fecha"
          type="date"
          value={fecha}
          onChange={e => setFecha(e.target.value)}
          size="small"
          InputLabelProps={{ shrink: true }}
        />
      </Box>

      {canAssign && (
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab label="Equipo" />
          <Tab label="Mis Tareas" />
        </Tabs>
      )}

      {loading ? <CircularProgress /> : (
        <Paper>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Descripción</TableCell>
                {canAssign && <TableCell>Asignado a</TableCell>}
                <TableCell>Prioridad</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Límite</TableCell>
                <TableCell>Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {displayTareas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography color="text.secondary" py={3}>No hay tareas para esta fecha</Typography>
                  </TableCell>
                </TableRow>
              ) : displayTareas.map(t => (
                <TableRow key={t.id} hover>
                  <TableCell>
                    <Typography variant="body2">{t.descripcion}</Typography>
                    {t.objetivo_relacionado && (
                      <Typography variant="caption" color="text.secondary">{t.objetivo_relacionado}</Typography>
                    )}
                  </TableCell>
                  {canAssign && (
                    <TableCell>
                      <Typography variant="body2">
                        {usuarios.find(u => u.id === t.asignado_a_id)?.full_name ?? `ID ${t.asignado_a_id}`}
                      </Typography>
                    </TableCell>
                  )}
                  <TableCell>
                    <Chip label={t.prioridad} color={PRIORIDAD_COLORS[t.prioridad] ?? 'default'} size="small" />
                  </TableCell>
                  <TableCell><EstadoChip tarea={t} /></TableCell>
                  <TableCell>{t.hora_limite ?? '-'}</TableCell>
                  <TableCell>
                    <Box display="flex" gap={0.5}>
                      {/* Asistente: marcar cumplida */}
                      {!canAssign && !t.cumplida && t.estado !== 'no_cumplida' && (
                        <>
                          <Tooltip title="Marcar completada">
                            <IconButton size="small" color="success"
                              onClick={() => { setTareaSeleccionada(t); setDlgCumplir(true) }}>
                              <CheckIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="No cumplida">
                            <IconButton size="small" color="error"
                              onClick={() => { setTareaSeleccionada(t); handleCumplir(false) }}>
                              <CancelIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                      {/* IP: revisar tarea completada */}
                      {isIP && t.cumplida && !t.revisada && (
                        <Tooltip title="Revisar">
                          <IconButton size="small" color="primary"
                            onClick={() => { setTareaSeleccionada(t); setDlgRevisar(true) }}>
                            <ViewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {t.revisada && (
                        t.aprobada
                          ? <Chip icon={<ThumbUp />} label="Aprobada" size="small" color="success" />
                          : <Chip icon={<ThumbDown />} label="Rechazada" size="small" color="error" />
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      {/* Dialog: crear tarea */}
      <Dialog open={dlgCrear} onClose={() => setDlgCrear(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Asignar Tarea</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Fecha" type="date" value={nuevaTarea.fecha ?? fecha}
                onChange={e => setNuevaTarea(p => ({ ...p, fecha: e.target.value }))}
                InputLabelProps={{ shrink: true }} size="small" />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Asignar a</InputLabel>
                <Select value={nuevaTarea.asignado_a_id ?? ''} label="Asignar a"
                  onChange={e => setNuevaTarea(p => ({ ...p, asignado_a_id: Number(e.target.value) }))}>
                  {usuarios.filter(u => u.role !== 'monitor' && u.role !== 'investigador_principal').map(u => (
                    <MenuItem key={u.id} value={u.id}>{u.full_name} ({u.role})</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Descripción" multiline rows={3} size="small"
                value={nuevaTarea.descripcion ?? ''}
                onChange={e => setNuevaTarea(p => ({ ...p, descripcion: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Objetivo relacionado" size="small"
                value={nuevaTarea.objetivo_relacionado ?? ''}
                onChange={e => setNuevaTarea(p => ({ ...p, objetivo_relacionado: e.target.value }))} />
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Prioridad</InputLabel>
                <Select value={nuevaTarea.prioridad ?? 'media'} label="Prioridad"
                  onChange={e => setNuevaTarea(p => ({ ...p, prioridad: e.target.value }))}>
                  <MenuItem value="alta">Alta</MenuItem>
                  <MenuItem value="media">Media</MenuItem>
                  <MenuItem value="baja">Baja</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6}>
              <TextField fullWidth label="Hora límite" type="time" size="small"
                value={nuevaTarea.hora_limite ?? ''}
                onChange={e => setNuevaTarea(p => ({ ...p, hora_limite: e.target.value || undefined }))}
                InputLabelProps={{ shrink: true }} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlgCrear(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCrearTarea}>Asignar</Button>
        </DialogActions>
      </Dialog>

      {/* Dialog: cumplir tarea */}
      <Dialog open={dlgCumplir} onClose={() => setDlgCumplir(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Marcar como Completada</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>{tareaSeleccionada?.descripcion}</Typography>
          <TextField fullWidth label="Comentario (opcional)" multiline rows={2} size="small"
            value={comentarioCumplir}
            onChange={e => setComentarioCumplir(e.target.value)}
            sx={{ mb: 2 }} />
          <Box>
            <input ref={fileRef} type="file" hidden
              onChange={e => setEvidencia(e.target.files?.[0] ?? null)} />
            <Button variant="outlined" startIcon={<UploadIcon />}
              onClick={() => fileRef.current?.click()} size="small">
              {evidencia ? evidencia.name : 'Adjuntar evidencia'}
            </Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlgCumplir(false)}>Cancelar</Button>
          <Button variant="contained" color="success" onClick={() => handleCumplir(true)}>
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog: revisar tarea */}
      <Dialog open={dlgRevisar} onClose={() => setDlgRevisar(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Revisar Tarea</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1 }}>{tareaSeleccionada?.descripcion}</Typography>
          {tareaSeleccionada?.comentario_cumplimiento && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Comentario del asistente: {tareaSeleccionada.comentario_cumplimiento}
            </Alert>
          )}
          {tareaSeleccionada?.evidencia_nombre && (
            <Typography variant="body2" sx={{ mb: 2 }}>
              Evidencia: {tareaSeleccionada.evidencia_nombre}
            </Typography>
          )}
          <TextField fullWidth label="Comentario de revisión (opcional)" multiline rows={2} size="small"
            value={comentarioRevision}
            onChange={e => setComentarioRevision(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlgRevisar(false)}>Cancelar</Button>
          <Button variant="outlined" color="error" startIcon={<ThumbDown />}
            onClick={() => handleRevisar(false)}>
            Rechazar
          </Button>
          <Button variant="contained" color="success" startIcon={<ThumbUp />}
            onClick={() => handleRevisar(true)}>
            Aprobar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
