const databaseService = require('./databaseService');
const opensslService = require('./opensslService');
const path = require('path');

class CertificateService {
    async importCertificate(filePath) {
        const filename = path.basename(filePath);
        const cert = {
            filename,
            path: filePath,
            cn: 'Pending Analysis',
            issuer: 'Pending Analysis',
            expires_at: 'Pending Analysis',
            is_legacy: 0
        };

        return databaseService.addCertificate(cert);
    }

    async analyzeCertificate(id, password) {
        const certs = databaseService.getAllCertificates();
        const cert = certs.find(c => c.id === id);

        if (!cert) throw new Error('certificado no encontrado');

        // 1. verificar si es legacy
        const { stdout: infoOutput } = await opensslService.getInfo(cert.path, password);
        const is_legacy = opensslService.isLegacy(infoOutput);

        // 2. extraer metadatos
        const metadata = await opensslService.extractMetadata(cert.path, password);

        // 3. actualizar db
        const updatedCert = {
            ...metadata,
            is_legacy,
            password: cert.password
        };

        databaseService.updateCertificate(id, updatedCert);

        return { ...updatedCert, infoOutput };
    }

    async updatePassword(id, password) {
        const certs = databaseService.getAllCertificates();
        const cert = certs.find(c => c.id === id);
        if (!cert) throw new Error('certificado no encontrado');

        databaseService.updateCertificate(id, { ...cert, password });
        return true;
    }

    async convertToModern(id, password, outputPath) {
        const certs = databaseService.getAllCertificates();
        const cert = certs.find(c => c.id === id);

        if (!cert) throw new Error('certificado no encontrado');

        await opensslService.convertToModern(cert.path, password, outputPath);

        // opcionalmente actualizamos la ruta en la db si el usuario reemplazó el original
        return true;
    }

    getCertificates() {
        return databaseService.getAllCertificates();
    }

    deleteCertificate(id) {
        return databaseService.deleteCertificate(id);
    }
}

module.exports = new CertificateService();
