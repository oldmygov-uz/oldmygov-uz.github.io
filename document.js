const form = document.querySelector('#access-form');
const codeInput = document.querySelector('#access-code');
const submitButton = document.querySelector('#open-document');
const statusMessage = document.querySelector('#form-status');
const documentView = document.querySelector('#document-view');
const title = document.querySelector('#pdf-title');
const viewer = document.querySelector('#pdf-viewer');
const downloadLink = document.querySelector('#download-pdf');
const openLink = document.querySelector('#open-pdf');
const documents = [
    { path: 'document-1.enc', filename: 'PDF_Font_Matched(1).pdf' },
    { path: 'document-2.enc', filename: 'LEON_UNIVER_3_lines (1).pdf' },
];
const nonceLength = 12;
const saltLength = 16;
let pdfUrl;

function setStatus(message, isError = false) {
    statusMessage.textContent = message;
    codeInput.setAttribute('aria-invalid', String(isError));
    codeInput.closest('.form-group').classList.toggle('has-error', isError);
}

function resetPreview() {
    if (!pdfUrl) return;
    documentView.hidden = true;
    viewer.removeAttribute('src');
    downloadLink.removeAttribute('href');
    openLink.removeAttribute('href');
    URL.revokeObjectURL(pdfUrl);
    pdfUrl = undefined;
}

async function decryptDocument(encrypted, code) {
    const salt = encrypted.subarray(0, saltLength);
    const passwordKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
        passwordKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt'],
    );
    const nonce = encrypted.subarray(saltLength, saltLength + nonceLength);
    const ciphertext = encrypted.subarray(saltLength + nonceLength);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, ciphertext);
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitButton.disabled) return;
    resetPreview();

    const code = codeInput.value.trim();
    if (!/^\d{4}$/.test(code)) {
        setStatus('Код неверный. Скопируйте его целиком и попробуйте снова.', true);
        return;
    }
    if (!globalThis.crypto?.subtle) {
        setStatus('Откройте страницу по HTTPS или через localhost.');
        return;
    }

    submitButton.disabled = true;
    setStatus('Открываем документ…');
    try {
        let pdf;
        let selectedDocument;
        let unavailable = false;
        for (const entry of documents) {
            try {
                const response = await fetch(entry.path, { credentials: 'omit', cache: 'no-store' });
                if (!response.ok) throw new Error('Document unavailable');
                const encrypted = new Uint8Array(await response.arrayBuffer());
                if (encrypted.length <= saltLength + nonceLength + 16) throw new Error('Incomplete document');
                pdf = await decryptDocument(encrypted, code);
                selectedDocument = entry;
                break;
            } catch (error) {
                if (error.name !== 'OperationError') unavailable = true;
            }
        }
        if (!selectedDocument) {
            setStatus(unavailable
                ? 'Не удалось загрузить документ. Попробуйте ещё раз.'
                : 'Код неверный. Проверьте его и попробуйте снова.', !unavailable);
            codeInput.focus();
            return;
        }

        pdfUrl = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
        downloadLink.href = pdfUrl;
        downloadLink.download = selectedDocument.filename;
        openLink.href = pdfUrl;
        viewer.src = pdfUrl;
        documentView.hidden = false;
        codeInput.value = '';
        setStatus('Документ открыт ниже.');
        downloadLink.click();
        title.focus();
    } catch {
        setStatus('Не удалось загрузить документ. Попробуйте ещё раз.');
    } finally {
        submitButton.disabled = false;
    }
});

document.querySelector('#close-notice').addEventListener('click', () => {
    document.querySelector('#access-notice').hidden = true;
});

for (const toggle of document.querySelectorAll('.navbar-toggle')) {
    toggle.addEventListener('click', () => {
        const menu = document.getElementById(toggle.getAttribute('aria-controls'));
        toggle.setAttribute('aria-expanded', String(menu.classList.toggle('in')));
    });
}

const languageButton = document.querySelector('#language-button');
const languageMenu = languageButton.closest('.dropdown');
languageButton.addEventListener('click', (event) => {
    event.preventDefault();
    languageButton.setAttribute('aria-expanded', String(languageMenu.classList.toggle('open')));
});
document.addEventListener('click', (event) => {
    if (!languageMenu.contains(event.target)) {
        languageMenu.classList.remove('open');
        languageButton.setAttribute('aria-expanded', 'false');
    }
});
