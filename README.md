# PFX Manager 🔐

Una herramienta sencilla para gestionar tus certificados digitales PFX/P12.

## ¿Para qué sirve?
Este programa te ayuda a:
- **Ver la información** de tus certificados.
- **Sin problemas de "Legacy"**: Te ayuda con certificados viejos que suelen dar error en versiones nuevas de OpenSSL.
- **Exportar certificados**: Puedes guardar tus certificados en formatos modernos para que funcionen en cualquier lado.
- **Guardar un registro** local de tus archivos de forma segura.

## Cómo empezar
1. **Instalar dependencias**:
   ```bash
   pnpm install
   ```
2. **Abrir el programa**:
   ```bash
   pnpm start
   ```

## 📦 Crear el Instalador (para instalar en tu PC)
Si quieres generar un instalador para usar el programa sin abrir la terminal:

1. Ejecuta:
   ```bash
   pnpm build
   ```
2. Busca en la carpeta `dist/`. Ahí aparecerán los archivos `.deb` o `.AppImage` listos para instalar.

## Notas
- No necesitas internet para usarlo, todo se queda en tu computadora.
- Usa una base de datos local para organizar todo.

---
Hecho con ❤️ para facilitar el manejo de certificados.
