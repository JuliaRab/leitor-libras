// Guarda os exemplos gravados: { "A": [[63 números], [63 números], ...], "B": [...] }
// Fica no localStorage do navegador (só no seu computador) e pode ser exportado em JSON.

const CHAVE = "libras-dataset-v1";

let dados = {};

export function carregar() {
  try {
    dados = JSON.parse(localStorage.getItem(CHAVE)) || {};
  } catch {
    dados = {};
  }
  return dados;
}

function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(dados));
  } catch (e) {
    console.warn("Não foi possível salvar no navegador", e);
  }
}

export function todos() {
  return dados;
}

export function adicionar(rotulo, amostras) {
  dados[rotulo] = (dados[rotulo] || []).concat(amostras);
  salvar();
}

export function contar(rotulo) {
  return (dados[rotulo] || []).length;
}

export function total() {
  return Object.values(dados).reduce((soma, lista) => soma + lista.length, 0);
}

export function limpar(rotulo) {
  delete dados[rotulo];
  salvar();
}

export function limparTudo() {
  dados = {};
  salvar();
}

export function exportarJSON() {
  return JSON.stringify({ versao: 1, dados }, null, 0);
}

export function importarJSON(texto) {
  const lido = JSON.parse(texto);
  const novos = lido.dados || lido;
  for (const [rotulo, lista] of Object.entries(novos)) {
    if (Array.isArray(lista)) dados[rotulo] = (dados[rotulo] || []).concat(lista);
  }
  salvar();
}
