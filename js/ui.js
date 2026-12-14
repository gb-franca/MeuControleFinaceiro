import { POTES } from "./regrasNegocio.js";
import { atualizarAnelPoupanca } from "./charts.js";

const MOEDA = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const PERCENTUAL = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const DATA = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });
const MES_ANO = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" });

export function renderizarPainel({ dados, transacoes, resumo, resumoAnterior, mes, filtrosAtivos = false }) {
  texto("total-entradas", formatarMoeda(resumo.entradas));
  texto("total-saidas", formatarMoeda(resumo.saidas));
  texto("saldo-livre", formatarMoeda(resumo.saldoLivre));
  texto("taxa-poupanca", formatarPercentual(resumo.taxaPoupanca));
  texto("taxa-poupanca-destaque", formatarPercentual(resumo.taxaPoupanca));
  texto("margem-seguranca", formatarMeses(resumo.margemSeguranca));
  texto("comprometimento-futuro", formatarPercentual(resumo.comprometimentoFuturo));
  texto("cobertura-passiva", formatarPercentual(resumo.coberturaPassiva));
  texto("numero-independencia", formatarMoeda(resumo.numeroIndependencia));

  const saldo = document.querySelector("#saldo-livre");
  saldo.classList.toggle("valor-negativo", resumo.saldoLivre < 0);

  atualizarAnelPoupanca(
    document.querySelector("#anel-poupanca"),
    resumo.taxaPoupanca,
    resumo.potes.liberdade.limite
  );
  renderizarPeriodo(mes);
  renderizarComparacoes(resumo, resumoAnterior);
  renderizarAlertas(resumo.alertas);
  renderizarPotes(resumo.potes);
  renderizarTransacoes(transacoes, filtrosAtivos);
  renderizarMetas(dados.metas);
  renderizarStatusSalvamento(dados.ultima_atualizacao);
}

export function preencherConfiguracoes(configuracoes) {
  document.querySelector("#patrimonio-investido").value = configuracoes.patrimonio_investido_centavos / 100;
  document.querySelector("#reserva-emergencia").value = configuracoes.reserva_emergencia_centavos / 100;
  document.querySelector("#parcelas-futuras").value = configuracoes.parcelas_futuras_mes_centavos / 100;
  document.querySelector("#taxa-juros").value = configuracoes.taxa_juros_real_anual;
  for (const id of ["essenciais", "cotidiano", "liberdade", "lazer", "educacao", "projetos"]) {
    document.querySelector(`#limite-${id}`).value = configuracoes.limites_potes[id];
  }
}

export function atualizarOpcoesPote(tipo) {
  const grupo = document.querySelector("#grupo-pote");
  const select = document.querySelector("#pote-movimentacao");
  select.replaceChildren();

  if (tipo === "receita") {
    grupo.hidden = true;
    adicionarOpcao(select, "receita", "Receita");
    return;
  }

  if (tipo === "aporte") {
    grupo.hidden = true;
    adicionarOpcao(select, "liberdade", POTES.liberdade.nome);
    return;
  }

  grupo.hidden = false;
  for (const id of ["essenciais", "cotidiano", "lazer", "educacao", "projetos"]) {
    adicionarOpcao(select, id, POTES[id].nome);
  }
}

export function mostrarToast(mensagem) {
  const toast = document.querySelector("#toast");
  window.clearTimeout(mostrarToast.timeout);
  toast.textContent = mensagem;
  toast.classList.add("visivel");
  mostrarToast.timeout = window.setTimeout(() => toast.classList.remove("visivel"), 3200);
}

export function formatarMoeda(centavos) {
  return MOEDA.format((Number(centavos) || 0) / 100);
}

function renderizarPeriodo(mes) {
  const data = new Date(`${mes}-01T12:00:00`);
  const nome = MES_ANO.format(data);
  texto("texto-periodo", `Acompanhe o que entrou, o que saiu e o que está construindo em ${nome}.`);
}

function renderizarAlertas(alertas) {
  const lista = document.querySelector("#lista-alertas");
  lista.replaceChildren();

  for (const alerta of alertas) {
    const item = criar("div", `alerta alerta--${alerta.nivel}`);
    const icone = criar("span", "alerta__icone", iconeAlerta(alerta.nivel));
    icone.setAttribute("aria-hidden", "true");
    const conteudo = criar("div");
    conteudo.append(criar("strong", "", alerta.titulo), criar("span", "", alerta.texto));
    item.append(icone, conteudo);
    lista.append(item);
  }
}

function renderizarPotes(potes) {
  const grade = document.querySelector("#grade-potes");
  grade.replaceChildren();

  for (const [id, pote] of Object.entries(potes)) {
    const usoDoLimite = pote.limite > 0 ? Math.min(100, (pote.percentual / pote.limite) * 100) : 0;
    const excedido = id !== "liberdade" && pote.percentual > pote.limite;
    const item = criar("article", `pote${excedido ? " pote--excedido" : ""}`);
    item.style.setProperty("--cor-pote", pote.cor);
    item.style.setProperty("--uso", `${usoDoLimite}%`);

    const topo = criar("div", "pote__topo");
    topo.append(criar("span", "pote__cor"), criar("span", "", pote.nome));
    const barra = criar("div", "pote__barra");
    barra.append(criar("span"));
    const referencia = id === "liberdade" ? "Meta" : "Limite";
    item.append(
      topo,
      criar("p", "pote__descricao", pote.descricao),
      criar("strong", "", formatarMoeda(pote.valorCentavos)),
      barra,
      criar("small", "", `${formatarPercentual(pote.percentual)} da renda · ${referencia} ${pote.limite}%`)
    );
    grade.append(item);
  }
}

function renderizarTransacoes(transacoes, filtrosAtivos) {
  const corpo = document.querySelector("#corpo-transacoes");
  const tabela = corpo.closest("table");
  const vazio = document.querySelector("#transacoes-vazio");
  corpo.replaceChildren();

  const ordenadas = [...transacoes].sort((a, b) => b.data.localeCompare(a.data));
  tabela.hidden = ordenadas.length === 0;
  vazio.hidden = ordenadas.length > 0;
  texto(
    "transacoes-vazio-titulo",
    filtrosAtivos ? "Nenhuma movimentação encontrada" : "Nenhuma movimentação neste mês"
  );
  texto(
    "transacoes-vazio-texto",
    filtrosAtivos ? "Tente alterar a busca ou o tipo selecionado." : "Registre uma receita, despesa ou aporte para começar."
  );

  for (const transacao of ordenadas) {
    const linha = document.createElement("tr");
    const valorPositivo = transacao.tipo === "receita";
    const pote = transacao.pote === "receita"
      ? { nome: "Receita", cor: "#159475" }
      : POTES[transacao.pote] ?? { nome: "Outros", cor: "#94a3b8" };

    const celulaPote = document.createElement("td");
    const etiqueta = criar("span", "etiqueta-pote", pote.nome);
    etiqueta.style.setProperty("--cor-etiqueta", pote.cor);
    celulaPote.append(etiqueta);

    const celulaValor = criar("td", valorPositivo ? "valor-receita" : "valor-despesa");
    celulaValor.textContent = `${valorPositivo ? "+" : "−"} ${formatarMoeda(transacao.valor_centavos)}`;

    const celulaAcao = document.createElement("td");
    const acoes = criar("div", "acoes-tabela");
    const editar = criar("button", "botao-tabela botao-tabela--editar", "✎");
    editar.type = "button";
    editar.dataset.acao = "editar-transacao";
    editar.dataset.id = transacao.id;
    editar.title = "Editar";
    editar.setAttribute("aria-label", `Editar ${transacao.descricao}`);
    const excluir = criar("button", "botao-tabela", "×");
    excluir.type = "button";
    excluir.dataset.acao = "excluir-transacao";
    excluir.dataset.id = transacao.id;
    excluir.title = "Excluir";
    excluir.setAttribute("aria-label", `Excluir ${transacao.descricao}`);
    acoes.append(editar, excluir);
    celulaAcao.append(acoes);

    linha.append(
      criar("td", "", formatarData(transacao.data)),
      criar("td", "", transacao.descricao),
      celulaPote,
      celulaValor,
      celulaAcao
    );
    corpo.append(linha);
  }
}

function renderizarMetas(metas) {
  const lista = document.querySelector("#lista-metas");
  const vazio = document.querySelector("#metas-vazio");
  lista.replaceChildren();
  vazio.hidden = metas.length > 0;

  for (const meta of metas) {
    const progresso = Math.min(100, (meta.atual_centavos / meta.alvo_centavos) * 100);
    const item = criar("article", "meta");
    item.style.setProperty("--progresso-meta", `${progresso}%`);

    const topo = criar("div", "meta__topo");
    const editar = criar("button", "botao-tabela botao-tabela--editar", "✎");
    editar.type = "button";
    editar.dataset.acao = "editar-meta";
    editar.dataset.id = meta.id;
    editar.title = "Atualizar meta";
    editar.setAttribute("aria-label", `Atualizar meta ${meta.nome}`);
    const excluir = criar("button", "botao-tabela", "×");
    excluir.type = "button";
    excluir.dataset.acao = "excluir-meta";
    excluir.dataset.id = meta.id;
    excluir.title = "Excluir";
    excluir.setAttribute("aria-label", `Excluir meta ${meta.nome}`);
    const prazo = meta.prazo ? `até ${formatarPrazo(meta.prazo)}` : "sem prazo";
    const acoes = criar("div", "meta__topo");
    acoes.append(criar("span", "meta__prazo", prazo), editar, excluir);
    topo.append(criar("strong", "", meta.nome), acoes);

    const barra = criar("div", "meta__barra");
    barra.append(criar("span"));
    const valores = criar("div", "meta__valores");
    valores.append(
      criar("span", "", `${formatarMoeda(meta.atual_centavos)} de ${formatarMoeda(meta.alvo_centavos)}`),
      criar("strong", "", formatarPercentual(progresso))
    );
    item.append(topo, barra, valores);
    lista.append(item);
  }
}

function renderizarStatusSalvamento(dataIso) {
  if (!dataIso) {
    texto("status-salvamento", "Pronto para o primeiro registro");
    return;
  }
  const data = new Date(dataIso);
  const horario = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  texto("status-salvamento", `Salvo localmente às ${horario}`);
}

function renderizarComparacoes(atual, anterior) {
  const temReferencia = anterior && (anterior.entradas > 0 || anterior.saidas > 0);

  if (!temReferencia) {
    atualizarComparacao("comparacao-entradas", "Sem dados no mês anterior", "neutra");
    atualizarComparacao("comparacao-saidas", "Sem dados no mês anterior", "neutra");
    atualizarComparacao("comparacao-saldo", "Sem dados no mês anterior", "neutra");
    atualizarComparacao(
      "comparacao-poupanca",
      `Meta pessoal: ${formatarPercentual(atual.potes.liberdade.limite)}`,
      "neutra"
    );
    return;
  }

  atualizarComparacaoPorValor("comparacao-entradas", atual.entradas - anterior.entradas, true);
  atualizarComparacaoPorValor("comparacao-saidas", atual.saidas - anterior.saidas, false);
  atualizarComparacaoPorValor("comparacao-saldo", atual.saldoLivre - anterior.saldoLivre, true);

  const diferencaPoupanca = atual.taxaPoupanca - anterior.taxaPoupanca;
  const sinal = diferencaPoupanca > 0 ? "+" : diferencaPoupanca < 0 ? "−" : "";
  const textoComparacao = diferencaPoupanca === 0
    ? "Igual ao mês anterior"
    : `${sinal}${PERCENTUAL.format(Math.abs(diferencaPoupanca))} p.p. vs. mês anterior`;
  atualizarComparacao(
    "comparacao-poupanca",
    textoComparacao,
    diferencaPoupanca === 0 ? "neutra" : diferencaPoupanca > 0 ? "boa" : "ruim"
  );
}

function atualizarComparacaoPorValor(id, diferenca, maiorEhMelhor) {
  if (diferenca === 0) {
    atualizarComparacao(id, "Igual ao mês anterior", "neutra");
    return;
  }

  const direcao = diferenca > 0 ? "a mais" : "a menos";
  const melhora = maiorEhMelhor ? diferenca > 0 : diferenca < 0;
  atualizarComparacao(id, `${formatarMoeda(Math.abs(diferenca))} ${direcao} que o mês anterior`, melhora ? "boa" : "ruim");
}

function atualizarComparacao(id, conteudo, tom) {
  const elemento = document.getElementById(id);
  elemento.textContent = conteudo;
  elemento.className = `tendencia--${tom}`;
}

function adicionarOpcao(select, valor, rotulo) {
  const opcao = document.createElement("option");
  opcao.value = valor;
  opcao.textContent = rotulo;
  select.append(opcao);
}

function formatarPercentual(valor) {
  return `${PERCENTUAL.format(Number.isFinite(valor) ? valor : 0)}%`;
}

function formatarMeses(valor) {
  const numero = Number.isFinite(valor) ? valor : 0;
  return `${PERCENTUAL.format(numero)} ${Math.abs(numero - 1) < 0.01 ? "mês" : "meses"}`;
}

function formatarData(valor) {
  return DATA.format(new Date(`${valor}T12:00:00`)).replace(".", "");
}

function formatarPrazo(valor) {
  return MES_ANO.format(new Date(`${valor}-01T12:00:00`)).replace(" de ", "/");
}

function iconeAlerta(nivel) {
  return { sucesso: "✓", atencao: "!", critico: "!", info: "i" }[nivel] ?? "i";
}

function texto(id, valor) {
  document.getElementById(id).textContent = valor;
}

function criar(tag, classe = "", conteudo = "") {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (conteudo !== "") elemento.textContent = conteudo;
  return elemento;
}
