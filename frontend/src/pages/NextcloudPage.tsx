import { useEffect, useState } from 'react'
import {
  Box, Typography, Paper, Button, TextField, Grid,
  Table, TableBody, TableCell, TableHead, TableRow,
  IconButton, Breadcrumbs, Link, CircularProgress, Alert,
  Chip, Tooltip,
} from '@mui/material'
import {
  Folder as FolderIcon, InsertDriveFile as FileIcon,
  Upload as UploadIcon, Download as DownloadIcon,
  Delete as DeleteIcon, ArrowBack as BackIcon, Refresh as RefreshIcon,
} from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

interface FileItem {
  name: string
  path: string
  type: 'file' | 'directory'
  size?: number
  modified?: string
}

function formatSize(bytes?: number): string {
  if (!bytes) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

export default function NextcloudPage() {
  const { proyectoId, isMonitor } = useAuth()
  const [path, setPath] = useState('')
  const [items, setItems] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [breadcrumbs, setBreadcrumbs] = useState<string[]>([])

  const listFiles = async (targetPath = path) => {
    setLoading(true)
    setError('')
    try {
      const params: any = { path: targetPath }
      if (proyectoId && !isMonitor) params.proyecto_id = proyectoId
      const r = await api.get('/nextcloud/listar', { params })
      setItems(r.data)
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al listar archivos')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { listFiles() }, [])

  const navigate = (item: FileItem) => {
    if (item.type !== 'directory') return
    const newPath = item.path
    setPath(newPath)
    setBreadcrumbs(newPath.split('/').filter(Boolean))
    listFiles(newPath)
  }

  const goBack = () => {
    const parts = breadcrumbs.slice(0, -1)
    const newPath = parts.join('/')
    setPath(newPath)
    setBreadcrumbs(parts)
    listFiles(newPath)
  }

  const goToBreadcrumb = (index: number) => {
    const parts = breadcrumbs.slice(0, index + 1)
    const newPath = parts.join('/')
    setPath(newPath)
    setBreadcrumbs(parts)
    listFiles(newPath)
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    fd.append('path', path ? `${path}/${file.name}` : file.name)
    if (proyectoId) fd.append('proyecto_id', String(proyectoId))
    try {
      await api.post('/nextcloud/subir', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setSuccess(`Archivo "${file.name}" subido correctamente`)
      listFiles()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al subir archivo')
    }
    e.target.value = ''
  }

  const handleDownload = async (item: FileItem) => {
    try {
      const r = await api.get('/nextcloud/descargar', {
        params: { path: item.path },
        responseType: 'blob',
      })
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      a.href = url
      a.download = item.name
      a.click()
      URL.revokeObjectURL(url)
    } catch (e: any) {
      setError('Error al descargar archivo')
    }
  }

  const handleDelete = async (item: FileItem) => {
    if (!confirm(`¿Eliminar "${item.name}"?`)) return
    try {
      await api.delete('/nextcloud/eliminar', { params: { path: item.path } })
      setSuccess(`"${item.name}" eliminado`)
      listFiles()
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al eliminar')
    }
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
        <Typography variant="h5" fontWeight="bold">Nextcloud — Archivos</Typography>
        <Box display="flex" gap={1}>
          <Tooltip title="Actualizar">
            <IconButton onClick={() => listFiles()} size="small"><RefreshIcon /></IconButton>
          </Tooltip>
          <Button variant="contained" component="label" startIcon={<UploadIcon />} size="small">
            Subir archivo
            <input type="file" hidden onChange={handleUpload} />
          </Button>
        </Box>
      </Box>

      {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess('')} sx={{ mb: 2 }}>{success}</Alert>}

      <Paper sx={{ p: 2 }}>
        {/* Breadcrumbs */}
        <Box display="flex" alignItems="center" gap={1} mb={2} flexWrap="wrap">
          {breadcrumbs.length > 0 && (
            <IconButton size="small" onClick={goBack}><BackIcon /></IconButton>
          )}
          <Breadcrumbs>
            <Link component="button" variant="body2" onClick={() => { setPath(''); setBreadcrumbs([]); listFiles('') }}>
              Raíz
            </Link>
            {breadcrumbs.map((crumb, i) => (
              i === breadcrumbs.length - 1
                ? <Typography key={i} variant="body2" color="text.primary">{crumb}</Typography>
                : <Link key={i} component="button" variant="body2" onClick={() => goToBreadcrumb(i)}>{crumb}</Link>
            ))}
          </Breadcrumbs>
        </Box>

        {loading ? (
          <Box display="flex" justifyContent="center" py={4}><CircularProgress /></Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Nombre</TableCell>
                <TableCell>Tipo</TableCell>
                <TableCell>Tamaño</TableCell>
                <TableCell>Modificado</TableCell>
                <TableCell>Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    <Typography color="text.secondary" py={3}>Carpeta vacía</Typography>
                  </TableCell>
                </TableRow>
              ) : items.map((item, i) => (
                <TableRow key={i} hover
                  sx={{ cursor: item.type === 'directory' ? 'pointer' : 'default' }}
                  onClick={() => item.type === 'directory' && navigate(item)}
                >
                  <TableCell>
                    <Box display="flex" alignItems="center" gap={1}>
                      {item.type === 'directory'
                        ? <FolderIcon color="primary" fontSize="small" />
                        : <FileIcon color="action" fontSize="small" />}
                      <Typography variant="body2">{item.name}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip label={item.type === 'directory' ? 'Carpeta' : 'Archivo'} size="small"
                      color={item.type === 'directory' ? 'primary' : 'default'} variant="outlined" />
                  </TableCell>
                  <TableCell>{formatSize(item.size)}</TableCell>
                  <TableCell>
                    <Typography variant="caption">{item.modified ?? '-'}</Typography>
                  </TableCell>
                  <TableCell onClick={e => e.stopPropagation()}>
                    {item.type === 'file' && (
                      <>
                        <Tooltip title="Descargar">
                          <IconButton size="small" onClick={() => handleDownload(item)}>
                            <DownloadIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Eliminar">
                          <IconButton size="small" color="error" onClick={() => handleDelete(item)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>
    </Box>
  )
}
