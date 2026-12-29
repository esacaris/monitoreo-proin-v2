import { useEffect, useState, useRef } from 'react'
import {
  Box, Typography, Paper, Button, Grid, Chip, Table, TableBody,
  TableCell, TableHead, TableRow, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, FormControl, InputLabel,
  Select, MenuItem, Alert, CircularProgress, Tooltip, Divider,
  LinearProgress, Badge,
} from '@mui/material'
import {
  Add as AddIcon, CheckCircle, Cancel, Upload as UploadIcon,
  Warning as WarningIcon, Block as BlockIcon, Refresh as RefreshIcon,
  ThumbUp, ThumbDown, Description as DocIcon, Edit as EditIcon,
  NotificationsActive as AlertIcon, Autorenew as RenewIcon,
} from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import ordenesService, { OrdenServicio } from '../services/ordenesService'
import usuariosService from '../services/usuariosService'
import { User } from '../services/authService'

// ──── Helpers ────────────────────────────────────────────────────────────────

const ALERTA_CONFIG = {
  vencido:       { color: '#d32f2f', bg: '#ffebee', label: 'VENCIDO',          icon: <Cancel sx={{ fontSize: 16 }} /> },
  critico:       { color: '#e65100', bg: '#fff3e0', label: '≤7 días',          icon: <WarningIcon sx={{ fontSize: 16 }} /> },
  nuevo_servicio:{ color: '#f57c00', bg: '#fff8e1', label: 'Solicitar nuevo',  icon: <AlertIcon sx={{ fontSize: 16 }} /> },
  proximo:       { color: '#1565c0', bg: '#e3f2fd', label: 'Vence pronto',     icon: <AlertIcon sx={{ fontSize: 16 }} /> },
}

const ESTADO_COLOR: Record<string, 'success' | 'warning' | 'error' | 'default' | 'info'> = {
  activo: 'success',
  completado: 'info',
  suspendido: 'default',
}

function AlertaBanner({ ordenes, esAdmin }: { ordenes: OrdenServicio[]; esAdmin?: boolean }) {
  if (ordenes.length === 0) return null
  return (
    <Box sx={{ mb: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
      {ordenes.map(o => {
        const cfg = o.alerta ? ALERTA_CONFIG[o.alerta] : null
        if (!cfg) return null

        let mensaje = ''
        if (o.alerta === 'vencido') {
          mensaje = `Venció hace ${Math.abs(o.dias_restantes ?? 0)} días`
        } else if (o.alerta === 'nuevo_servicio') {
          mensaje = esAdmin
            ? `Quedan ${o.dias_restantes} días — GESTIONAR SIGUIENTE SERVICIO`
            : `Quedan ${o.dias_restantes} días — solicitar siguiente servicio`
        } else {
          mensaje = `Quedan ${o.dias_restantes} días (vence ${o.fecha_fin})`
        }

        return (
          <Alert
            key={o.id}
            severity={o.alerta === 'vencido' || o.alerta === 'critico' ? 'error' :
                      o.alerta === 'nuevo_servicio' ? 'warning' : 'info'}
            icon={cfg.icon}
          >
            <strong>Orden {o.numero_orden ?? `#${o.id}`}</strong> — {o.descripcion}
            {' · '}{mensaje}
          </Alert>
        )
      })}
    </Box>
  )
}

function BarraDias({ orden }: { orden: OrdenServicio }) {
  const total = orden.duracion_dias
  const restantes = orden.dias_restantes ?? 0
  const transcurridos = total - restantes
  const pct = Math.min(100, Math.max(0, (transcurridos / total) * 100))
  const color = restantes <= 0 ? 'error' : restantes <= 7 ? 'error' : restantes <= 15 ? 'warning' : 'success'

  return (
    <Box sx={{ minWidth: 120 }}>
      <LinearProgress
        variant="determinate"
        value={pct}
        color={color}
        sx={{ height: 8, borderRadius: 4, mb: 0.5 }}
      />
      <Typography variant="caption" color={restantes <= 7 ? 'error.main' : 'text.secondary'}>
        {restantes > 0 ? `${restantes} días restantes` : `Vencido hace ${Math.abs(restantes)} días`}
      </Typography>
    </Box>
  )
}

// ──── Formulario crear/editar ─────────────────────────────────────────────────

interface FormState {
  asistente_id: number | ''
  numero_orden: string
  siaf: string
  descripcion: string
  tipo_asistente: string
  fecha_inicio: string
  duracion_dias: number
  observaciones: string
}

const FORM_INIT: FormState = {
  asistente_id: '',
  numero_orden: '',
  siaf: '',
  descripcion: '',
  tipo_asistente: 'administrativo',
  fecha_inicio: new Date().toISOString().split('T')[0],
  duracion_dias: 30,
  observaciones: '',
}

// ──── Componente principal ────────────────────────────────────────────────────

export default function OrdenesServicio() {
  const { user, proyectoId, isMonitor, isIP, isAsistenteAdmin, isAsistenteTecnico } = useAuth()
  const [ordenes, setOrdenes] = useState<OrdenServicio[]>([])
  const [alertas, setAlertas] = useState<OrdenServicio[]>([])
  const [usuarios, setUsuarios] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [filtroTipo, setFiltroTipo] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('activo')

  // Dialog crear/editar
  const [dlgForm, setDlgForm] = useState(false)
  const [editOrden, setEditOrden] = useState<OrdenServicio | null>(null)
  const [form, setForm] = useState<FormState>(FORM_INIT)

  // Dialog conformidad
  const [dlgConformidad, setDlgConformidad] = useState(false)
  const [ordenSel, setOrdenSel] = useState<OrdenServicio | null>(null)
  const [comentarioConf, setComentarioConf] = useState('')

  // Dialog upload documento
  const [dlgDoc, setDlgDoc] = useState(false)
  const [tipoDoc, setTipoDoc] = useState('informe')
  const [fileDoc, setFileDoc] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const canManage = isMonitor || isIP || isAsistenteAdmin
  const canApprove = isMonitor || isIP           // solo IP/Monitor dan el VB
  const puedeVerAlertas = isMonitor || isIP || isAsistenteAdmin  // admin gestiona el pedido
  const soloPropias = isAsistenteTecnico     // el admin gestiona las órdenes de todo el equipo

  const loadData = async () => {
    if (!proyectoId) return
    setLoading(true)
    try {
      const [ords, alts, usrs] = await Promise.all([
        soloPropias
          ? ordenesService.getMisOrdenes()
          : ordenesService.getByProyecto(proyectoId, filtroTipo || undefined, filtroEstado || undefined),
        puedeVerAlertas ? ordenesService.getAlertas(proyectoId) : Promise.resolve([]),
        usuariosService.getByProyecto(proyectoId),
      ])
      setOrdenes(ords)
      setAlertas(alts)
      setUsuarios(usrs)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadData() }, [proyectoId, filtroTipo, filtroEstado])

  const openCreate = () => {
    setEditOrden(null)
    setForm(FORM_INIT)
    setDlgForm(true)
  }

  const openEdit = (o: OrdenServicio) => {
    setEditOrden(o)
    setForm({
      asistente_id: o.asistente_id,
      numero_orden: o.numero_orden ?? '',
      siaf: o.siaf ?? '',
      descripcion: o.descripcion,
      tipo_asistente: o.tipo_asistente,
      fecha_inicio: o.fecha_inicio,
      duracion_dias: o.duracion_dias,
      observaciones: o.observaciones ?? '',
    })
    setDlgForm(true)
  }

  const handleSave = async () => {
    if (!proyectoId || !form.asistente_id || !form.descripcion || !form.fecha_inicio) {
      setError('Completa todos los campos requeridos')
      return
    }
    try {
      const payload = {
        proyecto_id: proyectoId,
        asistente_id: form.asistente_id as number,
        numero_orden: form.numero_orden || undefined,
        siaf: form.siaf || undefined,
        descripcion: form.descripcion,
        tipo_asistente: form.tipo_asistente,
        fecha_inicio: form.fecha_inicio,
        duracion_dias: form.duracion_dias,
        observaciones: form.observaciones || undefined,
      }
      if (editOrden) {
        await ordenesService.update(editOrden.id, payload)
      } else {
        await ordenesService.create(payload)
      }
      setDlgForm(false)
      setSuccess(editOrden ? 'Orden actualizada' : 'Orden creada correctamente')
      loadData()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al guardar')
    }
  }

  const handleConformidad = async (aprobada: boolean) => {
    if (!ordenSel) return
    try {
      await ordenesService.darConformidad(ordenSel.id, aprobada, comentarioConf || undefined)
      setDlgConformidad(false)
      setComentarioConf('')
      setSuccess(aprobada ? 'Conformidad otorgada' : 'Orden observada')
      loadData()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error')
    }
  }

  const handleSubirDoc = async () => {
    if (!ordenSel || !fileDoc) return
    try {
      await ordenesService.subirDocumento(ordenSel.id, tipoDoc, fileDoc)
      setDlgDoc(false)
      setFileDoc(null)
      setSuccess('Documento subido a Nextcloud')
      loadData()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al subir')
    }
  }

  const handleSuspender = async (o: OrdenServicio) => {
    if (!confirm(`¿Suspender el servicio "${o.descripcion}"? No se generarán más alertas.`)) return
    try {
      await ordenesService.suspender(o.id)
      setSuccess('Servicio suspendido')
      loadData()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error')
    }
  }

  const handleRenovar = async (o: OrdenServicio) => {
    if (!confirm(`¿Crear la siguiente orden de "${o.descripcion}" a continuación de la actual?`)) return
    try {
      await ordenesService.renovar(o.id)
      setSuccess('Orden siguiente creada. Complete su N° de orden y SIAF con el botón editar.')
      loadData()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error')
    }
  }

  const asistentesDisp = usuarios.filter(u =>
    ['asistente_administrativo', 'asistente_tecnico'].includes(u.role)
  )
  const nombreAsistente = (id: number) =>
    usuarios.find(u => u.id === id)?.full_name ?? `ID ${id}`

  return (
    <Box>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
        <Box>
          <Typography variant="h5" fontWeight="bold">Órdenes de Servicio</Typography>
          <Typography variant="body2" color="text.secondary">
            Seguimiento mensual de servicios con SIAF y conformidades
          </Typography>
        </Box>
        <Box display="flex" gap={1}>
          <Tooltip title="Actualizar"><IconButton onClick={loadData}><RefreshIcon /></IconButton></Tooltip>
          {canManage && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate} size="small">
              Nueva Orden
            </Button>
          )}
        </Box>
      </Box>

      {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess('')} sx={{ mb: 2 }}>{success}</Alert>}

      {/* Alertas activas */}
      {puedeVerAlertas && <AlertaBanner ordenes={alertas} esAdmin={isAsistenteAdmin} />}

      {/* Filtros */}
      {!soloPropias && (
        <Box display="flex" gap={2} mb={2} flexWrap="wrap">
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Tipo asistente</InputLabel>
            <Select value={filtroTipo} label="Tipo asistente" onChange={e => setFiltroTipo(e.target.value)}>
              <MenuItem value="">Todos</MenuItem>
              <MenuItem value="administrativo">Administrativo</MenuItem>
              <MenuItem value="tecnico">Técnico</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Estado</InputLabel>
            <Select value={filtroEstado} label="Estado" onChange={e => setFiltroEstado(e.target.value)}>
              <MenuItem value="">Todos</MenuItem>
              <MenuItem value="activo">Activo</MenuItem>
              <MenuItem value="completado">Completado</MenuItem>
              <MenuItem value="suspendido">Suspendido</MenuItem>
            </Select>
          </FormControl>
        </Box>
      )}

      {/* Tabla */}
      {loading ? <CircularProgress /> : (
        <Paper>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>N° Orden / SIAF</TableCell>
                {!soloPropias && <TableCell>Asistente</TableCell>}
                <TableCell>Descripción</TableCell>
                <TableCell>Tipo</TableCell>
                <TableCell>Inicio</TableCell>
                <TableCell>Progreso</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Conformidad</TableCell>
                <TableCell>Docs</TableCell>
                <TableCell>Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {ordenes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} align="center">
                    <Typography color="text.secondary" py={3}>No hay órdenes registradas</Typography>
                  </TableCell>
                </TableRow>
              ) : ordenes.map(o => {
                const alertaCfg = o.alerta ? ALERTA_CONFIG[o.alerta] : null
                return (
                  <TableRow
                    key={o.id}
                    hover
                    sx={alertaCfg ? { bgcolor: alertaCfg.bg } : {}}
                  >
                    <TableCell>
                      <Typography fontWeight="bold" fontSize={13}>{o.numero_orden ?? '—'}</Typography>
                      {o.siaf && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          SIAF: {o.siaf}
                        </Typography>
                      )}
                      {alertaCfg && (
                        <Chip
                          icon={alertaCfg.icon}
                          label={alertaCfg.label}
                          size="small"
                          sx={{ bgcolor: alertaCfg.color, color: '#fff', mt: 0.5 }}
                        />
                      )}
                    </TableCell>
                    {!soloPropias && (
                      <TableCell>
                        <Typography fontSize={13}>{nombreAsistente(o.asistente_id)}</Typography>
                      </TableCell>
                    )}
                    <TableCell sx={{ maxWidth: 200 }}>
                      <Typography fontSize={13} noWrap title={o.descripcion}>{o.descripcion}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={o.tipo_asistente === 'tecnico' ? 'Técnico' : 'Admin'}
                        size="small"
                        color={o.tipo_asistente === 'tecnico' ? 'warning' : 'success'}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography fontSize={13}>{o.fecha_inicio}</Typography>
                      <Typography variant="caption" color="text.secondary">{o.duracion_dias} días</Typography>
                    </TableCell>
                    <TableCell sx={{ minWidth: 140 }}>
                      {o.estado === 'activo' ? <BarraDias orden={o} /> : <Typography variant="caption" color="text.secondary">—</Typography>}
                    </TableCell>
                    <TableCell>
                      <Chip label={o.estado} size="small" color={ESTADO_COLOR[o.estado] ?? 'default'} />
                    </TableCell>
                    <TableCell>
                      {o.conformidad_ip === true && <Chip icon={<ThumbUp />} label="Conforme" size="small" color="success" />}
                      {o.conformidad_ip === false && <Chip icon={<ThumbDown />} label="Observado" size="small" color="error" />}
                      {o.conformidad_ip == null && o.estado === 'activo' && (
                        <Typography variant="caption" color="text.secondary">Pendiente</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Box display="flex" gap={0.5}>
                        {o.doc_informe_path && (
                          <Tooltip title={o.tipo_asistente === 'tecnico' ? 'Informe técnico ✓' : 'Informe administrativo ✓'}>
                            <DocIcon color="success" fontSize="small" />
                          </Tooltip>
                        )}
                        {o.doc_data_bruta_path && (
                          <Tooltip title="Data bruta / resultados ✓">
                            <DocIcon color="primary" fontSize="small" />
                          </Tooltip>
                        )}
                        {o.doc_original_path && (
                          <Tooltip title="Documento original ✓">
                            <DocIcon color="action" fontSize="small" />
                          </Tooltip>
                        )}
                        {!o.doc_informe_path && !o.doc_data_bruta_path && !o.doc_original_path && o.estado === 'activo' && (
                          <Tooltip title="Sin documentos subidos">
                            <WarningIcon color="warning" fontSize="small" />
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box display="flex" gap={0.5} flexWrap="wrap">
                        {canManage && o.estado === 'activo' && (
                          <Tooltip title="Editar">
                            <IconButton size="small" onClick={() => openEdit(o)}>
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {/* Subir informe / data bruta / documento original */}
                        {(o.asistente_id === user?.id || canApprove) && o.estado === 'activo' && (
                          <Tooltip title="Subir informe o documento">
                            <IconButton size="small" color="primary"
                              onClick={() => { setOrdenSel(o); setDlgDoc(true) }}>
                              <UploadIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {/* Conformidad — solo IP / Monitor */}
                        {canApprove && o.conformidad_ip == null && o.estado === 'activo' && (
                          <Tooltip title="Dar conformidad">
                            <IconButton size="small" color="success"
                              onClick={() => { setOrdenSel(o); setDlgConformidad(true) }}>
                              <CheckCircle fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {canManage && o.estado !== 'suspendido' && (
                          <Tooltip title="Renovar: crear el siguiente servicio">
                            <IconButton size="small" color="primary" onClick={() => handleRenovar(o)}>
                              <RenewIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {/* Suspender */}
                        {(canManage) && o.estado === 'activo' && (
                          <Tooltip title="Suspender servicio">
                            <IconButton size="small" color="error" onClick={() => handleSuspender(o)}>
                              <BlockIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Paper>
      )}

      {/* ── Dialog crear/editar ── */}
      <Dialog open={dlgForm} onClose={() => setDlgForm(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editOrden ? 'Editar Orden' : 'Nueva Orden de Servicio'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="N° Orden" size="small" value={form.numero_orden}
                onChange={e => setForm(p => ({ ...p, numero_orden: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="N° SIAF" size="small" value={form.siaf}
                onChange={e => setForm(p => ({ ...p, siaf: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Descripción del servicio *" size="small" value={form.descripcion}
                onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} multiline rows={2} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Tipo de asistente *</InputLabel>
                <Select value={form.tipo_asistente} label="Tipo de asistente *"
                  onChange={e => setForm(p => ({ ...p, tipo_asistente: e.target.value }))}>
                  <MenuItem value="administrativo">Asistente Administrativo</MenuItem>
                  <MenuItem value="tecnico">Asistente Técnico</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Asistente *</InputLabel>
                <Select value={form.asistente_id} label="Asistente *"
                  onChange={e => setForm(p => ({ ...p, asistente_id: Number(e.target.value) }))}>
                  {asistentesDisp
                    .filter(u => form.tipo_asistente === 'tecnico'
                      ? u.role === 'asistente_tecnico'
                      : u.role === 'asistente_administrativo')
                    .map(u => (
                      <MenuItem key={u.id} value={u.id}>{u.full_name}</MenuItem>
                    ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Fecha de inicio *" type="date" size="small"
                value={form.fecha_inicio}
                onChange={e => setForm(p => ({ ...p, fecha_inicio: e.target.value }))}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Duración (días)" type="number" size="small"
                value={form.duracion_dias}
                onChange={e => setForm(p => ({ ...p, duracion_dias: parseInt(e.target.value) || 30 }))}
                helperText="Por defecto: 30 días" />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Observaciones" size="small" multiline rows={2}
                value={form.observaciones}
                onChange={e => setForm(p => ({ ...p, observaciones: e.target.value }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlgForm(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleSave}>Guardar</Button>
        </DialogActions>
      </Dialog>

      {/* ── Dialog conformidad ── */}
      <Dialog open={dlgConformidad} onClose={() => setDlgConformidad(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Dar Conformidad — Orden {ordenSel?.numero_orden ?? `#${ordenSel?.id}`}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>{ordenSel?.descripcion}</Typography>
          <Box display="flex" gap={1} flexWrap="wrap" mb={2}>
            {ordenSel?.doc_informe_path && <Chip icon={<DocIcon />} label="Informe ✓" color="success" size="small" />}
            {ordenSel?.doc_data_bruta_path && <Chip icon={<DocIcon />} label="Data bruta ✓" color="success" size="small" />}
            {ordenSel?.doc_original_path && <Chip icon={<DocIcon />} label="Doc. original ✓" color="success" size="small" />}
            {!ordenSel?.doc_informe_path && !ordenSel?.doc_data_bruta_path && !ordenSel?.doc_original_path && (
              <Alert severity="warning" sx={{ width: '100%' }}>
                El asistente aún no ha subido documentos de sustento.
              </Alert>
            )}
          </Box>
          <TextField fullWidth label="Comentario (opcional)" multiline rows={2} size="small"
            value={comentarioConf} onChange={e => setComentarioConf(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlgConformidad(false)}>Cancelar</Button>
          <Button variant="outlined" color="error" startIcon={<ThumbDown />}
            onClick={() => handleConformidad(false)}>
            Observar
          </Button>
          <Button variant="contained" color="success" startIcon={<ThumbUp />}
            onClick={() => handleConformidad(true)}>
            Dar Conformidad
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Dialog subir documento ── */}
      <Dialog open={dlgDoc} onClose={() => setDlgDoc(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {isAsistenteTecnico ? 'Subir Informe Técnico / Data' : 'Subir Documento de Sustento'}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>{ordenSel?.descripcion}</Typography>

          {/* Documentos ya subidos */}
          <Box display="flex" gap={1} flexWrap="wrap" mb={2}>
            {ordenSel?.doc_informe_path && <Chip icon={<DocIcon />} label="Informe ✓" color="success" size="small" />}
            {ordenSel?.doc_data_bruta_path && <Chip icon={<DocIcon />} label="Data bruta ✓" color="primary" size="small" />}
            {ordenSel?.doc_original_path && <Chip icon={<DocIcon />} label="Doc. original ✓" color="default" size="small" />}
          </Box>

          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Tipo de documento</InputLabel>
            <Select value={tipoDoc} label="Tipo de documento" onChange={e => setTipoDoc(e.target.value)}>
              {/* Asistente técnico: informe técnico + data bruta */}
              {isAsistenteTecnico && <MenuItem value="informe">Informe técnico mensual</MenuItem>}
              {isAsistenteTecnico && <MenuItem value="data_bruta">Data bruta / Resultados experimentales</MenuItem>}
              {/* Asistente admin: informe administrativo + documento original */}
              {isAsistenteAdmin && <MenuItem value="informe">Informe administrativo mensual</MenuItem>}
              {isAsistenteAdmin && <MenuItem value="original">Documento original (orden, contrato, etc.)</MenuItem>}
              {/* IP/Monitor pueden subir cualquiera */}
              {canApprove && <MenuItem value="informe">Informe mensual</MenuItem>}
              {canApprove && <MenuItem value="data_bruta">Data bruta</MenuItem>}
              {canApprove && <MenuItem value="original">Documento original</MenuItem>}
            </Select>
          </FormControl>

          <input ref={fileRef} type="file" hidden onChange={e => setFileDoc(e.target.files?.[0] ?? null)} />
          <Button variant="outlined" startIcon={<UploadIcon />} onClick={() => fileRef.current?.click()}>
            {fileDoc ? fileDoc.name : 'Seleccionar archivo'}
          </Button>
          <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 1 }}>
            Se guardará en Nextcloud › Administrativo/{new Date().getFullYear()}/Ordenes/
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlgDoc(false)}>Cancelar</Button>
          <Button variant="contained" disabled={!fileDoc} onClick={handleSubirDoc}>Subir</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
