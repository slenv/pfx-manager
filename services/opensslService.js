const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const { app } = require('electron');

class OpenSSLService {
    constructor() {
        // en producción (app empaquetada), los archivos están en 'resources'
        // en desarrollo, están en la carpeta raíz del proyecto
        const baseDir = app.isPackaged 
            ? process.resourcesPath 
            : path.join(__dirname, '..');

        // los archivos desempaquetados de asar van a 'app.asar.unpacked'
        this.binPath = app.isPackaged
            ? path.join(baseDir, 'app.asar.unpacked/bin/openssl')
            : path.join(baseDir, 'bin/openssl');
            
        this.configPath = app.isPackaged
            ? path.join(baseDir, 'app.asar.unpacked/openssl-legacy.cnf')
            : path.join(baseDir, 'openssl-legacy.cnf');

        if (os.platform() === 'win32') {
            this.binPath += '.exe';
            // en windows el provider legacy (legacy.dll) no está en el MODULESDIR
            // compilado, así que lo localizamos junto al binario con OPENSSL_MODULES
            this.modulePath = path.join(path.dirname(this.binPath), 'ossl-modules');
        } else {
            this.modulePath = null;
        }

        // verificamos si el binario existe, si no, intentamos usar el del sistema (solo para desarrollo)
        if (!fs.existsSync(this.binPath)) {
            console.warn(`openssl embebido no encontrado en ${this.binPath}. usando el del sistema.`);
            this.binPath = 'openssl';
        }
    }

    run(args, env = {}) {
        return new Promise((resolve, reject) => {
            const options = {
                env: {
                    ...process.env,
                    OPENSSL_CONF: this.configPath,
                    ...(this.modulePath ? { OPENSSL_MODULES: this.modulePath } : {}),
                    ...env
                }
            };

            console.log(`ejecutando: ${this.binPath} ${args.join(' ')}`);

            execFile(this.binPath, args, options, (error, stdout, stderr) => {
                // openssl suele escribir info en stderr incluso si todo sale bien
                if (error) {
                    reject({ error, stdout, stderr });
                } else {
                    resolve({ stdout, stderr });
                }
            });
        });
    }

    async getInfo(pfxPath, password) {
        try {
            // -info muestra los algoritmos de cifrado
            // -nokeys -clcerts para ver la info sin exportar llaves
            const { stdout, stderr } = await this.run([
                'pkcs12',
                '-info',
                '-in', pfxPath,
                '-passin', `pass:${password}`,
                '-nokeys'
            ]);

            return { stdout, stderr };
        } catch (err) {
            throw err;
        }
    }

    async extractMetadata(pfxPath, password) {
        try {
            // obtenemos el subject y el issuer
            // usamos x509 para leer la info del certificado de forma confiable

            // 1. exportamos el certificado a pem (temporal)
            const tempPem = path.join(os.tmpdir(), `temp_${Date.now()}.pem`);
            await this.run([
                'pkcs12',
                '-in', pfxPath,
                '-passin', `pass:${password}`,
                '-nokeys',
                '-clcerts',
                '-out', tempPem
            ]);

            // 2. leemos la info del certificado
            const { stdout: certInfo } = await this.run([
                'x509',
                '-in', tempPem,
                '-noout',
                '-subject',
                '-issuer',
                '-enddate'
            ]);

            // 3. limpiamos el archivo temporal
            if (fs.existsSync(tempPem)) fs.unlinkSync(tempPem);

            return this.parseX509Output(certInfo);
        } catch (err) {
            throw err;
        }
    }

    parseX509Output(output) {
        const lines = output.split('\n');
        const metadata = {};

        lines.forEach(line => {
            if (line.startsWith('subject=')) {
                const cnMatch = line.match(/CN\s*=\s*([^,/\n]+)/);
                metadata.cn = cnMatch ? cnMatch[1].trim() : 'desconocido';
            }
            if (line.startsWith('issuer=')) {
                const issuerMatch = line.match(/CN\s*=\s*([^,/\n]+)/);
                metadata.issuer = issuerMatch ? issuerMatch[1].trim() : 'desconocido';
            }
            if (line.startsWith('notAfter=')) {
                metadata.expires_at = line.replace('notAfter=', '').trim();
            }
        });

        return metadata;
    }

    isLegacy(infoOutput) {
        // algoritmos considerados antiguos/débiles
        const legacyAlgs = ['RC2', 'DES', 'RC4', 'Triple DES'];
        return legacyAlgs.some(alg => infoOutput.includes(alg));
    }

    async convertToModern(inputPath, password, outputPath) {
        try {
            const tempPem = path.join(os.tmpdir(), `modern_${Date.now()}.pem`);

            // 1. convertimos a pem primero (descifrando con el legacy provider activo)
            await this.run([
                'pkcs12',
                '-in', inputPath,
                '-passin', `pass:${password}`,
                '-nodes',
                '-out', tempPem
            ]);

            // 2. volvemos a exportar a p12 con cifrado moderno (aes-256)
            // openssl 3.x usa aes-256-cbc por defecto para pkcs12, pero lo forzamos por seguridad
            await this.run([
                'pkcs12',
                '-export',
                '-in', tempPem,
                '-out', outputPath,
                '-passout', `pass:${password}`,
                '-keypbe', 'AES-256-CBC',
                '-certpbe', 'AES-256-CBC'
            ]);

            // 3. limpiamos
            if (fs.existsSync(tempPem)) fs.unlinkSync(tempPem);

            return true;
        } catch (err) {
            throw err;
        }
    }
}

module.exports = new OpenSSLService();
