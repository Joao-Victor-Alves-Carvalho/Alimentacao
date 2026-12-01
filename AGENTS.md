# Alimentação — manual dos agentes (Claude e Codex)

Este arquivo é a **fonte única de instruções** para qualquer agente de IA que
trabalhe neste repositório: o Claude (Claude Code) e o Codex (ChatGPT). O
`CLAUDE.md` apenas importa este arquivo. Ao mudar uma regra, mude **aqui**.

Conversa, código, commits e documentação em **português do Brasil**.

## O que é o projeto

App pessoal do **João** (PWA, uso principal no **iPhone**, instalado pela tela
de início) para controlar a alimentação com foco em **desempenho físico e
mental**: calorias, macros, 22 vitaminas e minerais, ômega-3, colina, creatina e
os 9 aminoácidos essenciais, com metas por **dia de treino / dia comum** e por
**fase da dieta** (déficit, manutenção, bulking).

- Publicado no GitHub Pages: `https://joao-victor-alves-carvalho.github.io/Alimentacao/`
  (o Pages publica sozinho a partir da `main`).
- **Sem servidor e sem telemetria**: os registros do João ficam só no aparelho
  (`localStorage`), com backup por arquivo.
- O João não é programador: ele manda a ideia (muitas vezes pelo celular, às
  vezes com foto de rótulo) e espera o app atualizado. Explique em linguagem
  simples o que mudou e o que ele precisa conferir no celular.

## O que o app já faz

- **Hoje**: data do dia (setas para dias passados, editáveis), treino/comum,
  fase da dieta, treino detalhado (modalidade, minutos, intensidade → kcal pelo
  MET), calorias e macros, aviso de energia instável (açúcar sem fibra/proteína),
  quadro **Cérebro** (ômega-3, colina, B12, folato, ferro, vitamina D, magnésio),
  água, cafeína (com aviso de horário), check-in (sono, energia, foco, humor),
  lembrete de pesagem, **Refeições** salvas (seção própria) e a lista rápida
  agrupada por **categorias** recolhíveis.
- **Análise**: tudo o que está baixo, na meta ou acima do limite, e sugestões de
  quanto comer dos alimentos cadastrados (prioridade: exame baixo → cérebro →
  resto), com plano combinado e botão "Comi".
- **Histórico**: relatório da semana com ajustes, gráfico de peso, proteína dos
  últimos 7 dias, lista de dias.
- **Alimentos**: cardápio por categoria, lista rápida liga/desliga, apagar,
  cadastro manual.
- **Perfil**: dados, fase, cafeína, metas, exames de sangue, tema
  claro/escuro/automático, backup.

## Estrutura

Sem build: HTML, CSS e JavaScript puros (módulos ES). Não há dependências.

| Arquivo | Papel |
|---|---|
| `index.html`, `css/estilo.css` | Página e estilos (tokens de cor claro/escuro em `:root`) |
| `js/nutrientes.js` | Nutrientes (`CHAVES`), `CATEGORIAS`, `CEREBRO`, `CAFEINA`, ideias de alimentos |
| `js/calculos.js` | Funções puras: metas (Mifflin-St Jeor, fases, treino), somas, status, sugestões, água, cafeína |
| `js/bemestar.js` | Funções puras: check-in, peso, exames, relatório da semana |
| `js/armazenamento.js` | Estado no `localStorage`, datas, backup |
| `js/app.js` | Telas e eventos (renderiza HTML por string, eventos por `data-acao`) |
| `data/alimentos.json` | Alimentos padrão, valores **por 100 g** (ou 100 ml) |
| `sw.js` | Service worker (offline). **Aumente `VERSAO` a cada mudança no app.** |
| `tests/*.test.mjs` | Testes (`node --test`) |
| `docs/PARCERIA.md` | Como Claude e Codex dividem e coordenam o trabalho |

## Validar antes de entregar

```bash
npm test        # testes dos cálculos e da integridade dos alimentos
npm run check   # sintaxe de todos os arquivos JS
python3 -m http.server 8000   # abrir http://localhost:8000 (se puder testar no navegador)
```

Nunca diga que testes passaram sem rodar. Se puder, teste a tela num navegador
com largura de celular (390 px) e confira que nada passa da largura da tela.
Testes não confirmam a experiência no iPhone: diga ao João o que conferir.

## Cadastrar um alimento (pedido mais comum)

1. Adicione um objeto em `data/alimentos.json` → `alimentos`: `id` (minúsculo,
   com hífens, único), `nome`, `categoria` (um id de `CATEGORIAS`), `medida`
   (`{"nome","plural","gramas"}` para medida caseira, ou `null` para gramas),
   `lista` (`true` para aparecer na lista rápida) e `n` com **todas** as chaves
   de `CHAVES`. Suplementos levam `maxDia` (máximo de unidades por dia que as
   sugestões podem indicar).
2. Valores **por 100 g do alimento como é comido** (cozido, grelhado…). Fontes:
   rótulo enviado pelo João (prioridade), TACO (Unicamp) e USDA FoodData
   Central. Aminoácidos em gramas; `metcys` = metionina + cisteína, `phetyr` =
   fenilalanina + tirosina; `acucar` = açúcares totais.
3. Rótulo por porção → multiplique para 100 g. Use a coluna do **produto como
   vendido** (pó, cápsula), não a do "preparado com leite".
4. Não invente números de rótulo. Se as fontes divergirem e não houver foto, peça
   a foto da tabela nutricional ao João.
5. Informe no PR a fonte e a medida usada. Rode `npm test` (confere chaves,
   valores ≥ 0, kcal coerentes com os macros, açúcar ≤ carboidrato, categoria).
6. Aumente `VERSAO` em `sw.js`.

## Fluxo de trabalho (autorizado pelo João, vale para os dois agentes)

1. Atualize a `main` e crie uma **branch própria por ideia**:
   `claude/<ideia>` ou `codex/<ideia>` (ex.: `codex/oleo-de-soja`).
2. Antes de começar, veja os **PRs abertos**: se outro agente já mexe no mesmo
   assunto ou nos mesmos trechos, combine pelo PR ou espere o merge.
3. Faça a mudança, rode `npm test` e `npm run check`, aumente `VERSAO`.
4. Abra um **PR para `main`** com o modelo de `.github/pull_request_template.md`.
5. Espere o workflow **`testes`** passar. Com testes verdes, o agente **pode
   fazer o merge** sozinho. Se o seu ambiente não permitir merge, deixe o PR
   pronto e diga ao João "pronto para merge" (ele toca em *Merge* ou pede ao
   outro agente).
6. Depois do merge, confira que o GitHub Pages publicou e avise o João:
   "é só fechar e abrir o app" (às vezes duas vezes, por causa do cache).

Nunca: enviar direto para a `main`, pular ou desligar testes, fazer merge com
teste falhando, reescrever o histórico de branch do outro agente, versionar
segredos. Commits convencionais (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).

## Conflitos entre os dois agentes

- `VERSAO` em `sw.js` muda em quase todo PR. Ao atualizar sua branch com a
  `main`, fique com **o maior número + 1**.
- `data/alimentos.json`: um alimento por objeto; em conflito, mantenha os dois
  lados (nunca apague o alimento do outro).
- Prefira PRs pequenos e rápidos de mergear: menos tempo aberto, menos conflito.

## Regras do produto

- Toda meta nova precisa de fonte (IOM/DRI, OMS, ISSFAL etc.) citada no código
  ou no app. Não dê conselho médico; para exames e suplementos, diga para
  confirmar com médico/nutricionista.
- Dias passados não mudam ao mudar cadastros ou a fase: cada dia guarda cópia
  dos alimentos (`base`) e a fase (`objetivo`).
- Dados salvos no aparelho do João precisam continuar funcionando: novos campos
  com padrão, nunca renomear chave salva sem migração.
- Acessível no celular: botões de pelo menos 44 px, contraste nos dois temas.
