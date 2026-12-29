# Auditoría de la plataforma GIMAECC

## Conclusión
La versión auditada **no llegaba a arrancar** y, una vez arrancada, tres de los cuatro roles no
podían ver su propio proyecto. Ambas cosas están corregidas y cubiertas por pruebas automáticas.

## Bloqueos de arranque (corregidos)
| Problema | Efecto |
|---|---|
| Falta de `Boolean` en el modelo de compras | El servidor no iniciaba |
| Nombre de relación mal escrito en hitos | Error al usar la base de datos |
| `bcrypt` incompatible con `passlib` | No se podían crear usuarios ni iniciar sesión |

## Seguridad (corregido)
| Problema | Solución |
|---|---|
| Cualquiera podía registrarse como Monitor sin sesión | Se eliminó el registro público |
| Un técnico veía el procesamiento de otros proyectos; PGD sin control | Control de acceso único (`core/permissions.py`) |
| Documentos subidos accesibles sin sesión | Descarga solo autenticada y por proyecto |
| Cambiar órdenes, informes o compras sin el rol adecuado | Reglas por rol en el servidor |
| Nombres de archivo que permitían salir de la carpeta | Nombres saneados y límite de tamaño |
| Clave de sesión de ejemplo aceptada | Se reemplaza por una aleatoria |
| Sin límite de intentos de acceso | Bloqueo temporal tras 8 fallos |
| Base de datos expuesta a la red | Solo accesible desde el propio servidor |

## Funciones que fallaban (corregidas)
- IP y asistentes recibían "sin acceso" en proyectos, hitos, informes, compras, documentos e inventarios.
- El Monitor no podía elegir proyecto en los módulos administrativos.
- Subir sustento de una orden fallaba siempre.
- Descargar y subir documentos fallaba; los tipos no coincidían con el servidor.
- UV-Vis, XRD, CV y electroquímica mostraban campos vacíos o ignoraban parámetros.
- Exportar el PGD a PDF no enviaba la sesión.
- La aplicación solo funcionaba desde el propio servidor (apuntaba a `localhost`).
- Formularios con fechas opcionales vacías eran rechazados.
- Reimportar la matriz duplicaba hitos.

## Mejoras de gestión (nuevas)
- **Semáforo de proyectos**: avance físico frente a plazo, ejecución presupuestal, hitos atrasados,
  órdenes por vencer y cumplimiento de tareas.
- **Bandeja "Esperan su conformidad"**: órdenes con sustento, informes y tareas pendientes.
- Crear proyectos; crear y actualizar hitos; registrar gastos y presupuesto programado.
- Importar plan operativo y matriz de hitos desde la ficha del proyecto.
- Aprobar o rechazar cada etapa de una compra.
- Renovar una orden de servicio con un clic.
- Observar un informe con comentario, y corregirlo y reenviarlo.
- Cambiar contraseña; restablecerla y desactivar cuentas.

## Cómo se verificó
- 18 pruebas automáticas por rol (`backend/tests`), en SQLite y PostgreSQL.
- Compilación del frontend y recorrido en navegador de las pantallas principales con los cuatro roles.

## No verificado
- **Nextcloud real**: no es accesible desde el entorno de auditoría. Las pruebas lo simulan.
- **Docker Compose**: no se ejecutó.
- **Excel institucionales reales**: el importador asume nombres de hojas y columnas; pruébelo con sus archivos.

## Pendiente (recomendado, en orden)
1. Cambiar todas las contraseñas iniciales.
2. HTTPS antes de usar la plataforma fuera de la red local.
3. Cifrar las contraseñas Nextcloud (hoy se guardan en texto plano en la base de datos).
4. Migraciones con Alembic antes del siguiente cambio de base de datos.
5. Copias de seguridad automáticas.
6. Notificaciones por correo para las alertas de órdenes.
7. Validar con el equipo las fórmulas científicas: CV usa una sola velocidad de barrido
   y Tauc usa la absorbancia como aproximación del coeficiente de absorción.
