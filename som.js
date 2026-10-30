// Sons curtinhos gerados no navegador (sem arquivos de áudio).
let audio = null;

function bip(frequencia, duracao, inicio = 0, tipo = "sine") {
  try {
    audio = audio || new AudioContext();
    const osc = audio.createOscillator();
    const ganho = audio.createGain();
    osc.type = tipo;
    osc.frequency.value = frequencia;
    const t0 = audio.currentTime + inicio;
    ganho.gain.setValueAtTime(0.15, t0);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t0 + duracao);
    osc.connect(ganho).connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + duracao);
  } catch {
    /* sem áudio: tudo bem */
  }
}

export const som = {
  certa: () => bip(660, 0.12),
  palavra: () => {
    bip(523, 0.12);
    bip(659, 0.12, 0.12);
    bip(784, 0.2, 0.24);
  },
  errada: () => bip(180, 0.25, 0, "square"),
  tempo: () => bip(250, 0.3, 0, "triangle"),
  fim: () => {
    bip(784, 0.15);
    bip(988, 0.3, 0.15);
  },
};
