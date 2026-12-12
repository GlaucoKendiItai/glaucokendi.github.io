// Variáveis globais para armazenar os projetos e o dicionário de skills carregados via JSON
let projectsData = {};
let skillsMap = new Map();

// Função assíncrona para carregar projetos e catálogo de skills simultaneamente
async function loadProjectsData() {
    try {
        const [projResponse, skillsResponse] = await Promise.all([
            fetch('projetos.json'),
            fetch('dados-skills.json')
        ]);

        if (!projResponse.ok) {
            throw new Error(`Erro ao carregar projetos.json: ${projResponse.statusText}`);
        }
        if (!skillsResponse.ok) {
            throw new Error(`Erro ao carregar dados-skills: ${skillsResponse.statusText}`);
        }

        projectsData = await projResponse.json();
        const skillsData = await skillsResponse.json();
        skillsMap = buildSkillsMap(skillsData);
        
        // Inicializa os elementos da interface após carregar os dados com sucesso
        updateProjectsCounter();
        renderCompanyButtons();
    } catch (error) {
        console.error("Não foi possível carregar os dados dos projetos:", error);
    }
}

// Constrói um Map (id -> { id, nome, classe }) a partir do JSON de skills
function buildSkillsMap(skillsData) {
    const categoriasMap = new Map();
    if (Array.isArray(skillsData.categorias)) {
        skillsData.categorias.forEach(cat => {
            categoriasMap.set(cat.id, cat.classe_tag || 'tag');
        });
    }

    const map = new Map();
    if (Array.isArray(skillsData.skills)) {
        skillsData.skills.forEach(skill => {
            map.set(skill.id, {
                id: skill.id,
                nome: skill.nome,
                classe: categoriasMap.get(skill.categoria_id) || 'tag'
            });
        });
    }
    return map;
}

// Retorna o total de projetos cadastrados
function getProjectsCount() {
    return Object.keys(projectsData).length;
}

// Atualiza dinamicamente o contador na página
function updateProjectsCounter() {
    const counterElement = document.getElementById('projectsCounter');
    if (counterElement) {
        counterElement.innerText = `Total de projetos atuados: ${getProjectsCount()}`;
    }
}

// Obtém e agrupa as empresas com a contagem de projetos
function getCompaniesData() {
    const companies = {};
    Object.keys(projectsData).forEach(id => {
        const comp = projectsData[id].company;
        if (!companies[comp]) {
            companies[comp] = 0;
        }
        companies[comp]++;
    });
    return companies;
}

// Renderiza os botões de seleção das empresas
function renderCompanyButtons() {
    const container = document.getElementById('companyButtons');
    if (!container) return;

    const companies = getCompaniesData();
    container.innerHTML = '';

    Object.keys(companies).forEach(companyName => {
        const btn = document.createElement('button');
        btn.className = 'company-btn';
        btn.innerHTML = `<i class="fa-solid fa-building"></i> ${companyName} <span class="badge">${companies[companyName]}</span>`;
        btn.onclick = () => selectCompany(companyName, btn);
        container.appendChild(btn);
    });
}

// Mapeamento do tempo de atuação em cada empresa
const tempoEmpresas = {
    "UnB": "3 anos e 4 meses",
    "CTIS": "5 anos e 8 meses",
    "VERT": "1 mês",
    "MONTREAL": "2 anos e 4 meses",
    "DATAINFO": "3 meses",
    "GLOBAL HITSS": "4 anos e 2 meses",
    "QINTESS": "1 ano",
    "FioTEC": "1 ano",
    "Certsys": "3 meses"
};

function selectCompany(companyName, activeBtn) {
    document.querySelectorAll('.company-btn').forEach(btn => btn.classList.remove('active'));
    if (activeBtn) activeBtn.classList.add('active');

    const listContainer = document.getElementById('projectsListContainer');
    const titleElement = document.getElementById('selectedCompanyTitle');
    const listElement = document.getElementById('projectsSimpleList');

    const tempoDePermanencia = tempoEmpresas[companyName] ? ` (Tempo de atuação: ${tempoEmpresas[companyName]})` : '';

    titleElement.innerHTML = `Projetos vinculados: <strong>${companyName}</strong> <span style="font-size: 0.85rem; color: var(--text-light); font-weight: normal;">${tempoDePermanencia}</span>`;
    
    listElement.innerHTML = '';

    Object.keys(projectsData).forEach(id => {
        const project = projectsData[id];
        if (project.company === companyName) {
            const li = document.createElement('li');
            li.innerHTML = `
                <a href="#" class="project-modal-link" onclick="openProjectModal('${id}'); return false;">
                    <i class="fa-solid fa-microchip"></i>
                    <span><strong>${project.title}</strong> — ${project.allocation}</span>
                </a>
            `;
            listElement.appendChild(li);
        }
    });

    listContainer.style.display = 'block';
}

function openProjectModal(projectId) {
    const data = projectsData[projectId];
    if (!data) return;

    document.getElementById('modalProjectTitle').innerText = data.title;

    let metaContainer = document.getElementById('modalProjectMeta');
    if (!metaContainer) {
        metaContainer = document.createElement('div');
        metaContainer.id = 'modalProjectMeta';
        metaContainer.className = 'project-meta-info';
        
        const titleElement = document.getElementById('modalProjectTitle');
        titleElement.parentNode.insertBefore(metaContainer, titleElement.nextSibling);
    }
    
    metaContainer.innerHTML = `
        <p><strong>Empresa / Consultoria:</strong> ${data.company}</p>
        <p><strong>Alocação / Cliente Final:</strong> ${data.allocation}</p>
    `;

    const rolesContainer = document.getElementById('modalProjectRoles');
    rolesContainer.innerHTML = '';
    data.roles.forEach(role => {
        const tag = document.createElement('span');
        tag.className = 'role-tag';
        tag.innerText = role;
        rolesContainer.appendChild(tag);
    });

    // Renderização das Skills Aplicadas buscando pelo ID em dados-skills
    const skillsContainer = document.getElementById('modalProjectSkills');
    if (skillsContainer) {
        skillsContainer.innerHTML = '';

        if (Array.isArray(data.skills_ids) && data.skills_ids.length > 0) {
            data.skills_ids.forEach(skillId => {
                const skillObj = skillsMap.get(skillId);
                if (skillObj) {
                    const tag = document.createElement('span');
                    tag.className = `tag-pill ${skillObj.classe}`;
                    tag.dataset.skillId = skillObj.id;
                    tag.innerText = skillObj.nome;
                    skillsContainer.appendChild(tag);
                }
            });
        } else if (Array.isArray(data.skills) && data.skills.length > 0) {
            // Fallback caso algum projeto ainda utilize o array antigo de strings
            data.skills.forEach(skillName => {
                const tag = document.createElement('span');
                tag.className = 'skill-tag';
                tag.innerText = skillName;
                skillsContainer.appendChild(tag);
            });
        }
    }

    document.getElementById('modalProjectDescription').innerText = data.description;

    const numericPercentage = parseInt(data.deliveryPercentage.replace(/[^0-9]/g, ''), 10);
    let colorClass = '';

    if (numericPercentage === 100) {
        colorClass = 'text-success';
    } else if (numericPercentage >= 50 && numericPercentage <= 99) {
        colorClass = 'text-warning';
    } else {
        colorClass = 'text-danger';
    }

    const deliveryContainer = document.getElementById('modalProjectDelivery');
    deliveryContainer.innerHTML = `
        <i class="fa-solid fa-chart-line"></i>
        <span><strong>Entrega:</strong> <span class="${colorClass}">${data.deliveryPercentage}</span> &nbsp;|&nbsp; <strong>Avaliação / Resultado:</strong> ${data.evaluation}</span>
    `;

    document.getElementById('projectModalOverlay').classList.add('active');
}

function closeProjectModal() {
    document.getElementById('projectModalOverlay').classList.remove('active');
}

// Inicia o carregamento dos JSONs assim que o DOM estiver pronto
document.addEventListener('DOMContentLoaded', () => {
    loadProjectsData();
});

document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
        closeProjectModal();
    }
});