// ============== EJEMPLO: Implementación de loadProducts() ==============
// Este es un ejemplo completo de cómo implementar una de las funciones pendientes
// Copia este patrón para loadPets(), loadAppointments(), y loadServices()

interface Product {
    id: number;
    nombre: string;
    descripcion: string;
    precio: number;
    stock: number;
}

async function loadProducts() {
    try {
        // 1. Hacer fetch al API
        const response = await fetch(`${API_URL}/productos`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Error cargando productos');
        }
        
        const products: Product[] = await response.json();
        
        // 2. Obtener el contenedor
        const container = document.getElementById('products-container');
        if (!container) {
            console.warn('Contenedor de productos no encontrado');
            return;
        }
        
        // 3. Renderizar productos
        if (products.length === 0) {
            container.innerHTML = `
                <div class="col-span-full text-center py-12">
                    <p class="text-slate-400 text-lg">No hay productos disponibles</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = products.map(product => `
            <div class="glass-card rounded-2xl p-6 hover:shadow-2xl transition-all">
                <div class="mb-4">
                    <div class="w-full h-48 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-xl flex items-center justify-center mb-4">
                        <svg class="w-16 h-16 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-2">${product.nombre}</h3>
                    <p class="text-slate-300 text-sm mb-3">${product.descripcion || 'Sin descripción'}</p>
                </div>
                
                <div class="flex items-center justify-between mb-4 pb-4 border-b border-slate-600">
                    <div>
                        <p class="text-2xl font-bold text-blue-400">$${product.precio.toFixed(2)}</p>
                        <p class="text-sm text-slate-400">Stock: ${product.stock}</p>
                    </div>
                </div>
                
                ${currentUser?.role === 'cliente' ? `
                    <button onclick="addToCart('producto', ${JSON.stringify(product).replace(/"/g, '&quot;')})"
                            class="btn-primary w-full py-3 rounded-xl font-semibold transition-all"
                            ${product.stock <= 0 ? 'disabled' : ''}>
                        ${product.stock > 0 ? '🛒 Agregar al Carrito' : '❌ Sin Stock'}
                    </button>
                ` : `
                    <div class="grid grid-cols-2 gap-2">
                        <button onclick="editProduct(${product.id})" 
                                class="btn-glass py-2 rounded-xl text-sm">
                            ✏️ Editar
                        </button>
                        <button onclick="deleteProduct(${product.id})" 
                                class="btn-glass py-2 rounded-xl text-sm hover:bg-red-500/30">
                            🗑️ Eliminar
                        </button>
                    </div>
                `}
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Error cargando productos:', error);
        const container = document.getElementById('products-container');
        if (container) {
            container.innerHTML = `
                <div class="col-span-full text-center py-12">
                    <p class="text-red-400 text-lg">❌ Error cargando productos</p>
                    <button onclick="loadProducts()" class="btn-primary mt-4 px-6 py-2 rounded-xl">
                        🔄 Reintentar
                    </button>
                </div>
            `;
        }
    }
}

// ============== EJEMPLO: Implementación de loadServices() ==============

interface Service {
    id: number;
    nombre: string;
    descripcion: string;
    precio: number;
    duracion: number;
}

async function loadServices() {
    try {
        const response = await fetch(`${API_URL}/servicios`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Error cargando servicios');
        }
        
        const services: Service[] = await response.json();
        const container = document.getElementById('services-container');
        
        if (!container) return;
        
        if (services.length === 0) {
            container.innerHTML = `
                <div class="col-span-full text-center py-12">
                    <p class="text-slate-400 text-lg">No hay servicios disponibles</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = services.map(service => `
            <div class="glass-card rounded-2xl p-6 hover:shadow-2xl transition-all">
                <div class="mb-4">
                    <div class="w-full h-48 bg-gradient-to-br from-green-500/20 to-blue-500/20 rounded-xl flex items-center justify-center mb-4">
                        <svg class="w-16 h-16 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"></path>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-2">${service.nombre}</h3>
                    <p class="text-slate-300 text-sm mb-3">${service.descripcion || 'Sin descripción'}</p>
                </div>
                
                <div class="flex items-center justify-between mb-4 pb-4 border-b border-slate-600">
                    <div>
                        <p class="text-2xl font-bold text-green-400">$${service.precio.toFixed(2)}</p>
                        <p class="text-sm text-slate-400">⏱️ ${service.duracion} min</p>
                    </div>
                </div>
                
                ${currentUser?.role === 'cliente' ? `
                    <button onclick="addToCart('servicio', ${JSON.stringify(service).replace(/"/g, '&quot;')})"
                            class="btn-success w-full py-3 rounded-xl font-semibold transition-all">
                        ✨ Agregar al Carrito
                    </button>
                ` : `
                    <div class="grid grid-cols-2 gap-2">
                        <button onclick="editService(${service.id})" 
                                class="btn-glass py-2 rounded-xl text-sm">
                            ✏️ Editar
                        </button>
                        <button onclick="deleteService(${service.id})" 
                                class="btn-glass py-2 rounded-xl text-sm hover:bg-red-500/30">
                            🗑️ Eliminar
                        </button>
                    </div>
                `}
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Error cargando servicios:', error);
    }
}

// ============== EJEMPLO: Implementación de loadPets() ==============

interface Pet {
    id: number;
    nombre: string;
    especie: string;
    raza: string;
    edad: number;
    historial_medico?: string;
}

async function loadPets() {
    try {
        const response = await fetch(`${API_URL}/mascotas`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Error cargando mascotas');
        }
        
        const pets: Pet[] = await response.json();
        const container = document.getElementById('pets-container');
        
        if (!container) return;
        
        if (pets.length === 0) {
            container.innerHTML = `
                <div class="col-span-full text-center py-12">
                    <p class="text-slate-400 text-lg">No hay mascotas registradas</p>
                    <button onclick="showAddPetModal()" class="btn-primary mt-4 px-6 py-3 rounded-xl">
                        ➕ Agregar Primera Mascota
                    </button>
                </div>
            `;
            return;
        }
        
        container.innerHTML = pets.map(pet => `
            <div class="glass-card rounded-2xl p-6 hover:shadow-2xl transition-all">
                <div class="flex items-center space-x-4 mb-4">
                    <div class="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500/30 to-pink-500/30 flex items-center justify-center">
                        <span class="text-2xl">${pet.especie === 'perro' ? '🐕' : pet.especie === 'gato' ? '🐈' : '🐾'}</span>
                    </div>
                    <div>
                        <h3 class="text-xl font-bold text-white">${pet.nombre}</h3>
                        <p class="text-slate-400 text-sm">${pet.especie} ${pet.raza ? `• ${pet.raza}` : ''}</p>
                    </div>
                </div>
                
                <div class="space-y-2 mb-4">
                    <p class="text-slate-300"><span class="font-semibold">Edad:</span> ${pet.edad} ${pet.edad === 1 ? 'año' : 'años'}</p>
                    ${pet.historial_medico ? `
                        <p class="text-slate-300 text-sm">
                            <span class="font-semibold">Historial:</span> 
                            ${pet.historial_medico.substring(0, 100)}${pet.historial_medico.length > 100 ? '...' : ''}
                        </p>
                    ` : ''}
                </div>
                
                <div class="grid grid-cols-2 gap-2">
                    <button onclick="editPet(${pet.id})" class="btn-glass py-2 rounded-xl text-sm">
                        ✏️ Editar
                    </button>
                    <button onclick="deletePet(${pet.id})" class="btn-glass py-2 rounded-xl text-sm hover:bg-red-500/30">
                        🗑️ Eliminar
                    </button>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Error cargando mascotas:', error);
    }
}

// ============== INSTRUCCIONES DE USO ==============

/*
CÓMO USAR ESTE ARCHIVO:

1. Copia las funciones que necesites de este archivo
2. Pégalas en src/scripts/app.ts reemplazando los stubs actuales
3. Asegúrate de que las interfaces estén definidas al inicio del archivo
4. Expón las funciones globales que necesites en el window object (ver final de app.ts)
5. Prueba con: npm run dev

FUNCIONES ADICIONALES QUE NECESITARÁS IMPLEMENTAR:

- editProduct(id)
- deleteProduct(id)
- editService(id)
- deleteService(id)
- editPet(id)
- deletePet(id)
- showAddPetModal()
- showAddProductModal()
- showAddServiceModal()

PATRÓN PARA EDITAR:

async function editProduct(id: number) {
    // 1. Fetch del producto actual
    const response = await fetch(`${API_URL}/productos/${id}`, {
        headers: { 'Authorization': `Bearer ${authToken}` }
    });
    const product = await response.json();
    
    // 2. Mostrar modal con datos pre-llenados (crear modal component)
    // 3. Al guardar, hacer PUT al endpoint
    // 4. Recargar listado
}

PATRÓN PARA ELIMINAR:

async function deleteProduct(id: number) {
    if (!confirm('¿Estás seguro de eliminar este producto?')) return;
    
    try {
        const response = await fetch(`${API_URL}/productos/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            showNotification('Producto eliminado');
            loadProducts();
        }
    } catch (error) {
        alert('Error eliminando producto');
    }
}

IMPORTANTE:
- Todas las interfaces (Product, Service, Pet, etc.) deben estar al inicio de app.ts
- Recuerda agregar las funciones al window object al final del archivo
- Usa TypeScript tipos para mejor autocompletado
- Maneja errores con try/catch siempre
*/

export {};
