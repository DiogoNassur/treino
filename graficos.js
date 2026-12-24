// Gráficos em SVG, sem biblioteca. Toque ou setas do teclado mostram o valor.
'use strict';

const SVG = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, txt) {
  const e = document.createElementNS(SVG, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (txt !== undefined) e.textContent = txt;
  return e;
}
function h(tag, classe, txt) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (txt !== undefined) e.textContent = txt;
  return e;
}

function escala(min, max, passos, folga) {
  if (folga) { const f = Math.max((max - min) * 0.1, passos[0]); min = Math.max(0, min - f); max += f; }
  const passo = passos.find((p) => (max - min) / p <= 4) || Math.ceil((max - min) / 4);
  const de = Math.floor(min / passo) * passo, ate = Math.ceil(max / passo) * passo, marcas = [];
  for (let v = de; v <= ate + 1e-9; v += passo) marcas.push(v);
  return { de, ate, marcas };
}
const PASSOS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
const PASSOS_TEMPO = [5, 10, 15, 30, 60, 120, 300];

/* series: [{ nome, cor, valores: [n|null] }], alinhadas com pontos: [{ rotulo, data }]
   tipo: 'linha' (x proporcional à data) ou 'barras' (empilhadas) */
function grafico(alvo, { tipo = 'linha', pontos, series, fmt = fmtNum, inverter, dominio, tempo, descricao }) {
  alvo.textContent = '';
  if (series.length > 1) {
    const l = h('div', 'legenda');
    for (const x of series) { const i = h('span'), c = h('i', tipo); c.style.background = x.cor; i.append(c, x.nome); l.append(i); }
    alvo.append(l);
  }
  const L = Math.max(240, alvo.clientWidth), A = 170, m = { e: 40, d: 14, t: 14, b: 24 };
  const total = (i) => series.reduce((t, x) => t + (x.valores[i] || 0), 0);
  const todos = series.flatMap((x) => x.valores.filter((v) => v !== null));
  const esc = tipo === 'barras'
    ? escala(0, Math.max(4, ...pontos.map((_, i) => total(i))), PASSOS)
    : dominio ? { de: dominio[0], ate: dominio[1], marcas: [0, 5, 10] }
      : escala(Math.min(...todos), Math.max(...todos), tempo ? PASSOS_TEMPO : PASSOS, true);
  const larg = L - m.e - m.d, alt = A - m.t - m.b;
  const y = (v) => { const p = (v - esc.de) / (esc.ate - esc.de || 1); return m.t + alt * (inverter ? p : 1 - p); };
  const faixa = larg / pontos.length;
  const vao = tipo === 'linha' ? diasEntre(pontos[0].data, pontos.at(-1).data) : 0;
  const x = (i) => tipo === 'barras' ? m.e + faixa * (i + 0.5)
    : vao ? m.e + 6 + (larg - 12) * diasEntre(pontos[0].data, pontos[i].data) / vao : m.e + larg / 2;

  const svg = s('svg', { width: L, height: A, viewBox: `0 0 ${L} ${A}`, role: 'img', tabindex: 0, 'aria-label': descricao });
  for (const v of esc.marcas) {
    svg.append(s('line', { x1: m.e, x2: L - m.d, y1: y(v), y2: y(v), class: 'grade' }),
      s('text', { x: m.e - 8, y: y(v) + 4, 'text-anchor': 'end' }, fmt(v)));
  }
  const n = pontos.length - 1;
  svg.append(s('text', { x: n ? m.e : x(0), y: A - 5, 'text-anchor': n ? 'start' : 'middle' }, pontos[0].rotulo));
  if (n) svg.append(s('text', { x: L - m.d, y: A - 5, 'text-anchor': 'end' }, pontos[n].rotulo));

  const guia = s('line', { y1: m.t, y2: m.t + alt, class: 'guia', visibility: 'hidden' });
  const grupos = [];
  if (tipo === 'barras') {
    const w = Math.min(24, Math.max(2, faixa - 2));
    pontos.forEach((_, i) => {
      const g = s('g'); grupos.push(g); svg.append(g);
      let base = 0;
      const ativos = series.filter((q) => q.valores[i]);
      ativos.forEach((q, k) => {
        const topo = k === ativos.length - 1, y0 = y(base) - (k ? 2 : 0), y1 = y(base += q.valores[i]);
        const r = topo ? Math.min(4, w / 2, y0 - y1) : 0, x0 = x(i) - w / 2;
        g.append(s('path', { fill: q.cor, d: `M${x0} ${y0}V${y1 + r}Q${x0} ${y1} ${x0 + r} ${y1}H${x0 + w - r}Q${x0 + w} ${y1} ${x0 + w} ${y1 + r}V${y0}Z` }));
      });
    });
  } else {
    svg.append(guia);
    for (const q of series) {
      const ps = q.valores.map((v, i) => (v === null ? null : [x(i), y(v)])).filter(Boolean);
      if (!ps.length) continue;
      svg.append(s('path', { d: 'M' + ps.map((p) => p.join(' ')).join('L'), fill: 'none', stroke: q.cor, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      const visiveis = ps.length <= 20 ? ps : [ps.at(-1)];
      for (const [cx, cy] of visiveis) svg.append(s('circle', { cx, cy, r: 4, fill: q.cor, class: 'ponto' }));
    }
  }

  const dica = h('div', 'dica-grafico'); dica.hidden = true;
  let atual = null;
  const mostrar = (i) => {
    atual = i;
    grupos.forEach((g, k) => g.setAttribute('opacity', k === i ? 1 : 0.55));
    guia.setAttribute('x1', x(i)); guia.setAttribute('x2', x(i)); guia.setAttribute('visibility', 'visible');
    dica.textContent = '';
    dica.append(h('div', 'suave', pontos[i].rotulo));
    for (const q of series) {
      if (q.valores[i] === null) continue;
      const li = h('div'), c = h('i'); c.style.background = q.cor;
      li.append(c, h('b', '', fmt(q.valores[i])), ` ${q.nome}`); dica.append(li);
    }
    dica.hidden = false;
    const meio = dica.offsetWidth / 2;
    dica.style.left = `${Math.min(L - meio, Math.max(meio, x(i)))}px`;
  };
  const esconder = () => { atual = null; dica.hidden = true; guia.setAttribute('visibility', 'hidden'); grupos.forEach((g) => g.setAttribute('opacity', 1)); };
  const apontar = (ev) => {
    const px = ev.clientX - svg.getBoundingClientRect().left;
    let i = 0;
    pontos.forEach((_, k) => { if (Math.abs(x(k) - px) < Math.abs(x(i) - px)) i = k; });
    mostrar(i);
  };
  svg.addEventListener('pointerdown', apontar);
  svg.addEventListener('pointermove', apontar);
  svg.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') esconder(); });
  svg.addEventListener('blur', esconder);
  svg.addEventListener('keydown', (ev) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (!d) return;
    ev.preventDefault();
    mostrar(Math.min(n, Math.max(0, atual === null ? n : atual + d)));
  });
  const caixa = h('div', 'plot'); caixa.append(svg, dica);

  const det = h('details'), tab = h('table'), cab = h('tr');
  det.append(h('summary', '', 'Ver valores'));
  cab.append(h('th', '', 'Data'), ...series.map((q) => h('th', '', q.nome))); tab.append(cab);
  for (let i = n; i >= 0; i--) {
    const tr = h('tr');
    tr.append(h('td', '', pontos[i].rotulo), ...series.map((q) => h('td', '', q.valores[i] === null ? '–' : fmt(q.valores[i]))));
    tab.append(tr);
  }
  det.append(tab);
  alvo.append(caixa, det);
}
