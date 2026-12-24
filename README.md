# Treino

App pessoal de registro de treino. PWA sem build, sem dependências e sem backend.

| Arquivo | O que tem |
|---|---|
| `dados.js` | treino padrão, gravação no `localStorage`, datas e cálculos |
| `app.js` | telas e ações |
| `guia.js` | treino guiado: timer, bipes e ritmo |
| `graficos.js` | gráficos em SVG |
| `style.css` | visual (cores no topo) |
| `sw.js` | funcionamento offline |

**Rodar no computador:** `python3 -m http.server` nesta pasta e abrir `http://localhost:8000`.

**Publicar uma mudança:** aumente `VERSAO` em `sw.js`. Sem isso, o celular continua na versão antiga. A versão nova aparece na segunda abertura do app.

**Dados:** ficam só no aparelho e presos ao endereço do site. Antes de trocar de celular, de navegador ou de endereço, exporte o backup em Ajustes.
