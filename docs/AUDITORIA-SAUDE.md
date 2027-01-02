# Auditoria dos cálculos e avisos de saúde (v25 → v26)

Revisão do código, não parecer de profissional de saúde.

## Mudou

| Antes (v25) | Problema | Agora (v26) |
|---|---|---|
| Déficit sempre 20% abaixo | Em perfil pequeno chegava a 865 kcal | Não propõe menos de 1.200 kcal (F) ou 1.500 (M), ou a manutenção, se ela for menor; com IMC abaixo de 18,5 o déficit não é aplicado |
| Proteína e gordura por kg do peso total | Com peso alto, o carboidrato ia a quase zero | Acima de IMC 30, usa o peso equivalente a IMC 30; carboidrato mínimo de 130 g |
| Exame "baixo" mudava sugestões | Interpretação diagnóstica; faixas variam por laboratório | O app guarda o valor e não compara. A prioridade é escolhida pela pessoa |
| Vitamina D, ômega-3 e creatina em cápsula ou pó nas sugestões | Recomendação automática de suplemento | Suplementos só podem ser registrados |
| Creatina com meta diária | Não é nutriente essencial | Só registro, sem meta |
| Combinação com 690 g de espinafre | Somava sugestões sem teto | Teto por alimento na combinação |
| Achocolatado como fonte de cálcio | Doce indicado como solução | Doces fora das sugestões |
| Soja texturizada seca em 110 g | Peso seco tratado como comida pronta | Teto de 50 g por dia nas sugestões |
| Castanha-do-pará sem teto | Excesso de selênio | Uma sugestão não passa do limite superior (UL) |
| "Energia instável" | Previa energia a partir de açúcar | Informa só a proporção de açúcares |
| "Cérebro" ligado a foco e memória | Alegação sem sustentação | Diz que passar da referência não melhora o foco |
| "Baixo" em vermelho | Tom de cobrança | "Abaixo", em cor neutra |

## Conferido e mantido

Mifflin-St Jeor, gasto do treino por MET, vitaminas e minerais (IOM/DRI), sódio e
aminoácidos (OMS), cafeína de 400 mg (EFSA, adultos saudáveis).

## Para quem muda o número

Metas de quem está em déficit no piso, tem IMC acima de 30 ou teria menos de
130 g de carboidrato. Nos outros perfis, calorias e macros são iguais. Como as
metas são calculadas na hora, a comparação dos **dias passados** também usa a
regra nova; o que foi comido não muda.

## Limites

- São estimativas para adultos saudáveis. Não servem para gravidez, menores de 18
  anos, doença renal, diabetes, transtorno alimentar ou uso de remédios.
- IMC não distingue músculo de gordura. Aqui só protege a conta.
- Os valores dos alimentos não foram reconferidos um a um nesta etapa; os testes
  só pegam erros grosseiros de unidade e coerência.
- Os pisos de calorias são referência geral (NHLBI/NIH), não prescrição.

Travado por testes em `tests/saude.test.mjs`.
