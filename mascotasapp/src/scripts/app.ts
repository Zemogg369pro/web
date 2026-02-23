// Estado global de la aplicación
interface User {
    id: number;
    email: string;
    role: 'cliente' | 'doctor';
}

interface CartItem {
    tipo: 'producto' | 'servicio';
    item_id: number;
    nombre: string;
    precio: number;
    cantidad: number;
}

let currentUser: User | null = null;
let authToken: string | null = null;
let currentTab: string = 'mascotas';
let cart: CartItem[] = [];

// API Base URL - usa URL relativa para funcionar en cualquier puerto
const API_URL = '/api';

// ============== AUTENTICACIÓN ==============

async function handleLogin() {
    const emailEl = document.getElementById('login-email') as HTMLInputElement;
    const passwordEl = document.getElementById('login-password') as HTMLInputElement;
    const errorDiv = document.getElementById('login-error');
    
    if (!emailEl || !passwordEl || !errorDiv) return;
    
    errorDiv.classList.add('hidden');
    
    const email = emailEl.value;
    const password = passwordEl.value;
    
    if (!email || !password) {
        showError('login-error', 'Por favor completa todos los campos');
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            showError('login-error', data.detail || 'Error al iniciar sesión');
            return;
        }
        
        authToken = data.access_token;
        currentUser = data.user;
        if (authToken) localStorage.setItem('authToken', authToken);
        if (currentUser) localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        showDashboard();
    } catch (error) {
        console.error('Login error:', error);
        showError('login-error', 'Error de conexión. Verifica que el servidor esté corriendo.');
    }
}

async function handleRegister() {
    const nameEl = document.getElementById('register-name') as HTMLInputElement;
    const emailEl = document.getElementById('register-email') as HTMLInputElement;
    const passwordEl = document.getElementById('register-password') as HTMLInputElement;
    const errorDiv = document.getElementById('register-error');
    
    if (!emailEl || !passwordEl || !errorDiv) return;
    
    errorDiv.classList.add('hidden');
    
    const full_name = nameEl?.value?.trim() || '';
    const email = emailEl.value;
    const password = passwordEl.value;
    const role = 'doctor'; // La app es exclusiva para veterinarios
    
    if (!email || !password) {
        showError('register-error', 'Por favor completa todos los campos');
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, role, full_name })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            showError('register-error', data.detail || 'Error al registrarse');
            return;
        }
        
        authToken = data.access_token;
        currentUser = data.user;
        if (authToken) localStorage.setItem('authToken', authToken);
        if (currentUser) localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        showDashboard();
    } catch (error) {
        console.error('Register error:', error);
        showError('register-error', 'Error de conexión. Verifica que el servidor esté corriendo.');
    }
}

function handleLogout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    
    const dashboard = document.getElementById('dashboard');
    const landing = document.getElementById('landing-page');
    
    if (dashboard) {
        dashboard.classList.add('hidden');
        (dashboard as HTMLElement).style.display = 'none';
    }
    if (landing) landing.classList.remove('hidden');
    
    showLoginForm();
}

function showLoginForm() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    if (loginForm) loginForm.classList.remove('hidden');
    if (registerForm) registerForm.classList.add('hidden');
}

function showRegisterForm() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    if (loginForm) loginForm.classList.add('hidden');
    if (registerForm) registerForm.classList.remove('hidden');
}

function showError(elementId: string, message: string) {
    const errorDiv = document.getElementById(elementId);
    if (errorDiv) {
        errorDiv.textContent = message;
        errorDiv.classList.remove('hidden');
    }
}

// Wrapper central para todas las llamadas a la API
// Si recibe 401 → sesión expirada → auto logout y redirige a login
async function apiFetch(url: string, options: any = {}) {
    const headers: any = { ...(options.headers || {}) };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';

    const response = await fetch(url, { ...options, headers });

    if (response.status === 401) {
        // Token inválido o expirado → cerrar sesión automáticamente
        localStorage.removeItem('authToken');
        localStorage.removeItem('currentUser');
        authToken = null;
        currentUser = null;
        const dashboard = document.getElementById('dashboard');
        const landing = document.getElementById('landing-page');
        if (dashboard) { dashboard.classList.add('hidden'); (dashboard as HTMLElement).style.display = 'none'; }
        if (landing) landing.classList.remove('hidden');
        showLoginForm();
        alert('Sesión expirada. Por favor inicia sesión nuevamente.');
        throw new Error('Sesión expirada');
    }

    return response;
}

function showNotification(message: string) {
    alert(message);
}

// ============== NAVEGACIÓN ==============

function showDashboard() {
    const landing = document.getElementById('landing-page');
    const dashboard = document.getElementById('dashboard');
    
    if (landing) landing.classList.add('hidden');
    if (dashboard) {
        dashboard.classList.remove('hidden');
        (dashboard as HTMLElement).style.cssText = 'display:flex; min-height:100vh';
    }
    
    if (!currentUser) return;
    
    // Actualizar UI con datos del usuario
    const userNameEl = document.getElementById('user-name');
    const userEmail = document.getElementById('user-email');
    const roleBadge = document.getElementById('user-role-badge');
    
    if (userNameEl) userNameEl.textContent = currentUser.full_name || currentUser.email;
    if (userEmail) userEmail.textContent = currentUser.email;
    
    if (roleBadge) {
        if (currentUser.role === 'cliente') {
            roleBadge.textContent = 'Cliente';
            roleBadge.className = 'badge badge-pending';
        } else {
            roleBadge.textContent = 'Veterinario';
            roleBadge.className = 'badge badge-confirmed';
        }
    }
    
    // Configurar visibilidad según rol
    const btnAddPet = document.getElementById('btn-add-pet');
    const btnAddProduct = document.getElementById('btn-add-product');
    const btnAddService = document.getElementById('btn-add-service');
    const cartButton = document.getElementById('cart-button');
    const tabClientes = document.getElementById('tab-clientes');
    
    if (currentUser.role === 'cliente') {
        if (btnAddPet) btnAddPet.classList.remove('hidden');
        if (btnAddProduct) btnAddProduct.classList.add('hidden');
        if (btnAddService) btnAddService.classList.add('hidden');
        if (cartButton) cartButton.classList.remove('hidden');
        if (tabClientes) tabClientes.classList.add('hidden');
    } else {
        if (btnAddPet) btnAddPet.classList.remove('hidden'); // doctors can also add pets
        if (btnAddProduct) btnAddProduct.classList.remove('hidden');
        if (btnAddService) btnAddService.classList.remove('hidden');
        if (cartButton) cartButton.classList.add('hidden');
        if (tabClientes) tabClientes.classList.remove('hidden');
    }
    
    // Cargar carrito desde localStorage
    loadCart();
    updateCartUI();
    
    // Siempre iniciar en Dashboard
    showTab('home');
}

function showTab(tabName: string) {
    currentTab = tabName;
    
    // Validar si intenta ir a checkout con carrito vacío
    if (tabName === 'checkout' && cart.length === 0) {
        alert('⚠️ El carrito está vacío. Agrega productos o servicios antes de proceder al pago.');
        showTab('tienda');
        return;
    }
    
    // Actualizar botones del sidebar
    const allTabs = ['home', 'clientes', 'mascotas', 'citas', 'tienda', 'servicios'];
    allTabs.forEach(tab => {
        const button = document.getElementById(`tab-${tab}`);
        if (button) {
            const wasHidden = button.classList.contains('hidden');
            if (tab === tabName) {
                button.style.cssText = '';
                button.className = 'sidebar-btn w-full px-4 py-3 rounded-xl font-bold transition-all flex items-center gap-3 bg-blue-600 text-white shadow-lg' + (wasHidden ? ' hidden' : '');
            } else {
                button.style.cssText = '';
                button.className = 'sidebar-btn w-full px-4 py-3 rounded-xl font-semibold transition-all flex items-center gap-3 text-slate-300 hover:bg-white/10' + (wasHidden ? ' hidden' : '');
            }
        }
    });
    
    // Mostrar/ocultar secciones
    const sectionHome = document.getElementById('section-home');
    const sectionClientes = document.getElementById('section-clientes');
    const sectionMascotas = document.getElementById('section-mascotas');
    const sectionCitas = document.getElementById('section-citas');  
    const sectionTienda = document.getElementById('section-tienda');
    const sectionServicios = document.getElementById('section-servicios');
    const sectionCheckout = document.getElementById('section-checkout');
    
    if (sectionHome) sectionHome.classList.toggle('hidden', tabName !== 'home');
    if (sectionClientes) sectionClientes.classList.toggle('hidden', tabName !== 'clientes');
    if (sectionMascotas) sectionMascotas.classList.toggle('hidden', tabName !== 'mascotas');
    if (sectionCitas) sectionCitas.classList.toggle('hidden', tabName !== 'citas');
    if (sectionTienda) sectionTienda.classList.toggle('hidden', tabName !== 'tienda');
    if (sectionServicios) sectionServicios.classList.toggle('hidden', tabName !== 'servicios');
    if (sectionCheckout) sectionCheckout.classList.toggle('hidden', tabName !== 'checkout');
    
    // Cargar datos según la sección
    if (tabName === 'home') {
        loadDashboardStats();
    } else if (tabName === 'clientes') {
        loadClients();
    } else if (tabName === 'mascotas') {
        loadPets();
    } else if (tabName === 'citas') {
        loadAppointments();
    } else if (tabName === 'tienda') {
        loadProducts();
    } else if (tabName === 'servicios') {
        loadServices();
    } else if (tabName === 'checkout') {
        renderCartItems();
    }
}

// ============== DASHBOARD STATS ==============

async function loadDashboardStats() {
    const today = new Date().toISOString().split('T')[0];

    try {
        // Fetch en paralelo
        const [petsRes, appointsRes, servicesRes] = await Promise.all([
            apiFetch(`${API_URL}/mascotas`),
            apiFetch(`${API_URL}/appointments`),
            apiFetch(`${API_URL}/services`),
        ]);

        const pets = petsRes.ok ? await petsRes.json() : [];
        const appointments = appointsRes.ok ? await appointsRes.json() : [];
        const services = servicesRes.ok ? await servicesRes.json() : [];

        // Stat: mascotas
        const statPets = document.getElementById('stat-pets');
        if (statPets) statPets.textContent = String(Array.isArray(pets) ? pets.length : 0);

        // Stat: servicios
        const statServices = document.getElementById('stat-services');
        if (statServices) statServices.textContent = String(Array.isArray(services) ? services.length : 0);

        // Stat: clientes (solo doctores)
        const statClients = document.getElementById('stat-clients');
        if (statClients) {
            if (currentUser?.role === 'doctor') {
                try {
                    const clientsRes = await apiFetch(`${API_URL}/clients`);
                    const clients = clientsRes.ok ? await clientsRes.json() : [];
                    if (Array.isArray(clients) && clients.length > 0) allClients = clients; // populate for pet modal
                    statClients.textContent = String(Array.isArray(clients) ? clients.length : 0);
                } catch { statClients.textContent = '0'; }
            } else {
                statClients.textContent = 'N/A';
            }
        }

        // Stat: citas hoy
        const citasHoy = Array.isArray(appointments)
            ? appointments.filter((a: any) => a.fecha && a.fecha.startsWith(today))
            : [];
        const statCitas = document.getElementById('stat-citas-hoy');
        if (statCitas) statCitas.textContent = String(citasHoy.length);

        // Listado citas hoy
        const citasContainer = document.getElementById('dashboard-citas-hoy');
        if (citasContainer) {
            if (citasHoy.length === 0) {
                citasContainer.innerHTML = '<p class="text-center py-6 text-slate-400">No hay citas programadas para hoy</p>';
            } else {
                citasContainer.innerHTML = citasHoy.map((a: any) => `
                    <div class="flex items-center justify-between py-3 border-b border-white/10 last:border-0">
                        <div class="flex items-center gap-3">
                            <div class="w-9 h-9 rounded-full bg-purple-600/40 flex items-center justify-center shrink-0 text-lg">
                                ${getPetIcon(a.mascota_especie || 'otro')}
                            </div>
                            <div>
                                <p class="font-semibold text-white text-sm">${a.mascota_nombre || 'Mascota'}</p>
                                <p class="text-slate-400 text-xs">${a.hora || ''} • ${a.motivo || 'Consulta'}</p>
                            </div>
                        </div>
                        <span class="text-xs px-2 py-1 rounded-full font-semibold ${
                            a.estado === 'confirmada' ? 'bg-green-500/20 text-green-300' :
                            a.estado === 'completada' ? 'bg-blue-500/20 text-blue-300' :
                            a.estado === 'cancelada' ? 'bg-red-500/20 text-red-300' :
                            'bg-yellow-500/20 text-yellow-300'
                        }">${a.estado || 'pendiente'}</span>
                    </div>
                `).join('');
            }
        }

    } catch (error) {
        console.error('Error loading dashboard stats:', error);
    }
}

// ============== CLIENTES ==============

let allClients: any[] = [];

async function loadClients() {
    const container = document.getElementById('clients-container');
    if (!container) return;
    container.innerHTML = '<p class="text-slate-400 text-center py-12">Cargando clientes...</p>';
    try {
        const response = await apiFetch(`${API_URL}/clients`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        allClients = await response.json();
        renderClients(allClients);
    } catch (error: any) {
        if (error?.message === 'Sesión expirada') return;
        console.error('Error loading clients:', error);
        container.innerHTML = '<p class="text-red-400 text-center py-12">Error al cargar clientes.</p>';
    }
}

function renderClients(clients: any[]) {
    const container = document.getElementById('clients-container');
    if (!container) return;
    if (clients.length === 0) {
        container.innerHTML = '<p class="text-slate-400 text-center py-12 col-span-3">No hay clientes registrados.</p>';
        return;
    }
    container.innerHTML = clients.map(c => {
        const initials = (c.full_name || c.email).substring(0, 2).toUpperCase();
        const phone = c.phone || 'Sin número';
        return `
        <div class="glass-card rounded-2xl p-5 flex flex-col gap-3 cursor-pointer hover:ring-2 hover:ring-blue-500/50 transition-all" onclick="showClientPetsModal(${c.id})">
            <div class="flex items-center gap-3">
                <div class="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold text-lg shrink-0">
                    ${initials}
                </div>
                <div class="min-w-0">
                    <h3 class="font-bold text-white truncate">${c.full_name || 'Sin nombre'}</h3>
                    <p class="text-slate-400 text-xs truncate">${c.email}</p>
                </div>
            </div>
            <div class="space-y-1 text-sm">
                <div class="flex items-center gap-2">
                    <svg class="w-4 h-4 text-blue-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path>
                    </svg>
                    <span class="text-white font-medium">${phone}</span>
                </div>
                <div class="flex items-center gap-2">
                    <svg class="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"></path>
                    </svg>
                    <span class="text-slate-400">ID #${c.id}</span>
                </div>
            </div>
            <div class="flex gap-2 mt-1" onclick="event.stopPropagation()">
                <button onclick="showClientPetsModal(${c.id})" class="btn-glass flex-1 py-2 rounded-xl text-sm font-semibold text-blue-300">
                    🐾 Mascotas
                </button>
                <button onclick="editClient(${c.id})" class="btn-glass px-3 py-2 rounded-xl text-sm font-semibold">
                    ✏️
                </button>
                <button onclick="deleteClient(${c.id})" class="px-3 py-2 rounded-xl text-sm font-semibold bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/40 transition-all">
                    🗑️
                </button>
            </div>
        </div>
    `;
    }).join('');
}

function filterClients() {
    const input = document.getElementById('client-search') as HTMLInputElement;
    if (!input) return;
    const q = input.value.toLowerCase();
    const filtered = allClients.filter(c =>
        (c.full_name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
    renderClients(filtered);
}

function showAddClientModal(clientData: any = null) {
    const isEdit = clientData !== null;
    const modalHtml = `
        <div id="client-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div class="glass-card w-full max-w-md p-8 rounded-3xl relative">
                <button onclick="closeModal('client-modal')" class="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                    </svg>
                </button>
                <h2 id="client-modal-title" class="text-2xl font-bold text-white mb-6">${isEdit ? '✏️ Editar Cliente' : '👤 Nuevo Cliente'}</h2>
                <div class="space-y-4">
                    <div>
                        <label class="block text-sm font-semibold text-slate-300 mb-1">Nombre completo *</label>
                        <input type="text" id="client-nombre" value="${isEdit ? (clientData.full_name || '') : ''}" placeholder="Nombre del cliente"
                               class="w-full px-4 py-3 rounded-xl">
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-slate-300 mb-1">Email *</label>
                        <input type="email" id="client-email" value="${isEdit ? (clientData.email || '') : ''}" placeholder="correo@ejemplo.com"
                               class="w-full px-4 py-3 rounded-xl" ${isEdit ? 'readonly style="opacity:0.6"' : ''}>
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-slate-300 mb-1">Teléfono *</label>
                        <input type="text" id="client-phone" value="${isEdit ? (clientData.phone || '') : ''}" placeholder="+1 234 567 8900"
                               class="w-full px-4 py-3 rounded-xl">
                    </div>
                    <div id="client-error" class="text-red-300 text-sm hidden"></div>
                    <button onclick="saveClient(${isEdit ? clientData.id : 'null'})" class="btn-primary w-full py-3 rounded-xl font-semibold mt-2">
                        ${isEdit ? 'Guardar Cambios' : 'Registrar Cliente'}
                    </button>
                </div>
            </div>
        </div>
    `;
    const modalsContainer = document.getElementById('modals-container');
    if (modalsContainer) modalsContainer.innerHTML = modalHtml;
}

async function saveClient(clientId: number | null) {
    const nombreEl = document.getElementById('client-nombre') as HTMLInputElement;
    const emailEl = document.getElementById('client-email') as HTMLInputElement;
    const phoneEl = document.getElementById('client-phone') as HTMLInputElement;
    const errorDiv = document.getElementById('client-error');

    if (!nombreEl || !emailEl || !phoneEl) return;
    const nombre = nombreEl.value.trim();
    const email = emailEl.value.trim();
    const phone = phoneEl.value.trim();

    if (!nombre || !phone || (!clientId && !email)) {
        if (errorDiv) { errorDiv.textContent = 'Por favor completa todos los campos.'; errorDiv.classList.remove('hidden'); }
        return;
    }

    try {
        let response;
        if (clientId) {
            response = await fetch(`${API_URL}/clients/${clientId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ full_name: nombre, phone })
            });
        } else {
            response = await fetch(`${API_URL}/clients`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ full_name: nombre, email, phone })
            });
        }
        const data = await response.json();
        if (!response.ok) {
            if (errorDiv) { errorDiv.textContent = data.detail || 'Error al guardar cliente.'; errorDiv.classList.remove('hidden'); }
            return;
        }
        closeModal('client-modal');
        showNotification(clientId ? 'Cliente actualizado ✅' : 'Cliente registrado ✅');
        loadClients();
    } catch (error) {
        console.error('Error saving client:', error);
        if (errorDiv) { errorDiv.textContent = 'Error de conexión.'; errorDiv.classList.remove('hidden'); }
    }
}

async function editClient(id: number) {
    const client = allClients.find(c => c.id === id);
    if (client) showAddClientModal(client);
}

async function deleteClient(id: number) {
    if (!confirm('¿Eliminar este cliente? Esta acción no se puede deshacer.')) return;
    try {
        const response = await fetch(`${API_URL}/clients/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (!response.ok) throw new Error('Error al eliminar');
        showNotification('Cliente eliminado');
        loadClients();
    } catch (error) {
        console.error('Error deleting client:', error);
        alert('Error al eliminar. El servidor puede no tener este endpoint.');
    }
}

async function showClientPetsModal(clientId: number) {
    const client = allClients.find(c => c.id === clientId);
    if (!client) return;

    // Mostrar modal con loading
    const modalsContainer = document.getElementById('modals-container');
    if (!modalsContainer) return;

    modalsContainer.innerHTML = `
        <div id="client-pets-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div class="glass-card w-full max-w-2xl rounded-3xl relative overflow-hidden flex flex-col max-h-[90vh]">
                <!-- Header -->
                <div class="bg-gradient-to-r from-purple-600 to-blue-600 p-6 flex items-center gap-4">
                    <div class="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-2xl">
                        ${(client.full_name || client.email).substring(0, 2).toUpperCase()}
                    </div>
                    <div class="flex-1 min-w-0">
                        <h2 class="text-2xl font-bold text-white truncate">${client.full_name || 'Sin nombre'}</h2>
                        <div class="flex items-center gap-3 mt-1">
                            <span class="text-white/70 text-sm">${client.email}</span>
                            ${client.phone ? `<span class="text-white/90 text-sm font-medium">📞 ${client.phone}</span>` : ''}
                        </div>
                    </div>
                    <button onclick="closeModal('client-pets-modal')" class="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    </button>
                </div>
                <!-- Pets content -->
                <div id="client-pets-content" class="p-6 overflow-y-auto">
                    <div class="text-center py-8 text-slate-400">Cargando mascotas...</div>
                </div>
                <!-- Footer -->
                <div class="p-4 border-t border-white/10 flex justify-between items-center bg-black/20">
                    <button onclick="closeModal('client-pets-modal'); editClient(${clientId})" class="btn-glass px-4 py-2 rounded-xl text-sm font-semibold">
                        ✏️ Editar Cliente
                    </button>
                    <button onclick="closeModal('client-pets-modal')" class="px-4 py-2 rounded-xl font-semibold text-slate-300 hover:bg-white/10 transition-all">
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    `;

    // Cargar mascotas del cliente
    try {
        const response = await fetch(`${API_URL}/mascotas?user_id=${clientId}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const pets = await response.json();
        const content = document.getElementById('client-pets-content');
        if (!content) return;

        if (!Array.isArray(pets) || pets.length === 0) {
            content.innerHTML = `
                <div class="text-center py-10">
                    <div class="text-5xl mb-3">🐾</div>
                    <p class="text-slate-400 mb-4">Este cliente no tiene mascotas registradas.</p>
                </div>`;
            return;
        }

        content.innerHTML = `
            <h3 class="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Mascotas (${pets.length})</h3>
            <div class="space-y-3">
                ${pets.map((pet) => `
                    <div class="glass-strong rounded-2xl p-4 flex items-center gap-4 cursor-pointer hover:ring-1 hover:ring-blue-500/50 transition-all" onclick="closeModal('client-pets-modal'); showPetDetails(${pet.id})">
                        <div class="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-teal-500 flex items-center justify-center text-2xl shrink-0">
                            ${getPetIcon(pet.especie)}
                        </div>
                        <div class="flex-1 min-w-0">
                            <h4 class="font-bold text-white">${pet.nombre}</h4>
                            <p class="text-slate-400 text-sm capitalize">${pet.especie}${pet.raza ? ' • ' + pet.raza : ''}${pet.edad ? ' • ' + pet.edad + ' años' : ''}</p>
                        </div>
                        <div class="text-right shrink-0">
                            <span class="text-xs text-blue-400 font-medium">#${pet.id}</span>
                            <p class="text-xs text-slate-500 mt-0.5">Ver ficha →</p>
                        </div>
                    </div>
                `).join('')}
            </div>`;
    } catch (error) {
        const content = document.getElementById('client-pets-content');
        if (content) content.innerHTML = '<p class="text-red-400 text-center py-8">Error al cargar mascotas.</p>';
    }
}

// ============== CARRITO ==============

function loadCart() {
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
        cart = JSON.parse(savedCart);
    }
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
}

function updateCartUI() {
    const cartCount = document.getElementById('cart-count');
    const cartButton = document.getElementById('cart-button');
    
    if (!cartCount || !cartButton) {
        console.warn('Elementos del carrito UI no encontrados');
        return;
    }
    
    const totalItems = cart.reduce((sum, item) => sum + item.cantidad, 0);
    cartCount.textContent = totalItems.toString();
}

function addToCart(tipo: 'producto' | 'servicio', item: any) {
    const existingIndex = cart.findIndex(i => i.tipo === tipo && i.item_id === item.id);
    
    if (existingIndex >= 0) {
        cart[existingIndex].cantidad++;
    } else {
        cart.push({
            tipo: tipo,
            item_id: item.id,
            nombre: item.nombre,
            precio: item.precio,
            cantidad: 1
        });
    }
    
    saveCart();
    updateCartUI();
    showNotification(`${item.nombre} agregado al carrito`);
}

function removeFromCart(tipo: 'producto' | 'servicio', item_id: number) {
    const itemIndex = cart.findIndex(item => item.tipo === tipo && item.item_id === item_id);
    if (itemIndex >= 0) {
        const itemName = cart[itemIndex].nombre;
        cart = cart.filter(item => !(item.tipo === tipo && item.item_id === item_id));
        saveCart();
        updateCartUI();
        renderCartItems();
        showNotification(`${itemName} eliminado del carrito`);
        
        if (cart.length === 0) {
            showTab('tienda');
            alert('El carrito está vacío. Regresando a la tienda.');
        }
    }
}

function updateCartQuantity(tipo: 'producto' | 'servicio', item_id: number, cantidad: number) {
    const item = cart.find(i => i.tipo === tipo && i.item_id === item_id);
    
    if (item) {
        if (cantidad <= 0) {
            removeFromCart(tipo, item_id);
        } else {
            item.cantidad = cantidad;
            saveCart();
            updateCartUI();
            renderCartItems();
        }
    }
}

function renderCartItems() {
    const container = document.getElementById('cart-items-container');
    const totalElement = document.getElementById('cart-total');
    
    if (!container || !totalElement) {
        console.warn('Elementos del carrito no encontrados');
        return;
    }
    
    if (cart.length === 0) {
        container.innerHTML = '<p class="text-slate-400 text-center py-8">No hay artículos en el carrito</p>';
        totalElement.textContent = '$0.00';
        return;
    }
    
    let total = 0;
    
    container.innerHTML = cart.map(item => {
        const subtotal = item.precio * item.cantidad;
        total += subtotal;
        
        const tipoLabel = item.tipo === 'producto' ? 'Producto' : 'Servicio';
        
        return `
            <div class="glass-strong p-4 rounded-xl flex items-center justify-between">
                <div class="flex-1">
                    <p class="font-semibold">${item.nombre}</p>
                    <p class="text-sm text-slate-400">${tipoLabel} - $${item.precio.toFixed(2)}</p>
                </div>
                <div class="flex items-center gap-3">
                    <div class="flex items-center gap-2">
                        <button onclick="updateCartQuantity('${item.tipo}', ${item.item_id}, ${item.cantidad - 1})" 
                                class="btn-glass w-8 h-8 rounded-lg flex items-center justify-center">
                            -
                        </button>
                        <span class="w-8 text-center font-semibold">${item.cantidad}</span>
                        <button onclick="updateCartQuantity('${item.tipo}', ${item.item_id}, ${item.cantidad + 1})" 
                                class="btn-glass w-8 h-8 rounded-lg flex items-center justify-center">
                            +
                        </button>
                    </div>
                    <span class="font-bold text-blue-400 w-20 text-right">$${subtotal.toFixed(2)}</span>
                    <button onclick="removeFromCart('${item.tipo}', ${item.item_id})" 
                            class="btn-glass w-8 h-8 rounded-lg flex items-center justify-center hover:bg-red-500/30">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                        </svg>
                    </button>
                </div>
            </div>
        `;
    }).join('');
    
    totalElement.textContent = `$${total.toFixed(2)}`;
}

async function checkout() {
    if (cart.length === 0) {
        alert('El carrito está vacío');
        return;
    }
    
    const formaPagoEl = document.getElementById('cart-payment') as HTMLSelectElement;
    const direccionEl = document.getElementById('cart-address') as HTMLInputElement;
    const notasEl = document.getElementById('cart-notes') as HTMLTextAreaElement;
    
    if (!formaPagoEl || !direccionEl || !notasEl) {
        console.error('Elementos del formulario de checkout no encontrados');
        alert('Error: formulario de checkout no disponible');
        return;
    }
    
    const formaPago = formaPagoEl.value;
    const direccion = direccionEl.value;
    const notas = notasEl.value;
    
    if (!formaPago) {
        alert('⚠️ Por favor selecciona una forma de pago');
        formaPagoEl.focus();
        return;
    }
    
    const orderData = {
        items: cart.map(item => ({
            tipo: item.tipo,
            item_id: item.item_id,
            cantidad: item.cantidad
        })),
        direccion_envio: direccion || null,
        notas: notas || null,
        forma_pago: formaPago
    };
    
    try {
        const response = await fetch(`${API_URL}/ordenes`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(orderData)
        });
        
        if (!response.ok) {
            const error = await response.json();
            alert(error.detail || 'Error al procesar la orden');
            return;
        }
        
        const order = await response.json();
        
        // Limpiar carrito
        cart = [];
        saveCart();
        updateCartUI();
        
        // Limpiar campos
        if (formaPagoEl) formaPagoEl.value = '';
        if (direccionEl) direccionEl.value = '';
        if (notasEl) notasEl.value = '';
        
        // Volver a la tienda
        showTab('tienda');
        
        // Descargar PDF
        try {
            const pdfResponse = await fetch(`${API_URL}/ordenes/${order.id}/pdf`, {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            });
            
            if (pdfResponse.ok) {
                const blob = await pdfResponse.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `orden_${order.id}.pdf`;
                a.click();
                window.URL.revokeObjectURL(url);
            }
        } catch (pdfError) {
            console.error('Error descargando PDF:', pdfError);
        }
        
        alert('✅ Pedido confirmado exitosamente! Se descargará tu comprobante.');
    } catch (error) {
        console.error('Checkout error:', error);
        alert(`Error de conexión: ${error}`);
    }
}

// ============== CARGA DE DATOS ==============

interface Pet {
    id: number;
    nombre: string;
    especie: string;
    raza: string;
    edad: number;
    owner_id: number;
    historial_medico?: string;
    owner_name?: string;
    owner_phone?: string;
}

let availablePets: Pet[] = [];

function updatePetDetails() {
    const select = document.getElementById('apt-pet') as HTMLSelectElement;
    const detailsContainer = document.getElementById('pet-details-info');
    
    if (!select || !detailsContainer) return;
    
    const petId = parseInt(select.value);
    const pet = availablePets.find(p => p.id === petId);
    
    if (pet) {
        // Calcular total de mascotas de este dueño
        const ownerPetsCount = availablePets.filter(p => p.owner_id === pet.owner_id).length;

        detailsContainer.innerHTML = `
            <div class="mt-4 p-4 bg-white/5 rounded-xl border border-white/10 animate-fadeIn">
                <h4 class="text-blue-400 font-bold mb-2 flex items-center gap-2">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                    Detalles de la Mascota
                </h4>
                <div class="grid grid-cols-2 gap-y-2 text-sm text-slate-300">
                    <div><span class="text-slate-500">Dueño:</span> ${pet.owner_name || 'N/A'}</div>
                    <div><span class="text-slate-500">Teléfono:</span> ${pet.owner_phone || 'N/A'}</div>
                    <div><span class="text-slate-500">Especie:</span> ${pet.especie}</div>
                    <div><span class="text-slate-500">Raza:</span> ${pet.raza || 'Mestizo'}</div>
                    <div class="col-span-2 text-right text-xs text-blue-300/80 border-t border-white/5 pt-2 mt-1">Este dueño tiene ${ownerPetsCount} mascota${ownerPetsCount !== 1 ? 's' : ''} registrada${ownerPetsCount !== 1 ? 's' : ''}</div>
                    ${pet.historial_medico ? `<div class="col-span-2 mt-2 pt-2 border-t border-white/10"><span class="text-slate-500 block mb-1">Historial Reciente:</span><p class="italic text-xs">${pet.historial_medico.substring(0, 100)}...</p></div>` : ''}
                </div>
            </div>
        `;
        detailsContainer.classList.remove('hidden');
    } else {
        detailsContainer.innerHTML = '';
        detailsContainer.classList.add('hidden');
    }
}

function showPetDetails(id: number) {
    const pet = availablePets.find(p => p.id === id);
    if (!pet) return;

    const modalHtml = `
        <div id="pet-details-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div class="glass-card w-full max-w-2xl p-0 rounded-3xl relative overflow-hidden flex flex-col max-h-[90vh]">
                <!-- Header con Gradiente -->
                <div class="bg-gradient-to-r from-blue-600 to-purple-600 p-8 text-center relative">
                    <button onclick="closeModal('pet-details-modal')" class="absolute top-4 right-4 p-2 rounded-full bg-black/20 hover:bg-black/40 text-white transition-colors">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    </button>
                    
                    <div class="w-24 h-24 mx-auto bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-5xl mb-4 shadow-xl border-4 border-white/10">
                        ${getPetIcon(pet.especie)}
                    </div>
                    <h2 class="text-3xl font-bold text-white mb-1">${pet.nombre}</h2>
                    <p class="text-white/80 font-medium">${pet.especie} • ${pet.raza || 'Raza desconocida'}</p>
                </div>

                <!-- Contenido Scrollable -->
                <div class="p-8 overflow-y-auto space-y-8">
                    
                    <!-- Grid de Información Principal -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div class="glass-strong p-4 rounded-2xl border-l-4 border-blue-500">
                            <h3 class="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Ficha Técnica</h3>
                            <div class="space-y-2">
                                <div class="flex justify-between border-b border-white/5 pb-2">
                                    <span class="text-slate-300">Edad</span>
                                    <span class="font-semibold text-white">${pet.edad ? pet.edad + ' años' : 'Desconocida'}</span>
                                </div>
                                <div class="flex justify-between border-b border-white/5 pb-2">
                                    <span class="text-slate-300">ID Sistema</span>
                                    <span class="font-semibold text-white">#${pet.id}</span>
                                </div>
                                <div class="flex justify-between pt-1">
                                    <span class="text-slate-300">Especie</span>
                                    <span class="font-semibold text-white capitalize">${pet.especie}</span>
                                </div>
                            </div>
                        </div>

                        <div class="glass-strong p-4 rounded-2xl border-l-4 border-purple-500">
                            <h3 class="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Propietario</h3>
                            <div class="space-y-2">
                                <div class="flex justify-between border-b border-white/5 pb-2">
                                    <span class="text-slate-300">Nombre</span>
                                    <span class="font-semibold text-white">${pet.owner_name || 'No registrado'}</span>
                                </div>
                                <div class="flex justify-between border-b border-white/5 pb-2">
                                    <span class="text-slate-300">Teléfono</span>
                                    <span class="font-semibold text-white">${pet.owner_phone || 'Sin número'}</span>
                                </div>
                                <div class="flex justify-between pt-1">
                                    <span class="text-slate-300">ID Cliente</span>
                                    <span class="font-semibold text-white">${pet.user_id != null ? '#' + pet.user_id : 'No registrado'}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Historial Médico -->
                    <div>
                        <h3 class="text-lg font-bold text-white mb-4 flex items-center gap-2">
                            <svg class="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                            </svg>
                            Historial Médico
                        </h3>
                        <div class="glass-strong rounded-2xl p-6 min-h-[100px] text-slate-300 leading-relaxed whitespace-pre-line">
                            ${pet.historial_medico || '<span class="italic text-slate-500">Sin historial médico registrado.</span>'}
                        </div>
                    </div>

                </div>
                
                <!-- Footer acciones -->
                <div class="p-6 border-t border-white/10 flex justify-end gap-3 bg-black/20">
                    <button onclick="closeModal('pet-details-modal')" class="px-6 py-2 rounded-xl font-semibold text-slate-300 hover:bg-white/10 transition-all">
                        Cerrar
                    </button>
                    <button onclick="closeModal('pet-details-modal'); editPet(${pet.id})" class="btn-primary px-6 py-2 rounded-xl font-semibold hover:shadow-lg transition-all flex items-center gap-2">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path>
                        </svg>
                        Editar Informacion
                    </button>
                </div>
            </div>
        </div>
    `;

    const container = document.getElementById('modals-container');
    if (container) container.innerHTML = modalHtml;
}

async function loadPets() {
    console.log('Loading pets...');
    const container = document.getElementById('pets-container');
    if (!container) return;
    
    // Mostrar loading
    container.innerHTML = '<div class="col-span-full text-center py-8 text-slate-300">Cargando mascotas...</div>';
    
    try {
        const response = await apiFetch(`${API_URL}/mascotas`);
        
        if (!response.ok) {
            throw new Error('Error al cargar mascotas');
        }
        
        const pets: Pet[] = await response.json();
        availablePets = pets; // Actualizar cache global
        
        // Update total counter
        const totalBadge = document.getElementById('total-pets-badge');
        if (totalBadge) {
            totalBadge.textContent = pets.length.toString();
            totalBadge.classList.remove('hidden');
        }

        if (pets.length === 0) {
            container.innerHTML = `
                <div class="col-span-full text-center py-12">
                    <div class="mb-4">
                        <svg class="w-16 h-16 mx-auto text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                    </div>
                    <p class="text-slate-300 text-lg mb-4">No hay mascotas registradas</p>
                    ${currentUser?.role === 'cliente' ? 
                        `<button onclick="showAddPetModal()" class="btn-primary px-6 py-2 rounded-xl">Agregar mi primera mascota</button>` 
                        : ''}
                </div>
            `;
            return;
        }
        
        container.innerHTML = pets.map(pet => `
            <div class="glass-card rounded-2xl p-6 relative group hover:shadow-2xl transition-all cursor-pointer hover:scale-[1.02]" onclick="showPetDetails(${pet.id})">
                <div class="absolute top-4 right-4 flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity z-10" onclick="event.stopPropagation()">
                    <button onclick="editPet(${pet.id})" class="p-2 bg-blue-500/20 text-blue-400 rounded-lg hover:bg-blue-500/40" title="Editar">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                        </svg>
                    </button>
                    <button onclick="deletePet(${pet.id})" class="p-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/40" title="Eliminar">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                        </svg>
                    </button>
                </div>
                
                <div class="flex items-center space-x-4 mb-4">
                    <div class="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl shadow-lg">
                        ${getPetIcon(pet.especie)}
                    </div>
                    <div>
                        <h3 class="text-xl font-bold text-white group-hover:text-blue-400 transition-colors">${pet.nombre}</h3>
                        <p class="text-slate-300 text-sm capitalize">${pet.especie} • ${pet.raza || 'Mestizo'}</p>
                    </div>
                </div>
                
                <div class="space-y-2 text-sm text-slate-300">
                    <div class="flex justify-between border-b border-white/5 pb-1">
                        <span>Edad:</span>
                        <span class="font-semibold text-white">${pet.edad || 'Desconocida'} años</span>
                    </div>
                    <div class="flex justify-between">
                        <span>Propietario:</span>
                        <span class="font-semibold text-white truncate max-w-[120px]">${pet.owner_name || 'Desconocido'}</span>
                    </div>
                </div>

                <div class="mt-4 pt-3 border-t border-white/5 flex justify-center text-blue-400/80 text-xs font-medium uppercase tracking-widest group-hover:text-blue-400 transition-colors">
                    Ver Expediente Completo →
                </div>
            </div>
        `).join('');
        
    } catch (error: any) {
        if (error?.message === 'Sesión expirada') return;
        console.error('Error loading pets:', error);
        container.innerHTML = `
            <div class="col-span-full text-center py-8">
                <p class="text-red-400 mb-2">Error al cargar las mascotas</p>
                <button onclick="loadPets()" class="btn-glass px-4 py-2 rounded-lg text-sm">Reintentar</button>
            </div>
        `;
    }
}

function getPetIcon(especie: string): string {
    const s = especie.toLowerCase();
    if (s.includes('perro') || s.includes('dog')) return '🐶';
    if (s.includes('gato') || s.includes('cat')) return '🐱';
    if (s.includes('ave') || s.includes('pájaro')) return '🐦';
    if (s.includes('conejo')) return '🐰';
    return '🐾';
}

// ============== GESTIÓN DE MASCOTAS (CRUD) ==============

function highlightErrorField(fieldId: string, show: boolean) {
    const field = document.getElementById(fieldId);
    if (field) {
        if (show) field.classList.add('border-red-500', 'ring-1', 'ring-red-500');
        else field.classList.remove('border-red-500', 'ring-1', 'ring-red-500');
    }
}

function showAddPetModal() {
    // Si es doctor, mostrar selector de cliente
    const clientSelector = currentUser?.role === 'doctor' ? `
        <div>
            <label class="block text-slate-300 text-sm font-medium mb-1">Propietario (Cliente)</label>
            <select id="pet-client-id" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 [&>option]:text-black">
                <option value="">-- Sin asignar --</option>
                ${allClients.map(c => `<option value="${c.id}">${c.full_name || c.email}</option>`).join('')}
            </select>
        </div>
    ` : '';

    const modalHtml = `
        <div id="pet-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div class="glass-card w-full max-w-md p-8 rounded-3xl relative max-h-[90vh] overflow-y-auto">
                <button onclick="closeModal('pet-modal')" class="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 transition-colors">
                    <svg class="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                    </svg>
                </button>
                
                <h2 class="text-3xl font-bold text-white mb-6">Nueva Mascota 🐾</h2>
                
                <form onsubmit="event.preventDefault(); savePet()" class="space-y-4">
                    <input type="hidden" id="pet-id">
                    
                    ${clientSelector}

                    <div>
                        <label class="block text-slate-300 text-sm font-medium mb-1">Nombre</label>
                        <input type="text" id="pet-name" required class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all" placeholder="Ej: Max">
                    </div>
                    
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block text-slate-300 text-sm font-medium mb-1">Especie</label>
                            <select id="pet-species" required class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 [&>option]:text-black">
                                <option value="Perro">Perro</option>
                                <option value="Gato">Gato</option>
                                <option value="Ave">Ave</option>
                                <option value="Conejo">Conejo</option>
                                <option value="Otro">Otro</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-slate-300 text-sm font-medium mb-1">Edad (años)</label>
                            <input type="number" id="pet-age" min="0" max="50" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ej: 3">
                        </div>
                    </div>
                    
                    <div>
                        <label class="block text-slate-300 text-sm font-medium mb-1">Raza</label>
                        <input type="text" id="pet-breed" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ej: Labrador">
                    </div>

                    <div>
                        <label class="block text-slate-300 text-sm font-medium mb-1">Historial Médico (Opcional)</label>
                        <textarea id="pet-history" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 h-24" placeholder="Notas sobre salud, vacunas, tratamientos..."></textarea>
                    </div>
                    
                    <button type="submit" class="w-full btn-primary py-4 rounded-xl font-bold text-lg mt-4 shadow-lg shadow-blue-500/30">
                        Guardar Mascota
                    </button>
                </form>
            </div>
        </div>
    `;
    
    const container = document.getElementById('modals-container');
    if (container) container.innerHTML = modalHtml;
}

function closeModal(modalId: string) {
    const modal = document.getElementById(modalId);
    if (modal) modal.remove();
}

async function savePet() {
    const idEl = document.getElementById('pet-id') as HTMLInputElement;
    const nameEl = document.getElementById('pet-name') as HTMLInputElement;
    const speciesEl = document.getElementById('pet-species') as HTMLSelectElement;
    const breedEl = document.getElementById('pet-breed') as HTMLInputElement;
    const ageEl = document.getElementById('pet-age') as HTMLInputElement;
    const historyEl = document.getElementById('pet-history') as HTMLTextAreaElement;
    
    if (!nameEl || !speciesEl) return;
    
    const petData: any = {
        nombre: nameEl.value,
        especie: speciesEl.value,
        raza: breedEl.value || null,
        edad: ageEl.value ? parseInt(ageEl.value) : null,
        historial_medico: historyEl.value || null
    };
    
    const id = idEl ? idEl.value : '';
    const method = id ? 'PUT' : 'POST';
    // Si es doctor creando una mascota nueva, incluir client_id como query param
    let url = id ? `${API_URL}/mascotas/${id}` : `${API_URL}/mascotas`;
    if (!id && currentUser?.role === 'doctor') {
        const clientIdEl = document.getElementById('pet-client-id') as HTMLSelectElement;
        const clientId = clientIdEl?.value;
        if (clientId) url += `?client_id=${clientId}`;
    }
    
    try {
        const response = await apiFetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(petData)
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Error al guardar');
        }
        
        closeModal('pet-modal');
        showNotification(id ? 'Mascota actualizada exitosamente ✅' : 'Mascota registrada exitosamente ✅');
        loadPets();
        
    } catch (error: any) {
        if (error?.message === 'Sesión expirada') return;
        console.error('Error saving pet:', error);
        alert('Error al guardar la mascota: ' + (error?.message || error));
    }
}

async function editPet(id: number) {
    // Buscar en la caché local primero (evita llamar a GET /mascotas/{id} que no existe)
    const pet = availablePets.find(p => p.id === id);
    if (!pet) {
        alert('No se encontraron los datos de la mascota. Recarga la página e intenta de nuevo.');
        return;
    }

    showAddPetModal();
    
    // Pequeño timeout para que el DOM del modal esté listo
    setTimeout(() => {
        const idEl = document.getElementById('pet-id') as HTMLInputElement;
        const nameEl = document.getElementById('pet-name') as HTMLInputElement;
        const speciesEl = document.getElementById('pet-species') as HTMLSelectElement;
        const breedEl = document.getElementById('pet-breed') as HTMLInputElement;
        const ageEl = document.getElementById('pet-age') as HTMLInputElement;
        const historyEl = document.getElementById('pet-history') as HTMLTextAreaElement;
        const titleEl = document.querySelector('#pet-modal h2');
        const clientIdEl = document.getElementById('pet-client-id') as HTMLSelectElement;

        if (idEl) idEl.value = pet.id.toString();
        if (nameEl) nameEl.value = pet.nombre;
        if (speciesEl) speciesEl.value = pet.especie;
        if (breedEl) breedEl.value = pet.raza || '';
        if (ageEl) ageEl.value = pet.edad ? pet.edad.toString() : '';
        if (historyEl) historyEl.value = pet.historial_medico || '';
        if (clientIdEl && pet.user_id) clientIdEl.value = pet.user_id.toString();
        if (titleEl) titleEl.textContent = 'Editar Mascota ✏️';
    }, 30);
}

async function deletePet(id: number) {
    if (!confirm('¿Estás seguro de que deseas eliminar esta mascota?')) return;
    
    try {
        const response = await apiFetch(`${API_URL}/mascotas/${id}`, { method: 'DELETE' });
        
        if (!response.ok) throw new Error('Error al eliminar');
        
        showNotification('Mascota eliminada');
        loadPets();
        
    } catch (error: any) {
        if (error?.message === 'Sesión expirada') return;
        console.error('Error deleting pet:', error);
        alert('No se pudo eliminar la mascota');
    }
}

async function loadAppointments() {
    console.log('Loading appointments...');
    const container = document.getElementById('appointments-container');
    if (!container) return;
    
    container.innerHTML = '<div class="text-center py-8 text-slate-300">Cargando citas...</div>';
    
    try {
        const response = await apiFetch(`${API_URL}/citas`);
        
        if (!response.ok) throw new Error('Error al cargar citas');
        
        const appointments: Appointment[] = await response.json();
        
        if (appointments.length === 0) {
            container.innerHTML = `
                <div class="text-center py-12 glass-strong rounded-2xl">
                    <div class="mb-4">
                        <svg class="w-16 h-16 mx-auto text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                        </svg>
                    </div>
                    <p class="text-slate-300 text-lg mb-4">No tienes citas programadas</p>
                    <button onclick="showAddAppointmentModal()" class="btn-primary px-6 py-2 rounded-xl">Agendar Cita</button>
                </div>
            `;
            return;
        }
        
        container.innerHTML = appointments.map(apt => {
            const statusColors: any = {
                'pendiente': 'bg-yellow-500/20 text-yellow-400',
                'confirmada': 'bg-blue-500/20 text-blue-400',
                'completada': 'bg-green-500/20 text-green-400',
                'cancelada': 'bg-red-500/20 text-red-400'
            };
            
            const statusClass = statusColors[apt.estado.toLowerCase()] || statusColors['pendiente'];
            
            return `
                <div class="glass-strong p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-l-4 ${getStatusBorderColor(apt.estado)}">
                    <div class="flex items-center space-x-4">
                        <div class="w-16 h-16 rounded-xl bg-white/5 flex flex-col items-center justify-center border border-white/10">
                            <span class="text-xs text-slate-400 uppercase">${getMonthName(apt.fecha)}</span>
                            <span class="text-2xl font-bold text-white">${getDateDay(apt.fecha)}</span>
                        </div>
                        
                        <div>
                            <div class="flex items-center gap-2 mb-1">
                                <h3 class="text-lg font-bold text-white">${apt.motivo}</h3>
                                <span class="text-xs px-2 py-1 rounded-full ${statusClass} uppercase font-bold tracking-wider">${apt.estado}</span>
                            </div>
                            <p class="text-slate-300 text-sm mb-1">
                                <span class="text-blue-400 font-semibold">${apt.pet_nombre || 'Mascota'}</span> • ${apt.hora} hrs
                            </p>
                            ${apt.user_email ? `<p class="text-xs text-slate-500">Cliente: ${apt.user_email}</p>` : ''}
                        </div>
                    </div>
                    
                    <div class="flex items-center gap-3 w-full md:w-auto">
                        ${apt.estado === 'pendiente' || apt.estado === 'confirmada' ? `
                            <button onclick="cancelAppointment(${apt.id})" class="btn-glass px-4 py-2 rounded-lg text-sm hover:bg-red-500/20 text-red-300 w-full md:w-auto">
                                Cancelar
                            </button>
                        ` : ''}
                        ${currentUser?.role === 'doctor' && apt.estado !== 'completada' ? `
                            <button onclick="updateAppointmentStatus(${apt.id}, 'completada')" class="btn-primary px-4 py-2 rounded-lg text-sm w-full md:w-auto">
                                Completar
                            </button>
                        ` : ''}
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (error: any) {
        if (error?.message === 'Sesión expirada') return;
        console.error('Error loading appointments:', error);
        container.innerHTML = '<p class="text-red-400 text-center">Error al cargar citas</p>';
    }
}

function getStatusBorderColor(status: string) {
    switch(status.toLowerCase()) {
        case 'pendiente': return 'border-yellow-500';
        case 'confirmada': return 'border-blue-500';
        case 'completada': return 'border-green-500';
        case 'cancelada': return 'border-red-500';
        default: return 'border-slate-500';
    }
}

function getMonthName(dateStr: string) {
    const months = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
    return months[new Date(dateStr).getMonth()];
}

function getDateDay(dateStr: string) {
    return new Date(dateStr).getDate() + 1; // Fix timezone offset simply
}

// ============== GESTIÓN DE CITAS ==============

interface Appointment {
    id: number;
    pet_id: number;
    user_id: number;
    fecha: string;
    hora: string;
    motivo: string;
    estado: string;
    pet_nombre?: string;
    user_email?: string;
}

async function showAddAppointmentModal() {
    // Primero cargar mascotas para el select
    let petsOptions = '<option value="">Selecciona una mascota</option>';
    availablePets = []; // Reset global pets
    
    try {
        const response = await fetch(`${API_URL}/mascotas`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (response.ok) {
            const pets: Pet[] = await response.json();
            availablePets = pets; // Store for details view
            petsOptions += pets.map(p => `<option value="${p.id}">${p.nombre} (${p.especie}) - Dueño: ${p.owner_name || 'Yo'}</option>`).join('');
        }
    } catch (e) { console.error(e); }

    const modalHtml = `
        <div id="appointment-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div class="glass-card w-full max-w-md p-8 rounded-3xl relative overflow-y-auto max-h-[90vh]">
                <button onclick="closeModal('appointment-modal')" class="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 transition-colors">
                    <svg class="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                    </svg>
                </button>
                
                <h2 class="text-3xl font-bold text-white mb-6">Agendar Cita 📅</h2>
                
                <form onsubmit="event.preventDefault(); saveAppointment()" class="space-y-4">
                    <div>
                        <label class="block text-slate-300 text-sm font-medium mb-1">Mascota</label>
                        <select id="apt-pet" required onchange="updatePetDetails()" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 [&>option]:text-black">
                            ${petsOptions}
                        </select>
                        <!-- Área de detalles dinámica -->
                        <div id="pet-details-info" class="hidden transition-all duration-300"></div>
                    </div>
                    
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block text-slate-300 text-sm font-medium mb-1">Fecha</label>
                            <input type="date" id="apt-date" required class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 date-input">
                        </div>
                        <div>
                            <label class="block text-slate-300 text-sm font-medium mb-1">Hora</label>
                            <input type="time" id="apt-time" required class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 time-input">
                        </div>
                    </div>
                    
                    <div>
                        <label class="block text-slate-300 text-sm font-medium mb-1">Motivo</label>
                        <select id="apt-reason" required class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 [&>option]:text-black">
                            <option value="Consulta General">Consulta General</option>
                            <option value="Vacunación">Vacunación</option>
                            <option value="Desparasitación">Desparasitación</option>
                            <option value="Cirugía">Cirugía</option>
                            <option value="Estética">Estética</option>
                            <option value="Urgencia">Urgencia 🚨</option>
                        </select>
                    </div>

                    <div>
                        <label class="block text-slate-300 text-sm font-medium mb-1">Notas Adicionales</label>
                        <textarea id="apt-notes" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 h-20"></textarea>
                    </div>
                    
                    <button type="submit" class="w-full btn-primary py-4 rounded-xl font-bold text-lg mt-4 shadow-lg shadow-blue-500/30">
                        Confirmar Cita
                    </button>
                </form>
            </div>
        </div>
    `;
    
    const container = document.getElementById('modals-container');
    if (container) container.innerHTML = modalHtml;

    // Set min date to today
    const dateInput = document.getElementById('apt-date') as HTMLInputElement;
    if (dateInput) {
        dateInput.min = new Date().toISOString().split('T')[0];
    }
}

async function saveAppointment() {
    const petIdEl = document.getElementById('apt-pet') as HTMLSelectElement;
    const dateEl = document.getElementById('apt-date') as HTMLInputElement;
    const timeEl = document.getElementById('apt-time') as HTMLInputElement;
    const reasonEl = document.getElementById('apt-reason') as HTMLSelectElement;
    const notesEl = document.getElementById('apt-notes') as HTMLTextAreaElement;
    
    if (!petIdEl || !dateEl || !timeEl || !reasonEl) return;
    
    const appointmentData = {
        pet_id: parseInt(petIdEl.value),
        fecha: dateEl.value,
        hora: timeEl.value,
        motivo: reasonEl.value,
        notas: notesEl.value || null
    };
    
    try {
        const response = await fetch(`${API_URL}/citas`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(appointmentData)
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Error al agendar cita');
        }
        
        closeModal('appointment-modal');
        showNotification('Cita agendada exitosamente');
        loadAppointments();
        
    } catch (error) {
        console.error('Error saving appointment:', error);
        alert('Error: ' + error);
    }
}

async function cancelAppointment(id: number) {
    if (!confirm('¿Estás seguro de que deseas cancelar esta cita?')) return;
    
    try {
        const response = await fetch(`${API_URL}/citas/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (!response.ok) throw new Error('Error al cancelar');
        
        showNotification('Cita cancelada');
        loadAppointments();
        
    } catch (error) {
        console.error('Error cancelling appointment:', error);
        alert('No se pudo cancelar la cita');
    }
}

async function updateAppointmentStatus(id: number, status: string) {
    try {
        const response = await fetch(`${API_URL}/citas/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ estado: status })
        });
        
        if (!response.ok) throw new Error('Error al actualizar estado');
        
        showNotification(`Cita marcada como ${status}`);
        loadAppointments();
        
    } catch (error) {
        console.error('Error updating status:', error);
        alert('No se pudo actualizar la cita');
    }
}

// ============== GESTIÓN DE PRODUCTOS (CRUD) ==============

interface Product {
    id: number;
    nombre: string;
    descripcion: string;
    precio: number;
    stock: number;
    imagen_url: string;
}

async function loadProducts() {
    console.log('Loading products...');
    const container = document.getElementById('products-container');
    if (!container) return;
    
    container.innerHTML = '<div class="col-span-full text-center py-8 text-slate-300">Cargando productos...</div>';
    
    try {
        const response = await apiFetch(`${API_URL}/productos`);
        
        if (!response.ok) {
            throw new Error('Error al cargar productos');
        }
        
        const products: Product[] = await response.json();
        
        if (products.length === 0) {
            container.innerHTML = `
                <div class="col-span-full text-center py-12 glass-strong rounded-2xl">
                    <div class="mb-4">
                        <svg class="w-16 h-16 mx-auto text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"></path>
                        </svg>
                    </div>
                    <p class="text-slate-300 text-lg mb-4">No hay productos disponibles</p>
                    ${currentUser?.role === 'doctor' ? 
                        `<button onclick="showAddProductModal()" class="btn-primary px-6 py-2 rounded-xl">Agregar mi primer producto</button>` 
                        : ''}
                </div>
            `;
            return;
        }
        
        container.innerHTML = products.map(product => `
            <div class="glass-card rounded-2xl p-6 relative group hover:shadow-2xl transition-all flex flex-col h-full">
                <!-- Imagen / Placeholder -->
                <div class="w-full h-48 rounded-xl bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center mb-4 overflow-hidden relative">
                    ${product.imagen_url ? 
                        `<img src="${product.imagen_url}" alt="${product.nombre}" class="w-full h-full object-cover" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
                         <div class="w-full h-full items-center justify-center hidden absolute inset-0">
                             <svg class="w-16 h-16 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                             </svg>
                         </div>` : 
                        `<div class="w-full h-full flex items-center justify-center">
                             <svg class="w-16 h-16 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                             </svg>
                         </div>`
                    }
                    
                    ${product.stock < 5 && product.stock > 0 ? 
                        `<span class="absolute top-2 right-2 bg-yellow-500 text-black text-xs font-bold px-2 py-1 rounded-lg shadow-lg">¡Últimas unidades!</span>` : ''}
                    
                    ${product.stock === 0 ? 
                        `<span class="absolute top-2 right-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-lg shadow-lg">Agotado</span>` : ''}
                </div>
                
                <h3 class="text-xl font-bold text-white mb-2 leading-tight">${product.nombre}</h3>
                <p class="text-slate-300 text-sm mb-4 flex-grow line-clamp-3">${product.descripcion || 'Sin descripción'}</p>
                
                <div class="mt-auto">
                    <div class="flex items-center justify-between mb-4 pb-4 border-b border-white/5">
                        <span class="text-2xl font-bold text-blue-400">$${product.precio.toFixed(2)}</span>
                        <span class="text-sm text-slate-400">Stock: ${product.stock}</span>
                    </div>
                    
                    ${currentUser?.role === 'cliente' ? `
                        <button onclick="addToCart('producto', ${JSON.stringify(product).replace(/"/g, '&quot;')})"
                                class="w-full btn-primary py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 ${product.stock <= 0 ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'}"
                                ${product.stock <= 0 ? 'disabled' : ''}>
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"></path>
                            </svg>
                            ${product.stock > 0 ? 'Agregar al Carrito' : 'Sin Stock'}
                        </button>
                    ` : `
                        <div class="grid grid-cols-2 gap-3">
                            <button onclick="editProduct(${product.id})" 
                                    class="bg-blue-500/20 text-blue-400 py-2 rounded-xl font-medium hover:bg-blue-500/30 transition-all">
                                ✏️ Editar
                            </button>
                            <button onclick="deleteProduct(${product.id})" 
                                    class="bg-red-500/20 text-red-400 py-2 rounded-xl font-medium hover:bg-red-500/30 transition-all">
                                🗑️ Eliminar
                            </button>
                        </div>
                    `}
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Error loading products:', error);
        container.innerHTML = `
            <div class="col-span-full text-center py-8">
                <p class="text-red-400 mb-2">Error al cargar productos</p>
                <button onclick="loadProducts()" class="text-sm underline">Reintentar</button>
            </div>
        `;
    }
}

function showAddProductModal() {
    const modalHtml = `
        <div id="product-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div class="glass-card w-full max-w-md p-8 rounded-3xl relative max-h-[90vh] overflow-y-auto">
                <button onclick="closeModal('product-modal')" class="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 transition-colors">
                    <svg class="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                    </svg>
                </button>
                
                <h2 class="text-3xl font-bold text-white mb-6" id="modal-product-title">Nuevo Producto 📦</h2>
                
                <form onsubmit="event.preventDefault(); saveProduct()" class="space-y-4">
                    <input type="hidden" id="prod-id">
                    
                    <div>
                        <label class="block text-slate-300 text-sm font-medium mb-1">Nombre</label>
                        <input type="text" id="prod-name" required class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ej: Alimento Premium">
                    </div>
                    
                    <div>
                        <label class="block text-slate-300 text-sm font-medium mb-1">Descripción</label>
                        <textarea id="prod-desc" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 h-24" placeholder="Detalles del producto..."></textarea>
                    </div>

                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block text-slate-300 text-sm font-medium mb-1">Precio ($)</label>
                            <input type="number" id="prod-price" required step="0.01" min="0" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="0.00">
                        </div>
                        <div>
                            <label class="block text-slate-300 text-sm font-medium mb-1">Stock</label>
                            <input type="number" id="prod-stock" required min="0" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="0">
                        </div>
                    </div>
                    
                    <div>
                        <label class="block text-slate-300 text-sm font-medium mb-1">URL Imagen (Opcional)</label>
                        <input type="url" id="prod-img" class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="https://...">
                    </div>
                    
                    <button type="submit" class="w-full btn-primary py-4 rounded-xl font-bold text-lg mt-4 shadow-lg shadow-blue-500/30">
                        Guardar Producto
                    </button>
                </form>
            </div>
        </div>
    `;
    
    const container = document.getElementById('modals-container');
    if (container) container.innerHTML = modalHtml;
}

async function saveProduct() {
    const idEl = document.getElementById('prod-id') as HTMLInputElement;
    const nameEl = document.getElementById('prod-name') as HTMLInputElement;
    const descEl = document.getElementById('prod-desc') as HTMLTextAreaElement;
    const priceEl = document.getElementById('prod-price') as HTMLInputElement;
    const stockEl = document.getElementById('prod-stock') as HTMLInputElement;
    const imgEl = document.getElementById('prod-img') as HTMLInputElement;
    
    if (!nameEl || !priceEl || !stockEl) return;
    
    const productData = {
        nombre: nameEl.value,
        descripcion: descEl.value || null,
        precio: parseFloat(priceEl.value),
        stock: parseInt(stockEl.value),
        imagen_url: imgEl.value || null
    };
    
    const id = idEl.value;
    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API_URL}/productos/${id}` : `${API_URL}/productos`;
    
    try {
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(productData)
        });
        
        if (!response.ok) throw new Error('Error al guardar producto');
        
        closeModal('product-modal');
        showNotification(id ? 'Producto actualizado' : 'Producto creado');
        loadProducts();
        
    } catch (error) {
        console.error('Error saving product:', error);
        alert('Error al guardar');
    }
}

async function editProduct(id: number) {
    try {
        const response = await fetch(`${API_URL}/productos/${id}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (!response.ok) throw new Error('Error al cargar datos');
        
        const product: Product = await response.json();
        
        showAddProductModal();
        
        const idEl = document.getElementById('prod-id') as HTMLInputElement;
        const nameEl = document.getElementById('prod-name') as HTMLInputElement;
        const descEl = document.getElementById('prod-desc') as HTMLTextAreaElement;
        const priceEl = document.getElementById('prod-price') as HTMLInputElement;
        const stockEl = document.getElementById('prod-stock') as HTMLInputElement;
        const imgEl = document.getElementById('prod-img') as HTMLInputElement;
        const titleEl = document.getElementById('modal-product-title');
        
        if (idEl) idEl.value = product.id.toString();
        if (nameEl) nameEl.value = product.nombre;
        if (descEl) descEl.value = product.descripcion || '';
        if (priceEl) priceEl.value = product.precio.toString();
        if (stockEl) stockEl.value = product.stock.toString();
        if (imgEl) imgEl.value = product.imagen_url || '';
        if (titleEl) titleEl.textContent = 'Editar Producto ✏️';
        
    } catch (error) {
        console.error('Error editing product:', error);
        alert('Error al cargar producto');
    }
}

async function deleteProduct(id: number) {
    if (!confirm('¿Eliminar este producto? Esta acción no se puede deshacer.')) return;
    
    try {
        const response = await fetch(`${API_URL}/productos/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (!response.ok) throw new Error('Error al eliminar');
        
        showNotification('Producto eliminado');
        loadProducts();
        
    } catch (error) {
        console.error('Error deleting product:', error);
        alert('Error al eliminar');
    }
}

interface Service {
    id: number;
    nombre: string;
    descripcion: string | null;
    precio: number;
    duracion_minutos: number;
    activo: boolean;
}

async function loadServices() {
    try {
        const response = await apiFetch(`${API_URL}/servicios`);
        
        if (!response.ok) throw new Error('Error al cargar servicios');
        
        const services: Service[] = await response.json();
        const container = document.getElementById('services-container');
        if (!container) return;
        
        // Show add button if admin
        const btnAdd = document.getElementById('btn-add-service');
        if (btnAdd) {
            if (currentUser?.role === 'doctor') {
                btnAdd.classList.remove('hidden');
            } else {
                btnAdd.classList.add('hidden');
            }
        }
        
        if (services.length === 0) {
            container.innerHTML = `
                <div class="col-span-full text-center py-12">
                    <div class="bg-white/5 rounded-3xl p-8 max-w-md mx-auto">
                        <p class="text-xl text-slate-300">No hay servicios disponibles.</p>
                        ${currentUser?.role === 'doctor' ? '<p class="text-sm text-slate-400 mt-2">Agrega nuevos servicios para comenzar.</p>' : ''}
                    </div>
                </div>
            `;
            return;
        }
        
        container.innerHTML = services.map(srv => `
            <div class="glass-card p-6 rounded-2xl group hover:bg-white/10 transition-all duration-300">
                <div class="flex justify-between items-start mb-4">
                    <div class="bg-blue-500/20 p-3 rounded-xl">
                        <svg class="w-8 h-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path>
                        </svg>
                    </div>
                    ${currentUser?.role === 'doctor' ? `
                    <div class="flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onclick="editService(${srv.id})" class="p-2 hover:bg-white/10 rounded-lg text-blue-400 transition-colors">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                            </svg>
                        </button>
                        <button onclick="deleteService(${srv.id})" class="p-2 hover:bg-white/10 rounded-lg text-red-400 transition-colors">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                            </svg>
                        </button>
                    </div>
                    ` : ''}
                </div>
                
                <h3 class="text-xl font-bold text-white mb-2">${srv.nombre}</h3>
                <p class="text-slate-300 text-sm mb-4 line-clamp-2">${srv.descripcion || 'Sin descripción'}</p>
                
                <div class="flex items-center space-x-4 mb-6 text-sm text-slate-400">
                    <div class="flex items-center">
                        <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                        ${srv.duracion_minutos} min
                    </div>
                </div>

                <div class="flex items-center justify-between mt-auto">
                    <span class="text-2xl font-bold text-blue-400">$${srv.precio}</span>
                    <button onclick="addToCart('servicio', {id: ${srv.id}, nombre: '${srv.nombre}', precio: ${srv.precio}})"
                            class="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl font-medium transition-all shadow-lg shadow-blue-600/20 active:scale-95 flex items-center gap-2">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
                        </svg>
                        Agregar
                    </button>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Error loading services:', error);
    }
}

async function showAddServiceModal() {
    const modalHtml = `
        <div id="service-modal" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
            <div class="bg-[#1e1e24] w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-white/10" onclick="event.stopPropagation()">
                <!-- Header -->
                <div class="px-6 py-4 border-b border-white/10 flex justify-between items-center bg-gradient-to-r from-blue-900/50 to-transparent">
                    <h3 class="text-xl font-bold text-white flex items-center gap-2">
                        <span id="modal-service-title">Nuevo Servicio ✨</span>
                    </h3>
                    <button onclick="closeModal('service-modal')" class="text-slate-400 hover:text-white transition-colors">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    </button>
                </div>
                
                <!-- Form -->
                <form onsubmit="event.preventDefault(); saveService()" class="p-6 space-y-4">
                    <input type="hidden" id="srv-id">
                    
                    <div>
                        <label class="block text-sm font-medium text-slate-300 mb-1">Nombre del Servicio *</label>
                        <input type="text" id="srv-name" required
                               class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                               placeholder="Ej: Consulta General">
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-slate-300 mb-1">Descripción</label>
                        <textarea id="srv-desc" rows="3"
                                  class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  placeholder="Detalle del servicio..."></textarea>
                    </div>

                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-slate-300 mb-1">Precio ($) *</label>
                            <input type="number" id="srv-price" required step="0.01" min="0"
                                   class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                   placeholder="0.00">
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-slate-300 mb-1">Duración (min) *</label>
                            <input type="number" id="srv-duration" required step="15" min="15"
                                   class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                   placeholder="30">
                        </div>
                    </div>
                    
                    <div class="flex items-center gap-3 py-2">
                        <input type="checkbox" id="srv-active" class="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500" checked>
                        <label for="srv-active" class="text-sm font-medium text-slate-300 select-none">Servicio Activo</label>
                    </div>

                    <button type="submit" class="w-full btn-primary py-4 rounded-xl font-bold text-lg mt-4 shadow-lg shadow-blue-500/30">
                        Guardar Servicio
                    </button>
                </form>
            </div>
        </div>
    `;

    const container = document.getElementById('modals-container');
    if (container) container.innerHTML = modalHtml;
}

async function saveService() {
    const idEl = document.getElementById('srv-id') as HTMLInputElement;
    const nameEl = document.getElementById('srv-name') as HTMLInputElement;
    const descEl = document.getElementById('srv-desc') as HTMLTextAreaElement;
    const priceEl = document.getElementById('srv-price') as HTMLInputElement;
    const durationEl = document.getElementById('srv-duration') as HTMLInputElement;
    const activeEl = document.getElementById('srv-active') as HTMLInputElement;

    if (!nameEl || !priceEl || !durationEl) return;

    const serviceData = {
        nombre: nameEl.value,
        descripcion: descEl.value || null,
        precio: parseFloat(priceEl.value),
        duracion_minutos: parseInt(durationEl.value),
        activo: activeEl.checked
    };

    const id = idEl.value;
    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API_URL}/servicios/${id}` : `${API_URL}/servicios`;

    try {
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(serviceData)
        });

        if (!response.ok) throw new Error('Error al guardar servicio');

        closeModal('service-modal');
        showNotification(id ? 'Servicio actualizado' : 'Servicio creado');
        loadServices();

    } catch (error) {
        console.error('Error saving service:', error);
        alert('Error al guardar');
    }
}

async function editService(id: number) {
    try {
        const response = await fetch(`${API_URL}/servicios`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (!response.ok) throw new Error('Error al cargar datos');
        
        const services: Service[] = await response.json();
        const service = services.find(s => s.id === id);
        if (!service) throw new Error('Servicio no encontrado');

        showAddServiceModal();

        const idEl = document.getElementById('srv-id') as HTMLInputElement;
        const nameEl = document.getElementById('srv-name') as HTMLInputElement;
        const descEl = document.getElementById('srv-desc') as HTMLTextAreaElement;
        const priceEl = document.getElementById('srv-price') as HTMLInputElement;
        const durationEl = document.getElementById('srv-duration') as HTMLInputElement;
        const activeEl = document.getElementById('srv-active') as HTMLInputElement;
        const titleEl = document.getElementById('modal-service-title');
        
        // Wait for modal to render
        setTimeout(() => {
            if (idEl) idEl.value = service.id.toString();
            if (nameEl) nameEl.value = service.nombre;
            if (descEl) descEl.value = service.descripcion || '';
            if (priceEl) priceEl.value = service.precio.toString();
            if (durationEl) durationEl.value = service.duracion_minutos.toString();
            if (activeEl) activeEl.checked = service.activo;
            if (titleEl) titleEl.textContent = 'Editar Servicio ✏️';
        }, 50);

    } catch (error) {
        console.error('Error editing service:', error);
        alert('Error al cargar servicio');
    }
}

async function deleteService(id: number) {
    if (!confirm('¿Eliminar este servicio? Esta acción no se puede deshacer.')) return;
    
    try {
        const response = await fetch(`${API_URL}/servicios/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) throw new Error('Error al eliminar');

        showNotification('Servicio eliminado');
        loadServices();

    } catch (error) {
        console.error('Error deleting service:', error);
        alert('Error al eliminar');
    }
}

// ============== INICIALIZACIÓN ==============

async function initApp() {
    // Verificar si hay sesión guardada
    const savedToken = localStorage.getItem('authToken');
    const savedUser = localStorage.getItem('currentUser');
    
    if (savedToken && savedUser) {
        authToken = savedToken;
        currentUser = JSON.parse(savedUser);
        // Validar que el token aún sea válido antes de mostrar el dashboard
        try {
            const testRes = await fetch(`${API_URL}/mascotas`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });
            if (testRes.status === 401) {
                // Token expirado/inválido — limpiar sesión
                localStorage.removeItem('authToken');
                localStorage.removeItem('currentUser');
                authToken = null;
                currentUser = null;
            } else {
                showDashboard();
            }
        } catch (e) {
            // Error de red: mostrar dashboard de todos modos
            showDashboard();
        }
    }
    
    // Event listeners para formularios
    const btnLogin = document.getElementById('btn-login');
    const btnRegister = document.getElementById('btn-register');
    const btnShowRegister = document.getElementById('btn-show-register');
    const btnShowLogin = document.getElementById('btn-show-login');
    const btnLogout = document.getElementById('btn-logout');
    const btnCheckout = document.getElementById('btn-checkout');
    const btnBackToShop = document.getElementById('btn-back-to-shop');
    const cartButton = document.getElementById('cart-button');
    const btnAddPet = document.getElementById('btn-add-pet');
    const btnAddAppointment = document.getElementById('btn-add-appointment');
    const btnAddProduct = document.getElementById('btn-add-product');
    const btnAddService = document.getElementById('btn-add-service');
    
    if (btnLogin) btnLogin.addEventListener('click', handleLogin);
    if (btnRegister) btnRegister.addEventListener('click', handleRegister);
    if (btnShowRegister) btnShowRegister.addEventListener('click', showRegisterForm);
    if (btnShowLogin) btnShowLogin.addEventListener('click', showLoginForm);
    if (btnLogout) btnLogout.addEventListener('click', handleLogout);
    if (btnCheckout) btnCheckout.addEventListener('click', checkout);
    if (btnBackToShop) btnBackToShop.addEventListener('click', () => showTab('tienda'));
    if (cartButton) cartButton.addEventListener('click', () => showTab('checkout'));
    
    if (btnAddPet) btnAddPet.addEventListener('click', () => showAddPetModal());
    if (btnAddAppointment) btnAddAppointment.addEventListener('click', () => showAddAppointmentModal());
    if (btnAddProduct) btnAddProduct.addEventListener('click', () => showAddProductModal());
    if (btnAddService) btnAddService.addEventListener('click', () => showAddServiceModal());

    // Event listeners para tabs
    ['mascotas', 'citas', 'tienda', 'servicios'].forEach(tab => {
        const button = document.getElementById(`tab-${tab}`);
        if (button) {
            button.addEventListener('click', () => showTab(tab));
        }
    });
    
    // Exponer funciones globales necesarias
    (window as any).handleLogin = handleLogin;
    (window as any).handleRegister = handleRegister;
    (window as any).handleLogout = handleLogout;
    (window as any).showLoginForm = showLoginForm;
    (window as any).showRegisterForm = showRegisterForm;
    (window as any).showTab = showTab;
    (window as any).addToCart = addToCart;
    (window as any).removeFromCart = removeFromCart;
    (window as any).updateCartQuantity = updateCartQuantity;
    (window as any).checkout = checkout;
    
    // Pets CRUD
    (window as any).showAddPetModal = showAddPetModal;
    (window as any).closeModal = closeModal;
    (window as any).savePet = savePet;
    (window as any).editPet = editPet;
    (window as any).deletePet = deletePet;
    (window as any).loadPets = loadPets;
    
    // Appointments CRUD
    (window as any).showAddAppointmentModal = showAddAppointmentModal;
    (window as any).saveAppointment = saveAppointment;
    (window as any).cancelAppointment = cancelAppointment;
    (window as any).updateAppointmentStatus = updateAppointmentStatus;
    (window as any).loadAppointments = loadAppointments;
    (window as any).updatePetDetails = updatePetDetails;
    (window as any).showPetDetails = showPetDetails;
    
    // Products CRUD
    (window as any).showAddProductModal = showAddProductModal;
    (window as any).saveProduct = saveProduct;
    (window as any).editProduct = editProduct;
    (window as any).deleteProduct = deleteProduct;
    (window as any).loadProducts = loadProducts;

    // Services CRUD
    (window as any).showAddServiceModal = showAddServiceModal;
    (window as any).saveService = saveService;
    (window as any).editService = editService;
    (window as any).deleteService = deleteService;
    (window as any).loadServices = loadServices;

    // Clients CRUD
    (window as any).showAddClientModal = showAddClientModal;
    (window as any).saveClient = saveClient;
    (window as any).editClient = editClient;
    (window as any).deleteClient = deleteClient;
    (window as any).loadDashboardStats = loadDashboardStats;
    (window as any).loadClients = loadClients;
    (window as any).filterClients = filterClients;
    (window as any).showClientPetsModal = showClientPetsModal;

    // Wire tab-clientes click listener
    const tabClientesBtn = document.getElementById('tab-clientes');
    if (tabClientesBtn) tabClientesBtn.addEventListener('click', () => showTab('clientes'));
}

// Compatible con scripts normales y módulos diferidos de Astro
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
