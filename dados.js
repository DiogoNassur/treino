// Dados: treino padrão, leitura/gravação no localStorage, datas e cálculos.
'use strict';

const CHAVE = 'treino-app';
const CHAVE_ANTERIOR = 'treino-app.antes-da-importacao';

const REPS = (padrao, faixa, desce = 2, sobe = 1, rotulo = 'reps') => ({ id: 'reps', rotulo, tipo: 'reps', faixa, padrao, passo: 1, desce, sobe });
const TEMPO = (id, rotulo, padrao) => ({ id, rotulo, tipo: 'tempo', faixa: '', padrao, passo: 5, desce: 0, sobe: 0 });

// Medida 'reps': o guia marca o ritmo (desce/sobe, em segundos). 'tempo': contagem regressiva. 'carga': só anotação.
const TREINO_PADRAO = [
  { id: 'flexao', circuito: 'A', nome: 'Flexão de braço', alvo: 'Até sobrarem 2–3 repetições', dica: '', medidas: [REPS(8, '')] },
  { id: 'agachamento', circuito: 'A', nome: 'Agachamento', alvo: '10–15 repetições, descendo devagar',
    dica: 'Acima de 15 fáceis, segure um halter de 10 kg no peito.', medidas: [REPS(10, '10–15', 3)] },
  { id: 'barra', circuito: 'A', nome: 'Barra', alvo: '3–5 negativas + dead hang de 20–30 s', dica: 'Suba com a ajuda da cadeira e desça em 3–5 s.',
    medidas: [{ ...REPS(3, '3–5', 4, 4, 'negativas'), id: 'negativas' }, TEMPO('hang', 's de hang', 20)] },
  { id: 'prancha', circuito: 'A', nome: 'Prancha', alvo: '20–40 s', dica: '', medidas: [TEMPO('seg', 'segundos', 20)] },
  { id: 'afundo', circuito: 'B', nome: 'Afundo para trás', alvo: '6–8 repetições por perna',
    dica: 'Comece sem peso. Mão na cadeira se faltar equilíbrio.', medidas: [REPS(6, '6–8 por perna', 2, 1, 'reps/perna')] },
  { id: 'ombro', circuito: 'B', nome: 'Desenvolvimento de ombro', alvo: '6–12 repetições, 2 halteres de 10 kg',
    dica: 'Se 10 kg pesar, faça um braço por vez.', medidas: [REPS(6, '6–12')] },
  { id: 'ponte', circuito: 'B', nome: 'Ponte de glúteo', alvo: '10–15 repetições',
    dica: 'Quando ficar fácil: halter sobre o quadril ou uma perna por vez.', medidas: [REPS(10, '10–15')] },
  { id: 'remada', circuito: 'B', nome: 'Remada curvada', alvo: '10–12 repetições por lado, 1 halter de 10 kg',
    dica: 'Apoie a outra mão na cadeira.', medidas: [REPS(10, '10–12 por lado', 2, 1, 'reps/lado')] },
  { id: 'hang', circuito: 'B', nome: 'Dead hang', alvo: '20–30 s', dica: '', opcional: true, medidas: [TEMPO('seg', 'segundos', 20)] },
];
const CIRCUITOS = ['A', 'B'];

const clonar = (x) => JSON.parse(JSON.stringify(x));

function configPadrao() {
  return {
    tema: 'escuro',
    meta: { min: 4, max: 5 },
    voltas: { semanas: 2, inicio: 2, depois: 3 },
    corrida: { km: 3, min: 20 },
    descanso: { voltas: 75, preparo: 5 }, // segundos, no treino guiado
    ritmo: true,
    exercicios: clonar(TREINO_PADRAO),
  };
}

/* Formato salvo:
   { app, versao, config, marco: 'AAAA-MM-DD'|null, ultimoBackup,
     dias: { 'AAAA-MM-DD': { forca: { circuito, voltas, valores: { exercicio: { medida: n } } },
                             corrida: { km, seg, obs }, energia, dor } } } */
function estadoVazio() {
  return { app: 'treino', versao: 2, config: configPadrao(), dias: {}, marco: null, ultimoBackup: null };
}

// ---------- Validação (usada ao abrir e ao importar) ----------
const eData = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && chaveDe(deChave(s)) === s;
const eObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
function num(x, min, max, reserva) {
  return typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : reserva;
}
const texto = (x, max = 200) => (typeof x === 'string' ? x.slice(0, max) : '');

function comTreinoPadrao(exercicios) {
  const ids = TREINO_PADRAO.map((x) => x.id);
  return [...clonar(TREINO_PADRAO), ...exercicios.filter((x) => !ids.includes(x.id)).map((x) => ({ ...x, oculto: true }))];
}

function normalizar(bruto) {
  if (!eObj(bruto) || bruto.app !== 'treino' || !eObj(bruto.dias)) return null;
  const e = estadoVazio();
  const c = eObj(bruto.config) ? bruto.config : {};
  e.config.tema = c.tema === 'claro' ? 'claro' : 'escuro';
  for (const [grupo, max] of [['meta', 14], ['voltas', 52], ['corrida', 1000], ['descanso', 600]]) {
    for (const k in e.config[grupo]) e.config[grupo][k] = num(c[grupo]?.[k], 0, max, e.config[grupo][k]);
  }
  e.config.ritmo = c.ritmo !== false;
  if (Array.isArray(c.exercicios)) {
    e.config.exercicios = c.exercicios.filter((x) => eObj(x) && x.id && Array.isArray(x.medidas)).map((x) => ({
      id: texto(x.id, 60), nome: texto(x.nome, 60) || 'Exercício', alvo: texto(x.alvo), dica: texto(x.dica),
      circuito: x.circuito === 'B' ? 'B' : 'A',
      ...(x.opcional === true && { opcional: true }), ...(x.oculto === true && { oculto: true }),
      medidas: x.medidas.filter((m) => eObj(m) && m.id).map((m) => ({
        id: texto(m.id, 60), rotulo: texto(m.rotulo, 20) || 'reps',
        tipo: ['reps', 'tempo', 'carga'].includes(m.tipo) ? m.tipo : m.rotulo === 'kg' ? 'carga' : 'reps',
        faixa: texto(m.faixa, 30), desce: num(m.desce, 0, 30, 2), sobe: num(m.sobe, 0, 30, 1),
        padrao: num(m.padrao, 0, 9999, 0), passo: num(m.passo, 0.1, 100, 1),
      })),
    }));
  }
  // Versão 1 tinha um circuito só: entra o treino novo e o que sobrou fica oculto, sem mexer no histórico.
  if (!(bruto.versao >= 2)) e.config.exercicios = comTreinoPadrao(e.config.exercicios);
  for (const [data, d] of Object.entries(bruto.dias)) {
    if (!eData(data) || !eObj(d)) continue;
    const novo = {};
    if (eObj(d.forca)) {
      novo.forca = { voltas: num(d.forca.voltas, 1, 20, 2) };
      if (CIRCUITOS.includes(d.forca.circuito)) novo.forca.circuito = d.forca.circuito;
      if (eObj(d.forca.valores)) {
        novo.forca.valores = {};
        for (const [ex, ms] of Object.entries(d.forca.valores)) {
          if (!eObj(ms)) continue;
          novo.forca.valores[ex] = Object.fromEntries(Object.entries(ms).filter(([, v]) => num(v, 0, 9999, null) !== null));
        }
      }
    }
    if (eObj(d.corrida) && num(d.corrida.km, 0.01, 1000, 0) && num(d.corrida.seg, 1, 360000, 0)) {
      novo.corrida = { km: d.corrida.km, seg: d.corrida.seg, obs: texto(d.corrida.obs, 500) };
    }
    for (const k of ['energia', 'dor']) if (num(d[k], 0, 10, null) !== null) novo[k] = d[k];
    if (Object.keys(novo).length) e.dias[data] = novo;
  }
  e.marco = eData(bruto.marco) ? bruto.marco : null;
  e.ultimoBackup = eData(bruto.ultimoBackup) ? bruto.ultimoBackup : null;
  return e;
}

// ---------- Datas (sempre ao meio-dia local, para o horário de verão não deslocar o dia) ----------
function chaveDe(d) {
  return `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function deChave(s) { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); }
const hoje = () => chaveDe(new Date());
function somarDias(chave, n) { const d = deChave(chave); d.setDate(d.getDate() + n); return chaveDe(d); }
const diasEntre = (a, b) => Math.round((deChave(b) - deChave(a)) / 864e5);
const inicioSemana = (chave) => somarDias(chave, -((deChave(chave).getDay() + 6) % 7)); // segunda-feira
const fmtData = (chave, op = { day: 'numeric', month: 'short' }) => deChave(chave).toLocaleDateString('pt-BR', op).replace(/\./g, '');

// ---------- Leitura e gravação ----------
let estado = carregar();

function carregar() {
  const cru = localStorage.getItem(CHAVE);
  if (!cru) return estadoVazio();
  try {
    const e = normalizar(JSON.parse(cru));
    if (e) return e;
  } catch { /* cai no resgate abaixo */ }
  localStorage.setItem(`${CHAVE}.ilegivel`, cru); // não descarta o que não conseguiu ler
  return estadoVazio();
}

function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado));
  } catch {
    alert('Não foi possível salvar: o armazenamento do navegador está cheio ou bloqueado.');
  }
  navigator.storage?.persist?.(); // pede ao Android para não limpar os dados sozinho
}

function alterarDia(data, mudar) {
  const d = estado.dias[data] || {};
  mudar(d);
  if (Object.keys(d).length) estado.dias[data] = d; else delete estado.dias[data];
  salvar();
}

// ---------- Cálculos ----------
const datas = () => Object.keys(estado.dias).sort();
const treinou = (d) => !!(d && (d.forca || d.corrida));

function contar(de, ate) {
  const r = { forca: 0, corrida: 0, dias: 0, treinos: 0 };
  for (const [data, d] of Object.entries(estado.dias)) {
    if (data < de || data > ate || !treinou(d)) continue;
    r.dias++;
    if (d.forca) r.forca++;
    if (d.corrida) r.corrida++;
  }
  r.treinos = r.forca + r.corrida;
  return r;
}

// A semana 1 começa no primeiro treino de força registrado.
function plano(data) {
  const primeiro = datas().find((d) => estado.dias[d].forca);
  const semana = primeiro && primeiro <= data ? Math.floor(diasEntre(primeiro, data) / 7) + 1 : 1;
  const v = estado.config.voltas;
  return { semana, voltas: semana <= v.semanas ? v.inicio : v.depois };
}

// Os circuitos se revezam: o de hoje é o que não foi feito da última vez.
function proximoCircuito(data) {
  const d = datas().reverse().find((x) => x < data && estado.dias[x].forca?.circuito);
  return d && estado.dias[d].forca.circuito === 'A' ? 'B' : 'A';
}
const exerciciosDe = (circuito) => estado.config.exercicios.filter((x) => !x.oculto && x.circuito === circuito);

function ultimosValores(exercicio, antesDe) {
  const d = datas().reverse().find((x) => x < antesDe && estado.dias[x].forca?.valores?.[exercicio]);
  return d ? estado.dias[d].forca.valores[exercicio] : null;
}

function ultimaCorrida(antesDe) {
  const d = datas().reverse().find((x) => x < antesDe && estado.dias[x].corrida);
  return d ? estado.dias[d].corrida : { km: estado.config.corrida.km, seg: estado.config.corrida.min * 60 };
}

const fmtNum = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
function fmtTempo(seg) {
  const s = Math.round(seg), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
}
