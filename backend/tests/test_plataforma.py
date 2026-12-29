"""Pruebas de extremo a extremo por rol."""
import io
from datetime import date, timedelta

import pandas as pd
import pytest

from conftest import API

ROLES = ["admin_gimaecc", "batio3_admin", "batio3_adm1", "batio3_tec1"]


def pid(como):
    return como("batio3_admin")[1]["proyecto_id"]


def otro_pid(como):
    return como("perov_admin")[1]["proyecto_id"]


@pytest.mark.parametrize("usuario", ROLES)
def test_cada_rol_accede_a_su_proyecto(client, como, usuario):
    h, _ = como(usuario)
    p = pid(como)
    for ruta in (f"proyectos/{p}", f"proyectos/{p}/resumen", f"hitos/proyecto/{p}", f"compras/proyecto/{p}",
                 f"documentos/proyecto/{p}", f"inventarios/materiales/{p}", f"inventarios/insumos/{p}",
                 f"gastos/proyecto/{p}", f"actividades/proyecto/{p}", f"informes/trimestral/{p}",
                 f"ordenes/proyecto/{p}", f"usuarios/proyecto/{p}"):
        r = client.get(f"{API}/{ruta}", headers=h)
        assert r.status_code == 200, f"{ruta}: {r.status_code} {r.text}"


@pytest.mark.parametrize("usuario", ["batio3_admin", "batio3_adm1", "batio3_tec1"])
def test_no_se_ve_otro_proyecto(client, como, usuario):
    h, _ = como(usuario)
    p = otro_pid(como)
    for ruta in (f"proyectos/{p}", f"hitos/proyecto/{p}", f"compras/proyecto/{p}", f"documentos/proyecto/{p}",
                 f"pgd/{p}", f"procesamiento/historial/{p}", f"ordenes/proyecto/{p}", f"usuarios/proyecto/{p}"):
        assert client.get(f"{API}/{ruta}", headers=h).status_code == 403, ruta
    assert len(client.get(f"{API}/proyectos/", headers=h).json()) == 1


def test_no_hay_registro_publico(client):
    r = client.post(f"{API}/auth/register", json={"username": "x", "email": "x@unjbg.edu.pe",
                                                  "password": "12345678", "role": "monitor"})
    assert r.status_code in (404, 405)


def test_cambiar_password_y_bloqueo_por_intentos(client, como):
    h, _ = como("nanomicro_tec4")
    url = f"{API}/auth/cambiar-password"
    assert client.post(url, headers=h, json={"actual": "mala", "nueva": "nuevaclave123"}).status_code == 400
    ok = client.post(url, headers=h, json={"actual": "nanomicro_tec4_pass2026", "nueva": "nuevaclave123"})
    assert ok.status_code == 204
    codigos = [client.post(f"{API}/auth/login", data={"username": "nanomicro_tec4", "password": "x"}).status_code
               for _ in range(10)]
    assert codigos[0] == 401 and codigos[-1] == 429


def test_hitos_y_panel_de_gestion(client, como):
    ip, _ = como("batio3_admin")
    tec, _ = como("batio3_tec1")
    ayer = str(date.today() - timedelta(days=1))
    hito = {"proyecto_id": pid(como), "numero_hito": 1, "descripcion": "Síntesis", "fecha_fin": ayer}
    assert client.post(f"{API}/hitos/", headers=tec, json=hito).status_code == 403
    assert client.post(f"{API}/hitos/", headers=ip, json=hito).status_code == 201

    fila = client.get(f"{API}/gestion/panel", headers=ip).json()["proyectos"][0]
    assert fila["semaforo"] == "rojo" and fila["hitos_atrasados"] == 1
    assert len(client.get(f"{API}/gestion/panel", headers=como("admin_gimaecc")[0]).json()["proyectos"]) == 4
    assert client.get(f"{API}/gestion/panel", headers=tec).status_code == 403


def test_informe_observado_corregido_y_aprobado(client, como):
    ip, _ = como("batio3_admin")
    tec, _ = como("batio3_tec1")
    hito_id = client.get(f"{API}/hitos/proyecto/{pid(como)}", headers=tec).json()[0]["id"]
    inf = client.post(f"{API}/informes/hito", headers=tec, json={"hito_id": hito_id, "numero_informe": "I-1"}).json()
    url = f"{API}/informes/hito/{inf['id']}"
    assert client.put(url, headers=tec, json={"estado": "aprobado"}).status_code == 403
    assert any(x["tipo"] == "informe" for x in client.get(f"{API}/gestion/pendientes", headers=ip).json())
    assert client.put(url, headers=ip, json={"estado": "observado", "observaciones_supervision": "Falta"}).status_code == 200
    assert client.put(url, headers=tec, json={"otros_resultados": "Corregido"}).json()["estado"] == "en_revision"
    assert client.put(url, headers=ip, json={"estado": "aprobado"}).json()["estado"] == "aprobado"


def test_orden_de_servicio_completa(client, como, monkeypatch):
    from app.services import nextcloud_client as nc
    monkeypatch.setattr(nc, "upload_file", lambda *a, **k: True)
    adm, _ = como("batio3_adm1")
    ip, _ = como("batio3_admin")
    tec, tecnico = como("batio3_tec1")
    _, ajeno = como("perov_tec1")
    datos = {"proyecto_id": pid(como), "asistente_id": ajeno["id"], "descripcion": "Análisis XRD",
             "tipo_asistente": "tecnico", "fecha_inicio": str(date.today() - timedelta(days=20))}
    assert client.post(f"{API}/ordenes/", headers=adm, json=datos).status_code == 400
    datos["asistente_id"] = tecnico["id"]
    orden = client.post(f"{API}/ordenes/", headers=adm, json=datos).json()
    assert orden["alerta"] == "nuevo_servicio"
    url = f"{API}/ordenes/{orden['id']}"
    assert client.put(url, headers=tec, json={"descripcion": "x"}).status_code == 403
    assert client.put(f"{url}/conformidad", headers=adm, json={"aprobada": True}).status_code == 403

    # Sin credenciales Nextcloud se avisa claramente; con ellas, se sube
    archivo = {"file": ("../../informe.pdf", b"%PDF", "application/pdf")}
    assert client.put(f"{url}/subir-documento", headers=tec, data={"tipo_doc": "informe"}, files=archivo).status_code == 400
    admin, _ = como("admin_gimaecc")
    assert client.put(f"{API}/usuarios/{tecnico['id']}", headers=admin,
                      json={"nextcloud_password": "clave-nextcloud"}).status_code == 200
    r = client.put(f"{url}/subir-documento", headers=tec, data={"tipo_doc": "informe"}, files=archivo)
    assert r.status_code == 200 and ".." not in r.json()["doc_informe_path"], r.text

    nueva = client.post(f"{url}/renovar", headers=adm)
    assert nueva.status_code == 201 and nueva.json()["fecha_inicio"] == str(date.today() + timedelta(days=10))
    assert client.post(f"{url}/renovar", headers=adm).status_code == 400
    assert client.put(f"{url}/conformidad", headers=ip, json={"aprobada": True}).json()["estado"] == "completado"


def test_compras_avanzan_por_etapas(client, como):
    adm, _ = como("batio3_adm1")
    tec, _ = como("batio3_tec1")
    datos = {"proyecto_id": pid(como), "tipo": "bien", "descripcion": "Reactivos", "fecha_solicitud": str(date.today())}
    assert client.post(f"{API}/compras/", headers=tec, json=datos).status_code == 403
    sol = client.post(f"{API}/compras/", headers=adm, json=datos).json()
    r = client.put(f"{API}/compras/{sol['id']}/etapa/emision_oficio", headers=adm, json={"estado": "aprobado"})
    assert r.status_code == 200 and r.json()["etapa_actual"] == "igi", r.text
    assert [x["id"] for x in client.get(f"{API}/compras/proyecto/{pid(como)}", headers=adm).json()] == [sol["id"]]


def test_presupuesto_e_inventario(client, como):
    adm, _ = como("batio3_adm1")
    gasto = {"proyecto_id": pid(como), "descripcion_gasto": "Vidriería", "importe_total": 150.5}
    assert client.post(f"{API}/gastos/", headers=adm, json=gasto).status_code == 201
    item = {"proyecto_id": pid(como), "descripcion": "Horno", "cantidad": 1, "tipo": "material",
            "fecha_ingreso": str(date.today())}
    r = client.post(f"{API}/inventarios/materiales", headers=adm, json=item)
    assert r.status_code == 201, r.text


def test_documentos_privados(client, como):
    tec, _ = como("batio3_tec1")
    r = client.post(f"{API}/documentos/upload", headers=tec,
                    params={"proyecto_id": pid(como), "tipo": "informe_tecnico", "titulo": "Acta"},
                    files={"file": ("../../etc/x.txt", b"hola", "text/plain")})
    assert r.status_code == 201, r.text
    doc = r.json()
    assert client.get(f"{API}/documentos/download/{doc['id']}", headers=tec).content == b"hola"
    assert client.get(f"{API}/documentos/download/{doc['id']}").status_code == 401
    assert client.get(f"{API}/documentos/download/{doc['id']}", headers=como("perov_tec1")[0]).status_code == 403
    assert client.get("/" + doc["archivo_url"].lstrip("/")).status_code == 404


def test_tareas_y_pgd(client, como):
    ip, _ = como("batio3_admin")
    tec, tecnico = como("batio3_tec1")
    tarea = {"proyecto_id": pid(como), "asignado_a_id": tecnico["id"], "fecha": str(date.today()), "descripcion": "Pesar"}
    ajena = {**tarea, "asignado_a_id": como("perov_tec1")[1]["id"]}
    assert client.post(f"{API}/tareas/", headers=ip, json=ajena).status_code == 400
    creada = client.post(f"{API}/tareas/", headers=ip, json=tarea).json()
    r = client.put(f"{API}/tareas/{creada['id']}/cumplir", headers=tec, data={"cumplida": "true"})
    assert r.status_code == 200, r.text
    assert client.put(f"{API}/tareas/{creada['id']}/revisar", headers=ip, json={"aprobada": True}).status_code == 200

    pgd = client.post(f"{API}/pgd/", headers=ip, json={"proyecto_id": pid(como), "descripcion_datos": "a < b & c"})
    assert pgd.status_code in (200, 201), pgd.text
    pdf = client.get(f"{API}/pgd/{pgd.json()['id']}/exportar-pdf", headers=ip)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")


def test_importar_matriz_de_hitos_no_duplica(client, como):
    h, _ = como("perov_admin")
    libro = io.BytesIO()
    pd.DataFrame([{"Hito": 1, "Fecha fin": "2027-06-30", "Indicador y resultados al hito": "Muestras",
                   "Total S/": 5000}]).to_excel(libro, sheet_name="3.1", index=False)
    url = f"{API}/importacion/matriz-hitos/{otro_pid(como)}"
    for esperado in (1, 0):
        r = client.post(url, headers=h, files={"file": ("m.xlsx", libro.getvalue())})
        assert r.status_code == 200 and r.json()["hitos_creados"] == esperado, r.text
    assert client.post(url, headers=h, files={"file": ("m.xlsx", b"no es excel")}).status_code == 400


def test_procesamiento_cientifico(client, como):
    import numpy as np
    tec, _ = como("batio3_tec1")
    x = np.linspace(20, 80, 1200)
    y = 10 + sum(1000 * np.exp(-((x - c) / 0.3) ** 2) for c in (31.5, 38.9, 45.3, 56.2))
    xy = "\n".join(f"{a:.3f} {b:.2f}" for a, b in zip(x, y)).encode()
    r = client.post(f"{API}/procesamiento/xrd/convertir", headers=tec, files={"file": ("m.xy", xy)},
                    data={"proyecto_id": pid(como), "do_williamson_hall": "true"})
    assert r.status_code == 200, r.text
    assert r.json()["scherrer_nm"] > 0 and r.json()["n_peaks"] == 4

    cv = "V,I\n" + "\n".join(f"{v:.2f},0.001" for v in np.linspace(0, 1, 20)) + "\n" + \
         "\n".join(f"{v:.2f},-0.001" for v in np.linspace(1, 0, 20))
    r = client.post(f"{API}/procesamiento/electroquimica/cv", headers=tec, files={"file": ("cv.csv", cv.encode())},
                    data={"proyecto_id": pid(como), "scan_rate_mV_s": "20"})
    assert r.status_code == 200, r.text


def test_tramite_del_area_usuaria_al_monitor(client, como):
    tec, _ = como("batio3_tec2")
    mon, _ = como("admin_global1")
    url = f"{API}/tramites/"
    datos = {"proyecto_id": pid(como), "tipo": "servicio", "asunto": "Servicio de análisis", "mensaje": "Adjunto TDR"}
    r = client.post(url, headers=tec, data=datos,
                    files=[("archivos", ("../tdr.pdf", b"%PDF-1", "application/pdf")),
                           ("archivos", ("cotizacion.txt", b"100", "text/plain"))])
    assert r.status_code == 201, r.text
    t = r.json()
    adjunto = t["eventos"][0]["adjuntos"][0]
    assert adjunto["nombre"] == "tdr.pdf"

    avisos = lambda h: client.get(f"{url}avisos", headers=h).json()["total"]
    assert avisos(mon) == 1 and avisos(tec) == 0
    assert any(x["tipo"] == "trámite" for x in client.get(f"{API}/gestion/pendientes", headers=mon).json())
    assert client.get(f"{url}adjunto/{adjunto['id']}", headers=mon).content == b"%PDF-1"
    for ajeno in ("perov_admin", "batio3_tec1"):
        h = como(ajeno)[0]
        assert client.get(f"{url}{t['id']}", headers=h).status_code == 403
        assert client.get(f"{url}adjunto/{adjunto['id']}", headers=h).status_code == 403
        assert client.get(url, headers=h).json() == []

    responder = lambda h, **d: client.post(f"{url}{t['id']}/responder", headers=h, data=d)
    assert responder(tec, accion="aceptar").status_code == 403
    assert responder(mon, accion="observar").status_code == 400
    assert responder(mon, accion="observar", mensaje="Falta firma").json()["estado"] == "observado"
    assert avisos(tec) == 1
    client.get(f"{url}{t['id']}", headers=tec)
    assert avisos(tec) == 0
    assert responder(tec, accion="reenviar", mensaje="Firmado").json()["estado"] == "enviado"

    aceptado = responder(mon, accion="aceptar").json()
    assert aceptado["estado"] == "en_tramite" and aceptado["etapa"]["oficina"] == "emision_oficio"
    assert responder(mon, accion="aceptar").status_code == 400
    compra = aceptado["compra"]["id"]
    for etapa in aceptado["compra"]["etapas"]:
        r = client.put(f"{API}/compras/{compra}/etapa/{etapa['oficina']}", headers=mon, json={"estado": "aprobado"})
        assert r.status_code == 200, r.text
    assert client.get(f"{url}{t['id']}", headers=tec).json()["estado"] == "atendido"
