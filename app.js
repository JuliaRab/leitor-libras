// Etapa 2: gravar exemplos de cada letra para treinar o reconhecimento depois.
import {
  HandLandmarker,
  FilesetResolver,
  DrawingUtils,
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
import { normalizar } from "./landmarks.js";
import * as dataset from "./dataset.js";
import * as classificador from "./classifier.js";
import { Frase, Segurador } from "./frase.js";
import { criarJogoUI } from "./jogo-ui.js";

const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const botao = document.getElementById("botao");
const statusEl = document.getElementById("status");
const contagemEl = document.getElementById("contagem");

const lettersEl = document.getElementById("letras");
const gravarBtn = document.getElementById("gravar");
const limparLetraBtn = document.getElementById("limparLetra");
const resumoEl = document.getElementById("resumo");

// Letras do alfabeto manual que NÃO têm movimento. As com movimento (H, J, X, Z, Ç)
// ficam para uma fase 2, porque uma foto da mão não basta para reconhecê-las.
const LETRAS_ESTATICAS = "A B C D E F G I L M N O P Q R S T U V W Y".split(" ");
const LETRAS_COM_MOVIMENTO = "H J X Z Ç".split(" ");

const AMOSTRAS_POR_GRAVACAO = 40;
const SEGUNDOS_CONTAGEM = 3;

let detector = null;
let ultimoTempoVideo = -1;
let rotuloAtual = null;
let gravacao = null; // { fase: "contagem" | "captura", inicio, amostras, frame }
let rotulos = [...LETRAS_ESTATICAS];
let cameraLigada = false;

const leituraEl = document.getElementById("leitura");
const leituraLetraEl = document.getElementById("leituraLetra");
const leituraConfEl = document.getElementById("leituraConf");
const estabilizador = new classificador.Estabilizador();

/* ---------------- Frase ---------------- */

const frase = new Frase();
const segurador = new Segurador(1000); // 1 segundo segurando = confirma a letra
const fraseTextoEl = document.getElementById("fraseTexto");
const leituraBarraEl = document.getElementById("leituraBarra");
const MAX_CARACTERES_VISIVEIS = 22; // só o final da frase cabe na barra

function mostrarFrase() {
  fraseTextoEl.textContent = frase.texto.slice(-MAX_CARACTERES_VISIVEIS);
}

function mudarFrase(rotulo) {
  frase.aplicar(rotulo);
  mostrarFrase();
}

document.getElementById("fEspaco").addEventListener("click", () => mudarFrase("ESPAÇO"));
document.getElementById("fApagar").addEventListener("click", () => mudarFrase("APAGAR"));
document.getElementById("fLimpar").addEventListener("click", () => {
  frase.limpar();
  mostrarFrase();
});
document.getElementById("fFalar").addEventListener("click", () => {
  if (!frase.texto.trim() || !("speechSynthesis" in window)) return;
  const fala = new SpeechSynthesisUtterance(frase.texto.trim().toLowerCase());
  fala.lang = "pt-BR";
  speechSynthesis.cancel();
  speechSynthesis.speak(fala);
});

// Letras com exemplos suficientes para entrar nos desafios
const jogoUI = criarJogoUI({
  letrasDisponiveis: () =>
    new Set(
      Object.entries(dataset.todos())
        .filter(([, lista]) => lista.length >= 20)
        .map(([rotulo]) => rotulo)
    ),
});

let timerConfirmou = null;
function piscarConfirmacao() {
  leituraEl.classList.add("confirmou");
  clearTimeout(timerConfirmou);
  timerConfirmou = setTimeout(() => leituraEl.classList.remove("confirmou"), 400);
}

// Reaprende com os exemplos atuais (rápido: não há treino demorado)
function reconstruir() {
  classificador.construir(dataset.todos());
  estabilizador.limpar();
}

function mostrarLeitura(resultado) {
  if (!resultado) {
    leituraEl.hidden = true;
    return;
  }
  leituraEl.hidden = false;
  leituraEl.classList.toggle("incerta", resultado.rotulo === "?");
  leituraLetraEl.textContent = resultado.rotulo;
  leituraConfEl.textContent =
    resultado.rotulo === "?" ? "não conheço" : Math.round(resultado.confianca * 100) + "%";
}

/* ---------------- Painel de treino ---------------- */

function desenharLetras() {
  lettersEl.innerHTML = "";
  const todos = [...rotulos, ...LETRAS_COM_MOVIMENTO];
  for (const r of todos) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "letra";
    const comMovimento = LETRAS_COM_MOVIMENTO.includes(r);
    b.disabled = comMovimento;
    if (comMovimento) b.title = "Tem movimento: fica para a fase 2";
    if (r === rotuloAtual) b.classList.add("ativa");
    const n = dataset.contar(r);
    b.innerHTML = `<span>${r}</span><small>${comMovimento ? "—" : n}</small>`;
    if (n >= AMOSTRAS_POR_GRAVACAO * 3) b.classList.add("completa");
    b.addEventListener("click", () => {
      rotuloAtual = r;
      desenharLetras();
      atualizarBotoes();
    });
    lettersEl.appendChild(b);
  }
  resumoEl.textContent = `${dataset.total()} exemplos guardados no total.`;
}

function atualizarBotoes() {
  gravarBtn.disabled = !(cameraLigada && rotuloAtual && !gravacao);
  limparLetraBtn.disabled = !(rotuloAtual && dataset.contar(rotuloAtual) > 0);
  gravarBtn.textContent = rotuloAtual ? `Gravar “${rotuloAtual}”` : "Gravar";
}

function iniciarGravacao() {
  gravacao = { fase: "contagem", inicio: performance.now(), amostras: [], frame: 0 };
  atualizarBotoes();
}

function finalizarGravacao(salvar) {
  if (salvar && gravacao.amostras.length) {
    dataset.adicionar(rotuloAtual, gravacao.amostras);
    reconstruir();
  }
  gravacao = null;
  contagemEl.hidden = true;
  desenharLetras();
  atualizarBotoes();
}

// Chamado a cada frame com a mão (se houver) já normalizada
function processarGravacao(vetor) {
  if (!gravacao) return;
  const agora = performance.now();

  if (gravacao.fase === "contagem") {
    const restante = SEGUNDOS_CONTAGEM - (agora - gravacao.inicio) / 1000;
    contagemEl.hidden = false;
    if (restante > 0) {
      contagemEl.textContent = `Faça o “${rotuloAtual}”… ${Math.ceil(restante)}`;
      return;
    }
    gravacao.fase = "captura";
  }

  contagemEl.hidden = false;
  contagemEl.textContent = `Gravando “${rotuloAtual}” ${gravacao.amostras.length}/${AMOSTRAS_POR_GRAVACAO}`;

  // sem mão na tela, não guarda nada; pega 1 a cada 2 frames para variar mais
  gravacao.frame++;
  if (vetor && gravacao.frame % 2 === 0) gravacao.amostras.push(vetor);

  if (gravacao.amostras.length >= AMOSTRAS_POR_GRAVACAO) finalizarGravacao(true);
}

gravarBtn.addEventListener("click", iniciarGravacao);

limparLetraBtn.addEventListener("click", () => {
  if (confirm(`Apagar todos os exemplos de “${rotuloAtual}”?`)) {
    dataset.limpar(rotuloAtual);
    reconstruir();
    desenharLetras();
    atualizarBotoes();
  }
});

document.getElementById("addRotulo").addEventListener("click", () => {
  const campo = document.getElementById("rotuloNovo");
  const nome = campo.value.trim().toUpperCase();
  if (nome && !rotulos.includes(nome) && !LETRAS_COM_MOVIMENTO.includes(nome)) {
    rotulos.push(nome);
    rotuloAtual = nome;
  }
  campo.value = "";
  desenharLetras();
  atualizarBotoes();
});

document.getElementById("exportar").addEventListener("click", () => {
  const blob = new Blob([dataset.exportarJSON()], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "libras-dataset.json";
  link.click();
  URL.revokeObjectURL(link.href);
});

const arquivoInput = document.getElementById("arquivo");
document.getElementById("importar").addEventListener("click", () => arquivoInput.click());
arquivoInput.addEventListener("change", async () => {
  const arq = arquivoInput.files[0];
  if (!arq) return;
  try {
    dataset.importarJSON(await arq.text());
    sincronizarRotulos();
    reconstruir();
    desenharLetras();
  } catch (e) {
    alert("Arquivo inválido: " + e.message);
  }
  arquivoInput.value = "";
});

// Se o dataset tem sinais personalizados (ex: ESPAÇO), eles aparecem no painel
function sincronizarRotulos() {
  for (const r of Object.keys(dataset.carregar())) {
    if (!rotulos.includes(r) && !LETRAS_COM_MOVIMENTO.includes(r)) rotulos.push(r);
  }
}

/* ---------------- MediaPipe + câmera ---------------- */

async function carregarModelo() {
  const arquivos = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );
  detector = await HandLandmarker.createFromOptions(arquivos, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
    },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
  });
}

async function ligarCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 960, height: 720, facingMode: "user" },
  });
  video.srcObject = stream;
  await new Promise((ok) => (video.onloadedmetadata = ok));
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
}

function loop() {
  if (video.currentTime !== ultimoTempoVideo) {
    ultimoTempoVideo = video.currentTime;
    const resultado = detector.detectForVideo(video, performance.now());

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const desenho = new DrawingUtils(ctx);

    for (const pontos of resultado.landmarks) {
      desenho.drawConnectors(pontos, HandLandmarker.HAND_CONNECTIONS, {
        color: "#d8c7a8",
        lineWidth: 3,
      });
      desenho.drawLandmarks(pontos, { color: "#6e1f2f", fillColor: "#f3ead9", radius: 4 });
    }

    const n = resultado.landmarks.length;
    if (!gravacao) {
      statusEl.textContent =
        n === 0 ? "Mostre as mãos..." : n === 1 ? "1 mão detectada" : "2 mãos detectadas";
    } else {
      statusEl.textContent = n === 0 ? "Não vejo a mão!" : "Mão ok";
    }

    // Para gravar, usamos só a primeira mão (o alfabeto manual é de uma mão)
    let vetor = null;
    if (n > 0) {
      const lado = resultado.handedness[0][0].categoryName; // "Left" ou "Right"
      vetor = normalizar(resultado.landmarks[0], lado, canvas.width / canvas.height);
    }
    processarGravacao(vetor);

    // Reconhecimento: só quando não estamos gravando
    if (gravacao) {
      mostrarLeitura(null);
      segurador.atualizar(null, performance.now());
    } else {
      const previsao = vetor ? classificador.prever(vetor) : null;
      const estavel = estabilizador.adicionar(previsao);
      mostrarLeitura(estavel);

      const { progresso, confirmou } = segurador.atualizar(
        estavel ? estavel.rotulo : null,
        performance.now()
      );
      leituraBarraEl.style.width = progresso * 100 + "%";
      if (confirmou) {
        // no desafio a letra vai para o jogo; no modo livre, para a frase
        if (jogoUI.ativo()) jogoUI.aoConfirmar(estavel.rotulo);
        else mudarFrase(estavel.rotulo);
        piscarConfirmacao();
      }
    }
  }
  jogoUI.tick(); // o relógio do desafio corre mesmo sem frame novo
  requestAnimationFrame(loop);
}

botao.addEventListener("click", async () => {
  botao.disabled = true;
  try {
    statusEl.textContent = "Carregando modelo...";
    await carregarModelo();
    statusEl.textContent = "Abrindo câmera...";
    await ligarCamera();
    botao.hidden = true;
    cameraLigada = true;
    jogoUI.habilitar(true);
    atualizarBotoes();
    loop();
  } catch (erro) {
    console.error(erro);
    statusEl.textContent = "Erro: " + (erro.message || erro);
    botao.disabled = false;
  }
});

mostrarFrase();
sincronizarRotulos();
reconstruir();
desenharLetras();
atualizarBotoes();
