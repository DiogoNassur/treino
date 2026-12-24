# Treino

Meu circuito de treino no celular: ordem dos exercícios, voltas, figuras animadas e um guia com timer, bipes e ritmo. PWA sem build, sem dependências e sem backend.

| Arquivo | O que tem |
|---|---|
| `treino.js` | treino padrão e o que fica salvo no celular |
| `figuras.js` | bonecos animados e instruções de execução |
| `guia.js` | treino guiado: timer, bipes e ritmo |
| `app.js` | telas e edição |
| `sw.js` | funcionamento offline |

**Rodar no computador:** `python3 -m http.server` nesta pasta e abrir `http://localhost:8000`.

**Publicar uma mudança:** aumente `VERSAO` em `sw.js`. Sem isso, o celular continua na versão antiga. A versão nova aparece na segunda abertura do app.
