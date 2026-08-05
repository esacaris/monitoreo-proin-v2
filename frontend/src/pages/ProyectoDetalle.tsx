import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress,
  Grid, LinearProgress, Paper, Tab, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tabs, Typography,
} from '@mui/material'
import {
  ArrowBack as BackIcon,
} from '@mui/icons-material'
import proyectoService, { Proyecto } from '../services/proyectoService'
import api from '../services/api'

interface TabPanelProps { children?: React.ReactNode; index: number; value: number }
function TabPanel({ children, value, index }: TabPanelProps) {
  return <div hidden={value !== index}>{value === index && <Box sx={{ p: 3 }}>{children}</Box>}</div>
}

interface Hito {
  id: number; numero_hito: number; descripcion: string; fecha_inicio: string
  fecha_fin: string; estado: string; porcentaje_avance_hito: number
}

interface Actividad {
  id: number; descripcion: string; estado: string
  meses?: { mes: number; programado: boolean; ejecutado: boolean; porcentaje_avance: number }[]
}

interface Compra {
  id: number; descripcion: string; tipo: string; costo_referencial?: number
  costo_total?: number; etapa_actual: string; created_at: string
}

interface InventarioItem {
  id: number; descripcion: string; cantidad: number; tipo?: string
  evaluacion?: string; responsable?: string
}

const ESTADO_HITO_COLOR: Record<string, 'success' | 'warning' | 'default' | 'error'> = {
  completado: 'success', en_progreso: 'warning', pendiente: 'default', retrasado: 'error',
}

const ESTADO_ETAPA: Record<string, string> = {
  emision_oficio: 'Emisión Oficio', igi: 'IGI', vicerrectorado: 'Vicerrectorado',
  dga: 'DGA', abastecimiento: 'Abastecimiento', presupuesto: 'Presupuesto',
  planificacion: 'Planificación', estudio_mercado: 'Estudio Mercado',
  emision_orden: 'Emisión Orden', recepcion_almacen: 'Recepción Almacén',
  informe_culminacion: 'Informe Culminación', conformidad: 'Conformidad',
}

export default function ProyectoDetalle() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [tab, setTab] = useState(0)
  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [resumen, setResumen] = useState<any>(null)
  const [hitos, setHitos] = useState<Hito[]>([])
  const [actividades, setActividades] = useState<Actividad[]>([])
  const [compras, setCompras] = useState<Compra[]>([])
  const [inventario, setInventario] = useState<InventarioItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    const pid = Number(id)
    Promise.all([
      proyectoService.getById(pid),
      proyectoService.getResumen(pid).catch(() => null),
    ]).then(([p, r]) => {
      setProyecto(p)
      setResumen(r)
    }).catch(() => setError('No se pudo cargar el proyecto.'))
    .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    if (!id || !proyecto) return
    const pid = Number(id)
    if (tab === 1) {
      api.get(`/hitos/proyecto/${pid}`).then(r => setHitos(r.data)).catch(() => {})
    } else if (tab === 2) {
      api.get(`/actividades/proyecto/${pid}`).then(r => setActividades(r.data)).catch(() => {})
    } else if (tab === 4) {
      api.get(`/compras/proyecto/${pid}`).then(r => setCompras(r.data)).catch(() => {})
    } else if (tab === 5) {
      Promise.all([
        api.get(`/inventarios/materiales/${pid}`),
        api.get(`/inventarios/insumos/${pid}`),
      ]).then(([m, i]) => setInventario([...m.data, ...i.data])).catch(() => {})
    }
  }, [tab, id, proyecto])

  if (loading) return <Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box>
  if (error) return <Alert severity="error">{error}</Alert>
  if (!proyecto) return <Alert severity="warning">Proyecto no encontrado.</Alert>

  const fechaInicio = proyecto.fecha_inicio ? new Date(proyecto.fecha_inicio) : null
  const fechaFin = proyecto.fecha_fin ? new Date(proyecto.fecha_fin) : null
  const hoy = new Date()
  let avanceTemporal = 0
  if (fechaInicio && fechaFin) {
    const total = fechaFin.getTime() - fechaInicio.getTime()
    const transcurrido = Math.max(0, hoy.getTime() - fechaInicio.getTime())
    avanceTemporal = Math.min(100, Math.round((transcurrido / total) * 100))
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={3}>
        <Box>
          <Button startIcon={<BackIcon />} onClick={() => navigate('/proyectos')} sx={{ mb: 1 }} size="small">
            Volver
          </Button>
          <Typography variant="h5" fontWeight="bold">{proyecto.titulo}</Typography>
          <Typography variant="body2" color="text.secondary" fontFamily="monospace">{proyecto.codigo}</Typography>
        </Box>
      </Box>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} md={3}>
          <Card>
            <CardContent sx={{ pb: '12px !important' }}>
              <Typography variant="caption" color="text.secondary">Avance temporal</Typography>
              <Typography variant="h5" fontWeight="bold">{avanceTemporal}%</Typography>
              <LinearProgress value={avanceTemporal} variant="determinate" sx={{ mt: 1 }} />
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={3}>
          <Card>
            <CardContent sx={{ pb: '12px !important' }}>
              <Typography variant="caption" color="text.secondary">Hitos</Typography>
              <Typography variant="h5" fontWeight="bold">{resumen?.total_hitos ?? '—'}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={3}>
          <Card>
            <CardContent sx={{ pb: '12px !important' }}>
              <Typography variant="caption" color="text.secondary">Actividades</Typography>
              <Typography variant="h5" fontWeight="bold">{resumen?.total_actividades ?? '—'}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={3}>
          <Card>
            <CardContent sx={{ pb: '12px !important' }}>
              <Typography variant="caption" color="text.secondary">Estado</Typography>
              <Box mt={0.5}>
                <Chip
                  label={proyecto.estado === 'en_ejecucion' ? 'En Ejecución' : proyecto.estado}
                  color={proyecto.estado === 'en_ejecucion' ? 'success' : 'default'}
                  size="small"
                />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Paper>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab label="General" />
          <Tab label="Hitos" />
          <Tab label="Actividades" />
          <Tab label="Presupuesto" />
          <Tab label="Compras" />
          <Tab label="Inventarios" />
          <Tab label="Informes" />
        </Tabs>

        <TabPanel value={tab} index={0}>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>Línea de Investigación</Typography>
              <Typography gutterBottom>{proyecto.linea_investigacion || '—'}</Typography>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom sx={{ mt: 2 }}>Facultad / Lab</Typography>
              <Typography>{proyecto.facultad || '—'} {proyecto.laboratorio ? `· ${proyecto.laboratorio}` : ''}</Typography>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>Período</Typography>
              <Typography>
                {fechaInicio?.toLocaleDateString('es-PE')} — {fechaFin?.toLocaleDateString('es-PE')}
              </Typography>
            </Grid>
            {proyecto.objetivo_general && (
              <Grid item xs={12}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>Objetivo General</Typography>
                <Typography>{proyecto.objetivo_general}</Typography>
              </Grid>
            )}
            {proyecto.justificacion && (
              <Grid item xs={12}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>Justificación</Typography>
                <Typography>{proyecto.justificacion}</Typography>
              </Grid>
            )}
          </Grid>
        </TabPanel>

        <TabPanel value={tab} index={1}>
          {hitos.length === 0 ? (
            <Typography color="text.secondary" textAlign="center" py={3}>Sin hitos registrados.</Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>#</TableCell>
                    <TableCell>Descripción</TableCell>
                    <TableCell>Avance</TableCell>
                    <TableCell>Fecha Fin</TableCell>
                    <TableCell>Estado</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {hitos.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell>{h.numero_hito}</TableCell>
                      <TableCell>{h.descripcion}</TableCell>
                      <TableCell sx={{ minWidth: 120 }}>
                        <Box display="flex" alignItems="center" gap={1}>
                          <LinearProgress value={h.porcentaje_avance_hito} variant="determinate" sx={{ flexGrow: 1 }} />
                          <Typography variant="caption">{h.porcentaje_avance_hito}%</Typography>
                        </Box>
                      </TableCell>
                      <TableCell>{h.fecha_fin ? new Date(h.fecha_fin).toLocaleDateString('es-PE') : '—'}</TableCell>
                      <TableCell>
                        <Chip label={h.estado} color={ESTADO_HITO_COLOR[h.estado] ?? 'default'} size="small" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </TabPanel>

        <TabPanel value={tab} index={2}>
          {actividades.length === 0 ? (
            <Typography color="text.secondary" textAlign="center" py={3}>Sin actividades registradas.</Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Actividad</TableCell>
                    <TableCell>Meses programados</TableCell>
                    <TableCell>Estado</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {actividades.map((a) => {
                    const mesesProg = a.meses?.filter(m => m.programado).map(m => m.mes) ?? []
                    const avgAvance = a.meses?.length
                      ? Math.round(a.meses.reduce((s, m) => s + m.porcentaje_avance, 0) / a.meses.length)
                      : 0
                    return (
                      <TableRow key={a.id}>
                        <TableCell>{a.descripcion}</TableCell>
                        <TableCell>
                          {mesesProg.length > 0
                            ? `Mes ${mesesProg[0]}–${mesesProg[mesesProg.length - 1]} (${avgAvance}%)`
                            : '—'}
                        </TableCell>
                        <TableCell>
                          <Chip label={a.estado} size="small" color={a.estado === 'completada' ? 'success' : 'default'} />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </TabPanel>

        <TabPanel value={tab} index={3}>
          <Typography color="text.secondary" textAlign="center" py={3}>
            El seguimiento presupuestario detallado está disponible en la sección de Compras y Gastos.
          </Typography>
        </TabPanel>

        <TabPanel value={tab} index={4}>
          {compras.length === 0 ? (
            <Typography color="text.secondary" textAlign="center" py={3}>Sin solicitudes de compra/servicio.</Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Descripción</TableCell>
                    <TableCell>Tipo</TableCell>
                    <TableCell>Monto Est.</TableCell>
                    <TableCell>Etapa Actual</TableCell>
                    <TableCell>Fecha</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {compras.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>{c.descripcion}</TableCell>
                      <TableCell>
                        <Chip label={c.tipo === 'bien' ? 'Bien' : 'Servicio'} size="small"
                          color={c.tipo === 'bien' ? 'info' : 'secondary'} />
                      </TableCell>
                      <TableCell>{c.costo_referencial ? `S/ ${c.costo_referencial.toLocaleString('es-PE')}` : '—'}</TableCell>
                      <TableCell>{ESTADO_ETAPA[c.etapa_actual] ?? c.etapa_actual}</TableCell>
                      <TableCell>{new Date(c.created_at).toLocaleDateString('es-PE')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </TabPanel>

        <TabPanel value={tab} index={5}>
          {inventario.length === 0 ? (
            <Typography color="text.secondary" textAlign="center" py={3}>Sin items de inventario.</Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Descripción</TableCell>
                    <TableCell>Tipo</TableCell>
                    <TableCell>Cantidad</TableCell>
                    <TableCell>Evaluación</TableCell>
                    <TableCell>Responsable</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {inventario.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{item.descripcion}</TableCell>
                      <TableCell>{item.tipo || '—'}</TableCell>
                      <TableCell>{item.cantidad}</TableCell>
                      <TableCell>
                        <Chip label={item.evaluacion || '—'} size="small"
                          color={item.evaluacion === 'C' ? 'success' : item.evaluacion === 'NC' ? 'error' : 'default'} />
                      </TableCell>
                      <TableCell>{item.responsable || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </TabPanel>

        <TabPanel value={tab} index={6}>
          <Typography color="text.secondary" textAlign="center" py={3}>
            Los informes técnicos y trimestrales se gestionan en la sección{' '}
            <Button size="small" onClick={() => navigate('/informes')}>Informes</Button>.
          </Typography>
        </TabPanel>
      </Paper>
    </Box>
  )
}
