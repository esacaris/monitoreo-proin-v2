import { useState, useEffect } from 'react'
import {
  Box, Button, Chip, CircularProgress, Paper, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Typography, Alert,
  LinearProgress, Tooltip,
} from '@mui/material'
import { Add as AddIcon, FolderOpen as FolderIcon } from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import FormDialog, { Campo } from '../components/FormDialog'
import proyectoService, { Proyecto } from '../services/proyectoService'

const ESTADO_LABELS: Record<string, string> = {
  en_ejecucion: 'En Ejecución',
  finalizado: 'Finalizado',
  suspendido: 'Suspendido',
  formulacion: 'En Formulación',
}

const ESTADO_COLORS: Record<string, 'success' | 'default' | 'warning' | 'info'> = {
  en_ejecucion: 'success',
  finalizado: 'default',
  suspendido: 'warning',
  formulacion: 'info',
}

const CAMPOS: Campo[] = [
  { name: 'codigo', label: 'Código', required: true },
  { name: 'titulo', label: 'Título', type: 'multiline', required: true },
  { name: 'linea_investigacion', label: 'Línea de investigación' },
  { name: 'facultad', label: 'Facultad' },
  { name: 'laboratorio', label: 'Laboratorio' },
  { name: 'objetivo_general', label: 'Objetivo general', type: 'multiline' },
  { name: 'fecha_inicio', label: 'Fecha de inicio', type: 'date', required: true },
  { name: 'fecha_fin', label: 'Fecha de fin', type: 'date', required: true },
]

export default function Proyectos() {
  const navigate = useNavigate()
  const { isMonitor, recargarProyectos } = useAuth()
  const [nuevo, setNuevo] = useState(false)
  const [proyectos, setProyectos] = useState<Proyecto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    proyectoService.getAll()
      .then(setProyectos)
      .catch(() => setError('No se pudieron cargar los proyectos.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight="bold">Proyectos de Investigación</Typography>
        {isMonitor && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setNuevo(true)}>
            Nuevo Proyecto
          </Button>
        )}
      </Box>

      <FormDialog
        open={nuevo}
        title="Nuevo proyecto"
        campos={CAMPOS}
        onClose={() => setNuevo(false)}
        onSubmit={async datos => {
          await proyectoService.create(datos as any)
          setProyectos(await proyectoService.getAll())
          recargarProyectos()
        }}
      />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
      ) : proyectos.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center' }}>
          <FolderIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
          <Typography color="text.secondary">No hay proyectos disponibles.</Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 'bold', bgcolor: 'grey.50' } }}>
                <TableCell>Código</TableCell>
                <TableCell>Título</TableCell>
                <TableCell>Fecha Inicio</TableCell>
                <TableCell>Fecha Fin</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {proyectos.map((p) => (
                <TableRow
                  key={p.id}
                  hover
                  sx={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/proyectos/${p.id}`)}
                >
                  <TableCell>
                    <Typography variant="body2" fontFamily="monospace" fontWeight="bold">
                      {p.codigo}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Tooltip title={p.titulo}>
                      <Typography variant="body2" sx={{ maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.titulo}
                      </Typography>
                    </Tooltip>
                  </TableCell>
                  <TableCell>{p.fecha_inicio ? new Date(p.fecha_inicio).toLocaleDateString('es-PE') : '—'}</TableCell>
                  <TableCell>{p.fecha_fin ? new Date(p.fecha_fin).toLocaleDateString('es-PE') : '—'}</TableCell>
                  <TableCell>
                    <Chip
                      label={ESTADO_LABELS[p.estado] ?? p.estado}
                      color={ESTADO_COLORS[p.estado] ?? 'default'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Button size="small" onClick={(e) => { e.stopPropagation(); navigate(`/proyectos/${p.id}`) }}>
                      Ver detalles
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  )
}
