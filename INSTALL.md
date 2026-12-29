# Instalación paso a paso

## 1. Antes de empezar
- Instale **Docker Desktop** (Windows/Mac) o Docker + Docker Compose (Linux), y **Git**.
- El equipo debe estar en la misma red que Nextcloud (`192.168.111.95:9999`).

## 2. Descargar el proyecto
```bash
git clone https://github.com/esacaris/monitoreo-proin-v2.git
cd monitoreo-proin-v2
git checkout claude/gimaecc-research-platform-1u0e1u   # mientras no se fusione con main
```

## 3. Configurar
```bash
cp .env.example .env
```
Abra `.env` y complete:
- `DB_PASSWORD`: una contraseña para la base de datos (defínala antes del primer arranque).
- `SECRET_KEY`: un texto aleatorio de al menos 32 caracteres. Si queda vacío, las sesiones
  se cierran cada vez que se reinicia el servidor.

## 4. Arrancar
```bash
docker-compose up -d --build
docker-compose exec backend python init_db.py
```
El segundo comando (solo la primera vez) crea los 4 proyectos y los 32 usuarios.

## 5. Entrar
- En el mismo equipo: http://localhost:8080
- Desde otro equipo de la red: `http://<IP-del-servidor>:8080`
- Usuario `admin_gimaecc`, contraseña `admin_gimaecc_pass2026`

## 6. Primeras tareas (importante)
1. Cada usuario cambia su contraseña con el icono de la llave (arriba a la derecha).
   Las contraseñas iniciales son predecibles.
2. El Monitor entra a **Usuarios** y registra la contraseña Nextcloud real de cada cuenta.
   Sin ella no se pueden subir sustentos ni navegar las carpetas.
3. El IP entra a su proyecto e importa la matriz de hitos o crea los hitos a mano.

## Problemas comunes
| Síntoma | Qué hacer |
|---|---|
| La página no abre | `docker-compose ps` y `docker-compose logs backend` |
| "Demasiados intentos" | Espere 5 minutos |
| Error al subir a Nextcloud | Revise la contraseña Nextcloud del usuario y que el NAS responda |
| Actualizar a una nueva versión | `git pull` y `docker-compose up -d --build` |

## Copia de seguridad
```bash
docker-compose exec -T db pg_dump -U postgres gimaecc_proyectos > respaldo.sql
```
Guarde además la carpeta `backend/uploads` (documentos subidos).

## Para desarrolladores
```bash
cd backend && pip install -r requirements-dev.txt && python -m pytest     # Python 3.11
cd frontend && npm install && npm run dev                                 # proxy a :8000
```
