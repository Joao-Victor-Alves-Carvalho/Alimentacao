// Cardápios prontos: receitas montadas só com alimentos do cardápio padrão
// (data/alimentos.json). As quantidades são na medida caseira do alimento ou em
// gramas, como nas refeições salvas. Um toque transforma a receita numa
// refeição do João (que aparece no Hoje e no Plano da semana).
// tempo em minutos (estimado, sem contar a geladeira). Com o módulo Receitas
// ligado, elas aparecem na biblioteca junto das receitas do João (receitas.js).

export const TIPOS = [
  { id: 'cafe', nome: 'Café da manhã' },
  { id: 'almoco', nome: 'Almoço e jantar' },
  { id: 'lanche', nome: 'Lanches e pós-treino' },
];

export const CARDAPIOS = [
  {
    id: 'overnight-oats', tipo: 'cafe', tempo: 5, etiquetas: ['sem fogão', 'marmita'], nome: 'Overnight oats',
    preparo: 'À noite, misture num pote a aveia, o leite, a chia e a pasta de amendoim; de manhã, junte a banana em rodelas. Dura 3 dias na geladeira.',
    itens: { aveia: 4, 'leite-integral': 1, chia: 1, 'pasta-amendoim': 1, 'banana-prata': 1 },
  },
  {
    id: 'muffins-ovo', tipo: 'cafe', tempo: 30, etiquetas: ['marmita'], nome: 'Muffins de ovo (3 unidades)',
    preparo: 'Bata os ovos, junte espinafre, tomate picado e mussarela; asse em forminhas a 180 °C por 20 min. Faça uma fornada e guarde até 4 dias na geladeira.',
    itens: { ovo: 3, espinafre: 30, tomate: 0.5, mussarela: 1 },
  },
  {
    id: 'crepioca', tipo: 'cafe', tempo: 10, etiquetas: [], nome: 'Crepioca com queijo',
    preparo: 'Bata 2 ovos com a goma de tapioca, doure dos dois lados na frigideira antiaderente e recheie com o queijo minas.',
    itens: { ovo: 2, 'goma-tapioca': 2, 'queijo-minas': 1 },
  },
  {
    id: 'tapioca-sardinha', tipo: 'cafe', tempo: 10, etiquetas: [], nome: 'Tapioca de sardinha',
    preparo: 'Espalhe a goma na frigideira quente; quando firmar, recheie com meia lata de sardinha amassada e tomate. Ômega-3 logo cedo.',
    itens: { 'goma-tapioca': 3, 'sardinha-lata': 0.5, tomate: 0.5 },
  },
  {
    id: 'pao-ovo', tipo: 'cafe', tempo: 10, etiquetas: [], nome: 'Pão com ovos e fruta',
    preparo: 'Pão francês com 2 ovos mexidos e uma laranja.',
    itens: { 'pao-frances': 1, ovo: 2, laranja: 1 },
  },
  {
    id: 'prato-treino', tipo: 'almoco', tempo: 40, etiquetas: ['marmita'], nome: 'Prato de dia de treino',
    preparo: 'Arroz, feijão, frango grelhado e brócolis com um fio de azeite. Dá para fazer 4 marmitas de uma vez.',
    itens: { 'arroz-branco': 6, 'feijao-carioca': 1, 'frango-peito': 150, brocolis: 1, azeite: 1 },
  },
  {
    id: 'marmita-patinho', tipo: 'almoco', tempo: 40, etiquetas: ['marmita'], nome: 'Marmita de patinho',
    preparo: 'Arroz integral, feijão preto, patinho moído refogado com cenoura ralada e salada de repolho roxo.',
    itens: { 'arroz-integral': 5, 'feijao-preto': 1, 'patinho-moido': 150, cenoura: 50, 'repolho-roxo': 40 },
  },
  {
    id: 'salmao-batata-doce', tipo: 'almoco', tempo: 30, etiquetas: [], nome: 'Salmão com batata-doce',
    preparo: 'Salmão grelhado, batata-doce cozida e espinafre refogado no azeite. Boa opção para o cérebro (ômega-3 e folato).',
    itens: { salmao: 150, 'batata-doce': 150, espinafre: 60, azeite: 1 },
  },
  {
    id: 'atum-batata', tipo: 'almoco', tempo: 15, etiquetas: ['marmita'], nome: 'Salada de atum com batata',
    preparo: 'Batata cozida em cubos, uma lata de atum, tomate, alface e azeite. Pronta em 15 minutos, sem fogão além da batata.',
    itens: { 'atum-lata': 1, 'batata-inglesa': 150, tomate: 1, alface: 30, azeite: 1 },
  },
  {
    id: 'shake-pos-treino', tipo: 'lanche', tempo: 5, etiquetas: ['sem fogão'], nome: 'Shake pós-treino',
    preparo: 'Bata no liquidificador o leite, o whey, a banana, a aveia e a creatina.',
    itens: { 'leite-integral': 1, whey: 1, 'banana-prata': 1, aveia: 2, creatina: 1 },
  },
  {
    id: 'iogurte-proteico', tipo: 'lanche', tempo: 5, etiquetas: ['sem fogão'], nome: 'Iogurte proteico',
    preparo: 'Iogurte natural com uma dose de whey, banana em rodelas e linhaça.',
    itens: { 'iogurte-natural': 1, whey: 1, 'banana-prata': 1, linhaca: 1 },
  },
  {
    id: 'lanche-castanhas', tipo: 'lanche', tempo: 2, etiquetas: ['sem fogão'], nome: 'Fruta com castanhas',
    preparo: 'Uma maçã e 2 castanhas-do-pará (selênio do dia).',
    itens: { maca: 1, 'castanha-para': 2 },
  },
];

// A receita vira refeição salva (mesmo formato de est.refeicoes).
export function refeicaoDe(cardapio) {
  return { id: `pronto-${cardapio.id}`, nome: cardapio.nome, itens: { ...cardapio.itens }, pronto: cardapio.id };
}
export function jaSalvo(refeicoes, cardapio) {
  return (refeicoes || []).some((r) => r.id === `pronto-${cardapio.id}`);
}
