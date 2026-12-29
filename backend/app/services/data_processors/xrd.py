"""
Procesador XRD: Conversión XRDML→XY y análisis Williamson-Hall
"""
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import io
import base64
import xml.etree.ElementTree as ET
from typing import Dict, Any, List, Tuple


def parse_xrdml(file_content: bytes) -> Tuple[np.ndarray, np.ndarray]:
    """Parsear archivo XRDML (PANalytical) y extraer 2theta e intensidad."""
    root = ET.fromstring(file_content.decode('utf-8', errors='replace'))
    ns = {'xrd': 'http://www.xrdml.com/XRDMeasurement/2.1'}
    # Buscar datos con o sin namespace
    intensities = []
    two_theta_start = None
    two_theta_end = None
    step_size = None

    for scan in root.iter():
        if 'scan' in scan.tag.lower() or 'intensities' in scan.tag.lower():
            pass

    # Buscar intensidades directamente
    for elem in root.iter():
        tag = elem.tag.split('}')[-1].lower()
        if tag == 'intensities' and elem.text:
            intensities = [float(x) for x in elem.text.strip().split()]
        elif tag == 'startposition' and elem.text:
            two_theta_start = float(elem.text)
        elif tag == 'endposition' and elem.text:
            two_theta_end = float(elem.text)
        elif tag == 'stepsize' and elem.text:
            step_size = float(elem.text)

    if not intensities:
        raise ValueError("No se encontraron datos de intensidad en el archivo XRDML")

    if step_size and two_theta_start is not None:
        two_theta = np.array([two_theta_start + i * step_size for i in range(len(intensities))])
    elif two_theta_start is not None and two_theta_end is not None:
        two_theta = np.linspace(two_theta_start, two_theta_end, len(intensities))
    else:
        two_theta = np.arange(len(intensities), dtype=float)

    return two_theta, np.array(intensities)


def parse_xy(file_content: bytes) -> Tuple[np.ndarray, np.ndarray]:
    """Parsear archivo XY (2 columnas: 2theta, intensity)."""
    lines = file_content.decode('utf-8', errors='replace').strip().split('\n')
    data = []
    for line in lines:
        line = line.strip()
        if not line or line.startswith('#') or line.startswith(';'):
            continue
        parts = line.split()
        if len(parts) >= 2:
            try:
                data.append((float(parts[0]), float(parts[1])))
            except ValueError:
                continue
    if not data:
        raise ValueError("No se pudieron leer datos del archivo XY")
    arr = np.array(data)
    return arr[:, 0], arr[:, 1]


def find_peaks(two_theta: np.ndarray, intensity: np.ndarray,
               min_height_pct: float = 5.0) -> List[Dict]:
    """Detectar picos de XRD por umbral de intensidad."""
    from scipy.signal import find_peaks as scipy_find_peaks
    threshold = intensity.max() * (min_height_pct / 100)
    peaks_idx, props = scipy_find_peaks(intensity, height=threshold, distance=5)

    peaks = []
    for idx in peaks_idx:
        peaks.append({
            "two_theta": round(float(two_theta[idx]), 4),
            "intensity": round(float(intensity[idx]), 1),
            "d_spacing": round(float(1.5406 / (2 * np.sin(np.radians(two_theta[idx] / 2)))), 4),
        })
    return sorted(peaks, key=lambda x: -x["intensity"])


def scherrer_fwhm(two_theta: np.ndarray, intensity: np.ndarray,
                   peak_2theta: float, wavelength: float = 1.5406) -> float:
    """Calcular tamaño de cristalito por ecuación de Scherrer."""
    # Extraer región del pico
    window = 2.0  # grados
    mask = np.abs(two_theta - peak_2theta) < window
    t = two_theta[mask]
    i = intensity[mask]
    if len(t) < 5:
        return 0.0

    half_max = (i.max() + i.min()) / 2
    above = t[i >= half_max]
    if len(above) < 2:
        return 0.0
    fwhm_deg = float(above[-1] - above[0])
    fwhm_rad = np.radians(fwhm_deg)
    theta_rad = np.radians(peak_2theta / 2)
    K = 0.9
    D = (K * wavelength) / (fwhm_rad * np.cos(theta_rad))  # en Angstroms
    return round(float(D), 2)


def williamson_hall(peaks: List[Dict], intensities_data: Tuple,
                    wavelength: float = 1.5406) -> Dict[str, Any]:
    """
    Análisis Williamson-Hall para estimar tamaño de cristalito y microdeformación.
    β·cos(θ) = Kλ/D + 4ε·sin(θ)
    """
    two_theta_all, intensity_all = intensities_data
    wh_points = []

    for peak in peaks[:8]:  # Usar los 8 picos más intensos
        t2 = peak["two_theta"]
        theta_rad = np.radians(t2 / 2)
        D = scherrer_fwhm(two_theta_all, intensity_all, t2, wavelength)
        if D <= 0:
            continue
        fwhm_rad = (0.9 * wavelength) / (D * np.cos(theta_rad))
        beta_cos_theta = fwhm_rad * np.cos(theta_rad)
        four_sin_theta = 4 * np.sin(theta_rad)
        wh_points.append({
            "two_theta": t2,
            "beta_cos_theta": float(beta_cos_theta),
            "four_sin_theta": float(four_sin_theta),
        })

    if len(wh_points) < 2:
        return {"error": "Insuficientes picos para análisis Williamson-Hall"}

    x = np.array([p["four_sin_theta"] for p in wh_points])
    y = np.array([p["beta_cos_theta"] for p in wh_points])

    coeffs = np.polyfit(x, y, 1)
    slope, intercept = coeffs

    strain = float(slope)         # Pendiente = microdeformación ε
    D_wh = float(wavelength / intercept) if intercept > 0 else 0.0  # Intercepto = Kλ/D

    # Generar gráfico W-H
    fig, ax = plt.subplots(figsize=(7, 5))
    ax.scatter(x, y, color='blue', s=50, zorder=5, label='Picos experimentales')
    x_fit = np.linspace(x.min() * 0.9, x.max() * 1.1, 100)
    ax.plot(x_fit, np.polyval(coeffs, x_fit), 'r--', label='Ajuste lineal')
    ax.set_xlabel(r'4sin(θ)', fontsize=12)
    ax.set_ylabel(r'β·cos(θ)', fontsize=12)
    ax.set_title(f'Williamson-Hall Plot\nD = {D_wh:.1f} Å, ε = {strain:.5f}', fontsize=12)
    ax.legend(fontsize=10)
    ax.grid(True, alpha=0.3)
    plt.tight_layout()

    buf = io.BytesIO()
    plt.savefig(buf, format='png', dpi=120)
    buf.seek(0)
    plt.close(fig)

    return {
        "cristallite_size_A": round(D_wh, 2),
        "cristallite_size_nm": round(D_wh / 10, 2),
        "microstrain": round(strain, 6),
        "wh_plot_base64": base64.b64encode(buf.read()).decode('utf-8'),
        "n_peaks_used": len(wh_points),
    }


def generate_xrd_plot(two_theta: np.ndarray, intensity: np.ndarray,
                       peaks: List[Dict]) -> str:
    """Generar imagen del difractograma."""
    fig, ax = plt.subplots(figsize=(10, 5))
    ax.plot(two_theta, intensity, 'b-', linewidth=1)
    for peak in peaks[:10]:
        ax.axvline(peak["two_theta"], color='r', alpha=0.4, linestyle='--', linewidth=0.8)
        ax.annotate(f'{peak["two_theta"]:.2f}°',
                    xy=(peak["two_theta"], peak["intensity"]),
                    xytext=(0, 5), textcoords='offset points',
                    fontsize=7, ha='center', color='red')
    ax.set_xlabel('2θ (grados)', fontsize=12)
    ax.set_ylabel('Intensidad (cps)', fontsize=12)
    ax.set_title('Difractograma XRD', fontsize=13)
    ax.grid(True, alpha=0.3)
    plt.tight_layout()

    buf = io.BytesIO()
    plt.savefig(buf, format='png', dpi=120)
    buf.seek(0)
    plt.close(fig)
    return base64.b64encode(buf.read()).decode('utf-8')


def process_xrd(file_content: bytes, filename: str,
                do_williamson_hall: bool = False,
                wavelength_nm: float = 0.154056) -> Dict[str, Any]:
    """Procesar archivo XRD (XRDML o XY)."""
    try:
        ext = filename.lower().rsplit('.', 1)[-1]

        if ext == 'xrdml':
            two_theta, intensity = parse_xrdml(file_content)
        else:
            two_theta, intensity = parse_xy(file_content)

        wavelength = wavelength_nm * 10  # Å
        peaks = find_peaks(two_theta, intensity)
        scherrer_a = scherrer_fwhm(two_theta, intensity, peaks[0]["two_theta"], wavelength) if peaks else 0.0
        plot_b64 = generate_xrd_plot(two_theta, intensity, peaks)

        # Generar contenido XY para descarga
        xy_lines = [f"{t:.4f}\t{i:.1f}" for t, i in zip(two_theta, intensity)]
        xy_content = "\n".join(xy_lines)
        xy_b64 = base64.b64encode(xy_content.encode()).decode('utf-8')

        result = {
            "n_points": len(two_theta),
            "two_theta_range": [round(float(two_theta.min()), 2), round(float(two_theta.max()), 2)],
            "max_intensity": round(float(intensity.max()), 1),
            "peaks": peaks[:15],
            "n_peaks": len(peaks),
            "scherrer_nm": round(scherrer_a / 10, 2) if scherrer_a > 0 else None,
            "xrd_plot_base64": plot_b64,
            "xy_file_base64": xy_b64,
            "xy_filename": filename.rsplit('.', 1)[0] + '.xy',
        }

        if do_williamson_hall and len(peaks) >= 3:
            wh = williamson_hall(peaks, (two_theta, intensity), wavelength)
            result["williamson_hall"] = wh

        return result

    except Exception as e:
        return {"error": f"Error procesando XRD: {str(e)}"}
