# VetGuard Premium - Astro Edition

Sistema Integral de Gestión Veterinaria desarrollado con Astro + FastAPI

## 🚀 Requisitos Previos

- **Node.js** (v18 o superior) - [Descargar aquí](https://nodejs.org/)
- **Python** (3.10 o superior)
- **pip** (gestor de paquetes de Python)

## 📦 Instalación

### 1. Instalar Node.js
Si aún no tienes Node.js instalado:
1. Descarga Node.js desde https://nodejs.org/
2. Instala la versión LTS (recomendada)
3. Verifica la instalación: `node --version` y `npm --version`

### 2. Instalar Dependencias del Frontend (Astro)

```bash
npm install
```

### 3. Instalar Dependencias del Backend (Python/FastAPI)

```bash
pip install -r requirements.txt
```

## 🏃‍♂️ Ejecución

### Ejecutar Backend (FastAPI)
En una terminal:
```bash
python -m uvicorn app.main:app --reload
```
El backend estará disponible en: http://localhost:8000

### Ejecutar Frontend (Astro)
En otra terminal:
```bash
npm run dev
```
El frontend estará disponible en: http://localhost:3000

## 🌟 Características

### Para Clientes:
- ✅ Registro y gestión de mascotas
- ✅ Agendar citas veterinarias
- ✅ Comprar productos y servicios
- ✅ Carrito de compras integrado
- ✅ Generación de comprobantes PDF

### Para Veterinarios:
- ✅ Gestión de inventario de productos
- ✅ Administración de servicios
- ✅ Visualización de citas
- ✅ Gestión de historiales médicos

## 📁 Estructura del Proyecto

```
.
├── app/                    # Backend FastAPI
│   ├── main.py
│   ├── models.py
│   ├── database.py
│   └── auth.py
├── src/                    # Frontend Astro
│   ├── components/
│   │   ├── LandingPage.astro
│   │   └── Dashboard.astro
│   ├── layouts/
│   │   └── Layout.astro
│   ├── pages/
│   │   └── index.astro
│   └── scripts/
│       └── app.ts
├── astro.config.mjs
├── package.json
└── requirements.txt
```

## 🛠️ Tecnologías Utilizadas

### Frontend
- **Astro** - Framework web moderno
- **TypeScript** - Tipado estático
- **Tailwind CSS** - Estilos utility-first

### Backend
- **FastAPI** - Framework web de Python
- **SQLite** - Base de datos
- **JWT** - Autenticación
- **ReportLab** - Generación de PDFs

## 👤 Usuarios de Prueba

### Veterinario
- Email: `admin@vet.com`
- Contraseña: `admin123`

### Cliente
- Email: `cliente@vet.com`
- Contraseña: `cliente123`

## 📝 Notas de Migración

Esta versión ha sido migrada de HTML/JS vanilla a Astro para mejorar:
- ⚡ Rendimiento
- 🎯 Tipado con TypeScript
- 🧩 Componentes modulares y reutilizables
- 🔧 Mejor mantenibilidad del código

El backend de FastAPI permanece sin cambios.

## 🔗 API Endpoints

- `POST /api/auth/login` - Iniciar sesión
- `POST /api/auth/register` - Registrarse
- `GET /api/mascotas` - Listar mascotas
- `POST /api/mascotas` - Crear mascota
- `GET /api/citas` - Listar citas
- `POST /api/citas` - Crear cita
- `GET /api/productos` - Listar productos
- `GET /api/servicios` - Listar servicios
- `POST /api/ordenes` - Crear orden
- `GET /api/ordenes/{id}/pdf` - Descargar PDF de orden

## 📄 Licencia

MIT License
