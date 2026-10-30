# Leitor de Libras

Um leitor do **alfabeto manual de Libras** que roda **direto no navegador**: você faz o sinal com a mão na frente da webcam, o programa reconhece a letra, e você vai **soletrando palavras e frases**. Tem também um **desafio gamificado** com tempo, pontos e sequência de acertos.

> Projeto de portfólio. Inspirado no [molde de detecção de mãos da Pamella](https://github.com/Portifolio-Pamella/Projeto_deteccao_maos-) (Python + MediaPipe + OpenCV), mas reconstruído do zero para a web e com reconhecimento por **exemplos gravados por você**, em vez de regras fixas.

---

## O que ele faz

| Recurso | Descrição |
|---|---|
| **Detecção de mãos** | Até 2 mãos, 21 pontos por mão, em tempo real (MediaPipe Hand Landmarker). |
| **Modo treino** | Você grava seus próprios exemplos de cada letra (40 por gravação). |
| **Reconhecimento** | k-vizinhos (k-NN): compara a sua mão com os exemplos gravados e a letra mais parecida vence. Mostra a confiança em %. |
| **Montar frases** | Segure o sinal por 1 segundo para confirmar a letra. Botões de espaço, apagar, limpar e **falar** (lê a frase em voz alta em português). |
| **Desafio** | 5 palavras para soletrar, com tempo, pontos, bônus de sequência, sons e recorde. |

**Privacidade:** tudo acontece no seu navegador. O vídeo da câmera **não é enviado para nenhum servidor**, e os exemplos gravados ficam só no seu computador (`localStorage`).

---

## Como rodar

Precisa de **Python** (só para abrir um servidor local) e de **internet** (o modelo e a biblioteca do MediaPipe são baixados na hora).

```bash
cd leitor-libras
python -m http.server 5200
```

Abra **http://localhost:5200** no Chrome e permita a câmera.

> Por que não dá para só dar dois cliques no `index.html`? O navegador só libera a câmera em `localhost` ou `https`, e os módulos JavaScript também exigem um servidor.

### Primeiro uso

1. Clique em **Ligar câmera**.
2. No **Modo treino**, escolha uma letra, clique em **Gravar** e faça o sinal em 3 segundos. Mexa a mão de leve (inclinar, aproximar, afastar) enquanto ele grava 40 exemplos.
3. Repita umas 3 vezes por letra, em momentos diferentes. O contador fica verde ao chegar em 120.
4. Com pelo menos 2 letras gravadas, a letra reconhecida aparece no canto da câmera.
5. Para espaço e apagar por gesto, crie os sinais **ESPAÇO** e **APAGAR** no campo "Sinal novo" e grave cada um.
6. Clique em **Desafio** para jogar (só entram palavras cujas letras você já gravou).

Use **Exportar** para guardar seus exemplos em um arquivo JSON e **Importar** para trazê-los de volta.

---

## Como funciona por dentro

```
Webcam ──► MediaPipe ──► 21 pontos ──► normalizar ──► 63 números ──► k-NN ──► letra
                                                                             │
                                                       segurar 1s ◄──────────┘
                                                            │
                                               frase  ou  desafio
```

1. **MediaPipe Hand Landmarker** devolve 21 pontos (x, y, z) para cada mão detectada.
2. **Normalização** (`landmarks.js`): para o mesmo sinal dar os mesmos números, o pulso vira a origem, o tamanho da mão é padronizado, a proporção da imagem é corrigida e a mão esquerda é espelhada. Resultado: 21 pontos × 3 coordenadas = **63 números**.
3. **k-NN** (`classifier.js`): procura os 5 exemplos gravados mais próximos e eles votam (o mais perto pesa mais). Se a mão estiver longe demais de tudo que foi gravado, responde **"?"** em vez de chutar. Um estabilizador só troca a letra quando a maioria dos últimos 8 frames concorda, para ela não piscar.
4. **Segurar para confirmar** (`frase.js`): o mesmo sinal por 1 segundo confirma a letra, uma vez só. Para repetir a mesma letra, abaixe a mão um instante.
5. **Desafio** (`game.js`): regras separadas da tela, fáceis de testar e de ajustar.

### Estrutura de arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` / `style.css` | Página e visual (paleta Carvão, Creme, Bege e Vinho). |
| `app.js` | Câmera, MediaPipe, loop principal e modo treino. |
| `landmarks.js` | Normalização dos 21 pontos. |
| `dataset.js` | Guarda, exporta e importa os exemplos. |
| `classifier.js` | Reconhecimento (k-NN) e estabilizador. |
| `frase.js` | Montagem da frase e "segurar para confirmar". |
| `game.js` | Regras do desafio (palavras, pontos, tempo). |
| `jogo-ui.js` | Tela do desafio. |
| `som.js` | Sons gerados no navegador (sem arquivos de áudio). |

### Pontuação do desafio

| Evento | Pontos |
|---|---|
| Letra certa | +10, mais um bônus de +2 por acerto seguido (até 5 seguidos) |
| Palavra completa | +20, mais 1 ponto por segundo que sobrou |
| Letra errada | −5 e a sequência zera |
| Tempo esgotado | palavra pulada e a sequência zera |

O tempo de cada palavra é 8 s + 4 s por letra. Os valores ficam no começo do `game.js`.

---

## Decisões de projeto

- **k-NN em vez de rede neural.** Com poucos exemplos por letra, k-NN funciona bem, não precisa de etapa de treino (gravou, já funciona) e é fácil de explicar.
- **Gravar os próprios exemplos em vez de regras fixas.** Regras do tipo "dedo levantado" não distinguem letras parecidas (como M e N). Exemplos gravados por cada pessoa também se adaptam ao jeito da mão dela.
- **Rodar no navegador.** Quem abre o site testa na hora, sem instalar nada, e o vídeo nunca sai do computador.
- **Sem bibliotecas além do MediaPipe.** HTML, CSS e JavaScript puros.

---

## Limitações (sem enrolação)

- **Só letras sem movimento.** H, J, X, Z e Ç exigem movimento, e uma imagem da mão parada não basta. Ficam para uma segunda fase (reconhecer sequências de frames).
- **Não é um tradutor de Libras.** Reconhece o alfabeto manual (soletrar), não os sinais das palavras, que usam expressão facial, movimento e as duas mãos.
- **Depende dos seus exemplos.** Quanto melhor e mais variada a gravação, melhor o resultado. Iluminação ruim ou fundo bagunçado atrapalham a detecção.
- **Pode variar entre pessoas.** O reconhecimento aprende com a mão de quem gravou.
- **Precisa de internet** para baixar o MediaPipe e o modelo.

## Próximos passos

- Letras com movimento (H, J, X, Z, Ç) usando sequências de frames.
- Sinais de palavras comuns (oi, obrigada, por favor).
- Modo de duas mãos.
- Níveis de dificuldade e ranking.
- Funcionar offline (guardar o modelo localmente).

---

## Tecnologias

JavaScript (ES modules), HTML, CSS, [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker), Web Audio, Web Speech.

## Créditos

Ideia inspirada no projeto de detecção de mãos de [Portifolio-Pamella](https://github.com/Portifolio-Pamella/Projeto_deteccao_maos-). Desenvolvido por Julia Rabello com ajuda do Claude (Anthropic).

## Licença

[MIT](LICENSE)
