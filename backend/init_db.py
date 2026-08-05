"""
Script de inicialización de base de datos GIMAECC
Crea usuarios sincronizados con los de Nextcloud
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.db.session import SessionLocal, engine
from app.db.base import Base
from app.models.user import User, UserRole
from app.core.security import get_password_hash

# Crear todas las tablas
Base.metadata.create_all(bind=engine)

PROYECTOS_GIMAECC = [
    {
        "codigo": "BATIO3-2026",
        "titulo": "Síntesis y caracterización de materiales BaTiO3 para aplicaciones piezoeléctricas",
        "titulo_corto": "BaTiO3",
        "linea_investigacion": "Materiales Avanzados",
        "facultad": "Ingeniería",
        "laboratorio": "Lab. Materiales GIMAECC",
        "nextcloud_carpeta": "Proyecto_BaTiO3",
        "nextcloud_prefix": "batio3",
    },
    {
        "codigo": "PEROV-2026",
        "titulo": "Desarrollo de materiales perovskita para celdas solares de alta eficiencia",
        "titulo_corto": "Perovskita",
        "linea_investigacion": "Energías Renovables",
        "facultad": "Ingeniería",
        "laboratorio": "Lab. Fotovoltaica GIMAECC",
        "nextcloud_carpeta": "Proyecto_Perovskita",
        "nextcloud_prefix": "perov",
    },
    {
        "codigo": "PELICU-2026",
        "titulo": "Síntesis de películas delgadas por sputtering para recubrimientos funcionales",
        "titulo_corto": "Películas Delgadas",
        "linea_investigacion": "Materiales Avanzados",
        "facultad": "Ingeniería",
        "laboratorio": "Lab. Películas Delgadas GIMAECC",
        "nextcloud_carpeta": "Proyecto_Peliculas_Delgadas",
        "nextcloud_prefix": "peliculas",
    },
    {
        "codigo": "NANOMICRO-2026",
        "titulo": "Nanotecnología microbiana: síntesis verde de nanopartículas metálicas",
        "titulo_corto": "Nanotec Microbiana",
        "linea_investigacion": "Biotecnología y Nanotecnología",
        "facultad": "Ciencias",
        "laboratorio": "Lab. Biotecnología GIMAECC",
        "nextcloud_carpeta": "Proyecto_Nanotecnologia_Microbiana",
        "nextcloud_prefix": "nanomicro",
    },
]


def crear_proyectos(db):
    from datetime import date
    from app.models.proyecto import Proyecto
    creados = []
    for pdata in PROYECTOS_GIMAECC:
        if not db.query(Proyecto).filter(Proyecto.codigo == pdata["codigo"]).first():
            p = Proyecto(
                codigo=pdata["codigo"],
                titulo=pdata["titulo"],
                linea_investigacion=pdata["linea_investigacion"],
                facultad=pdata["facultad"],
                laboratorio=pdata["laboratorio"],
                fecha_inicio=date(2026, 1, 1),
                fecha_fin=date(2027, 12, 31),
                nextcloud_carpeta=pdata["nextcloud_carpeta"],
                nextcloud_prefix=pdata["nextcloud_prefix"],
            )
            db.add(p)
            creados.append((pdata["codigo"], pdata["nextcloud_prefix"]))
    db.flush()
    return creados


def crear_usuarios(db):
    from app.models.proyecto import Proyecto
    creados = []

    # Monitores globales
    monitores = [
        ("admin_gimaecc", "Admin GIMAECC", "admin_gimaecc@unjbg.edu.pe", True),
        ("admin_global1", "Admin Global 1", "admin_global1@unjbg.edu.pe", False),
        ("admin_global2", "Admin Global 2", "admin_global2@unjbg.edu.pe", False),
        ("admin_global3", "Admin Global 3", "admin_global3@unjbg.edu.pe", False),
    ]
    for username, fullname, email, is_super in monitores:
        if not db.query(User).filter(User.username == username).first():
            u = User(
                username=username, full_name=fullname, email=email,
                hashed_password=get_password_hash(f"{username}_pass2026"),
                role=UserRole.MONITOR, is_active=True, is_superuser=is_super,
                nextcloud_username=username,
                nextcloud_password=f"{username}_nc_pass",
            )
            db.add(u)
            creados.append(username)

    db.flush()

    # Usuarios por proyecto
    proyectos = db.query(Proyecto).all()
    for proyecto in proyectos:
        prefix = proyecto.nextcloud_prefix
        pid = proyecto.id

        # IP
        ip_user = f"{prefix}_admin"
        if not db.query(User).filter(User.username == ip_user).first():
            u = User(
                username=ip_user,
                full_name=f"IP - {proyecto.nextcloud_prefix.capitalize()}",
                email=f"{ip_user}@unjbg.edu.pe",
                hashed_password=get_password_hash(f"{ip_user}_pass2026"),
                role=UserRole.INVESTIGADOR_PRINCIPAL,
                proyecto_id=pid, is_active=True,
                nextcloud_username=ip_user,
                nextcloud_password=f"{ip_user}_nc_pass",
            )
            db.add(u)
            creados.append(ip_user)

        # Administrativos
        for i in [1, 2]:
            adm_user = f"{prefix}_adm{i}"
            if not db.query(User).filter(User.username == adm_user).first():
                u = User(
                    username=adm_user,
                    full_name=f"Adm. Administrativo {i} - {prefix.capitalize()}",
                    email=f"{adm_user}@unjbg.edu.pe",
                    hashed_password=get_password_hash(f"{adm_user}_pass2026"),
                    role=UserRole.ASISTENTE_ADMINISTRATIVO,
                    proyecto_id=pid, is_active=True,
                    nextcloud_username=adm_user,
                    nextcloud_password=f"{adm_user}_nc_pass",
                )
                db.add(u)
                creados.append(adm_user)

        # Técnicos
        for i in [1, 2, 3, 4]:
            tec_user = f"{prefix}_tec{i}"
            if not db.query(User).filter(User.username == tec_user).first():
                u = User(
                    username=tec_user,
                    full_name=f"Asistente Técnico {i} - {prefix.capitalize()}",
                    email=f"{tec_user}@unjbg.edu.pe",
                    hashed_password=get_password_hash(f"{tec_user}_pass2026"),
                    role=UserRole.ASISTENTE_TECNICO,
                    proyecto_id=pid, is_active=True,
                    nextcloud_username=tec_user,
                    nextcloud_password=f"{tec_user}_nc_pass",
                    carpeta_tecnica=f"Tecnico_{i}",
                )
                db.add(u)
                creados.append(tec_user)

    return creados


def init_db():
    db = SessionLocal()
    try:
        print("Inicializando base de datos GIMAECC...")
        proyectos = crear_proyectos(db)
        if proyectos:
            print(f"Proyectos creados: {[p[0] for p in proyectos]}")

        usuarios = crear_usuarios(db)
        db.commit()

        print(f"Usuarios creados: {len(usuarios)}")
        print("\nAcceso rapido:")
        print("  Monitor:    admin_gimaecc  /  admin_gimaecc_pass2026")
        print("  IP BaTiO3:  batio3_admin   /  batio3_admin_pass2026")
        print("  Adm BaTiO3: batio3_adm1   /  batio3_adm1_pass2026")
        print("  Tec BaTiO3: batio3_tec1   /  batio3_tec1_pass2026")
        print("\nBase de datos inicializada correctamente")

    except Exception as e:
        print(f"Error: {e}")
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    init_db()
