import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { mensajeError } from '../services/errores'

interface Resumen {
  id: number; tipo: string; asunto: string; estado: string; proyecto: string
  creado_por_id: number; creado_por: string; updated_at: string
  etapa?: { oficina: string; desde?: string } | null
  aviso_monitor: boolean; aviso_usuario: boolean
}
interface Detalle extends Resumen {
  eventos: {
    id: number; accion: string; mensaje?: string; autor: string; created_at: string
    adjuntos: { id: number; nombre: string; tamano: number }[]
  }[]
  compra?: {
    id: number; etapa_actual: string
    etapas: { oficina: string; estado: string; fecha_ingreso?: string; fecha_salida?: string; observaciones?: string }[]
  } | null
}

const ESTADOS: Record<string, { label: string; color: 'warning' | 'error' | 'info' | 'success' }> = {
  enviado: { label: 'Por revisar', color: 'warning' },
  observado: { label: 'Observado', color: 'error' },
  en_tramite: { label: 'En trámite', color: 'info' },
  atendido: { label: 'Atendido', color: 'success' },
  rechazado: { label: 'Rechazado', color: 'error' },
}
const OFICINAS: Record<string, string> = {
  emision_oficio: 'Emisión de oficio', igi: 'DIGIN', vicerrectorado: 'Vicerrectorado', dga: 'DGA',
  abastecimiento: 'Abastecimiento', presupuesto: 'Presupuesto', planificacion: 'Planificación',
  estudio_mercado: 'Estudio de mercado', emision_orden: 'Emisión de orden',
  recepcion_almacen: 'Recepción en almacén', informe_culminacion: 'Informe de culminación', conformidad: 'Conformidad',
}
const TIPOS: Record<string, string> = { servicio: 'Pedido de servicio', bien: 'Pedido de compra' }
const fecha = (v?: string) => (v ? new Date(v.length === 10 ? `${v}T00:00:00` : v).toLocaleDateString('es-PE') : '—')

function Adjuntos({ archivos, setArchivos }: { archivos: File[]; setArchivos: (f: File[]) => void }) {
  return (
    <Box my={1}>
      <Button variant="outlined" component="label" size="small">
        Adjuntar documentos
        <input type="file" hidden multiple onChange={e => {
          setArchivos([...archivos, ...Array.from(e.target.files ?? [])])
          e.target.value = ''
        }} />
      </Button>
      {archivos.map((f, i) => (
        <Chip key={`${f.name}-${i}`} label={f.name} size="small" sx={{ ml: 1, mt: 0.5 }}
          onDelete={() => setArchivos(archivos.filter((_, j) => j !== i))} />
      ))}
    </Box>
  )
}

export default function Tramites() {
  const { user, isMonitor, isIP, proyectoId } = useAuth()
  const [params, setParams] = useSearchParams()
  const [lista, setLista] = useState<Resumen[]>([])
  const [abierto, setAbierto] = useState<Detalle | null>(null)
  const [nuevo, setNuevo] = useState(false)
  const [form, setForm] = useState({ tipo: 'servicio', asunto: '', mensaje: '' })
  const [respuesta, setRespuesta] = useState('')
  const [archivos, setArchivos] = useState<File[]>([])
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const avisar = () => window.dispatchEvent(new Event('avisos'))
  const cargar = () => api.get('/tramites/').then(r => setLista(r.data)).catch(e => setError(mensajeError(e)))

  const abrir = (id: number) => {
    setError(''); setRespuesta(''); setArchivos([])
    api.get(`/tramites/${id}`)
      .then(r => { setAbierto(r.data); avisar(); cargar() })
      .catch(e => setError(mensajeError(e)))
  }

  useEffect(() => { cargar() }, [])
  useEffect(() => {
    const id = Number(params.get('ver'))
    if (id) { abrir(id); setParams({}, { replace: true }) }
  }, [params])

  const enviar = async (url: string, campos: Record<string, string>) => {
    setEnviando(true); setError('')
    const fd = new FormData()
    Object.entries(campos).forEach(([k, v]) => fd.append(k, v))
    archivos.forEach(f => fd.append('archivos', f))
    try {
      const r = await api.post(url, fd)
      setNuevo(false); setRespuesta(''); setArchivos([])
      setForm({ tipo: 'servicio', asunto: '', mensaje: '' })
      setAbierto(r.data)
      avisar(); cargar()
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setEnviando(false)
    }
  }

  const responder = (accion: string) => enviar(`/tramites/${abierto!.id}/responder`, { accion, mensaje: respuesta })

  const resolverEtapa = async (estado: 'aprobado' | 'rechazado') => {
    if (estado === 'rechazado' && !confirm('¿Rechazar el trámite? Quedará cerrado.')) return
    const compra = abierto!.compra!
    try {
      await api.put(`/compras/${compra.id}/etapa/${compra.etapa_actual}`,
        { estado, ...(respuesta.trim() ? { observaciones: respuesta.trim() } : {}) })
      abrir(abierto!.id)
    } catch (e) {
      setError(mensajeError(e))
    }
  }

  const descargar = async (id: number, nombre: string) => {
    try {
      const r = await api.get(`/tramites/adjunto/${id}`, { responseType: 'blob' })
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      a.href = url; a.download = nombre; a.click()
      URL.revokeObjectURL(url)
    } catch {
      setError('No se pudo descargar el archivo')
    }
  }

  const sinLeer = (t: Resumen) => (isMonitor ? t.aviso_monitor : t.aviso_usuario && t.creado_por_id === user?.id)
  const puedeReenviar = abierto?.estado === 'observado' && (abierto.creado_por_id === user?.id || isIP || isMonitor)

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
        <Box>
          <Typography variant="h5" fontWeight="bold">Trámites</Typography>
          <Typography variant="body2" color="text.secondary">
            {isMonitor ? 'Pedidos recibidos de todos los proyectos' : 'Pedidos enviados a DIGIN y su seguimiento'}
          </Typography>
        </Box>
        {!isMonitor && (
          <Button variant="contained" disabled={!proyectoId}
            onClick={() => { setError(''); setArchivos([]); setNuevo(true) }}>Nuevo trámite</Button>
        )}
      </Box>
      {error && !abierto && !nuevo && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Proyecto</TableCell><TableCell>Asunto</TableCell><TableCell>Enviado por</TableCell>
              <TableCell>Estado</TableCell><TableCell>Dónde está</TableCell><TableCell>Último movimiento</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {lista.length === 0 && <TableRow><TableCell colSpan={6} align="center">No hay trámites.</TableCell></TableRow>}
            {lista.map(t => (
              <TableRow key={t.id} hover sx={{ cursor: 'pointer' }} onClick={() => abrir(t.id)}>
                <TableCell>{t.proyecto}</TableCell>
                <TableCell>
                  {sinLeer(t) && <Chip size="small" color="error" label="Nuevo" sx={{ mr: 1 }} />}
                  <Typography component="span" variant="body2" fontWeight={sinLeer(t) ? 'bold' : undefined}>{t.asunto}</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">{TIPOS[t.tipo]}</Typography>
                </TableCell>
                <TableCell>{t.creado_por}</TableCell>
                <TableCell><Chip size="small" {...ESTADOS[t.estado]} /></TableCell>
                <TableCell>{t.etapa ? `${OFICINAS[t.etapa.oficina] ?? t.etapa.oficina} (desde ${fecha(t.etapa.desde)})` : '—'}</TableCell>
                <TableCell>{fecha(t.updated_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={nuevo} onClose={() => setNuevo(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Nuevo trámite para DIGIN</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
          <TextField select fullWidth size="small" margin="dense" label="Tipo" value={form.tipo}
            onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}>
            {Object.entries(TIPOS).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
          </TextField>
          <TextField fullWidth size="small" margin="dense" label="Asunto" value={form.asunto}
            inputProps={{ maxLength: 200 }} onChange={e => setForm(f => ({ ...f, asunto: e.target.value }))} />
          <TextField fullWidth size="small" margin="dense" label="Mensaje" multiline rows={6} value={form.mensaje}
            onChange={e => setForm(f => ({ ...f, mensaje: e.target.value }))} />
          <Adjuntos archivos={archivos} setArchivos={setArchivos} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNuevo(false)}>Cancelar</Button>
          <Button variant="contained" disabled={enviando || form.asunto.trim().length < 3 || !form.mensaje.trim()}
            onClick={() => enviar('/tramites/', { ...form, proyecto_id: String(proyectoId) })}>Enviar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!abierto} onClose={() => setAbierto(null)} maxWidth="md" fullWidth>
        {abierto && (
          <>
            <DialogTitle>
              {abierto.asunto} <Chip size="small" {...ESTADOS[abierto.estado]} sx={{ ml: 1 }} />
              <Typography variant="body2" color="text.secondary">{abierto.proyecto} · {TIPOS[abierto.tipo]}</Typography>
            </DialogTitle>
            <DialogContent>
              {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
              {abierto.eventos.map(e => (
                <Paper key={e.id} variant="outlined" sx={{ p: 1.5, mb: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    {e.autor} · {e.accion} · {new Date(e.created_at).toLocaleString('es-PE')}
                  </Typography>
                  {e.mensaje && <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{e.mensaje}</Typography>}
                  {e.adjuntos.map(a => (
                    <Chip key={a.id} label={a.nombre} size="small" sx={{ mr: 1, mt: 0.5 }} onClick={() => descargar(a.id, a.nombre)} />
                  ))}
                </Paper>
              ))}

              {abierto.compra && (
                <Box mb={2}>
                  <Typography variant="subtitle2">Seguimiento por oficinas</Typography>
                  <Table size="small">
                    <TableBody>
                      {abierto.compra.etapas.map(s => (
                        <TableRow key={s.oficina} selected={s.estado === 'en_revision'}>
                          <TableCell>{OFICINAS[s.oficina] ?? s.oficina}</TableCell>
                          <TableCell>{s.estado === 'aprobado' ? 'Completado' : s.estado === 'en_revision' ? 'Aquí está' : s.estado === 'rechazado' ? 'Rechazado' : 'Pendiente'}</TableCell>
                          <TableCell>{fecha(s.fecha_ingreso)} {s.fecha_salida ? `→ ${fecha(s.fecha_salida)}` : ''}</TableCell>
                          <TableCell>{s.observaciones ?? ''}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              )}

              <TextField fullWidth size="small" multiline rows={3} label="Mensaje u observación"
                value={respuesta} onChange={e => setRespuesta(e.target.value)} />
              <Adjuntos archivos={archivos} setArchivos={setArchivos} />
            </DialogContent>
            <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
              <Button onClick={() => setAbierto(null)}>Cerrar</Button>
              <Button disabled={enviando || (!respuesta.trim() && !archivos.length)} onClick={() => responder('comentar')}>
                Enviar mensaje
              </Button>
              {puedeReenviar && <Button variant="contained" disabled={enviando} onClick={() => responder('reenviar')}>Reenviar corregido</Button>}
              {isMonitor && ['enviado', 'observado'].includes(abierto.estado) && (
                <Button color="error" disabled={enviando || !respuesta.trim()} onClick={() => responder('rechazar')}>Rechazar</Button>
              )}
              {isMonitor && abierto.estado === 'enviado' && (
                <>
                  <Button color="warning" disabled={enviando || !respuesta.trim()} onClick={() => responder('observar')}>Observar</Button>
                  <Button variant="contained" disabled={enviando} onClick={() => responder('aceptar')}>Aceptar e iniciar trámite</Button>
                </>
              )}
              {isMonitor && abierto.estado === 'en_tramite' && abierto.compra && (
                <>
                  <Button color="error" onClick={() => resolverEtapa('rechazado')}>Rechazar en esta oficina</Button>
                  <Button variant="contained" onClick={() => resolverEtapa('aprobado')}>
                    Pasó {OFICINAS[abierto.compra.etapa_actual] ?? abierto.compra.etapa_actual}
                  </Button>
                </>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  )
}
