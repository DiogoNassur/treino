// Telas e ações. Cada botão tem data-acao="nome", tratado em `acoes`.
'use strict';

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const tela = $('#tela'), folha = $('#folha'), aviso = $('#aviso');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const ICONES = {
  forca: '<path d="M7 12h10M4 9v6M7 6v12M17 6v12M20 9v6"/>',
  corrida: '<circle cx="15" cy="4.5" r="1.8"/><path d="M6 9l4-2 4 2-3 5 4 3v5M11 14l-2 4H4M14 9l2 3h4"/>',
  descanso: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5 7.5 7.5 0 1 0 19 14.5z"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  hoje: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  calendario: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  evolucao: '<path d="M4 17l5-5 4 3 7-8"/>',
  ajustes: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
};
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;

let mes = hoje().slice(0, 7);
let periodo = 90;
let exercicioGrafico = null;
let diaAberto = hoje();
let circuitoVisto = null; // null = o da vez
let circuitoFolha = 'A';
let rascunho = null; // exercício em edição nos Ajustes

// ---------- Navegação (pelo #, para o botão voltar do Android funcionar) ----------
const SECOES = [['hoje', 'Hoje'], ['calendario', 'Calendário'], ['evolucao', 'Evolução'], ['ajustes', 'Ajustes']];

function render() {
  document.documentElement.dataset.tema = estado.config.tema;
  $('meta[name=theme-color]').content = estado.config.tema === 'claro' ? '#f4f4f4' : '#0b0b0b';
  const [secao, arg] = location.hash.slice(1).split('/');
  const atual = secao === 'dia' ? 'calendario' : SECOES.some(([s]) => s === secao) ? secao : 'hoje';
  $('#nav').innerHTML = SECOES.map(([s, nome]) =>
    `<a href="#${s}" ${s === atual ? 'aria-current="page"' : ''}>${ic(s)}${nome}</a>`).join('');
  if (secao === 'dia' && eData(arg) && arg <= hoje()) telaDia(arg);
  else ({ hoje: () => telaDia(hoje()), calendario: telaCalendario, evolucao: telaEvolucao, ajustes: telaAjustes })[atual]();
}
addEventListener('hashchange', () => { circuitoVisto = null; if (folha.open) folha.close(); render(); scrollTo(0, 0); });

// ---------- Hoje / um dia ----------
function resumoSemana(data) {
  const ini = inicioSemana(data), c = contar(ini, somarDias(ini, 6)), { min, max } = estado.config.meta;
  const cores = [];
  for (let i = 0; i < 7; i++) {
    const d = estado.dias[somarDias(ini, i)];
    if (d?.forca) cores.push('forca');
    if (d?.corrida) cores.push('corrida');
  }
  while (cores.length < max) cores.push('');
  const frase = !c.treinos ? 'Qualquer treino conta.'
    : c.treinos < min ? `${plural(c.dias, 'dia', 'dias')} em movimento.`
      : c.treinos <= max ? 'Você está na sua meta da semana.' : 'Acima da meta. Descanso também faz parte.';
  const doMes = contar(`${data.slice(0, 7)}-01`, `${data.slice(0, 7)}-31`);
  return `<section class="cartao">
    <div class="linha"><h2 class="cresce">${c.treinos ? `${plural(c.treinos, 'treino', 'treinos')} na semana` : 'Semana aberta'}</h2>
      <span class="suave">meta: ${min === max ? min : `${min} a ${max}`}</span></div>
    <div class="trilho" aria-hidden="true">${cores.map((x) => `<i class="${x}"></i>`).join('')}</div>
    <p class="suave">${frase}${doMes.dias ? ` No mês: ${plural(doMes.dias, 'dia', 'dias')} de treino.` : ''}</p></section>`;
}

function escalaBotoes(campo, nome, valor) {
  const b = Array.from({ length: 11 }, (_, n) =>
    `<button data-acao="nota" data-campo="${campo}" data-n="${n}" aria-pressed="${valor === n}">${n}</button>`).join('');
  return `<p>${nome}</p><div class="escala" role="group" aria-label="${nome}" style="--cor:var(--${campo})">${b}${valor === undefined ? '' :
    `<button data-acao="nota" data-campo="${campo}" data-n="${valor}" class="suave" aria-label="Limpar ${nome}">limpar</button>`}</div>`;
}

function resumoForca(f) {
  const n = Object.keys(f.valores || {}).length;
  return plural(f.voltas, 'volta', 'voltas') + (n ? ` · ${plural(n, 'exercício anotado', 'exercícios anotados')}` : '');
}
const resumoCorrida = (c) => `${fmtNum(c.km)} km · ${fmtTempo(c.seg)} · ${fmtTempo(c.seg / c.km)}/km`;

function telaDia(data) {
  diaAberto = data;
  const d = estado.dias[data] || {}, p = plano(data), eHoje = data === hoje();
  const ontemForca = !d.forca && !d.corrida && estado.dias[somarDias(data, -1)]?.forca;
  const sugerido = d.forca?.circuito || proximoCircuito(data);
  const c = circuitoVisto || sugerido, exs = exerciciosDe(c), parado = eHoje && Guia.emAndamento();
  tela.innerHTML = `
    <h1>${esc(fmtData(data, { weekday: 'long', day: 'numeric', month: 'long' }))}</h1>
    <section class="cartao">
      <div class="linha"><h2 class="cresce" style="font-size:21px">Circuito ${c}</h2>
        <div class="abas" role="group" aria-label="Circuito">${CIRCUITOS.map((x) => `<button data-acao="verCircuito" data-c="${x}" aria-pressed="${x === c}">${x}</button>`).join('')}</div></div>
      <p class="suave">${d.forca ? `✓ Força feita${d.forca.circuito ? ` (${d.forca.circuito})` : ''} · ${resumoForca(d.forca)}` : `Semana ${p.semana} · ${plural(p.voltas, 'volta', 'voltas')}${c === sugerido ? ' · é a vez deste' : ''}`}</p>
      ${eHoje && ontemForca ? '<p class="suave">Ontem foi força. Hoje combina com corrida ou descanso.</p>' : ''}
      <ol class="lista">${exs.map((x) => `<li><b>${esc(x.nome)}</b>${x.opcional ? ' <span class="suave">opcional</span>' : ''}<span class="suave">${esc(x.alvo)}${x.dica ? `<br>${esc(x.dica)}` : ''}</span></li>`).join('')}</ol>
      ${parado ? `<button class="principal forca" data-acao="continuarTreino">Continuar treino ${parado}</button>` : ''}
      ${eHoje && exs.length ? `<button class="${d.forca || parado ? 'largo' : 'principal forca'}" ${d.forca || parado ? 'style="margin-top:8px"' : ''} data-acao="comecar" data-c="${c}">${d.forca ? 'Treinar de novo' : parado ? 'Começar do zero' : 'Começar'}</button>` : ''}
      ${d.forca ? '' : `<button class="largo" style="margin-top:8px" data-acao="fizForca" data-c="${c}">Já fiz</button>`}
      <button class="texto largo" data-acao="abrirForca" data-c="${d.forca?.circuito || c}">${d.forca?.valores ? 'Ajustar repetições' : 'Anotar repetições (opcional)'}</button>
    </section>
    <div class="bloco">
      <button class="registro corrida ${d.corrida ? 'feito' : ''}" data-acao="abrirCorrida">${ic('corrida')}<span class="cresce">
        <b>${d.corrida ? 'Corrida feita' : 'Corri'}</b>${d.corrida ? resumoCorrida(d.corrida) : 'Distância e tempo'}
        ${d.corrida?.obs ? `<span class="suave" style="display:block">${esc(d.corrida.obs)}</span>` : ''}</span>${d.corrida ? ic('ok', 'ok') : ''}</button>
    </div>
    ${resumoSemana(data)}
    <section class="cartao">${escalaBotoes('energia', 'Energia do dia', d.energia)}${escalaBotoes('dor', 'Dor muscular', d.dor)}</section>`;
}

// ---------- Calendário ----------
function tipoDia(data) {
  const d = estado.dias[data];
  if (d?.forca && d?.corrida) return 'ambos';
  if (d?.forca) return 'forca';
  if (d?.corrida) return 'corrida';
  const primeiro = datas()[0];
  return primeiro && data > primeiro && data < hoje() ? 'descanso' : '';
}
const iconesDia = (t) => (t === 'ambos' ? ic('forca') + ic('corrida') : t ? ic(t) : '');
const NOMES = { ambos: 'Força e corrida', forca: 'Força', corrida: 'Corrida', descanso: 'Descanso' };

function telaCalendario() {
  const [a, m] = mes.split('-').map(Number), nDias = new Date(a, m, 0).getDate();
  const vazios = (new Date(a, m - 1, 1).getDay() + 6) % 7, c = contar(`${mes}-01`, `${mes}-31`);
  let cel = '';
  for (let i = 1; i <= nDias; i++) {
    const data = `${mes}-${String(i).padStart(2, '0')}`, t = tipoDia(data);
    cel += `<button class="dia ${t} ${data === hoje() ? 'hoje' : ''}" data-acao="abrirDia" data-dia="${data}" ${data > hoje() ? 'disabled' : ''}
      aria-label="${i}${t ? `, ${NOMES[t]}` : ''}${estado.marco === data ? ', primeira barra completa' : ''}">${i}<span class="icones">${iconesDia(t)}</span>${estado.marco === data ? '<span class="estrela">★</span>' : ''}</button>`;
  }
  tela.innerHTML = `
    <div class="linha" style="margin-bottom:16px"><button data-acao="mudarMes" data-n="-1" aria-label="Mês anterior">‹</button>
      <h1 class="cresce" style="margin:0;text-align:center;font-size:20px">${fmtData(`${mes}-01`, { month: 'long', year: 'numeric' })}</h1>
      <button data-acao="mudarMes" data-n="1" aria-label="Próximo mês" ${mes >= hoje().slice(0, 7) ? 'disabled' : ''}>›</button></div>
    <div class="cal">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((x) => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(vazios)}${cel}</div>
    <div class="chaves">${Object.entries(NOMES).map(([t, n]) => `<span><i class="dia ${t}"><span class="icones">${iconesDia(t)}</span></i>${n}</span>`).join('')}</div>
    <section class="cartao numeros"><div><b>${c.dias}</b><span class="suave">${c.dias === 1 ? 'dia' : 'dias'} de treino</span></div>
      <div><b>${c.forca}</b><span class="suave">de força</span></div><div><b>${c.corrida}</b><span class="suave">${c.corrida === 1 ? 'corrida' : 'corridas'}</span></div></section>
    <p class="suave">Toque em um dia para ver, registrar ou corrigir.</p>`;
}

// ---------- Evolução ----------
function telaEvolucao() {
  const comTreino = datas(), desde = periodo ? somarDias(hoje(), -periodo) : '0000-00-00';
  const ds = comTreino.filter((d) => d >= desde), dia = (d) => estado.dias[d];
  const exs = estado.config.exercicios.filter((x) => !x.oculto || comTreino.some((d) => dia(d).forca?.valores?.[x.id]));
  const ex = exs.find((x) => x.id === exercicioGrafico) || exs[0];
  tela.innerHTML = `<h1>Evolução</h1>
    <section class="cartao">${estado.marco
    ? `<h2>★ Primeira barra completa</h2><p class="suave">${fmtData(estado.marco, { day: 'numeric', month: 'long', year: 'numeric' })}. Para anotar repetições completas, adicione uma medida à Barra em Ajustes.</p><button class="texto" style="padding-left:0" data-acao="tirarMarco">Remover marco</button>`
    : '<h2>Primeira barra completa</h2><p class="suave">As negativas constroem isso. Quando sair, registre aqui.</p><button class="largo" style="margin-top:12px" data-acao="marco">★ Consegui</button>'}</section>
    <div class="filtros" role="group" aria-label="Período">${[[90, '3 meses'], [365, '1 ano'], [0, 'Tudo']].map(([n, t]) =>
    `<button data-acao="periodo" data-n="${n}" aria-pressed="${periodo === n}">${t}</button>`).join('')}</div>
    <section class="cartao"><h2 id="tFreq"></h2><div id="gFreq"></div></section>
    <section class="cartao"><h2>Pace da corrida</h2><p class="suave">min/km · mais alto no gráfico = mais rápido</p><div id="gPace"></div></section>
    <section class="cartao"><h2>Força</h2><div class="filtros" style="margin-top:10px" role="group" aria-label="Exercício">${exs.map((x) =>
    `<button style="background:${x === ex ? '' : 'var(--elevado)'}" data-acao="exercicioGrafico" data-id="${esc(x.id)}" aria-pressed="${x === ex}">${esc(x.nome)}</button>`).join('')}</div><div id="gForca"></div></section>
    <section class="cartao"><h2>Energia e dor</h2><div id="gNotas"></div><p id="padrao" class="suave"></p></section>`;

  const vazio = (sel, t) => { $(sel).innerHTML = `<p class="suave">${t}</p>`; };
  const pontos = (l) => l.map((d) => ({ data: d, rotulo: fmtData(d, periodo === 90 ? undefined : { day: 'numeric', month: 'short', year: '2-digit' }) }));

  // Frequência: por semana; por mês quando o intervalo é longo.
  const treinos = ds.filter((d) => treinou(dia(d))), primeiro = treinos[0];
  const porMes = primeiro && diasEntre(primeiro, hoje()) > 182;
  $('#tFreq').textContent = porMes ? 'Treinos por mês' : 'Treinos por semana';
  if (!primeiro) vazio('#gFreq', 'Aparece a partir do primeiro treino.');
  else {
    const faixas = [];
    for (let d = porMes ? `${primeiro.slice(0, 7)}-01` : inicioSemana(primeiro); d <= hoje();) {
      const prox = porMes ? `${somarDias(d, 31).slice(0, 7)}-01` : somarDias(d, 7);
      faixas.push({ rotulo: porMes ? fmtData(d, { month: 'short', year: '2-digit' }) : `semana de ${fmtData(d)}`, ...contar(d, somarDias(prox, -1)) });
      d = prox;
    }
    grafico($('#gFreq'), { tipo: 'barras', pontos: faixas, descricao: $('#tFreq').textContent, series: [
      { nome: 'força', cor: 'var(--forca)', valores: faixas.map((f) => f.forca) },
      { nome: 'corrida', cor: 'var(--corrida)', valores: faixas.map((f) => f.corrida) }] });
  }

  const cs = ds.filter((d) => dia(d).corrida);
  if (!cs.length) vazio('#gPace', 'Aparece a partir da primeira corrida.');
  else grafico($('#gPace'), { pontos: pontos(cs), fmt: fmtTempo, tempo: true, inverter: true, descricao: 'Pace por corrida',
    series: [{ nome: 'min/km', cor: 'var(--corrida)', valores: cs.map((d) => dia(d).corrida.seg / dia(d).corrida.km) }] });

  const gF = $('#gForca');
  for (const med of ex?.medidas || []) {
    const l = ds.filter((d) => dia(d).forca?.valores?.[ex.id]?.[med.id] !== undefined);
    const valores = l.map((d) => dia(d).forca.valores[ex.id][med.id]);
    if (!l.length || (med.tipo === 'carga' && !valores.some(Boolean))) continue;
    const sub = h('div', 'sub'), g = h('div');
    sub.append(h('h3', '', med.rotulo), g); gF.append(sub);
    grafico(g, { pontos: pontos(l), descricao: `${ex.nome}: ${med.rotulo}`, series: [{ nome: med.rotulo, cor: 'var(--forca)', valores }] });
  }
  if (!gF.children.length) vazio('#gForca', 'Aparece quando você anotar repetições neste exercício.');

  const ns = ds.filter((d) => dia(d).energia !== undefined || dia(d).dor !== undefined);
  if (!ns.length) return vazio('#gNotas', 'Aparece a partir da primeira nota.');
  grafico($('#gNotas'), { pontos: pontos(ns), dominio: [0, 10], descricao: 'Energia e dor por dia', series: [
    { nome: 'energia', cor: 'var(--energia)', valores: ns.map((d) => dia(d).energia ?? null) },
    { nome: 'dor', cor: 'var(--dor)', valores: ns.map((d) => dia(d).dor ?? null) }] });
  const en = ns.filter((d) => dia(d).energia !== undefined), com = en.filter((d) => treinou(dia(d))), sem = en.filter((d) => !treinou(dia(d)));
  const media = (l) => (l.reduce((t, d) => t + dia(d).energia, 0) / l.length).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  if (com.length >= 5 && sem.length >= 5) {
    $('#padrao').textContent = `Energia média: ${media(com)} em dias com treino (${com.length}) e ${media(sem)} em dias sem (${sem.length}). É associação, não causa.`;
  }
}

// ---------- Ajustes ----------
function telaAjustes() {
  const c = estado.config, exs = c.exercicios;
  tela.innerHTML = `<h1>Ajustes</h1>
    <section class="cartao"><h2>Backup</h2>
      <p class="suave">Seus dados existem só neste celular. ${estado.ultimoBackup ? `Último backup: ${fmtData(estado.ultimoBackup, { day: 'numeric', month: 'short', year: 'numeric' })}.` : 'Ainda não há backup.'}</p>
      <div class="grupo"><button data-acao="exportar">Exportar arquivo JSON</button>
        ${podeCompartilhar() ? '<button data-acao="compartilhar">Enviar para o Drive ou outro app</button>' : ''}
        <button data-acao="importar">Importar backup</button>
        ${localStorage.getItem(CHAVE_ANTERIOR) ? '<button data-acao="desfazerImportacao">Desfazer a última importação</button>' : ''}</div>
      <input type="file" id="arquivo" accept=".json,.txt,application/json,text/plain" hidden></section>
    <section class="cartao"><h2>Exercícios</h2><p class="suave" style="margin-bottom:8px">Toque para editar. Ocultar não apaga o histórico.</p>
      ${CIRCUITOS.map((c) => `<h3 class="suave" style="margin:16px 0 4px">Circuito ${c}</h3>${exs.map((x, i) => (x.circuito !== c ? '' : `<div class="item ${x.oculto ? 'oculto' : ''}"><button class="abrir" data-acao="editarExercicio" data-id="${esc(x.id)}">${esc(x.nome)}<span class="suave" style="display:block">${x.oculto ? 'Oculto' : `${x.opcional ? 'Opcional · ' : ''}${esc(x.alvo)}`}</span></button>
        <button class="mover" data-acao="subir" data-i="${i}" ${exs.findIndex((y) => y.circuito === c) === i ? 'disabled' : ''} aria-label="Subir ${esc(x.nome)}">↑</button></div>`)).join('')}`).join('')}
      <div class="grupo"><button data-acao="editarExercicio" data-id="">Adicionar exercício</button><button class="texto" data-acao="restaurarTreino">Restaurar treino padrão</button></div></section>
    <section class="cartao" id="metas"><h2>Meta semanal</h2><div class="passos">${passo('meta.min', 'de', c.meta.min)}${passo('meta.max', 'a (treinos)', c.meta.max)}</div>
      <h2 style="margin-top:20px">Voltas do circuito</h2><div class="passos">${passo('voltas.semanas', 'semanas iniciais', c.voltas.semanas)}${passo('voltas.inicio', 'voltas no início', c.voltas.inicio)}${passo('voltas.depois', 'voltas depois', c.voltas.depois)}</div>
      <h2 style="margin-top:20px">Treino guiado (segundos)</h2><div class="passos">${passo('descanso.voltas', 'descanso entre voltas', c.descanso.voltas, 15)}${passo('descanso.preparo', 'preparo do exercício', c.descanso.preparo)}</div></section>
    <section class="cartao"><h2>Aparência</h2><div class="grupo"><button data-acao="tema">Usar tema ${c.tema === 'claro' ? 'escuro' : 'claro'}</button></div></section>`;
}

// ---------- Folhas ----------
function passo(nome, rotulo, valor, inc = 1) {
  return `<div class="passo"><label for="c-${esc(nome)}">${esc(rotulo)}</label><div>
    <button type="button" data-acao="passo" data-n="${-inc}" aria-label="Diminuir ${esc(rotulo)}">−</button>
    <input id="c-${esc(nome)}" name="${esc(nome)}" inputmode="decimal" autocomplete="off" value="${esc(String(valor).replace('.', ','))}">
    <button type="button" data-acao="passo" data-n="${inc}" aria-label="Aumentar ${esc(rotulo)}">+</button></div></div>`;
}
function lerNum(input) {
  const n = Number(input?.value.trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.min(9999, n) : 0;
}
const campo = (nome) => lerNum($$('input', folha).find((i) => i.name === nome));

function abrirFolha(titulo, corpo, rodape) {
  folha.innerHTML = `<div class="topo"><h2 id="tituloFolha">${esc(titulo)}</h2><button class="fechar" data-acao="fechar" aria-label="Fechar">${ic('fechar')}</button></div>
    <div class="corpo">${corpo}</div><div class="rodape">${rodape}</div>`;
  folha.setAttribute('aria-labelledby', 'tituloFolha');
  if (!folha.open) folha.showModal();
  folha.scrollTop = 0;
}
folha.addEventListener('click', (e) => { if (e.target === folha) folha.close(); });

function botaoMarco() {
  return estado.marco ? `<p class="suave" style="margin-top:12px">★ Primeira barra completa: ${fmtData(estado.marco)}</p>`
    : '<button class="largo" style="margin-top:12px" data-acao="marco">★ Fiz minha primeira barra completa</button>';
}

function folhaForca(b) {
  circuitoFolha = b.dataset.c;
  const f = estado.dias[diaAberto]?.forca, p = plano(diaAberto);
  const linhas = estado.config.exercicios.filter((x) => (!x.oculto && x.circuito === circuitoFolha) || f?.valores?.[x.id]).map((x) => {
    const salvo = f?.valores?.[x.id], base = salvo || ultimosValores(x.id, diaAberto) || {};
    const dentro = f?.valores ? !!salvo : !x.opcional;
    return `<div class="exercicio ${dentro ? '' : 'fora'}" data-ex="${esc(x.id)}">
      <div class="linha"><div class="cresce"><h2>${esc(x.nome)}${x.opcional ? ' <span class="suave">opcional</span>' : ''}</h2>
        <p class="suave">${esc(x.alvo)}${x.dica ? `<br>${esc(x.dica)}` : ''}</p></div>
        <button class="marca" data-acao="marcar" aria-pressed="${dentro}" aria-label="Incluir ${esc(x.nome)}">${ic('ok')}</button></div>
      <div class="passos">${x.medidas.map((m) => passo(`${x.id}.${m.id}`, m.rotulo, base[m.id] ?? m.padrao, m.passo)).join('')}</div>
      ${x.id === 'barra' ? `<div id="marco">${botaoMarco()}</div>` : ''}</div>`;
  }).join('');
  abrirFolha(`Circuito ${circuitoFolha}`, `<p class="suave" style="margin-bottom:12px">Semana ${p.semana}. Sempre com 2–3 repetições sobrando. Quando ficar fácil, +1 ou 2.</p>
    <div class="passos" style="margin:0 0 16px">${passo('voltas', 'voltas', f?.voltas ?? p.voltas)}</div>${linhas}
    ${f ? '<button class="texto largo" data-acao="removerForca">Remover este registro</button>' : ''}`,
  '<button class="principal forca" data-acao="salvarForca">Salvar treino</button>');
}

function folhaCorrida() {
  const atual = estado.dias[diaAberto]?.corrida, c = atual || ultimaCorrida(diaAberto);
  abrirFolha('Corrida', `<div class="pace"><b id="pace"></b><span class="suave">min/km</span></div>
    <div class="passos">${passo('km', 'distância (km)', c.km, 0.1)}</div>
    <div class="passos">${passo('min', 'minutos', Math.floor(c.seg / 60))}${passo('seg', 'segundos', c.seg % 60, 5)}</div>
    <label class="campo"><span>Observação (opcional)</span><input name="obs" maxlength="500" autocomplete="off" value="${esc(atual?.obs || '')}"></label>
    ${atual ? '<button class="texto largo" style="margin-top:12px" data-acao="removerCorrida">Remover este registro</button>' : ''}`,
  '<button class="principal corrida" data-acao="salvarCorrida">Salvar corrida</button>');
  atualizarPace();
}
const tempoCorrida = () => Math.round(campo('min') * 60 + campo('seg'));
function atualizarPace() {
  const ok = campo('km') > 0 && tempoCorrida() > 0;
  $('#pace').textContent = ok ? fmtTempo(tempoCorrida() / campo('km')) : '–';
  $('[data-acao=salvarCorrida]', folha).disabled = !ok;
}

function folhaExercicio() {
  const x = rascunho, usado = datas().some((d) => estado.dias[d].forca?.valores?.[x.id]);
  const t = (nome, rotulo, v) => `<label class="campo"><span>${rotulo}</span><input name="${nome}" maxlength="${nome === 'nome' ? 60 : 200}" autocomplete="off" value="${esc(v)}"></label>`;
  abrirFolha(x.novo ? 'Novo exercício' : 'Editar exercício', `${t('nome', 'Nome', x.nome)}${t('alvo', 'Meta', x.alvo)}${t('dica', 'Dica (opcional)', x.dica)}
    <label class="campo"><span>Circuito</span><select name="circuito">${CIRCUITOS.map((c) => `<option ${x.circuito === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="opcao"><input type="checkbox" name="opcional" ${x.opcional ? 'checked' : ''}>Opcional</label>
    ${x.medidas.map((m, i) => `<div class="medida"><label class="campo" style="margin:0"><span>Medida (ex.: reps, segundos, kg)</span><input name="rotulo${i}" maxlength="20" autocomplete="off" value="${esc(m.rotulo)}"></label>
      <label class="campo"><span>No treino guiado</span><select name="tipo${i}">${[['reps', 'Repetições, com ritmo'], ['tempo', 'Tempo, com contagem'], ['carga', 'Só anotar (ex.: kg)']].map(([v, n]) => `<option value="${v}" ${m.tipo === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="campo so-reps"><span>Faixa mostrada (ex.: 10–15)</span><input name="faixa${i}" maxlength="30" autocomplete="off" value="${esc(m.faixa)}"></label>
      <div class="passos">${passo(`padrao${i}`, 'valor inicial', m.padrao)}</div>
      <div class="passos so-reps">${passo(`desce${i}`, 'descida (s)', m.desce)}${passo(`sobe${i}`, 'subida (s)', m.sobe)}</div>
      ${x.medidas.length > 1 ? `<button class="texto" data-acao="tirarMedida" data-i="${i}">Remover medida</button>` : ''}</div>`).join('')}
    <div class="grupo"><button data-acao="novaMedida">Adicionar medida</button>
      ${x.novo ? '' : `<button data-acao="ocultarExercicio">${x.oculto ? 'Mostrar no treino' : 'Ocultar do treino'}</button>`}
      ${x.novo || usado ? '' : '<button class="texto" data-acao="excluirExercicio">Excluir (sem histórico)</button>'}</div>`,
  '<button class="principal" data-acao="salvarExercicio">Salvar exercício</button>');
}
function lerRascunho() {
  const v = (n) => $(`[name=${n}]`, folha).value.trim();
  Object.assign(rascunho, { nome: v('nome'), alvo: v('alvo'), dica: v('dica'), circuito: v('circuito'), opcional: $('[name=opcional]', folha).checked });
  rascunho.medidas.forEach((m, i) => {
    const tipo = v(`tipo${i}`), seg = (n) => Math.min(30, Math.round(campo(`${n}${i}`)));
    Object.assign(m, { rotulo: v(`rotulo${i}`) || 'reps', tipo, faixa: v(`faixa${i}`), padrao: campo(`padrao${i}`), passo: tipo === 'tempo' ? 5 : 1, desce: seg('desce'), sobe: seg('sobe') });
  });
}
const novoId = () => `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ---------- Aviso com desfazer ----------
let relogio;
function avisar(txt, desfazer) {
  clearTimeout(relogio);
  aviso.textContent = '';
  aviso.append(h('span', '', txt));
  if (desfazer) {
    const b = h('button', '', 'Desfazer');
    b.onclick = () => { desfazer(); aviso.hidden = true; render(); };
    aviso.append(b);
  } else aviso.append(h('span', '', '\u00a0\u00a0'));
  aviso.hidden = false;
  relogio = setTimeout(() => { aviso.hidden = true; }, 6000);
}
// Altera o dia aberto, com opção de voltar atrás.
function registrar(txt, mudar) {
  const data = diaAberto, antes = estado.dias[data] && clonar(estado.dias[data]);
  alterarDia(data, mudar);
  if (folha.open) folha.close();
  render();
  avisar(txt, () => { if (antes) estado.dias[data] = antes; else delete estado.dias[data]; salvar(); });
}

// ---------- Backup ----------
const conteudoBackup = () => JSON.stringify(estado, null, 2);
// O Chrome do Android não compartilha .json, mas aceita .txt com o mesmo conteúdo.
const arquivoTxt = () => new File([conteudoBackup()], `treino-${hoje()}.txt`, { type: 'text/plain' });
function podeCompartilhar() { try { return !!navigator.canShare?.({ files: [arquivoTxt()] }); } catch { return false; } }
function marcarBackup() { estado.ultimoBackup = hoje(); salvar(); }

async function importar(arquivo) {
  let novo = null;
  try { novo = normalizar(JSON.parse(await arquivo.text())); } catch { /* tratado abaixo */ }
  if (!novo) return alert('Este arquivo não é um backup do Treino. Nada foi alterado.');
  const n = Object.keys(novo.dias).length, atual = Object.keys(estado.dias).length;
  if (!confirm(`O backup tem ${plural(n, 'dia registrado', 'dias registrados')}. Ele vai substituir os dados deste celular (${plural(atual, 'dia', 'dias')}). Dá para desfazer depois. Continuar?`)) return;
  try { localStorage.setItem(CHAVE_ANTERIOR, JSON.stringify(estado)); } catch {
    return alert('Sem espaço para guardar uma cópia dos dados atuais. Nada foi alterado.');
  }
  estado = novo; salvar(); render(); avisar('Backup importado.');
}

// ---------- Ações ----------
const acoes = {
  fechar: () => folha.close(),
  abrirForca: folhaForca,
  abrirCorrida: folhaCorrida,
  abrirDia: (b) => { location.hash = b.dataset.dia === hoje() ? 'hoje' : `dia/${b.dataset.dia}`; },
  fizForca: (b) => registrar('Força registrada.', (d) => { d.forca = { circuito: b.dataset.c, voltas: plano(diaAberto).voltas }; }),
  verCircuito: (b) => { circuitoVisto = b.dataset.c; render(); },
  comecar: (b) => Guia.comecar(b.dataset.c),
  continuarTreino: () => Guia.continuar(),
  guia: (b) => Guia.botao(b.dataset.b),
  salvarForca: () => {
    const valores = {};
    for (const linha of $$('.exercicio:not(.fora)', folha)) {
      const x = estado.config.exercicios.find((e) => e.id === linha.dataset.ex);
      // Parte do que já estava salvo, para não perder medidas retiradas dos Ajustes.
      valores[x.id] = { ...estado.dias[diaAberto]?.forca?.valores?.[x.id] };
      for (const m of x.medidas) valores[x.id][m.id] = campo(`${x.id}.${m.id}`);
    }
    const voltas = Math.min(20, Math.max(1, Math.round(campo('voltas'))));
    registrar('Treino salvo.', (d) => { d.forca = { circuito: circuitoFolha, voltas, ...(Object.keys(valores).length && { valores }) }; });
  },
  removerForca: () => registrar('Registro removido.', (d) => { delete d.forca; }),
  salvarCorrida: () => {
    const c = { km: Math.min(1000, Math.max(0.01, Math.round(campo('km') * 100) / 100)), seg: Math.min(360000, tempoCorrida()), obs: $('[name=obs]', folha).value.trim() };
    registrar('Corrida salva.', (d) => { d.corrida = c; });
  },
  removerCorrida: () => registrar('Registro removido.', (d) => { delete d.corrida; }),
  marcar: (b) => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on);
    b.closest('.exercicio').classList.toggle('fora', !on);
  },
  passo: (b) => {
    const i = $('input', b.parentElement);
    i.value = String(Math.max(0, Math.round((lerNum(i) + Number(b.dataset.n)) * 100) / 100)).replace('.', ',');
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new Event('change', { bubbles: true }));
  },
  nota: (b) => {
    const { campo: k } = b.dataset, n = Number(b.dataset.n);
    alterarDia(diaAberto, (d) => { if (d[k] === n) delete d[k]; else d[k] = n; });
    render();
  },
  marco: () => {
    estado.marco = folha.open ? diaAberto : hoje();
    salvar();
    if (folha.open) $('#marco').innerHTML = botaoMarco();
    else { render(); avisar('Primeira barra completa registrada.', () => { estado.marco = null; salvar(); }); }
  },
  tirarMarco: () => { const m = estado.marco; estado.marco = null; salvar(); render(); avisar('Marco removido.', () => { estado.marco = m; salvar(); }); },
  mudarMes: (b) => { const d = deChave(`${mes}-01`); d.setMonth(d.getMonth() + Number(b.dataset.n)); mes = chaveDe(d).slice(0, 7); render(); },
  periodo: (b) => { periodo = Number(b.dataset.n); render(); },
  exercicioGrafico: (b) => {
    exercicioGrafico = b.dataset.id;
    const x = b.parentElement.scrollLeft; render(); $$('.filtros')[1].scrollLeft = x;
  },
  tema: () => { estado.config.tema = estado.config.tema === 'claro' ? 'escuro' : 'claro'; salvar(); render(); },
  exportar: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([conteudoBackup()], { type: 'application/json' }));
    a.download = `treino-${hoje()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    marcarBackup(); render(); avisar('Backup salvo em Downloads.');
  },
  compartilhar: async () => {
    try { await navigator.share({ files: [arquivoTxt()] }); marcarBackup(); render(); } catch (e) {
      if (e.name !== 'AbortError') alert('Não foi possível compartilhar. Use "Exportar arquivo JSON".');
    }
  },
  importar: () => $('#arquivo').click(),
  desfazerImportacao: () => {
    if (!confirm('Voltar aos dados de antes da última importação? O que foi registrado depois dela será perdido.')) return;
    const antes = normalizar(JSON.parse(localStorage.getItem(CHAVE_ANTERIOR)));
    if (!antes) return;
    estado = antes; localStorage.removeItem(CHAVE_ANTERIOR); salvar(); render(); avisar('Dados anteriores restaurados.');
  },
  subir: (b) => { const l = estado.config.exercicios, i = Number(b.dataset.i);
    let k = i - 1; while (l[k].circuito !== l[i].circuito) k--;
    [l[k], l[i]] = [l[i], l[k]]; salvar(); render(); },
  editarExercicio: (b) => {
    const x = estado.config.exercicios.find((e) => e.id === b.dataset.id);
    rascunho = x ? clonar(x) : { id: novoId(), novo: true, nome: '', circuito: 'A', alvo: '', dica: '', medidas: [REPS(10, '')] };
    folhaExercicio();
  },
  novaMedida: () => { lerRascunho(); rascunho.medidas.push({ ...REPS(1, ''), id: novoId(), rotulo: '' }); folhaExercicio(); $$('.medida', folha).at(-1).scrollIntoView(); },
  tirarMedida: (b) => { lerRascunho(); rascunho.medidas.splice(Number(b.dataset.i), 1); folhaExercicio(); },
  ocultarExercicio: () => { rascunho.oculto = !rascunho.oculto; acoes.salvarExercicio(); },
  excluirExercicio: () => {
    estado.config.exercicios = estado.config.exercicios.filter((e) => e.id !== rascunho.id);
    salvar(); folha.close(); render(); avisar('Exercício excluído.');
  },
  salvarExercicio: () => {
    lerRascunho();
    if (!rascunho.nome) return $('[name=nome]', folha).focus();
    const { novo, ...x } = rascunho, l = estado.config.exercicios;
    if (novo) l.push(x); else l[l.findIndex((e) => e.id === x.id)] = x;
    salvar(); folha.close(); render(); avisar('Exercício salvo.');
  },
  restaurarTreino: () => {
    if (!confirm('Voltar ao treino padrão? Exercícios que você criou ficam ocultos. O histórico não muda.')) return;
    estado.config.exercicios = comTreinoPadrao(estado.config.exercicios);
    salvar(); render(); avisar('Treino padrão restaurado.');
  },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-acao]');
  if (b && !b.disabled) acoes[b.dataset.acao](b);
});
document.addEventListener('input', () => { if (folha.open && $('#pace')) atualizarPace(); });
document.addEventListener('focusin', (e) => { if (e.target.matches('.passo input')) e.target.select(); });
document.addEventListener('change', (e) => {
  if (e.target.id === 'arquivo' && e.target.files[0]) { importar(e.target.files[0]); e.target.value = ''; }
  const m = e.target.closest('#metas') && e.target.name.split('.');
  if (!m) return;
  const g = estado.config[m[0]];
  g[m[1]] = Math.min(m[0] === 'descanso' ? 600 : 14, Math.max(m[1] === 'semanas' ? 0 : 1, Math.round(lerNum(e.target))));
  if (m[1] === 'min') g.max = Math.max(g.max, g.min);
  if (m[1] === 'max') g.min = Math.min(g.min, g.max);
  salvar();
  for (const i of $$('#metas input')) { const [a, b] = i.name.split('.'); i.value = estado.config[a][b]; }
});

// Virou o dia com o app aberto em segundo plano, ou outra aba gravou: atualiza.
let ultimoDia = hoje();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || ultimoDia === hoje() || folha.open || Guia.aberto()) return;
  circuitoVisto = null; ultimoDia = hoje(); mes = ultimoDia.slice(0, 7); render();
});
addEventListener('storage', (e) => { if (e.key === CHAVE) { estado = carregar(); if (!folha.open) render(); } });
let largura = innerWidth;
addEventListener('resize', () => { if (innerWidth !== largura) { largura = innerWidth; if (location.hash === '#evolucao') render(); } });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
