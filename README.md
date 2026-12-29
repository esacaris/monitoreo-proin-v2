# GIMAECC — Plataforma de Gestión de Investigación UNJBG

Sistema web completo para la gestión de proyectos de investigación del **Grupo de Investigación de Materiales Avanzados, Energía, Ciencias del Clima y Computación (GIMAECC)** de la Universidad Nacional Jorge Basadre Grohmann (UNJBG), Tacna — Perú.

---

## 👥 Roles de Usuario

### 🔵 Monitor de Proyecto (`admin_gimaecc`, `admin_global1-3`)
- Acceso a **todos** los proyectos registrados
- Visualización completa de toda la información
- Aprobación (VB) de informes y órdenes de servicio
- Gestión de usuarios del sistema
- Dashboard global con vista consolidada
- Acceso a todos los módulos

### 🟣 Investigador Principal (`{prefix}_admin`)
- Acceso a **su proyecto**
- Visualización completa de equipo técnico y administrativo
- Aprobación (VB/conformidad) de informes y órdenes de servicio
- Dashboard con alertas de órdenes y estado del equipo
- Acceso: Proyectos, Tareas, PGD CONCYTEC, Procesamiento, Órdenes, Informes, Compras, Inventarios, Documentos, Nextcloud

### 🟢 Asistente Administrativo (`{prefix}_adm1`, `{prefix}_adm2`)
- Gestión de compras, inventarios y documentos administrativos
- Registro y seguimiento de órdenes de servicio
- **Recibe alertas** de órdenes próximas a vencer (gestiona el pedido de renovación)
- Presentación de informes trimestrales o por hito
- Dashboard con sus tareas y órdenes a cargo

### 🟠 Asistente Técnico (`{prefix}_tec1` a `{prefix}_tec4`)
- Carga de data bruta, informes técnicos y documentos originales
- Procesamiento científico de datos (UV-Vis, XRD, Electroquímica)
- Presentación de informes trimestrales o por hito
- Tareas diarias y seguimiento de actividades

> **Prefijos por proyecto:** `batio3`, `perov`, `peliculas`, `nanomicro`

---

## 🎯 Módulos del Sistema

### 1. Dashboard diferenciado por rol
- **Monitor**: semáforo de todos los proyectos y bandeja de pendientes de conformidad
- **Investigador Principal**: paneles de equipo + alertas de órdenes de servicio
- **Asistentes**: tareas pendientes + órdenes propias con barra de progreso

### 2. Proyectos de Investigación
- 4 proyectos GIMAECC: BaTiO₃, Perovskita, Películas Delgadas, Nanotecnología Microbiana
- Hitos e indicadores con % de avance
- Cronograma de actividades mensual
- Tabs: General · Hitos · Actividades · Presupuesto · Compras · Inventarios · Informes

### Trámites (área usuaria → DIGIN)
- El equipo del proyecto envía un pedido de servicio o compra con mensaje y documentos adjuntos
- El Monitor (DIGIN) lo recibe con aviso en el menú: observa, rechaza o acepta
- Al aceptar, se sigue oficina por oficina y quien lo envió ve dónde está
- El asistente técnico ve sus propios trámites; IP y administrativos, los de su proyecto

### 3. Tareas Diarias
- Registro de cumplimiento y evidencias
- Flujo de revisión por IP

### 4. Nextcloud (NAS WD My Cloud PR4100)
- Integración WebDAV con Nextcloud 24 en `192.168.111.95:9999`
- Navegación de carpetas y descarga/subida de archivos
- Carpetas estructuradas por proyecto

### 5. PGD CONCYTEC
- Wizard de 6 pasos (Secciones 2–10 del Formato E 067-2026-02)
- Tipos de conjuntos de datos con vocabulario COAR
- Exportación PDF (Anexo 10)

### 6. Procesamiento Científico
- **UV-Vis**: gráfico de Tauc, cálculo de bandgap (eV) directo/indirecto
- **XRD**: conversión XRDML→XY, Scherrer, Williamson-Hall
- **Electroquímica**: LSV (η₁₀), CV (Cdl/ECSA), EIS (Nyquist/Rct), Tafel slope
- Gráficos generados con Matplotlib → imagen en respuesta JSON

### 7. Órdenes de Servicio
- Campos: `numero_orden`, `siaf`, `fecha_inicio`, `duracion_dias` (default 30)
- Sistema de alertas automático:
  | Días restantes | Alerta |
  |---|---|
  | > 20 | Normal |
  | ≤ 20 | 🟡 Próximo |
  | ≤ 15 | 🟠 Nuevo Servicio (admin gestiona pedido) |
  | ≤ 7 | 🔴 Crítico |
  | Vencido | ⛔ Vencido |
- IP/Monitor dan la **conformidad (VB)**
- Asistente Administrativo recibe las alertas y gestiona la renovación
- Opción "Suspender servicio" para desactivar alertas
- Subida de documentos a Nextcloud (informe técnico, data bruta, doc original)

### 8. Informes
- **Por Hito**: resumen de cumplimiento, autoanálisis, problemas técnicos/admin
- **Avance Trimestral**: metas por nivel (propósito/componente/actividad), valores alcanzados
- IP/Monitor aprueban o marcan observaciones

### 9. Compras y Servicios
- Flujo completo de 11 etapas por oficinas UNJBG
- Bienes: ... → Recepción Almacén → Conformidad
- Servicios: ... → Informe Culminación → Conformidad
- Seguimiento en tiempo real con stepper visual

### 10. Inventarios
- Materiales y equipos de laboratorio
- Insumos de laboratorio
- Evaluación Conforme (C) / No Conforme (NC)
- Control por número de registro, marca y responsable

### 11. Documentos
- Subida de archivos al servidor
- Tipos: informe técnico/financiero, contrato, resolución, acta, oficio, carta, orden de servicio/compra, otro
- Descarga solo con sesión y acceso al proyecto

### 12. Usuarios (solo Monitor)
- CRUD completo de usuarios
- Asignación de rol y proyecto

---

## 🏗️ Arquitectura

### Backend
- **Framework**: FastAPI (Python 3.11+)
- **ORM**: SQLAlchemy
- **Base de Datos**: PostgreSQL 15
- **Autenticación**: JWT (8 horas)
- **Nextcloud**: WebDAV (`webdavclient3`)
- **Ciencia**: NumPy, SciPy, Matplotlib (Agg)
- **PDF**: ReportLab

### Frontend
- **Framework**: React 18 + TypeScript
- **UI**: Material-UI v5 (MUI)
- **Enrutamiento**: React Router v6
- **HTTP**: Axios
- **Gráficos**: Recharts

### Infraestructura
- **Contenedores**: Docker + Docker Compose
- **Servidor web**: Nginx (SPA routing + proxy `/api/`)
- **NAS**: WD My Cloud PR4100 con Nextcloud 24

---

## 🚀 Instalación

### Requisitos
- Docker 20.10+
- Docker Compose 2.0+
- Acceso a red local `192.168.111.95:9999` (Nextcloud)

### Levantar con Docker

Guía detallada: [INSTALL.md](INSTALL.md)

```bash
git clone https://github.com/esacaris/monitoreo-proin-v2.git
cd monitoreo-proin-v2
docker-compose up -d
```

Servicios:
- **Frontend**: http://localhost:8080
- **Backend API**: http://localhost:8000
- **Docs API**: http://localhost:8000/docs

### Inicializar base de datos con datos GIMAECC

```bash
docker-compose exec backend python init_db.py
```

Crea los 4 proyectos y 32 usuarios (4 monitores + 7 por proyecto × 4 proyectos).  
Contraseña: `{username}_pass2026`

---

## 🔐 Seguridad

- Autenticación JWT con roles en token
- Contraseñas con bcrypt
- Control de acceso por proyecto y rol en el servidor
- Ver [AUDITORIA.md](AUDITORIA.md): correcciones, pendientes y lo no verificado
- SQLAlchemy previene SQL Injection

---

## 📝 Licencia

Uso exclusivo de la Universidad Nacional Jorge Basadre Grohmann (UNJBG) — GIMAECC.
