import { useState } from 'react'
import {
  Box, Typography, Paper, Button, Grid, Tabs, Tab,
  TextField, FormControl, InputLabel, Select, MenuItem,
  CircularProgress, Alert, Card, CardContent, Divider, Chip,
} from '@mui/material'
import { Upload as UploadIcon, Science as ScienceIcon } from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import procesamientoService, { UVVisResult, XRDResult, ElectroResult } from '../services/procesamientoService'

function Base64Image({ b64, alt }: { b64: string; alt: string }) {
  return (
    <Box sx={{ textAlign: 'center', mt: 2 }}>
      <img
        src={`data:image/png;base64,${b64}`}
        alt={alt}
        style={{ maxWidth: '100%', borderRadius: 8, border: '1px solid #eee' }}
      />
    </Box>
  )
}

function FileUploadButton({ onChange, label, accept }: { onChange: (f: File) => void; label: string; accept?: string }) {
  return (
    <Button variant="outlined" component="label" startIcon={<UploadIcon />} size="small">
      {label}
      <input type="file" hidden accept={accept} onChange={e => { const f = e.target.files?.[0]; if (f) onChange(f) }} />
    </Button>
  )
}

function UVVisPanel() {
  const { proyectoId } = useAuth()
  const [file, setFile] = useState<File | null>(null)
  const [transType, setTransType] = useState<'direct' | 'indirect'>('direct')
  const [result, setResult] = useState<UVVisResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handle = async () => {
    if (!file || !proyectoId) return
    setLoading(true); setError('')
    try {
      const r = await procesamientoService.processUVVis(proyectoId, file, transType)
      setResult(r)
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error en procesamiento')
    } finally {
      setLoading(false) }
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>UV-Vis — Cálculo de Bandgap (Método de Tauc)</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Sube un archivo CSV/TXT con columnas: longitud de onda (nm) y absorbancia.
      </Typography>
      <Box display="flex" gap={2} alignItems="center" flexWrap="wrap" mb={2}>
        <FileUploadButton label={file ? file.name : 'Subir archivo'} onChange={setFile} accept=".csv,.txt,.dat" />
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Tipo de transición</InputLabel>
          <Select value={transType} label="Tipo de transición" onChange={e => setTransType(e.target.value as any)}>
            <MenuItem value="direct">Directa (n=2)</MenuItem>
            <MenuItem value="indirect">Indirecta (n=0.5)</MenuItem>
          </Select>
        </FormControl>
        <Button variant="contained" onClick={handle} disabled={!file || loading} startIcon={<ScienceIcon />}>
          {loading ? <CircularProgress size={20} /> : 'Calcular'}
        </Button>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {result && (
        <Card>
          <CardContent>
            <Typography variant="h5" color="primary" fontWeight="bold">
              Eg = {result.bandgap_ev.toFixed(3)} eV
            </Typography>
            <Box display="flex" gap={2} mt={1} flexWrap="wrap">
              <Chip label={`Transición: ${result.transition}`} size="small" color="primary" />
              <Chip label={`R² = ${result.r_squared.toFixed(4)}`} size="small"
                color={result.r_squared > 0.99 ? 'success' : result.r_squared > 0.95 ? 'warning' : 'error'} />
            </Box>
            <Base64Image b64={result.tauc_plot_base64} alt="Gráfica de Tauc" />
          </CardContent>
        </Card>
      )}
    </Box>
  )
}

function XRDPanel() {
  const { proyectoId } = useAuth()
  const [file, setFile] = useState<File | null>(null)
  const [wavelength, setWavelength] = useState('0.154056')
  const [doWH, setDoWH] = useState(false)
  const [result, setResult] = useState<XRDResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handle = async () => {
    if (!file || !proyectoId) return
    setLoading(true); setError('')
    try {
      const r = await procesamientoService.processXRD(proyectoId, file, parseFloat(wavelength), doWH)
      setResult(r)
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error en procesamiento')
    } finally {
      setLoading(false)
    }
  }

  const downloadXY = () => {
    if (!result?.xy_file_base64) return
    const blob = new Blob([atob(result.xy_file_base64)], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = file?.name.replace('.xrdml', '.xy') ?? 'datos.xy'
    a.click()
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>XRD — Conversión XRDML y Análisis Williamson-Hall</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Acepta archivos .xrdml (PANalytical) o .xy/.txt. Calcula tamaño de cristalito (Scherrer) y microdeformación.
      </Typography>
      <Box display="flex" gap={2} alignItems="center" flexWrap="wrap" mb={2}>
        <FileUploadButton label={file ? file.name : 'Subir archivo'} onChange={setFile} accept=".xrdml,.xy,.txt,.dat" />
        <TextField label="λ (nm)" value={wavelength} onChange={e => setWavelength(e.target.value)}
          size="small" sx={{ width: 130 }} helperText="Cu Kα = 0.154056" />
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Williamson-Hall</InputLabel>
          <Select value={doWH ? 'si' : 'no'} label="Williamson-Hall" onChange={e => setDoWH(e.target.value === 'si')}>
            <MenuItem value="no">Solo Scherrer</MenuItem>
            <MenuItem value="si">Incluir W-H</MenuItem>
          </Select>
        </FormControl>
        <Button variant="contained" onClick={handle} disabled={!file || loading} startIcon={<ScienceIcon />}>
          {loading ? <CircularProgress size={20} /> : 'Analizar'}
        </Button>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {result && (
        <Card>
          <CardContent>
            <Box display="flex" gap={2} flexWrap="wrap" mb={2}>
              <Chip label={`${result.n_peaks} picos detectados`} color="primary" />
              {result.scherrer_nm != null && (
                <Chip label={`D (Scherrer) = ${result.scherrer_nm.toFixed(1)} nm`} color="success" />
              )}
              {result.williamson_hall?.error && <Chip label={result.williamson_hall.error} color="warning" />}
              {result.williamson_hall?.cristallite_size_nm != null && (
                <>
                  <Chip label={`D (WH) = ${result.williamson_hall.cristallite_size_nm.toFixed(1)} nm`} color="secondary" />
                  <Chip label={`ε = ${((result.williamson_hall.microstrain ?? 0) * 1000).toFixed(2)}×10⁻³`} color="warning" />
                </>
              )}
            </Box>
            {result.xy_file_base64 && (
              <Button variant="outlined" size="small" onClick={downloadXY} sx={{ mb: 2 }}>
                Descargar archivo XY
              </Button>
            )}
            <Base64Image b64={result.xrd_plot_base64} alt="Difractograma XRD" />
          </CardContent>
        </Card>
      )}
    </Box>
  )
}

function ElectroquimicaPanel() {
  const { proyectoId } = useAuth()
  const [tecnica, setTecnica] = useState('lsv')
  const [file, setFile] = useState<File | null>(null)
  const [area, setArea] = useState('1.0')
  const [scanRates, setScanRates] = useState('10')
  const [result, setResult] = useState<ElectroResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handle = async () => {
    if (!file || !proyectoId) return
    setLoading(true); setError('')
    try {
      let r: ElectroResult
      if (tecnica === 'lsv') r = await procesamientoService.processLSV(proyectoId, file, parseFloat(area))
      else if (tecnica === 'cv') r = await procesamientoService.processCV(proyectoId, file, parseFloat(scanRates))
      else if (tecnica === 'eis') r = await procesamientoService.processEIS(proyectoId, file)
      else r = await procesamientoService.processTafel(proyectoId, file)
      setResult(r)
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error en procesamiento')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>Electroquímica — Análisis de Datos</Typography>
      <Box display="flex" gap={2} alignItems="flex-start" flexWrap="wrap" mb={2}>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Técnica</InputLabel>
          <Select value={tecnica} label="Técnica" onChange={e => { setTecnica(e.target.value); setResult(null) }}>
            <MenuItem value="lsv">LSV — Sobrepotencial η₁₀</MenuItem>
            <MenuItem value="cv">CV — Cdl / ECSA</MenuItem>
            <MenuItem value="eis">EIS — Nyquist / Rct</MenuItem>
            <MenuItem value="tafel">Tafel — Pendiente</MenuItem>
          </Select>
        </FormControl>
        <FileUploadButton label={file ? file.name : 'Subir archivo CSV'} onChange={setFile} accept=".csv,.txt,.dat" />
        {tecnica === 'lsv' && (
          <TextField label="Área electrodo (cm²)" value={area} onChange={e => setArea(e.target.value)}
            size="small" sx={{ width: 160 }} />
        )}
        {tecnica === 'cv' && (
          <TextField label="Velocidad de barrido (mV/s)" value={scanRates}
            onChange={e => setScanRates(e.target.value)} size="small" sx={{ width: 220 }}
            type="number" />
        )}
        <Button variant="contained" onClick={handle} disabled={!file || loading} startIcon={<ScienceIcon />}>
          {loading ? <CircularProgress size={20} /> : 'Analizar'}
        </Button>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {result && (
        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight="bold" gutterBottom>Resultados</Typography>
            <Box display="flex" gap={2} flexWrap="wrap" mb={2}>
              {Object.entries(result)
                .filter(([k]) => !k.endsWith('_base64') && typeof result[k] !== 'object')
                .map(([k, v]) => (
                  <Chip key={k} label={`${k}: ${typeof v === 'number' ? Number(v).toFixed(3) : v}`}
                    color="primary" variant="outlined" />
                ))}
            </Box>
            {Object.keys(result).filter(k => k.endsWith('_base64')).map(k => (
              <Base64Image key={k} b64={result[k]} alt="Gráfica electroquímica" />
            ))}
          </CardContent>
        </Card>
      )}
    </Box>
  )
}

export default function DataProcessing() {
  const [tab, setTab] = useState(0)

  return (
    <Box>
      <Typography variant="h5" fontWeight="bold" gutterBottom>Procesamiento de Datos Científicos</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Análisis automático de datos experimentales: UV-Vis (Tauc), XRD (Scherrer/W-H), Electroquímica
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }} variant="scrollable" scrollButtons="auto">
        <Tab label="UV-Vis / Bandgap" />
        <Tab label="XRD" />
        <Tab label="Electroquímica" />
      </Tabs>

      <Paper sx={{ p: 3 }}>
        {tab === 0 && <UVVisPanel />}
        {tab === 1 && <XRDPanel />}
        {tab === 2 && <ElectroquimicaPanel />}
      </Paper>
    </Box>
  )
}
