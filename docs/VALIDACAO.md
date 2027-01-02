# Pacote de validação — Ambrosia

O trabalho está em dois PRs empilhados, nenhum publicado:

| PR | Branch | Versão | Conteúdo |
|---|---|---|---|
| [#32](https://github.com/Joao-Victor-Alves-Carvalho/Alimentacao/pull/32) | `claude/ambrosia` → `main` | v26 | Ambrosia |
| [#33](https://github.com/Joao-Victor-Alves-Carvalho/Alimentacao/pull/33) | `codex/revisao-ambrosia` → `claude/ambrosia` | v27 | Correções do Codex (`87cc1d7`) |

O HANDOFF completo é o do PR #33. Nesta branch, `docs/HANDOFF.md` voltou ao texto
de `5e6d021` para os dois se juntarem sem conflito; os resultados da v26 estão aqui.
Os resultados da v27 estão no HANDOFF do #33.

## Ambrosia v26 (PR #32)

Código validado: commit `5e6d021452591b4379c2644106f2e7b894d391f0`, branch
`claude/ambrosia`, [PR #32](https://github.com/Joao-Victor-Alves-Carvalho/Alimentacao/pull/32).
Commits depois dele que só mexem em `docs/` não alteram o app. Para conferir (não
deve listar nada):

```bash
git diff --name-only 5e6d021 origin/claude/ambrosia -- . ':!docs'
```

## Resultados já obtidos

| Verificação | Resultado |
|---|---|
| Testes unitários | 105 de 105 |
| Testes de tela no Chromium | 39 de 39 |
| Testes de tela no WebKit (motor do Safari) | 39 de 39 |
| Check `testes` do GitHub em `5e6d021` | aprovado em 01/01/2027 |
| Manifesto do app contra o contrato v1 do renaissance-core | sem erros |

A primeira execução no GitHub (`8dca3e1`) teve uma falha no WebKit. A causa e o
ajuste, feito só nos testes, estão em [COMPATIBILIDADE.md](COMPATIBILIDADE.md).

## Repetir os testes

Precisa do histórico completo do Git (a migração usa a v25) e do Node 22.

```bash
git fetch origin && git switch claude/ambrosia
npm test && npm run check
npm install --no-save playwright@1.63.0
npx playwright install chromium webkit
npm run e2e
NAVEGADOR=webkit npm run e2e
```

## Ver o app no computador, sem publicar

Na pasta do projeto: `python3 -m http.server 8000`, e abra
`http://localhost:8000`. Ele começa vazio e não toca nos registros do celular.

## Conferir à mão

Ainda **não feito** em aparelho real. Com o app local, no computador:

- [ ] Visual claro e escuro, menu lateral, textos
- [ ] Lista de compras: adicionar, item habitual, salvar lista e usar de novo
- [ ] Compras de várias receitas, descontando o que há em casa
- [ ] Registrar receita: cancelar, confirmar e desfazer
- [ ] Importar um backup real e ver histórico e perfil

Só depois de publicar com autorização do João (exporte um backup antes):

- [ ] iPhone: registros iguais após fechar e abrir
- [ ] iPhone: som do temporizador
- [ ] iPhone e Tab S6 Lite: aparência e uso sem internet
