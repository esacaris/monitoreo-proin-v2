import { useEffect, useState } from 'react'
import {
  Box, Card, CardContent, Grid, Typography, Paper, LinearProgress,
  Table, TableBody, TableCell, TableHead, TableRow, Chip, Button,
  CircularProgress, Alert,
} from '@mui/material'
import {
  Folder as FolderIcon, CheckCircle as CheckCircleIcon,
  Warning as WarningIcon, Assignment as AssignmentIcon,
  TrendingUp as TrendingIcon,
} from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import tareasService, { TareaResumen } from '../services/tareasService'
import ordenesService, { OrdenServicio } from '../services/ordenesService'
import usuariosService from '../services/usuariosService'
import { User } from '../services/authService'

interface Proyecto {
  id: number
  nombre: string
  codigo: string
  estado: string
  porcentaje_avance: number
  presupuesto_total?: number
  presupuesto_ejecutado?: number
}

function StatCard({ title, value, icon, color }: { title: string; value: string | number; icon: React.ReactNode; color: string }) {
  return (
    <Card>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography color="text.secondary" gutterBottom fontSize={13}>
              {title}
            </Typography>
            <Typography variant="h4" fontWeight="bold">
              {value}
            </Typography>
          </Box>
          <Box sx={{ color }}>{icon}</Box>
        </Box>
      </CardContent>
    </Card>
  )
}

function MonitorDashboard() {
  const [proyectos, setProyectos] = useState<Proyecto[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/proyectos/').then(r => {
      setProyectos(r.data)
    }).catch(console.error).finally(() => setLoading(false))
  }, [])

  const activos = proyectos.filter(p => p.estado === 'activo').length

  return (
    <Box>
      <Typography variant="h5" gutterBottom fontWeight="bold">
        Panel de Monitoreo — GIMAECC
      </Typography>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <StatCard title="Proyectos Activos" value={activos} icon={<FolderIcon sx={{ fontSize: 40 }} />} color="#1976d2" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard title="Total Proyectos" value={proyectos.length} icon={<TrendingIcon sx={{ fontSize: 40 }} />} color="#9c27b0" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard title="Investigadores" value={4} icon={<CheckCircleIcon sx={{ fontSize: 40 }} />} color="#2e7d32" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard title="Técnicos" value={16} icon={<AssignmentIcon sx={{ fontSize: 40 }} />} color="#ed6c02" />
        </Grid>
      </Grid>

      {loading ? <CircularProgress /> : (
        <Paper>
          <Box p={2}>
            <Typography variant="h6" gutterBottom>Estado de Proyectos</Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Proyecto</TableCell>
                  <TableCell>Código</TableCell>
                  <TableCell>Estado</TableCell>
                  <TableCell>Avance</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {proyectos.map(p => (
                  <TableRow key={p.id} hover>
                    <TableCell>{p.nombre}</TableCell>
                    <TableCell><Typography fontFamily="monospace" fontSize={12}>{p.codigo}</Typography></TableCell>
                    <TableCell>
                      <Chip
                        label={p.estado}
                        size="small"
                        color={p.estado === 'activo' ? 'success' : p.estado === 'suspendido' ? 'error' : 'default'}
                      />
                    </TableCell>
                    <TableCell sx={{ minWidth: 120 }}>
                      <Box display="flex" alignItems="center" gap={1}>
                        <LinearProgress
                          variant="determinate"
                          value={p.porcentaje_avance || 0}
                          sx={{ flexGrow: 1, height: 8, borderRadius: 4 }}
                        />
                        <Typography variant="caption">{p.porcentaje_avance || 0}%</Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </Paper>
      )}
    </Box>
  )
}

const ALERTA_COLORS: Record<string, string> = {
  vencido: '#d32f2f',
  critico: '#e65100',
  nuevo_servicio: '#f57c00',
  proximo: '#1565c0',
}

function IPDashboard() {
  const { proyectoId } = useAuth()
  const [resumen, setResumen] = useState<TareaResumen | null>(null)
  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [alertasOrdenes, setAlertasOrdenes] = useState<OrdenServicio[]>([])
  const [ordenesPendConf, setOrdenesPendConf] = useState<OrdenServicio[]>([])
  const [equipo, setEquipo] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    if (!proyectoId) return
    Promise.all([
      api.get(`/proyectos/${proyectoId}`),
      tareasService.getResumen(proyectoId, today),
      ordenesService.getAlertas(proyectoId),
      ordenesService.getByProyecto(proyectoId, undefined, 'activo'),
      usuariosService.getByProyecto(proyectoId),
    ]).then(([pr, tr, alts, ords, usrs]) => {
      setProyecto(pr.data)
      setResumen(tr)
      setAlertasOrdenes(alts)
      setOrdenesPendConf(ords.filter((o: OrdenServicio) => o.conformidad_ip == null))
      setEquipo(usrs)
    }).catch(console.error).finally(() => setLoading(false))
  }, [proyectoId, today])

  if (loading) return <CircularProgress />

  const admins = equipo.filter(u => u.role === 'asistente_administrativo')
  const tecnicos = equipo.filter(u => u.role === 'asistente_tecnico')
  const nombreUsuario = (id: number) => equipo.find(u => u.id === id)?.full_name ?? `ID ${id}`

  return (
    <Box>
      <Typography variant="h5" gutterBottom fontWeight="bold">
        {proyecto?.nombre ?? 'Mi Proyecto'}
      </Typography>
      <Typography color="text.secondary" gutterBottom>Investigador Principal — Vista General del Equipo</Typography>

      {/* Alertas de órdenes */}
      {alertasOrdenes.length > 0 && (
        <Box mb={2}>
          {alertasOrdenes.map(o => (
            <Alert
              key={o.id}
              severity={o.alerta === 'vencido' || o.alerta === 'critico' ? 'error' :
                        o.alerta === 'nuevo_servicio' ? 'warning' : 'info'}
              sx={{ mb: 1 }}
            >
              <strong>{o.numero_orden ?? `Orden #${o.id}`}</strong> ({nombreUsuario(o.asistente_id)}) —{' '}
              {o.alerta === 'nuevo_servicio'
                ? `Quedan ${o.dias_restantes} días — SOLICITAR SIGUIENTE SERVICIO`
                : o.alerta === 'vencido'
                ? `Venció hace ${Math.abs(o.dias_restantes ?? 0)} días`
                : `Vence en ${o.dias_restantes} días (${o.fecha_fin})`}
            </Alert>
          ))}
        </Box>
      )}

      {/* Stats */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <StatCard title="Tareas Hoy" value={resumen?.total ?? 0} icon={<AssignmentIcon sx={{ fontSize: 40 }} />} color="#1976d2" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard title="Cumplimiento" value={`${resumen?.porcentaje_cumplimiento?.toFixed(0) ?? 0}%`} icon={<CheckCircleIcon sx={{ fontSize: 40 }} />} color="#2e7d32" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard title="Conf. Pendientes" value={ordenesPendConf.length} icon={<WarningIcon sx={{ fontSize: 40 }} />} color="#ed6c02" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard title="Alertas Servicio" value={alertasOrdenes.length} icon={<TrendingIcon sx={{ fontSize: 40 }} />} color={alertasOrdenes.length > 0 ? '#d32f2f' : '#9c27b0'} />
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        {/* Asistentes Administrativos */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom color="success.main">
              Asistentes Administrativos ({admins.length})
            </Typography>
            {admins.length === 0 ? (
              <Typography color="text.secondary" variant="body2">Sin asistentes registrados</Typography>
            ) : admins.map(u => {
              const ordsPend = ordenesPendConf.filter(o => o.asistente_id === u.id)
              return (
                <Box key={u.id} sx={{ mb: 1.5, p: 1.5, bgcolor: 'grey.50', borderRadius: 1 }}>
                  <Box display="flex" justifyContent="space-between" alignItems="center">
                    <Typography fontWeight="bold" fontSize={14}>{u.full_name}</Typography>
                    {ordsPend.length > 0 && (
                      <Chip label={`${ordsPend.length} conf. pendientes`} size="small" color="warning" />
                    )}
                  </Box>
                  <Typography variant="caption" color="text.secondary">{u.username}</Typography>
                  <Box display="flex" gap={1} mt={0.5} flexWrap="wrap">
                    <Button size="small" variant="text" href={`/ordenes`}>Ver órdenes</Button>
                    <Button size="small" variant="text" href={`/tareas`}>Ver tareas</Button>
                  </Box>
                </Box>
              )
            })}
          </Paper>
        </Grid>

        {/* Asistentes Técnicos */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom color="warning.main">
              Asistentes Técnicos ({tecnicos.length})
            </Typography>
            {tecnicos.length === 0 ? (
              <Typography color="text.secondary" variant="body2">Sin asistentes registrados</Typography>
            ) : tecnicos.map(u => {
              const ordsPend = ordenesPendConf.filter(o => o.asistente_id === u.id)
              return (
                <Box key={u.id} sx={{ mb: 1.5, p: 1.5, bgcolor: 'grey.50', borderRadius: 1 }}>
                  <Box display="flex" justifyContent="space-between" alignItems="center">
                    <Typography fontWeight="bold" fontSize={14}>{u.full_name}</Typography>
                    {ordsPend.length > 0 && (
                      <Chip label={`${ordsPend.length} conf. pendientes`} size="small" color="warning" />
                    )}
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {u.username} {u.carpeta_tecnica && `· ${u.carpeta_tecnica}`}
                  </Typography>
                  <Box display="flex" gap={1} mt={0.5}>
                    <Button size="small" variant="text" href={`/ordenes`}>Ver órdenes</Button>
                    <Button size="small" variant="text" href={`/tareas`}>Ver tareas</Button>
                  </Box>
                </Box>
              )
            })}
          </Paper>
        </Grid>

        {/* Avance del proyecto */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>Avance del Proyecto</Typography>
            {proyecto && (
              <Box>
                <Typography color="text.secondary" variant="body2" gutterBottom>{proyecto.codigo}</Typography>
                <Box display="flex" alignItems="center" gap={2} mt={1}>
                  <LinearProgress variant="determinate" value={proyecto.porcentaje_avance || 0}
                    sx={{ flexGrow: 1, height: 12, borderRadius: 6 }} color="success" />
                  <Typography variant="h6" fontWeight="bold">{proyecto.porcentaje_avance || 0}%</Typography>
                </Box>
              </Box>
            )}
          </Paper>
        </Grid>

        {/* Cumplimiento tareas */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>Cumplimiento Equipo — Hoy</Typography>
            {resumen && (
              <Box>
                <Box display="flex" alignItems="center" gap={2} mt={1}>
                  <LinearProgress variant="determinate" value={resumen.porcentaje_cumplimiento}
                    sx={{ flexGrow: 1, height: 12, borderRadius: 6 }}
                    color={resumen.porcentaje_cumplimiento >= 80 ? 'success' : resumen.porcentaje_cumplimiento >= 50 ? 'warning' : 'error'} />
                  <Typography variant="h6" fontWeight="bold">{resumen.porcentaje_cumplimiento.toFixed(0)}%</Typography>
                </Box>
                <Box display="flex" gap={2} mt={2} flexWrap="wrap">
                  <Chip label={`✓ ${resumen.completadas} completadas`} color="success" size="small" />
                  <Chip label={`✗ ${resumen.no_cumplidas} no cumplidas`} color="error" size="small" />
                  <Chip label={`⏳ ${resumen.pendientes} pendientes`} color="warning" size="small" />
                </Box>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  )
}

function AsistenteDashboard() {
  const { user, isAsistenteTecnico } = useAuth()
  const [tareas, setTareas] = useState<any[]>([])
  const [ordenes, setOrdenes] = useState<OrdenServicio[]>([])
  const [loading, setLoading] = useState(true)
  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    Promise.all([
      tareasService.getMisTareas(today),
      ordenesService.getMisOrdenes(),
    ]).then(([t, o]) => {
      setTareas(t)
      setOrdenes(o)
    }).catch(console.error).finally(() => setLoading(false))
  }, [today])

  const pendientes = tareas.filter(t => !t.cumplida && t.estado !== 'no_cumplida')
  const completadas = tareas.filter(t => t.cumplida)
  const ordenesConAlerta = ordenes.filter(o => o.alerta != null)
  const ordenesPendDoc = ordenes.filter(o =>
    o.estado === 'activo' && !o.doc_informe_path && !o.doc_data_bruta_path && !o.doc_original_path
  )

  return (
    <Box>
      <Typography variant="h5" gutterBottom fontWeight="bold">
        Mi Panel — {new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}
      </Typography>
      <Typography color="text.secondary" gutterBottom>
        {user?.full_name} · {user?.role === 'asistente_administrativo' ? 'Asistente Administrativo' : 'Asistente Técnico'}
      </Typography>

      {/* Alertas de órdenes */}
      {ordenesConAlerta.map(o => (
        <Alert
          key={o.id}
          severity={o.alerta === 'vencido' || o.alerta === 'critico' ? 'error' :
                    o.alerta === 'nuevo_servicio' ? 'warning' : 'info'}
          sx={{ mb: 1 }}
        >
          <strong>{o.numero_orden ?? `Orden #${o.id}`}</strong> —{' '}
          {o.alerta === 'nuevo_servicio'
            ? `Quedan ${o.dias_restantes} días — tu IP debe solicitar el siguiente servicio`
            : o.alerta === 'vencido'
            ? `Venció hace ${Math.abs(o.dias_restantes ?? 0)} días — sube tus documentos`
            : `Vence el ${o.fecha_fin} (${o.dias_restantes} días)`}
          {' · '}
          <a href="/ordenes" style={{ color: 'inherit', fontWeight: 'bold' }}>Ver orden →</a>
        </Alert>
      ))}

      {loading ? <CircularProgress sx={{ mt: 2 }} /> : (
        <Grid container spacing={2} sx={{ mt: 1 }}>
          {/* Mis Tareas */}
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>Mis Tareas de Hoy</Typography>
              <Grid container spacing={1} sx={{ mb: 2 }}>
                <Grid item xs={4}>
                  <StatCard title="Total" value={tareas.length} icon={<AssignmentIcon sx={{ fontSize: 28 }} />} color="#1976d2" />
                </Grid>
                <Grid item xs={4}>
                  <StatCard title="Hechas" value={completadas.length} icon={<CheckCircleIcon sx={{ fontSize: 28 }} />} color="#2e7d32" />
                </Grid>
                <Grid item xs={4}>
                  <StatCard title="Pendientes" value={pendientes.length} icon={<WarningIcon sx={{ fontSize: 28 }} />} color="#ed6c02" />
                </Grid>
              </Grid>
              {pendientes.slice(0, 3).map(t => (
                <Box key={t.id} sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography fontSize={14}>{t.descripcion}</Typography>
                  <Chip label={t.prioridad} size="small"
                    color={t.prioridad === 'alta' ? 'error' : t.prioridad === 'media' ? 'warning' : 'default'} />
                </Box>
              ))}
              <Button variant="contained" href="/tareas" sx={{ mt: 2 }} size="small">
                Ir a Mis Tareas
              </Button>
            </Paper>
          </Grid>

          {/* Mis Órdenes de Servicio */}
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>Mis Órdenes de Servicio</Typography>
              {ordenes.length === 0 ? (
                <Typography color="text.secondary" variant="body2">No tienes órdenes activas</Typography>
              ) : ordenes.slice(0, 4).map(o => (
                <Box key={o.id} sx={{ mb: 1, p: 1, bgcolor: 'grey.50', borderRadius: 1 }}>
                  <Box display="flex" justifyContent="space-between">
                    <Typography fontSize={13} fontWeight="bold">
                      {o.numero_orden ?? `Orden #${o.id}`}
                    </Typography>
                    <Chip
                      label={o.conformidad_ip === true ? 'Conforme' : o.conformidad_ip === false ? 'Observado' : 'Pendiente conf.'}
                      size="small"
                      color={o.conformidad_ip === true ? 'success' : o.conformidad_ip === false ? 'error' : 'warning'}
                    />
                  </Box>
                  <Typography variant="caption" color="text.secondary" noWrap display="block">
                    {o.descripcion}
                  </Typography>
                  {o.estado === 'activo' && o.dias_restantes != null && (
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(100, Math.max(0, ((o.duracion_dias - (o.dias_restantes ?? 0)) / o.duracion_dias) * 100))}
                      color={o.dias_restantes <= 7 ? 'error' : o.dias_restantes <= 15 ? 'warning' : 'success'}
                      sx={{ mt: 0.5, height: 6, borderRadius: 3 }}
                    />
                  )}
                  {!o.doc_informe_path && o.estado === 'activo' && (
                    <Typography variant="caption" color="error.main">⚠ Faltan documentos</Typography>
                  )}
                </Box>
              ))}
              <Button variant="outlined" href="/ordenes" sx={{ mt: 1 }} size="small">
                Ver todas las órdenes
              </Button>
            </Paper>
          </Grid>
        </Grid>
      )}
    </Box>
  )
}

export default function Dashboard() {
  const { isMonitor, isIP, isAsistenteAdmin, isAsistenteTecnico } = useAuth()

  if (isMonitor) return <MonitorDashboard />
  if (isIP) return <IPDashboard />
  if (isAsistenteAdmin || isAsistenteTecnico) return <AsistenteDashboard />

  return (
    <Box>
      <Typography variant="h5">Dashboard</Typography>
      <Typography color="text.secondary">Bienvenido al Sistema GIMAECC</Typography>
    </Box>
  )
}
