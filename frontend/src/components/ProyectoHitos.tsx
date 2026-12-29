import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Chip, LinearProgress, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Typography,
} from '@mui/material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { mensajeError } from '../services/errores'
import FormDialog, { Campo } from './FormDialog'

interface Hito {
  id: number; numero_hito: number; descripcion?: string; fecha_inicio?: string
  fecha_fin?: string; estado: string; porcentaje_avance_hito: number
  porcentaje_avance_fisico: number; porcentaje_avance_financiero: number
}

const ESTADOS = [
  { value: 'en_curso', label: 'En curso' },
  { value: 'observado', label: 'Observado' },
  { value: 'cerrado', label: 'Cerrado' },
]

const CAMPOS: Campo[] = [
  { name: 'descripcion', label: 'Descripción', type: 'multiline', required: true },
  { name: 'fecha_inicio', label: 'Fecha de inicio', type: 'date' },
  { name: 'fecha_fin', label: 'Fecha límite', type: 'date', required: true },
  { name: 'porcentaje_avance_hito', label: 'Avance del hito (%)', type: 'number' },
  { name: 'porcentaje_avance_financiero', label: 'Avance financiero (%)', type: 'number' },
  { name: 'estado', label: 'Estado', options: ESTADOS },
]

export default function ProyectoHitos({ proyectoId }: { proyectoId: number }) {
  const { isMonitor, isIP } = useAuth()
  const puedeEditar = isMonitor || isIP
  const [hitos, setHitos] = useState<Hito[]>([])
  const [editando, setEditando] = useState<Hito | 'nuevo' | null>(null)
  const [error, setError] = useState('')

  const cargar = () => {
    api.get(`/hitos/proyecto/${proyectoId}`)
      .then(r => setHitos([...r.data].sort((a: Hito, b: Hito) => a.numero_hito - b.numero_hito)))
      .catch(e => setError(mensajeError(e)))
  }
  useEffect(cargar, [proyectoId])

  const guardar = async (datos: Record<string, any>) => {
    if (editando === 'nuevo') {
      const numero = Math.max(0, ...hitos.map(h => h.numero_hito)) + 1
      await api.post('/hitos/', { ...datos, numero_hito: numero, proyecto_id: proyectoId })
    } else if (editando) {
      await api.put(`/hitos/${editando.id}`, datos)
    }
    cargar()
  }

  const hoy = new Date().toISOString().slice(0, 10)
  const atrasado = (h: Hito) => !!h.fecha_fin && h.fecha_fin < hoy && h.estado !== 'cerrado' && h.porcentaje_avance_hito < 100

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {puedeEditar && <Button variant="contained" size="small" onClick={() => setEditando('nuevo')} sx={{ mb: 1 }}>Nuevo hito</Button>}
      {hitos.length === 0 ? (
        <Typography color="text.secondary" textAlign="center" py={3}>Sin hitos registrados.</Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>#</TableCell><TableCell>Descripción</TableCell><TableCell>Avance</TableCell>
                <TableCell>Fecha límite</TableCell><TableCell>Estado</TableCell><TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {hitos.map(h => (
                <TableRow key={h.id}>
                  <TableCell>{h.numero_hito}</TableCell>
                  <TableCell>{h.descripcion}</TableCell>
                  <TableCell sx={{ minWidth: 120 }}>
                    <Box display="flex" alignItems="center" gap={1}>
                      <LinearProgress value={h.porcentaje_avance_hito} variant="determinate" sx={{ flexGrow: 1 }} />
                      <Typography variant="caption">{h.porcentaje_avance_hito}%</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    {h.fecha_fin ?? '—'}
                    {atrasado(h) && <Chip size="small" color="error" label="Atrasado" sx={{ ml: 1 }} />}
                  </TableCell>
                  <TableCell>{ESTADOS.find(e => e.value === h.estado)?.label ?? h.estado}</TableCell>
                  <TableCell>{puedeEditar && <Button size="small" onClick={() => setEditando(h)}>Actualizar</Button>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <FormDialog
        open={editando !== null}
        title={editando === 'nuevo' ? 'Nuevo hito' : `Actualizar hito ${editando?.numero_hito ?? ''}`}
        campos={CAMPOS}
        inicial={editando === 'nuevo' || !editando ? { estado: 'en_curso' } : editando}
        onClose={() => setEditando(null)}
        onSubmit={guardar}
      />
    </Box>
  )
}
