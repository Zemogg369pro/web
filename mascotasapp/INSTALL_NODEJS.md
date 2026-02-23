# 🚀 Guía Rápida de Instalación - VetGuard Astro

## Paso 1: Instalar Node.js

### Windows:
1. Ve a https://nodejs.org/
2. Descarga la versión **LTS** (Long Term Support)
3. Ejecuta el instalador (.msi)
4. **IMPORTANTE**: Durante la instalación, asegúrate de marcar la opción:
   - ✅ "Automatically install the necessary tools"
   - ✅ "Add to PATH"

5. Reinicia la terminal (PowerShell) después de la instalación

6. Verifica la instalación abriendo una nueva terminal y ejecutando:
```powershell
node --version
npm --version
```

Deberías ver algo como:
```
v20.11.0
10.2.4
```

## Paso 2: Instalar Dependencias

### Instalar paquetes de Astro:
```powershell
npm install
```

## Paso 3: Ejecutar el Proyecto

### Opción A: Ejecutar ambos servidores (recomendado)

**Terminal 1 - Backend (FastAPI):**
```powershell
python -m uvicorn app.main:app --reload
```
✅ Backend corriendo en: http://localhost:8000

**Terminal 2 - Frontend (Astro):**
```powershell
npm run dev
```
✅ Frontend corriendo en: http://localhost:3000

### Opción B: Solo usar el backend existente

Si prefieres seguir usando la versión HTML/JS original, solo mantén corriendo el backend:
```powershell
python -m uvicorn app.main:app --reload
```
Y abre: http://localhost:8000

## 🎯 Próximos Pasos

1. **Instala Node.js** siguiendo el Paso 1
2. **Ejecuta en esta terminal:**
   ```powershell
   npm install
   npm run dev
   ```
3. **En otra terminal**, mantén el backend corriendo:
   ```powershell
   python -m uvicorn app.main:app --reload
   ```

## ⚠️ Solución de Problemas

### "npm no se reconoce"
- Node.js no está instalado o no está en el PATH
- Solución: Reinstala Node.js y reinicia la terminal

### Puerto 3000 ocupado
- Cierra cualquier aplicación que use el puerto 3000
- O Astro te ofrecerá usar otro puerto automáticamente

### Errores de CORS
- Asegúrate de que el backend esté corriendo
- Verifica que el API_URL en `src/scripts/app.ts` sea correcto

## 📚 Documentación

- Astro: https://docs.astro.build/
- FastAPI: https://fastapi.tiangolo.com/
- Tailwind CSS: https://tailwindcss.com/

## ✨ Ventajas de la versión Astro

- ⚡ Carga más rápida (renderizado del lado del servidor)
- 🎯 TypeScript para mejor detección de errores
- 🧩 Componentes modulares y reutilizables
- 🔧 Mejor organización del código
- 📦 Build optimizado para producción
