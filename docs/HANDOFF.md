# HANDOFF — revisão do Ambrosia

## Estado e escopo

O PR #32 está aberto para `main`. O head remoto do PR e a branch
`claude/ambrosia` apontavam para `5e6d021452591b4379c2644106f2e7b894d391f0`
(v26), sem commits posteriores na consulta. A base comparada foi
`eaef36c05dcb1a8e4594f7fb2ddb47fde4ed2707` (v25). O check remoto `testes`
passou para o PR original. As correções estão na branch local
`codex/revisao-ambrosia` (v27), sem merge, publicação ou mudança de hospedagem.
Só foram usados dados fictícios.

- [PR #32](https://github.com/Joao-Victor-Alves-Carvalho/Alimentacao/pull/32)
- [Execução de CI do PR original](https://github.com/Joao-Victor-Alves-Carvalho/Alimentacao/actions/runs/53150155866/job/164587297792)
- [Compatibilidade original e retorno](COMPATIBILIDADE.md), [auditoria de saúde](AUDITORIA-SAUDE.md) e [manual](MANUAL.md).

## Correções desta rodada

- **Diário e receitas.** A confirmação usa a medida e os nutrientes já gravados no dia para aquele alimento. Se uma edição reduzir o total, ela desconta primeiro a quantidade avulsa e depois as receitas mais recentes. O cartão sinaliza o ajuste. Desfazer remove somente a contribuição restante da receita. Uma receita sem quantidade calculável mostra que a estimativa está indisponível e não cria um registro vazio.
- **Compras.** Ingredientes livres com o mesmo produto e unidade são somados antes do arredondamento na lista de várias receitas. Duas meias unidades pedem uma unidade. As conversões entre kg/g e L/ml continuam disponíveis na lista de compras. A geração mantém o controle de porções e a revisão antes de enviar.
- **Estimativas.** A receita explicita a aproximação de 1 ml por 1 g para líquidos. Ingredientes livres sem vínculo ficam fora dos nutrientes. Marcas, preparo, rendimento, densidades e medidas caseiras podem mudar o valor. A despensa indica presença, sem comprovar quantidade suficiente. O fator cozido/cru é aproximado e vale para compras.
- **Sugestões da Análise.** Cada opção considera o consumo já registrado para os limites superiores que o código cobre. O plano combinado também considera as escolhas anteriores do próprio plano. A conta usa os dados do alimento gravados no dia, quando houver. Os limites cobrem selênio, zinco, ferro, cobre, vitamina D e cálcio. Não houve mudança de fase, parâmetros pessoais ou metas salvas.
- **Backup e offline.** A interface só substitui o estado após salvar a restauração com sucesso. O service worker limita as requisições atendidas ao seu próprio escopo, espera as gravações terminarem e reserva o retorno de HTML para navegação. A versão do app e a do cache subiram juntas. A v25 abre os dados novos em teste, mas o retorno deve ser feito com uma versão nova do worker. Concluir uma compra na v25 perde listas salvas e habituais da v26 em diante.

## Compatibilidade e identidade

- O pacote Renaissance incorporado corresponde ao lock de `9678910`. A revisão conferiu marca, fontes locais, ícones, cores e temas. As seis abas foram mantidas por continuidade. O manifesto continua reconhecível como a instalação existente, com `start_url`, escopo e chave `alimentacao:v1` preservados.
- A migração executa a v25 real, registra dados sintéticos, faz a atualização na mesma URL e compara o armazenamento byte a byte. A suíte abre registros, alimentos próprios, tema, receitas, plano, compras, preferências, histórico e exames. O aviso de atualização preserva texto em edição. Testa também importar backup v25 e v27, rejeitar arquivo inválido, abrir offline com o servidor desligado, registrar offline, reabrir e preservar os caches de um aplicativo fictício vizinho.
- Os perfis de teste cobrem desktop 1440×900, iPhone 15 em retrato e paisagem e Tab S6 Lite em 800×1334 e 1334×800, nos temas claro e escuro. A suíte verifica navegação, alvos de toque, rolagem horizontal, fontes, formulário com Enter, temporizador, alarme e cronômetro.
- **Testes físicos pendentes.** No iPhone 15, abrir pela tela de início e conferir instalação, som com a chave de silêncio, aviso após voltar do bloqueio, foco do teclado decimal, orientação com teclado aberto e reabertura offline. No Tab S6 Lite, repetir no Chrome instalado e conferir a interface em ambas as orientações. No computador, os testes foram headless no Linux. A emissão audível, a política de áudio em segundo plano, o teclado real, o ícone instalado, a suspensão e o bloqueio de tela dependem do aparelho. No iPhone, validar o aviso com o app aberto.

## Saúde e limites da aprovação

A auditoria compara comportamento do software. Os testes não validam fórmulas, referências ou alimentos para uso clínico.

- Na comparação com a v25, o déficit da v26 é atenuado pelo piso de referência e suspenso com IMC abaixo de 18,5. Em IMC acima de 30 há peso de referência para macros, com tentativa de preservar 130 g de carboidrato. O piso é limitado pela estimativa de manutenção. Exemplo sintético de uma pessoa de 80 anos, 45 kg e 150 cm com o perfil feminino e rotina sentada resultou em cerca de 1.074 kcal no modo déficit. Isso mostra por que o piso não funciona como garantia.
- Menores, gestantes ou lactantes, pessoas com histórico de transtorno alimentar, doença renal, diabetes, uso de medicamentos, perfis extremos e treinos atípicos podem receber estimativas inadequadas. O app não conhece esses contextos. Um perfil sintético de 180 kg gera referência de água de 6,3 L antes do treino. A regra de kcal, macros e água foi preservada nesta rodada. A fase gravada e os alimentos do histórico são preservados, mas a comparação diária usa a fórmula atual e o perfil atual. Rever essas regras com orientação profissional antes de oferecer recomendações personalizadas a esses públicos.
- O app armazena data e valor de exames como caderno. A Análise e o relatório semanal não usam esses valores para classificar ou recomendar. Suplementos do catálogo, identificados pela categoria, ficam fora das sugestões automáticas, inclusive no relatório semanal. A creatina é registrável sem meta. Preferências e filtros de receitas são escolhas da pessoa.
- Os limites da Análise usam o que foi anotado. Itens livres, dados ausentes e registros incompletos podem subestimar o total. O relatório semanal usa faltas médias e não conhece o saldo do dia em que a ideia será usada. A combinação da Análise ainda pode passar da estimativa diária de calorias e avisa nesse caso. Nenhum desses números comprova deficiência, adequação ou segurança individual.

## Privacidade e integrações

O navegador separa dados por **esquema, host e porta**. Caminhos como
`/Alimentacao/` e `/OutroProjeto/` no mesmo host HTTPS do GitHub Pages
compartilham a origem. JavaScript executado por qualquer um deles, inclusive
uma dependência comprometida, pode acessar ou alterar o `localStorage` dessa
origem no mesmo contexto de armazenamento, incluindo diário, medidas,
preferências e exames. Cache Storage também pertence à origem. O escopo do
service worker e os nomes dos caches reduzem colisões operacionais. O modo
instalado e os caminhos dos repositórios não são barreiras de acesso. O backup
JSON contém dados em texto legível, com a proteção do local em que foi salvo.

Alternativas para uma etapa autorizada separadamente:

1. Colocar o Ambrosia em host próprio, por exemplo um subdomínio HTTPS dedicado no Pages. Mantém a operação estática e separa a origem.
2. Hospedar o mesmo PWA em uma origem dedicada em outro provedor ou domínio controlado. Avaliar controle administrativo, dependências e política de backup antes de mover.
3. Manter a origem atual durante a transição, com menos scripts na origem e revisão dos projetos que podem publicar ali. Isso reduz exposição, mantendo o compartilhamento de origem.

A troca de origem exige reinstalação do PWA e transferência explícita por
backup validado. Esta rodada não moveu dados. O manifesto
`renaissance/1` tem `accepts` e `publishes` vazios, com IA vedada. O código
continua sem cliente do Renaissance Core ou do Joi Hub, canal entre janelas,
sincronização, ou envio de registros.

## Resultados locais

| Verificação | Resultado |
|---|---|
| `npm test` e `npm run check` | 107 testes passaram e a sintaxe foi verificada |
| `npm run e2e`, Chromium do Playwright 1.63 | 40 de 40 passaram |
| `NAVEGADOR=webkit npm run e2e`, WebKit do Playwright 1.63 no Linux | 40 de 40 passaram |
| Restauração com limite de armazenamento simulado, reexecução do cenário de migração | Passou nos dois motores. Armazenamento e estado exibido preservados após a falha |
| Temporizador, áudio e edição com viewport alterada durante o foco | Os três perfis testados mostraram o alerta e resolveram as chamadas de reprodução do áudio de liberação e do aviso. iPhone e tablet mantiveram `0,5` ao simular rotação. Enter confirmou o campo e retirou o foco |
| Rede durante os fluxos complementares de diário, Academia e Perfil | Somente a origem do servidor de teste, com os três perfis |

O áudio acima foi observado via `HTMLMediaElement.play()` em execução
headless. O teclado foi checado pelo `inputmode=decimal` e eventos simulados.
A suíte não mede contraste em todos os estados nem cobre leitor de tela.

## Investigação do travamento no WebKit

O [relatório anterior](COMPATIBILIDADE.md) registrou cerca de 11% de travamentos
ao tocar e recarregar em seguida no Linux, inclusive na v25, e 0 em 70 com pausa
de 400 ms. Nesta rodada, o WebKit executou após a instalação local das bibliotecas
do sistema exigidas pelo navegador.

Usei contextos limpos do perfil iPhone 15. Cada tentativa tocou o título por
automação, recarregou imediatamente e esperou a interface reaparecer. Isolei
o listener global que tenta destravar o áudio no primeiro toque, em uma cópia
descartável. Resultados:

| Cenário no WebKit Linux | Travamento após recarregar |
|---|---:|
| v26, service worker bloqueado | 0/25 |
| v26, worker bloqueado e listener de áudio desativado | 0/25 |
| v25, worker bloqueado | 0/25 |
| v26, worker bloqueado e pausa de 400 ms | 0/25 |
| v26 controlada pelo service worker, sem pausa | 0/20 |
| HTML estático com viewport móvel, sem worker e sem script | 0/20 |

O primeiro controle estático sem metatag de viewport expirou no toque em
25 tentativas, antes de recarregar. O controle corrigido está na tabela.
Como o travamento histórico não ocorreu nesta rodada, a comparação de áudio
e worker não permite atribuir a causa nem excluir um defeito na aplicação ou
no Safari do iPhone. A pausa do teste continua como mitigação da suíte. A
reprodução física deve incluir tocar e recarregar sem pausa, abrir e voltar
do segundo plano e repetir com e sem um temporizador ativo. Se houver falha,
registrar versão do iOS, instalação pela tela inicial ou aba Safari, ação
anterior e momento em relação ao recarregamento.

## Recomendação

Manter o PR aberto. A revisão de software permite avançar para os testes
físicos com dados fictícios. Condicionar a aprovação para publicação à
verificação no iPhone 15 e Tab S6 Lite e à decisão sobre manter registros de
saúde na origem compartilhada. Para uso que ultrapasse o perfil adulto saudável
previsto, rever a apresentação de metas e recomendações com um profissional.
