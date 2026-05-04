// State
let certificates = [];
let selectedCertId = null;

// DOM Elements
const certList = document.getElementById('cert-list');
const welcomeScreen = document.getElementById('welcome-screen');
const detailPanel = document.getElementById('detail-panel');
const importBtn = document.getElementById('import-btn');
const analyzeBtn = document.getElementById('analyze-btn');
const changePassBtn = document.getElementById('change-pass-btn');
const deleteBtn = document.getElementById('delete-btn');
const convertBtn = document.getElementById('convert-btn');
const convertOverwriteBtn = document.getElementById('convert-overwrite-btn');
const exportPemBtn = document.getElementById('export-pem-btn');
const exportP12Btn = document.getElementById('export-p12-btn');
const passwordModal = document.getElementById('password-modal');
const modalConfirm = document.getElementById('modal-confirm');
const modalCancel = document.getElementById('modal-cancel');
const passwordInput = document.getElementById('cert-password');
const togglePasswordBtn = document.getElementById('toggle-password');
const rememberPasswordCheckbox = document.getElementById('remember-password');
const loader = document.getElementById('loader');

// Details
const detailFilename = document.getElementById('detail-filename');
const detailCn = document.getElementById('detail-cn');
const detailIssuer = document.getElementById('detail-issuer');
const detailExpiry = document.getElementById('detail-expiry');
const detailPath = document.getElementById('detail-path');
const legacyBadge = document.getElementById('legacy-badge');
const legacyWarning = document.getElementById('legacy-warning');
const logContent = document.getElementById('log-content');

// Initialize
async function init() {
    await refreshList();
}

async function refreshList() {
    certificates = await window.api.getCertificates();
    renderList();
}

function renderList() {
    certList.innerHTML = '';
    certificates.forEach(cert => {
        const li = document.createElement('li');
        li.className = `cert-item ${selectedCertId === cert.id ? 'active' : ''}`;
        li.innerHTML = `
            <div class="cert-name">${cert.filename}</div>
            <div class="cert-meta">${cert.cn || 'Sin analizar'}</div>
        `;
        li.onclick = () => selectCertificate(cert.id);
        certList.appendChild(li);
    });
}

function selectCertificate(id) {
    selectedCertId = id;
    const cert = certificates.find(c => c.id === id);

    welcomeScreen.classList.add('hidden');
    detailPanel.classList.remove('hidden');

    detailFilename.textContent = cert.filename;
    detailCn.textContent = cert.cn || '-';
    detailIssuer.textContent = cert.issuer || '-';
    detailExpiry.textContent = cert.expires_at || '-';
    detailPath.textContent = cert.path;

    if (cert.is_legacy) {
        legacyBadge.classList.remove('hidden');
        legacyWarning.classList.remove('hidden');
    } else {
        legacyBadge.classList.add('hidden');
        legacyWarning.classList.add('hidden');
    }

    if (cert.password) {
        changePassBtn.classList.remove('hidden');
    } else {
        changePassBtn.classList.add('hidden');
    }

    renderList();
}

// Actions
importBtn.onclick = async () => {
    showLoader();
    try {
        const newList = await window.api.importCertificate();
        if (newList) {
            certificates = newList;
            renderList();
        }
    } finally {
        hideLoader();
    }
};

analyzeBtn.onclick = () => {
    showPasswordModal('analyze');
};

changePassBtn.onclick = () => {
    showPasswordModal('change-password');
};

convertBtn.onclick = () => {
    showPasswordModal('convert');
};

convertOverwriteBtn.onclick = () => {
    if (confirm('¿Estás seguro de que deseas sobrescribir el archivo original? Se aplicará cifrado AES-256.')) {
        showPasswordModal('convert-overwrite');
    }
};

exportPemBtn.onclick = () => {
    showPasswordModal('export-pem');
};

exportP12Btn.onclick = () => {
    showPasswordModal('convert');
};

deleteBtn.onclick = async () => {
    if (confirm('¿Estás seguro de eliminar este registro?')) {
        showLoader();
        certificates = await window.api.deleteCertificate(selectedCertId);
        selectedCertId = null;
        welcomeScreen.classList.remove('hidden');
        detailPanel.classList.add('hidden');
        renderList();
        hideLoader();
    }
};

// lógica del modal
let modalAction = null;

async function showPasswordModal(action) {
    const cert = certificates.find(c => c.id === selectedCertId);
    
    // si ya tenemos la contraseña guardada y no es un cambio manual, la usamos directamente
    if (cert && cert.password && action !== 'change-password') {
        try {
            await executeAction(action, cert.password);
            return;
        } catch (err) {
            console.warn('la contraseña guardada falló, mostrando modal.', err);
            // si falla, seguimos adelante para mostrar el modal y pedirla de nuevo
        }
    }

    modalAction = action === 'change-password' ? 'analyze' : action;
    passwordInput.value = cert && cert.password ? cert.password : '';
    passwordInput.type = 'password';
    togglePasswordBtn.textContent = 'Ver';
    rememberPasswordCheckbox.checked = cert && !!cert.password;
    passwordModal.classList.remove('hidden');
    passwordInput.focus();
}

togglePasswordBtn.onclick = () => {
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        togglePasswordBtn.textContent = 'Ocultar';
    } else {
        passwordInput.type = 'password';
        togglePasswordBtn.textContent = 'Ver';
    }
};

modalCancel.onclick = () => {
    passwordModal.classList.add('hidden');
};

modalConfirm.onclick = async () => {
    const password = passwordInput.value;
    const remember = rememberPasswordCheckbox.checked;
    passwordModal.classList.add('hidden');
    
    await executeAction(modalAction, password, remember);
};

// función central para ejecutar acciones que requieren contraseña
async function executeAction(action, password, remember = false) {
    showLoader();
    logContent.textContent = 'ejecutando comandos de openssl...';

    try {
        let result;
        
        if (action === 'analyze') {
            result = await window.api.analyzeCertificate({ id: selectedCertId, password });
            logContent.textContent = result.infoOutput;
            await refreshList();
            selectCertificate(selectedCertId);
        } else if (action === 'convert' || action === 'convert-overwrite') {
            const isOverwrite = action === 'convert-overwrite';
            result = await window.api.convertToModern({ 
                id: selectedCertId, 
                password, 
                overwrite: isOverwrite 
            });
            if (result && result.success) {
                alert(`convertido con éxito: ${result.path}`);
                logContent.textContent = `convertido con éxito a: ${result.path}\nalgoritmo: aes-256-cbc`;
                if (isOverwrite) {
                    await refreshList();
                    selectCertificate(selectedCertId);
                }
            }
        } else if (action === 'export-pem') {
            result = await window.api.exportPem({ id: selectedCertId, password });
            if (result && result.success) {
                alert(`exportado con éxito: ${result.path}`);
                logContent.textContent = `exportado a pem con éxito: ${result.path}`;
            }
        }

        // lógica común para recordar o limpiar la contraseña si la acción fue exitosa
        if (result) {
            if (remember) {
                await window.api.updatePassword({ id: selectedCertId, password });
            } else if (certHasPassword(selectedCertId) && action === 'analyze') {
                // solo limpiamos si el usuario lo pide explícitamente al analizar
                // o podríamos limpiar siempre si 'remember' es falso.
                // por ahora, si no marca 'recordar', quitamos la que hubiera.
                await window.api.updatePassword({ id: selectedCertId, password: null });
            }
            // actualizamos la lista local para reflejar el cambio de password guardada
            await refreshList();
        }

    } catch (err) {
        console.error(err);
        const errorMsg = err.stderr || err.message || 'error desconocido';
        logContent.textContent = `ERROR: ${errorMsg}`;
        alert(`error: ${errorMsg}`);
        
        // si la contraseña fue incorrecta, volvemos a pedirla
        if (errorMsg.includes('mac verify failure') || errorMsg.includes('invalid password')) {
            showPasswordModal(action);
        }
    } finally {
        hideLoader();
    }
}

function certHasPassword(id) {
    const cert = certificates.find(c => c.id === id);
    return cert && !!cert.password;
}

// Helpers
function showLoader() {
    loader.classList.remove('hidden');
}

function hideLoader() {
    loader.classList.add('hidden');
}

init();
