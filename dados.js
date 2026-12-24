// Dados: treino padrão, leitura/gravação no localStorage, datas e cálculos.
'use strict';

const CHAVE = 'treino-app';
const CHAVE_ANTERIOR = 'treino-app.antes-da-importacao';

const TREINO_PADRAO = [
  { id: 'agachamento', nome: 'Agachamento', alvo: '10–15 repetições, descendo devagar',
    dica: 'Acima de 15 fáceis, segure um halter.',
    medidas: [{ id: 'reps', rotulo: 'reps', padrao: 10, passo: 1 }, { id: 'kg', rotulo: 'kg', padrao: 0, passo: 1 }] },
  { id: 'flexao', nome: 'Flexão de braço', alvo: 'Até sobrarem 2–3 repetições', dica: '',
    medidas: [{ id: 'reps', rotulo: 'reps', padrao: 8, passo: 1 }] },
  { id: 'barra', nome: 'Barra', alvo: '3–5 negativas (descida em 3–5 s) + dead hang de 20–30 s', dica: '',
    medidas: [{ id: 'negativas', rotulo: 'negativas', padrao: 3, passo: 1 }, { id: 'hang', rotulo: 's de hang', padrao: 20, passo: 5 }] },
  { id: 'ombro', nome: 'Desenvolvimento de ombro', alvo: '8–12 repetições, halteres de 10–12 kg', dica: '',
    medidas: [{ id: 'reps', rotulo: 'reps', padrao: 8, passo: 1 }, { id: 'kg', rotulo: 'kg', padrao: 10, passo: 1 }] },
  { id: 'prancha', nome: 'Prancha', alvo: '20–40 s', dica: '',
    medidas: [{ id: 'seg', rotulo: 'segundos', padrao: 20, passo: 5 }] },
  { id: 'remada', nome: 'Remada curvada', alvo: '10–12 repetições por lado, com halter', dica: '', opcional: true,
    medidas: [{ id: 'reps', rotulo: 'reps/lado', padrao: 10, passo: 1 }, { id: 'kg', rotulo: 'kg', padrao: 10, passo: 1 }] },
];

const clonar = (x) => JSON.parse(JSON.stringify(x));

function configPadrao() {
  return {
    tema: 'escuro',
    meta: { min: 4, max: 5 },
    voltas: { semanas: 2, inicio: 2, depois: 3 },
    corrida: { km: 3, min: 20 },
    exercicios: clonar(TREINO_PADRAO),
  };
}

/* Formato salvo:
   { app, versao, config, marco: 'AAAA-MM-DD'|null, ultimoBackup,
     dias: { 'AAAA-MM-DD': { forca: { voltas, valores: { exercicio: { medida: n } } },
                             corrida: { km, seg, obs }, energia, dor } } } */
function estadoVazio() {
  return { app: 'treino', versao: 1, config: configPadrao(), dias: {}, marco: null, ultimoBackup: null };
}

// ---------- Validação (usada ao abrir e ao importar) ----------
const eData = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && chaveDe(deChave(s)) === s;
const eObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
function num(x, min, max, reserva) {
  return typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : reserva;
}
const texto = (x, max = 200) => (typeof x === 'string' ? x.slice(0, max) : '');

function normalizar(bruto) {
  if (!eObj(bruto) || bruto.app !== 'treino' || !eObj(bruto.dias)) return null;
  const e = estadoVazio();
  const c = eObj(bruto.config) ? bruto.config : {};
  e.config.tema = c.tema === 'claro' ? 'claro' : 'escuro';
  for (const [grupo, max] of [['meta', 14], ['voltas', 52], ['corrida', 1000]]) {
    for (const k in e.config[grupo]) e.config[grupo][k] = num(c[grupo]?.[k], 0, max, e.config[grupo][k]);
  }
  if (Array.isArray(c.exercicios)) {
    e.config.exercicios = c.exercicios.filter((x) => eObj(x) && x.id && Array.isArray(x.medidas)).map((x) => ({
      id: texto(x.id, 60), nome: texto(x.nome, 60) || 'Exercício', alvo: texto(x.alvo), dica: texto(x.dica),
      ...(x.opcional === true && { opcional: true }), ...(x.oculto === true && { oculto: true }),
      medidas: x.medidas.filter((m) => eObj(m) && m.id).map((m) => ({
        id: texto(m.id, 60), rotulo: texto(m.rotulo, 20) || 'reps',
        padrao: num(m.padrao, 0, 9999, 0), passo: num(m.passo, 0.1, 100, 1),
      })),
    }));
  }
  for (const [data, d] of Object.entries(bruto.dias)) {
    if (!eData(data) || !eObj(d)) continue;
    const novo = {};
    if (eObj(d.forca)) {
      novo.forca = { voltas: num(d.forca.voltas, 1, 20, 2) };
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
