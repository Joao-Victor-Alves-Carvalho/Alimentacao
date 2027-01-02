// Ponto de encaixe com o Renaissance Core (renaissance-core, contrato "renaissance/1").
//
// NADA está ligado. Este arquivo só declara o manifesto fechado do Ambrosia: dados
// no aparelho, sem IA, não recebe nem publica nada. Não há rede, mensagem entre
// janelas, canal, leitura de dados de outro aplicativo nem envio. Dados de saúde são
// íntimos e, no contrato v1, não circulam.
//
// Quando (e se) o João autorizar uma integração:
//   1. o contrato muda primeiro no renaissance-core;
//   2. este manifesto passa a listar os tipos em "accepts"/"publishes";
//   3. os adaptadores (estado do Ambrosia ↔ envelope) nascem neste arquivo, com
//      confirmação do João a cada envio; telas e cálculos não conhecem o Core.
import { VERSAO_APP } from './versao.js';

export const MANIFESTO = Object.freeze({
  contract: 'renaissance/1',
  kind: 'manifest',
  app: 'ambrosia',
  name: 'Ambrosia',
  appVersion: `${VERSAO_APP}.0.0`,
  storage: 'device',
  ai: 'forbidden',
  accepts: Object.freeze([]),
  publishes: Object.freeze([]),
});

// Falso enquanto o manifesto estiver fechado. Nenhuma parte do app usa isto para
// ligar algo: serve para a tela dizer a verdade e para o teste travar o estado.
export const integracaoLigada = (m = MANIFESTO) => m.accepts.length > 0 || m.publishes.length > 0;
