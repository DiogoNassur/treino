// Telas: o treino (principal) e a edição. Cada botão tem data-acao="nome", tratado em `acoes`.
'use strict';

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const tela = $('#tela'), folha = $('#folha');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const idFigura = (ex, etapa) => (ex.id === 'barra' && etapa?.tipo === 'tempo' ? 'hang' : ex.id);
let visto = null; // circuito escolhido na tela; null = o da vez

// ---------- Telas ----------
function render() {
  if (location.hash === '#editar') telaEditar(); else telaTreino();
}
addEventListener('hashchange', () => { if (folha.open) folha.close(); render(); scrollTo(0, 0); });

function minutos(exs) {
  const volta = exs.flatMap((x) => x.etapas).reduce((t, e) => t + estado.troca + (e.tipo === 'tempo' ? e.seg : estado.janela), 0);
  return Math.round((volta * estado.voltas + estado.descanso * (estado.voltas - 1)) / 60);
}

function telaTreino() {
  const c = visto || daVez(), exs = doCircuito(c), parado = Guia.emAndamento();
  tela.innerHTML = `
    <div class="linha"><h1 class="cresce">Circuito ${c}</h1>
      <div class="abas" role="group" aria-label="Circuito">${CIRCUITOS.map((x) => `<button data-acao="ver" data-c="${x}" aria-pressed="${x === c}">${x}</button>`).join('')}</div></div>
    <ol class="lista">${exs.map((x) => `<li><button data-acao="exercicio" data-id="${esc(x.id)}">
      <span class="cresce"><b>${esc(x.nome)}</b><span class="suave">${esc(x.alvo)}</span></span><span class="mini"></span></button></li>`).join('')}</ol>
    <div class="linha voltas"><span class="cresce">Voltas</span>
      <button data-acao="voltas" data-n="-1" aria-label="Menos voltas" ${estado.voltas <= 1 ? 'disabled' : ''}>−</button><b>${estado.voltas}</b>
      <button data-acao="voltas" data-n="1" aria-label="Mais voltas" ${estado.voltas >= 9 ? 'disabled' : ''}>+</button></div>
    <div class="abas modo" role="group" aria-label="Troca de exercício">${[['tempo', 'Por tempo'], ['reps', 'Por repetições']].map(([m, n]) => `<button data-acao="modo" data-m="${m}" aria-pressed="${estado.modo === m}">${n}</button>`).join('')}</div>
    <p class="suave centro">${porTempo() ? `O bip troca o exercício sozinho. Cerca de ${minutos(exs)} min.` : 'Você toca em “Terminei” para passar.'}</p>
    ${parado ? `<button class="principal forca" data-acao="continuar">Continuar treino ${parado}</button>` : ''}
    ${exs.length ? `<button class="principal ${parado ? '' : 'forca'}" data-acao="comecar" data-c="${c}">${parado ? 'Começar do zero' : 'Começar'}</button>` : ''}
    <a class="texto" href="#editar">Editar treino</a>`;
  tela.querySelectorAll('.mini').forEach((m, i) => { const f = Figuras.criar(exs[i].id); if (f) m.append(f); });
}

function telaEditar() {
  tela.innerHTML = `<div class="linha"><h1 class="cresce">Editar treino</h1><a class="botao" href="#">Voltar</a></div>
    ${CIRCUITOS.map((c) => { const exs = doCircuito(c); return `<section class="cartao"><h2>Circuito ${c}</h2>${exs.map((x, i) =>
    `<div class="item"><button class="abrir" data-acao="editar" data-id="${esc(x.id)}">${esc(x.nome)}</button>
      <button class="mover" data-acao="subir" data-id="${esc(x.id)}" ${i ? '' : 'disabled'} aria-label="Subir ${esc(x.nome)}">↑</button></div>`).join('')}
      <button class="largo" data-acao="novo" data-c="${c}">Adicionar exercício</button></section>`; }).join('')}
    <section class="cartao" id="tempos">${campoNum('descanso', 'Descanso entre voltas (s)', estado.descanso)}${campoNum('janela', 'Por tempo: duração de cada exercício (s)', estado.janela)}${campoNum('troca', 'Por tempo: troca entre exercícios (s)', estado.troca)}${campoNum('preparo', 'Por repetições: preparo (s)', estado.preparo)}</section>
    <button class="texto" data-acao="restaurar">Restaurar treino padrão</button>`;
}

// ---------- Folhas ----------
const campoTxt = (nome, rotulo, v, max = 200) => `<label class="campo"><span>${rotulo}</span><input name="${nome}" maxlength="${max}" autocomplete="off" value="${esc(v)}"></label>`;
const campoNum = (nome, rotulo, v) => `<label class="campo"><span>${rotulo}</span><input name="${nome}" type="number" inputmode="numeric" min="0" max="600" value="${Number(v)}"></label>`;
const lerNum = (i, min, max) => Math.min(max, Math.max(min, Math.round(Number(i.value)) || 0));

function abrirFolha(titulo, corpo) {
  folha.innerHTML = `<div class="topo"><h2 id="tituloFolha" class="cresce">${esc(titulo)}</h2><button class="fechar" data-acao="fechar" aria-label="Fechar">✕</button></div><div class="corpo">${corpo}</div>`;
  if (!folha.open) folha.showModal();
  folha.scrollTop = 0;
}
folha.addEventListener('click', (e) => { if (e.target === folha) folha.close(); });

function folhaExercicio(x) {
  const info = Figuras.info(x.id), inicio = performance.now(), e = x.etapas[0];
  abrirFolha(x.nome, `<div class="lugar-figura"></div><p class="alvo">${esc(x.alvo)}</p>
    ${info ? `<ol class="como">${info.como.map((t) => `<li>${t}</li>`).join('')}</ol>` : ''}
    ${x.dica ? `<p class="suave">${esc(x.dica)}</p>` : ''}
    <a class="botao largo" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(info ? info.busca : `${x.nome} execução correta`)}">Ver vídeos no YouTube</a>`);
  const f = Figuras.criar(x.id, () => Figuras.posicao((performance.now() - inicio) / 1000, e.desce, e.sobe));
  if (f) $('.lugar-figura', folha).append(f);
}

let rascunho;
function folhaEditar(x, novo) {
  rascunho = { x: clonar(x), novo };
  abrirFolha(novo ? 'Novo exercício' : 'Editar exercício', `${campoTxt('nome', 'Nome', x.nome, 60)}${campoTxt('alvo', 'Meta', x.alvo)}${campoTxt('dica', 'Dica (opcional)', x.dica)}
    ${x.etapas.map((e, i) => `<fieldset><legend>${esc(e.rotulo || 'No treino guiado')}</legend>
      <label class="campo"><span>Tipo</span><select name="tipo${i}"><option value="reps" ${e.tipo === 'reps' ? 'selected' : ''}>Repetições, com ritmo</option><option value="tempo" ${e.tipo === 'tempo' ? 'selected' : ''}>Tempo, com contagem</option></select></label>
      <div class="so-tempo">${campoNum(`seg${i}`, 'Duração (s)', e.seg)}</div>
      <div class="so-reps">${campoTxt(`faixa${i}`, 'Repetições (ex.: 10–15)', e.faixa, 30)}<div class="dupla">${campoNum(`desce${i}`, 'Descida (s)', e.desce)}${campoNum(`sobe${i}`, 'Subida (s)', e.sobe)}</div></div></fieldset>`).join('')}
    <button class="principal" data-acao="salvar">Salvar</button>${novo ? '' : '<button class="texto" data-acao="excluir">Excluir exercício</button>'}`);
}

// ---------- Ações ----------
const achar = (id) => estado.exercicios.findIndex((x) => x.id === id);
const acoes = {
  ver: (b) => { visto = b.dataset.c; render(); },
  voltas: (b) => { estado.voltas += Number(b.dataset.n); salvar(); render(); },
  modo: (b) => { estado.modo = b.dataset.m; salvar(); render(); },
  comecar: (b) => { visto = null; Guia.comecar(b.dataset.c); },
  continuar: () => { visto = null; Guia.continuar(); },
  guia: (b) => Guia.botao(b.dataset.b),
  exercicio: (b) => folhaExercicio(estado.exercicios[achar(b.dataset.id)]),
  fechar: () => folha.close(),
  editar: (b) => folhaEditar(estado.exercicios[achar(b.dataset.id)]),
  novo: (b) => folhaEditar({ id: `x${Date.now().toString(36)}`, circuito: b.dataset.c, nome: '', alvo: '', dica: '', etapas: [reps('')] }, true),
  subir: (b) => {
    const l = estado.exercicios, i = achar(b.dataset.id);
    let k = i - 1; while (l[k].circuito !== l[i].circuito) k--;
    [l[k], l[i]] = [l[i], l[k]]; salvar(); render();
  },
  salvar: () => {
    const { x, novo } = rascunho, c = (n) => $(`[name=${n}]`, folha), v = (n) => c(n).value.trim();
    if (!v('nome')) return c('nome').focus();
    Object.assign(x, { nome: v('nome'), alvo: v('alvo'), dica: v('dica') });
    x.etapas.forEach((e, i) => Object.assign(e, { tipo: v(`tipo${i}`), faixa: v(`faixa${i}`), seg: lerNum(c(`seg${i}`), 1, 600), desce: lerNum(c(`desce${i}`), 0, 30), sobe: lerNum(c(`sobe${i}`), 0, 30) }));
    if (novo) estado.exercicios.push(x); else estado.exercicios[achar(x.id)] = x;
    salvar(); folha.close(); render();
  },
  excluir: () => {
    if (!confirm(`Excluir "${rascunho.x.nome}" do treino?`)) return;
    estado.exercicios.splice(achar(rascunho.x.id), 1); salvar(); folha.close(); render();
  },
  restaurar: () => {
    if (!confirm('Voltar ao treino padrão? Suas edições nos exercícios serão perdidas.')) return;
    estado.exercicios = clonar(TREINO_PADRAO); salvar(); render();
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-acao]');
  if (b && !b.disabled) acoes[b.dataset.acao](b);
});
tela.addEventListener('change', (e) => {
  if (!e.target.closest('#tempos')) return;
  estado[e.target.name] = e.target.value = lerNum(e.target, 1, 600); salvar();
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
