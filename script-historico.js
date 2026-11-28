document.addEventListener('DOMContentLoaded', () => {
    fetch('dados-historico.json')
        .then(response => {
            if (!response.ok) {
                throw new Error(`Erro de rede ao carregar JSON: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            renderizarTimeline(data.experiencias);
            renderizarRodape(data.rodape);
        })
        .catch(error => console.error('Erro ao inicializar histórico:', error));
});

const MESES_PT = {
    jan: 0, janeiro: 0,
    fev: 1, fevereiro: 1,
    mar: 2, março: 2, marco: 2,
    abr: 3, abril: 3,
    mai: 4, maio: 4,
    jun: 5, junho: 5,
    jul: 6, julho: 6,
    ago: 7, agosto: 7,
    set: 8, setembro: 8,
    out: 9, outubro: 9,
    nov: 10, novembro: 10,
    dez: 11, dezembro: 11
};

function parseDataPeriodo(parteStr, ehDataFinal = false) {
    const limpo = parteStr.trim().toLowerCase();

    if (
        ehDataFinal &&
        (limpo.includes('até momento') ||
         limpo.includes('ate momento') ||
         limpo.includes('atual') ||
         limpo.includes('presente') ||
         limpo.includes('hoje'))
    ) {
        const hoje = new Date();
        return { ano: hoje.getFullYear(), mes: hoje.getMonth() };
    }

    const match = limpo.match(/([a-zç]+)\s*(?:de|\/|\s|-)*\s*(\d{4})/i);
    if (!match) return null;

    const chaveMes = match[1].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const mes = MESES_PT[chaveMes] ?? MESES_PT[match[1]];
    const ano = parseInt(match[2], 10);

    if (mes === undefined || Number.isNaN(ano)) return null;
    return { ano, mes };
}

function calcularDuracaoEmMeses(periodoStr) {
    if (!periodoStr || typeof periodoStr !== 'string') return null;

    const partes = periodoStr.split(/\s*[–—-]\s*/);
    if (partes.length < 2) return null;

    const inicio = parseDataPeriodo(partes[0], false);
    const fim = parseDataPeriodo(partes[1], true);

    if (!inicio || !fim) return null;

    const totalMeses = (fim.ano - inicio.ano) * 12 + (fim.mes - inicio.mes) + 1;
    return totalMeses > 0 ? totalMeses : null;
}

function formatarAnosEMeses(totalMeses) {
    if (!totalMeses || totalMeses <= 0) return '';

    const anos = Math.floor(totalMeses / 12);
    const meses = totalMeses % 12;

    const parteAnos = anos > 0 ? (anos === 1 ? '1 ano' : `${anos} anos`) : '';
    const parteMeses = meses > 0 ? (meses === 1 ? '1 mês' : `${meses} meses`) : '';

    if (parteAnos && parteMeses) {
        return `${parteAnos} e ${parteMeses}`;
    }

    return parteAnos || parteMeses;
}

function formatarTempoCompleto(totalMeses) {
    if (!totalMeses || totalMeses <= 0) return '';

    const anosEMeses = formatarAnosEMeses(totalMeses);
    const textoMeses = totalMeses === 1 ? '1 mês' : `${totalMeses} meses`;

    if (totalMeses >= 12) {
        return `${anosEMeses} · ${textoMeses}`;
    }

    return textoMeses;
}

function gerarLinhaDoTempoCargos(exp) {
    const listaCargos = Array.isArray(exp.cargosDetalhados) && exp.cargosDetalhados.length > 0
        ? exp.cargosDetalhados
        : (Array.isArray(exp.cargo) ? exp.cargo : [exp.cargo]).map(titulo => ({
            titulo,
            periodo: exp.periodo
        }));

    const itensHTML = listaCargos.map(item => {
        const mesesCargo = calcularDuracaoEmMeses(item.periodo);
        const duracaoCargoTexto = formatarTempoCompleto(mesesCargo);

        return `
            <li class="role-timeline-item">
                <span class="role-timeline-marker"></span>
                <div class="role-timeline-info">
                    <span class="role-timeline-title">${item.titulo}</span>
                    <div class="role-timeline-meta">
                        <span class="role-timeline-period">${item.periodo}</span>
                        ${duracaoCargoTexto ? `<span class="role-timeline-duration"><i class="fa-regular fa-clock"></i> ${duracaoCargoTexto}</span>` : ''}
                    </div>
                </div>
            </li>
        `;
    }).join('');

    return `
        <div class="role-timeline-box">
            <div class="role-timeline-heading">
                <i class="fa-solid fa-timeline"></i> Linha do Tempo por Cargo Ocupado
            </div>
            <ul class="role-timeline-list">
                ${itensHTML}
            </ul>
        </div>
    `;
}

function renderizarTimeline(experiencias) {
    const timelineContainer = document.getElementById('timeline-container');
    if (!timelineContainer || !experiencias) return;

    timelineContainer.innerHTML = '';

    experiencias.forEach(exp => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'timeline-item';

        const clienteTexto = (exp.cliente && exp.cliente.trim() !== '') ? exp.cliente : 'Preencha';
        const cargoTexto = Array.isArray(exp.cargo) ? exp.cargo.join(' · ') : exp.cargo;

        // Mantém o cálculo do período total da experiência no cabeçalho
        const mesesTotais = calcularDuracaoEmMeses(exp.periodo);
        const duracaoTotalFormatada = formatarTempoCompleto(mesesTotais);

        const linhaDoTempoCargosHTML = gerarLinhaDoTempoCargos(exp);

        const descricoesHTML = exp.descricoes
            ? exp.descricoes.map(desc => `<p class="job-description">${desc}</p>`).join('')
            : '';

        const tagsHTML = exp.tags
            ? exp.tags.map(tag => `<span class="tag-pill ${tag.classe}">${tag.nome}</span>`).join('')
            : '';

        itemDiv.innerHTML = `
            <div class="timeline-dot"></div>
            <div class="timeline-content">
                <div class="timeline-header">
                    <h3 class="job-title">${cargoTexto}</h3>
                    <div class="period-wrapper">
                        <span class="job-period"><i class="fa-solid fa-calendar-days"></i> ${exp.periodo}</span>
                        ${duracaoTotalFormatada ? `<span class="job-months">Total: ${duracaoTotalFormatada}</span>` : ''}
                    </div>
                </div>
                <h4 class="company-name"><i class="fa-solid fa-building"></i> <strong>Empresa:</strong> ${exp.empresa}</h4>
                <h5 class="client-name" style="margin-bottom: 12px; color: #555;"><i class="fa-solid fa-handshake"></i> <strong>Cliente:</strong> ${clienteTexto}</h5>
                ${linhaDoTempoCargosHTML}
                ${descricoesHTML}
                <div class="tags-container">
                    ${tagsHTML}
                </div>
            </div>
        `;

        timelineContainer.appendChild(itemDiv);
    });
}

function renderizarRodape(rodape) {
    if (!rodape) return;

    const footerNome = document.getElementById('footer-nome');
    const footerTitulo = document.getElementById('footer-titulo');
    const footerSocial = document.getElementById('footer-social-container');

    if (footerNome) footerNome.textContent = rodape.nome;
    if (footerTitulo) footerTitulo.textContent = rodape.subtitulo;

    if (footerSocial && rodape.redesSociais) {
        footerSocial.innerHTML = '';
        rodape.redesSociais.forEach(rede => {
            footerSocial.innerHTML += `
                <a href="${rede.url}" target="_blank" class="social-btn">
                    <i class="${rede.icone}"></i> ${rede.plataforma}
                </a>
            `;
        });
    }
}
