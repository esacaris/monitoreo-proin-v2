import { useState } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import api from '../services/api'
import { mensajeError } from '../services/errores'

export default function CambiarPassword({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetida, setRepetida] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState(false)

  const cerrar = () => {
    setActual(''); setNueva(''); setRepetida(''); setError(''); setOk(false)
    onClose()
  }

  const guardar = async () => {
    setError('')
    try {
      await api.post('/auth/cambiar-password', { actual, nueva })
      setOk(true)
    } catch (e) {
      setError(mensajeError(e))
    }
  }

  const campo = (label: string, valor: string, set: (v: string) => void) => (
    <TextField fullWidth size="small" margin="dense" type="password" label={label}
      value={valor} onChange={e => set(e.target.value)} />
  )

  return (
    <Dialog open={open} onClose={cerrar} maxWidth="xs" fullWidth>
      <DialogTitle>Cambiar contraseña</DialogTitle>
      <DialogContent>
        {ok ? <Alert severity="success">Contraseña actualizada.</Alert> : (
          <>
            {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
            {campo('Contraseña actual', actual, setActual)}
            {campo('Nueva (mínimo 8 caracteres)', nueva, setNueva)}
            {campo('Repetir nueva', repetida, setRepetida)}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={cerrar}>Cerrar</Button>
        {!ok && (
          <Button variant="contained" onClick={guardar}
            disabled={!actual || nueva.length < 8 || nueva !== repetida}>Guardar</Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
