// Definição de todos os nutrientes acompanhados pelo app.
// Valores dos alimentos ficam sempre "por 100 g" (ou 100 ml) em data/alimentos.json.

export const MACROS = [
  { k: 'kcal', nome: 'Calorias', u: 'kcal' },
  { k: 'prot', nome: 'Proteína', u: 'g' },
  { k: 'carb', nome: 'Carboidratos', u: 'g' },
  { k: 'gord', nome: 'Gorduras', u: 'g' },
];

export const MINERAIS = [
  { k: 'ca', nome: 'Cálcio', u: 'mg' },
  { k: 'fe', nome: 'Ferro', u: 'mg' },
  { k: 'mg', nome: 'Magnésio', u: 'mg' },
  { k: 'fosf', nome: 'Fósforo', u: 'mg' },
  { k: 'k', nome: 'Potássio', u: 'mg' },
  { k: 'zn', nome: 'Zinco', u: 'mg' },
  { k: 'cu', nome: 'Cobre', u: 'mg' },
  { k: 'mn', nome: 'Manganês', u: 'mg' },
  { k: 'se', nome: 'Selênio', u: 'µg' },
  { k: 'na', nome: 'Sódio', u: 'mg', limite: true },
];

export const FIBRA = { k: 'fibra', nome: 'Fibra', u: 'g' };

// Açúcares totais (naturais + adicionados). Sem meta própria: entra no aviso de
// "energia instável" junto com fibra e proteína.
export const ACUCAR = { k: 'acucar', nome: 'Açúcares', u: 'g' };

export const VITAMINAS = [
  { k: 'vitA', nome: 'Vitamina A', u: 'µg' },
  { k: 'vitC', nome: 'Vitamina C', u: 'mg' },
  { k: 'vitD', nome: 'Vitamina D', u: 'µg' },
  { k: 'vitE', nome: 'Vitamina E', u: 'mg' },
  { k: 'vitK', nome: 'Vitamina K', u: 'µg' },
  { k: 'b1', nome: 'Tiamina (B1)', u: 'mg' },
  { k: 'b2', nome: 'Riboflavina (B2)', u: 'mg' },
  { k: 'b3', nome: 'Niacina (B3)', u: 'mg' },
  { k: 'b5', nome: 'Ácido pantotênico (B5)', u: 'mg' },
  { k: 'b6', nome: 'Vitamina B6', u: 'mg' },
  { k: 'b9', nome: 'Folato (B9)', u: 'µg' },
  { k: 'b12', nome: 'Vitamina B12', u: 'µg' },
];

// Gorduras essenciais e compostos ligados a desempenho e recuperação.
// Podem vir da comida ou de suplemento (cápsula de ômega-3, creatina).
export const OUTROS = [
  { k: 'epadha', nome: 'Ômega-3 EPA + DHA', u: 'g', dica: 'principalmente de peixes' },
  { k: 'ala', nome: 'Ômega-3 ALA', u: 'g', dica: 'de sementes e óleos vegetais' },
  { k: 'colina', nome: 'Colina', u: 'mg' },
  // Não é nutriente essencial e a comida dificilmente passa de 1 g por dia: aparece
  // só como registro, sem meta, sem "baixo" e sem sugestão (docs/AUDITORIA-SAUDE.md).
  { k: 'creatina', nome: 'Creatina', u: 'g', dica: 'só registro, sem meta', semMeta: true },
];

// Referência da OMS (mg por kg de peso por dia).
export const AMINOACIDOS = [
  { k: 'leu', nome: 'Leucina', u: 'g', mgPorKg: 39 },
  { k: 'lys', nome: 'Lisina', u: 'g', mgPorKg: 30 },
  { k: 'val', nome: 'Valina', u: 'g', mgPorKg: 26 },
  { k: 'ile', nome: 'Isoleucina', u: 'g', mgPorKg: 20 },
  { k: 'thr', nome: 'Treonina', u: 'g', mgPorKg: 15 },
  { k: 'phetyr', nome: 'Fenilalanina + tirosina', u: 'g', mgPorKg: 25 },
  { k: 'metcys', nome: 'Metionina + cisteína', u: 'g', mgPorKg: 15 },
  { k: 'his', nome: 'Histidina', u: 'g', mgPorKg: 10 },
  { k: 'trp', nome: 'Triptofano', u: 'g', mgPorKg: 4 },
];

// Tudo o que entra na contagem "na meta" e nas sugestões (sódio é limite máximo).
export const MICROS = [FIBRA, ...VITAMINAS, ...MINERAIS, ...OUTROS];
export const TODOS = [...MACROS, ACUCAR, ...MICROS, ...AMINOACIDOS];
export const CHAVES = TODOS.map((n) => n.k);

// Ideias de alimentos (nunca suplementos) para cadastrar quando o cardápio não
// cobre um nutriente.
export const IDEIAS = {
  fibra: 'chia, linhaça, feijão',
  ca: 'iogurte, queijo, sardinha',
  fe: 'carne vermelha, feijão preto, fígado',
  mg: 'castanhas, semente de abóbora, espinafre',
  fosf: 'carnes, peixes, laticínios',
  k: 'batata, abacate, água de coco',
  zn: 'carne vermelha, semente de abóbora',
  cu: 'castanhas, fígado, cacau',
  mn: 'aveia, arroz integral, castanhas',
  se: 'castanha-do-pará, peixes, ovos',
  vitA: 'cenoura, abóbora, espinafre',
  vitC: 'laranja, acerola, kiwi',
  vitD: 'salmão, sardinha, ovos',
  vitE: 'amêndoas, semente de girassol, azeite',
  vitK: 'couve, espinafre, brócolis',
  b1: 'carne de porco, aveia, feijão',
  b2: 'leite, ovos, fígado',
  b3: 'frango, atum, amendoim',
  b6: 'frango, banana, batata',
  b9: 'folhas verdes, feijão, lentilha',
  b12: 'carne bovina, sardinha, ovos',
  b5: 'ovos, frango, cogumelos, abacate',
  epadha: 'sardinha, salmão, atum',
  ala: 'linhaça, chia, nozes',
  colina: 'ovos, fígado, carnes',
  creatina: 'carne vermelha, peixes',
  amino: 'carnes, peixes, ovos, laticínios, feijão com arroz',
};

// Nutrientes que participam do funcionamento normal do sistema nervoso (quadro
// "Cérebro"). Vêm antes nas sugestões por preferência do João; comer além da
// referência não melhora foco nem memória, e o app não diz que melhora.
export const CEREBRO = ['epadha', 'colina', 'b12', 'b9', 'fe', 'vitD', 'mg'];

// Cafeína típica por porção (mg). Varia por marca e preparo.
export const CAFEINA = [
  { id: 'cafe', nome: 'Café coado', porcao: 'xícara 150 ml', mg: 90 },
  { id: 'espresso', nome: 'Espresso', porcao: '1 dose', mg: 65 },
  { id: 'energetico', nome: 'Energético', porcao: 'lata 250 ml', mg: 80 },
  { id: 'pretreino', nome: 'Pré-treino', porcao: '1 dose', mg: 200 },
  { id: 'cha', nome: 'Chá preto ou mate', porcao: 'xícara 200 ml', mg: 40 },
  { id: 'refri', nome: 'Refrigerante de cola', porcao: 'lata 350 ml', mg: 35 },
];

// Categorias dos alimentos, na ordem em que aparecem nas telas. As refeições
// salvas ficam numa seção própria ("Refeições"), separada destas.
export const CATEGORIAS = [
  { id: 'carnes', nome: 'Carnes e peixes' },
  { id: 'ovos-laticinios', nome: 'Ovos e laticínios' },
  { id: 'frios', nome: 'Frios' },
  { id: 'graos', nome: 'Grãos, cereais e pães' },
  { id: 'leguminosas', nome: 'Leguminosas' },
  { id: 'tuberculos', nome: 'Tubérculos' },
  { id: 'hortalicas', nome: 'Hortaliças' },
  { id: 'frutas', nome: 'Frutas' },
  { id: 'oleaginosas', nome: 'Oleaginosas, sementes e óleos' },
  { id: 'doces', nome: 'Doces e achocolatados' },
  { id: 'suplementos', nome: 'Suplementos' },
  { id: 'outros', nome: 'Outros' },
];
