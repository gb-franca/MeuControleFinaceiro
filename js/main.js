import { criarEstadoInicial } from "./modelo.js";
import { carregarDados, salvarDados, exportarDados, importarDados } from "./storage.js";
import { calcularResumo, filtrarTransacoesPorMes, obterMesAnterior } from "./regrasNegocio.js";
import {
  atualizarOpcoesPote,
  mostrarToast,
  preencherConfiguracoes,
  renderizarPainel
} from "./ui.js";

let dados;
let mesSelecionado = mesAtual();
let idMovimentacaoEmEdicao = null;
let idMetaEmEdicao = null;
let buscaTransacoes = "";
let tipoTransacao = "todos";

iniciarAplicacao();

function iniciarAplicacao() {
  try {
    dados = carregarDados();
    if (dados === null) dados = salvarDados(criarEstadoInicial());
  } catch (erro) {
    console.error(erro);
    dados = criarEstadoInicial();
    window.setTimeout(() => mostrarToast("O armazenamento local estava inválido. Importe um backup para recuperar os dados."), 100);
  }

  document.querySelector("#filtro-mes").value = mesSelecionado;
  preencherConfiguracoes(dados.configuracoes);
  atualizarTotalLimitesPotes();
  atualizarOpcoesPote("receita");
  prepararFormularios();
  registrarEventos();
  atualizarInterface();
}

function registrarEventos() {
  document.querySelector("#filtro-mes").addEventListener("change", (evento) => {
    if (!evento.target.value) return;
    mesSelecionado = evento.target.value;
    atualizarInterface();
  });

  for (const id of ["abrir-movimentacao", "abrir-movimentacao-secundario"]) {
    document.getElementById(id).addEventListener("click", () => abrirModalMovimentacao());
  }

  document.querySelector("#abrir-meta").addEventListener("click", () => {
    redefinirFormularioMeta();
    document.querySelector("#modal-meta").showModal();
  });

  document.querySelectorAll("[data-fechar-modal]").forEach((botao) => {
    botao.addEventListener("click", () => document.getElementById(botao.dataset.fecharModal).close());
  });

  document.querySelectorAll("dialog").forEach((dialogo) => {
    dialogo.addEventListener("click", (evento) => {
      if (evento.target === dialogo) dialogo.close();
    });
    dialogo.addEventListener("close", () => {
      if (dialogo.id === "modal-movimentacao") redefinirFormularioMovimentacao();
      if (dialogo.id === "modal-meta") redefinirFormularioMeta();
    });
  });

  document.querySelector("#tipo-movimentacao").addEventListener("change", (evento) => {
    atualizarOpcoesPote(evento.target.value);
  });

  document.querySelector("#form-movimentacao").addEventListener("submit", salvarMovimentacao);
  document.querySelector("#form-meta").addEventListener("submit", salvarMeta);
  document.querySelector("#form-configuracoes").addEventListener("submit", salvarConfiguracoes);
  document.querySelector(".configuracao-potes").addEventListener("input", atualizarTotalLimitesPotes);
  document.querySelector("#corpo-transacoes").addEventListener("click", tratarAcaoTabela);
  document.querySelector("#lista-metas").addEventListener("click", tratarAcaoMeta);
  document.querySelector("#busca-transacoes").addEventListener("input", (evento) => {
    buscaTransacoes = normalizarBusca(evento.target.value);
    atualizarInterface();
  });
  document.querySelector("#filtro-tipo").addEventListener("change", (evento) => {
    tipoTransacao = evento.target.value;
    atualizarInterface();
  });

  document.querySelector("#botao-exportar").addEventListener("click", () => {
    try {
      exportarDados(dados);
      mostrarToast("Backup exportado com sucesso.");
    } catch (erro) {
      console.error(erro);
      mostrarToast("Não foi possível exportar o backup.");
    }
  });

  document.querySelector("#arquivo-importacao").addEventListener("change", importarBackup);
}

function prepararFormularios() {
  document.querySelector("#data-movimentacao").value = hojeLocal();
  const prazo = document.querySelector('#form-meta input[name="prazo"]');
  const dataPrazo = new Date();
  dataPrazo.setMonth(dataPrazo.getMonth() + 12);
  prazo.value = `${dataPrazo.getFullYear()}-${String(dataPrazo.getMonth() + 1).padStart(2, "0")}`;
}

function atualizarInterface() {
  const transacoesDoMes = filtrarTransacoesPorMes(dados.transacoes, mesSelecionado);
  const transacoesVisiveis = transacoesDoMes.filter((transacao) => {
    const correspondeBusca = !buscaTransacoes || normalizarBusca(transacao.descricao).includes(buscaTransacoes);
    const correspondeTipo = tipoTransacao === "todos" || transacao.tipo === tipoTransacao;
    return correspondeBusca && correspondeTipo;
  });
  const resumo = calcularResumo(transacoesDoMes, dados.configuracoes);
  const transacoesMesAnterior = filtrarTransacoesPorMes(dados.transacoes, obterMesAnterior(mesSelecionado));
  const resumoAnterior = calcularResumo(transacoesMesAnterior, dados.configuracoes);
  renderizarPainel({
    dados,
    transacoes: transacoesVisiveis,
    resumo,
    resumoAnterior,
    mes: mesSelecionado,
    filtrosAtivos: Boolean(buscaTransacoes || tipoTransacao !== "todos")
  });
}

function abrirModalMovimentacao() {
  redefinirFormularioMovimentacao();
  const data = mesSelecionado === mesAtual() ? hojeLocal() : `${mesSelecionado}-01`;
  document.querySelector("#data-movimentacao").value = data;
  document.querySelector("#modal-movimentacao").showModal();
}

function abrirEdicaoMovimentacao(id) {
  const transacao = dados.transacoes.find((item) => item.id === id);
  if (!transacao) return;

  redefinirFormularioMovimentacao();
  idMovimentacaoEmEdicao = transacao.id;
  const formulario = document.querySelector("#form-movimentacao");
  formulario.elements.namedItem("tipo").value = transacao.tipo;
  atualizarOpcoesPote(transacao.tipo);
  formulario.elements.namedItem("pote").value = transacao.pote;
  formulario.elements.namedItem("descricao").value = transacao.descricao;
  formulario.elements.namedItem("valor").value = transacao.valor_centavos / 100;
  formulario.elements.namedItem("data").value = transacao.data;
  document.querySelector("#titulo-modal-movimentacao").textContent = "Editar movimentação";
  document.querySelector("#salvar-movimentacao").textContent = "Salvar alterações";
  document.querySelector("#modal-movimentacao").showModal();
}

function salvarMovimentacao(evento) {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  const campos = new FormData(formulario);
  const valorCentavos = paraCentavos(campos.get("valor"));

  if (valorCentavos <= 0) {
    mostrarToast("Informe um valor maior que zero.");
    return;
  }

  const editando = idMovimentacaoEmEdicao !== null;
  const transacao = {
    id: idMovimentacaoEmEdicao ?? criarId(),
    tipo: campos.get("tipo"),
    pote: campos.get("pote"),
    descricao: campos.get("descricao").trim(),
    valor_centavos: valorCentavos,
    data: campos.get("data")
  };

  if (editando) {
    const indice = dados.transacoes.findIndex((item) => item.id === idMovimentacaoEmEdicao);
    if (indice >= 0) dados.transacoes[indice] = transacao;
  } else {
    dados.transacoes.push(transacao);
  }

  mesSelecionado = campos.get("data").slice(0, 7);
  document.querySelector("#filtro-mes").value = mesSelecionado;
  persistir(editando ? "Movimentação atualizada." : "Movimentação adicionada.");
  document.querySelector("#modal-movimentacao").close();
}

function salvarMeta(evento) {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  const campos = new FormData(formulario);
  const alvo = paraCentavos(campos.get("alvo"));

  if (alvo <= 0) {
    mostrarToast("O valor alvo precisa ser maior que zero.");
    return;
  }

  const editando = idMetaEmEdicao !== null;
  const meta = {
    id: idMetaEmEdicao ?? criarId(),
    nome: campos.get("nome").trim(),
    atual_centavos: paraCentavos(campos.get("atual")),
    alvo_centavos: alvo,
    prazo: campos.get("prazo")
  };

  if (editando) {
    const indice = dados.metas.findIndex((item) => item.id === idMetaEmEdicao);
    if (indice >= 0) dados.metas[indice] = meta;
  } else {
    dados.metas.push(meta);
  }

  persistir(editando ? "Meta atualizada." : "Meta criada.");
  document.querySelector("#modal-meta").close();
}

function salvarConfiguracoes(evento) {
  evento.preventDefault();
  const campos = new FormData(evento.currentTarget);
  const limitesPotes = lerLimitesPotes(campos);
  const totalLimites = Object.values(limitesPotes).reduce((total, valor) => total + valor, 0);

  if (Math.abs(totalLimites - 100) > 0.01) {
    document.querySelector(".configuracao-potes").open = true;
    atualizarTotalLimitesPotes();
    mostrarToast("A divisão dos potes precisa somar exatamente 100%.");
    return;
  }

  dados.configuracoes = {
    patrimonio_investido_centavos: paraCentavos(campos.get("patrimonio")),
    reserva_emergencia_centavos: paraCentavos(campos.get("reserva")),
    parcelas_futuras_mes_centavos: paraCentavos(campos.get("parcelas")),
    taxa_juros_real_anual: Number(campos.get("taxa")) || 0,
    limites_potes: limitesPotes
  };

  persistir("Premissas atualizadas.");
}

function tratarAcaoTabela(evento) {
  const botao = evento.target.closest("[data-acao]");
  if (!botao) return;

  if (botao.dataset.acao === "editar-transacao") {
    abrirEdicaoMovimentacao(botao.dataset.id);
    return;
  }
  if (botao.dataset.acao !== "excluir-transacao") return;

  const transacao = dados.transacoes.find((item) => item.id === botao.dataset.id);
  if (!transacao || !window.confirm(`Excluir a movimentação “${transacao.descricao}”?`)) return;

  dados.transacoes = dados.transacoes.filter((item) => item.id !== botao.dataset.id);
  persistir("Movimentação excluída.");
}

function tratarAcaoMeta(evento) {
  const botao = evento.target.closest("[data-acao]");
  if (!botao) return;

  if (botao.dataset.acao === "editar-meta") {
    abrirEdicaoMeta(botao.dataset.id);
    return;
  }
  if (botao.dataset.acao !== "excluir-meta") return;

  const meta = dados.metas.find((item) => item.id === botao.dataset.id);
  if (!meta || !window.confirm(`Excluir a meta “${meta.nome}”?`)) return;

  dados.metas = dados.metas.filter((item) => item.id !== botao.dataset.id);
  persistir("Meta excluída.");
}

function abrirEdicaoMeta(id) {
  const meta = dados.metas.find((item) => item.id === id);
  if (!meta) return;

  redefinirFormularioMeta();
  idMetaEmEdicao = meta.id;
  const formulario = document.querySelector("#form-meta");
  formulario.elements.namedItem("nome").value = meta.nome;
  formulario.elements.namedItem("atual").value = meta.atual_centavos / 100;
  formulario.elements.namedItem("alvo").value = meta.alvo_centavos / 100;
  formulario.elements.namedItem("prazo").value = meta.prazo;
  document.querySelector("#titulo-modal-meta").textContent = "Atualizar meta";
  document.querySelector("#salvar-meta").textContent = "Salvar alterações";
  document.querySelector("#modal-meta").showModal();
}

async function importarBackup(evento) {
  const input = evento.currentTarget;
  const arquivo = input.files?.[0];
  if (!arquivo) return;

  if (!window.confirm("Importar este backup substituirá os dados atuais. Deseja continuar?")) {
    input.value = "";
    return;
  }

  try {
    dados = await importarDados(arquivo);
    dados = salvarDados(dados);
    preencherConfiguracoes(dados.configuracoes);
    atualizarTotalLimitesPotes();
    atualizarInterface();
    mostrarToast("Backup importado com sucesso.");
  } catch (erro) {
    console.error(erro);
    mostrarToast(erro.message);
  } finally {
    input.value = "";
  }
}

function persistir(mensagem) {
  try {
    dados = salvarDados(dados);
    atualizarInterface();
    mostrarToast(mensagem);
  } catch (erro) {
    console.error(erro);
    mostrarToast("Não foi possível salvar no navegador.");
  }
}

function lerLimitesPotes(campos = new FormData(document.querySelector("#form-configuracoes"))) {
  return Object.fromEntries(
    ["essenciais", "cotidiano", "liberdade", "lazer", "educacao", "projetos"]
      .map((id) => [id, paraPercentual(campos.get(`limite_${id}`))])
  );
}

function atualizarTotalLimitesPotes() {
  const total = Object.values(lerLimitesPotes()).reduce((soma, valor) => soma + valor, 0);
  const saida = document.querySelector("#total-limites-potes");
  saida.textContent = `Total: ${total.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  saida.classList.toggle("invalido", Math.abs(total - 100) > 0.01);
}

function redefinirFormularioMovimentacao() {
  idMovimentacaoEmEdicao = null;
  const formulario = document.querySelector("#form-movimentacao");
  formulario.reset();
  formulario.elements.namedItem("tipo").value = "receita";
  atualizarOpcoesPote("receita");
  document.querySelector("#titulo-modal-movimentacao").textContent = "Nova movimentação";
  document.querySelector("#salvar-movimentacao").textContent = "Salvar movimentação";
}

function redefinirFormularioMeta() {
  idMetaEmEdicao = null;
  const formulario = document.querySelector("#form-meta");
  formulario.reset();
  const dataPrazo = new Date();
  dataPrazo.setMonth(dataPrazo.getMonth() + 12);
  formulario.elements.namedItem("prazo").value = `${dataPrazo.getFullYear()}-${String(dataPrazo.getMonth() + 1).padStart(2, "0")}`;
  formulario.elements.namedItem("atual").value = 0;
  document.querySelector("#titulo-modal-meta").textContent = "Nova meta";
  document.querySelector("#salvar-meta").textContent = "Criar meta";
}

function normalizarBusca(valor) {
  return String(valor)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function paraCentavos(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? Math.round(Math.max(0, numero) * 100) : 0;
}

function paraPercentual(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? Math.min(100, Math.max(0, numero)) : 0;
}

function criarId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function mesAtual() {
  return hojeLocal().slice(0, 7);
}

function hojeLocal() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}
