# Edificio Toulouse - Backend API

Backend completo para la PWA de gestión de edificio residencial.

## 🚀 Inicio Rápido (Local)

### Requisitos
- Node.js 18 o superior

### Instalación

```bash
# 1. Clonar o descargar el proyecto
cd toulouse-backend

# 2. Instalar dependencias
npm install

# 3. Crear archivo de configuración
cp .env.example .env

# 4. Iniciar servidor
npm start
```

El servidor estará disponible en: **http://localhost:3000**

### Usuarios de prueba
| Usuario | Contraseña | Rol |
|---------|------------|-----|
| admin | admin123 | Administrador |
| residente1 | res123 | Residente |
| residente2 | res123 | Residente |
| residente3 | res123 | Residente |

---

## 🌐 Deploy en Producción

### Opción 1: Railway (Recomendado - Más fácil)

1. **Crear cuenta en [Railway](https://railway.app)**

2. **Conectar repositorio o subir código:**
   - Click en "New Project"
   - Seleccionar "Deploy from GitHub repo" o "Empty Project"

3. **Si es Empty Project:**
   - Click en "Add Service" → "Empty Service"
   - En Settings → Deploy, subir los archivos

4. **Configurar variables de entorno:**
   - En el panel del servicio, ir a "Variables"
   - Agregar:
     ```
     JWT_SECRET=tu-clave-secreta-muy-larga-y-segura-abc123
     NODE_ENV=production
     ```

5. **Railway detecta automáticamente Node.js y ejecuta `npm start`**

6. **Obtener URL pública:**
   - En Settings → Networking → Generate Domain
   - Tu app estará en: `https://tu-app.railway.app`

**Costo:** Gratis hasta 500 horas/mes, luego ~$5/mes

---

### Opción 2: Render

1. **Crear cuenta en [Render](https://render.com)**

2. **Crear nuevo Web Service:**
   - Click en "New" → "Web Service"
   - Conectar repositorio de GitHub o subir código

3. **Configurar:**
   - Name: `toulouse-backend`
   - Runtime: `Node`
   - Build Command: `npm install`
   - Start Command: `npm start`

4. **Variables de entorno:**
   ```
   JWT_SECRET=tu-clave-secreta-muy-larga
   NODE_ENV=production
   ```

5. **Deploy y obtener URL**

**Costo:** Gratis (con limitaciones), $7/mes para siempre activo

---

### Opción 3: Fly.io

1. **Instalar CLI:**
   ```bash
   # Mac
   brew install flyctl
   
   # Windows/Linux
   curl -L https://fly.io/install.sh | sh
   ```

2. **Login y crear app:**
   ```bash
   fly auth login
   fly launch
   ```

3. **Configurar secretos:**
   ```bash
   fly secrets set JWT_SECRET=tu-clave-secreta-muy-larga
   ```

4. **Deploy:**
   ```bash
   fly deploy
   ```

**Costo:** Gratis hasta cierto uso, luego ~$5/mes

---

### Opción 4: VPS (DigitalOcean, Linode, etc.)

1. **Crear Droplet/VPS** (Ubuntu 22.04, $4-6/mes)

2. **Conectar por SSH:**
   ```bash
   ssh root@tu-ip
   ```

3. **Instalar Node.js:**
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt install -y nodejs
   ```

4. **Subir código:**
   ```bash
   mkdir -p /var/www/toulouse
   cd /var/www/toulouse
   # Subir archivos via SCP o Git
   ```

5. **Instalar y configurar:**
   ```bash
   npm install
   cp .env.example .env
   nano .env  # Editar configuración
   ```

6. **Instalar PM2 para mantener el servidor activo:**
   ```bash
   npm install -g pm2
   pm2 start src/index.js --name toulouse
   pm2 startup
   pm2 save
   ```

7. **Configurar Nginx como proxy:**
   ```bash
   sudo apt install nginx
   sudo nano /etc/nginx/sites-available/toulouse
   ```
   
   Contenido:
   ```nginx
   server {
       listen 80;
       server_name tu-dominio.com;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```
   
   ```bash
   sudo ln -s /etc/nginx/sites-available/toulouse /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl restart nginx
   ```

8. **SSL con Certbot:**
   ```bash
   sudo apt install certbot python3-certbot-nginx
   sudo certbot --nginx -d tu-dominio.com
   ```

---

## 📁 Estructura del Proyecto

```
toulouse-backend/
├── src/
│   └── index.js      # Servidor Express + API completa
├── public/           # Frontend (HTML/CSS/JS)
│   ├── index.html    # Login
│   ├── app.html      # Portal residentes
│   └── admin.html    # Panel admin
├── package.json
├── .env.example
└── README.md
```

---

## 🔌 API Endpoints

### Autenticación
- `POST /api/auth/login` - Iniciar sesión
- `GET /api/auth/me` - Obtener usuario actual
- `POST /api/auth/change-password` - Cambiar contraseña

### Usuarios (Admin)
- `GET /api/users` - Listar usuarios
- `POST /api/users` - Crear usuario
- `PUT /api/users/:id` - Actualizar usuario
- `DELETE /api/users/:id` - Eliminar usuario

### Comunicados
- `GET /api/comunicados` - Listar comunicados
- `POST /api/comunicados` - Crear comunicado (admin)
- `PUT /api/comunicados/:id` - Actualizar comunicado (admin)
- `DELETE /api/comunicados/:id` - Eliminar comunicado (admin)
- `POST /api/comunicados/:id/read` - Marcar como leído

### Documentos
- `GET /api/documents` - Listar documentos
- `POST /api/documents` - Crear documento (admin)
- `DELETE /api/documents/:id` - Eliminar documento (admin)

### Cámaras
- `GET /api/cameras` - Listar cámaras activas
- `GET /api/cameras/all` - Listar todas (admin)
- `POST /api/cameras` - Crear cámara (admin)
- `PUT /api/cameras/:id` - Actualizar cámara (admin)
- `DELETE /api/cameras/:id` - Eliminar cámara (admin)

### Consultas
- `GET /api/consultas` - Listar consultas
- `POST /api/consultas` - Crear consulta
- `POST /api/consultas/:id/respond` - Responder (admin)
- `POST /api/consultas/:id/close` - Cerrar (admin)

### Estadísticas
- `GET /api/stats` - Obtener estadísticas (admin)

---

## 🔒 Seguridad

- Autenticación JWT
- Contraseñas hasheadas con bcrypt
- Rate limiting (100 req/15min)
- Helmet.js para headers de seguridad
- CORS habilitado

---

## 📝 Notas

- La base de datos SQLite se crea automáticamente en `toulouse.db`
- Los datos de ejemplo se crean en el primer inicio
- **Cambiar JWT_SECRET en producción** es crítico para la seguridad
