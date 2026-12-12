document.addEventListener('DOMContentLoaded', () => {
    // Intercepta o clique no botão de PDF para abrir o arquivo estático em uma nova aba de forma segura
    const btnPdf = document.querySelector('.print-btn');
    if (btnPdf) {
        btnPdf.addEventListener('click', (event) => {
            event.preventDefault();
            const pdfUrl = btnPdf.getAttribute('href');
            if (pdfUrl) {
                window.open(pdfUrl, '_blank', 'noopener,noreferrer');
            }
        });
    }

    // Carrega simultaneamente os arquivos JSON necessários para montar o currículo completo
    Promise.all([
        fetch('dadosindex.json').then(res => res.json()),
        fetch('dados-historico.json').then(res => res.json()),
        fetch('dados-certificacoes.json').then(res => res.json()),
        fetch('dados-skills.json').then(res => res.ok ? res.json() : null).catch(() => null)
    ])
    .then(([dadosIndex, dadosExperiencias, dadosCertificacoes, dadosSkills]) => {
        
        // 1. Preenchimento dos dados pessoais e de contato no cabeçalho do CV
        const perfil = dadosIndex.perfil;
        document.getElementById('cv-nome').textContent = perfil.nome;
        document.getElementById('cv-cargo').textContent = perfil.titulo;
        document.getElementById('cv-localidade').textContent = perfil.localidade;
        
        const emailElem = document.getElementById('cv-email');
        emailElem.textContent = perfil.email;
        emailElem.href = `mailto:${perfil.email}`;
        document.getElementById('cv-telefone').textContent = perfil.telefone;

        // Renderiza os parágrafos do Resumo Profissional
        const sobreContainer = document.getElementById('cv-sobre-mim');
        if (sobreContainer) {
            sobreContainer.innerHTML = '';
            perfil.sobreMim.forEach(paragrafo => {
                const p = document.createElement('p');
                p.textContent = paragrafo;
                sobreContainer.appendChild(p);
            });
        }

        // 2. Preenchimento da Linha do Tempo do Histórico Profissional
        const mapaSkills = construirMapaSkills(dadosSkills);
        const historicoContainer = document.getElementById('cv-historico-container');
        if (historicoContainer && dadosExperiencias.experiencias) {
            historicoContainer.innerHTML = '';

            dadosExperiencias.experiencias.forEach((exp, index) => {
                const item = document.createElement('div');
                item.className = 'timeline-item';

                const cargoTexto = Array.isArray(exp.cargo) ? exp.cargo.join(' · ') : exp.cargo;

                // Converte o array de descrições em parágrafos HTML
                const descricoesHTML = exp.descricoes
                    .map(desc => `<p class="job-description">${desc}</p>`)
                    .join('');

                // Suporta tanto o formato novo (skills_ids) quanto o antigo (tags)
                let tagsHTML = '';
                if (Array.isArray(exp.skills_ids) && mapaSkills.size > 0) {
                    tagsHTML = exp.skills_ids
                        .map(id => mapaSkills.get(id))
                        .filter(Boolean)
                        .map(s => `<span class="tag-pill ${s.classe}">${s.nome}</span>`)
                        .join(' ');
                } else if (Array.isArray(exp.tags)) {
                    tagsHTML = exp.tags
                        .map(t => `<span class="tag-pill ${t.classe || ''}">${t.nome}</span>`)
                        .join(' ');
                }

                // ID único para controlar o acordeão (expandir/recolher) de cada experiência
                const detailsContainerId = `details-wrapper-${index}`;

                item.innerHTML = `
                    <div class="timeline-dot"></div>
                    <div class="timeline-content">
                        <div class="timeline-header">
                            <span class="job-title">${cargoTexto}</span>
                            <span class="job-period">${exp.periodo}</span>
                        </div>
                        <div class="company-name">
                            <i class="fa-solid fa-building"></i> <strong>Empresa:</strong> ${exp.empresa}
                        </div>
                        <div class="client-name">
                            <i class="fa-solid fa-handshake"></i> <strong>Cliente:</strong> ${exp.cliente}
                        </div>
                        
                        <div class="toggle-btn-container">
                            <button class="btn-toggle-desc" onclick="toggleDetalhes('${detailsContainerId}', this)">
                                <i class="fa-solid fa-chevron-down"></i> Ver Detalhes
                            </button>
                        </div>

                        <!-- Conteúdo detalhado inicia recolhido (classe 'collapsed') na visualização web -->
                        <div id="${detailsContainerId}" class="job-details-wrapper collapsed">
                            <div class="job-descriptions-wrapper">
                                ${descricoesHTML}
                            </div>

                            ${tagsHTML ? `
                                <div class="job-skills">
                                    <strong>Competências & Tecnologias:</strong>
                                    <div class="tags-container">${tagsHTML}</div>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                `;
                historicoContainer.appendChild(item);
            });
        }

        // Normaliza as qualificações (JOIN entre qualificacoes, instituicoes e modalidades)
        const registrosQualificacoes = normalizarQualificacoes(dadosCertificacoes);

        // 3. Preenchimento dos cards de Formação Acadêmica (categoria_id === 'cat_academica')
        const formacaoContainer = document.getElementById('cv-formacao-container');
        const listaFormacao = registrosQualificacoes.filter(q => q.categoria_id === 'cat_academica');

        if (formacaoContainer && listaFormacao.length > 0) {
            formacaoContainer.innerHTML = '';

            listaFormacao.forEach(item => {
                const card = document.createElement('div');
                card.className = 'academic-card';
                card.dataset.qualificacaoId = item.id;

                card.innerHTML = `
                    <div class="card-header-info">
                        <span class="item-year">${item.ano}</span>
                        <span class="item-type">${item.modalidade}</span>
                    </div>
                    <h3 class="item-title">${item.titulo}</h3>
                    <p class="item-institution">
                        <i class="fa-solid fa-graduation-cap"></i> ${item.instituicao}
                    </p>
                `;
                formacaoContainer.appendChild(card);
            });
        }

        // 4. Preenchimento das badges de Cursos e Certificações (categoria_id === 'cat_certificacao')
        const certificacoesContainer = document.getElementById('cv-certificacoes-container');
        const listaCertificacoes = registrosQualificacoes.filter(q => q.categoria_id === 'cat_certificacao');

        if (certificacoesContainer && listaCertificacoes.length > 0) {
            certificacoesContainer.innerHTML = '';

            listaCertificacoes.forEach(item => {
                const btn = document.createElement('button');
                btn.className = 'tag-pill btn-course-tag';
                btn.type = 'button';
                btn.dataset.qualificacaoId = item.id;
                btn.title = `${item.instituicao} (${item.ano}) - ${item.modalidade}`;
                btn.textContent = item.titulo;

                certificacoesContainer.appendChild(btn);
            });
        }

        // 5. Preenchimento da lista de Objetivos
        const objetivosContainer = document.getElementById('cv-objetivos-container');
        if (objetivosContainer && dadosIndex.objetivos) {
            objetivosContainer.innerHTML = '';

            dadosIndex.objetivos.forEach(item => {
                const div = document.createElement('div');
                div.className = 'objetivo-item';
                div.innerHTML = `<i class="fa-solid ${item.icone}"></i> <span>${item.texto}</span>`;
                objetivosContainer.appendChild(div);
            });
        }

        // 6. Preenchimento das tags de Cargos Desejados
        const cargosDesejadosContainer = document.getElementById('cv-cargos-desejados-container');
        if (cargosDesejadosContainer && dadosIndex.cargosDesejados) {
            cargosDesejadosContainer.innerHTML = '';

            dadosIndex.cargosDesejados.forEach(cargo => {
                const tag = document.createElement('span');
                tag.className = 'tag-pill btn-course-tag';
                tag.textContent = cargo;
                cargosDesejadosContainer.appendChild(tag);
            });
        }

        // 7. Preenchimento dos Idiomas
        const idiomasContainer = document.getElementById('cv-idiomas-container');
        if (idiomasContainer && dadosIndex.idiomas) {
            idiomasContainer.innerHTML = '';

            dadosIndex.idiomas.forEach(item => {
                const div = document.createElement('div');
                div.className = 'idioma-item';
                div.innerHTML = `<i class="fa-solid fa-language"></i> <strong>${item.idioma}:</strong> <span>${item.nivel}</span>`;
                idiomasContainer.appendChild(div);
            });
        }

        // 8. Preenchimento dos Dados Complementares
        const dadosComplementaresContainer = document.getElementById('cv-dados-complementares-container');
        if (dadosComplementaresContainer && dadosIndex.dadosComplementares) {
            dadosComplementaresContainer.innerHTML = '';

            dadosIndex.dadosComplementares.forEach(item => {
                const div = document.createElement('div');
                div.className = 'complementar-item';
                div.innerHTML = `<i class="fa-solid ${item.icone}"></i> <span>${item.texto}</span>`;
                dadosComplementaresContainer.appendChild(div);
            });
        }

        // 9. Preenchimento do Rodapé (fallback caso script-contatos.js não preencha)
        const rodape = dadosExperiencias.rodape || {};
        const footerNomeElem = document.getElementById('footer-nome');
        const footerTituloElem = document.getElementById('footer-titulo');

        if (footerNomeElem) footerNomeElem.textContent = rodape.nome || perfil.nome;
        if (footerTituloElem) footerTituloElem.textContent = rodape.subtitulo || perfil.titulo;

        const socialContainer = document.getElementById('footer-social-container') || document.getElementById('social-container');
        if (socialContainer) {
            const redes = rodape.redesSociais || dadosIndex.redesSociais;
            if (Array.isArray(redes)) {
                socialContainer.innerHTML = '';
                redes.forEach(rede => {
                    socialContainer.innerHTML += `
                        <a href="${rede.url}" target="_blank" rel="noopener noreferrer" class="social-btn">
                            <i class="${rede.icone}"></i> ${rede.plataforma}
                        </a>`;
                });
            }
        }
    })
    .catch(error => console.error('Erro ao carregar os dados do currículo:', error));
});

/**
 * Faz o JOIN entre qualificacoes, instituicoes e modalidades do arquivo dados-certificacoes_3.json
 */
function normalizarQualificacoes(data) {
    if (!data || !Array.isArray(data.qualificacoes)) return [];

    const baseUrl = data.config?.base_url_ativos || '';
    const sufixoUrl = data.config?.sufixo_url || '';

    const mapaInstituicoes = new Map(
        (data.instituicoes || []).map(inst => [inst.id, inst.nome])
    );

    const mapaModalidades = new Map(
        (data.modalidades || []).map(mod => [mod.id, mod.descricao])
    );

    return data.qualificacoes.map(item => ({
        ...item,
        instituicao: mapaInstituicoes.get(item.instituicao_id) || 'Instituição não informada',
        modalidade: mapaModalidades.get(item.modalidade_id) || 'Modalidade não informada',
        urlArquivo: item.arquivo ? `${baseUrl}${item.arquivo}${sufixoUrl}` : ''
    }));
}

/**
 * Cria um dicionário (Map) associando cada skill.id ao seu nome e classe_tag
 */
function construirMapaSkills(skillsData) {
    const mapaSkills = new Map();
    if (!skillsData || !Array.isArray(skillsData.skills)) return mapaSkills;

    const mapaCategorias = new Map(
        (skillsData.categorias || []).map(cat => [cat.id, cat.classe_tag || 'tag'])
    );

    skillsData.skills.forEach(skill => {
        mapaSkills.set(skill.id, {
            nome: skill.nome,
            classe: mapaCategorias.get(skill.categoria_id) || 'tag'
        });
    });

    return mapaSkills;
}

/**
 * Alterna a visibilidade (expandir/recolher) dos detalhes de uma experiência profissional.
 */
function toggleDetalhes(containerId, button) {
    const wrapper = document.getElementById(containerId);
    const isCollapsed = wrapper.classList.contains('collapsed');

    if (isCollapsed) {
        wrapper.classList.remove('collapsed');
        button.classList.add('expanded');
        button.innerHTML = '<i class="fa-solid fa-chevron-up"></i> Ocultar Detalhes';
    } else {
        wrapper.classList.add('collapsed');
        button.classList.remove('expanded');
        button.innerHTML = '<i class="fa-solid fa-chevron-down"></i> Ver Detalhes';
    }
}

/**
 * Expande todas as seções recolhidas e dispara a caixa de diálogo de impressão do navegador.
 */
function imprimirEmOutraPagina() {
    const collapsedWrappers = document.querySelectorAll('.job-details-wrapper.collapsed');
    collapsedWrappers.forEach(w => w.classList.remove('collapsed'));
    
    window.print();
}