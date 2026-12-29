"""
Endpoints Plan de Gestión de Datos (PGD CONCYTEC)
"""
from typing import List
from xml.sax.saxutils import escape
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.core.security import get_current_active_user
from app.core.permissions import GESTORES, exigir_proyecto, obtener_o_404
from app.db.session import get_db
from app.models.user import User, UserRole
from app.models.pgd import PlanGestionDatos, ConjuntoDatos
from app.schemas.pgd import (
    PGDCreate, PGDUpdate, PGD as PGDSchema,
    ConjuntoDatosCreate, ConjuntoDatos as ConjuntoDatosSchema
)

router = APIRouter()


@router.get("/{proyecto_id}", response_model=PGDSchema)
def get_pgd(
    proyecto_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    exigir_proyecto(proyecto_id, current_user, db)
    pgd = db.query(PlanGestionDatos).filter(PlanGestionDatos.proyecto_id == proyecto_id).first()
    if not pgd:
        raise HTTPException(404, detail="PGD no encontrado")
    return pgd


@router.post("/", response_model=PGDSchema, status_code=201)
def create_pgd(
    pgd_in: PGDCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL]:
        raise HTTPException(403, detail="Sin permiso")
    exigir_proyecto(pgd_in.proyecto_id, current_user, db)
    existing = db.query(PlanGestionDatos).filter(PlanGestionDatos.proyecto_id == pgd_in.proyecto_id).first()
    if existing:
        raise HTTPException(400, detail="Ya existe un PGD para este proyecto")
    pgd = PlanGestionDatos(**pgd_in.model_dump())
    db.add(pgd)
    db.commit()
    db.refresh(pgd)
    return pgd


@router.put("/{pgd_id}", response_model=PGDSchema)
def update_pgd(
    pgd_id: int,
    pgd_in: PGDUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if current_user.role not in [UserRole.MONITOR, UserRole.INVESTIGADOR_PRINCIPAL]:
        raise HTTPException(403, detail="Sin permiso")
    pgd = db.query(PlanGestionDatos).filter(PlanGestionDatos.id == pgd_id).first()
    if not pgd:
        raise HTTPException(404, detail="PGD no encontrado")
    exigir_proyecto(pgd.proyecto_id, current_user, db, roles=GESTORES)
    for field, value in pgd_in.model_dump(exclude_unset=True, exclude={"proyecto_id"}).items():
        setattr(pgd, field, value)
    db.commit()
    db.refresh(pgd)
    return pgd


@router.get("/{pgd_id}/exportar-pdf")
def exportar_pgd_pdf(
    pgd_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Generar PGD en formato PDF según plantilla CONCYTEC."""
    pgd = db.query(PlanGestionDatos).filter(PlanGestionDatos.id == pgd_id).first()
    if not pgd:
        raise HTTPException(404, detail="PGD no encontrado")
    exigir_proyecto(pgd.proyecto_id, current_user, db)

    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.units import inch, cm
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    import io as _io

    buf = _io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, topMargin=2*cm, bottomMargin=2*cm,
                             leftMargin=2.5*cm, rightMargin=2.5*cm)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle('title', parent=styles['Heading1'],
                                  fontSize=14, alignment=1, spaceAfter=12)
    section_style = ParagraphStyle('section', parent=styles['Heading2'],
                                    fontSize=11, textColor=colors.HexColor('#1565C0'))
    body_style = styles['BodyText']

    story = []
    story.append(Paragraph("PLAN DE GESTIÓN DE DATOS (PGD)", title_style))
    story.append(Paragraph("Conforme a Anexo 10 - E 067-2026-02 CONCYTEC", styles['Normal']))
    story.append(Spacer(1, 0.3*inch))

    # Metadata
    from app.models.proyecto import Proyecto
    proyecto = db.query(Proyecto).filter(Proyecto.id == pgd.proyecto_id).first()
    if proyecto:
        story.append(Paragraph(f"<b>Proyecto:</b> {escape(proyecto.titulo)}", body_style))
        story.append(Paragraph(f"<b>Código:</b> {escape(proyecto.codigo)}", body_style))
    story.append(Paragraph(f"<b>Versión PGD:</b> {escape(pgd.version or '')}", body_style))
    story.append(Paragraph(f"<b>Estado:</b> {pgd.estado}", body_style))
    story.append(Spacer(1, 0.2*inch))

    secciones = [
        ("2. Creación y recopilación de datos", pgd.descripcion_datos),
        ("2.1 Formatos y software", pgd.formatos_software),
        ("2.2 Reutilización de datos", pgd.reutilizacion_datos),
        ("3. Organización - Metodología de recolección", pgd.metodologia_recoleccion),
        ("3.1 Estructura y nomenclatura", pgd.estructura_nomenclatura),
        ("3.2 Control de versiones", pgd.control_versiones),
        ("3.3 Aseguramiento de calidad", pgd.aseguramiento_calidad),
        ("4. Documentación asociada", pgd.documentacion_asociada),
        ("5. Consideraciones éticas", pgd.consideraciones_eticas),
        ("5.1 Propiedad intelectual", pgd.propiedad_intelectual),
        ("6. Almacenamiento y protección", pgd.almacenamiento_proteccion),
        ("7. Riesgos de seguridad", pgd.riesgos_seguridad),
        ("8. Selección para preservación", pgd.seleccion_preservacion),
        ("9. Restricciones para compartir", pgd.restricciones_compartir),
        ("9.1 Tiempo de uso exclusivo", pgd.tiempo_uso_exclusivo),
        ("10. Responsables de datos", pgd.responsables_datos),
        ("10.1 Responsable de implementación", pgd.responsable_implementacion),
        ("10.2 Recursos necesarios", pgd.recursos_necesarios),
    ]

    for titulo, contenido in secciones:
        story.append(Paragraph(titulo, section_style))
        story.append(Paragraph(escape(contenido or "— No especificado —").replace("\n", "<br/>"), body_style))
        story.append(Spacer(1, 0.15*inch))

    # Tabla de conjuntos de datos
    if pgd.conjuntos_datos:
        story.append(Paragraph("Tabla 1: Conjuntos de datos generados", section_style))
        headers = ["Tipo COAR", "Descripción", "Formato", "Software", "Técnica", "Ubicación NC"]
        rows = [headers]
        for cd in pgd.conjuntos_datos:
            rows.append([
                cd.tipo_coar or "", (cd.descripcion or "")[:40],
                cd.formato or "", cd.software or "",
                cd.tecnica_caracterizacion or "", (cd.ubicacion_nextcloud or "")[:30],
            ])
        t = Table(rows, repeatRows=1)
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1565C0')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTSIZE', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F5F5F5')]),
        ]))
        story.append(t)

    doc.build(story)
    buf.seek(0)

    filename = f"PGD_{proyecto.codigo if proyecto else pgd_id}.pdf"
    return Response(
        content=buf.read(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/{pgd_id}/conjuntos-datos", response_model=ConjuntoDatosSchema, status_code=201)
def add_conjunto_datos(
    pgd_id: int,
    cd_in: ConjuntoDatosCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    pgd = db.query(PlanGestionDatos).filter(PlanGestionDatos.id == pgd_id).first()
    if not pgd:
        raise HTTPException(404, detail="PGD no encontrado")
    exigir_proyecto(pgd.proyecto_id, current_user, db, roles=GESTORES)
    cd = ConjuntoDatos(**cd_in.model_dump(exclude={"proyecto_id"}), proyecto_id=pgd.proyecto_id, pgd_id=pgd_id)
    db.add(cd)
    db.commit()
    db.refresh(cd)
    return cd


@router.get("/{pgd_id}/conjuntos-datos", response_model=List[ConjuntoDatosSchema])
def list_conjuntos_datos(
    pgd_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    pgd = obtener_o_404(db, PlanGestionDatos, pgd_id, "PGD")
    exigir_proyecto(pgd.proyecto_id, current_user, db)
    return db.query(ConjuntoDatos).filter(ConjuntoDatos.pgd_id == pgd_id).all()
