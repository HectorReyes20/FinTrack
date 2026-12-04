# FinTrack — API & Web Dashboard

> Plataforma SaaS de gestión de finanzas personales con arquitectura desacoplada (**FastAPI + PostgreSQL** en el backend y **Next.js 15 + React 19** en el frontend), precisión decimal contable en Soles Peruanos (`PEN / S/`) y seguridad JWT mediante patrón **BFF (Backend-For-Frontend)** con cookies `HttpOnly`.

![Python 3.12+](https://img.shields.io/badge/Python-3.12%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![SQLAlchemy 2.0](https://img.shields.io/badge/SQLAlchemy-2.0-D71F00?style=for-the-badge&logo=sqlalchemy&logoColor=white)
![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=next.js&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![JWT & Argon2id](https://img.shields.io/badge/Auth-JWT_%2B_Argon2id-10B981?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

---

## Enlaces del Proyecto (Producción)

- **Aplicación Web (Frontend en Vercel):** `https://tu-dominio-fintrack.vercel.app` *(Reemplazar con URL desplegada)*
- **API REST (Backend en Render):** `https://tu-api-fintrack.onrender.com` *(Reemplazar con URL desplegada)*
- **Documentación Interactiva OpenAPI (Swagger UI):** `https://tu-api-fintrack.onrender.com/docs`

---

## Características Principales

- **Autenticación Segura (JWT + Argon2id + Cookies `HttpOnly`):**
  - Hashing de contraseñas con **Argon2id** (`pwdlib`) y mitigación de ataques de temporización (*timing attacks*).
  - Almacenamiento del token JWT en una cookie **`HttpOnly`, `SameSite=Lax`, `Secure`** gestionada por el servidor de Next.js, evitando exponer credenciales en `localStorage`.
- **Gestión de Transacciones (Ingresos y Gastos):**
  - CRUD completo con validación de precisión monetaria `Decimal` (`Numeric(12, 2)`) sin errores de coma flotante.
  - Filtros combinables por tipo (`income` / `expense`), categoría, rango de fechas (`start_date`, `end_date` en UTC) y búsqueda por descripción.
- **Administración de Categorías con Integridad Referencial:**
  - Creación, edición, personalización visual por color y eliminación protegida (impide borrar categorías que tengan transacciones asociadas con `409 Conflict`).
  - Prevención de categorías duplicadas (*case-insensitive*) y aislamiento estricto de datos por usuario autenticado.
- **Dashboard y Reportes Analíticos en Tiempo Real:**
  - Cálculo de **Total de Ingresos**, **Total de Gastos**, **Balance Neto** y **Desglose por Categoría** resuelto directamente en PostgreSQL mediante agregaciones SQL (`SUM`, `COALESCE`, `JOIN`, `GROUP BY`).
  - Gráficos interactivos de flujo de caja comparativo y distribución porcentual con **Recharts**.
- **Experiencia Visual de Nivel SaaS (Light & Dark Mode):**
  - Sistema de diseño con tokens CSS semánticos, tipografía **Plus Jakarta Sans** + **JetBrains Mono** (`tabular-nums`), microinteracciones táctiles, animaciones controladas con **GSAP** y persistencia de tema Claro/Oscuro.

---

## Capturas de Pantalla

> *Espacio reservado para insertar las capturas reales de la aplicación.*

### 1. Dashboard Principal (Dark Mode)
![Dashboard Principal — Dark Mode](./docs/screenshots/dashboard-dark.png)
*(Reemplazar con captura de `/dashboard` en modo oscuro mostrando KPIs, flujo de caja y dona de categorías)*

### 2. Gestión y Filtrado de Transacciones
![Vista de Transacciones](./docs/screenshots/transactions-view.png)
*(Reemplazar con captura de `/dashboard/transactions` mostrando filtros, tabla y modal de registro)*

### 3. Reportes y Modo Claro (Light Mode)
![Vista de Reportes — Light Mode](./docs/screenshots/reports-light.png)
*(Reemplazar con captura de `/dashboard/reports` o `/dashboard` en modo claro)*

---

## Arquitectura del Sistema

El proyecto sigue una arquitectura **desacoplada** donde el backend y el frontend operan como servicios independientes comunicados mediante el patrón **BFF (Backend-For-Frontend)**:

```text
[ Navegador del Usuario (React 19 Client Components) ]
          │
          │  Cookie HttpOnly (SameSite=Lax, Secure)
          ▼
[ Next.js 15 App Router — Middleware & Route Handlers BFF (/api/*) ]
          │
          │  Authorization: Bearer <JWT> (Inyectado Server-to-Server)
          ▼
[ FastAPI REST API (/api/v1/auth | /categories | /transactions | /reports) ]
          │
          │  SQLAlchemy 2.0 + Psycopg 3 + Alembic
          ▼
[ PostgreSQL (fintrack_db / Neon PostgreSQL) ]
```

### ¿Por qué el patrón BFF para las cookies?
En lugar de guardar el token JWT en `localStorage` (vulnerable a lecturas mediante ataques XSS), los Route Handlers de Next.js (`/api/auth/login`, `/api/auth/register`, `/api/proxy/[...path]`) reciben el JWT de FastAPI y lo guardan en una cookie `HttpOnly`. En cada petición subsecuente, el servidor de Next.js extrae la cookie y la reenvía a FastAPI como un encabezado estándar `Authorization: Bearer <token>`.

### Estructura del Repositorio

```text
FinTrack/
├── app/                        # Backend FastAPI
│   ├── core/                   # Configuración (Pydantic Settings) y seguridad (Argon2id + JWT)
│   ├── db/                     # DeclarativeBase, Engine y generador de sesiones (get_db)
│   ├── dependencies/           # Dependencia de autenticación (get_current_user)
│   ├── models/                 # Modelos ORM SQLAlchemy 2.0 (User, Category, Transaction)
│   ├── schemas/                # Esquemas Pydantic v2 (User, Token, Category, Transaction, Report)
│   ├── services/               # Lógica de negocio y consultas de agregación SQL
│   ├── routers/                # Endpoints REST (/api/v1/auth, /categories, /transactions, /reports)
│   └── main.py                 # Punto de entrada FastAPI + CORS + Healthcheck
├── alembic/                    # Entorno y versiones de migraciones de base de datos
├── tests/                      # Suite de 43 pruebas automatizadas con Pytest + TestClient
├── frontend/                   # Frontend Next.js 15 (App Router) + React 19 + TypeScript
│   ├── src/
│   │   ├── app/                # Rutas (/login, /register, /dashboard/*) y BFF (/api/*)
│   │   ├── components/         # AppShell, gráficos Recharts, modales y bloques de estado
│   │   ├── context/            # AuthProvider y ThemeProvider (Light/Dark + preferencias)
│   │   ├── lib/                # Cliente HTTP centralizado, formateador PEN (S/) y utilidades UTC
│   │   ├── services/           # Servicios tipados de consumo de API
│   │   ├── types/              # Contratos TypeScript alineados con Pydantic v2
│   │   └── middleware.ts       # Protección de rutas autenticadas
│   └── package.json
├── requirements.txt            # Dependencias del backend Python
├── alembic.ini                 # Configuración de Alembic
└── README.md
```

---

## Stack Tecnológico

### Backend
- **Lenguaje:** Python 3.12+
- **Framework Web:** FastAPI + Uvicorn
- **Base de Datos y ORM:** PostgreSQL + SQLAlchemy 2.0 (`Mapped`, `mapped_column`) + Psycopg 3
- **Migraciones:** Alembic
- **Validación y Configuración:** Pydantic v2 + Pydantic Settings + `email-validator`
- **Seguridad:** `pwdlib[argon2]` (Argon2id) + `python-jose[cryptography]` (JWT `HS256`)
- **Testing:** Pytest + `httpx2` / FastAPI `TestClient`

### Frontend
- **Framework:** Next.js 15 (App Router) + React 19
- **Lenguaje:** TypeScript 5
- **Estilos y Sistema de Diseño:** Tailwind CSS v4 + Variables CSS semánticas (Light/Dark)
- **Visualización de Datos:** Recharts
- **Iconografía y Animaciones:** `@phosphor-icons/react` + GSAP 3

---

## Instalación y Ejecución Local

### 1. Requisitos Previos
- **Python** 3.12 o superior
- **Node.js** 20+ (recomendado v22/v24) y **npm**
- **PostgreSQL** 15+ en ejecución local (con una base de datos creada llamada `fintrack_db`)

---

### 2. Configuración y Ejecución del Backend (FastAPI)

Abre una terminal (PowerShell en Windows) en la raíz del proyecto (`FinTrack/`):

```powershell
# 1. Crear y activar el entorno virtual
python -m venv venv
.\venv\Scripts\Activate.ps1

# 2. Instalar las dependencias
pip install -r requirements.txt

# 3. Crear archivo de variables de entorno a partir de la plantilla
Copy-Item .env.example .env
```

Configura las variables necesarias en tu archivo `.env` en la raíz:

```env
PROJECT_NAME="FinTrack API"
VERSION="1.0.0"
ENVIRONMENT="development"
DEBUG=True

# Conexión a PostgreSQL con el driver Psycopg 3
DATABASE_URL="postgresql+psycopg://postgres:tu_password@localhost:5432/fintrack_db"

# Clave secreta de al menos 32 bytes (64 caracteres hex)
# Puedes generar una con: python -c "import secrets; print(secrets.token_hex(32))"
SECRET_KEY="tu_clave_secreta_aleatoria_segura_de_64_caracteres_hex"
ALGORITHM="HS256"
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

Aplica las migraciones de base de datos e inicia el servidor:

```powershell
# 4. Aplicar migraciones en PostgreSQL con Alembic
alembic upgrade head

# 5. Iniciar el servidor de desarrollo FastAPI en http://localhost:8000
uvicorn app.main:app --reload --port 8000
```

- **API Base:** http://localhost:8000
- **Healthcheck:** http://localhost:8000/health
- **Swagger UI:** http://localhost:8000/docs

---

### 3. Configuración y Ejecución del Frontend (Next.js)

En una segunda terminal, sitúate en la carpeta `frontend/`:

```powershell
cd frontend

# 1. Instalar paquetes de Node.js
npm install

# 2. Crear archivo de variables de entorno locales
Copy-Item .env.example .env.local
```

Verifica el contenido de `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Inicia el servidor de desarrollo de Next.js:

```powershell
# 3. Levantar el frontend en http://localhost:3000
npm run dev
```

Abre http://localhost:3000 en tu navegador para registrarte, iniciar sesión y utilizar el dashboard.

---

## Pruebas Automatizadas (Pytest)

El backend cuenta con una suite de **43 pruebas automatizadas** que se ejecutan sobre una base de datos de pruebas aislada (sin alterar ni borrar los datos de `fintrack_db`):

| Módulo | Archivo | Pruebas | Cobertura Principal |
|---|---|---:|---|
| **Autenticación** | `tests/test_auth.py` | 12 | Registro Argon2id, duplicados, login JSON/OAuth2, validación JWT, expiración, usuarios inactivos y no exposición de hashes |
| **Categorías** | `tests/test_categories.py` | 10 | CRUD completo, duplicados *case-insensitive*, aislamiento entre usuarios y bloqueo de borrado con transacciones asociadas |
| **Transacciones** | `tests/test_transactions.py` | 13 | Registro de ingresos y gastos con `Decimal`, validación de montos/tipos, propiedad de categorías, aislamiento y filtros combinados |
| **Reportes** | `tests/test_reports.py` | 8 | Resumen vacío (`0.00`), agregaciones SQL de ingresos/gastos/balance, desglose por categoría, filtros de fecha y precisión decimal |
| **Total** | | **43** | **100% aprobadas (0 warnings)** |

Para ejecutar la suite completa desde la raíz del proyecto:

```powershell
.\venv\Scripts\python.exe -m pytest -v
```

Para validar tipos y linting del frontend:

```powershell
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
```

---

## Licencia

Proyecto desarrollado con fines de ingeniería de software y portafolio profesional.
