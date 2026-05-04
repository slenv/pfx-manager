const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const { app } = require('electron');

class DatabaseService {
    constructor() {
        // en producción guardamos la db en la carpeta de datos del usuario (evita errores de permisos)
        // en desarrollo la guardamos en la carpeta del proyecto
        const baseDir = app.isPackaged 
            ? app.getPath('userData') 
            : path.join(__dirname, '../db');

        const dbPath = app.isPackaged
            ? path.join(baseDir, 'pfx-manager.db')
            : path.join(baseDir, 'pfx-manager.db');

        const dbDir = path.dirname(dbPath);

        if (!fs.existsSync(dbDir)) {
            fs.mkdirSync(dbDir, { recursive: true });
        }

        this.db = new Database(dbPath);
        this.init();
    }

    init() {
        const query = `
            CREATE TABLE IF NOT EXISTS certificates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                path TEXT NOT NULL,
                cn TEXT,
                issuer TEXT,
                expires_at TEXT,
                is_legacy INTEGER DEFAULT 0,
                password TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `;
        this.db.prepare(query).run();
    }

    addCertificate(cert) {
        const query = `
            INSERT INTO certificates (filename, path, cn, issuer, expires_at, is_legacy, password)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;
        return this.db.prepare(query).run(
            cert.filename,
            cert.path,
            cert.cn,
            cert.issuer,
            cert.expires_at,
            cert.is_legacy ? 1 : 0,
            cert.password || null
        );
    }

    getAllCertificates() {
        return this.db.prepare('SELECT * FROM certificates ORDER BY created_at DESC').all();
    }

    deleteCertificate(id) {
        return this.db.prepare('DELETE FROM certificates WHERE id = ?').run(id);
    }

    updateCertificate(id, cert) {
        const query = `
            UPDATE certificates 
            SET cn = ?, issuer = ?, expires_at = ?, is_legacy = ?, password = ?
            WHERE id = ?
        `;
        return this.db.prepare(query).run(
            cert.cn,
            cert.issuer,
            cert.expires_at,
            cert.is_legacy ? 1 : 0,
            cert.password !== undefined ? cert.password : null,
            id
        );
    }
}

module.exports = new DatabaseService();
