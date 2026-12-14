export const VERSAO_DADOS = "2.2";

export const LIMITES_POTES_PADRAO = Object.freeze({
  essenciais: 10,
  cotidiano: 15,
  liberdade: 40,
  lazer: 15,
  educacao: 10,
  projetos: 10
});

export function criarEstadoInicial() {
  return {
    versao: VERSAO_DADOS,
    ultima_atualizacao: null,
    configuracoes: {
      patrimonio_investido_centavos: 0,
      reserva_emergencia_centavos: 0,
      parcelas_futuras_mes_centavos: 0,
      taxa_juros_real_anual: 5,
      limites_potes: { ...LIMITES_POTES_PADRAO }
    },
    transacoes: [],
    metas: []
  };
}
