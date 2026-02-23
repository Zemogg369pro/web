import sqlite3
from contextlib import contextmanager

DATABASE_URL = "veterinaria.db"

def init_db():
    """Inicializa la base de datos con las tablas necesarias"""
    conn = sqlite3.connect(DATABASE_URL)
    cursor = conn.cursor()
    
    # Tabla de usuarios
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('cliente', 'doctor'))
        )
    """)
    
    # Tabla de mascotas
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS pets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            nombre TEXT NOT NULL,
            especie TEXT NOT NULL,
            raza TEXT,
            edad INTEGER,
            historial_medico TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)
    
    # Tabla de productos
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            descripcion TEXT,
            precio REAL NOT NULL,
            stock INTEGER NOT NULL,
            imagen_url TEXT
        )
    """)
    
    # Tabla de citas
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS appointments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            pet_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            fecha DATE NOT NULL,
            hora TIME NOT NULL,
            motivo TEXT NOT NULL,
            estado TEXT NOT NULL CHECK(estado IN ('pendiente', 'confirmada', 'cancelada', 'completada')),
            notas TEXT,
            FOREIGN KEY (pet_id) REFERENCES pets(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)
    
    # Tabla de servicios
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS services (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            descripcion TEXT,
            precio REAL NOT NULL,
            duracion INTEGER,
            activo INTEGER DEFAULT 1
        )
    """)

    # Tabla de notificaciones internas
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            tipo        TEXT NOT NULL,
            mensaje     TEXT NOT NULL,
            appointment_id INTEGER,
            leida       INTEGER DEFAULT 0,
            created_at  TEXT DEFAULT (datetime('now','localtime')),
            FOREIGN KEY (appointment_id) REFERENCES appointments(id)
        )
    """)
    
    # Tabla de tickets/facturas
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            appointment_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            fecha_emision TEXT NOT NULL,
            total REAL NOT NULL,
            servicios_json TEXT NOT NULL,
            FOREIGN KEY (appointment_id) REFERENCES appointments(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)
    
    # Tabla de órdenes de compra
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            fecha_orden TEXT NOT NULL,
            total REAL NOT NULL,
            estado TEXT NOT NULL CHECK(estado IN ('pendiente', 'pagada', 'enviada', 'completada', 'cancelada')),
            direccion_envio TEXT,
            notas TEXT,
            forma_pago TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)
    
    # Tabla de items de orden
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL,
            tipo TEXT NOT NULL CHECK(tipo IN ('producto', 'servicio')),
            item_id INTEGER NOT NULL,
            nombre TEXT NOT NULL,
            precio REAL NOT NULL,
            cantidad INTEGER NOT NULL,
            subtotal REAL NOT NULL,
            FOREIGN KEY (order_id) REFERENCES orders(id)
        )
    """)
    
    # Migraciones para columnas adicionales en users
    user_migration_columns = [
        ("full_name", "TEXT"),
        ("phone", "TEXT"),
    ]
    for col_name, col_def in user_migration_columns:
        try:
            cursor.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_def}")
        except sqlite3.OperationalError:
            pass  # La columna ya existe

    # ───────────────────────────────────────────────────────────────────────────
    # Migración: permitir pet_id y user_id NULL en appointments (para invitados)
    # SQLite no soporta DROP CONSTRAINT; hay que recrear la tabla.
    # ───────────────────────────────────────────────────────────────────────────
    cursor.execute("PRAGMA table_info(appointments)")
    cols = {row[1]: row[3] for row in cursor.fetchall()}  # nombre -> notnull

    if cols.get("pet_id") == 1 or cols.get("user_id") == 1:
        # Recrear la tabla con pet_id / user_id nullable.
        # Solo copiamos las columnas existentes que sabemos que existen.
        cursor.execute("PRAGMA table_info(appointments)")
        existing_cols = [row[1] for row in cursor.fetchall()]

        # Columnas base siempre presentes
        base_cols = ["id", "pet_id", "user_id", "fecha", "hora", "motivo", "estado", "notas"]
        copy_cols = [c for c in base_cols if c in existing_cols]
        # Añadir columnas opcionales si ya existen
        for opt in ["servicios_solicitados", "motivo_cancelacion", "es_invitado",
                    "invitado_nombre", "invitado_email", "invitado_telefono",
                    "reagendado_de", "confirmado_por_doctor"]:
            if opt in existing_cols:
                copy_cols.append(opt)

        col_list = ", ".join(copy_cols)

        conn.executescript(f"""
            PRAGMA foreign_keys = OFF;

            CREATE TABLE appointments_new (
                id                   INTEGER PRIMARY KEY AUTOINCREMENT,
                pet_id               INTEGER,
                user_id              INTEGER,
                fecha                DATE NOT NULL,
                hora                 TIME NOT NULL,
                motivo               TEXT NOT NULL,
                estado               TEXT NOT NULL CHECK(estado IN ('pendiente','confirmada','cancelada','completada')),
                notas                TEXT,
                servicios_solicitados TEXT,
                motivo_cancelacion   TEXT,
                es_invitado          INTEGER DEFAULT 0,
                invitado_nombre      TEXT,
                invitado_email       TEXT,
                invitado_telefono    TEXT,
                reagendado_de        INTEGER,
                confirmado_por_doctor INTEGER DEFAULT 0,
                FOREIGN KEY (pet_id)  REFERENCES pets(id),
                FOREIGN KEY (user_id) REFERENCES users(id)
            );

            INSERT INTO appointments_new ({col_list})
            SELECT {col_list} FROM appointments;

            DROP TABLE appointments;
            ALTER TABLE appointments_new RENAME TO appointments;

            PRAGMA foreign_keys = ON;
        """)

    # Migraciones para columnas adicionales en appointments
    migration_columns = [
        ("servicios_solicitados", "TEXT"),
        ("motivo_cancelacion", "TEXT"),
        ("es_invitado", "INTEGER DEFAULT 0"),
        ("invitado_nombre", "TEXT"),
        ("invitado_email", "TEXT"),
        ("invitado_telefono", "TEXT"),
        ("reagendado_de", "INTEGER"),
        ("confirmado_por_doctor", "INTEGER DEFAULT 0"),
        ("token_confirmacion", "TEXT"),
    ]
    for col_name, col_def in migration_columns:
        try:
            cursor.execute(f"ALTER TABLE appointments ADD COLUMN {col_name} {col_def}")
        except sqlite3.OperationalError:
            pass  # La columna ya existe
    
    conn.commit()
    
    # Insertar productos por defecto si la tabla está vacía
    cursor.execute("SELECT COUNT(*) FROM products")
    if cursor.fetchone()[0] == 0:
        productos_default = [
            ('Alimento para Perro Premium', 'Alimento balanceado de alta calidad para perros adultos. Bolsa de 15kg', 45.99, 50, 'https://images.pexels.com/photos/1108099/pexels-photo-1108099.jpeg?w=400&h=300&fit=crop'),
            ('Alimento para Gato', 'Alimento completo para gatos de todas las edades. Bolsa de 10kg', 38.50, 45, 'https://images.pexels.com/photos/45201/kitty-cat-kitten-pet-45201.jpeg?w=400&h=300&fit=crop'),
            ('Collar Antipulgas', 'Collar antipulgas y garrapatas con protección de 8 meses', 15.99, 30, 'https://images.pexels.com/photos/1254140/pexels-photo-1254140.jpeg?w=400&h=300&fit=crop'),
            ('Shampoo Medicado', 'Shampoo especial para pieles sensibles con aloe vera', 12.50, 40, 'https://images.pexels.com/photos/4239146/pexels-photo-4239146.jpeg?w=400&h=300&fit=crop'),
            ('Juguete Interactivo', 'Pelota dispensadora de premios para mantener activa a tu mascota', 8.99, 60, 'https://images.pexels.com/photos/1543793/pexels-photo-1543793.jpeg?w=400&h=300&fit=crop'),
            ('Cama Ortopédica', 'Cama ortopédica de espuma viscoelástica para mascotas grandes', 59.99, 15, 'https://images.pexels.com/photos/6568501/pexels-photo-6568501.jpeg?w=400&h=300&fit=crop'),
            ('Transportadora', 'Transportadora resistente aprobada por aerolíneas. Tamaño mediano', 45.00, 20, 'https://images.pexels.com/photos/5255238/pexels-photo-5255238.jpeg?w=400&h=300&fit=crop'),
            ('Vitaminas Premium', 'Suplemento multivitamínico para fortalecer el sistema inmune', 22.99, 35, 'https://images.pexels.com/photos/3683074/pexels-photo-3683074.jpeg?w=400&h=300&fit=crop'),
            ('Plato Antideslizante', 'Set de comedero y bebedero de acero inoxidable', 18.50, 25, 'https://images.pexels.com/photos/1629781/pexels-photo-1629781.jpeg?w=400&h=300&fit=crop'),
            ('Correa Retráctil', 'Correa extensible de 5 metros con sistema de frenado', 16.99, 40, 'https://images.pexels.com/photos/2253275/pexels-photo-2253275.jpeg?w=400&h=300&fit=crop')
        ]
        cursor.executemany(
            "INSERT INTO products (nombre, descripcion, precio, stock, imagen_url) VALUES (?, ?, ?, ?, ?)",
            productos_default
        )
    
    # Actualizar imágenes de productos (migración de Unsplash → Pexels)
    pexels_images = [
        ('https://images.pexels.com/photos/1108099/pexels-photo-1108099.jpeg?auto=compress&cs=tinysrgb&w=400', 'Alimento para Perro Premium'),
        ('https://images.pexels.com/photos/45201/kitty-cat-kitten-pet-45201.jpeg?auto=compress&cs=tinysrgb&w=400', 'Alimento para Gato'),
        ('https://images.pexels.com/photos/1254140/pexels-photo-1254140.jpeg?auto=compress&cs=tinysrgb&w=400', 'Collar Antipulgas'),
        ('https://images.pexels.com/photos/4239146/pexels-photo-4239146.jpeg?auto=compress&cs=tinysrgb&w=400', 'Shampoo Medicado'),
        ('https://images.pexels.com/photos/1543793/pexels-photo-1543793.jpeg?auto=compress&cs=tinysrgb&w=400', 'Juguete Interactivo'),
        ('https://images.pexels.com/photos/6568501/pexels-photo-6568501.jpeg?auto=compress&cs=tinysrgb&w=400', 'Cama Ortopédica'),
        ('https://images.pexels.com/photos/5255238/pexels-photo-5255238.jpeg?auto=compress&cs=tinysrgb&w=400', 'Transportadora'),
        ('https://images.pexels.com/photos/3683074/pexels-photo-3683074.jpeg?auto=compress&cs=tinysrgb&w=400', 'Vitaminas Premium'),
        ('https://images.pexels.com/photos/1629781/pexels-photo-1629781.jpeg?auto=compress&cs=tinysrgb&w=400', 'Plato Antideslizante'),
        ('https://images.pexels.com/photos/2253275/pexels-photo-2253275.jpeg?auto=compress&cs=tinysrgb&w=400', 'Correa Retráctil'),
    ]
    for img_url, nombre in pexels_images:
        cursor.execute(
            "UPDATE products SET imagen_url = ? WHERE nombre = ? AND (imagen_url LIKE '%unsplash%' OR imagen_url IS NULL)",
            (img_url, nombre)
        )
    conn.commit()

    # Insertar servicios por defecto si la tabla está vacía
    cursor.execute("SELECT COUNT(*) FROM services")
    if cursor.fetchone()[0] == 0:
        servicios_default = [
            ('Consulta General', 'Revisión completa del estado de salud de tu mascota', 35.00, 30, 1),
            ('Vacunación Múltiple', 'Aplicación de vacuna quíntuple o séxtuple según la edad', 45.00, 15, 1),
            ('Desparasitación', 'Tratamiento antiparasitario interno y externo completo', 25.00, 20, 1),
            ('Cirugía Menor', 'Procedimientos quirúrgicos menores (esterilización, extracción, etc)', 150.00, 90, 1),
            ('Cirugía Mayor', 'Procedimientos quirúrgicos complejos con hospitalización', 350.00, 180, 1),
            ('Análisis de Sangre', 'Hemograma completo y química sanguínea', 55.00, 45, 1),
            ('Radiografía', 'Estudio radiográfico digital de una zona específica', 40.00, 30, 1),
            ('Ecografía', 'Estudio ecográfico abdominal o de tejidos blandos', 65.00, 45, 1),
            ('Limpieza Dental', 'Profilaxis dental completa con ultrasonido bajo sedación', 85.00, 60, 1),
            ('Corte de Uñas', 'Corte y limado profesional de uñas', 10.00, 15, 1),
            ('Baño Medicado', 'Baño terapéutico con shampoo especializado', 30.00, 45, 1),
            ('Hospitalización (día)', 'Cuidados intensivos y monitoreo 24/7 por día', 80.00, 1440, 1),
            ('Emergencia 24h', 'Atención de urgencias fuera de horario regular', 75.00, 60, 1),
            ('Microchip', 'Implantación de microchip de identificación permanente', 28.00, 10, 1),
            ('Certificado de Salud', 'Emisión de certificado veterinario para viajes', 20.00, 20, 1)
        ]
        cursor.executemany(
            "INSERT INTO services (nombre, descripcion, precio, duracion, activo) VALUES (?, ?, ?, ?, ?)",
            servicios_default
        )
    
    conn.commit()
    conn.close()


def seed_demo_data():
    """Agrega datos de demo: usuarios admin, clientes y mascotas si no existen."""
    import hashlib, secrets
    
    def hash_pw(pw: str) -> str:
        salt = "vetguard_salt_2026"
        return hashlib.sha256(f"{pw}{salt}".encode()).hexdigest()
    
    conn = sqlite3.connect(DATABASE_URL)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    # --- Usuario doctor/admin ---
    cursor.execute("SELECT id FROM users WHERE email = 'admin@vet.com'")
    if not cursor.fetchone():
        cursor.execute(
            "INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, ?, ?, ?)",
            ('admin@vet.com', hash_pw('admin123'), 'doctor', 'Dr. Adrián García', '+52 55 1234 5678')
        )
    else:
        cursor.execute(
            "UPDATE users SET full_name = 'Dr. Adrián García', phone = '+52 55 1234 5678' WHERE email = 'admin@vet.com'"
        )
    
    # --- Usuario cliente demo ---
    cursor.execute("SELECT id FROM users WHERE email = 'cliente@vet.com'")
    if not cursor.fetchone():
        cursor.execute(
            "INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, ?, ?, ?)",
            ('cliente@vet.com', hash_pw('cliente123'), 'cliente', 'María López', '+52 55 9876 5432')
        )
    else:
        cursor.execute(
            "UPDATE users SET full_name = 'María López', phone = '+52 55 9876 5432' WHERE email = 'cliente@vet.com'"
        )
    
    # --- Clientes demo adicionales ---
    demo_clients = [
        ('carlos.mendoza@email.com', 'Carlos Mendoza', '+52 55 2345 6789'),
        ('sofia.ramirez@email.com', 'Sofía Ramírez', '+52 55 3456 7890'),
        ('juan.perez@email.com',    'Juan Pérez',    '+52 55 4567 8901'),
        ('ana.torres@email.com',    'Ana Torres',    '+52 55 5678 9012'),
        ('luis.garcia@email.com',   'Luis García',   '+52 55 6789 0123'),
    ]
    for email, full_name, phone in demo_clients:
        cursor.execute("SELECT id FROM users WHERE email = ?", (email,))
        if not cursor.fetchone():
            cursor.execute(
                "INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, 'cliente', ?, ?)",
                (email, hash_pw('demo123'), full_name, phone)
            )
        else:
            cursor.execute(
                "UPDATE users SET full_name = ?, phone = ? WHERE email = ?",
                (full_name, phone, email)
            )
    
    # Actualizar todos los clientes sin nombre usando su email como nombre
    cursor.execute("""
        UPDATE users SET full_name = SUBSTR(email, 1, INSTR(email, '@') - 1)
        WHERE full_name IS NULL AND role = 'cliente'
    """)
    
    conn.commit()
    
    # Agregar mascota demo al cliente principal si no tiene
    cursor.execute("SELECT id FROM users WHERE email = 'cliente@vet.com'")
    cliente_row = cursor.fetchone()
    if cliente_row:
        cliente_id = cliente_row[0]
        cursor.execute("SELECT COUNT(*) FROM pets WHERE user_id = ?", (cliente_id,))
        if cursor.fetchone()[0] == 0:
            cursor.execute(
                """INSERT INTO pets (user_id, nombre, especie, raza, edad, historial_medico)
                   VALUES (?, 'Luna', 'perro', 'Golden Retriever', 3, 'Vacunas al día. Última consulta: enero 2026.')""",
                (cliente_id,)
            )
            cursor.execute(
                """INSERT INTO pets (user_id, nombre, especie, raza, edad, historial_medico)
                   VALUES (?, 'Michi', 'gato', 'Siamés', 2, 'Esterilizado. Sin enfermedades previas.')""",
                (cliente_id,)
            )
    
    conn.commit()
    conn.close()

@contextmanager
def get_db():
    """Context manager para conexiones a la base de datos"""
    conn = sqlite3.connect(DATABASE_URL)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()
