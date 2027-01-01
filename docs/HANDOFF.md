# HANDOFF — Ambrosia v26

**Estado:** branch `claude/ambrosia`, enviada ao GitHub,
[PR #32](https://github.com/Joao-Victor-Alves-Carvalho/Alimentacao/pull/32) aberto, **sem merge**. O João pediu para
não mesclar: a `main` publica sozinha. Isto vale acima da autorização geral de
publicação do `AGENTS.md` até o João liberar este PR.

## Resultados

Último commit com mudança de código ou teste: `5e6d021`. Depois dele, só `docs/`.

- 105 testes unitários; 39 de tela no Chromium e 39 no WebKit; check `testes` do
  GitHub aprovado.
- Atualização da v25 publicada sem perda, backup nos dois sentidos, uso sem
  internet e caches de outros apps intactos, com dados fictícios.
- Nada foi verificado em iPhone ou Tab S6 Lite reais.
- Roteiro e comandos: [VALIDACAO.md](VALIDACAO.md).

Se existirem correções feitas pelo Codex em outra máquina ou sessão, elas **não
estão** nesta branch: até 01/01/2027 não havia nenhuma no GitHub. Devem entrar por
um PR do Codex com base em `claude/ambrosia`, não na `main`.

## Onde está cada coisa

- `renaissance/`: pacote oficial do renaissance-design (commit `9678910`),
  incorporado pela ferramenta dele. **Não editar**; para atualizar, rode de novo
  `scripts/incorporar.mjs ambrosia` naquele repositório.
- `css/estilo.css`: estilos do app, apoiados nos tokens `--ren-*`.
- `js/integracao.js`: único ponto previsto para o renaissance-core. Manifesto
  fechado (`renaissance/1`), sem rede e sem dados; validado contra o esquema v1.
- `js/versao.js` e `sw.js`: **subir os dois números juntos** (um teste confere).
- `tests/e2e/ambrosia.e2e.mjs`: migração, aparelhos e recursos novos;
  `tests/e2e/apoio.mjs`: aparelhos e dados fictícios. A migração usa o histórico
  do Git (clone completo).
- Saúde: [AUDITORIA-SAUDE.md](AUDITORIA-SAUDE.md). Compatibilidade e volta:
  [COMPATIBILIDADE.md](COMPATIBILIDADE.md). Uso: [MANUAL.md](MANUAL.md).

## Decisões

- Seis abas mantidas, embora o manual de design sugira de três a cinco: juntar
  abas esconderia funções que o João já usa.
- Identificadores internos seguem com o nome `alimentacao` de propósito.
  Renomear perderia dados ou o app instalado.
- Nas telas com campo de sugestões, o app trata o Enter: o WebKit não enviava o
  formulário (defeito que já existia).

## Falta

1. João conferir no iPhone e no Tab S6 Lite de verdade (lista no PR).
2. Autorização do João para o merge; depois, conferir o `pages build and
   deployment` e o app aberto no endereço.
3. Outras etapas, só se o João pedir: endereço próprio e integração com o Core.
