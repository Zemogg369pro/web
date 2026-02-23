from fastapi import FastAPI, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, StreamingResponse, HTMLResponse
import uuid
from starlette.middleware.base import BaseHTTPMiddleware
import uvicorn
from typing import List, Dict, Any, Optional
from pathlib import Path
from io import BytesIO
from contextlib import asynccontextmanager

from .database import init_db, get_db, seed_demo_data
from .models import (
    UserCreate, UserLogin, Token, UserResponse,
    ClientCreate, ClientUpdate,
    PetCreate, PetUpdate, PetResponse,
    ProductCreate, ProductUpdate, ProductResponse,
    AppointmentCreate, AppointmentUpdate, AppointmentCancel,
    AppointmentReschedule, AppointmentResponse,
    ServiceCreate, ServiceUpdate, ServiceResponse,
    TicketCreate, TicketResponse,
    OrderCreate, OrderResponse
)
from .auth import (
    hash_password, verify_password, create_access_token,
    get_current_user, require_role
)

# Obtener directorio base del proyecto
BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    init_db()
    seed_demo_data()
    yield
    # Shutdown (si necesitas limpiar algo)

app = FastAPI(title="VetGuard Premium API", lifespan=lifespan)

# CORRECCIÓN PREVENTIVA 1: Habilitar CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # En producción, especificar dominios permitidos
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Middleware para deshabilitar cache en todos los recursos
class NoCacheMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
        return response

app.add_middleware(NoCacheMiddleware)

# Servir archivos estáticos
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# Ruta principal
@app.get("/")
async def read_root():
    return FileResponse(str(TEMPLATES_DIR / "index.html"))

# ============== AUTENTICACIÓN ==============

@app.post("/api/auth/register", response_model=Token)
async def register(user: UserCreate) -> Dict[str, Any]:
    """Registro de usuario"""
    # Normalizar email a minúsculas
    user.email = user.email.lower()
    
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Verificar si el email ya existe
        cursor.execute("SELECT id FROM users WHERE email = ?", (user.email,))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="El email ya está registrado")
        
        # Hash de contraseña
        hashed_password = hash_password(user.password)
        
        # Insertar usuario
        cursor.execute(
            "INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, ?, ?, ?)",
            (user.email, hashed_password, user.role.value, user.full_name, user.phone)
        )
        conn.commit()
        user_id = cursor.lastrowid
        
        # Crear token
        token = create_access_token(
            data={"sub": user.email, "user_id": user_id, "role": user.role.value}
        )
        
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": user_id,
                "email": user.email,
                "role": user.role.value,
                "full_name": user.full_name,
                "phone": user.phone
            }
        }

@app.post("/api/auth/login", response_model=Token)
async def login(user: UserLogin) -> Dict[str, Any]:
    """Login de usuario"""
    # Normalizar email a minúsculas
    user.email = user.email.lower()
    
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Buscar usuario
        cursor.execute(
            "SELECT id, email, password_hash, role, full_name, phone FROM users WHERE email = ?",
            (user.email,)
        )
        db_user = cursor.fetchone()
        
        if not db_user or not verify_password(user.password, db_user["password_hash"]):
            raise HTTPException(status_code=401, detail="Email o contraseña incorrectos")
        
        # Crear token
        token = create_access_token(
            data={
                "sub": db_user["email"],
                "user_id": db_user["id"],
                "role": db_user["role"]
            }
        )
        
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": db_user["id"],
                "email": db_user["email"],
                "role": db_user["role"],
                "full_name": db_user["full_name"] if "full_name" in db_user.keys() else None,
                "phone": db_user["phone"] if "phone" in db_user.keys() else None
            }
        }

@app.get("/api/auth/me", response_model=UserResponse)
async def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Obtener información del usuario actual"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id, email, role, full_name, phone FROM users WHERE id = ?", (current_user["user_id"],))
        user = cursor.fetchone()
        
    return {
        "id": user["id"],
        "email": user["email"],
        "role": user["role"],
        "full_name": user["full_name"],
        "phone": user["phone"]
    }

# ============== GESTIÓN DE CLIENTES (Para Doctores) ==============

@app.get("/api/clients", response_model=List[UserResponse])
async def get_clients(
    search: Optional[str] = None,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Obtener lista de clientes (solo doctores)"""
    with get_db() as conn:
        cursor = conn.cursor()
        query = "SELECT id, email, role, full_name, phone FROM users WHERE role = 'cliente'"
        params = []
        
        if search:
            query += " AND (full_name LIKE ? OR email LIKE ? OR phone LIKE ?)"
            search_term = f"%{search}%"
            params.extend([search_term, search_term, search_term])
            
        cursor.execute(query, params)
        users = cursor.fetchall()
        return [dict(u) for u in users]

@app.post("/api/clients", response_model=UserResponse)
async def create_client(
    client: ClientCreate,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Crear nuevo cliente (solo doctores)"""
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Verificar email
        cursor.execute("SELECT id FROM users WHERE email = ?", (client.email.lower(),))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="El email ya está registrado")
            
        # Generar password dummy (ellos no la usarán si no loguean)
        dummy_pw = hash_password("123456") 
        
        cursor.execute(
            """INSERT INTO users (email, password_hash, role, full_name, phone) 
               VALUES (?, ?, 'cliente', ?, ?)""",
            (client.email.lower(), dummy_pw, client.full_name, client.phone)
        )
        conn.commit()
        client_id = cursor.lastrowid
        
        # Si vienen mascotas iniciales (opcional)
        if client.mascotas_initial:
            for p in client.mascotas_initial:
                 cursor.execute(
                    """INSERT INTO pets (user_id, nombre, especie, raza, edad, historial_medico)
                       VALUES (?, ?, ?, ?, ?, ?)""",
                    (client_id, p["nombre"], p["especie"], p.get("raza"), p.get("edad"), p.get("historial_medico"))
                )
            conn.commit()
        
        return {
            "id": client_id,
            "email": client.email,
            "role": "cliente",
            "full_name": client.full_name,
            "phone": client.phone
        }

@app.put("/api/clients/{client_id}", response_model=UserResponse)
async def update_client(
    client_id: int,
    client_update: ClientUpdate,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Construir query dinámica
        fields = []
        params = []
        
        if client_update.email:
            fields.append("email = ?")
            params.append(client_update.email.lower())
        if client_update.full_name:
            fields.append("full_name = ?")
            params.append(client_update.full_name)
        if client_update.phone:
            fields.append("phone = ?")
            params.append(client_update.phone)
            
        if not fields:
             raise HTTPException(status_code=400, detail="Nada que actualizar")
             
        params.append(client_id)
        query = f"UPDATE users SET {', '.join(fields)} WHERE id = ? AND role = 'cliente'"
        
        cursor.execute(query, params)
        conn.commit()
        
        cursor.execute("SELECT id, email, role, full_name, phone FROM users WHERE id = ?", (client_id,))
        updated_user = cursor.fetchone()
        return dict(updated_user)

@app.delete("/api/clients/{client_id}")
async def delete_client(
    client_id: int,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    with get_db() as conn:
        cursor = conn.cursor()
        # Borrar mascotas primero (o cascade si estuviera configurado)
        cursor.execute("DELETE FROM pets WHERE user_id = ?", (client_id,))
        cursor.execute("DELETE FROM appointments WHERE user_id = ?", (client_id,))
        cursor.execute("DELETE FROM users WHERE id = ?", (client_id,))
        conn.commit()
        return {"message": "Cliente eliminado"}

# ============== MASCOTAS ==============

@app.get("/api/mascotas", response_model=List[PetResponse])
async def get_mascotas(
    user_id: Optional[int] = None,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Obtener mascotas.
    - Si es doctor: devuelve todas o filtra por user_id si se provee.
    - Si es cliente: devuelve solo las suyas (ignora user_id param).
    """
    with get_db() as conn:
        cursor = conn.cursor()
        
        query = """
            SELECT p.*, u.full_name as owner_name, u.phone as owner_phone 
            FROM pets p
            LEFT JOIN users u ON p.user_id = u.id
        """
        params = []

        if current_user["role"] == "cliente":
            query += " WHERE p.user_id = ?"
            params.append(current_user["user_id"])
        else:  # doctor
            if user_id:
                query += " WHERE p.user_id = ?"
                params.append(user_id)
            else:
                pass # Trae todas
        
        cursor.execute(query, params)
        pets = cursor.fetchall()
        
        return [dict(pet) for pet in pets]

@app.post("/api/mascotas", response_model=PetResponse)
async def create_mascota(
    pet: PetCreate,
    client_id: Optional[int] = None, # Opcional: si el doctor crea para un cliente especifico
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Crear una mascota.
    - Cliente: Se asigna a sí mismo.
    - Doctor: Puede asignar a un 'client_id' específico.
    """
    
    target_user_id = current_user["user_id"]
    
    if current_user["role"] == "doctor":
        if client_id:
            target_user_id = client_id
        # Si no especifica client_id, ¿a quién se asigna? 
        # Podríamos requerir client_id para doctores si queremos que sea estricto,
        # o dejar que cree mascotas "húerfanas" o asignadas al doctor (no ideal).
        # Asumiremos que el frontend enviará client_id si es doctor creando.
    
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO pets (user_id, nombre, especie, raza, edad, historial_medico)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (target_user_id, pet.nombre, pet.especie, pet.raza, pet.edad, pet.historial_medico)
        )
        conn.commit()
        pet_id = cursor.lastrowid
        
        cursor.execute("SELECT * FROM pets WHERE id = ?", (pet_id,))
        return dict(cursor.fetchone())

@app.get("/api/mascotas/{pet_id}", response_model=PetResponse)
async def get_mascota_by_id(
    pet_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Obtener una mascota por ID"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT p.*, u.full_name as owner_name, u.phone as owner_phone 
            FROM pets p LEFT JOIN users u ON p.user_id = u.id
            WHERE p.id = ?
        """, (pet_id,))
        pet = cursor.fetchone()
        if not pet:
            raise HTTPException(status_code=404, detail="Mascota no encontrada")
        if current_user["role"] == "cliente" and pet["user_id"] != current_user["user_id"]:
            raise HTTPException(status_code=403, detail="No tienes acceso a esta mascota")
        return dict(pet)

@app.put("/api/mascotas/{pet_id}", response_model=PetResponse)
async def update_mascota(
    pet_id: int,
    pet_update: PetUpdate,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Actualizar mascota"""
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Verificar que la mascota existe
        cursor.execute("SELECT * FROM pets WHERE id = ?", (pet_id,))
        db_pet = cursor.fetchone()
        if not db_pet:
            raise HTTPException(status_code=404, detail="Mascota no encontrada")
        
        # Clientes solo pueden editar sus propias mascotas
        if current_user["role"] == "cliente" and db_pet["user_id"] != current_user["user_id"]:
            raise HTTPException(status_code=403, detail="No tienes permiso para editar esta mascota")
        
        # Actualizar campos
        update_data = pet_update.model_dump(exclude_unset=True)
        if update_data:
            set_clause = ", ".join([f"{key} = ?" for key in update_data.keys()])
            values = list(update_data.values()) + [pet_id]
            cursor.execute(f"UPDATE pets SET {set_clause} WHERE id = ?", values)
            conn.commit()
        
        cursor.execute("SELECT * FROM pets WHERE id = ?", (pet_id,))
        return dict(cursor.fetchone())

@app.delete("/api/mascotas/{pet_id}")
async def delete_mascota(
    pet_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Eliminar mascota"""
    with get_db() as conn:
        cursor = conn.cursor()
        
        cursor.execute("SELECT * FROM pets WHERE id = ?", (pet_id,))
        db_pet = cursor.fetchone()
        if not db_pet:
            raise HTTPException(status_code=404, detail="Mascota no encontrada")
        
        # Clientes solo pueden eliminar sus propias mascotas
        if current_user["role"] == "cliente" and db_pet["user_id"] != current_user["user_id"]:
            raise HTTPException(status_code=403, detail="No tienes permiso para eliminar esta mascota")
        
        cursor.execute("DELETE FROM pets WHERE id = ?", (pet_id,))
        conn.commit()
        
        return {"message": "Mascota eliminada exitosamente"}

# ============== PRODUCTOS ==============

@app.get("/api/productos", response_model=List[ProductResponse])
async def get_productos(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Obtener todos los productos (todos los usuarios autenticados)"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM products")
        products = cursor.fetchall()
        return [dict(product) for product in products]

@app.post("/api/productos", response_model=ProductResponse)
async def create_producto(
    product: ProductCreate,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Crear producto (solo doctores)"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO products (nombre, descripcion, precio, stock, imagen_url)
               VALUES (?, ?, ?, ?, ?)""",
            (product.nombre, product.descripcion, product.precio, product.stock, product.imagen_url)
        )
        conn.commit()
        product_id = cursor.lastrowid
        
        cursor.execute("SELECT * FROM products WHERE id = ?", (product_id,))
        return dict(cursor.fetchone())

@app.put("/api/productos/{product_id}", response_model=ProductResponse)
async def update_producto(
    product_id: int,
    product_update: ProductUpdate,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Actualizar producto (solo doctores)"""
    with get_db() as conn:
        cursor = conn.cursor()
        
        cursor.execute("SELECT * FROM products WHERE id = ?", (product_id,))
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail="Producto no encontrado")
        
        update_data = product_update.model_dump(exclude_unset=True)
        if update_data:
            set_clause = ", ".join([f"{key} = ?" for key in update_data.keys()])
            values = list(update_data.values()) + [product_id]
            cursor.execute(f"UPDATE products SET {set_clause} WHERE id = ?", values)
            conn.commit()
        
        cursor.execute("SELECT * FROM products WHERE id = ?", (product_id,))
        return dict(cursor.fetchone())

@app.delete("/api/productos/{product_id}")
async def delete_producto(
    product_id: int,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Eliminar producto (solo doctores)"""
    with get_db() as conn:
        cursor = conn.cursor()
        
        cursor.execute("SELECT * FROM products WHERE id = ?", (product_id,))
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail="Producto no encontrado")
        
        cursor.execute("DELETE FROM products WHERE id = ?", (product_id,))
        conn.commit()
        
        return {"message": "Producto eliminado exitosamente"}

# ============== CITAS ==============

# Horarios disponibles: 09:00 - 18:00 cada 30 min (excepto 13:00-14:00)
def _generate_slots():
    slots = []
    for h in range(9, 18):
        for m in (0, 30):
            if h == 13 and m == 0:
                continue  # descanso 13:00-13:30
            if h == 13 and m == 30:
                continue  # descanso 13:30-14:00
            slots.append(f"{h:02d}:{m:02d}")
    return slots

AVAILABLE_SLOTS = _generate_slots()

MOTIVOS_CITA = [
    "Consulta General",
    "Vacunación",
    "Vacunación Múltiple",
    "Desparasitación",
    "Esterilización / Castración",
    "Cirugía",
    "Revisión Post-Operatoria",
    "Análisis de Sangre",
    "Radiografía",
    "Ecografía",
    "Limpieza Dental",
    "Baño Medicado",
    "Corte de Uñas",
    "Microchip",
    "Certificado de Salud",
    "Emergencia / Urgencia",
    "Control de Peso",
    "Otro",
]

@app.get("/api/citas/motivos")
async def get_motivos_cita():
    """Devuelve los motivos de cita predefinidos (acceso público para formulario)"""
    return {"motivos": MOTIVOS_CITA}

@app.get("/api/citas/disponibilidad")
async def get_disponibilidad(fecha: str):
    """
    Devuelve slots disponibles y ocupados para una fecha dada.
    fecha: YYYY-MM-DD
    Acceso público para que visitantes también puedan ver disponibilidad.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT hora FROM appointments WHERE fecha = ? AND estado NOT IN ('cancelada')",
            (fecha,)
        )
        occupied = {row["hora"][:5] for row in cursor.fetchall()}  # normalizar a HH:MM

    disponibles = [s for s in AVAILABLE_SLOTS if s not in occupied]
    return {
        "fecha": fecha,
        "slots_disponibles": disponibles,
        "slots_ocupados": list(occupied),
        "horario_atencion": "09:00 - 18:00 (Lunes a Sábado)"
    }

@app.get("/api/citas/recordatorios")
async def get_recordatorios(current_user: Dict[str, Any] = Depends(get_current_user)):
    """
    Devuelve citas confirmadas/pendientes en las próximas 48 horas.
    Útil para mostrar recordatorios en el dashboard.
    """
    from datetime import datetime, timedelta

    now = datetime.now()
    limite = now + timedelta(hours=48)
    fecha_inicio = now.strftime("%Y-%m-%d")
    fecha_fin = limite.strftime("%Y-%m-%d")
    hora_actual = now.strftime("%H:%M")

    with get_db() as conn:
        cursor = conn.cursor()

        if current_user["role"] == "cliente":
            cursor.execute("""
                SELECT a.*, p.nombre as pet_nombre, u.email as user_email,
                       u.full_name as user_full_name, u.phone as user_phone
                FROM appointments a
                LEFT JOIN pets p ON a.pet_id = p.id
                LEFT JOIN users u ON a.user_id = u.id
                WHERE a.user_id = ?
                  AND a.estado IN ('pendiente', 'confirmada')
                  AND a.fecha BETWEEN ? AND ?
                ORDER BY a.fecha ASC, a.hora ASC
            """, (current_user["user_id"], fecha_inicio, fecha_fin))
        else:
            cursor.execute("""
                SELECT a.*, p.nombre as pet_nombre, u.email as user_email,
                       u.full_name as user_full_name, u.phone as user_phone
                FROM appointments a
                LEFT JOIN pets p ON a.pet_id = p.id
                LEFT JOIN users u ON a.user_id = u.id
                WHERE a.estado IN ('pendiente', 'confirmada')
                  AND a.fecha BETWEEN ? AND ?
                ORDER BY a.fecha ASC, a.hora ASC
            """, (fecha_inicio, fecha_fin))

        rows = cursor.fetchall()
        return [dict(r) for r in rows]

@app.get("/api/citas", response_model=List[AppointmentResponse])
async def get_citas(
    estado: Optional[str] = None,
    fecha: Optional[str] = None,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Obtener citas (clientes ven solo las suyas, doctores ven todas)"""
    with get_db() as conn:
        cursor = conn.cursor()

        base_q = """
            SELECT a.*, p.nombre as pet_nombre, u.email as user_email,
                   u.full_name as user_full_name, u.phone as user_phone
            FROM appointments a
            LEFT JOIN pets p ON a.pet_id = p.id
            LEFT JOIN users u ON a.user_id = u.id
        """
        conditions = []
        params: list = []

        if current_user["role"] == "cliente":
            conditions.append("a.user_id = ?")
            params.append(current_user["user_id"])

        if estado:
            conditions.append("a.estado = ?")
            params.append(estado)
        if fecha:
            conditions.append("a.fecha = ?")
            params.append(fecha)

        if conditions:
            base_q += " WHERE " + " AND ".join(conditions)

        base_q += " ORDER BY a.fecha DESC, a.hora DESC"
        cursor.execute(base_q, params)
        appointments = cursor.fetchall()
        return [dict(apt) for apt in appointments]

@app.post("/api/citas", response_model=AppointmentResponse)
async def create_cita(
    appointment: AppointmentCreate,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Crear una cita.
    - Clientes registrados: requieren pet_id.
    - Doctores: pueden crear para cualquier mascota/cliente; también pueden crear citas de invitado.
    - Se valida disponibilidad del horario automáticamente.
    """
    with get_db() as conn:
        cursor = conn.cursor()

        # Validar que el slot esté disponible
        hora_norm = appointment.hora[:5]  # normalizar a HH:MM
        if hora_norm not in AVAILABLE_SLOTS:
            raise HTTPException(
                status_code=400,
                detail=f"Horario {hora_norm} no disponible. Use slots de 30 min entre 09:00 y 18:00."
            )

        cursor.execute(
            "SELECT id FROM appointments WHERE fecha = ? AND hora = ? AND estado NOT IN ('cancelada')",
            (appointment.fecha, hora_norm)
        )
        if cursor.fetchone():
            raise HTTPException(
                status_code=409,
                detail=f"El horario {appointment.fecha} {hora_norm} ya está ocupado. Por favor seleccione otro."
            )

        # Si no es invitado, verificar mascota
        target_user_id = current_user["user_id"]
        if not appointment.es_invitado:
            if not appointment.pet_id:
                raise HTTPException(status_code=400, detail="Se requiere pet_id para clientes registrados")

            cursor.execute("SELECT * FROM pets WHERE id = ?", (appointment.pet_id,))
            pet = cursor.fetchone()
            if not pet:
                raise HTTPException(status_code=404, detail="Mascota no encontrada")
            if current_user["role"] == "cliente" and pet["user_id"] != current_user["user_id"]:
                raise HTTPException(status_code=403, detail="No puedes agendar citas para mascotas que no son tuyas")
            target_user_id = pet["user_id"]
        else:
            # Cita de invitado: se permite sin user_id ni pet_id
            target_user_id = None

        token = str(uuid.uuid4())
        cursor.execute(
            """INSERT INTO appointments
               (pet_id, user_id, fecha, hora, motivo, estado, notas, servicios_solicitados,
                es_invitado, invitado_nombre, invitado_email, invitado_telefono, token_confirmacion)
               VALUES (?, ?, ?, ?, ?, 'pendiente', ?, ?, ?, ?, ?, ?, ?)""",
            (
                appointment.pet_id,
                target_user_id,
                appointment.fecha,
                hora_norm,
                appointment.motivo,
                appointment.notas,
                appointment.servicios_solicitados,
                appointment.es_invitado or 0,
                appointment.invitado_nombre,
                appointment.invitado_email,
                appointment.invitado_telefono,
                token,
            )
        )
        conn.commit()
        appointment_id = cursor.lastrowid

        cursor.execute(
            """SELECT a.*, p.nombre as pet_nombre, u.email as user_email,
                      u.full_name as user_full_name, u.phone as user_phone
               FROM appointments a
               LEFT JOIN pets p ON a.pet_id = p.id
               LEFT JOIN users u ON a.user_id = u.id
               WHERE a.id = ?""",
            (appointment_id,)
        )
        return dict(cursor.fetchone())

# ─── Página pública de confirmación de cita ────────────────────────────────
_CONFIRM_CSS = """
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
  background:linear-gradient(135deg,#0f172a 0%,#1e3a5f 50%,#0f172a 100%);
  min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1rem}
.card{background:rgba(255,255,255,.08);backdrop-filter:blur(20px);
  border:1px solid rgba(255,255,255,.15);border-radius:1.5rem;
  padding:2.5rem;max-width:480px;width:100%;text-align:center;color:#fff}
.icon{font-size:3.5rem;margin-bottom:1rem}
h1{font-size:1.6rem;font-weight:700;margin-bottom:.4rem}
.sub{color:rgba(255,255,255,.6);margin-bottom:1.75rem;font-size:.95rem}
.info{background:rgba(255,255,255,.05);border-radius:1rem;padding:1.25rem;
  margin-bottom:1.75rem;text-align:left}
.row{display:flex;gap:.75rem;padding:.45rem 0;border-bottom:1px solid rgba(255,255,255,.07)}
.row:last-child{border-bottom:none}
.lbl{color:rgba(255,255,255,.5);font-size:.82rem;min-width:90px}
.val{color:#fff;font-weight:500;font-size:.88rem}
.actions{display:flex;gap:1rem;justify-content:center;flex-wrap:wrap}
.btn-yes{display:inline-block;padding:.85rem 2.2rem;
  background:linear-gradient(135deg,#22c55e,#16a34a);
  color:#fff;text-decoration:none;border-radius:.75rem;font-weight:700;font-size:1rem}
.btn-no{display:inline-block;padding:.85rem 2.2rem;
  background:rgba(239,68,68,.2);border:1px solid rgba(239,68,68,.4);
  color:#fca5a5;text-decoration:none;border-radius:.75rem;font-weight:700;font-size:1rem}
.btn-yes:hover{opacity:.9} .btn-no:hover{background:rgba(239,68,68,.35)}
.footer{margin-top:1.75rem;color:rgba(255,255,255,.35);font-size:.78rem}
"""

def _confirm_html(icon, title, subtitle, details, actions=""):
    return f"""<!DOCTYPE html><html lang="es"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Confirmar Cita</title><style>{_CONFIRM_CSS}</style></head>
<body><div class="card">
<div class="icon">{icon}</div>
<h1>{title}</h1><p class="sub">{subtitle}</p>
{details}
{actions}
<p class="footer">🐾 Sistema de Citas Veterinarias</p>
</div></body></html>"""

def _apt_details(apt, nombre):
    return f"""<div class="info">
  <div class="row"><span class="lbl">Paciente</span><span class="val">{apt.get('pet_nombre') or nombre}</span></div>
  <div class="row"><span class="lbl">Fecha</span><span class="val">{apt['fecha']}</span></div>
  <div class="row"><span class="lbl">Hora</span><span class="val">{apt['hora']} hrs</span></div>
  <div class="row"><span class="lbl">Motivo</span><span class="val">{apt['motivo']}</span></div>
</div>"""

def _get_apt_by_token(token: str):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """SELECT a.*, p.nombre as pet_nombre, u.email as user_email
               FROM appointments a
               LEFT JOIN pets p ON a.pet_id = p.id
               LEFT JOIN users u ON a.user_id = u.id
               WHERE a.token_confirmacion = ?""",
            (token,)
        )
        row = cursor.fetchone()
        return dict(row) if row else None

def _create_notification(tipo: str, mensaje: str, appointment_id: int = None):
    """Inserta una notificacion interna para el veterinario."""
    with get_db() as conn:
        conn.execute(
            "INSERT INTO notifications (tipo, mensaje, appointment_id) VALUES (?, ?, ?)",
            (tipo, mensaje, appointment_id)
        )
        conn.commit()

@app.get("/confirmar/{token}", response_class=HTMLResponse)
async def pagina_confirmar_cita(token: str):
    """Muestra la página de confirmación con botones Sí / No."""
    apt = _get_apt_by_token(token)
    if not apt:
        return HTMLResponse(_confirm_html("❌","Link inválido",
            "Este link de confirmación no existe o ya fue utilizado.",""), status_code=404)

    nombre = apt.get("invitado_nombre") or apt.get("user_email") or "Cliente"
    details = _apt_details(apt, nombre)

    if apt["estado"] == "cancelada":
        return HTMLResponse(_confirm_html("🚫","Cita cancelada",
            "Esta cita ya fue cancelada y no puede confirmarse.", details))

    if apt["estado"] in ("confirmada", "completada"):
        return HTMLResponse(_confirm_html("✅","¡Cita ya confirmada!",
            f"Hola {nombre}, tu cita ya estaba confirmada. ¡Te esperamos!", details))

    # pendiente → mostrar botones Sí / No
    actions = f"""<div class="actions">
  <a href="/confirmar/{token}/si" class="btn-yes">✅ Sí, confirmo mi asistencia</a>
  <a href="/confirmar/{token}/no" class="btn-no">❌ No puedo asistir</a>
</div>"""
    return HTMLResponse(_confirm_html("📅",
        f"¡Hola{' ' + nombre if nombre != 'Cliente' else ''}!",
        "¿Confirmas tu asistencia a esta cita veterinaria?", details, actions))

@app.get("/confirmar/{token}/si", response_class=HTMLResponse)
async def confirmar_asistencia_si(token: str):
    """El cliente confirma que sí asistirá."""
    apt = _get_apt_by_token(token)
    if not apt:
        return HTMLResponse(_confirm_html("❌","Link inválido",
            "Este link no existe o ya fue utilizado.",""), status_code=404)

    nombre = apt.get("invitado_nombre") or apt.get("user_email") or "Cliente"
    details = _apt_details(apt, nombre)

    if apt["estado"] == "cancelada":
        return HTMLResponse(_confirm_html("🚫","Cita cancelada",
            "Esta cita ya fue cancelada.", details))

    if apt["estado"] in ("confirmada", "completada"):
        return HTMLResponse(_confirm_html("✅","¡Ya confirmada!",
            f"Tu cita ya estaba confirmada. ¡Te esperamos!", details))

    with get_db() as conn:
        conn.execute(
            "UPDATE appointments SET estado='confirmada', confirmado_por_doctor=0 WHERE token_confirmacion=?",
            (token,)
        )
        conn.commit()

    _create_notification(
        tipo="cita_confirmada",
        mensaje=f"✅ {nombre} confirmó su asistencia: {apt['fecha']} {apt['hora']} hrs — {apt['motivo']}",
        appointment_id=apt["id"]
    )

    return HTMLResponse(_confirm_html("🎉","¡Cita confirmada!",
        f"Gracias {nombre}, hemos registrado tu confirmación. ¡Te esperamos!", details))

@app.get("/confirmar/{token}/no", response_class=HTMLResponse)
async def confirmar_asistencia_no(token: str):
    """El cliente indica que no podrá asistir → cancela la cita."""
    apt = _get_apt_by_token(token)
    if not apt:
        return HTMLResponse(_confirm_html("❌","Link inválido",
            "Este link no existe o ya fue utilizado.",""), status_code=404)

    nombre = apt.get("invitado_nombre") or apt.get("user_email") or "Cliente"
    details = _apt_details(apt, nombre)

    if apt["estado"] == "cancelada":
        return HTMLResponse(_confirm_html("🚫","Ya cancelada",
            "Esta cita ya estaba cancelada.", details))

    with get_db() as conn:
        conn.execute(
            """UPDATE appointments SET estado='cancelada',
               motivo_cancelacion='Cliente indicó que no puede asistir'
               WHERE token_confirmacion=?""",
            (token,)
        )
        conn.commit()

    _create_notification(
        tipo="cita_cancelada",
        mensaje=f"❌ {nombre} canceló su cita: {apt['fecha']} {apt['hora']} hrs — {apt['motivo']}",
        appointment_id=apt["id"]
    )

    return HTMLResponse(_confirm_html("😔","Cita cancelada",
        f"Entendido {nombre}, hemos cancelado tu cita. Si cambias de opinión contáctanos.", details))


# ─── Notificaciones internas ─────────────────────────────────────────────────────
@app.get("/api/notificaciones")
async def get_notificaciones(current_user: Dict[str, Any] = Depends(require_role(["doctor"]))):
    """Devuelve las notificaciones para el veterinario (max 50 recientes)."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50"
        )
        return [dict(r) for r in cursor.fetchall()]

@app.put("/api/notificaciones/leer-todas")
async def marcar_todas_leidas(current_user: Dict[str, Any] = Depends(require_role(["doctor"]))):
    with get_db() as conn:
        conn.execute("UPDATE notifications SET leida = 1")
        conn.commit()
    return {"ok": True}

@app.put("/api/notificaciones/{notif_id}/leer")
async def marcar_notificacion_leida(
    notif_id: int,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    with get_db() as conn:
        conn.execute("UPDATE notifications SET leida = 1 WHERE id = ?", (notif_id,))
        conn.commit()
    return {"ok": True}

@app.delete("/api/notificaciones/todas")
async def eliminar_todas_notificaciones(current_user: Dict[str, Any] = Depends(require_role(["doctor"]))):
    """Elimina permanentemente todas las notificaciones."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM notifications")
        count = cursor.fetchone()[0]
        conn.execute("DELETE FROM notifications")
        conn.commit()
    return {"eliminadas": count, "ok": True}

@app.delete("/api/notificaciones/{notif_id}")
async def eliminar_notificacion(
    notif_id: int,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Elimina una notificación por ID."""
    with get_db() as conn:
        conn.execute("DELETE FROM notifications WHERE id = ?", (notif_id,))
        conn.commit()
    return {"ok": True}


@app.put("/api/citas/{appointment_id}/confirmar", response_model=AppointmentResponse)
async def confirmar_cita(
    appointment_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Confirmar una cita. Doctores pueden confirmar cualquier cita; clientes solo sus propias citas."""
    with get_db() as conn:
        cursor = conn.cursor()

        cursor.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
        apt = cursor.fetchone()
        if not apt:
            raise HTTPException(status_code=404, detail="Cita no encontrada")
        if apt["estado"] == "cancelada":
            raise HTTPException(status_code=400, detail="No se puede confirmar una cita cancelada")
        if current_user["role"] == "cliente" and apt["user_id"] != current_user["user_id"]:
            raise HTTPException(status_code=403, detail="No puedes confirmar citas que no son tuyas")

        confirmado_por_doctor = 1 if current_user["role"] == "doctor" else 0
        cursor.execute(
            "UPDATE appointments SET estado = 'confirmada', confirmado_por_doctor = ? WHERE id = ?",
            (confirmado_por_doctor, appointment_id)
        )
        conn.commit()

        cursor.execute(
            """SELECT a.*, p.nombre as pet_nombre, u.email as user_email,
                      u.full_name as user_full_name, u.phone as user_phone
               FROM appointments a
               LEFT JOIN pets p ON a.pet_id = p.id
               LEFT JOIN users u ON a.user_id = u.id
               WHERE a.id = ?""",
            (appointment_id,)
        )
        return dict(cursor.fetchone())

@app.put("/api/citas/{appointment_id}/cancelar", response_model=AppointmentResponse)
async def cancelar_cita_con_motivo(
    appointment_id: int,
    cancel_data: AppointmentCancel,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Cancelar una cita registrando el motivo de cancelación"""
    with get_db() as conn:
        cursor = conn.cursor()

        cursor.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
        apt = cursor.fetchone()
        if not apt:
            raise HTTPException(status_code=404, detail="Cita no encontrada")

        if current_user["role"] == "cliente" and apt["user_id"] != current_user["user_id"]:
            raise HTTPException(status_code=403, detail="No tienes permiso para cancelar esta cita")

        if apt["estado"] == "cancelada":
            raise HTTPException(status_code=400, detail="La cita ya está cancelada")
        if apt["estado"] == "completada":
            raise HTTPException(status_code=400, detail="No se puede cancelar una cita completada")

        cursor.execute(
            "UPDATE appointments SET estado = 'cancelada', motivo_cancelacion = ? WHERE id = ?",
            (cancel_data.motivo_cancelacion, appointment_id)
        )
        conn.commit()

        cursor.execute(
            """SELECT a.*, p.nombre as pet_nombre, u.email as user_email,
                      u.full_name as user_full_name, u.phone as user_phone
               FROM appointments a
               LEFT JOIN pets p ON a.pet_id = p.id
               LEFT JOIN users u ON a.user_id = u.id
               WHERE a.id = ?""",
            (appointment_id,)
        )
        return dict(cursor.fetchone())

@app.put("/api/citas/{appointment_id}/reagendar", response_model=AppointmentResponse)
async def reagendar_cita(
    appointment_id: int,
    reschedule: AppointmentReschedule,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Reagendar una cita a nueva fecha/hora"""
    with get_db() as conn:
        cursor = conn.cursor()

        cursor.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
        apt = cursor.fetchone()
        if not apt:
            raise HTTPException(status_code=404, detail="Cita no encontrada")

        if current_user["role"] == "cliente" and apt["user_id"] != current_user["user_id"]:
            raise HTTPException(status_code=403, detail="No tienes permiso para reagendar esta cita")

        if apt["estado"] in ("cancelada", "completada"):
            raise HTTPException(status_code=400, detail=f"No se puede reagendar una cita {apt['estado']}")

        hora_norm = reschedule.hora[:5]
        if hora_norm not in AVAILABLE_SLOTS:
            raise HTTPException(
                status_code=400,
                detail=f"Horario {hora_norm} no disponible."
            )

        cursor.execute(
            "SELECT id FROM appointments WHERE fecha = ? AND hora = ? AND estado NOT IN ('cancelada') AND id != ?",
            (reschedule.fecha, hora_norm, appointment_id)
        )
        if cursor.fetchone():
            raise HTTPException(
                status_code=409,
                detail=f"El horario {reschedule.fecha} {hora_norm} ya está ocupado."
            )

        # Guardar referencia al appointment original si no existe
        reagendado_de = apt["reagendado_de"] or apt["id"]

        cursor.execute(
            """UPDATE appointments
               SET fecha = ?, hora = ?, estado = 'pendiente', notas = ?,
                   reagendado_de = ?, confirmado_por_doctor = 0
               WHERE id = ?""",
            (reschedule.fecha, hora_norm,
             reschedule.notas or apt["notas"],
             reagendado_de, appointment_id)
        )
        conn.commit()

        cursor.execute(
            """SELECT a.*, p.nombre as pet_nombre, u.email as user_email,
                      u.full_name as user_full_name, u.phone as user_phone
               FROM appointments a
               LEFT JOIN pets p ON a.pet_id = p.id
               LEFT JOIN users u ON a.user_id = u.id
               WHERE a.id = ?""",
            (appointment_id,)
        )
        return dict(cursor.fetchone())

@app.put("/api/citas/{appointment_id}", response_model=AppointmentResponse)
async def update_cita(
    appointment_id: int,
    appointment_update: AppointmentUpdate,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Actualizar cita (clientes pueden editar sus citas, doctores pueden cambiar estado)"""
    with get_db() as conn:
        cursor = conn.cursor()

        cursor.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
        db_appointment = cursor.fetchone()

        if not db_appointment:
            raise HTTPException(status_code=404, detail="Cita no encontrada")

        # Clientes solo pueden editar sus propias citas
        if current_user["role"] == "cliente":
            if db_appointment["user_id"] != current_user["user_id"]:
                raise HTTPException(status_code=403, detail="No tienes permiso para editar esta cita")
            update_data = appointment_update.model_dump(exclude_unset=True)
            # Clientes no pueden cambiar estado directamente (usar /cancelar)
            update_data.pop("estado", None)
        else:
            update_data = appointment_update.model_dump(exclude_unset=True)

        if update_data:
            # Validar disponibilidad si se cambia fecha/hora
            new_fecha = update_data.get("fecha", db_appointment["fecha"])
            new_hora = update_data.get("hora", db_appointment["hora"])
            hora_norm = new_hora[:5]

            if "hora" in update_data or "fecha" in update_data:
                cursor.execute(
                    "SELECT id FROM appointments WHERE fecha = ? AND hora = ? AND estado NOT IN ('cancelada') AND id != ?",
                    (new_fecha, hora_norm, appointment_id)
                )
                if cursor.fetchone():
                    raise HTTPException(
                        status_code=409,
                        detail=f"El horario {new_fecha} {hora_norm} ya está ocupado."
                    )
                if "hora" in update_data:
                    update_data["hora"] = hora_norm

            set_clause = ", ".join([f"{key} = ?" for key in update_data.keys()])
            values = list(update_data.values()) + [appointment_id]
            cursor.execute(f"UPDATE appointments SET {set_clause} WHERE id = ?", values)
            conn.commit()

        cursor.execute(
            """SELECT a.*, p.nombre as pet_nombre, u.email as user_email,
                      u.full_name as user_full_name, u.phone as user_phone
               FROM appointments a
               LEFT JOIN pets p ON a.pet_id = p.id
               LEFT JOIN users u ON a.user_id = u.id
               WHERE a.id = ?""",
            (appointment_id,)
        )
        return dict(cursor.fetchone())

@app.delete("/api/citas/historial")
async def limpiar_historial_citas(
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Eliminar permanentemente todas las citas canceladas y completadas (solo doctores)"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT COUNT(*) FROM appointments WHERE estado IN ('cancelada', 'completada')"
        )
        count = cursor.fetchone()[0]
        cursor.execute("DELETE FROM appointments WHERE estado IN ('cancelada', 'completada')")
        conn.commit()
    return {"eliminadas": count, "message": f"{count} citas eliminadas del historial"}


@app.delete("/api/citas/{appointment_id}")
async def delete_cita(
    appointment_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Eliminar cita permanentemente (solo doctores); clientes usan /cancelar"""
    with get_db() as conn:
        cursor = conn.cursor()

        cursor.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
        db_appointment = cursor.fetchone()

        if not db_appointment:
            raise HTTPException(status_code=404, detail="Cita no encontrada")

        if current_user["role"] == "cliente":
            raise HTTPException(status_code=403, detail="Para cancelar tu cita usa el botón Cancelar")

        cursor.execute("DELETE FROM appointments WHERE id = ?", (appointment_id,))
        conn.commit()

        return {"message": "Cita eliminada exitosamente"}

# ============== SERVICIOS ==============

@app.get("/api/servicios", response_model=List[ServiceResponse])
async def get_servicios(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Obtener lista de servicios"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM services WHERE activo = 1")
        services = cursor.fetchall()
        return [dict(row) for row in services]

@app.post("/api/servicios", response_model=ServiceResponse)
async def create_servicio(
    service: ServiceCreate,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Crear nuevo servicio (solo doctores)"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO services (nombre, descripcion, precio, duracion, activo) VALUES (?, ?, ?, ?, ?)",
            (service.nombre, service.descripcion, service.precio, service.duracion, service.activo)
        )
        conn.commit()
        service_id = cursor.lastrowid
        
        cursor.execute("SELECT * FROM services WHERE id = ?", (service_id,))
        new_service = cursor.fetchone()
        return dict(new_service)

@app.put("/api/servicios/{service_id}", response_model=ServiceResponse)
async def update_servicio(
    service_id: int,
    service: ServiceUpdate,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Actualizar servicio (solo doctores)"""
    with get_db() as conn:
        cursor = conn.cursor()
        
        cursor.execute("SELECT * FROM services WHERE id = ?", (service_id,))
        db_service = cursor.fetchone()
        if not db_service:
            raise HTTPException(status_code=404, detail="Servicio no encontrado")
        
        update_data = service.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            cursor.execute(f"UPDATE services SET {field} = ? WHERE id = ?", (value, service_id))
        
        conn.commit()
        cursor.execute("SELECT * FROM services WHERE id = ?", (service_id,))
        updated_service = cursor.fetchone()
        return dict(updated_service)

@app.delete("/api/servicios/{service_id}")
async def delete_servicio(
    service_id: int,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
):
    """Desactivar servicio (soft delete)"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE services SET activo = 0 WHERE id = ?", (service_id,))
        conn.commit()
        return {"message": "Servicio desactivado"}

# ============== TICKETS/FACTURAS ==============

@app.post("/api/tickets", response_model=TicketResponse)
async def create_ticket(
    ticket: TicketCreate,
    current_user: Dict[str, Any] = Depends(require_role(["doctor"]))
) -> Dict[str, Any]:
    """Crear ticket/factura para una cita (solo doctores)"""
    import json
    from datetime import datetime
    
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Verificar que la cita existe
        cursor.execute("SELECT * FROM appointments WHERE id = ?", (ticket.appointment_id,))
        appointment = cursor.fetchone()
        if not appointment:
            raise HTTPException(status_code=404, detail="Cita no encontrada")
        
        # Calcular total
        total = sum(s["precio"] * s.get("cantidad", 1) for s in ticket.servicios)
        
        # Crear ticket
        fecha_emision = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        cursor.execute(
            "INSERT INTO tickets (appointment_id, user_id, fecha_emision, total, servicios_json) VALUES (?, ?, ?, ?, ?)",
            (ticket.appointment_id, appointment["user_id"], fecha_emision, total, json.dumps(ticket.servicios))
        )
        conn.commit()
        ticket_id = cursor.lastrowid
        
        return {
            "id": ticket_id,
            "appointment_id": ticket.appointment_id,
            "user_id": appointment["user_id"],
            "fecha_emision": fecha_emision,
            "total": total,
            "servicios": ticket.servicios
        }

@app.get("/api/tickets/{ticket_id}")
async def get_ticket(
    ticket_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Obtener ticket por ID"""
    import json
    
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM tickets WHERE id = ?", (ticket_id,))
        ticket = cursor.fetchone()
        
        if not ticket:
            raise HTTPException(status_code=404, detail="Ticket no encontrado")
        
        # Clientes solo pueden ver sus propios tickets
        if current_user["role"] == "cliente" and ticket["user_id"] != current_user["user_id"]:
            raise HTTPException(status_code=403, detail="No tienes permiso para ver este ticket")
        
        return {
            "id": ticket["id"],
            "appointment_id": ticket["appointment_id"],
            "user_id": ticket["user_id"],
            "fecha_emision": ticket["fecha_emision"],
            "total": ticket["total"],
            "servicios": json.loads(ticket["servicios_json"])
        }

@app.get("/api/tickets/{ticket_id}/pdf")
async def generate_ticket_pdf(
    ticket_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Generar PDF del ticket"""
    import json
    from reportlab.lib.pagesizes import letter
    from reportlab.pdfgen import canvas
    from fastapi.responses import StreamingResponse
    
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Obtener ticket
        cursor.execute("SELECT * FROM tickets WHERE id = ?", (ticket_id,))
        ticket = cursor.fetchone()
        if not ticket:
            raise HTTPException(status_code=404, detail="Ticket no encontrado")
        
        # Verificar permisos
        if current_user["role"] == "cliente" and ticket["user_id"] != current_user["user_id"]:
            raise HTTPException(status_code=403, detail="No tienes permiso")
        
        # Obtener datos de la cita
        cursor.execute("""
            SELECT a.*, p.nombre as pet_nombre, u.email as user_email
            FROM appointments a
            JOIN pets p ON a.pet_id = p.id
            JOIN users u ON a.user_id = u.id
            WHERE a.id = ?
        """, (ticket["appointment_id"],))
        appointment = cursor.fetchone()
        
        # Crear PDF en memoria
        buffer = BytesIO()
        p = canvas.Canvas(buffer, pagesize=letter)
        width, height = letter
        
        # Encabezado
        p.setFont("Helvetica-Bold", 24)
        p.drawString(50, height - 50, "VetGuard Premium")
        
        p.setFont("Helvetica", 12)
        p.drawString(50, height - 75, "Sistema de Gestion Veterinaria")
        p.drawString(50, height - 90, f"Ticket #{ticket_id:04d}")
        
        # Línea separadora
        p.line(50, height - 100, width - 50, height - 100)
        
        # Información del cliente
        y = height - 130
        p.setFont("Helvetica-Bold", 12)
        p.drawString(50, y, "Informacion del Cliente:")
        p.setFont("Helvetica", 10)
        y -= 20
        p.drawString(70, y, f"Email: {appointment['user_email']}")
        y -= 15
        p.drawString(70, y, f"Mascota: {appointment['pet_nombre']}")
        y -= 15
        p.drawString(70, y, f"Fecha de Cita: {appointment['fecha']} - {appointment['hora']}")
        y -= 15
        p.drawString(70, y, f"Motivo: {appointment['motivo']}")
        
        # Línea separadora
        y -= 15
        p.line(50, y, width - 50, y)
        
        # Servicios
        y -= 25
        p.setFont("Helvetica-Bold", 12)
        p.drawString(50, y, "Servicios Prestados:")
        
        y -= 25
        p.setFont("Helvetica-Bold", 10)
        p.drawString(70, y, "Descripcion")
        p.drawString(300, y, "Cantidad")
        p.drawString(400, y, "Precio Unit.")
        p.drawString(500, y, "Total")
        
        y -= 5
        p.line(50, y, width - 50, y)
        
        # Detalles de servicios
        servicios = json.loads(ticket["servicios_json"])
        p.setFont("Helvetica", 10)
        for servicio in servicios:
            y -= 20
            cantidad = servicio.get("cantidad", 1)
            subtotal = servicio["precio"] * cantidad
            
            p.drawString(70, y, servicio["nombre"][:35])
            p.drawString(310, y, str(cantidad))
            p.drawString(400, y, f"${servicio['precio']:.2f}")
            p.drawString(500, y, f"${subtotal:.2f}")
        
        # Total
        y -= 25
        p.line(400, y, width - 50, y)
        y -= 20
        p.setFont("Helvetica-Bold", 12)
        p.drawString(400, y, "TOTAL:")
        p.drawString(500, y, f"${ticket['total']:.2f}")
        
        # Pie de página
        p.setFont("Helvetica", 8)
        p.drawString(50, 50, f"Fecha de emision: {ticket['fecha_emision']}")
        p.drawString(50, 35, "VetGuard Premium - Sistema de Gestion Veterinaria")
        p.drawString(50, 20, "Gracias por confiar en nuestros servicios")
        
        p.showPage()
        p.save()
        
        buffer.seek(0)
        return StreamingResponse(
            buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=ticket_{ticket_id:04d}.pdf"}
        )

# ============== ÓRDENES DE COMPRA ==============

@app.get("/api/ordenes", response_model=List[OrderResponse])
async def get_orders(
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Obtener todas las órdenes del usuario actual"""
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Obtener órdenes
        cursor.execute(
            "SELECT * FROM orders WHERE user_id = ? ORDER BY fecha_orden DESC",
            (current_user["user_id"],)
        )
        orders = [dict(row) for row in cursor.fetchall()]
        
        # Obtener items de cada orden
        for order in orders:
            cursor.execute(
                "SELECT * FROM order_items WHERE order_id = ?",
                (order["id"],)
            )
            order["items"] = [dict(row) for row in cursor.fetchall()]
        
        return orders

@app.get("/api/ordenes/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Obtener una orden específica"""
    with get_db() as conn:
        cursor = conn.cursor()
        
        cursor.execute(
            "SELECT * FROM orders WHERE id = ? AND user_id = ?",
            (order_id, current_user["user_id"])
        )
        order = cursor.fetchone()
        
        if not order:
            raise HTTPException(status_code=404, detail="Orden no encontrada")
        
        order = dict(order)
        
        # Obtener items
        cursor.execute(
            "SELECT * FROM order_items WHERE order_id = ?",
            (order_id,)
        )
        order["items"] = [dict(row) for row in cursor.fetchall()]
        
        return order

@app.post("/api/ordenes", response_model=OrderResponse)
async def create_order(
    order: OrderCreate,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Crear una nueva orden de compra"""
    with get_db() as conn:
        cursor = conn.cursor()
        
        if not order.items:
            raise HTTPException(status_code=400, detail="La orden debe tener al menos un item")
        
        # Calcular total y validar items
        total = 0.0
        items_data: List[Dict[str, Any]] = []
        
        for item in order.items:
            if item.tipo == "producto":
                cursor.execute(
                    "SELECT id, nombre, precio, stock FROM products WHERE id = ?",
                    (item.item_id,)
                )
                product = cursor.fetchone()
                if not product:
                    raise HTTPException(status_code=404, detail=f"Producto {item.item_id} no encontrado")
                if product["stock"] < item.cantidad:
                    raise HTTPException(status_code=400, detail=f"Stock insuficiente para {product['nombre']}")
                
                subtotal = product["precio"] * item.cantidad
                items_data.append({
                    "tipo": "producto",
                    "item_id": item.item_id,
                    "nombre": product["nombre"],
                    "precio": product["precio"],
                    "cantidad": item.cantidad,
                    "subtotal": subtotal
                })
                total += subtotal
                
            elif item.tipo == "servicio":
                cursor.execute(
                    "SELECT id, nombre, precio, activo FROM services WHERE id = ?",
                    (item.item_id,)
                )
                service = cursor.fetchone()
                if not service:
                    raise HTTPException(status_code=404, detail=f"Servicio {item.item_id} no encontrado")
                if not service["activo"]:
                    raise HTTPException(status_code=400, detail=f"Servicio {service['nombre']} no disponible")
                
                subtotal = service["precio"] * item.cantidad
                items_data.append({
                    "tipo": "servicio",
                    "item_id": item.item_id,
                    "nombre": service["nombre"],
                    "precio": service["precio"],
                    "cantidad": item.cantidad,
                    "subtotal": subtotal
                })
                total += subtotal
            else:
                raise HTTPException(status_code=400, detail=f"Tipo de item inválido: {item.tipo}")
        
        from datetime import datetime
        fecha_orden = datetime.now().isoformat()
        
        # Crear orden
        cursor.execute(
            """INSERT INTO orders (user_id, fecha_orden, total, estado, direccion_envio, notas, forma_pago)
               VALUES (?, ?, ?, 'pendiente', ?, ?, ?)""",
            (current_user["user_id"], fecha_orden, total, order.direccion_envio, order.notas, order.forma_pago)
        )
        order_id = cursor.lastrowid
        
        # Insertar items
        for item_data in items_data:
            cursor.execute(
                """INSERT INTO order_items (order_id, tipo, item_id, nombre, precio, cantidad, subtotal)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (order_id, item_data["tipo"], item_data["item_id"], item_data["nombre"],
                 item_data["precio"], item_data["cantidad"], item_data["subtotal"])
            )
            
            # Actualizar stock si es producto
            if item_data["tipo"] == "producto":
                cursor.execute(
                    "UPDATE products SET stock = stock - ? WHERE id = ?",
                    (item_data["cantidad"], item_data["item_id"])
                )
        
        conn.commit()
        
        # Obtener orden creada
        cursor.execute(
            "SELECT * FROM orders WHERE id = ?",
            (order_id,)
        )
        new_order = dict(cursor.fetchone())
        
        cursor.execute(
            "SELECT * FROM order_items WHERE order_id = ?",
            (order_id,)
        )
        new_order["items"] = [dict(row) for row in cursor.fetchall()]
        
        return new_order

@app.get("/api/ordenes/{order_id}/pdf")
async def get_order_pdf(
    order_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """Generar PDF del ticket de compra"""
    from reportlab.lib.pagesizes import letter
    from reportlab.pdfgen import canvas
    from datetime import datetime
    
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Obtener orden
        cursor.execute(
            "SELECT * FROM orders WHERE id = ? AND user_id = ?",
            (order_id, current_user["user_id"])
        )
        order = cursor.fetchone()
        
        if not order:
            raise HTTPException(status_code=404, detail="Orden no encontrada")
        
        order = dict(order)
        
        # Obtener items
        cursor.execute(
            "SELECT * FROM order_items WHERE order_id = ?",
            (order_id,)
        )
        items = [dict(row) for row in cursor.fetchall()]
        
        # Obtener datos del usuario
        cursor.execute(
            "SELECT email FROM users WHERE id = ?",
            (current_user["user_id"],)
        )
        user = dict(cursor.fetchone())
    
    # Generar PDF
    buffer = BytesIO()
    p = canvas.Canvas(buffer, pagesize=letter)
    width, height = letter
    
    # Encabezado
    p.setFont("Helvetica-Bold", 20)
    p.drawString(220, height - 50, "VetGuard Premium")
    
    p.setFont("Helvetica", 12)
    p.drawString(215, height - 70, "Ticket de Compra")
    
    # Información de la orden
    y = height - 120
    p.setFont("Helvetica-Bold", 10)
    p.drawString(50, y, f"Orden #{order['id']:04d}")
    p.drawString(400, y, f"Estado: {order['estado'].upper()}")
    
    y -= 20
    p.setFont("Helvetica", 10)
    p.drawString(50, y, f"Cliente: {user['email']}")
    
    y -= 15
    fecha_str = datetime.fromisoformat(order['fecha_orden']).strftime("%d/%m/%Y %H:%M")
    p.drawString(50, y, f"Fecha: {fecha_str}")
    
    y -= 15
    forma_pago_label = {
        'efectivo': 'Efectivo',
        'tarjeta': 'Tarjeta de Credito/Debito',
        'transferencia': 'Transferencia Bancaria'
    }.get(order.get('forma_pago', 'efectivo'), order.get('forma_pago', 'No especificado'))
    p.drawString(50, y, f"Forma de Pago: {forma_pago_label}")
    
    if order.get('direccion_envio'):
        y -= 15
        p.drawString(50, y, f"Direccion: {order['direccion_envio']}")
    
    # Línea separadora
    y -= 20
    p.line(50, y, width - 50, y)
    
    # Tabla de items
    y -= 25
    p.setFont("Helvetica-Bold", 10)
    p.drawString(70, y, "Descripcion")
    p.drawString(280, y, "Tipo")
    p.drawString(350, y, "Cant.")
    p.drawString(420, y, "Precio")
    p.drawString(500, y, "Subtotal")
    
    y -= 5
    p.line(50, y, width - 50, y)
    
    # Items
    p.setFont("Helvetica", 10)
    for item in items:
        y -= 20
        if y < 100:  # Nueva página si es necesario
            p.showPage()
            y = height - 50
        
        tipo_label = "Producto" if item["tipo"] == "producto" else "Servicio"
        p.drawString(70, y, item["nombre"][:28])
        p.drawString(280, y, tipo_label)
        p.drawString(360, y, str(item["cantidad"]))
        p.drawString(420, y, f"${item['precio']:.2f}")
        p.drawString(500, y, f"${item['subtotal']:.2f}")
    
    # Total
    y -= 25
    p.line(400, y, width - 50, y)
    y -= 20
    p.setFont("Helvetica-Bold", 12)
    p.drawString(420, y, "TOTAL:")
    p.drawString(500, y, f"${order['total']:.2f}")
    
    # Notas
    if order.get('notas'):
        y -= 30
        p.setFont("Helvetica", 9)
        p.drawString(50, y, f"Notas: {order['notas'][:80]}")
    
    # Pie de página
    p.setFont("Helvetica", 8)
    p.drawString(50, 50, f"Orden generada: {fecha_str}")
    p.drawString(50, 35, "VetGuard Premium - Sistema de Gestion Veterinaria")
    p.drawString(50, 20, "Gracias por su compra")
    
    p.showPage()
    p.save()
    
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=orden_{order_id:04d}.pdf"}
    )

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
