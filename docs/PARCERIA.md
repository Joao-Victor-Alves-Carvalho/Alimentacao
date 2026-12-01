# Parceria Claude + Codex

O João trabalha com dois agentes no mesmo repositório: o **Claude** (Claude Code)
e o **Codex** (ChatGPT Plus). **Não há divisão fixa de tarefas**: qualquer um pode
fazer qualquer coisa, seguindo o mesmo manual (`AGENTS.md`) e o mesmo fluxo
(branch → PR → testes verdes → merge → Pages publica).

## Por que dois agentes

| Vantagem | Como aproveitar |
|---|---|
| **Mais capacidade** | Cada assinatura tem seu limite de uso. Quando um estiver no limite ou ocupado, o outro continua. |
| **Trabalho em paralelo** | Duas ideias independentes andam ao mesmo tempo, uma em cada agente, cada uma no seu PR. |
| **Revisão cruzada** | Um agente revisa o PR do outro antes do merge: um segundo par de olhos pega erro de cálculo, de dado nutricional ou de tela. |
| **Duas opiniões** | Em decisões de nutrição ou de produto, pedir a mesma pergunta aos dois e comparar dá uma resposta mais confiável. |
| **Pontos fortes de cada um** | Veja abaixo; é preferência, não regra. |

### Onde cada um tende a ir melhor (guia, não divisão)

- **Claude (Claude Code)**: tarefas longas de ponta a ponta (código + dados +
  teste em navegador simulando o iPhone + merge + conferência do Pages),
  pesquisa e explicação de nutrição em português, planos de cardápio,
  mudanças grandes de tela.
- **Codex (ChatGPT)**: pedidos rápidos direto do app do ChatGPT no celular
  (cadastrar um alimento a partir de foto de rótulo, ajuste pequeno), várias
  tarefas em paralelo, ler e revisar PRs, refatorações e testes.

Na dúvida, **o agente que recebeu o pedido faz**.

## Como o João pede

- Para qualquer um dos dois: uma frase com a ideia (e foto, se for rótulo).
  Exemplo: "Cadastra o óleo de soja em colher de chá, na lista rápida."
- Para revisão cruzada: "Revisa o PR #N do Codex/Claude e, se estiver certo,
  faz o merge."
- Para comparar opiniões: mande a mesma pergunta aos dois.

## Regras de convivência

1. **Uma ideia = uma branch = um PR.** Branches com prefixo do agente:
   `claude/...` ou `codex/...`.
2. **Antes de começar, olhe os PRs abertos.** Se o outro agente já está no mesmo
   assunto, não duplique: comente no PR ou espere o merge.
3. **Nunca mexa na branch do outro agente** (sem push, sem rebase). Para sugerir
   mudança, comente no PR.
4. **PRs pequenos e rápidos.** Menos tempo aberto = menos conflito.
5. **Conflito em `sw.js` (`VERSAO`)**: fique com o maior número + 1.
   **Conflito em `data/alimentos.json`**: mantenha os dois alimentos.
6. **Testes verdes antes do merge**, sempre. Quem fizer o merge confere o
   GitHub Pages e avisa o João.
7. **O PR é a memória compartilhada.** Escreva no PR o que mudou, as fontes dos
   dados e o que o João precisa conferir no celular: é assim que o outro agente
   fica sabendo do que foi feito.

## Revisão cruzada (quando o João pedir ou quando o PR for grande)

O revisor confere:

- Cálculos: unidades (mg × µg), porção do rótulo convertida para 100 g, kcal
  coerentes com os macros.
- Dados salvos do João continuam funcionando (campos novos com padrão).
- Tela no celular: nada passa de 390 px, botões ≥ 44 px, tema claro e escuro.
- `npm test` e `npm run check` passando, `VERSAO` aumentada.

Se estiver certo e com testes verdes, o revisor faz o merge (squash) e confere a
publicação: o pedido de revisão do João já autoriza publicar. Se encontrar
problema, comenta no PR e avisa o João.
