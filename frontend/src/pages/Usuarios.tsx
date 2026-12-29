import { useEffect, useState } from 'react'
import {
  Box, Typography, Paper, Button, Table, TableBody, TableCell,
  TableHead, TableRow, IconButton, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, FormControl, InputLabel, Select, MenuItem,
  Chip, CircularProgress, Alert, Tooltip, Switch, FormControlLabel,
} from '@mui/material'
import { Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material'
import usuariosService from '../services/usuariosService'
import { User, RegisterData } from '../services/authService'
import api from '../services/api'
import { mensajeError } from '../services/errores'

const ROLES = [
  { value: 'monitor', label: 'Monitor' },
  { value: 'investigador_principal', label: 'Investigador Principal' },
  { value: 'asistente_administrativo', label: 'Asistente Administrativo' },
  { value: 'asistente_tecnico', label: 'Asistente Técnico' },
]

const ROLE_COLORS: Record<string, 'primary' | 'secondary' | 'success' | 'warning' | 'default'> = {
  monitor: 'primary',
  investigador_principal: 'secondary',
  asistente_administrativo: 'success',
  asistente_tecnico: 'warning',
}

interface Proyecto { id: number; titulo: string; codigo: string }

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState<User[]>([])
  const [proyectos, setProyectos] = useState<Proyecto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [dlg, setDlg] = useState(false)
  const [editUser, setEditUser] = useState<User | null>(null)
  const [form, setForm] = useState<Partial<RegisterData & { is_active?: boolean }>>({
    role: 'asistente_tecnico',
  })

  const loadData = () => {
    Promise.all([
      usuariosService.getAll(),
      api.get('/proyectos/'),
    ]).then(([u, p]) => {
      setUsuarios(u)
      setProyectos(p.data)
    }).catch(e => setError(e.message)).finally(() => setLoading(false))
  }

  useEffect(() => { loadData() }, [])

  const openCreate = () => {
    setEditUser(null)
    setForm({ role: 'asistente_tecnico' })
    setDlg(true)
  }

  const openEdit = (u: User) => {
    setEditUser(u)
    setForm({
      full_name: u.full_name,
      is_active: u.is_active,
      email: u.email,
      role: u.role,
      proyecto_id: u.proyecto_id,
      nextcloud_username: u.nextcloud_username,
      carpeta_tecnica: u.carpeta_tecnica,
    })
    setDlg(true)
  }

  const handleSave = async () => {
    try {
      if (editUser) {
        await usuariosService.update(editUser.id, form as any)
        setSuccess('Usuario actualizado')
      } else {
        if (!form.username || !form.password || !form.email) {
          setError('Username, email y contraseña son requeridos')
          return
        }
        await usuariosService.create(form as RegisterData)
        setSuccess('Usuario creado')
      }
      setDlg(false)
      loadData()
    } catch (e: any) {
      setError(mensajeError(e, 'Error al guardar'))
    }
  }

  const handleDelete = async (u: User) => {
    if (!confirm(`¿Eliminar usuario "${u.username}"?`)) return
    try {
      await usuariosService.delete(u.id)
      setSuccess('Usuario eliminado')
      loadData()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al eliminar')
    }
  }

  const proyectoNombre = (id?: number) => {
    if (!id) return '-'
    return proyectos.find(p => p.id === id)?.codigo ?? String(id)
  }

  if (loading) return <CircularProgress />

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" fontWeight="bold">Gestión de Usuarios</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate} size="small">
          Nuevo Usuario
        </Button>
      </Box>

      {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess('')} sx={{ mb: 2 }}>{success}</Alert>}

      <Paper>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Usuario</TableCell>
              <TableCell>Nombre</TableCell>
              <TableCell>Rol</TableCell>
              <TableCell>Proyecto</TableCell>
              <TableCell>Nextcloud</TableCell>
              <TableCell>Estado</TableCell>
              <TableCell>Acciones</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {usuarios.map(u => (
              <TableRow key={u.id} hover>
                <TableCell>
                  <Typography fontFamily="monospace" fontSize={13}>{u.username}</Typography>
                  <Typography variant="caption" color="text.secondary">{u.email}</Typography>
                </TableCell>
                <TableCell>{u.full_name}</TableCell>
                <TableCell>
                  <Chip label={ROLES.find(r => r.value === u.role)?.label ?? u.role}
                    color={ROLE_COLORS[u.role] ?? 'default'} size="small" />
                </TableCell>
                <TableCell>{proyectoNombre(u.proyecto_id)}</TableCell>
                <TableCell>
                  <Typography variant="caption" fontFamily="monospace">
                    {u.nextcloud_username ?? '-'}
                  </Typography>
                  {u.carpeta_tecnica && (
                    <Typography variant="caption" color="text.secondary" display="block">
                      {u.carpeta_tecnica}
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Chip label={u.is_active ? 'Activo' : 'Inactivo'}
                    color={u.is_active ? 'success' : 'default'} size="small" variant="outlined" />
                </TableCell>
                <TableCell>
                  <Tooltip title="Editar">
                    <IconButton size="small" onClick={() => openEdit(u)}><EditIcon fontSize="small" /></IconButton>
                  </Tooltip>
                  <Tooltip title="Eliminar">
                    <IconButton size="small" color="error" onClick={() => handleDelete(u)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={dlg} onClose={() => setDlg(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editUser ? 'Editar Usuario' : 'Nuevo Usuario'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'grid', gap: 2, mt: 1 }}>
            {!editUser && (
              <>
                <TextField label="Username *" value={form.username ?? ''} size="small" fullWidth
                  onChange={e => setForm(p => ({ ...p, username: e.target.value }))} />
                <TextField label="Contraseña *" type="password" value={form.password ?? ''} size="small" fullWidth
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
                <TextField label="Email *" type="email" value={form.email ?? ''} size="small" fullWidth
                  onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
              </>
            )}
            <TextField label="Nombre completo" value={form.full_name ?? ''} size="small" fullWidth
              onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} />
            <FormControl size="small" fullWidth>
              <InputLabel>Rol</InputLabel>
              <Select value={form.role ?? 'asistente_tecnico'} label="Rol"
                onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
                {ROLES.map(r => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel>Proyecto</InputLabel>
              <Select value={form.proyecto_id ?? ''} label="Proyecto"
                onChange={e => setForm(p => ({ ...p, proyecto_id: e.target.value ? Number(e.target.value) : undefined }))}>
                <MenuItem value="">Sin proyecto</MenuItem>
                {proyectos.map(p => <MenuItem key={p.id} value={p.id}>{p.codigo} — {p.titulo}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField label="Username Nextcloud" value={form.nextcloud_username ?? ''} size="small" fullWidth
              onChange={e => setForm(p => ({ ...p, nextcloud_username: e.target.value }))} />
            {(
              <TextField label="Password Nextcloud" type="password" value={form.nextcloud_password ?? ''} size="small" fullWidth
                onChange={e => setForm(p => ({ ...p, nextcloud_password: e.target.value }))} />
            )}
            {editUser && (
              <>
                <TextField label="Restablecer contraseña (dejar vacío para no cambiar)" type="password" size="small" fullWidth
                  value={form.password ?? ''} onChange={e => setForm(p => ({ ...p, password: e.target.value || undefined }))} />
                <FormControlLabel label="Cuenta activa" control={
                  <Switch checked={form.is_active ?? true} onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))} />
                } />
              </>
            )}
            <TextField label="Carpeta técnica" value={form.carpeta_tecnica ?? ''} size="small" fullWidth
              onChange={e => setForm(p => ({ ...p, carpeta_tecnica: e.target.value }))}
              helperText="Ej: Tecnico_1, Tecnico_2, ..." />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlg(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleSave}>Guardar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
