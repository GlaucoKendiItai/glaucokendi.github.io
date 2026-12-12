// Inicializa o cálculo e a renderização do tempo acumulado por cargo após o carregamento do DOM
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

// Dicionário de mapeamento de nomes e abreviações de meses para índices base-0 (0 = Jan, 11 = Dez)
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

/**
 * Converte uma string de data (ex: "Jan/2020" ou "Atual") em um objeto { ano, mes }.
 * @param {string} parteStr - Texto representando o início ou fim do período.
 * @param {boolean} ehDataFinal - Indica se a string refere-se à data de término.
 * @returns {{ano: number, mes: number} | null}
 */
function parseDataPeriodo(parteStr, ehDataFinal = false) {
    const limpo = parteStr.trim().toLowerCase();

    // Se for data final e indicar vínculo ativo, utiliza o mês e ano atuais do sistema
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

    // Extrai o nome do mês e os 4 dígitos do ano via expressão regular
    const match = limpo.match(/([a-zç]+)\s*(?:de|\/|\s|-)*\s*(\d{4})/i);
    if (!match) return null;

    // Remove acentos (ex: "março" -> "marco") para buscar no MESES_MAP
    const chaveMes = match[1].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const mes = MESES_MAP[chaveMes];
    const ano = parseInt(match[2], 10);

    if (mes === undefined || Number.isNaN(ano)) return null;
    return { ano, mes };
}

/**
 * Calcula a duração total em meses de uma faixa de período (ex: "Jan/2021 - Dez/2021").
 * Utiliza contagem inclusiva (+ 1 mês).
 * @param {string} periodoStr
 * @returns {number} Total de meses trabalhados.
 */
function calcularMesesDoPeriodo(periodoStr) {
    if (!periodoStr || typeof periodoStr !== 'string') return 0;

    // Divide a string considerando hífen, meia-risca (–) ou travessão (—)
    const partes = periodoStr.split(/\s*[–—-]\s*/);
    if (partes.length < 2) return 0;

    const inicio = parseDataPeriodo(partes[0], false);
    const fim = parseDataPeriodo(partes[1], true);

    if (!inicio || !fim) return 0;

    const totalMeses = (fim.ano - inicio.ano) * 12 + (fim.mes - inicio.mes) + 1;
    return totalMeses > 0 ? totalMeses : 0;
}

/**
 * Formata um número inteiro de meses para texto legível (ex: 26 -> "2 anos e 2 meses").
 * @param {number} totalMeses
 * @returns {string}
 */
function formatarMesesParaTexto(totalMeses) {
    const anos = Math.floor(totalMeses / 12);
    const meses = totalMeses % 12;
    const resultado = [];
    
    if (anos > 0) resultado.push(`${anos} ${anos === 1 ? 'ano' : 'anos'}`);
    if (meses > 0) resultado.push(`${meses} ${meses === 1 ? 'mês' : 'meses'}`);
    
    return resultado.length > 0 ? resultado.join(' e ') : '0 meses';
}

/**
 * Agrupa nomenclaturas semelhantes de cargos sob um título padronizado para consolidar os tempos.
 * @param {string} tituloOriginal
 * @returns {string}
 */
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

/**
 * Percorre todas as experiências do JSON, soma os meses por cargo padronizado
 * e retorna um objeto ordenado do maior tempo para o menor.
 * @param {Object} dados - Objeto JSON carregado de dados-historico.json
 * @returns {Object}
 */
function calcularExperienciaPorCargo(dados) {
    const acmCargos = {};

    dados.experiencias.forEach(exp => {
        // Utiliza 'cargosDetalhados' caso exista subdivisão de cargos na mesma empresa;
        // caso contrário, usa o cargo principal e o período geral da experiência.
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

    // Ordena as entradas em ordem decrescente de meses acumulados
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

/**
 * Injeta os cards de tempo acumulado por cargo no container '#cargoExperienceGrid'.
 * @param {Object} experienciaAcumulada
 */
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