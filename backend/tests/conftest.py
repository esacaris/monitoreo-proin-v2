"""Entorno de pruebas: SQLite temporal (o TEST_DATABASE_URL) con los datos de init_db."""
import os
import sys
import tempfile

_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", f"sqlite:///{_tmp}/test.db")
os.environ["UPLOAD_DIR"] = os.path.join(_tmp, "uploads")
os.environ["SECRET_KEY"] = "clave-solo-para-pruebas-automaticas-0123456789"
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest
from fastapi.testclient import TestClient

import init_db
from app.db.base import Base
from app.db.session import engine
from app.main import app

API = "/api/v1"


@pytest.fixture(scope="session")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    init_db.init_db()
    return TestClient(app)


@pytest.fixture(scope="session")
def como(client):
    """como('batio3_tec1') -> (cabeceras de sesión, datos del usuario)."""
    cache = {}

    def _como(usuario):
        if usuario not in cache:
            r = client.post(f"{API}/auth/login", data={"username": usuario, "password": f"{usuario}_pass2026"})
            assert r.status_code == 200, r.text
            h = {"Authorization": f"Bearer {r.json()['access_token']}"}
            cache[usuario] = (h, client.get(f"{API}/auth/me", headers=h).json())
        return cache[usuario]

    return _como
