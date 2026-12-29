import { useEffect, useState } from 'react'
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField,
} from '@mui/material'
import { mensajeError } from '../services/errores'

export interface Campo {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'multiline'
  options?: { value: string; label: string }[]
  required?: boolean
}

interface Props {
  open: boolean
  title: string
  campos: Campo[]
  inicial?: Record<string, any>
  onClose: () => void
  onSubmit: (datos: Record<string, any>) => Promise<unknown>
}

/** Formulario en diálogo: omite campos vacíos y muestra el error del servidor. */
export default function FormDialog({ open, title, campos, inicial, onClose, onSubmit }: Props) {
  const [valores, setValores] = useState<Record<string, any>>({})
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (open) { setValores(inicial ?? {}); setError('') }
  }, [open])

  const falta = campos.some(c => c.required && (valores[c.name] ?? '') === '')

  const guardar = async () => {
    setGuardando(true); setError('')
    const datos: Record<string, any> = {}
    campos.forEach(c => {
      const v = valores[c.name]
      if (v === undefined || v === null || v === '') return
      datos[c.name] = c.type === 'number' ? Number(v) : v
    })
    try {
      await onSubmit(datos)
      onClose()
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
        {campos.map(c => (
          <TextField
            key={c.name} fullWidth size="small" margin="dense" label={c.label} required={c.required}
            select={!!c.options} multiline={c.type === 'multiline'} rows={c.type === 'multiline' ? 3 : undefined}
            type={c.type === 'number' || c.type === 'date' ? c.type : 'text'}
            InputLabelProps={c.type === 'date' ? { shrink: true } : undefined}
            value={valores[c.name] ?? ''}
            onChange={e => setValores(v => ({ ...v, [c.name]: e.target.value }))}
          >
            {c.options?.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
          </TextField>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" onClick={guardar} disabled={guardando || falta}>Guardar</Button>
      </DialogActions>
    </Dialog>
  )
}
