import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Alert, Box, Button, Chip, CircularProgress, LinearProgress, Paper, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { mensajeError } from '../services/errores'

export interface FilaPanel {
  id: number; codigo: string; titulo: string
  avance_fisico: number | null; avance_temporal: number
  presupuesto_programado: number; presupuesto_ejecutado: number; ejecucion_pct: number | null
  hitos_atrasados: number; ordenes_vencidas: number; informes_pendientes: number
  cumplimiento_tareas_30d: number | null
  semaforo: 'verde' | 'ambar' | 'rojo'; motivos: string[]
}

interface Pendiente {
  tipo: 'orden' | 'informe' | 'tarea' | 'trámite'; id: number; proyecto: string; proyecto_id: number
  titulo: string; autor?: string; ruta: string
}

const SEMAFORO = {
  verde: { label: 'Al día', color: 'success' as const },
  ambar: { label: 'Atención', color: 'warning' as const },
  rojo: { label: 'Crítico', color: 'error' as const },
}

const pct = (v: number | null) => (v == null ? 'Sin datos' : `${v}%`)

function Barra({ valor }: { valor: number | null }) {
  if (valor == null) return <Typography variant="caption" color="text.secondary">Sin datos</Typography>
  return (
    <Box display="flex" alignItems="center" gap={1} minWidth={100}>
      <LinearProgress variant="determinate" value={Math.min(100, valor)} sx={{ flexGrow: 1, height: 8, borderRadius: 4 }} />
      <Typography variant="caption">{valor}%</Typography>
    </Box>
  )
}

/** Semáforo de proyectos y bandeja de pendientes de VB (Monitor e IP). */
export default function PanelGestion() {
  const { elegirProyecto } = useAuth()
  const [filas, setFilas] = useState<FilaPanel[] | null>(null)
  const [personal, setPersonal] = useState<Record<string, number>>({})
  const [pendientes, setPendientes] = useState<Pendiente[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.get('/gestion/panel'), api.get('/gestion/pendientes')])
      .then(([p, q]) => { setFilas(p.data.proyectos); setPersonal(p.data.personal); setPendientes(q.data) })
      .catch(e => setError(mensajeError(e, 'No se pudo cargar el panel')))
  }, [])

  if (error) return <Alert severity="error">{error}</Alert>
  if (!filas) return <CircularProgress />

  return (
    <Box mb={3}>
      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="h6" gutterBottom>Semáforo de proyectos</Typography>
        <Typography variant="caption" color="text.secondary">
          {personal.investigador_principal ?? 0} investigadores · {personal.asistente_administrativo ?? 0} asist.
          administrativos · {personal.asistente_tecnico ?? 0} asist. técnicos
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Proyecto</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Avance físico</TableCell>
                <TableCell>Plazo transcurrido</TableCell>
                <TableCell>Presupuesto</TableCell>
                <TableCell>Tareas (30 días)</TableCell>
                <TableCell>Qué atender</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filas.map(f => (
                <TableRow key={f.id} hover>
                  <TableCell>
                    <Button size="small" component={Link} to={`/proyectos/${f.id}`} onClick={() => elegirProyecto(f.id)}>
                      {f.codigo}
                    </Button>
                    <Typography variant="caption" display="block" sx={{ maxWidth: 220 }} noWrap title={f.titulo}>{f.titulo}</Typography>
                  </TableCell>
                  <TableCell><Chip size="small" {...SEMAFORO[f.semaforo]} /></TableCell>
                  <TableCell><Barra valor={f.avance_fisico} /></TableCell>
                  <TableCell><Barra valor={f.avance_temporal} /></TableCell>
                  <TableCell>
                    {pct(f.ejecucion_pct)}
                    <Typography variant="caption" display="block" color="text.secondary">
                      S/ {f.presupuesto_ejecutado.toLocaleString('es-PE')} de {f.presupuesto_programado.toLocaleString('es-PE')}
                    </Typography>
                  </TableCell>
                  <TableCell>{pct(f.cumplimiento_tareas_30d)}</TableCell>
                  <TableCell>
                    {f.motivos.length === 0 ? '—' : f.motivos.map(m => (
                      <Typography key={m} variant="caption" display="block">• {m}</Typography>
                    ))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>Esperan su conformidad ({pendientes.length})</Typography>
        {pendientes.length === 0 && <Typography color="text.secondary" variant="body2">No hay nada pendiente.</Typography>}
        {pendientes.slice(0, 15).map(p => (
          <Box key={`${p.tipo}-${p.id}`} display="flex" gap={1} alignItems="center" py={0.5} flexWrap="wrap">
            <Chip size="small" label={p.tipo} variant="outlined" />
            <Chip size="small" label={p.proyecto} />
            <Typography variant="body2" sx={{ flexGrow: 1 }}>{p.titulo}{p.autor ? ` — ${p.autor}` : ''}</Typography>
            <Button size="small" component={Link} to={p.ruta} onClick={() => elegirProyecto(p.proyecto_id)}>Revisar</Button>
          </Box>
        ))}
      </Paper>
    </Box>
  )
}
