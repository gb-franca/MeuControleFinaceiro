import test from "node:test";
import assert from "node:assert/strict";

import { calcularResumo, filtrarTransacoesPorMes, obterMesAnterior } from "../js/regrasNegocio.js";
import { normalizarDados } from "../js/storage.js";

const configuracoes = {
  patrimonio_investido_centavos: 120_000_00,
  reserva_emergencia_centavos: 30_000_00,
  parcelas_futuras_mes_centavos: 1_000_00,
  taxa_juros_real_anual: 6
};

test("calcula fluxo, poupança e potes sem erro de ponto flutuante", () => {
  const transacoes = [
    transacao("receita", "receita", 10_000_00),
    transacao("despesa", "essenciais", 5_000_00),
    transacao("aporte", "liberdade", 2_000_00)
  ];

  const resumo = calcularResumo(transacoes, configuracoes);

  assert.equal(resumo.entradas, 10_000_00);
  assert.equal(resumo.saidas, 7_000_00);
  assert.equal(resumo.saldoLivre, 3_000_00);
  assert.equal(resumo.taxaPoupanca, 50);
  assert.equal(resumo.potes.essenciais.percentual, 50);
  assert.equal(resumo.potes.liberdade.percentual, 20);
  assert.equal(resumo.margemSeguranca, 6);
  assert.equal(resumo.comprometimentoFuturo, 10);
});

test("filtra movimentações pelo mês selecionado", () => {
  const transacoes = [
    { ...transacao("receita", "receita", 100_00), data: "2026-12-08" },
    { ...transacao("receita", "receita", 200_00), data: "2027-01-08" }
  ];

  assert.equal(filtrarTransacoesPorMes(transacoes, "2026-12").length, 1);
  assert.equal(filtrarTransacoesPorMes(transacoes, "2026-12")[0].valor_centavos, 100_00);
});

test("encontra o mês anterior inclusive na virada do ano", () => {
  assert.equal(obterMesAnterior("2026-12"), "2026-11");
  assert.equal(obterMesAnterior("2026-01"), "2025-12");
});

test("gera alertas para orçamento e parcelas acima dos limites", () => {
  const transacoes = [
    transacao("receita", "receita", 10_000_00),
    transacao("despesa", "essenciais", 6_000_00)
  ];
  const configComParcelas = { ...configuracoes, parcelas_futuras_mes_centavos: 2_000_00 };

  const titulos = calcularResumo(transacoes, configComParcelas).alertas.map((alerta) => alerta.titulo);

  assert.ok(titulos.includes("Renda futura comprometida"));
  assert.ok(titulos.includes("Compromissos fixos acima do limite"));
});

test("aplica limites personalizados à realidade do usuário", () => {
  const transacoes = [
    transacao("receita", "receita", 10_000_00),
    transacao("despesa", "cotidiano", 2_500_00)
  ];
  const personalizada = {
    ...configuracoes,
    limites_potes: {
      essenciais: 10,
      cotidiano: 20,
      liberdade: 40,
      lazer: 15,
      educacao: 10,
      projetos: 5
    }
  };

  const resumo = calcularResumo(transacoes, personalizada);

  assert.equal(resumo.potes.cotidiano.percentual, 25);
  assert.equal(resumo.potes.cotidiano.limite, 20);
  assert.ok(resumo.alertas.some((alerta) => alerta.titulo === "Dia a dia acima do limite"));
});

test("usa a meta personalizada de reserva nos alertas", () => {
  const transacoes = [
    transacao("receita", "receita", 1_000_00),
    transacao("despesa", "cotidiano", 700_00)
  ];
  const resumo = calcularResumo(transacoes, configuracoes);

  assert.equal(resumo.taxaPoupanca, 30);
  assert.ok(resumo.alertas.some((alerta) => alerta.titulo === "Reserva abaixo da meta de 40%"));
});

test("migra o formato 1.0 em reais para a versão atual em centavos", () => {
  const migrado = normalizarDados({
    versao: "1.0",
    configuracoes: {
      patrimonio_investido: 45000,
      reserva_emergencia: 18000,
      parcelas_futuras_mes: 650,
      taxa_juros_real_anual: 5
    },
    transacoes: [{ id: 1, tipo: "despesa", pote: "essenciais", desc: "Aluguel", valor: 2100 }],
    metas: [{ id: "m1", nome: "Reserva", atual: 18000, alvo: 24000, prazo: "2027-12" }]
  });

  assert.equal(migrado.versao, "2.2");
  assert.equal(migrado.configuracoes.patrimonio_investido_centavos, 4_500_000);
  assert.equal(migrado.transacoes[0].valor_centavos, 210_000);
  assert.equal(migrado.transacoes[0].descricao, "Aluguel");
  assert.equal(migrado.metas[0].alvo_centavos, 2_400_000);
  assert.deepEqual(migrado.configuracoes.limites_potes, {
    essenciais: 10,
    cotidiano: 15,
    liberdade: 40,
    lazer: 15,
    educacao: 10,
    projetos: 10
  });
});

test("atualiza o perfil padrão anterior sem sobrescrever personalizações", () => {
  const migrado = normalizarDados({
    versao: "2.1",
    configuracoes: {
      patrimonio_investido_centavos: 0,
      reserva_emergencia_centavos: 0,
      parcelas_futuras_mes_centavos: 0,
      taxa_juros_real_anual: 5,
      limites_potes: { essenciais: 10, cotidiano: 20, liberdade: 40, lazer: 15, educacao: 10, projetos: 5 }
    },
    transacoes: [],
    metas: []
  });

  assert.equal(migrado.configuracoes.limites_potes.cotidiano, 15);
  assert.equal(migrado.configuracoes.limites_potes.projetos, 10);
});

test("preserva valores em centavos do formato 1.1", () => {
  const migrado = normalizarDados({
    versao: "1.1",
    configuracoes: {
      patrimonio_investido_centavos: 12345,
      reserva_emergencia_centavos: 6789,
      parcelas_futuras_mes_centavos: 100,
      taxa_juros_real_anual: 4.5
    },
    transacoes: [],
    metas: []
  });

  assert.equal(migrado.configuracoes.patrimonio_investido_centavos, 12345);
  assert.equal(migrado.configuracoes.reserva_emergencia_centavos, 6789);
});

function transacao(tipo, pote, valor) {
  return {
    id: `${tipo}-${pote}`,
    tipo,
    pote,
    descricao: "Teste",
    valor_centavos: valor,
    data: "2026-12-08"
  };
}
