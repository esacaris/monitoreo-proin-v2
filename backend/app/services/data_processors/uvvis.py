"""
Procesador UV-Vis: Cálculo de Bandgap por método Tauc Plot
"""
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import io
import base64
from typing import Dict, Any, Tuple


PLANCK_EV = 4.135667696e-15  # eV·s
C_LIGHT = 2.998e8             # m/s


def wavelength_to_ev(wavelength_nm: np.ndarray) -> np.ndarray:
    """Convertir longitud de onda (nm) a energía (eV)."""
    return (PLANCK_EV * C_LIGHT) / (wavelength_nm * 1e-9)


def compute_tauc(energy_ev: np.ndarray, absorbance: np.ndarray, transition: str = "direct") -> np.ndarray:
    """
    Calcular (αhν)^n donde n=2 para transición directa, n=0.5 para indirecta.
    Aquí usamos absorbance como proxy de α (coeficiente de absorción).
    """
    n = 2 if transition == "direct" else 0.5
    alpha = absorbance  # proxy
    tauc = (alpha * energy_ev) ** n
    return tauc


def find_linear_region(energy_ev: np.ndarray, tauc: np.ndarray,
                       e_min: float, e_max: float) -> Tuple[np.ndarray, np.ndarray]:
    """Extraer región lineal para el ajuste."""
    mask = (energy_ev >= e_min) & (energy_ev <= e_max)
    return energy_ev[mask], tauc[mask]


def linear_fit_bandgap(energy_ev: np.ndarray, tauc: np.ndarray) -> Tuple[float, np.ndarray, np.ndarray]:
    """
    Ajuste lineal en la región de absorción.
    El bandgap es la intersección de la línea con el eje x (tauc=0).
    """
    coeffs = np.polyfit(energy_ev, tauc, 1)
    slope, intercept = coeffs
    bandgap = -intercept / slope if slope != 0 else 0.0
    fit_line = np.poly1d(coeffs)
    return bandgap, coeffs, fit_line


def generate_tauc_plot(energy_ev: np.ndarray, tauc: np.ndarray,
                       e_fit: np.ndarray, fit_line, bandgap: float,
                       transition: str) -> str:
    """Generar imagen del Tauc plot y devolver como base64."""
    fig, ax = plt.subplots(figsize=(8, 5))

    ax.plot(energy_ev, tauc, 'b-', linewidth=1.5, label='Datos')
    x_ext = np.linspace(e_fit.min() - 0.2, e_fit.max() + 0.2, 100)
    ax.plot(x_ext, fit_line(x_ext), 'r--', linewidth=1.5, label='Ajuste lineal')
    ax.axvline(bandgap, color='g', linestyle=':', linewidth=1.5,
               label=f'Eg = {bandgap:.3f} eV')
    ax.axhline(0, color='k', linewidth=0.8)

    ylabel = r'$(\alpha h\nu)^2$ (eV/cm)$^2$' if transition == "direct" \
        else r'$(\alpha h\nu)^{0.5}$ (eV/cm)$^{0.5}$'
    ax.set_xlabel('Energía del fotón hν (eV)', fontsize=12)
    ax.set_ylabel(ylabel, fontsize=12)
    title = "Tauc Plot - Transición " + ("Directa" if transition == "direct" else "Indirecta")
    ax.set_title(title, fontsize=13)
    ax.legend(fontsize=10)
    ax.set_xlim([max(energy_ev.min(), bandgap - 1.5), energy_ev.max()])
    ax.set_ylim(bottom=0)
    ax.grid(True, alpha=0.3)
    plt.tight_layout()

    buf = io.BytesIO()
    plt.savefig(buf, format='png', dpi=120)
    buf.seek(0)
    plt.close(fig)
    return base64.b64encode(buf.read()).decode('utf-8')


def process_uvvis(file_content: bytes, transition: str = "direct",
                  e_min: float = None, e_max: float = None) -> Dict[str, Any]:
    """
    Procesar datos UV-Vis y calcular bandgap por Tauc plot.

    file_content: bytes de CSV con columnas wavelength(nm), absorbance
    transition: 'direct' o 'indirect'
    e_min, e_max: rango (eV) para ajuste lineal (autodetectado si None)
    """
    try:
        df = pd.read_csv(io.BytesIO(file_content))

        # Detectar columnas
        cols = [c.lower().strip() for c in df.columns]
        wl_col = next((df.columns[i] for i, c in enumerate(cols)
                       if any(k in c for k in ['wavelength', 'lambda', 'nm', 'wl'])), df.columns[0])
        abs_col = next((df.columns[i] for i, c in enumerate(cols)
                        if any(k in c for k in ['abs', 'absorbance', 'a'])), df.columns[1])

        df = df[[wl_col, abs_col]].dropna()
        df.columns = ['wavelength', 'absorbance']
        df = df.sort_values('wavelength')

        wavelength = df['wavelength'].values.astype(float)
        absorbance = df['absorbance'].values.astype(float)
        absorbance = np.maximum(absorbance, 0)

        energy = wavelength_to_ev(wavelength)
        tauc = compute_tauc(energy, absorbance, transition)

        # Autodetectar región lineal si no se especifica
        if e_min is None or e_max is None:
            peak_idx = np.argmax(np.gradient(tauc, energy))
            e_center = energy[peak_idx]
            e_min_auto = max(e_center - 0.3, energy.min())
            e_max_auto = min(e_center + 0.3, energy.max())
            e_min = e_min if e_min is not None else float(e_min_auto)
            e_max = e_max if e_max is not None else float(e_max_auto)

        e_fit, tauc_fit = find_linear_region(energy, tauc, e_min, e_max)

        if len(e_fit) < 3:
            return {"error": "Región de ajuste muy pequeña. Ajuste los valores E_min y E_max."}

        bandgap, coeffs, fit_line = linear_fit_bandgap(e_fit, tauc_fit)

        if bandgap < 0 or bandgap > 10:
            return {"error": f"Bandgap calculado ({bandgap:.3f} eV) fuera de rango. Ajuste la región de ajuste."}

        plot_b64 = generate_tauc_plot(energy, tauc, e_fit, fit_line, bandgap, transition)

        return {
            "bandgap_ev": round(float(bandgap), 4),
            "transition": transition,
            "e_fit_min": round(float(e_min), 3),
            "e_fit_max": round(float(e_max), 3),
            "r_squared": round(float(np.corrcoef(e_fit, tauc_fit)[0, 1] ** 2), 4),
            "n_points": len(df),
            "wavelength_range": [float(wavelength.min()), float(wavelength.max())],
            "tauc_plot_base64": plot_b64,
        }

    except Exception as e:
        return {"error": f"Error procesando UV-Vis: {str(e)}"}
