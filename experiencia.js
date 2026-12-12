document.addEventListener('DOMContentLoaded', async () => {
    try {
        const resposta = await fetch('dados-historico.json');
        if (!resposta.ok) throw new Error('Erro ao carregar os dados de histórico.');
        
        const dadosCurriculo = await resposta.json();
        const experienciaAcumulada = calcularExperienciaPorCargo(dadosCurriculo);
        
        renderizarExperienciaPorCargo(experienciaAcumulada);
    } catch (erro) {
        console.error("Erro ao processar experiência por cargo:", erro);
    }
});

const MESES_MAP = {
    jan: 0, janeiro: 0,
    fev: 1, fevereiro: 1,
    mar: 2, marco: 2,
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
    const mes = MESES_MAP[chaveMes];
    const ano = parseInt(match[2], 10);

    if (mes === undefined || Number.isNaN(ano)) return null;
    return { ano, mes };
}

function calcularMesesDoPeriodo(periodoStr) {
    if (!periodoStr || typeof periodoStr !== 'string') return 0;

    const partes = periodoStr.split(/\s*[–—-]\s*/);
    if (partes.length < 2) return 0;

    const inicio = parseDataPeriodo(partes[0], false);
    const fim = parseDataPeriodo(partes[1], true);

    if (!inicio || !fim) return 0;

    // Mesma regra inclusiva usada em script-historico.js
    const totalMeses = (fim.ano - inicio.ano) * 12 + (fim.mes - inicio.mes) + 1;
    return totalMeses > 0 ? totalMeses : 0;
}

function formatarMesesParaTexto(totalMeses) {
    const anos = Math.floor(totalMeses / 12);
    const meses = totalMeses % 12;
    const resultado = [];
    
    if (anos > 0) resultado.push(`${anos} ${anos === 1 ? 'ano' : 'anos'}`);
    if (meses > 0) resultado.push(`${meses} ${meses === 1 ? 'mês' : 'meses'}`);
    
    return resultado.length > 0 ? resultado.join(' e ') : '0 meses';
}

function padronizarTituloCargo(tituloOriginal) {
    const titulo = tituloOriginal.trim();
    const lower = titulo.toLowerCase();

    if (lower.includes("scrum master") || lower.includes("gerente de projetos ágeis")) {
        return "Scrum Master";
    }
    if (lower.includes("gerente de projetos")) {
        return "Gerência de Projetos";
    }
    if (lower.includes("analista de sistemas") || lower.includes("analista de requisitos")) {
        return "Analista de Requisitos e Negócios";
    }
    if (lower.includes("product owner")) {
        return "Product Owner (PO)";
    }

    return titulo;
}

function calcularExperienciaPorCargo(dados) {
    const acmCargos = {};

    dados.experiencias.forEach(exp => {
        // Prioriza cargosDetalhados (titulo + periodo específico). 
        // Faz fallback para exp.cargo + exp.periodo caso algum item futuro não tenha cargosDetalhados.
        const listaCargos = Array.isArray(exp.cargosDetalhados) && exp.cargosDetalhados.length > 0
            ? exp.cargosDetalhados
            : (Array.isArray(exp.cargo) ? exp.cargo : [exp.cargo]).map(titulo => ({
                titulo,
                periodo: exp.periodo
            }));

        listaCargos.forEach(item => {
            if (!item.titulo || !item.periodo) return;

            const mesesCargo = calcularMesesDoPeriodo(item.periodo);
            const cargoChave = padronizarTituloCargo(item.titulo);

            if (!acmCargos[cargoChave]) {
                acmCargos[cargoChave] = 0;
            }
            acmCargos[cargoChave] += mesesCargo;
        });
    });

    // Ordena os cargos do maior tempo de experiência para o menor
    const cargosOrdenados = Object.entries(acmCargos)
        .sort(([, mesesA], [, mesesB]) => mesesB - mesesA);

    const resultadoFinal = {};
    for (const [cargo, totalMeses] of cargosOrdenados) {
        resultadoFinal[cargo] = {
            totalMeses,
            tempoFormatado: formatarMesesParaTexto(totalMeses)
        };
    }

    return resultadoFinal;
}

function renderizarExperienciaPorCargo(experienciaAcumulada) {
    const container = document.getElementById('cargoExperienceGrid');
    if (!container) return;

    container.innerHTML = '';

    for (const [cargo, info] of Object.entries(experienciaAcumulada)) {
        const card = document.createElement('div');
        card.className = 'info-box';
        card.innerHTML = `
            <h3><i class="fa-solid fa-briefcase"></i> ${cargo}</h3>
            <p style="font-size: 1.05rem; font-weight: 600; color: var(--primary-accent); margin-top: 0.5rem;">
                ${info.tempoFormatado} <span style="font-size: 0.85rem; font-weight: 400; color: var(--text-light);">(${info.totalMeses} ${info.totalMeses === 1 ? 'mês' : 'meses'})</span>
            </p>
        `;
        container.appendChild(card);
    }
}