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

function IPDashboard() {
  const { proyectoId } = useAuth()
  const [resumen, setResumen] = useState<TareaResumen | null>(null)
  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [loading, setLoading] = useState(true)
  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    if (!proyectoId) return
    Promise.all([
      api.get(`/proyectos/${proyectoId}`),
      tareasService.getResumen(proyectoId, today),
    ]).then(([pr, tr]) => {
      setProyecto(pr.data)
      setResumen(tr)
    }).catch(console.error).finally(() => setLoading(false))
  }, [proyectoId, today])

  if (loading) return <CircularProgress />

  return (
    <Box>
      <Typography variant="h5" gutterBottom fontWeight="bold">
        {proyecto?.nombre ?? 'Mi Proyecto'}
      </Typography>
      <Typography color="text.secondary" gutterBottom>Investigador Principal</Typography>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <StatCard title="Tareas Hoy" value={resumen?.total ?? 0} icon={<AssignmentIcon sx={{ fontSize: 40 }} />} color="#1976d2" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard title="Completadas" value={resumen?.completadas ?? 0} icon={<CheckCircleIcon sx={{ fontSize: 40 }} />} color="#2e7d32" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard title="Pendientes" value={resumen?.pendientes ?? 0} icon={<WarningIcon sx={{ fontSize: 40 }} />} color="#ed6c02" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard title="Cumplimiento" value={`${resumen?.porcentaje_cumplimiento?.toFixed(0) ?? 0}%`} icon={<TrendingIcon sx={{ fontSize: 40 }} />} color="#9c27b0" />
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>Avance del Proyecto</Typography>
            {proyecto && (
              <Box>
                <Typography color="text.secondary" variant="body2" gutterBottom>
                  {proyecto.codigo}
                </Typography>
                <Box display="flex" alignItems="center" gap={2} mt={1}>
                  <LinearProgress
                    variant="determinate"
                    value={proyecto.porcentaje_avance || 0}
                    sx={{ flexGrow: 1, height: 12, borderRadius: 6 }}
                    color="success"
                  />
                  <Typography variant="h6" fontWeight="bold">
                    {proyecto.porcentaje_avance || 0}%
                  </Typography>
                </Box>
              </Box>
            )}
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>Cumplimiento Equipo — Hoy</Typography>
            {resumen && (
              <Box>
                <Box display="flex" alignItems="center" gap={2} mt={1}>
                  <LinearProgress
                    variant="determinate"
                    value={resumen.porcentaje_cumplimiento}
                    sx={{ flexGrow: 1, height: 12, borderRadius: 6 }}
                    color={resumen.porcentaje_cumplimiento >= 80 ? 'success' : resumen.porcentaje_cumplimiento >= 50 ? 'warning' : 'error'}
                  />
                  <Typography variant="h6" fontWeight="bold">
                    {resumen.porcentaje_cumplimiento.toFixed(0)}%
                  </Typography>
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
  const { user } = useAuth()
  const [tareas, setTareas] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    tareasService.getMisTareas(today)
      .then(setTareas)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [today])

  const pendientes = tareas.filter(t => !t.cumplida && t.estado !== 'no_cumplida')
  const completadas = tareas.filter(t => t.cumplida)

  return (
    <Box>
      <Typography variant="h5" gutterBottom fontWeight="bold">
        Mis Tareas — {new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}
      </Typography>
      <Typography color="text.secondary" gutterBottom>
        {user?.full_name} · {user?.role === 'asistente_administrativo' ? 'Asistente Administrativo' : 'Asistente Técnico'}
      </Typography>

      {loading ? <CircularProgress /> : (
        <Box>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={4}>
              <StatCard title="Total" value={tareas.length} icon={<AssignmentIcon sx={{ fontSize: 36 }} />} color="#1976d2" />
            </Grid>
            <Grid item xs={4}>
              <StatCard title="Completadas" value={completadas.length} icon={<CheckCircleIcon sx={{ fontSize: 36 }} />} color="#2e7d32" />
            </Grid>
            <Grid item xs={4}>
              <StatCard title="Pendientes" value={pendientes.length} icon={<WarningIcon sx={{ fontSize: 36 }} />} color="#ed6c02" />
            </Grid>
          </Grid>

          {pendientes.length === 0 && completadas.length === 0 && (
            <Alert severity="info">No tienes tareas asignadas para hoy.</Alert>
          )}

          {pendientes.length > 0 && (
            <Paper sx={{ p: 2, mb: 2 }}>
              <Typography variant="h6" color="warning.main" gutterBottom>Pendientes</Typography>
              {pendientes.map(t => (
                <Box key={t.id} sx={{ py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography>{t.descripcion}</Typography>
                  {t.objetivo_relacionado && (
                    <Typography variant="caption" color="text.secondary">{t.objetivo_relacionado}</Typography>
                  )}
                  <Box mt={0.5}>
                    <Chip label={t.prioridad} size="small"
                      color={t.prioridad === 'alta' ? 'error' : t.prioridad === 'media' ? 'warning' : 'default'} />
                    {t.hora_limite && <Chip label={`Límite: ${t.hora_limite}`} size="small" sx={{ ml: 1 }} />}
                  </Box>
                </Box>
              ))}
              <Button variant="contained" href="/tareas" sx={{ mt: 2 }} size="small">
                Ir a Mis Tareas
              </Button>
            </Paper>
          )}

          {completadas.length > 0 && (
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" color="success.main" gutterBottom>Completadas hoy</Typography>
              {completadas.map(t => (
                <Box key={t.id} sx={{ py: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CheckCircleIcon color="success" fontSize="small" />
                  <Typography>{t.descripcion}</Typography>
                </Box>
              ))}
            </Paper>
          )}
        </Box>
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
