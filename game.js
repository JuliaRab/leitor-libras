// Lógica do desafio: soletrar palavras em Libras valendo pontos.
// Aqui não tem nada de tela nem câmera, só as regras (fica fácil de testar).

// Só entram palavras cujas letras você já gravou. Evitamos letras repetidas
// em sequência (LL, RR...) porque seriam chatas de fazer segurando o sinal.
export const PALAVRAS = [
  "OI", "LA", "UM", "EU", "OVO", "UVA", "SOL", "LUA", "MAR", "RIO", "PAI", "WEB", "DEV",
  "BOLA", "CASA", "FOCA", "ONDA", "AMOR", "NOME", "MAPA", "PATO", "GATO", "DEDO", "VIDA",
  "DADO", "SAPO", "LOBO", "URSO", "PERA", "LIMA", "CAFE", "VELA", "TELA", "CABO", "ROSA",
  "REDE", "SOPA", "PAO", "MAO", "CODE", "FLOR", "LIVRO", "PRATO", "VENTO", "NUVEM",
  "SINAL", "DADOS", "AUDIO", "RADIO", "VIDEO", "PLANO", "TURMA", "AMIGO", "ABRIL", "SORTE",
  "PEDRA", "BANANA", "SAPATO", "LIBRAS", "BRASIL", "CIDADE", "CODIGO", "TELEFONE", "OBRIGADA",
];

export function palavrasJogaveis(letrasDisponiveis) {
  return PALAVRAS.filter(
    (p) => !/(.)\1/.test(p) && [...p].every((c) => letrasDisponiveis.has(c))
  );
}

// Quais letras faltam gravar para destravar mais palavras (as mais úteis primeiro)
export function letrasQueMaisAjudam(letrasDisponiveis, limite = 4) {
  const falta = {};
  for (const p of PALAVRAS) {
    if (/(.)\1/.test(p)) continue;
    const faltando = [...new Set(p)].filter((c) => !letrasDisponiveis.has(c));
    if (faltando.length === 1) falta[faltando[0]] = (falta[faltando[0]] || 0) + 1;
  }
  return Object.entries(falta)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([letra]) => letra);
}

export const PONTOS_LETRA = 10;
export const BONUS_SEQUENCIA = 2; // por letra seguida, até o teto abaixo
export const TETO_SEQUENCIA = 5;
export const PENALIDADE_ERRO = 5;

export class Jogo {
  constructor(palavras, { rodadas = 5, aleatorio = Math.random } = {}) {
    this.palavras = palavras;
    this.totalRodadas = Math.min(rodadas, palavras.length);
    this.aleatorio = aleatorio;
  }

  iniciar(agora) {
    // sorteia palavras diferentes e ordena das curtas para as longas: a dificuldade sobe
    const embaralhadas = [...this.palavras].sort(() => this.aleatorio() - 0.5);
    this.fila = embaralhadas.slice(0, this.totalRodadas).sort((a, b) => a.length - b.length);
    this.rodada = 0;
    this.pontos = 0;
    this.sequencia = 0;
    this.melhorSequencia = 0;
    this.acertos = 0;
    this.erros = 0;
    this.puladas = 0;
    this.estado = "jogando";
    this._comecarRodada(agora);
  }

  _comecarRodada(agora) {
    this.palavra = this.fila[this.rodada];
    this.indice = 0;
    this.duracao = 8 + 4 * this.palavra.length; // segundos
    this.prazo = agora + this.duracao * 1000;
  }

  get letraEsperada() {
    return this.palavra[this.indice];
  }

  restante(agora) {
    return Math.max(0, (this.prazo - agora) / 1000);
  }

  _proximaRodada(agora) {
    this.rodada++;
    if (this.rodada >= this.totalRodadas) {
      this.estado = "fim";
      return "fim";
    }
    this._comecarRodada(agora);
    return "palavra";
  }

  // Chamado quando uma letra foi CONFIRMADA (segurada por 1s). Devolve o que aconteceu.
  confirmar(letra, agora) {
    if (this.estado !== "jogando") return null;
    if (letra.length !== 1) return null; // ESPAÇO, APAGAR etc. não contam no jogo

    if (letra !== this.letraEsperada) {
      this.erros++;
      this.sequencia = 0;
      this.pontos = Math.max(0, this.pontos - PENALIDADE_ERRO);
      return { tipo: "errada" };
    }

    this.sequencia++;
    this.melhorSequencia = Math.max(this.melhorSequencia, this.sequencia);
    this.acertos++;
    this.pontos += PONTOS_LETRA + Math.min(this.sequencia, TETO_SEQUENCIA) * BONUS_SEQUENCIA;
    this.indice++;

    if (this.indice < this.palavra.length) return { tipo: "certa" };

    // palavra completa: bônus de 20 + 1 ponto por segundo que sobrou
    const bonus = 20 + Math.floor(this.restante(agora));
    this.pontos += bonus;
    const depois = this._proximaRodada(agora);
    return { tipo: depois === "fim" ? "fim" : "palavra", bonus };
  }

  // Chamado o tempo todo; se o tempo da palavra acabou, pula para a próxima
  tick(agora) {
    if (this.estado !== "jogando" || agora < this.prazo) return null;
    this.puladas++;
    this.sequencia = 0;
    const depois = this._proximaRodada(agora);
    return { tipo: depois === "fim" ? "fim" : "tempo" };
  }
}
