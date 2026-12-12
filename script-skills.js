document.addEventListener('DOMContentLoaded', () => {
    fetch('dados-skills.json')
        .then(response => {
            if (!response.ok) {
                throw new Error(`Erro ao carregar os dados: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            renderizarSkills(data.categorias, data.skills);
        })
        .catch(error => console.error('Erro no carregamento das skills:', error));
});

function renderizarSkills(categorias, skills) {
    const container = document.getElementById('skills-container');
    if (!container || !categorias || !skills) return;

    container.innerHTML = '';

    categorias.forEach(categoria => {
        // Filtra as skills pertencentes a esta categoria (JOIN via categoria_id)
        const skillsDaCategoria = skills.filter(skill => skill.categoria_id === categoria.id);

        // Evita renderizar um card vazio caso uma categoria ainda não tenha skills
        if (skillsDaCategoria.length === 0) return;

        const cardDiv = document.createElement('div');
        cardDiv.className = 'card';
        cardDiv.dataset.categoriaId = categoria.id;

        const tagsHTML = skillsDaCategoria
            .map(skill => `<span class="tag-pill ${categoria.classe_tag}" data-skill-id="${skill.id}">${skill.nome}</span>`)
            .join('');

        cardDiv.innerHTML = `
            <h2 class="section-title">
                <i class="${categoria.icone}"></i> ${categoria.titulo}
            </h2>
            <div class="skills-tags-wrapper">
                ${tagsHTML}
            </div>
        `;

        container.appendChild(cardDiv);
    });
}