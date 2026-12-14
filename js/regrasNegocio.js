import { LIMITES_POTES_PADRAO } from "./modelo.js";

export const POTES = {
  essenciais: { nome: "Compromissos fixos", descricao: "Gastos fixos: academia, celular", limite: LIMITES_POTES_PADRAO.essenciais, cor: "#2563eb" },
  cotidiano: { nome: "Dia a dia", descricao: "Transporte, lanches e compras", limite: LIMITES_POTES_PADRAO.cotidiano, cor: "#0891b2" },
  liberdade: { nome: "Reserva e futuro", descricao: "Cofrinho e investimentos", limite: LIMITES_POTES_PADRAO.liberdade, cor: "#0f766e" },
  lazer: { nome: "Namoro e lazer", descricao: "Saídas, cinema e restaurantes", limite: LIMITES_POTES_PADRAO.lazer, cor: "#8b5cf6" },
  educacao: { nome: "Educação e carreira", descricao: "Cursos, livros e capacitação", limite: LIMITES_POTES_PADRAO.educacao, cor: "#d97706" },
  projetos: { nome: "Metas pessoais", descricao: "Compras, viagens e objetivos", limite: LIMITES_POTES_PADRAO.projetos, cor: "#db2777" }
};

export function filtrarTransacoesPorMes(transacoes, mes) {
  return transacoes.filter((transacao) => transacao.data?.slice(0, 7) === mes);
}

export function obterMesAnterior(mes) {
  const [ano, numeroMes] = mes.split("-").map(Number);
  if (!ano || numeroMes < 1 || numeroMes > 12) return mes;
  const data = new Date(ano, numeroMes - 2, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

export function calcularResumo(transacoes, configuracoes) {
  const entradas = somarPorTipo(transacoes, "receita");
  const despesas = somarPorTipo(transacoes, "despesa");
  const aportes = somarPorTipo(transacoes, "aporte");
  const saidas = despesas + aportes;
  const saldoLivre = entradas - saidas;
  const taxaPoupanca = entradas > 0 ? ((saldoLivre + aportes) / entradas) * 100 : 0;

  const limitesConfigurados = configuracoes.limites_potes ?? LIMITES_POTES_PADRAO;
  const potes = Object.fromEntries(Object.entries(POTES).map(([id, pote]) => [id, {
    ...pote,
    limite: limiteValido(limitesConfigurados[id], LIMITES_POTES_PADRAO[id]),
    valorCentavos: 0,
    percentual: 0
  }]));

  for (const transacao of transacoes) {
    if (transacao.tipo === "aporte") {
      potes.liberdade.valorCentavos += transacao.valor_centavos;
    } else if (transacao.tipo === "despesa" && potes[transacao.pote]) {
      potes[transacao.pote].valorCentavos += transacao.valor_centavos;
    }
  }

  for (const pote of Object.values(potes)) {
    pote.percentual = entradas > 0 ? (pote.valorCentavos / entradas) * 100 : 0;
  }

  const margemSeguranca = despesas > 0
    ? configuracoes.reserva_emergencia_centavos / despesas
    : 0;
  const taxaMensal = configuracoes.taxa_juros_real_anual > 0
    ? configuracoes.taxa_juros_real_anual / 100 / 12
    : 0;
  const rendaPassiva = configuracoes.patrimonio_investido_centavos * taxaMensal;
  const coberturaPassiva = despesas > 0 ? (rendaPassiva / despesas) * 100 : 0;
  const numeroIndependencia = taxaMensal > 0 ? despesas / taxaMensal : 0;
  const comprometimentoFuturo = entradas > 0
    ? (configuracoes.parcelas_futuras_mes_centavos / entradas) * 100
    : 0;

  const resumo = {
    entradas,
    despesas,
    aportes,
    saidas,
    saldoLivre,
    taxaPoupanca,
    margemSeguranca,
    rendaPassiva,
    coberturaPassiva,
    numeroIndependencia,
    comprometimentoFuturo,
    potes
  };

  return { ...resumo, alertas: gerarAlertas(resumo) };
}

function somarPorTipo(transacoes, tipo) {
  return transacoes.reduce(
    (total, transacao) => total + (transacao.tipo === tipo ? transacao.valor_centavos : 0),
    0
  );
}

function limiteValido(valor, padrao) {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0 && numero <= 100 ? numero : padrao;
}

function gerarAlertas(resumo) {
  const alertas = [];
  const metaPoupanca = resumo.potes.liberdade.limite;

  if (resumo.entradas === 0) {
    alertas.push({
      nivel: "info",
      titulo: "Comece pela sua renda",
      texto: "Cadastre uma receita para ativar as comparações do mês."
    });
  } else if (resumo.taxaPoupanca >= metaPoupanca) {
    alertas.push({
      nivel: "sucesso",
      titulo: "Reserva do mês dentro da meta",
      texto: `Você preservou ${formatarPercentual(resumo.taxaPoupanca)} da renda; sua meta é ${formatarPercentual(metaPoupanca)}.`
    });
  } else {
    alertas.push({
      nivel: resumo.taxaPoupanca < 0 ? "critico" : "atencao",
      titulo: `Reserva abaixo da meta de ${formatarPercentual(metaPoupanca)}`,
      texto: "Ao receber, separe primeiro o valor da reserva; depois distribua o restante entre os gastos."
    });
  }

  if (resumo.despesas > 0 && resumo.margemSeguranca < 6) {
    alertas.push({
      nivel: resumo.margemSeguranca < 3 ? "critico" : "atencao",
      titulo: "Reserva abaixo de 6 meses",
      texto: `Sua margem atual cobre ${formatarMeses(resumo.margemSeguranca)} do custo registrado.`
    });
  } else if (resumo.margemSeguranca >= 6) {
    alertas.push({
      nivel: "sucesso",
      titulo: "Reserva protegendo seu plano",
      texto: `A margem de segurança cobre ${formatarMeses(resumo.margemSeguranca)}.`
    });
  }

  if (resumo.comprometimentoFuturo > 15) {
    alertas.push({
      nivel: "atencao",
      titulo: "Renda futura comprometida",
      texto: `${formatarPercentual(resumo.comprometimentoFuturo)} da renda já está comprometida com parcelas.`
    });
  }

  for (const [id, pote] of Object.entries(resumo.potes)) {
    if (id !== "liberdade" && pote.percentual > pote.limite) {
      alertas.push({
        nivel: "atencao",
        titulo: `${pote.nome} acima do limite`,
        texto: `O pote usa ${formatarPercentual(pote.percentual)} da renda; a referência é ${pote.limite}%.`
      });
    }
  }

  if (alertas.length === 1 && resumo.entradas > 0) {
    alertas.push({
      nivel: "info",
      titulo: "Plano sob controle",
      texto: "Nenhum limite adicional foi ultrapassado neste período."
    });
  }

  return alertas.slice(0, 4);
}

function formatarPercentual(valor) {
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

function formatarMeses(valor) {
  const texto = valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return `${texto} ${Math.abs(valor - 1) < 0.01 ? "mês" : "meses"}`;
}
