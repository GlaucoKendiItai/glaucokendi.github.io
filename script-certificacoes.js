/**
 * script-certificacoes.js
 * Carrega o JSON de qualificações, normaliza instituições/modalidades,
 * renderiza os cards com imagens inteiras, adiciona Lightbox com Zoom ao
 * clicar na imagem e protege o download com senha dinâmica (PNP83rfm@ + ddmmaaaa).
 */

// Armazena temporariamente os dados do arquivo aguardando validação de senha
let downloadPendente = null;

// Mantém a sessão desbloqueada após a primeira validação bem-sucedida na aba atual
let sessaoDownloadDesbloqueada = false;

document.addEventListener('DOMContentLoaded', () => {
    // Injeta os modais de senha e de zoom (lightbox) no DOM
    inicializarModalSenha();
    inicializarModalZoom();

    fetch('dados-certificacoes.json')
        .then(response => {
            if (!response.ok) {
                throw new Error(`Erro na requisição HTTP: status ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            const registrosCompletos = normalizarQualificacoes(data);

            const formacaoAcademica = registrosCompletos.filter(
                item => item.categoria_id === 'cat_academica'
            );
            const certificacoes = registrosCompletos.filter(
                item => item.categoria_id === 'cat_certificacao'
            );

            renderizarFormacaoAcademica(formacaoAcademica);
            renderizarCertificacoes(certificacoes);
        })
        .catch(error => console.error('Erro ao carregar o arquivo JSON:', error));
});

/**
 * Resolve os relacionamentos (JOIN) entre qualificacoes, instituicoes e modalidades,
 * além de montar a URL completa do arquivo a partir do bloco config.
 */
function normalizarQualificacoes(data) {
    const baseUrl = data.config?.base_url_ativos || '';
    const sufixoUrl = data.config?.sufixo_url || '';

    const mapaInstituicoes = new Map(
        (data.instituicoes || []).map(inst => [inst.id, inst.nome])
    );

    const mapaModalidades = new Map(
        (data.modalidades || []).map(mod => [mod.id, mod.descricao])
    );

    return (data.qualificacoes || []).map(item => ({
        ...item,
        instituicao: mapaInstituicoes.get(item.instituicao_id) || 'Instituição não informada',
        modalidade: mapaModalidades.get(item.modalidade_id) || 'Modalidade não informada',
        urlArquivo: item.arquivo ? `${baseUrl}${item.arquivo}${sufixoUrl}` : ''
    }));
}

/* ==========================================================================
   LIGHTBOX / VISUALIZADOR DE IMAGEM COM ZOOM
   ========================================================================== */

/**
 * Cria e insere o modal de visualização ampliada (Lightbox) no final do <body>.
 */
function inicializarModalZoom() {
    if (document.getElementById('zoomCertModal')) return;

    const zoomHTML = `
        <div id="zoomCertModal" class="modal-overlay zoom-overlay" onclick="fecharModalZoom()">
            <div class="zoom-modal-wrapper" onclick="event.stopPropagation()">
                <div class="zoom-toolbar">
                    <span id="zoomCertTitle" class="zoom-cert-title"></span>
                    <div class="zoom-controls">
                        <button type="button" id="btnToggleZoomLevel" class="zoom-tool-btn" onclick="alternarNivelZoom()" title="Ampliar / Reduzir Zoom">
                            <i class="fa-solid fa-magnifying-glass-plus"></i>
                        </button>
                        <button type="button" class="zoom-tool-btn zoom-close-btn" onclick="fecharModalZoom()" title="Fechar (ESC)">
                            &times;
                        </button>
                    </div>
                </div>
                <div id="zoomImgViewport" class="zoom-img-viewport">
                    <img 
                        id="zoomCertImg" 
                        src="" 
                        alt="Visualização ampliada" 
                        class="zoom-cert-img" 
                        onclick="alternarNivelZoom()"
                        oncontextmenu="return false;"
                        draggable="false"
                    >
                </div>
                <p class="zoom-hint">
                    <i class="fa-solid fa-magnifying-glass"></i> Clique na imagem para aproximar ou afastar
                </p>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', zoomHTML);
}

/**
 * Abre o modal Lightbox exibindo a imagem em tamanho maior.
 *
 * @param {string} url - URL da imagem do certificado/diploma.
 * @param {string} titulo - Título da qualificação para exibir no topo do visualizador.
 */
function abrirModalZoom(url, titulo) {
    if (!url) return;

    const modal = document.getElementById('zoomCertModal');
    const img = document.getElementById('zoomCertImg');
    const titleEl = document.getElementById('zoomCertTitle');
    const btnZoom = document.getElementById('btnToggleZoomLevel');

    if (!modal || !img) return;

    // Reseta o estado de zoom ampliado ao abrir uma nova imagem
    img.classList.remove('zoomed-in');
    if (btnZoom) {
        btnZoom.innerHTML = '<i class="fa-solid fa-magnifying-glass-plus"></i>';
    }

    img.src = url;
    img.alt = titulo || 'Certificado';
    if (titleEl) titleEl.textContent = titulo || '';

    modal.classList.add('active');
}

/**
 * Alterna entre ajuste à tela (1x) e ampliação detalhada (1.6x).
 */
function alternarNivelZoom() {
    const img = document.getElementById('zoomCertImg');
    const btnZoom = document.getElementById('btnToggleZoomLevel');
    if (!img) return;

    const isZoomed = img.classList.toggle('zoomed-in');
    if (btnZoom) {
        btnZoom.innerHTML = isZoomed
            ? '<i class="fa-solid fa-magnifying-glass-minus"></i>'
            : '<i class="fa-solid fa-magnifying-glass-plus"></i>';
    }
}

/**
 * Fecha o modal de visualização ampliada.
 */
function fecharModalZoom() {
    const modal = document.getElementById('zoomCertModal');
    const img = document.getElementById('zoomCertImg');
    if (modal) modal.classList.remove('active');
    if (img) {
        img.classList.remove('zoomed-in');
        img.src = '';
    }
}

/* ==========================================================================
   AUTENTICAÇÃO POR SENHA DINÂMICA & DOWNLOAD PROTEGIDO
   ========================================================================== */

/**
 * Gera a string da data atual no formato ddmmaaaa (ex.: 12122026).
 */
function obterDataAtualFormatada() {
    const hoje = new Date();
    const dia = String(hoje.getDate()).padStart(2, '0');
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const ano = String(hoje.getFullYear());
    return `${dia}${mes}${ano}`;
}

/**
 * Calcula o hash SHA-256 em hexadecimal de uma string usando Web Crypto API.
 */
async function gerarHashSHA256(texto) {
    const encoder = new TextEncoder();
    const data = encoder.encode(texto);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Valida se a senha informada corresponde a "PNP83rfm@" + ddmmaaaa atual.
 */
async function validarSenhaDownload(senhaDigitada) {
    const chaveEsperada = `PNP83rfm@${obterDataAtualFormatada()}`;
    const [hashDigitado, hashEsperado] = await Promise.all([
        gerarHashSHA256(senhaDigitada.trim()),
        gerarHashSHA256(chaveEsperada)
    ]);
    return hashDigitado === hashEsperado;
}

/**
 * Cria e insere o modal de autenticação por senha no final do <body>.
 */
function inicializarModalSenha() {
    if (document.getElementById('authDownloadModal')) return;

    const modalHTML = `
        <div id="authDownloadModal" class="modal-overlay" onclick="fecharModalSenha()">
            <div class="modal-container auth-modal-container" onclick="event.stopPropagation()">
                <button type="button" class="modal-close-btn" onclick="fecharModalSenha()" aria-label="Fechar modal">&times;</button>
                <h3 class="modal-project-title">
                    <i class="fa-solid fa-lock" style="color: var(--primary-accent); margin-right: 8px;"></i>
                    Download Protegido
                </h3>
                <p style="font-size: 0.92rem; color: var(--text-light); margin-bottom: 1rem;">
                    Informe a senha de acesso para liberar o download do arquivo.
                </p>
                <form id="formSenhaDownload" onsubmit="confirmarSenhaDownload(event)">
                    <div class="auth-input-group">
                        <input 
                            type="password" 
                            id="inputSenhaDownload" 
                            class="auth-password-input" 
                            placeholder="Digite a senha de acesso" 
                            autocomplete="off" 
                            required
                        >
                        <button type="button" class="auth-toggle-eye" onclick="alternarVisibilidadeSenha()" title="Mostrar/ocultar senha">
                            <i id="iconeOlhoSenha" class="fa-solid fa-eye"></i>
                        </button>
                    </div>
                    <p id="erroSenhaDownload" class="auth-error-msg" style="display: none;">
                        <i class="fa-solid fa-circle-exclamation"></i> Senha incorreta. Verifique a chave e a data atual.
                    </p>
                    <div class="auth-modal-actions">
                        <button type="button" class="btn-auth-cancel" onclick="fecharModalSenha()">Cancelar</button>
                        <button type="submit" class="btn-auth-confirm">
                            <i class="fa-solid fa-unlock-keyhole"></i> Liberar Download
                        </button>
                    </div>
                </form>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // Fecha ambos os modais (Zoom ou Senha) ao pressionar ESC
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            fecharModalSenha();
            fecharModalZoom();
        }
    });
}

function alternarVisibilidadeSenha() {
    const input = document.getElementById('inputSenhaDownload');
    const icone = document.getElementById('iconeOlhoSenha');
    if (!input || !icone) return;

    if (input.type === 'password') {
        input.type = 'text';
        icone.classList.replace('fa-eye', 'fa-eye-slash');
    } else {
        input.type = 'password';
        icone.classList.replace('fa-eye-slash', 'fa-eye');
    }
}

function solicitarDownloadProtegido(url, nomeArquivo, botao) {
    if (!url) return;

    if (sessaoDownloadDesbloqueada) {
        baixarImagemCertificado(url, nomeArquivo, botao);
        return;
    }

    downloadPendente = { url, nomeArquivo, botao };

    const modal = document.getElementById('authDownloadModal');
    const input = document.getElementById('inputSenhaDownload');
    const erroMsg = document.getElementById('erroSenhaDownload');

    if (erroMsg) erroMsg.style.display = 'none';
    if (input) {
        input.value = '';
        input.type = 'password';
    }
    const icone = document.getElementById('iconeOlhoSenha');
    if (icone) {
        icone.classList.remove('fa-eye-slash');
        icone.classList.add('fa-eye');
    }

    if (modal) {
        modal.classList.add('active');
        setTimeout(() => input?.focus(), 50);
    }
}

function fecharModalSenha() {
    const modal = document.getElementById('authDownloadModal');
    if (modal) modal.classList.remove('active');
    downloadPendente = null;
}

async function confirmarSenhaDownload(event) {
    event.preventDefault();

    const input = document.getElementById('inputSenhaDownload');
    const erroMsg = document.getElementById('erroSenhaDownload');
    if (!input || !downloadPendente) return;

    const senhaValida = await validarSenhaDownload(input.value);

    if (!senhaValida) {
        if (erroMsg) erroMsg.style.display = 'block';
        input.focus();
        input.select();
        return;
    }

    sessaoDownloadDesbloqueada = true;
    const { url, nomeArquivo, botao } = downloadPendente;
    fecharModalSenha();
    await baixarImagemCertificado(url, nomeArquivo, botao);
}

async function baixarImagemCertificado(url, nomeArquivo, botao) {
    if (!url) return;

    const textoOriginal = botao ? botao.innerHTML : '';
    if (botao) {
        botao.disabled = true;
        botao.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Baixando...';
    }

    try {
        const urlRaw = url
            .replace('https://github.com/', 'https://raw.githubusercontent.com/')
            .replace('/blob/', '/')
            .replace('?raw=true', '');

        const response = await fetch(urlRaw);
        if (!response.ok) {
            throw new Error(`Falha ao baixar arquivo: ${response.status}`);
        }

        const blob = await response.blob();
        const blobUrl = window.URL.createObjectURL(blob);

        const linkTemp = document.createElement('a');
        linkTemp.href = blobUrl;
        linkTemp.download = decodeURIComponent(nomeArquivo || 'certificado.png');
        document.body.appendChild(linkTemp);
        linkTemp.click();

        document.body.removeChild(linkTemp);
        window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
        console.warn('Download direto indisponível, abrindo arquivo em nova aba:', error);
        window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
        if (botao) {
            botao.disabled = false;
            botao.innerHTML = textoOriginal;
        }
    }
}

/* ==========================================================================
   RENDERIZAÇÃO DOS CARDS
   ========================================================================== */

/**
 * Escapa aspas simples para passagem segura de strings em atributos onclick.
 */
function escaparAspas(texto) {
    return String(texto || '').replace(/'/g, "\\'");
}

function renderizarFormacaoAcademica(listaFormacao) {
    const formacaoContainer = document.getElementById('formacao-academica-grid');
    if (!formacaoContainer) return;

    formacaoContainer.innerHTML = '';

    listaFormacao.forEach(item => {
        const tituloSeguro = escaparAspas(item.titulo);
        const imgHTML = item.urlArquivo
            ? `<div class="cert-img-container" onclick="abrirModalZoom('${item.urlArquivo}', '${tituloSeguro}')" title="Clique para ampliar">
                   <img src="${item.urlArquivo}" alt="Diploma ${item.titulo}" class="cert-img" loading="lazy" oncontextmenu="return false;">
                   <span class="cert-zoom-badge"><i class="fa-solid fa-magnifying-glass-plus"></i></span>
               </div>`
            : '';

        const downloadBtn = item.urlArquivo
            ? `<button type="button" class="btn-download" onclick="solicitarDownloadProtegido('${item.urlArquivo}', '${item.arquivo}', this)">
                 <i class="fa-solid fa-lock"></i> Baixar Diploma
               </button>`
            : '';

        const cardHTML = `
            <div class="cert-card" data-qualificacao-id="${item.id}">
                ${imgHTML}
                <div class="cert-info">
                    <h3 class="cert-title">${item.titulo}</h3>
                    <ul class="cert-details">
                        <li><i class="fa-solid fa-building"></i> <strong>Instituição:</strong> ${item.instituicao}</li>
                        <li><i class="fa-solid fa-graduation-cap"></i> <strong>Formação:</strong> ${item.modalidade}</li>
                        <li><i class="fa-solid fa-calendar-check"></i> <strong>Ano de Conclusão:</strong> ${item.ano}</li>
                    </ul>
                    ${downloadBtn}
                </div>
            </div>
        `;
        formacaoContainer.innerHTML += cardHTML;
    });
}

function renderizarCertificacoes(listaCertificacoes) {
    const certsContainer = document.getElementById('certificacoes-grid');
    if (!certsContainer) return;

    certsContainer.innerHTML = '';

    listaCertificacoes.forEach(cert => {
        const tituloSeguro = escaparAspas(cert.titulo);
        const imgHTML = cert.urlArquivo
            ? `<div class="cert-img-container" onclick="abrirModalZoom('${cert.urlArquivo}', '${tituloSeguro}')" title="Clique para ampliar">
                   <img src="${cert.urlArquivo}" alt="Certificado ${cert.titulo}" class="cert-img" loading="lazy" oncontextmenu="return false;">
                   <span class="cert-zoom-badge"><i class="fa-solid fa-magnifying-glass-plus"></i></span>
               </div>`
            : '';

        const downloadBtn = cert.urlArquivo
            ? `<button type="button" class="btn-download" onclick="solicitarDownloadProtegido('${cert.urlArquivo}', '${cert.arquivo}', this)">
                 <i class="fa-solid fa-lock"></i> Baixar Certificado
               </button>`
            : '';

        const cardHTML = `
            <div class="cert-card" data-qualificacao-id="${cert.id}">
                ${imgHTML}
                <div class="cert-info">
                    <h3 class="cert-title">${cert.titulo}</h3>
                    <ul class="cert-details">
                        <li><i class="fa-solid fa-building"></i> <strong>Instituição:</strong> ${cert.instituicao}</li>
                        <li><i class="fa-solid fa-clock"></i> <strong>Duração:</strong> ${cert.modalidade}</li>
                        <li><i class="fa-solid fa-calendar-check"></i> <strong>Ano de Conclusão:</strong> ${cert.ano}</li>
                    </ul>
                    ${downloadBtn}
                </div>
            </div>
        `;
        certsContainer.innerHTML += cardHTML;
    });
}