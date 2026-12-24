// Bonecos animados. Cada figura tem duas poses: alto (fim da subida) e baixo (fim da descida).
// Informa-se quadril, ombro, mãos e pés; cotovelos e joelhos são calculados, então os ossos não esticam.
'use strict';

const Figuras = (() => {
  // q: quadril, o: ombro, m: mão, p: pé, m2/p2: lado de trás
  const F = {
    flexao: { alto: { q: [91, 107], o: [130, 91], m: [131, 133], p: [36, 131] }, baixo: { q: [96, 124], o: [137, 119], m: [131, 133], p: [36, 131] },
      busca: 'flexão de braço execução correta',
      como: ['Mãos um pouco mais abertas que os ombros.', 'Corpo reto da cabeça ao calcanhar.', 'Cotovelos a uns 45° do corpo, peito perto do chão.'] },
    agachamento: { alto: { q: [98, 72], o: [100, 30], m: [122, 66], p: [100, 131] }, baixo: { q: [72, 104], o: [94, 68], m: [134, 72], p: [100, 131] },
      busca: 'agachamento livre peso do corpo execução correta',
      como: ['Pés na largura dos ombros.', 'Quadril para trás e para baixo, como se fosse sentar.', 'Calcanhar no chão e joelho na direção do pé.'] },
    barra: { props: 'barra', alto: { q: [84, 72], o: [90, 31], m: [100, 18], p: [60, 94] }, baixo: { q: [97, 104], o: [98, 62], m: [100, 18], p: [72, 126] },
      busca: 'barra fixa negativa execução iniciantes',
      como: ['Suba com a cadeira até o queixo passar da barra.', 'Tire os pés e desça em 3–5 s, sem despencar.', 'Vá até o braço esticar e volte pela cadeira.'] },
    hang: { props: 'barra', alto: { q: [97, 104], o: [98, 62], m: [100, 18], p: [84, 160] },
      busca: 'dead hang barra fixa como fazer',
      como: ['Mãos na largura dos ombros, braços esticados.', 'Ombros firmes, sem deixar subir até as orelhas.', 'Respire devagar. Solte antes de a mão falhar.'] },
    prancha: { alto: { q: [95, 118], o: [135, 111], m: [157, 133], p: [36, 131] },
      busca: 'prancha abdominal execução correta',
      como: ['Cotovelos embaixo dos ombros.', 'Abdômen e glúteo contraídos.', 'Quadril nem caído nem empinado. Continue respirando.'] },
    afundo: { alto: { q: [111, 72], o: [112, 30], m: [115, 72], p: [116, 131], p2: [109, 131] }, baixo: { q: [90, 99], o: [93, 57], m: [97, 99], p: [116, 131], p2: [47, 129] },
      busca: 'afundo para trás execução correta',
      como: ['Dê um passo para trás e desça reto.', 'Joelho de trás perto do chão, tronco alto.', 'Empurre com o calcanhar da frente para voltar.'] },
    ombro: { peso: ['m'], alto: { q: [100, 72], o: [100, 30], m: [103, -13], p: [100, 131] }, baixo: { q: [100, 72], o: [100, 30], m: [115, 24], p: [100, 131] },
      busca: 'desenvolvimento de ombro com halteres em pé execução',
      como: ['Halteres na altura dos ombros.', 'Empurre para cima até quase esticar os braços.', 'Abdômen e glúteo firmes, sem arquear as costas.'] },
    ponte: { alto: { q: [95, 105], o: [60, 128], m: [102, 132], p: [134, 131] }, baixo: { q: [101, 127], o: [60, 128], m: [102, 132], p: [134, 131] },
      busca: 'ponte de glúteo execução correta',
      como: ['Deitado, pés no chão perto do quadril.', 'Empurre o chão com os calcanhares e suba o quadril.', 'Aperte o glúteo em cima, sem arquear a lombar.'] },
    remada: { props: 'cadeira', peso: ['m'], alto: { q: [70, 76], o: [107, 57], m: [92, 78], p: [80, 131], m2: [138, 87] }, baixo: { q: [70, 76], o: [107, 57], m: [108, 100], p: [80, 131], m2: [138, 87] },
      busca: 'remada unilateral com halter execução correta',
      como: ['Uma mão na cadeira, tronco inclinado e costas retas.', 'Puxe o halter em direção ao quadril.', 'Desça devagar, sem girar o tronco.'] },
  };
  const BRACO = 22, PERNA = 30, SVG = 'http://www.w3.org/2000/svg';

  function junta([ax, ay], [bx, by], l, lado) {
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, h = Math.sqrt(Math.max(0, l * l - (d * d) / 4)) * lado;
    return [(ax + bx) / 2 + (dy / d) * h, (ay + by) / 2 - (dx / d) * h];
  }
  const el = (tag, at, pai) => { const e = document.createElementNS(SVG, tag); for (const k in at) e.setAttribute(k, at[k]); pai.append(e); return e; };

  // t(): 0 = alto, 1 = baixo. Anima enquanto o desenho estiver na tela.
  function criar(id, t) {
    const f = F[id];
    if (!f) return null;
    const svg = document.createElementNS(SVG, 'svg');
    const topo = { ombro: -28, flexao: 62, prancha: 62, ponte: 62 }[id] ?? 0; // corta o vazio acima
    svg.setAttribute('viewBox', `10 ${topo} 170 ${144 - topo}`); svg.setAttribute('class', 'figura'); svg.setAttribute('aria-hidden', 'true');
    const noAr = f.props === 'barra';
    if (!noAr) el('path', { d: 'M14 137H176', class: 'chao' }, svg);
    if (f.props === 'cadeira') el('path', { d: 'M126 92H160V52M128 92V135M160 92V135', class: 'apoio' }, svg);
    const fundo = el('path', { class: 'membro fundo' }, svg), corpo = el('path', { class: 'membro' }, svg), cabeca = el('circle', { r: 9, class: 'cabeca' }, svg);
    if (noAr) { svg.setAttribute('viewBox', '10 -6 170 172'); el('circle', { cx: 100, cy: 18, r: 5, class: 'ferro' }, svg); }
    const pesos = (f.peso || []).map(() => el('path', { class: 'halter' }, svg));
    const l = (...ps) => 'M' + ps.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L');
    const pose = (k) => {
      const P = {}, b = f.baixo || f.alto;
      for (const n in f.alto) P[n] = f.alto[n].map((v, i) => v + (b[n][i] - v) * k);
      const { q, o, m, p, m2, p2 } = P, pe = (a) => (noAr ? a : [a[0] + (id === 'flexao' || id === 'prancha' ? 2 : 10), a[1] + 2]);
      corpo.setAttribute('d', l(o, junta(o, m, BRACO, -1), m) + l(o, q, junta(q, p, PERNA, 1), p, pe(p)));
      fundo.setAttribute('d', (m2 ? l(o, junta(o, m2, BRACO, -1), m2) : '') + (p2 ? l(q, junta(q, p2, PERNA, 1), p2, pe(p2)) : ''));
      const d = Math.hypot(o[0] - q[0], o[1] - q[1]);
      cabeca.setAttribute('cx', o[0] + (o[0] - q[0]) / d * 17); cabeca.setAttribute('cy', Math.min(noAr ? 999 : 126, o[1] + (o[1] - q[1]) / d * 17));
      pesos.forEach((h) => h.setAttribute('d', `M${m[0] - 11} ${m[1]}h22M${m[0] - 10} ${m[1] - 5}v10M${m[0] + 10} ${m[1] - 5}v10`));
    };
    pose(0);
    if (f.baixo && t) {
      const quadro = () => { if (!svg.isConnected) return; pose(t()); requestAnimationFrame(quadro); };
      requestAnimationFrame(quadro);
    }
    return svg;
  }
  // Posição no ciclo desce/sobe, com início e fim suaves.
  function posicao(s, desce, sobe) {
    if (!(desce + sobe)) { desce = 2; sobe = 1; }
    const x = ((s % (desce + sobe)) + desce + sobe) % (desce + sobe);
    const k = x < desce ? x / desce : 1 - (x - desce) / sobe;
    return k * k * (3 - 2 * k);
  }
  return { criar, posicao, info: (id) => F[id] };
})();
