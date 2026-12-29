import { useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import { Box, CircularProgress } from '@mui/material'
import { AuthProvider, useAuth } from './context/AuthContext'

// Pages
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Proyectos from './pages/Proyectos'
import ProyectoDetalle from './pages/ProyectoDetalle'
import TareasDiarias from './pages/TareasDiarias'
import NextcloudPage from './pages/NextcloudPage'
import PGD from './pages/PGD'
import DataProcessing from './pages/DataProcessing'
import Usuarios from './pages/Usuarios'
import OrdenesServicio from './pages/OrdenesServicio'
import Informes from './pages/Informes'
import Compras from './pages/Compras'
import Inventarios from './pages/Inventarios'
import Documentos from './pages/Documentos'
import Tramites from './pages/Tramites'

// Components
import Layout from './components/Layout'

const theme = createTheme({
  palette: {
    primary: { main: '#1565c0' },
    secondary: { main: '#7b1fa2' },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", sans-serif',
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none' },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 500 },
      },
    },
  },
})

function Loading() {
  return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
      <CircularProgress />
    </Box>
  )
}

const ProtectedRoute = ({ children }: { children: JSX.Element }) => {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <Loading />
  return isAuthenticated ? children : <Navigate to="/login" replace />
}

const MonitorOnlyRoute = ({ children }: { children: JSX.Element }) => {
  const { isAuthenticated, loading, isMonitor } = useAuth()
  if (loading) return <Loading />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (!isMonitor) return <Navigate to="/" replace />
  return children
}

const PGDRoute = ({ children }: { children: JSX.Element }) => {
  const { isAuthenticated, loading, isMonitor, isIP } = useAuth()
  if (loading) return <Loading />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (!isMonitor && !isIP) return <Navigate to="/" replace />
  return children
}

function AppRoutes() {
  const { isAuthenticated } = useAuth()

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <Login />} />

      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/proyectos" element={<Proyectos />} />
        <Route path="/proyectos/:id" element={<ProyectoDetalle />} />
        <Route path="/tareas" element={<TareasDiarias />} />
        <Route path="/ordenes" element={<OrdenesServicio />} />
        <Route path="/informes" element={<Informes />} />
        <Route path="/compras" element={<Compras />} />
        <Route path="/inventarios" element={<Inventarios />} />
        <Route path="/documentos" element={<Documentos />} />
        <Route path="/tramites" element={<Tramites />} />
        <Route path="/nextcloud" element={<NextcloudPage />} />
        <Route path="/procesamiento" element={<DataProcessing />} />
        <Route path="/pgd" element={
          <PGDRoute><PGD /></PGDRoute>
        } />
        <Route path="/usuarios" element={
          <MonitorOnlyRoute><Usuarios /></MonitorOnlyRoute>
        } />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <ThemeProvider theme={theme}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
