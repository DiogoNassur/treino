// O treino padrão e o que fica salvo no celular (localStorage).
'use strict';

// Etapa 'reps': o guia marca o ritmo (desce/sobe, em segundos). 'tempo': contagem regressiva.
const reps = (faixa, desce = 2, sobe = 1, rotulo = '') => ({ tipo: 'reps', rotulo, faixa, desce, sobe, seg: 20 });
const tempo = (seg, rotulo = '') => ({ tipo: 'tempo', rotulo, faixa: '', desce: 2, sobe: 1, seg });

const TREINO_PADRAO = [
  { id: 'flexao', circuito: 'A', nome: 'Flexão de braço', alvo: 'Até sobrarem 2–3 repetições', dica: '', etapas: [reps('')] },
  { id: 'agachamento', circuito: 'A', nome: 'Agachamento', alvo: '10–15 repetições, descendo devagar',
    dica: 'Acima de 15 fáceis, segure um halter de 10 kg no peito.', etapas: [reps('10–15 repetições', 3)] },
  { id: 'barra', circuito: 'A', nome: 'Barra', alvo: '3–5 negativas + dead hang de 20–30 s',
    dica: 'Suba com a ajuda da cadeira.', etapas: [reps('3–5 repetições', 4, 4, 'negativas'), tempo(20, 'dead hang')] },
  { id: 'prancha', circuito: 'A', nome: 'Prancha', alvo: '20–40 s', dica: '', etapas: [tempo(20)] },
  { id: 'afundo', circuito: 'B', nome: 'Afundo para trás', alvo: '6–8 repetições por perna',
    dica: 'Comece sem peso. Mão na cadeira se faltar equilíbrio.', etapas: [reps('6–8 por perna')] },
  { id: 'ombro', circuito: 'B', nome: 'Desenvolvimento de ombro', alvo: '6–12 repetições, 2 halteres de 10 kg',
    dica: 'Se pesar, faça um braço por vez.', etapas: [reps('6–12 repetições')] },
  { id: 'ponte', circuito: 'B', nome: 'Ponte de glúteo', alvo: '10–15 repetições',
    dica: 'Quando ficar fácil: halter sobre o quadril ou uma perna por vez.', etapas: [reps('10–15 repetições')] },
  { id: 'escapular', circuito: 'B', nome: 'Barra escapular', alvo: '5–8 repetições, braços esticados',
    dica: 'Movimento curto: só os ombros se mexem.', etapas: [reps('5–8 repetições', 2, 2)] },
  { id: 'hang', circuito: 'B', nome: 'Dead hang', alvo: '20–30 s', dica: 'Opcional.', etapas: [tempo(20)] },
];
const CIRCUITOS = ['A', 'B'];
const clonar = (x) => JSON.parse(JSON.stringify(x));

// A chave 'treino-app' guarda os registros da versão antiga. Ela não é usada nem apagada.
const CHAVE = 'treino-app.v3';

let estado = (() => {
  const padrao = { exercicios: clonar(TREINO_PADRAO), voltas: 2, descanso: 75, preparo: 5, ritmo: true, ultimo: null,
    modo: 'tempo', janela: 45, troca: 10 }; // por tempo: cada exercício de repetição dura `janela` segundos
  try {
    const e = { ...padrao, ...JSON.parse(localStorage.getItem(CHAVE)) };
    // A remada saiu do treino: troca também em quem já tinha a lista salva.
    e.exercicios = e.exercicios.map((x) => (x.id === 'remada' ? clonar(TREINO_PADRAO.find((n) => n.id === 'escapular')) : x));
    return e;
  } catch { return padrao; }
})();

const porTempo = () => estado.modo === 'tempo';

function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { alert('Não foi possível salvar neste navegador.'); }
}
const doCircuito = (c) => estado.exercicios.filter((x) => x.circuito === c);
const daVez = () => (estado.ultimo === 'A' ? 'B' : 'A');
