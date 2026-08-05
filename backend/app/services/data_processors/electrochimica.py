"""
Procesador Electroquímica: LSV, CV, EIS, Tafel, Cronoamperometría
"""
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import io
import base64
from typing import Dict, Any, Optional


def _fig_to_b64(fig) -> str:
    buf = io.BytesIO()
    fig.savefig(buf, format='png', dpi=120, bbox_inches='tight')
    buf.seek(0)
    plt.close(fig)
    return base64.b64encode(buf.read()).decode('utf-8')


def _read_csv_flexible(file_content: bytes) -> pd.DataFrame:
    """Leer CSV con separador flexible (coma, punto y coma, tabulación)."""
    for sep in [',', ';', '\t', ' ']:
        try:
            df = pd.read_csv(io.BytesIO(file_content), sep=sep, comment='#')
            if len(df.columns) >= 2:
                return df
        except Exception:
            continue
    raise ValueError("No se pudo leer el archivo como CSV")


def process_lsv(file_content: bytes, area_cm2: float = 1.0,
                ref_she_offset: float = 0.0) -> Dict[str, Any]:
    """
    Procesar LSV (Linear Sweep Voltammetry).
    Calcula curva de polarización y sobrepotencial a 10 mA/cm².
    Columnas esperadas: potential(V), current(A) o current_density(mA/cm²)
    """
    try:
        df = _read_csv_flexible(file_content)
        cols = [c.lower().strip() for c in df.columns]

        v_col = next((df.columns[i] for i, c in enumerate(cols)
                      if any(k in c for k in ['potential', 'volt', 'v', 'e'])), df.columns[0])
        i_col = next((df.columns[i] for i, c in enumerate(cols)
                      if any(k in c for k in ['current', 'curr', 'i', 'a', 'ma'])), df.columns[1])

        df = df[[v_col, i_col]].dropna()
        V = df[v_col].values.astype(float)
        I = df[i_col].values.astype(float)

        # Convertir a densidad de corriente (mA/cm²)
        if I.max() < 1:  # Probablemente en Amperes
            J = I * 1000 / area_cm2
        else:
            J = I / area_cm2

        V_she = V + ref_she_offset

        # Encontrar sobrepotencial a 10 mA/cm²
        target = 10.0
        idx_target = np.argmin(np.abs(J - target))
        eta_10 = float(V_she[idx_target])

        # Equilibrium potential (OER=1.23V, HER=0V vs SHE)
        # Asume HER si potenciales negativos predominan
        if np.median(V_she) < 0:
            E_eq = 0.0
            tipo = "HER"
        else:
            E_eq = 1.23
            tipo = "OER"

        overpotential_10 = abs(eta_10 - E_eq) * 1000  # mV

        fig, ax = plt.subplots(figsize=(8, 5))
        ax.plot(V_she, J, 'b-', linewidth=1.5)
        ax.axhline(target, color='r', linestyle='--', label=f'{target} mA/cm²')
        ax.axvline(eta_10, color='g', linestyle=':', label=f'η₁₀ = {overpotential_10:.0f} mV')
        ax.set_xlabel('Potencial vs SHE (V)', fontsize=12)
        ax.set_ylabel('Densidad de corriente (mA/cm²)', fontsize=12)
        ax.set_title(f'Curva de Polarización LSV - {tipo}', fontsize=13)
        ax.legend(fontsize=10)
        ax.grid(True, alpha=0.3)

        return {
            "tipo": tipo,
            "overpotential_10_mV": round(overpotential_10, 1),
            "potential_at_10mAcm2": round(float(eta_10), 4),
            "j_max_mAcm2": round(float(J.max()), 2),
            "lsv_plot_base64": _fig_to_b64(fig),
        }
    except Exception as e:
        return {"error": f"Error procesando LSV: {str(e)}"}


def process_cv(file_content: bytes, area_cm2: float = 1.0) -> Dict[str, Any]:
    """
    Procesar CV (Cyclic Voltammetry) y calcular ECSA/Cdl.
    Columnas: potential(V), current(A)
    """
    try:
        df = _read_csv_flexible(file_content)
        df = df.dropna()
        V = df.iloc[:, 0].values.astype(float)
        I = df.iloc[:, 1].values.astype(float)
        J = I * 1000 / area_cm2

        # Calcular corrientes a potencial medio
        v_mid = (V.max() + V.min()) / 2
        idx_mid = np.argmin(np.abs(V - v_mid))

        # Buscar corrientes catódica y anódica en ese potencial
        # Separar barrido de ida y vuelta
        n = len(V) // 2
        J_anodic = J[:n]
        J_cathodic = J[n:]

        j_anodic_mid = np.interp(v_mid, V[:n], J_anodic) if len(V[:n]) > 0 else 0
        j_cathodic_mid = np.interp(v_mid, V[n:], J_cathodic) if len(V[n:]) > 0 else 0

        # Cdl (scan rate typical 10 mV/s assumed)
        scan_rate = 0.01  # V/s asumido
        Cdl = abs(j_anodic_mid - j_cathodic_mid) / (2 * scan_rate) / 1000  # F/cm²

        fig, ax = plt.subplots(figsize=(8, 5))
        ax.plot(V, J, 'b-', linewidth=1.5)
        ax.axhline(0, color='k', linewidth=0.8)
        ax.set_xlabel('Potencial (V)', fontsize=12)
        ax.set_ylabel('Densidad de corriente (mA/cm²)', fontsize=12)
        ax.set_title('Voltametría Cíclica (CV)', fontsize=13)
        ax.grid(True, alpha=0.3)

        return {
            "cdl_F_cm2": round(float(Cdl), 6),
            "j_anodic_mid": round(float(j_anodic_mid), 4),
            "j_cathodic_mid": round(float(j_cathodic_mid), 4),
            "v_range": [round(float(V.min()), 3), round(float(V.max()), 3)],
            "cv_plot_base64": _fig_to_b64(fig),
        }
    except Exception as e:
        return {"error": f"Error procesando CV: {str(e)}"}


def process_eis(file_content: bytes) -> Dict[str, Any]:
    """
    Procesar EIS (Electrochemical Impedance Spectroscopy).
    Columnas: frequency(Hz), Z_real(Ω), Z_imag(Ω)
    """
    try:
        df = _read_csv_flexible(file_content)
        df = df.dropna()
        cols = df.columns.tolist()

        freq = df.iloc[:, 0].values.astype(float)
        z_real = df.iloc[:, 1].values.astype(float)
        z_imag = df.iloc[:, 2].values.astype(float) if len(cols) > 2 else np.zeros_like(z_real)

        # Negativo para diagrama Nyquist convencional
        z_imag_neg = -np.abs(z_imag)

        # Estimar Rct (diámetro del semicírculo → máximo de -Z_imag)
        idx_max = np.argmax(-z_imag_neg)
        Rct = float(z_real[idx_max])
        Rs = float(z_real.min())  # Resistencia de solución

        fig, ax = plt.subplots(figsize=(7, 6))
        ax.plot(z_real, z_imag_neg, 'bo-', markersize=4, linewidth=1.5)
        ax.set_xlabel("Z' (Ω·cm²)", fontsize=12)
        ax.set_ylabel("-Z'' (Ω·cm²)", fontsize=12)
        ax.set_title("Diagrama de Nyquist (EIS)", fontsize=13)
        ax.set_aspect('equal')
        ax.grid(True, alpha=0.3)

        return {
            "Rs_ohm": round(Rs, 3),
            "Rct_ohm": round(Rct, 3),
            "freq_range_Hz": [round(float(freq.min()), 4), round(float(freq.max()), 2)],
            "nyquist_plot_base64": _fig_to_b64(fig),
        }
    except Exception as e:
        return {"error": f"Error procesando EIS: {str(e)}"}


def process_tafel(file_content: bytes, eta_min: float = -0.3,
                  eta_max: float = 0.3) -> Dict[str, Any]:
    """
    Calcular pendiente de Tafel desde datos LSV.
    Columnas: overpotential(V), log10(j)  o  potential(V), current(A)
    """
    try:
        df = _read_csv_flexible(file_content)
        df = df.dropna()
        V = df.iloc[:, 0].values.astype(float)
        I = df.iloc[:, 1].values.astype(float)

        # Convertir a log10(|j|)
        J = np.abs(I)
        J = np.where(J > 0, J, 1e-12)
        log_J = np.log10(J)

        # Región Tafel (rango lineal en semilog)
        mask = (V >= eta_min) & (V <= eta_max)
        V_t = V[mask]
        logJ_t = log_J[mask]

        if len(V_t) < 3:
            return {"error": "Región Tafel muy pequeña. Ajuste eta_min y eta_max."}

        coeffs = np.polyfit(logJ_t, V_t, 1)
        tafel_slope_mV = abs(coeffs[0]) * 1000  # mV/decade

        fig, ax = plt.subplots(figsize=(7, 5))
        ax.plot(log_J, V * 1000, 'b.', markersize=4, label='Datos')
        ax.plot(logJ_t, np.polyval(coeffs, logJ_t) * 1000, 'r-',
                linewidth=2, label=f'b = {tafel_slope_mV:.1f} mV/dec')
        ax.set_xlabel('log₁₀|j| (mA/cm²)', fontsize=12)
        ax.set_ylabel('Sobrepotencial η (mV)', fontsize=12)
        ax.set_title('Pendiente de Tafel', fontsize=13)
        ax.legend(fontsize=10)
        ax.grid(True, alpha=0.3)

        return {
            "tafel_slope_mV_dec": round(float(tafel_slope_mV), 2),
            "exchange_current_density": round(float(10 ** (-coeffs[1] / coeffs[0])), 6),
            "tafel_plot_base64": _fig_to_b64(fig),
        }
    except Exception as e:
        return {"error": f"Error procesando Tafel: {str(e)}"}
