// Tela do desafio: liga as regras (game.js) aos elementos da página.
import { Jogo, palavrasJogaveis, letrasQueMaisAjudam } from "./game.js";
import { som } from "./som.js";

const CHAVE_RECORDE = "libras-recorde";

export function criarJogoUI({ letrasDisponiveis }) {
  const palco = document.querySelector(".palco");
  const botao = document.getElementById("botaoDesafio");
  const hud = document.getElementById("jogoHud");
  const pontosEl = document.getElementById("jPontos");
  const seqEl = document.getElementById("jSeq");
  const tempoEl = document.getElementById("jTempo");
  const rodadaEl = document.getElementById("jRodada");
  const palavraEl = document.getElementById("jogoPalavra");
  const fimEl = document.getElementById("jogoFim");
  const fimTituloEl = document.getElementById("jogoFimTitulo");
  const fimResumoEl = document.getElementById("jogoFimResumo");
  const msgEl = document.getElementById("jogoMsg");

  let jogo = null;
  let ativo = false;
  let timerFlash = null;
  let timerMsg = null;

  function lerRecorde() {
    try {
      return Number(localStorage.getItem(CHAVE_RECORDE)) || 0;
    } catch {
      return 0;
    }
  }
  function guardarRecorde(pontos) {
    try {
      localStorage.setItem(CHAVE_RECORDE, String(pontos));
    } catch {
      /* ok */
    }
  }

  function avisar(texto) {
    msgEl.textContent = texto;
    msgEl.hidden = false;
    clearTimeout(timerMsg);
    timerMsg = setTimeout(() => (msgEl.hidden = true), 5000);
  }

  function piscar(classe) {
    palco.classList.remove("flash-ok", "flash-erro");
    void palco.offsetWidth; // reinicia a animação
    palco.classList.add(classe);
    clearTimeout(timerFlash);
    timerFlash = setTimeout(() => palco.classList.remove(classe), 500);
  }

  function desenharPalavra() {
    palavraEl.innerHTML = "";
    [...jogo.palavra].forEach((letra, i) => {
      const s = document.createElement("span");
      s.textContent = letra;
      s.className = i < jogo.indice ? "feita" : i === jogo.indice ? "atual" : "";
      palavraEl.appendChild(s);
    });
  }

  function desenharHud(agora) {
    pontosEl.textContent = jogo.pontos;
    seqEl.textContent = jogo.sequencia;
    tempoEl.textContent = Math.ceil(jogo.restante(agora));
    tempoEl.parentElement.classList.toggle("urgente", jogo.restante(agora) <= 5);
    rodadaEl.textContent = `${Math.min(jogo.rodada + 1, jogo.totalRodadas)}/${jogo.totalRodadas}`;
  }

  function mostrarFim() {
    const recorde = lerRecorde();
    const novo = jogo.pontos > recorde;
    if (novo) guardarRecorde(jogo.pontos);
    fimTituloEl.textContent = novo ? "Novo recorde!" : "Fim do desafio";
    fimResumoEl.innerHTML =
      `<b>${jogo.pontos}</b> pontos<br>` +
      `${jogo.acertos} letras certas · ${jogo.erros} erros · ${jogo.puladas} palavras puladas<br>` +
      `Maior sequência: ${jogo.melhorSequencia}<br>` +
      `Recorde: ${Math.max(recorde, jogo.pontos)}`;
    fimEl.hidden = false;
    palavraEl.hidden = true;
  }

  function reagir(ev) {
    if (!ev) return;
    som[ev.tipo]?.();
    if (ev.tipo === "certa" || ev.tipo === "palavra") piscar("flash-ok");
    if (ev.tipo === "errada" || ev.tipo === "tempo") piscar("flash-erro");
    if (ev.tipo === "fim") {
      mostrarFim();
      return;
    }
    desenharPalavra();
  }

  function iniciar() {
    const letras = letrasDisponiveis();
    const palavras = palavrasJogaveis(letras);
    if (palavras.length < 3) {
      const dicas = letrasQueMaisAjudam(letras);
      avisar(
        "Grave mais letras para jogar!" +
          (dicas.length ? ` Sugestão: ${dicas.join(", ")}.` : "")
      );
      return;
    }
    jogo = new Jogo(palavras);
    jogo.iniciar(performance.now());
    ativo = true;
    document.body.classList.add("jogando");
    botao.textContent = "Sair do desafio";
    hud.hidden = false;
    palavraEl.hidden = false;
    fimEl.hidden = true;
    desenharPalavra();
    desenharHud(performance.now());
  }

  function sair() {
    ativo = false;
    document.body.classList.remove("jogando");
    botao.textContent = "Desafio";
    hud.hidden = true;
    palavraEl.hidden = true;
    fimEl.hidden = true;
  }

  botao.addEventListener("click", () => (ativo ? sair() : iniciar()));
  document.getElementById("jogarDeNovo").addEventListener("click", iniciar);
  document.getElementById("jogoSair").addEventListener("click", sair);

  return {
    ativo: () => ativo && jogo && jogo.estado === "jogando",
    aoConfirmar(letra) {
      if (!this.ativo()) return;
      reagir(jogo.confirmar(letra, performance.now()));
    },
    tick() {
      if (!this.ativo()) return;
      const agora = performance.now();
      reagir(jogo.tick(agora));
      desenharHud(agora);
    },
    habilitar(sim) {
      botao.disabled = !sim;
    },
  };
}
