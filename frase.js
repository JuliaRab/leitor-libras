// Montar frases: segurar um sinal por ~1 segundo confirma a letra.

// Guarda o texto. Dois sinais especiais mexem no texto em vez de virar letra.
export class Frase {
  constructor() {
    this.texto = "";
  }
  aplicar(rotulo) {
    if (rotulo === "ESPAÇO") this.texto += " ";
    else if (rotulo === "APAGAR") this.texto = this.texto.slice(0, -1);
    else this.texto += rotulo;
  }
  limpar() {
    this.texto = "";
  }
}

// Controla o "segurar para confirmar".
// - enquanto o mesmo sinal continua na tela, o progresso sobe de 0 a 1
// - ao chegar em 1, confirma UMA vez e trava
// - só destrava quando o sinal muda ou a mão some (assim "A" não vira "AAAAA").
//   Para letras repetidas (como o LL de "BOLA... ") abaixe a mão um instante entre elas.
export class Segurador {
  constructor(ms = 1000) {
    this.ms = ms;
    this.rotulo = null;
    this.inicio = 0;
    this.travado = false;
  }

  // rotulo = sinal estável agora (ou null / "?" se não há sinal válido)
  atualizar(rotulo, agora) {
    if (!rotulo || rotulo === "?") {
      this.rotulo = null;
      this.travado = false;
      return { progresso: 0, confirmou: false };
    }
    if (rotulo !== this.rotulo) {
      this.rotulo = rotulo;
      this.inicio = agora;
      this.travado = false;
    }
    if (this.travado) return { progresso: 1, confirmou: false };

    const progresso = Math.min(1, (agora - this.inicio) / this.ms);
    if (progresso >= 1) {
      this.travado = true;
      return { progresso: 1, confirmou: true };
    }
    return { progresso, confirmou: false };
  }
}
