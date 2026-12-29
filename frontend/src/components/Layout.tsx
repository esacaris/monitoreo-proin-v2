import { useEffect, useState } from 'react'
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import {
  AppBar, Box, Button, CssBaseline, Drawer, IconButton,
  List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  Toolbar, Typography, Chip, Divider, Select, MenuItem, Badge,
} from '@mui/material'
import {
  Menu as MenuIcon,
  Dashboard as DashboardIcon,
  Folder as FolderIcon,
  Assessment as AssessmentIcon,
  ShoppingCart as ShoppingCartIcon,
  Inventory as InventoryIcon,
  Description as DescriptionIcon,
  Logout as LogoutIcon,
  ChecklistRtl as ChecklistIcon,
  CloudQueue as CloudIcon,
  Article as ArticleIcon,
  Science as ScienceIcon,
  People as PeopleIcon,
  Key as KeyIcon,
  Send as SendIcon,
  Assignment as OrderIcon,
} from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import CambiarPassword from './CambiarPassword'
import api from '../services/api'

const drawerWidth = 240

const ROLE_LABELS: Record<string, string> = {
  monitor: 'Monitor',
  investigador_principal: 'Inv. Principal',
  asistente_administrativo: 'Asist. Admin',
  asistente_tecnico: 'Asist. Técnico',
}

const ROLE_COLORS: Record<string, 'primary' | 'secondary' | 'success' | 'warning'> = {
  monitor: 'secondary',
  investigador_principal: 'secondary',
  asistente_administrativo: 'success',
  asistente_tecnico: 'warning',
}

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, logout, isMonitor, proyectos, proyectoId, elegirProyecto } = useAuth()
  const [dlgClave, setDlgClave] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const [avisos, setAvisos] = useState(0)

  // Contador de trámites con novedades: al navegar, al abrir un trámite y cada minuto
  useEffect(() => {
    const consultar = () => api.get('/tramites/avisos').then(r => setAvisos(r.data.total)).catch(() => {})
    consultar()
    const reloj = setInterval(consultar, 60000)
    window.addEventListener('avisos', consultar)
    return () => { clearInterval(reloj); window.removeEventListener('avisos', consultar) }
  }, [location.pathname])

  useEffect(() => { document.title = avisos ? `(${avisos}) GIMAECC` : 'GIMAECC' }, [avisos])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const allMenuItems = [
    { text: 'Dashboard', icon: <DashboardIcon />, path: '/', roles: ['all'] },
    { text: 'Proyectos', icon: <FolderIcon />, path: '/proyectos', roles: ['monitor', 'investigador_principal'] },
    { text: 'Trámites', icon: <Badge badgeContent={avisos} color="error"><SendIcon /></Badge>, path: '/tramites', roles: ['all'] },
    { text: 'Tareas Diarias', icon: <ChecklistIcon />, path: '/tareas', roles: ['all'] },
    { text: 'Nextcloud', icon: <CloudIcon />, path: '/nextcloud', roles: ['all'] },
    { text: 'PGD CONCYTEC', icon: <ArticleIcon />, path: '/pgd', roles: ['monitor', 'investigador_principal'] },
    { text: 'Procesamiento', icon: <ScienceIcon />, path: '/procesamiento', roles: ['monitor', 'investigador_principal', 'asistente_tecnico'] },
    { text: 'Órdenes de Servicio', icon: <OrderIcon />, path: '/ordenes', roles: ['all'] },
    { text: 'Informes', icon: <AssessmentIcon />, path: '/informes', roles: ['monitor', 'investigador_principal', 'asistente_administrativo', 'asistente_tecnico'] },
    { text: 'Compras/Servicios', icon: <ShoppingCartIcon />, path: '/compras', roles: ['monitor', 'investigador_principal', 'asistente_administrativo'] },
    { text: 'Inventarios', icon: <InventoryIcon />, path: '/inventarios', roles: ['monitor', 'investigador_principal', 'asistente_administrativo'] },
    { text: 'Documentos', icon: <DescriptionIcon />, path: '/documentos', roles: ['all'] },
    { text: 'Usuarios', icon: <PeopleIcon />, path: '/usuarios', roles: ['monitor'] },
  ]

  const role = user?.role ?? ''

  const menuItems = allMenuItems.filter(item => {
    if (item.roles.includes('all')) return true
    return item.roles.includes(role)
  })

  const drawer = (
    <div>
      <Toolbar sx={{ flexDirection: 'column', alignItems: 'flex-start', py: 1 }}>
        <Typography variant="h6" noWrap fontWeight="bold" color="primary">
          GIMAECC
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap>
          UNJBG Tacna
        </Typography>
      </Toolbar>
      <Divider />
      <List dense>
        {menuItems.map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton
              component={Link}
              to={item.path}
              selected={location.pathname === item.path}
              onClick={() => setMobileOpen(false)}
              sx={{
                '&.Mui-selected': { bgcolor: 'primary.light', color: 'primary.contrastText' },
                '&.Mui-selected .MuiListItemIcon-root': { color: 'primary.contrastText' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.text} primaryTypographyProps={{ fontSize: 14 }} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </div>
  )

  return (
    <Box sx={{ display: 'flex' }}>
      <CssBaseline />
      <AppBar
        position="fixed"
        sx={{ width: { sm: `calc(100% - ${drawerWidth}px)` }, ml: { sm: `${drawerWidth}px` } }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            edge="start"
            onClick={() => setMobileOpen(!mobileOpen)}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1, fontSize: { xs: 14, sm: 18 } }}>
            Sistema de Gestión de Investigación
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Chip
              label={ROLE_LABELS[role] ?? role}
              color={ROLE_COLORS[role] ?? 'default'}
              size="small"
              sx={{ display: { xs: 'none', sm: 'flex' } }}
            />
            <Typography variant="body2" sx={{ display: { xs: 'none', md: 'block' } }}>
              {user?.full_name || user?.username}
            </Typography>
            {isMonitor && proyectos.length > 0 && (
              <Select
                value={proyectoId ?? ''}
                onChange={e => elegirProyecto(Number(e.target.value))}
                size="small"
                aria-label="Proyecto activo"
                sx={{ color: 'inherit', '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,.6)' }, '.MuiSvgIcon-root': { color: 'inherit' }, maxWidth: 180 }}
              >
                {proyectos.map(p => <MenuItem key={p.id} value={p.id}>{p.codigo}</MenuItem>)}
              </Select>
            )}
            <IconButton color="inherit" onClick={() => setDlgClave(true)} title="Cambiar contraseña">
              <KeyIcon fontSize="small" />
            </IconButton>
            <Button color="inherit" onClick={handleLogout} startIcon={<LogoutIcon />} size="small">
              Salir
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 1, sm: 3 },
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          minHeight: '100vh',
        }}
      >
        <Toolbar />
        {/* key: al cambiar de proyecto la página se vuelve a cargar desde cero */}
        <Outlet key={proyectoId ?? 0} />
      </Box>
      <CambiarPassword open={dlgClave} onClose={() => setDlgClave(false)} />
    </Box>
  )
}
