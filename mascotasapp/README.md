# 🐾 VetGuard Premium

Sistema Integral de Gestión Veterinaria con diseño Glassmorphism profesional.

## 🎨 Características

- **Diseño Moderno:** Interfaz con efecto de cristal (Glassmorphism) y degradados premium
- **Autenticación Segura:** Sistema JWT con roles de usuario (Cliente/Doctor)
- **Gestión de Mascotas:** Los clientes pueden registrar y administrar sus mascotas
- **Sistema de Citas:** Agendamiento de citas veterinarias con seguimiento de estado
- **Tienda de Productos:** Catálogo de productos veterinarios con gestión administrativa
- **Filtros de Búsqueda:** Búsqueda en tiempo real en mascotas, citas y productos
- **Backend Robusto:** API RESTful con FastAPI
- **Base de Datos:** SQLite integrado

## 📁 Estructura del Proyecto

```
mascotasapp/
├── app/
│   ├── main.py           # Servidor FastAPI principal
│   ├── database.py       # Configuración de base de datos
│   ├── models.py         # Modelos Pydantic
│   └── auth.py           # Autenticación JWT y seguridad
├── static/
│   └── js/
│       └── app.js        # Lógica del frontend (SPA)
├── templates/
│   └── index.html        # Interfaz de usuario
├── requirements.txt      # Dependencias Python
└── veterinaria.db        # Base de datos SQLite (se crea automáticamente)
```

## 🚀 Instalación y Ejecución

### Paso 1: Instalar Dependencias

Abre una terminal en la carpeta del proyecto y ejecuta:

```powershell
pip install -r requirements.txt
```

### Paso 2: Iniciar el Servidor

```powershell
python app/main.py
```

O alternativamente:

```powershell
uvicorn app.main:app --reload
```

### Paso 3: Abrir la Aplicación

Abre tu navegador y ve a:
```
http://localhost:8000
```

## 👥 Roles de Usuario

### 👤 Cliente (Dueño de Mascota)
- Registrar y gestionar sus propias mascotas
- Agendar y visualizar citas veterinarias
- Ver el catálogo de productos (solo lectura)
- Acceso al historial médico de sus mascotas
- Filtrar y buscar en todas las secciones

### ⚕️ Doctor (Veterinario/Admin)
- Ver todas las mascotas registradas en el sistema
- Ver todas las citas agendadas y cambiar su estado
- Gestión completa de productos (crear, editar, eliminar)
- Administración del catálogo de la tienda
- Búsqueda avanzada en todos los módulos

## 🔐 Funcionalidades de Seguridad

✅ **Hashing de contraseñas** con bcrypt (corrección implementada para evitar error de 72 bytes)  
✅ **Tokens JWT** con expiración de 24 horas  
✅ **CORS habilitado** para evitar errores de origen cruzado  
✅ **Validación de roles** en endpoints protegidos  
✅ **Protección de datos** - Los clientes solo acceden a sus propias mascotas  

## 🗄️ Base de Datos

El sistema utiliza SQLite con las siguientes tablas:

- **users:** Usuarios del sistema (email, password_hash, role)
- **pets:** Mascotas (nombre, especie, raza, edad, historial_medico)
- **products:** Productos de la tienda (nombre, descripción, precio, stock, imagen_url)
- **appointments:** Citas veterinarias (pet_id, user_id, fecha, hora, motivo, estado, notas)
  - Estados: pendiente, confirmada, completada, cancelada

## 🎯 Endpoints de la API

### Autenticación
- `POST /api/auth/register` - Registro de usuario
- `POST /api/auth/login` - Inicio de sesión
- `GET /api/auth/me` - Información del usuario actual

### Mascotas
- `GET /api/mascotas` - Listar mascotas
- `POST /api/mascotas` - Crear mascota (solo clientes)
- `PUT /api/mascotas/{id}` - Actualizar mascota
- `DELETE /api/mascotas/{id}` - Eliminar mascota

### Productos
- `GET /api/productos` - Listar productos
- `POST /api/productos` - Crear producto (solo doctores)
- `PUT /api/productos/{id}` - Actualizar producto (solo doctores)
- `DELETE /api/productos/{id}` - Eliminar producto (solo doctores)

### Citas
- `GET /api/citas` - Listar citas (clientes ven solo las suyas, doctores ven todas)
- `POST /api/citas` - Crear cita
- `PUT /api/citas/{id}` - Actualizar cita (doctores pueden cambiar estado)
- `DELETE /api/citas/{id}` - Cancelar cita

## 🚀 Cómo Usar la Aplicación

### 1️⃣ **Crear una Cuenta**
- Selecciona **"Soy Dueño de Mascota"** (rol cliente) o **"Soy Veterinario"** (rol doctor)
- Ingresa email y contraseña
- Click en **Registrarse**

### 2️⃣ **Como Cliente** 👤
- **Mis Mascotas:** Agregar, editar y eliminar tus mascotas
- **Citas:** Agendar citas para tus mascotas, ver historial
- **Tienda:** Ver productos disponibles (solo lectura)
- **Búsqueda:** Usa la barra de búsqueda en cada sección para filtrar

### 3️⃣ **Como Doctor** ⚕️
- **Mascotas:** Ver todas las mascotas del sistema
- **Citas:** Ver todas las citas y cambiar su estado (pendiente → confirmada → completada)
- **Tienda:** Gestión completa (crear, editar, eliminar productos)
- **Búsqueda:** Filtros avanzados en todas las secciones

## 🎨 Tecnologías Utilizadas

- **Backend:** Python 3.x, FastAPI, SQLite
- **Frontend:** HTML5, JavaScript (Vanilla), TailwindCSS
- **Autenticación:** JWT (python-jose), Bcrypt
- **Diseño:** Glassmorphism con gradientes premium

## 📝 Notas Importantes

1. El archivo `veterinaria.db` se crea automáticamente al iniciar el servidor
2. Los tokens JWT expiran después de 24 horas
3. Las contraseñas se hashean de forma segura con bcrypt
4. El sistema valida roles en cada endpoint protegido
5. CORS está habilitado para desarrollo (ajustar en producción)

## 🔧 Solución de Problemas

**Error "Failed to fetch":**
- Verifica que el servidor esté corriendo en puerto 8000
- Confirma que CORS esté habilitado en el backend

**Error de contraseña "longer than 72 bytes":**
- Ya está corregido: solo se pasa `password.encode('utf-8')` a bcrypt

**Base de datos no se crea:**
- Verifica permisos de escritura en la carpeta del proyecto

## 📄 Licencia

Proyecto educativo - VetGuard Premium © 2026

---

**Desarrollado con ❤️ usando FastAPI y TailwindCSS**
