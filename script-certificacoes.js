document.addEventListener('DOMContentLoaded', () => {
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
 * além de montar a URL completa do arquivo a partir de config.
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

function renderizarFormacaoAcademica(listaFormacao) {
    const formacaoContainer = document.getElementById('formacao-academica-grid');
    if (!formacaoContainer) return;

    formacaoContainer.innerHTML = '';

    listaFormacao.forEach(item => {
        const downloadBtn = item.urlArquivo
            ? `<a href="${item.urlArquivo}" download target="_blank" rel="noopener noreferrer" class="btn-download">
                 <i class="fa-solid fa-download"></i> Baixar Certificado
               </a>`
            : '';

        const cardHTML = `
            <div class="cert-card" data-qualificacao-id="${item.id}">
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
        const imgHTML = cert.urlArquivo
            ? `<div class="cert-img-container">
                   <img src="${cert.urlArquivo}" alt="Certificado ${cert.titulo}" class="cert-img" loading="lazy">
               </div>`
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
                </div>
            </div>
        `;
        certsContainer.innerHTML += cardHTML;
    });
}