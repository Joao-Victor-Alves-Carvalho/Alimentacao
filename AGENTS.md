# Ambrosia (antigo Alimentação) — manual dos agentes (Claude e Codex)

Este arquivo é a **fonte única de instruções** para qualquer agente de IA que
trabalhe neste repositório: o Claude (Claude Code) e o Codex (ChatGPT). O
`CLAUDE.md` apenas importa este arquivo. Ao mudar uma regra, mude **aqui**.

Conversa, código, commits e documentação em **português do Brasil**.

## O que é o projeto

**Ambrosia** é o nome do app dentro do Renaissance. O repositório, o endereço, a
chave `alimentacao:v1`, o prefixo de cache `alimentacao-v` e o `start_url`
**continuam com o nome antigo de propósito**: renomear perde dados do João.
Estado atual e pendências: `docs/HANDOFF.md`.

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
  MET), calorias e macros, informação sobre açúcares do dia,
  quadro **Cérebro** (ômega-3, colina, B12, folato, ferro, vitamina D, magnésio),
  água, cafeína (com aviso de horário), check-in (sono, energia, foco, humor),
  lembrete de pesagem, **Refeições** salvas (seção própria) e a lista rápida
  agrupada por **categorias** recolhíveis.
- **Análise**: tudo o que está baixo, na meta ou acima do limite, e sugestões de
  quanto comer dos alimentos cadastrados (ordem: o que o João escolheu →
  cérebro → resto; nunca suplementos nem doces), com plano combinado e botão "Comi".
- **Histórico**: relatório da semana com ajustes, gráfico de peso, proteína dos
  últimos 7 dias, lista de dias.
- **Alimentos**: cardápio por categoria, lista rápida liga/desliga, apagar,
  cadastro manual. Aba **Plano e compras**: refeições salvas em cada dia da
  semana (copiar um dia para todos), kcal/proteína/custo por dia, **lista de
  compras** da semana (marcar comprado) e preços (por unidade ou por kg). No
  Hoje, o botão **"+ Plano de hoje"** marca as refeições planejadas.
  **Cardápios prontos** (receitas só com alimentos do app, em `js/cardapios.js`):
  "Salvar nas refeições" (entra no Hoje e no plano) ou "Comi hoje"; com o
  módulo Receitas ligado, eles aparecem na biblioteca em vez do Plano.
- **Módulos opcionais** (na aba Alimentos; ligar/desligar em *Perfil → Módulos
  opcionais*; desligar só esconde, nunca apaga dados):
  - **Receitas**: receitas do João + cardápios prontos, com ingredientes, preparo,
    rendimento, tempo e etiquetas livres. Ingrediente que existe no cardápio conta
    nos nutrientes; texto livre fica só na receita. "O que tenho em casa" sugere
    receitas em que faltam no máximo 2 ingredientes. Filtros: tempo, até 4
    ingredientes, favoritas, minhas, etiquetas. "Registrar no Hoje" (por porção,
    sempre no dia de hoje, com confirmação, valores estimados e Desfazer), compras
    de várias receitas juntas, "Salvar nas refeições" e "Pôr na lista de compras".
    **Sem restrição alimentar automática**: preferências são só as que o João marcar.
  - **Lista de compras**: itens manuais, das receitas ou do plano da semana, por
    seção do mercado, com quantidade e unidade; editar, marcar, remover; "Concluir
    compra" guarda os marcados no histórico (dá para usar de novo) e oferece um
    botão para marcá-los em "O que tenho em casa". Tem itens habituais e listas salvas. A lista calculada do Plano (com preços) continua lá.
- **Academia** (inspirada no Relógio do iPhone): **Treino** (registro de
  musculação: começar treino, adicionar exercícios, registrar séries de carga ×
  repetições já preenchidas com a última vez, descanso automático entre séries
  pelo temporizador, selo de recorde pelo 1RM estimado de Epley, histórico de
  treinos e evolução por exercício; ao terminar, o dia vira "dia de treino" com
  os minutos de musculação), **Alarmes** (hora, nome,
  dias, som, soneca de 9 min, liga/desliga), **Cronômetro** (voltas, mais rápida
  e mais lenta) e **Temporizadores** (lista de ativos com pausar no anel e ×;
  tocar abre o detalhe com anel grande, horário de término e +1 min). O novo
  temporizador abre **só pelo "+"**, numa janela que sobe de baixo, com **rodas**
  de horas/min/s já no **padrão das Ajustes da Academia**, rótulo, som e
  **Atalhos** em círculos (configuráveis nas Ajustes; um toque já inicia); a
  janela some ao iniciar. Cada timer iniciado entra nos **Recentes** (um toque
  reinicia; *Editar* seleciona e apaga). Aviso de fim em tela cheia (hora,
  Repetir/Adiar e Parar). Limitação do iPhone: app instalado pela web **só toca som com o app
  aberto**; o tempo continua contando fechado (é calculado pelo relógio).
  Som no iPhone: o aviso toca por um `<audio>` com WAV gerado no próprio app e
  sessão de áudio `playback` (iOS 17+), para tocar mesmo no modo silencioso; o
  áudio só destrava depois de um toque na tela (a cada abertura do app). **App
  web não vibra no iPhone** (`navigator.vibrate` não existe lá): o aviso pisca.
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
| `js/academia.js` | Funções puras da Academia: temporizadores, recentes, cronômetro, alarmes |
| `js/cardapios.js` | Cardápios prontos (receitas com ids de `data/alimentos.json`) |
| `js/plano.js` | Funções puras do plano da semana: refeições por dia, nutrientes, custo, lista de compras |
| `js/receitas.js`, `js/compras.js` | Funções puras dos módulos Receitas e Lista de compras |
| `js/cozinha-tela.js` | Telas dos dois módulos (mesmo padrão da Academia: `criarCozinha({...})`) |
| `js/treino.js`, `js/treino-tela.js` | Registro de treino: lógica pura (sessões, séries, 1RM, evolução) e a seção Treino da Academia |
| `renaissance/` | Identidade oficial (renaissance-design). **Não editar à mão** |
| `js/integracao.js` | Ponto de encaixe futuro com o renaissance-core; fechado, sem rede |
| `js/versao.js` | Versão mostrada no Perfil, igual à `VERSAO` do `sw.js` |
| `js/academia-tela.js` | Tela da Academia, som (Web Audio), tela ligada (Wake Lock), avisos |
| `data/alimentos.json` | Alimentos padrão, valores **por 100 g** (ou 100 ml) |
| `sw.js` | Service worker (offline). **Aumente `VERSAO` (e `js/versao.js`) a cada mudança no app.** Nunca apague nem leia caches sem o prefixo `alimentacao-v` |
| `tests/*.test.mjs` | Testes (`node --test`) |
| `tests/e2e/` | Testes de tela com Playwright (`npm run e2e`) e servidor estático sem dependências |
| `docs/PARCERIA.md` | Como Claude e Codex dividem e coordenam o trabalho |

## Validar antes de entregar

```bash
npm test        # testes dos cálculos e da integridade dos alimentos
npm run check   # sintaxe de todos os arquivos JS
npm run e2e     # testes de tela no Chromium (precisa do Playwright)
NAVEGADOR=webkit npm run e2e   # os mesmos, no motor do Safari
python3 -m http.server 8000   # abrir http://localhost:8000 (se puder testar no navegador)
```

Os **testes de tela** (`tests/e2e/telas.e2e.mjs`) também rodam no check
`testes` do GitHub: as 6 abas nos dois temas (sem erro, sem passar de 390 px,
botões ≥ 44 px), registrar comida e reabrir, busca, temporizador (janela pelo
"+", atalho, aviso de fim), cronômetro e alarme. Funcionalidade nova de tela
ganha um teste ali. Se o seu ambiente não tiver o Playwright, rode o resto e
deixe o CI validar.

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
   valores ≥ 0, kcal coerentes com os macros, açúcar ≤ carboidrato, categoria
   e, em `tests/auditoria.test.mjs`, aminoácidos coerentes com a proteína,
   fibra ≤ carboidrato e micronutrientes dentro do plausível por 100 g, para
   pegar erro de unidade). Se um valor correto fugir da regra, documente-o em
   `EXCECOES` nesse teste, com a fonte.
6. Aumente `VERSAO` em `sw.js`.

## Fluxo de trabalho (autorizado pelo João, vale para os dois agentes)

1. Atualize a `main` e crie uma **branch própria por ideia**:
   `claude/<ideia>` ou `codex/<ideia>` (ex.: `codex/oleo-de-soja`).
2. Antes de começar, veja os **PRs abertos**: se outro agente já mexe no mesmo
   assunto ou nos mesmos trechos, combine pelo PR ou espere o merge.
3. Faça a mudança, rode `npm test` e `npm run check`, aumente `VERSAO`.
4. Abra um **PR para `main`** com o modelo de `.github/pull_request_template.md`.
5. Espere o workflow **`testes`** passar. Se a tarefa veio de um **pedido do
   João**, com testes verdes e a branch atualizada, o agente **faz o merge
   sozinho** (squash) e publica, sem perguntar: veja "Publicação autorizada pelo
   João". Se a ideia foi do próprio agente (o João não pediu), deixe o PR pronto
   e avise. Se o seu ambiente não permitir merge, avise o João (ele toca em
   *Merge* ou pede ao outro agente).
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

## Fluxo de trabalho para dois agentes

O **GitHub é a única fonte da verdade**, não a memória da conversa nem uma cópia
local antiga. Estas rotinas complementam o "Fluxo de trabalho" acima.

### Rotina de início (sempre, antes de mudar qualquer coisa)

1. `git fetch` e partir da **`main` do GitHub** (`origin/main`), nunca de uma
   cópia local antiga.
2. Listar os **PRs abertos** (título, branch e autor). Se algum já trata do
   mesmo assunto, **não começar outro**: avisar o João e combinar pelo PR.
3. Ler os **commits novos da `main`** desde a última tarefa e **reler o
   `AGENTS.md`** (e o `CLAUDE.md`) se tiverem mudado.
4. **Reservar a tarefa** com uma branch própria (`claude/<assunto>` ou
   `codex/<assunto>`). Se for demorar, abrir logo um **PR em rascunho** (draft)
   para o outro agente ver que o assunto está em andamento.

### Rotina antes do merge

1. Se a `main` mudou desde que a branch foi criada, **trazer as mudanças para a
   branch** (merge da `origin/main` na sua branch), resolver conflitos,
   **rodar os testes de novo** e **esperar o CI passar outra vez**.
2. Se outro PR já usou o mesmo número de `VERSAO` em `sw.js`, subir para o
   próximo (maior número + 1).
3. Tirar o PR do rascunho e só então fazer o merge.

### Nunca

- Push direto na `main`.
- Force-push na branch de outro agente.
- Pular, desligar ou enfraquecer testes.

### "Para o próximo agente" em todo PR

A descrição de cada PR tem a seção **"Para o próximo agente"**: o que ficou pela
metade, decisões tomadas e cuidados (ex.: "os valores do rótulo X são estimados",
"a tela Y ainda não tem tema escuro"). É assim que o outro agente continua o
trabalho sem depender da conversa.

## Proteção da branch `main`

Configuração esperada em *Settings → Branches* (regra para `main`):

- Mudanças **só por PR**, **sem exigir aprovação** (0 aprovações), para os
  agentes poderem fazer o merge dos próprios PRs.
- **Check obrigatório: `testes`** (job `testes` de `.github/workflows/testes.yml`)
  e **branch atualizada** com a `main` antes do merge.
- **Sem push direto, sem force-push e sem apagar a branch**, valendo também
  para administradores.

O Claude tentou ativar pela API e recebeu 403 (o acesso dele não permite mudar
configurações do repositório); quem ativa é o João, pelo passo a passo do PR
que adicionou esta seção.

**Quando o merge for recusado:**

- *"branch is out of date"* / *"Update branch"*: a `main` andou. Faça a
  **rotina antes do merge** (trazer a `origin/main` para a sua branch, resolver
  conflitos, rodar testes, aumentar `VERSAO` se precisar, esperar o CI) e tente
  de novo. O botão *Update branch* do GitHub também serve, desde que o CI rode
  de novo antes do merge.
- *Check `testes` pendente ou falhando*: espere terminar; se falhar, corrija na
  própria branch. Nunca desligue o check nem peça para o João liberar.
- *Push direto recusado*: é o esperado. Crie uma branch e abra um PR.

## Publicação autorizada pelo João

Os dois agentes (Claude e Codex) têm a **mesma liberdade** aqui.

- **Todo pedido de mudança do João já autoriza a publicação.** Quando o João
  pede algo no app (cadastrar um alimento, mudar uma tela, corrigir um erro,
  "atualiza", "publica"…), o agente vai **até o fim sem perguntar**: PR, CI
  verde (check `testes`), branch atualizada com a `main`, **squash merge**,
  acompanhar a publicação até terminar com sucesso e dizer ao João o que
  conferir no celular. O João **não precisa pedir o merge** separadamente.
- Vale também para o **PR do outro agente** que o João indicar
  ("publica o PR #N do Codex").
- **Só fica sem merge** o que o João **não pediu** (ideia ou melhoria que o
  próprio agente propôs) ou o que ele disse para **não publicar** ainda: nesses
  casos o agente deixa o PR pronto e avisa.

### Como o app vai ao ar

- **GitHub Pages, publicando a partir da branch `main`** (pasta raiz). Não há
  arquivo de workflow de publicação no repositório: quem publica é o workflow
  **`pages build and deployment`**, criado e gerenciado pelo GitHub
  (`dynamic/pages/pages-build-deployment`).
- **Não precisa disparar nada**: todo merge na `main` dispara a publicação
  sozinho, em cerca de 1 minuto.
- **Conferir se publicou**: listar as execuções de workflow do repositório
  (`GET /repos/Joao-Victor-Alves-Carvalho/Alimentacao/actions/runs`) e ver se o
  `pages build and deployment` do commit do merge terminou com
  `conclusion: success`. Pela tela: aba *Actions* do repositório.
- Se a publicação falhar, abra a execução em *Actions* e use *Re-run jobs*. Se o
  seu acesso não permitir, avise o João. Nunca crie commit vazio para forçar
  publicação.
- Depois de publicar, o João só precisa **fechar e abrir o app** (às vezes duas
  vezes, por causa do cache do service worker; por isso a `VERSAO` sobe a cada
  mudança).

## Regras do produto

- **Facilitar, não cobrar**: nada de restrição agressiva, alerta de culpa ou
  cardápio imposto. Sugestão é opcional.
- Nunca sugerir suplementos, interpretar exames ou prometer efeito em foco,
  memória ou doença (`docs/AUDITORIA-SAUDE.md`, `tests/saude.test.mjs`).
- Sem IA, sincronização ou ligação com o Core sem pedido explícito do João.

- Toda meta nova precisa de fonte (IOM/DRI, OMS, ISSFAL etc.) citada no código
  ou no app. Não dê conselho médico; para exames e suplementos, diga para
  confirmar com médico/nutricionista.
- Dias passados não mudam ao mudar cadastros ou a fase: cada dia guarda cópia
  dos alimentos (`base`) e a fase (`objetivo`).
- Dados salvos no aparelho do João precisam continuar funcionando: novos campos
  com padrão, nunca renomear chave salva sem migração.
- Acessível no celular: botões de pelo menos 44 px, contraste nos dois temas.
