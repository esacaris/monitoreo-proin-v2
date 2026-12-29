import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { mensajeError } from '../services/errores'
import FormDialog, { Campo } from './FormDialog'

interface Gasto {
  id: number; descripcion_gasto: string; importe_total: number; clasificador?: string
  num_os_oc?: string; registro_siaf?: string; fase?: string
}
interface Programacion { id: number; denominacion_gasto: string; mes: number; monto_programado: number }

const soles = (v: number) => `S/ ${v.toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

const CAMPOS_GASTO: Campo[] = [
  { name: 'descripcion_gasto', label: 'Descripción del gasto', required: true },
  { name: 'importe_total', label: 'Importe (S/)', type: 'number', required: true },
  { name: 'clasificador', label: 'Clasificador' },
  { name: 'num_os_oc', label: 'N° de orden (servicio o compra)' },
  { name: 'registro_siaf', label: 'Registro SIAF' },
  { name: 'fase', label: 'Fase', options: ['compromiso', 'devengado', 'conformidad', 'pagado'].map(v => ({ value: v, label: v })) },
]
const CAMPOS_PROG: Campo[] = [
  { name: 'denominacion_gasto', label: 'Concepto', required: true },
  { name: 'mes', label: 'Mes del proyecto (1, 2, 3…)', type: 'number', required: true },
  { name: 'monto_programado', label: 'Monto programado (S/)', type: 'number', required: true },
  { name: 'clasificador', label: 'Clasificador' },
]

export default function ProyectoPresupuesto({ proyectoId }: { proyectoId: number }) {
  const { isMonitor, isIP, isAsistenteAdmin } = useAuth()
  const [gastos, setGastos] = useState<Gasto[]>([])
  const [programado, setProgramado] = useState<Programacion[]>([])
  const [dialogo, setDialogo] = useState<'gasto' | 'programacion' | null>(null)
  const [error, setError] = useState('')

  const cargar = () => {
    Promise.all([api.get(`/gastos/proyecto/${proyectoId}`), api.get(`/gastos/programacion/${proyectoId}`)])
      .then(([g, p]) => { setGastos(g.data); setProgramado(p.data) })
      .catch(e => setError(mensajeError(e)))
  }
  useEffect(cargar, [proyectoId])

  const totalGasto = gastos.reduce((s, g) => s + g.importe_total, 0)
  const totalProg = programado.reduce((s, p) => s + p.monto_programado, 0)

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box display="flex" gap={2} alignItems="center" flexWrap="wrap" mb={2}>
        <Chip label={`Programado: ${soles(totalProg)}`} />
        <Chip label={`Ejecutado: ${soles(totalGasto)}`} color={totalProg && totalGasto > totalProg ? 'error' : 'primary'} />
        {totalProg > 0 && <Chip label={`Saldo: ${soles(totalProg - totalGasto)}`} variant="outlined" />}
        {(isMonitor || isIP || isAsistenteAdmin) && (
          <Button size="small" variant="contained" onClick={() => setDialogo('gasto')}>Registrar gasto</Button>
        )}
        {(isMonitor || isIP) && (
          <Button size="small" variant="outlined" onClick={() => setDialogo('programacion')}>Programar presupuesto</Button>
        )}
      </Box>
      {gastos.length === 0 ? (
        <Typography color="text.secondary" textAlign="center" py={3}>Sin gastos registrados.</Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Descripción</TableCell><TableCell>Clasificador</TableCell><TableCell>Orden</TableCell>
                <TableCell>SIAF</TableCell><TableCell>Fase</TableCell><TableCell align="right">Importe</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {gastos.map(g => (
                <TableRow key={g.id}>
                  <TableCell>{g.descripcion_gasto}</TableCell><TableCell>{g.clasificador ?? '—'}</TableCell>
                  <TableCell>{g.num_os_oc ?? '—'}</TableCell><TableCell>{g.registro_siaf ?? '—'}</TableCell>
                  <TableCell>{g.fase ?? '—'}</TableCell><TableCell align="right">{soles(g.importe_total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <FormDialog
        open={dialogo !== null}
        title={dialogo === 'gasto' ? 'Registrar gasto' : 'Programar presupuesto'}
        campos={dialogo === 'gasto' ? CAMPOS_GASTO : CAMPOS_PROG}
        onClose={() => setDialogo(null)}
        onSubmit={async datos => {
          await api.post(dialogo === 'gasto' ? '/gastos/' : '/gastos/programacion', { ...datos, proyecto_id: proyectoId })
          cargar()
        }}
      />
    </Box>
  )
}
