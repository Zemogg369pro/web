from pydantic import BaseModel, EmailStr
from typing import Optional, Dict, Any
from enum import Enum

class RoleEnum(str, Enum):
    cliente = "cliente"
    doctor = "doctor"

# Modelos de Usuario
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    role: RoleEnum
    full_name: Optional[str] = None
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    email: str
    role: str
    full_name: Optional[str] = None
    phone: Optional[str] = None

class ClientCreate(BaseModel):
    email: EmailStr
    full_name: str
    phone: str
    mascotas_initial: Optional[list[Dict[str, Any]]] = None

class ClientUpdate(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    phone: Optional[str] = None

# Modelos de Mascota
class PetCreate(BaseModel):
    nombre: str
    especie: str
    raza: Optional[str] = None
    edad: Optional[int] = None
    historial_medico: Optional[str] = None

class PetUpdate(BaseModel):
    nombre: Optional[str] = None
    especie: Optional[str] = None
    raza: Optional[str] = None
    edad: Optional[int] = None
    historial_medico: Optional[str] = None

class PetResponse(BaseModel):
    id: int
    user_id: int
    nombre: str
    especie: str
    raza: Optional[str]
    edad: Optional[int]
    historial_medico: Optional[str]
    owner_name: Optional[str] = None
    owner_phone: Optional[str] = None

# Modelos de Producto
class ProductCreate(BaseModel):
    nombre: str
    descripcion: Optional[str] = None
    precio: float
    stock: int
    imagen_url: Optional[str] = None

class ProductUpdate(BaseModel):
    nombre: Optional[str] = None
    descripcion: Optional[str] = None
    precio: Optional[float] = None
    stock: Optional[int] = None
    imagen_url: Optional[str] = None

class ProductResponse(BaseModel):
    id: int
    nombre: str
    descripcion: Optional[str]
    precio: float
    stock: int
    imagen_url: Optional[str]

# Modelos de Cita
class AppointmentCreate(BaseModel):
    # Para clientes registrados (se requiere pet_id); para invitados es opcional
    pet_id: Optional[int] = None
    fecha: str  # formato: YYYY-MM-DD
    hora: str   # formato: HH:MM
    motivo: str
    notas: Optional[str] = None
    servicios_solicitados: Optional[str] = None  # JSON string con servicios
    # Campos para clientes NO registrados (invitados)
    es_invitado: Optional[int] = 0
    invitado_nombre: Optional[str] = None
    invitado_email: Optional[str] = None
    invitado_telefono: Optional[str] = None

class AppointmentUpdate(BaseModel):
    fecha: Optional[str] = None
    hora: Optional[str] = None
    motivo: Optional[str] = None
    estado: Optional[str] = None
    notas: Optional[str] = None
    servicios_solicitados: Optional[str] = None  # JSON string con servicios

class AppointmentCancel(BaseModel):
    motivo_cancelacion: str

class AppointmentReschedule(BaseModel):
    fecha: str  # nueva fecha YYYY-MM-DD
    hora: str   # nueva hora HH:MM
    notas: Optional[str] = None

class AppointmentResponse(BaseModel):
    id: int
    pet_id: Optional[int]
    user_id: Optional[int]
    fecha: str
    hora: str
    motivo: str
    estado: str
    notas: Optional[str]
    servicios_solicitados: Optional[str] = None
    motivo_cancelacion: Optional[str] = None
    es_invitado: Optional[int] = 0
    invitado_nombre: Optional[str] = None
    invitado_email: Optional[str] = None
    invitado_telefono: Optional[str] = None
    reagendado_de: Optional[int] = None
    confirmado_por_doctor: Optional[int] = 0
    token_confirmacion: Optional[str] = None
    # Datos adicionales para el frontend
    pet_nombre: Optional[str] = None
    user_email: Optional[str] = None
    user_full_name: Optional[str] = None
    user_phone: Optional[str] = None

# Modelos de Servicio
class ServiceCreate(BaseModel):
    nombre: str
    descripcion: Optional[str] = None
    precio: float
    duracion: Optional[int] = None  # en minutos
    activo: Optional[int] = 1

class ServiceUpdate(BaseModel):
    nombre: Optional[str] = None
    descripcion: Optional[str] = None
    precio: Optional[float] = None
    duracion: Optional[int] = None
    activo: Optional[int] = None

class ServiceResponse(BaseModel):
    id: int
    nombre: str
    descripcion: Optional[str]
    precio: float
    duracion: Optional[int]
    activo: int

# Modelos de Ticket
class TicketCreate(BaseModel):
    appointment_id: int
    servicios: list[Dict[str, Any]]  # [{"id": 1, "nombre": "Consulta", "precio": 50, "cantidad": 1}]

class TicketResponse(BaseModel):
    id: int
    appointment_id: int
    user_id: int
    fecha_emision: str
    total: float
    servicios: list[Dict[str, Any]]

# Modelos de Orden/Carrito
class OrderItemCreate(BaseModel):
    tipo: str  # 'producto' o 'servicio'
    item_id: int
    cantidad: int

class OrderItemResponse(BaseModel):
    id: int
    order_id: int
    tipo: str
    item_id: int
    nombre: str
    precio: float
    cantidad: int
    subtotal: float

class OrderCreate(BaseModel):
    items: list[OrderItemCreate]
    direccion_envio: Optional[str] = None
    notas: Optional[str] = None
    forma_pago: str  # 'efectivo', 'tarjeta', 'transferencia'

class OrderResponse(BaseModel):
    id: int
    user_id: int
    fecha_orden: str
    total: float
    estado: str
    direccion_envio: Optional[str]
    notas: Optional[str]
    forma_pago: str
    items: Optional[list[OrderItemResponse]] = None

# Token
class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse
