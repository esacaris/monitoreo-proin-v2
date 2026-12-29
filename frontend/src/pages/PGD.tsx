import { useEffect, useState } from 'react'
import {
  Box, Typography, Paper, Button, TextField, Grid, Stepper, Step, StepLabel,
  CircularProgress, Alert, Tabs, Tab, Chip, Divider,
} from '@mui/material'
import { Save as SaveIcon, PictureAsPdf as PdfIcon, Add as AddIcon } from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import pgdService, { PGDData, ConjuntoDatos } from '../services/pgdService'

const STEPS = [
  'Descripción de Datos',
  'Documentación y Calidad',
  'Ética y Propiedad',
  'Almacenamiento y Acceso',
  'Responsables',
  'Conjuntos de Datos',
]

const COAR_TIPOS = [
  { label: 'Dataset', value: 'dataset', url: 'http://purl.org/coar/resource_type/c_ddb1' },
  { label: 'Software', value: 'software', url: 'http://purl.org/coar/resource_type/c_5ce6' },
  { label: 'Imagen', value: 'image', url: 'http://purl.org/coar/resource_type/c_c513' },
  { label: 'Texto', value: 'text', url: 'http://purl.org/coar/resource_type/c_18cf' },
  { label: 'Otro', value: 'other', url: '' },
]

function SectionField({ label, name, value, onChange, multiline = true, rows = 3, helperText = '' }: {
  label: string; name: string; value: string; onChange: (n: string, v: string) => void
  multiline?: boolean; rows?: number; helperText?: string
}) {
  return (
    <TextField
      fullWidth label={label} multiline={multiline} rows={multiline ? rows : undefined}
      value={value ?? ''} onChange={e => onChange(name, e.target.value)}
      helperText={helperText} size="small" sx={{ mb: 2 }}
    />
  )
}

export default function PGD() {
  const { proyectoId, isMonitor, isIP } = useAuth()
  const [pgd, setPgd] = useState<PGDData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [step, setStep] = useState(0)
  const [conjuntos, setConjuntos] = useState<ConjuntoDatos[]>([])
  const [newConjunto, setNewConjunto] = useState<Partial<ConjuntoDatos>>({
    licencia: 'CC BY 4.0',
    tipo_coar: 'dataset',
  })
  const [addingConjunto, setAddingConjunto] = useState(false)

  const pId = proyectoId

  useEffect(() => {
    if (!pId) return
    pgdService.getPGD(pId).then(data => {
      if (data) {
        setPgd(data)
        if (data.id) {
          pgdService.getConjuntosDatos(data.id).then(setConjuntos)
        }
      } else {
        setPgd({ proyecto_id: pId, version: '1.0', estado: 'borrador', propiedad_intelectual: 'CC BY 4.0' })
      }
    }).catch(e => setError(e.message)).finally(() => setLoading(false))
  }, [pId])

  const handleChange = (name: string, value: string) => {
    setPgd(prev => prev ? { ...prev, [name]: value } : null)
  }

  const handleSave = async () => {
    if (!pgd || !pId) return
    setSaving(true)
    try {
      let saved: PGDData
      if (pgd.id) {
        saved = await pgdService.updatePGD(pgd.id, pgd)
      } else {
        saved = await pgdService.createPGD({ ...pgd, proyecto_id: pId })
      }
      setPgd(saved)
      setSuccess('PGD guardado correctamente')
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const handleExportPDF = () => {
    if (!pgd?.id) return
    api.get(`/pgd/${pgd.id}/exportar-pdf`, { responseType: 'blob' }).then(r => {
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `PGD_${pgd.id}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    }).catch(() => setError('No se pudo generar el PDF'))
  }

  const handleAddConjunto = async () => {
    if (!pgd?.id || !newConjunto.descripcion) return
    const coarItem = COAR_TIPOS.find(t => t.value === newConjunto.tipo_coar)
    try {
      const added = await pgdService.addConjuntoDatos(pgd.id, {
        proyecto_id: pId!,
        tipo_coar: newConjunto.tipo_coar,
        tipo_coar_url: coarItem?.url,
        descripcion: newConjunto.descripcion,
        formato: newConjunto.formato,
        software: newConjunto.software,
        volumen_estimado: newConjunto.volumen_estimado,
        tecnica_caracterizacion: newConjunto.tecnica_caracterizacion,
        ubicacion_nextcloud: newConjunto.ubicacion_nextcloud,
        doi: newConjunto.doi,
        licencia: newConjunto.licencia ?? 'CC BY 4.0',
      })
      setConjuntos(prev => [...prev, added])
      setNewConjunto({ licencia: 'CC BY 4.0', tipo_coar: 'dataset' })
      setAddingConjunto(false)
      setSuccess('Conjunto de datos agregado')
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Error al agregar conjunto')
    }
  }

  if (loading) return <Box display="flex" justifyContent="center" mt={4}><CircularProgress /></Box>
  if (!pId && !isMonitor) return <Alert severity="warning">No tienes un proyecto asignado.</Alert>

  const canEdit = isMonitor || isIP

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
        <Box>
          <Typography variant="h5" fontWeight="bold">Plan de Gestión de Datos</Typography>
          <Typography variant="body2" color="text.secondary">CONCYTEC — Anexo 10 (E 067-2026-02)</Typography>
        </Box>
        <Box display="flex" gap={1} flexWrap="wrap">
          {pgd?.estado && (
            <Chip label={`Estado: ${pgd.estado}`}
              color={pgd.estado === 'aprobado' ? 'success' : pgd.estado === 'enviado' ? 'info' : 'default'} />
          )}
          {canEdit && (
            <Button variant="outlined" startIcon={<SaveIcon />} onClick={handleSave} disabled={saving} size="small">
              {saving ? 'Guardando...' : 'Guardar'}
            </Button>
          )}
          {pgd?.id && (
            <Button variant="contained" startIcon={<PdfIcon />} onClick={handleExportPDF} size="small" color="error">
              Exportar PDF
            </Button>
          )}
        </Box>
      </Box>

      {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess('')} sx={{ mb: 2 }}>{success}</Alert>}

      <Stepper activeStep={step} alternativeLabel sx={{ mb: 3, display: { xs: 'none', md: 'flex' } }}>
        {STEPS.map(label => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}
      </Stepper>

      <Tabs value={step} onChange={(_, v) => setStep(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 3 }}>
        {STEPS.map((s, i) => <Tab key={i} label={s} />)}
      </Tabs>

      <Paper sx={{ p: 3 }}>
        {step === 0 && (
          <Grid container spacing={2}>
            <Grid item xs={12}><Typography variant="h6" gutterBottom>Sección 2: Descripción de Datos</Typography></Grid>
            <Grid item xs={12}>
              <SectionField label="Descripción general de los datos" name="descripcion_datos"
                value={pgd?.descripcion_datos ?? ''} onChange={handleChange} rows={4}
                helperText="Tipos de datos, características y cómo se generarán" />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Formatos y software utilizados" name="formatos_software"
                value={pgd?.formatos_software ?? ''} onChange={handleChange}
                helperText="Ej: XRD (.xrdml, .xy), UV-Vis (.csv), Raman (.txt)" />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Reutilización de datos" name="reutilizacion_datos"
                value={pgd?.reutilizacion_datos ?? ''} onChange={handleChange}
                helperText="Potencial uso futuro de los datos" />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Metodología de recolección" name="metodologia_recoleccion"
                value={pgd?.metodologia_recoleccion ?? ''} onChange={handleChange}
                helperText="Cómo se recolectarán y procesarán los datos" />
            </Grid>
          </Grid>
        )}

        {step === 1 && (
          <Grid container spacing={2}>
            <Grid item xs={12}><Typography variant="h6" gutterBottom>Sección 3-4: Documentación y Calidad</Typography></Grid>
            <Grid item xs={12}>
              <SectionField label="Estructura y nomenclatura de archivos" name="estructura_nomenclatura"
                value={pgd?.estructura_nomenclatura ?? ''} onChange={handleChange}
                helperText="Convención de nombres: YYYY-MM-DD_Muestra_Tecnica.ext" />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Control de versiones" name="control_versiones"
                value={pgd?.control_versiones ?? ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Aseguramiento de calidad" name="aseguramiento_calidad"
                value={pgd?.aseguramiento_calidad ?? ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Documentación asociada" name="documentacion_asociada"
                value={pgd?.documentacion_asociada ?? ''} onChange={handleChange}
                helperText="Metadatos, README, protocolos de laboratorio" />
            </Grid>
          </Grid>
        )}

        {step === 2 && (
          <Grid container spacing={2}>
            <Grid item xs={12}><Typography variant="h6" gutterBottom>Sección 5-6: Ética y Propiedad Intelectual</Typography></Grid>
            <Grid item xs={12}>
              <SectionField label="Consideraciones éticas" name="consideraciones_eticas"
                value={pgd?.consideraciones_eticas ?? ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Propiedad intelectual y licencia" name="propiedad_intelectual"
                value={pgd?.propiedad_intelectual ?? 'CC BY 4.0'} onChange={handleChange}
                helperText="Licencia recomendada: CC BY 4.0" multiline={false} />
            </Grid>
          </Grid>
        )}

        {step === 3 && (
          <Grid container spacing={2}>
            <Grid item xs={12}><Typography variant="h6" gutterBottom>Sección 7-8: Almacenamiento y Acceso</Typography></Grid>
            <Grid item xs={12}>
              <SectionField label="Almacenamiento y protección" name="almacenamiento_proteccion"
                value={pgd?.almacenamiento_proteccion ?? ''} onChange={handleChange}
                helperText="WD My Cloud PR4100 (Nextcloud), backups, redundancia" />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Riesgos de seguridad" name="riesgos_seguridad"
                value={pgd?.riesgos_seguridad ?? ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Selección y preservación a largo plazo" name="seleccion_preservacion"
                value={pgd?.seleccion_preservacion ?? ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Restricciones para compartir" name="restricciones_compartir"
                value={pgd?.restricciones_compartir ?? ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Tiempo de uso exclusivo" name="tiempo_uso_exclusivo"
                value={pgd?.tiempo_uso_exclusivo ?? ''} onChange={handleChange} multiline={false}
                helperText="Ej: 12 meses tras publicación" />
            </Grid>
          </Grid>
        )}

        {step === 4 && (
          <Grid container spacing={2}>
            <Grid item xs={12}><Typography variant="h6" gutterBottom>Sección 9-10: Responsables y Recursos</Typography></Grid>
            <Grid item xs={12}>
              <SectionField label="Responsables de los datos" name="responsables_datos"
                value={pgd?.responsables_datos ?? ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Responsable de implementación del PGD" name="responsable_implementacion"
                value={pgd?.responsable_implementacion ?? ''} onChange={handleChange} multiline={false} />
            </Grid>
            <Grid item xs={12}>
              <SectionField label="Recursos necesarios" name="recursos_necesarios"
                value={pgd?.recursos_necesarios ?? ''} onChange={handleChange} />
            </Grid>
          </Grid>
        )}

        {step === 5 && (
          <Box>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">Conjuntos de Datos (Anexo)</Typography>
              {canEdit && pgd?.id && (
                <Button variant="outlined" startIcon={<AddIcon />} size="small"
                  onClick={() => setAddingConjunto(!addingConjunto)}>
                  Agregar conjunto
                </Button>
              )}
            </Box>

            {addingConjunto && (
              <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
                <Typography variant="subtitle2" gutterBottom>Nuevo Conjunto de Datos</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField select fullWidth label="Tipo COAR" size="small"
                      value={newConjunto.tipo_coar ?? 'dataset'}
                      onChange={e => setNewConjunto(p => ({ ...p, tipo_coar: e.target.value }))}
                      SelectProps={{ native: true }}>
                      {COAR_TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </TextField>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="Técnica de caracterización" size="small"
                      value={newConjunto.tecnica_caracterizacion ?? ''}
                      onChange={e => setNewConjunto(p => ({ ...p, tecnica_caracterizacion: e.target.value }))} />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField fullWidth label="Descripción *" size="small"
                      value={newConjunto.descripcion ?? ''}
                      onChange={e => setNewConjunto(p => ({ ...p, descripcion: e.target.value }))} />
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <TextField fullWidth label="Formato" size="small"
                      value={newConjunto.formato ?? ''}
                      onChange={e => setNewConjunto(p => ({ ...p, formato: e.target.value }))} />
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <TextField fullWidth label="Software" size="small"
                      value={newConjunto.software ?? ''}
                      onChange={e => setNewConjunto(p => ({ ...p, software: e.target.value }))} />
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <TextField fullWidth label="Volumen estimado" size="small"
                      value={newConjunto.volumen_estimado ?? ''}
                      onChange={e => setNewConjunto(p => ({ ...p, volumen_estimado: e.target.value }))} />
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <TextField fullWidth label="Licencia" size="small"
                      value={newConjunto.licencia ?? 'CC BY 4.0'}
                      onChange={e => setNewConjunto(p => ({ ...p, licencia: e.target.value }))} />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField fullWidth label="Ubicación Nextcloud" size="small"
                      value={newConjunto.ubicacion_nextcloud ?? ''}
                      onChange={e => setNewConjunto(p => ({ ...p, ubicacion_nextcloud: e.target.value }))}
                      helperText="Ruta en el repositorio Nextcloud" />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="DOI" size="small"
                      value={newConjunto.doi ?? ''}
                      onChange={e => setNewConjunto(p => ({ ...p, doi: e.target.value }))} />
                  </Grid>
                </Grid>
                <Box display="flex" gap={1} mt={2}>
                  <Button variant="contained" size="small" onClick={handleAddConjunto}>Agregar</Button>
                  <Button size="small" onClick={() => setAddingConjunto(false)}>Cancelar</Button>
                </Box>
              </Paper>
            )}

            {conjuntos.length === 0 ? (
              <Alert severity="info">No hay conjuntos de datos registrados.</Alert>
            ) : conjuntos.map((c, i) => (
              <Paper key={i} variant="outlined" sx={{ p: 2, mb: 1 }}>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start" flexWrap="wrap" gap={1}>
                  <Box>
                    <Typography fontWeight="bold">{c.descripcion}</Typography>
                    <Box display="flex" gap={1} mt={0.5} flexWrap="wrap">
                      <Chip label={c.tipo_coar ?? 'dataset'} size="small" color="primary" variant="outlined" />
                      {c.tecnica_caracterizacion && <Chip label={c.tecnica_caracterizacion} size="small" />}
                      {c.formato && <Chip label={c.formato} size="small" variant="outlined" />}
                      <Chip label={c.licencia ?? 'CC BY 4.0'} size="small" color="success" variant="outlined" />
                    </Box>
                  </Box>
                  {c.doi && (
                    <Typography variant="caption" color="primary">DOI: {c.doi}</Typography>
                  )}
                </Box>
                {c.ubicacion_nextcloud && (
                  <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                    📁 {c.ubicacion_nextcloud}
                  </Typography>
                )}
              </Paper>
            ))}
          </Box>
        )}

        <Divider sx={{ my: 2 }} />
        <Box display="flex" justifyContent="space-between">
          <Button disabled={step === 0} onClick={() => setStep(s => s - 1)}>Anterior</Button>
          <Button variant="contained" disabled={step === STEPS.length - 1} onClick={() => setStep(s => s + 1)}>
            Siguiente
          </Button>
        </Box>
      </Paper>
    </Box>
  )
}
