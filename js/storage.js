import { criarEstadoInicial, LIMITES_POTES_PADRAO, VERSAO_DADOS } from "./modelo.js";

const CHAVE_STORAGE = "dashboard_financeiro";
const TIPOS_VALIDOS = new Set(["receita", "despesa", "aporte"]);
const POTES_VALIDOS = new Set(["receita", "essenciais", "cotidiano", "liberdade", "lazer", "educacao", "projetos"]);

export function salvarDados(dados) {
  const dadosAtualizados = {
    ...normalizarDados(dados),
    ultima_atualizacao: new Date().toISOString()
  };

  localStorage.setItem(CHAVE_STORAGE, JSON.stringify(dadosAtualizados));
  return dadosAtualizados;
}

export function carregarDados() {
  const texto = localStorage.getItem(CHAVE_STORAGE);
  if (texto === null) return null;

  try {
    return normalizarDados(JSON.parse(texto));
  } catch (erro) {
    throw new Error("Os dados salvos neste navegador são inválidos.", { cause: erro });
  }
}

export function exportarDados(dados) {
  const conteudo = JSON.stringify(normalizarDados(dados), null, 2);
  const arquivo = new Blob([conteudo], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement("a");
  const data = new Date().toISOString().slice(0, 10);

  link.href = url;
  link.download = `meu-financeiro-backup-${data}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function importarDados(arquivo) {
  if (!arquivo) throw new Error("Selecione um arquivo JSON.");
  if (arquivo.size > 5 * 1024 * 1024) throw new Error("O arquivo excede o limite de 5 MB.");

  try {
    const texto = await arquivo.text();
    return normalizarDados(JSON.parse(texto));
  } catch (erro) {
    throw new Error("Não foi possível importar: confira se o backup é um JSON válido.", { cause: erro });
  }
}

export function normalizarDados(origem) {
  if (!origem || typeof origem !== "object" || Array.isArray(origem)) {
    throw new TypeError("Estrutura de dados inválida.");
  }

  const base = criarEstadoInicial();
  const configuracoes = origem.configuracoes ?? {};
  const transacoes = Array.isArray(origem.transacoes) ? origem.transacoes : [];
  const metas = Array.isArray(origem.metas) ? origem.metas : [];

  return {
    versao: VERSAO_DADOS,
    ultima_atualizacao: typeof origem.ultima_atualizacao === "string" ? origem.ultima_atualizacao : null,
    configuracoes: {
      patrimonio_investido_centavos: lerCentavos(configuracoes, "patrimonio_investido"),
      reserva_emergencia_centavos: lerCentavos(configuracoes, "reserva_emergencia"),
      parcelas_futuras_mes_centavos: lerCentavos(configuracoes, "parcelas_futuras_mes"),
      taxa_juros_real_anual: numeroNaoNegativo(configuracoes.taxa_juros_real_anual, base.configuracoes.taxa_juros_real_anual),
      limites_potes: normalizarLimitesPotes(configuracoes.limites_potes, origem.versao)
    },
    transacoes: transacoes.map(normalizarTransacao).filter(Boolean),
    metas: metas.map(normalizarMeta).filter(Boolean)
  };
}

function normalizarTransacao(item, indice) {
  if (!item || typeof item !== "object") return null;

  const tipo = TIPOS_VALIDOS.has(item.tipo) ? item.tipo : null;
  const valor = Number.isFinite(Number(item.valor_centavos))
    ? Math.round(Math.abs(Number(item.valor_centavos)))
    : Math.round(Math.abs(numeroNaoNegativo(item.valor, 0) * 100));

  if (!tipo || valor <= 0) return null;

  let pote = typeof item.pote === "string" ? item.pote : "essenciais";
  if (tipo === "receita") pote = "receita";
  if (tipo === "aporte") pote = "liberdade";
  if (!POTES_VALIDOS.has(pote)) pote = "essenciais";

  return {
    id: String(item.id ?? `migrada-${indice}`),
    tipo,
    pote,
    descricao: String(item.descricao ?? item.desc ?? "Movimentação").slice(0, 80),
    valor_centavos: valor,
    data: dataValida(item.data) ? item.data : hojeLocal()
  };
}

function normalizarMeta(item, indice) {
  if (!item || typeof item !== "object") return null;

  const atual = Number.isFinite(Number(item.atual_centavos))
    ? Math.round(Math.abs(Number(item.atual_centavos)))
    : Math.round(Math.abs(numeroNaoNegativo(item.atual, 0) * 100));
  const alvo = Number.isFinite(Number(item.alvo_centavos))
    ? Math.round(Math.abs(Number(item.alvo_centavos)))
    : Math.round(Math.abs(numeroNaoNegativo(item.alvo, 0) * 100));

  if (alvo <= 0) return null;

  return {
    id: String(item.id ?? `meta-migrada-${indice}`),
    nome: String(item.nome ?? "Meta financeira").slice(0, 60),
    atual_centavos: atual,
    alvo_centavos: alvo,
    prazo: prazoValido(item.prazo) ? item.prazo : ""
  };
}

function lerCentavos(configuracoes, nomeBase) {
  const nomeCentavos = `${nomeBase}_centavos`;
  if (Number.isFinite(Number(configuracoes[nomeCentavos]))) {
    return Math.round(Math.abs(Number(configuracoes[nomeCentavos])));
  }
  return Math.round(Math.abs(numeroNaoNegativo(configuracoes[nomeBase], 0) * 100));
}

function numeroNaoNegativo(valor, padrao) {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0 ? numero : padrao;
}

function normalizarLimitesPotes(limites, versaoOrigem) {
  const origem = limites && typeof limites === "object" ? limites : {};
  const perfilAnterior = { essenciais: 10, cotidiano: 20, liberdade: 40, lazer: 15, educacao: 10, projetos: 5 };
  const usaPerfilAnterior = versaoOrigem === "2.1"
    && Object.entries(perfilAnterior).every(([id, valor]) => Number(origem[id]) === valor);
  const limitesEfetivos = usaPerfilAnterior ? {} : origem;
  return Object.fromEntries(Object.entries(LIMITES_POTES_PADRAO).map(([id, padrao]) => {
    const numero = Number(limitesEfetivos[id]);
    const valor = Number.isFinite(numero) && numero >= 0 && numero <= 100 ? numero : padrao;
    return [id, valor];
  }));
}

function dataValida(valor) {
  return typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor);
}

function prazoValido(valor) {
  return typeof valor === "string" && /^\d{4}-\d{2}$/.test(valor);
}

function hojeLocal() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}
