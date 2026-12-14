export function atualizarAnelPoupanca(elemento, taxa, meta = 20) {
  const valorSeguro = Number.isFinite(taxa) ? taxa : 0;
  const progresso = Math.min(100, Math.max(0, valorSeguro));
  const cor = valorSeguro >= meta ? "#0f766e" : valorSeguro >= 0 ? "#d97706" : "#dc5a5a";

  elemento.style.setProperty("--progresso", `${progresso * 3.6}deg`);
  elemento.style.setProperty("--cor-anel", cor);
  elemento.setAttribute("aria-label", `Taxa de poupança de ${formatarPercentual(valorSeguro)}, meta de ${formatarPercentual(meta)}`);
}

function formatarPercentual(valor) {
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}
