/**
 * Edificio Toulouse - Backend API
 * Servidor Express con SQLite
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const Database = require('better-sqlite3');

// ============================================
// CONFIGURACIÓN
// ============================================

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'toulouse-secret-key-change-in-production';
const JWT_EXPIRES = '7d';

// Base de datos SQLite
const db = new Database(process.env.DATABASE_PATH || './toulouse.db');
db.pragma('journal_mode = WAL');

// ============================================
// MIDDLEWARES
// ============================================

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 100 // máximo 100 requests por IP
});
app.use('/api/', limiter);

// Middleware de autenticación
function auth(req, res, next) {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
        return res.status(401).json({ error: 'Token requerido' });
    }
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.userId);
        
        if (!user || !user.active) {
            return res.status(401).json({ error: 'Usuario no válido' });
        }
        
        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Token inválido' });
    }
}

// Middleware solo admin
function adminOnly(req, res, next) {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Acceso denegado' });
    }
    next();
}

// ============================================
// INICIALIZAR BASE DE DATOS
// ============================================

function initDatabase() {
    // Tabla de usuarios
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            role TEXT DEFAULT 'resident',
            apartments TEXT DEFAULT '[]',
            active INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    // Tabla de comunicados
    db.exec(`
        CREATE TABLE IF NOT EXISTS comunicados (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            priority TEXT DEFAULT 'medium',
            target_apartments TEXT DEFAULT '[]',
            created_by INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    // Tabla de documentos
    db.exec(`
        CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            category TEXT DEFAULT 'otros',
            filename TEXT,
            size TEXT,
            target_apartments TEXT DEFAULT '[]',
            created_by INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    // Tabla de cámaras
    db.exec(`
        CREATE TABLE IF NOT EXISTS cameras (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            location TEXT,
            rtsp_url TEXT,
            status TEXT DEFAULT 'offline',
            active INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    // Tabla de consultas
    db.exec(`
        CREATE TABLE IF NOT EXISTS consultas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            apartment_number TEXT,
            category TEXT,
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            response TEXT,
            responded_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);
    
    // Tabla de comunicados leídos
    db.exec(`
        CREATE TABLE IF NOT EXISTS read_comunicados (
            user_id INTEGER,
            comunicado_id INTEGER,
            read_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id, comunicado_id)
        )
    `);
    
    // Crear admin por defecto si no existe
    const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
    if (!adminExists) {
        const hashedPassword = bcrypt.hashSync('admin123', 10);
        db.prepare(`
            INSERT INTO users (username, password, name, email, role, apartments)
            VALUES (?, ?, ?, ?, ?, ?)
        `).run('admin', hashedPassword, 'Administrador', 'admin@toulouse.com', 'admin', '[]');
        
        // Crear usuarios de prueba
        const resPassword = bcrypt.hashSync('res123', 10);
        db.prepare(`INSERT INTO users (username, password, name, email, role, apartments) VALUES (?, ?, ?, ?, ?, ?)`).run('residente1', resPassword, 'Juan García', 'juan@email.com', 'resident', '["001"]');
        db.prepare(`INSERT INTO users (username, password, name, email, role, apartments) VALUES (?, ?, ?, ?, ?, ?)`).run('residente2', resPassword, 'María López', 'maria@email.com', 'resident', '["002","003"]');
        db.prepare(`INSERT INTO users (username, password, name, email, role, apartments) VALUES (?, ?, ?, ?, ?, ?)`).run('residente3', resPassword, 'Carlos Rodríguez', 'carlos@email.com', 'resident', '["004"]');
        
        // Crear datos de ejemplo
        db.prepare(`INSERT INTO comunicados (title, content, priority, target_apartments, created_by) VALUES (?, ?, ?, ?, ?)`).run('Mantenimiento de ascensores', 'Se informa que el próximo lunes se realizará mantenimiento preventivo de ascensores de 9:00 a 13:00 hrs.', 'high', '[]', 1);
        db.prepare(`INSERT INTO comunicados (title, content, priority, target_apartments, created_by) VALUES (?, ?, ?, ?, ?)`).run('Reunión de consorcio', 'Se convoca a reunión ordinaria para el día 20 a las 19:00 hrs en el salón común.', 'medium', '[]', 1);
        
        db.prepare(`INSERT INTO documents (name, description, category, size, created_by) VALUES (?, ?, ?, ?, ?)`).run('Reglamento del edificio', 'Reglamento interno de convivencia', 'reglamento', '2.4 MB', 1);
        db.prepare(`INSERT INTO documents (name, description, category, size, created_by) VALUES (?, ?, ?, ?, ?)`).run('Acta reunión Enero 2025', 'Acta de la última reunión de consorcio', 'actas', '1.1 MB', 1);
        
        db.prepare(`INSERT INTO cameras (name, location, rtsp_url, status) VALUES (?, ?, ?, ?)`).run('Entrada principal', 'Hall de entrada', 'rtsp://192.168.1.100:554/stream1', 'online');
        db.prepare(`INSERT INTO cameras (name, location, rtsp_url, status) VALUES (?, ?, ?, ?)`).run('Estacionamiento', 'Subsuelo', 'rtsp://192.168.1.101:554/stream1', 'online');
        
        console.log('✓ Base de datos inicializada con datos de ejemplo');
    }
}

// ============================================
// RUTAS DE AUTENTICACIÓN
// ============================================

// Login
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
    }
    
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.toLowerCase());
    
    if (!user) {
        return res.status(401).json({ error: 'Usuario no encontrado' });
    }
    
    if (!user.active) {
        return res.status(401).json({ error: 'Usuario desactivado' });
    }
    
    if (!bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: 'Contraseña incorrecta' });
    }
    
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
    
    res.json({
        success: true,
        token,
        user: {
            id: user.id,
            username: user.username,
            name: user.name,
            email: user.email,
            role: user.role,
            apartments: JSON.parse(user.apartments || '[]')
        }
    });
});

// Verificar token
app.get('/api/auth/me', auth, (req, res) => {
    res.json({
        id: req.user.id,
        username: req.user.username,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        apartments: JSON.parse(req.user.apartments || '[]')
    });
});

// Cambiar contraseña
app.post('/api/auth/change-password', auth, (req, res) => {
    const { currentPassword, newPassword } = req.body;
    
    if (!bcrypt.compareSync(currentPassword, req.user.password)) {
        return res.status(400).json({ error: 'Contraseña actual incorrecta' });
    }
    
    const hashed = bcrypt.hashSync(newPassword, 10);
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashed, req.user.id);
    
    res.json({ success: true, message: 'Contraseña actualizada' });
});

// ============================================
// RUTAS DE USUARIOS (ADMIN)
// ============================================

app.get('/api/users', auth, adminOnly, (req, res) => {
    const users = db.prepare('SELECT id, username, name, email, role, apartments, active, created_at FROM users WHERE role != ?').all('admin');
    res.json(users.map(u => ({ ...u, apartments: JSON.parse(u.apartments || '[]') })));
});

app.post('/api/users', auth, adminOnly, (req, res) => {
    const { username, password, name, email, apartments } = req.body;
    
    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username.toLowerCase());
    if (exists) {
        return res.status(400).json({ error: 'El usuario ya existe' });
    }
    
    const hashed = bcrypt.hashSync(password, 10);
    const result = db.prepare(`
        INSERT INTO users (username, password, name, email, role, apartments)
        VALUES (?, ?, ?, ?, 'resident', ?)
    `).run(username.toLowerCase(), hashed, name, email, JSON.stringify(apartments || []));
    
    res.json({ success: true, id: result.lastInsertRowid });
});

app.put('/api/users/:id', auth, adminOnly, (req, res) => {
    const { name, email, apartments, active, password } = req.body;
    
    let query = 'UPDATE users SET name = ?, email = ?, apartments = ?, active = ?';
    let params = [name, email, JSON.stringify(apartments || []), active ? 1 : 0];
    
    if (password) {
        query += ', password = ?';
        params.push(bcrypt.hashSync(password, 10));
    }
    
    query += ' WHERE id = ? AND role != ?';
    params.push(req.params.id, 'admin');
    
    db.prepare(query).run(...params);
    res.json({ success: true });
});

app.delete('/api/users/:id', auth, adminOnly, (req, res) => {
    db.prepare('DELETE FROM users WHERE id = ? AND role != ?').run(req.params.id, 'admin');
    res.json({ success: true });
});

// ============================================
// RUTAS DE COMUNICADOS
// ============================================

app.get('/api/comunicados', auth, (req, res) => {
    let comunicados = db.prepare('SELECT * FROM comunicados ORDER BY created_at DESC').all();
    
    // Filtrar por apartamentos si no es admin
    if (req.user.role !== 'admin') {
        const userApts = JSON.parse(req.user.apartments || '[]');
        comunicados = comunicados.filter(c => {
            const targetApts = JSON.parse(c.target_apartments || '[]');
            return targetApts.length === 0 || targetApts.some(apt => userApts.includes(apt));
        });
    }
    
    // Agregar estado de lectura
    const readStmt = db.prepare('SELECT comunicado_id FROM read_comunicados WHERE user_id = ?');
    const readIds = readStmt.all(req.user.id).map(r => r.comunicado_id);
    
    res.json(comunicados.map(c => ({
        ...c,
        target_apartments: JSON.parse(c.target_apartments || '[]'),
        is_read: readIds.includes(c.id)
    })));
});

app.post('/api/comunicados', auth, adminOnly, (req, res) => {
    const { title, content, priority, target_apartments } = req.body;
    
    const result = db.prepare(`
        INSERT INTO comunicados (title, content, priority, target_apartments, created_by)
        VALUES (?, ?, ?, ?, ?)
    `).run(title, content, priority || 'medium', JSON.stringify(target_apartments || []), req.user.id);
    
    res.json({ success: true, id: result.lastInsertRowid });
});

app.put('/api/comunicados/:id', auth, adminOnly, (req, res) => {
    const { title, content, priority, target_apartments } = req.body;
    
    db.prepare(`
        UPDATE comunicados SET title = ?, content = ?, priority = ?, target_apartments = ?
        WHERE id = ?
    `).run(title, content, priority, JSON.stringify(target_apartments || []), req.params.id);
    
    res.json({ success: true });
});

app.delete('/api/comunicados/:id', auth, adminOnly, (req, res) => {
    db.prepare('DELETE FROM comunicados WHERE id = ?').run(req.params.id);
    db.prepare('DELETE FROM read_comunicados WHERE comunicado_id = ?').run(req.params.id);
    res.json({ success: true });
});

app.post('/api/comunicados/:id/read', auth, (req, res) => {
    db.prepare(`
        INSERT OR IGNORE INTO read_comunicados (user_id, comunicado_id) VALUES (?, ?)
    `).run(req.user.id, req.params.id);
    res.json({ success: true });
});

// ============================================
// RUTAS DE DOCUMENTOS
// ============================================

app.get('/api/documents', auth, (req, res) => {
    let docs = db.prepare('SELECT * FROM documents ORDER BY created_at DESC').all();
    
    if (req.user.role !== 'admin') {
        const userApts = JSON.parse(req.user.apartments || '[]');
        docs = docs.filter(d => {
            const targetApts = JSON.parse(d.target_apartments || '[]');
            return targetApts.length === 0 || targetApts.some(apt => userApts.includes(apt));
        });
    }
    
    res.json(docs.map(d => ({ ...d, target_apartments: JSON.parse(d.target_apartments || '[]') })));
});

app.post('/api/documents', auth, adminOnly, (req, res) => {
    const { name, description, category, size, target_apartments } = req.body;
    
    const result = db.prepare(`
        INSERT INTO documents (name, description, category, size, target_apartments, created_by)
        VALUES (?, ?, ?, ?, ?, ?)
    `).run(name, description, category || 'otros', size || '0 KB', JSON.stringify(target_apartments || []), req.user.id);
    
    res.json({ success: true, id: result.lastInsertRowid });
});

app.delete('/api/documents/:id', auth, adminOnly, (req, res) => {
    db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);
    res.json({ success: true });
});

// ============================================
// RUTAS DE CÁMARAS
// ============================================

app.get('/api/cameras', auth, (req, res) => {
    const cameras = db.prepare('SELECT * FROM cameras WHERE active = 1 ORDER BY name').all();
    res.json(cameras);
});

app.get('/api/cameras/all', auth, adminOnly, (req, res) => {
    const cameras = db.prepare('SELECT * FROM cameras ORDER BY name').all();
    res.json(cameras);
});

app.post('/api/cameras', auth, adminOnly, (req, res) => {
    const { name, location, rtsp_url, status } = req.body;
    
    const result = db.prepare(`
        INSERT INTO cameras (name, location, rtsp_url, status)
        VALUES (?, ?, ?, ?)
    `).run(name, location, rtsp_url, status || 'offline');
    
    res.json({ success: true, id: result.lastInsertRowid });
});

app.put('/api/cameras/:id', auth, adminOnly, (req, res) => {
    const { name, location, rtsp_url, status, active } = req.body;
    
    db.prepare(`
        UPDATE cameras SET name = ?, location = ?, rtsp_url = ?, status = ?, active = ?
        WHERE id = ?
    `).run(name, location, rtsp_url, status, active ? 1 : 0, req.params.id);
    
    res.json({ success: true });
});

app.delete('/api/cameras/:id', auth, adminOnly, (req, res) => {
    db.prepare('DELETE FROM cameras WHERE id = ?').run(req.params.id);
    res.json({ success: true });
});

// ============================================
// RUTAS DE CONSULTAS
// ============================================

app.get('/api/consultas', auth, (req, res) => {
    let consultas;
    
    if (req.user.role === 'admin') {
        consultas = db.prepare(`
            SELECT c.*, u.name as user_name 
            FROM consultas c 
            LEFT JOIN users u ON c.user_id = u.id 
            ORDER BY c.created_at DESC
        `).all();
    } else {
        consultas = db.prepare('SELECT * FROM consultas WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
    }
    
    res.json(consultas);
});

app.post('/api/consultas', auth, (req, res) => {
    const { category, subject, message, apartment_number } = req.body;
    const userApts = JSON.parse(req.user.apartments || '[]');
    
    const result = db.prepare(`
        INSERT INTO consultas (user_id, apartment_number, category, subject, message)
        VALUES (?, ?, ?, ?, ?)
    `).run(req.user.id, apartment_number || userApts[0] || '', category, subject, message);
    
    res.json({ success: true, id: result.lastInsertRowid });
});

app.post('/api/consultas/:id/respond', auth, adminOnly, (req, res) => {
    const { response } = req.body;
    
    db.prepare(`
        UPDATE consultas SET response = ?, status = 'answered', responded_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `).run(response, req.params.id);
    
    res.json({ success: true });
});

app.post('/api/consultas/:id/close', auth, adminOnly, (req, res) => {
    db.prepare(`UPDATE consultas SET status = 'closed' WHERE id = ?`).run(req.params.id);
    res.json({ success: true });
});

// ============================================
// ESTADÍSTICAS (ADMIN)
// ============================================

app.get('/api/stats', auth, adminOnly, (req, res) => {
    const users = db.prepare('SELECT COUNT(*) as count FROM users WHERE role = ?').get('resident');
    const comunicados = db.prepare('SELECT COUNT(*) as count FROM comunicados').get();
    const documents = db.prepare('SELECT COUNT(*) as count FROM documents').get();
    const consultas = db.prepare('SELECT COUNT(*) as count FROM consultas WHERE status = ?').get('pending');
    const cameras = db.prepare('SELECT COUNT(*) as count FROM cameras WHERE status = ?').get('online');
    
    res.json({
        users: users.count,
        comunicados: comunicados.count,
        documents: documents.count,
        pending_consultas: consultas.count,
        online_cameras: cameras.count
    });
});

// ============================================
// RUTA CATCH-ALL PARA SPA
// ============================================

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// ============================================
// INICIAR SERVIDOR
// ============================================

initDatabase();

app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════╗
║     EDIFICIO TOULOUSE - Backend API        ║
╠════════════════════════════════════════════╣
║  Servidor: http://localhost:${PORT}            ║
║  Ambiente: ${process.env.NODE_ENV || 'development'}                    ║
╚════════════════════════════════════════════╝

Usuarios de prueba:
  - admin / admin123 (administrador)
  - residente1 / res123
  - residente2 / res123
  - residente3 / res123
    `);
});

module.exports = app;
