# Compatibilidade: Alimentação v25 → Ambrosia v26

## O que não mudou

Endereço de publicação, `start_url` e `scope`, chave `alimentacao:v1`, prefixo de
cache `alimentacao-v`, caminhos dos ícones. O manifesto continua sem `id`, para o
navegador reconhecer o mesmo app.

## Resultado dos testes

Dados **fictícios**. Chromium e WebKit do Playwright 1.63.

| Verificação | Chromium | WebKit |
|---|---|---|
| v25 real (`eaef36c`) em uso, atualizada para a v26: armazenamento idêntico byte a byte | ok | ok |
| Calorias do dia, histórico, perfil, exames, receitas, plano e compras visíveis após atualizar | ok | ok |
| Atualização com texto pela metade: não recarrega sozinho | ok | ok |
| Backup da v25 importado na v26 | ok | ok |
| Exportar e importar na v26: ida e volta idêntica | ok | ok |
| Arquivo inválido não altera nada | ok | ok |
| Servidor desligado: abre, carrega fontes, registra e mantém | ok | ok |
| Caches de outros aplicativos intactos e não usados | ok | ok |
| v25 abre dados já usados pela v26 | ok | ok |

| Aparelho emulado (claro e escuro) | Tamanho | Chromium | WebKit |
|---|---|---|---|
| Computador | 1440×900 | ok | ok |
| iPhone 15 em pé / deitado | perfis do Playwright | ok | ok |
| Galaxy Tab S6 Lite em pé / deitado | 800×1334 / 1334×800 | ok | ok |

Em cada um: todas as telas abrem sem erro, nada rola para o lado, alvos de toque
com 44 px (36 px com mouse) e navegação no lugar certo.

## O que isso não prova

- Emulação não é aparelho. O WebKit de teste usa o motor do Safari, mas não é o
  Safari do iPhone: **som, tela ligada, instalação e ícone** precisam ser vistos
  no iPhone e no tablet.
- O Tab S6 Lite real usa Chrome; o WebKit nesse tamanho é só uma checagem extra.

- **Travamento visto no WebKit de teste (Linux)**: tocar na tela e recarregar em
  milésimos de segundo às vezes para a página (cerca de 11% das vezes). Ocorre
  também na v25 e com toque em área sem função; com 0,4 s de intervalo, 0 em 70.
  Os testes agora esperam esse tempo. Não foi verificado no Safari de um iPhone;
  se o app congelar logo após um toque, avise.

## Campos novos no armazenamento (todos com padrão)

`preferidos`, `lembretePeso`, `compras.habituais`, `compras.listas`,
`receitas[].rendimento`, `dias[].receitas`, e nomes livres em `despensa`.

## Mudanças de comportamento

- Concluir compra não marca mais "tenho em casa" sozinho: há um botão.
- Exames não mudam sugestões. Ver [AUDITORIA-SAUDE.md](AUDITORIA-SAUDE.md).
- Registrar receita pede confirmação.

## Voltar atrás

Publique uma **versão nova** (v27 ou maior) com o conteúdo desejado, mantendo o
`sw.js` com isolamento de caches. Nunca restaure um service worker anterior à v25:
ele apagava caches de outros aplicativos. A v25 abre os dados da v26, mas
**concluir uma compra nela descarta habituais e listas salvas**. Exporte o backup
antes.

## Limite conhecido

Aplicativos no mesmo endereço (`github.io`) compartilham a origem: tecnicamente um
pode ler o armazenamento do outro. O Ambrosia não lê nem apaga nada alheio.
Separar de verdade exige endereço próprio e migração, em outra etapa.
