// Treino guiado: percorre o circuito com timer, bipes e ritmo das repetições.
'use strict';

const Guia = (() => {
  const CHAVE_GUIA = `${CHAVE}.andamento`;
  const caixa = document.querySelector('#guia');
  let circuito, voltas, passos = [], i = 0;
  let fase;            // 'preparo' | 'reps' | 'tempo' | 'descanso' | 'fim'
  let inicio, duracao; // ms no relógio performance.now(); duracao em s (Infinity em reps)
  let proximo;         // próximo segundo inteiro ainda sem bipe agendado
  let pausadoEm = null, relogio, audio, trava, ultimoTexto;

  // ---------- Som ----------
  // O bipe é agendado no relógio do áudio, um pouco antes da hora: o ritmo não oscila com a tela.
  function bipe(freq, dur, vol, emMs = 0) {
    if (!audio) return;
    const t = audio.currentTime + Math.max(0, emMs) / 1000, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.setValueAtTime(vol, t + dur - 0.02);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + dur);
  }
  // Som que cai no segundo s da fase atual.
  function somDo(s, emMs) {
    if (fase === 'reps') {
      const { desce, sobe } = passos[i].medida, ciclo = desce + sobe;
      if (!estado.config.ritmo || !ciclo) return;
      const p = s % ciclo;
      if (p === 0 && desce) bipe(440, 0.12, 0.5, emMs);
      else if (p === desce) bipe(880, 0.12, 0.5, emMs);
      else bipe(660, 0.03, 0.12, emMs);
      return;
    }
    const falta = duracao - s;
    if (falta === 0) { bipe(1175, fase === 'preparo' ? 0.2 : 0.5, 0.7, emMs); navigator.vibrate?.(200); }
    else if (falta <= 3 && s > 0) bipe(784, 0.1, 0.5, emMs);
  }

  // ---------- Sequência ----------
  function montar() {
    passos = [];
    for (let v = 1; v <= voltas; v++) {
      for (const ex of exerciciosDe(circuito)) {
        const ultimos = ultimosValores(ex.id, somarDias(hoje(), 1)) || {};
        for (const medida of ex.medidas) {
          if (medida.tipo !== 'carga') passos.push({ ex, medida, volta: v, seg: Math.max(1, Math.round(ultimos[medida.id] || medida.padrao)) });
        }
      }
      if (v < voltas && passos.length) passos.push({ descanso: true, volta: v });
    }
  }
  // Começa 100 ms à frente para o primeiro bipe também ser agendado com antecedência.
  function entrar(f, seg) {
    fase = f; duracao = seg; inicio = performance.now() + 100; proximo = 0; pausadoEm = null; ultimoTexto = '';
    desenhar();
  }
  function ir(n) {
    i = Math.max(0, n);
    if (i >= passos.length) return terminar();
    localStorage.setItem(CHAVE_GUIA, JSON.stringify({ data: hoje(), circuito, voltas, i }));
    if (passos[i].descanso) entrar('descanso', Math.max(1, estado.config.descanso.voltas));
    else entrar('preparo', Math.max(1, estado.config.descanso.preparo));
  }
  function terminar() {
    localStorage.removeItem(CHAVE_GUIA);
    // Preserva repetições já anotadas hoje, se forem deste circuito.
    alterarDia(hoje(), (d) => {
      const v = d.forca?.circuito === circuito && d.forca.valores;
      d.forca = { circuito, voltas, ...(v && { valores: v }) };
    });
    fase = 'fim'; clearInterval(relogio); soltarTela(); desenhar();
    [0, 180, 360].forEach((ms, k) => bipe([784, 988, 1175][k], k === 2 ? 0.5 : 0.15, 0.6, ms));
  }

  function tique() {
    if (pausadoEm !== null || fase === 'fim') return;
    const agora = performance.now() - inicio;
    while (proximo * 1000 - agora < 150 && proximo <= duracao) {
      const em = proximo * 1000 - agora;
      if (em > -200) somDo(proximo, em); // atrasado demais (app em segundo plano): pula o som
      proximo++;
    }
    if (agora >= duracao * 1000) {
      if (fase !== 'preparo') return ir(i + 1);
      const p = passos[i];
      return entrar(p.medida.tipo, p.medida.tipo === 'tempo' ? p.seg : Infinity);
    }
    numeros(agora / 1000);
  }

  // ---------- Tela ----------
  function numeros(s) {
    let n, legenda;
    s = Math.max(0, s);
    if (fase === 'reps') {
      const m = passos[i].medida, ciclo = m.desce + m.sobe;
      if (estado.config.ritmo && ciclo) {
        n = Math.floor(s / ciclo) + 1;
        legenda = s % ciclo < m.desce ? 'desce' : 'sobe';
      } else { n = m.faixa.split(' ')[0] || '✓'; legenda = m.faixa ? m.rotulo : 'no seu ritmo'; }
    } else {
      n = Math.max(1, Math.ceil(duracao - s));
      legenda = { preparo: 'prepare-se', tempo: 'segure', descanso: 'respire' }[fase];
    }
    if (`${n}${legenda}` === ultimoTexto) return;
    ultimoTexto = `${n}${legenda}`;
    caixa.querySelector('.numero').textContent = n;
    caixa.querySelector('.fase').textContent = legenda;
  }
  function nomeDo(p) {
    if (!p) return 'fim do treino';
    if (p.descanso) return 'descanso';
    return p.ex.nome + (p.ex.medidas.filter((m) => m.tipo !== 'carga').length > 1 ? ` (${p.medida.rotulo})` : '');
  }
  function desenhar() {
    if (fase === 'fim') {
      caixa.className = 'fim';
      caixa.innerHTML = `<div class="meio"><h1>Treino feito</h1><p>Circuito ${circuito} · ${voltas} ${voltas === 1 ? 'volta' : 'voltas'}. Já está registrado.</p></div>
        <div class="controles"><button class="principal" data-acao="guia" data-b="fechar">Pronto</button></div>`;
      return;
    }
    const p = passos[i], desc = p.descanso, m = p.medida;
    const alvo = desc ? `Volta ${p.volta} feita` : m.tipo === 'tempo' ? `${p.seg} segundos` : m.faixa ? `${m.faixa} · ${m.rotulo}` : p.ex.alvo;
    caixa.className = fase;
    caixa.innerHTML = `
      <div class="topo"><p class="cresce">Circuito ${circuito} · volta ${desc ? p.volta + 1 : p.volta} de ${voltas}</p>
        <button data-acao="guia" data-b="ritmo" aria-pressed="${estado.config.ritmo}">Ritmo ${estado.config.ritmo ? 'ligado' : 'desligado'}</button>
        <button class="fechar" data-acao="guia" data-b="fechar" aria-label="Sair do treino">✕</button></div>
      <div class="barra-guia"><i style="width:${(i / passos.length) * 100}%"></i></div>
      <div class="meio"><h1>${esc(desc ? 'Descanso' : nomeDo(p))}</h1><p>${esc(alvo)}</p>${!desc && p.ex.dica ? `<p class="suave">${esc(p.ex.dica)}</p>` : ''}
        <div class="numero"></div><div class="fase"></div></div>
      <p class="seguir">A seguir: ${esc(nomeDo(passos[i + 1]))}</p>
      <div class="controles">
        ${fase === 'reps' ? '<button class="principal forca" data-acao="guia" data-b="avancar">Terminei</button>' : ''}
        <div class="linha"><button class="cresce" data-acao="guia" data-b="voltar" ${i ? '' : 'disabled'}>Voltar</button>
          <button class="cresce" data-acao="guia" data-b="pausar">${pausadoEm === null ? 'Pausar' : 'Retomar'}</button>
          <button class="cresce" data-acao="guia" data-b="avancar">Pular</button></div></div>`;
    ultimoTexto = '';
    numeros(((pausadoEm ?? performance.now()) - inicio) / 1000);
  }

  // ---------- Tela acesa ----------
  async function prenderTela() {
    try {
      const nova = await navigator.wakeLock?.request('screen');
      if (caixa.open && fase !== 'fim') trava = nova; else nova?.release();
    } catch { /* sem permissão: segue */ }
  }
  function soltarTela() { trava?.release().catch(() => {}); trava = null; }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && caixa.open && fase !== 'fim') { prenderTela(); audio?.resume(); } });

  function abrir(n) {
    montar();
    if (!passos.length) return;
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume(); // só funciona dentro do toque em "Começar"
    caixa.showModal();
    prenderTela();
    clearInterval(relogio); relogio = setInterval(tique, 50);
    ir(n);
  }
  caixa.addEventListener('close', () => { clearInterval(relogio); soltarTela(); audio?.suspend(); render(); });

  function salvo() {
    try { const a = JSON.parse(localStorage.getItem(CHAVE_GUIA)); return a?.data === hoje() ? a : null; } catch { return null; }
  }
  return {
    aberto: () => caixa.open,
    emAndamento: () => salvo()?.circuito,
    comecar(c) { circuito = c; voltas = plano(hoje()).voltas; circuitoVisto = null; abrir(0); },
    continuar() { const a = salvo(); if (!a) return render(); ({ circuito, voltas } = a); abrir(a.i); },
    botao(b) {
      if (b === 'fechar') return caixa.close();
      if (b === 'avancar') return ir(i + 1);
      if (b === 'voltar') return ir(i - 1);
      if (b === 'ritmo') { estado.config.ritmo = !estado.config.ritmo; salvar(); return fase === 'reps' && pausadoEm === null ? entrar('reps', Infinity) : desenhar(); }
      if (pausadoEm === null) pausadoEm = performance.now();
      else { inicio += performance.now() - pausadoEm; pausadoEm = null; }
      desenhar();
    },
  };
})();
