// Reconhecedor de sinais: k-vizinhos mais próximos (k-NN).
//
// A ideia é bem simples: para descobrir qual sinal você está fazendo, procuramos
// os K exemplos gravados mais PARECIDOS com a sua mão agora e deixamos eles votarem.
// "Parecido" = menor distância entre os dois vetores de 63 números.
// Não existe etapa de treino demorada: gravou, já funciona.

const K = 5;
const MARGEM_DESCONHECIDO = 3; // quantas vezes a distância "normal" ainda é aceita

let exemplos = []; // { rotulo, vetor }
let limiar = Infinity; // acima disso, o sinal é "desconhecido"

function distancia(a, b) {
  let soma = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    soma += d * d;
  }
  return Math.sqrt(soma);
}

// Chamar sempre que o dataset mudar
export function construir(dados) {
  exemplos = [];
  for (const [rotulo, lista] of Object.entries(dados)) {
    for (const vetor of lista) exemplos.push({ rotulo, vetor });
  }

  // Calcula a distância "normal" entre exemplos do mesmo sinal: o vizinho mais
  // próximo de cada exemplo (de outra gravação costuma ser mais longe, por isso
  // usamos uma margem). Se a sua mão estiver muito mais longe que isso de tudo
  // que foi gravado, respondemos "?" em vez de chutar uma letra.
  const passo = Math.max(1, Math.floor(exemplos.length / 300));
  const proximas = [];
  for (let i = 0; i < exemplos.length; i += passo) {
    let menor = Infinity;
    for (let j = 0; j < exemplos.length; j++) {
      if (j === i || exemplos[j].rotulo !== exemplos[i].rotulo) continue;
      menor = Math.min(menor, distancia(exemplos[i].vetor, exemplos[j].vetor));
    }
    if (menor !== Infinity) proximas.push(menor);
  }
  proximas.sort((a, b) => a - b);
  const mediana = proximas.length ? proximas[Math.floor(proximas.length / 2)] : 1;
  limiar = Math.max(mediana * MARGEM_DESCONHECIDO, 0.6);
}

export function quantosSinais() {
  return new Set(exemplos.map((e) => e.rotulo)).size;
}

// Retorna { rotulo, confianca } ou null se não souber
export function prever(vetor) {
  if (quantosSinais() < 2) return null;

  const ordenados = exemplos
    .map((e) => ({ rotulo: e.rotulo, d: distancia(vetor, e.vetor) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, K);

  if (ordenados[0].d > limiar) return { rotulo: "?", confianca: 0 };

  // voto ponderado: vizinho mais perto pesa mais
  const votos = {};
  let total = 0;
  for (const v of ordenados) {
    const peso = 1 / (v.d + 0.05);
    votos[v.rotulo] = (votos[v.rotulo] || 0) + peso;
    total += peso;
  }
  const [rotulo, forca] = Object.entries(votos).sort((a, b) => b[1] - a[1])[0];
  return { rotulo, confianca: forca / total };
}

// Evita a letra "piscar": só muda a resposta quando a maioria dos últimos
// frames concorda. Retorna { rotulo, confianca } estável ou null.
export class Estabilizador {
  constructor(tamanho = 8, minimo = 5) {
    this.tamanho = tamanho;
    this.minimo = minimo;
    this.janela = [];
  }
  adicionar(previsao) {
    this.janela.push(previsao);
    if (this.janela.length > this.tamanho) this.janela.shift();

    const contagem = {};
    for (const p of this.janela) {
      if (p) contagem[p.rotulo] = (contagem[p.rotulo] || 0) + 1;
    }
    const melhor = Object.entries(contagem).sort((a, b) => b[1] - a[1])[0];
    if (!melhor || melhor[1] < this.minimo) return null;

    const doRotulo = this.janela.filter((p) => p && p.rotulo === melhor[0]);
    const confianca = doRotulo.reduce((s, p) => s + p.confianca, 0) / doRotulo.length;
    return { rotulo: melhor[0], confianca };
  }
  limpar() {
    this.janela = [];
  }
}
