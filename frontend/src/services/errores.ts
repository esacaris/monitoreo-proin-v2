/** Convierte un error de la API en un mensaje legible. */
export function mensajeError(e: any, porDefecto = 'No se pudo completar la acción'): string {
  const d = e?.response?.data?.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d)) return d.map((x: any) => `${x.loc?.slice(-1)[0]}: ${x.msg}`).join(' · ')
  return porDefecto
}
