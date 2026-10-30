// Transforma os 21 pontos "crus" do MediaPipe em um vetor comparável.
//
// Problema: se você afasta a mão da câmera ou move para o canto, todos os
// números mudam, mesmo sendo o MESMO sinal. A solução é normalizar:
//   1) posição: o pulso (ponto 0) vira a origem (0, 0, 0)
//   2) tamanho: dividimos tudo pela distância pulso -> base do dedo médio (ponto 9)
//   3) proporção: x e z vêm em fração da LARGURA da imagem e y em fração da ALTURA,
//      então multiplicamos x e z pelo aspecto (largura/altura) para ficarem na mesma régua
//   4) lado: espelhamos a mão esquerda para o sinal ficar igual nas duas mãos
// Resultado: 21 pontos x 3 coordenadas = 63 números.

export const TAMANHO_VETOR = 63;

export function normalizar(pontos, lado, aspecto) {
  const pulso = pontos[0];
  const base = pontos[9];
  const escala =
    Math.hypot(
      (base.x - pulso.x) * aspecto,
      base.y - pulso.y,
      (base.z - pulso.z) * aspecto
    ) || 1;
  const espelho = lado === "Left" ? -1 : 1;

  const vetor = [];
  for (const p of pontos) {
    vetor.push(
      (espelho * (p.x - pulso.x) * aspecto) / escala,
      (p.y - pulso.y) / escala,
      ((p.z - pulso.z) * aspecto) / escala
    );
  }
  return vetor;
}
