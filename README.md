# FH-Sorteio (Forza Companion)

App Android (e web de teste) para quem joga a franquia Forza. Ele reúne uma garagem com mais de 3.000 carros de FH1 a FH6, sorteia o próximo carro com roleta animada e guarda sua lista de compras e seu progresso. Tudo funciona offline.

> Projeto não oficial. Não tem vínculo com Microsoft, Turn 10 ou Playground Games. Nomes de carros, marcas e imagens pertencem aos seus donos.

## Telas

<p align="center">
  <img src="docs/imagens/demo.gif" alt="Demonstração do sorteio" width="260">
</p>

<p align="center">
  <img src="docs/imagens/tela_sorteio.jpeg" alt="Sorteio" width="160">
  <img src="docs/imagens/tela_garage.jpeg" alt="Garagem" width="160">
  <img src="docs/imagens/tela_shop.jpeg" alt="Compras" width="160">
  <img src="docs/imagens/tela_progress.jpeg" alt="Progresso" width="160">
  <img src="docs/imagens/tela_config.jpeg" alt="Ajustes" width="160">
</p>

## Funcionalidades

- **Sorteio:** escolha o jogo, a classe, a marca e o filtro (todos, só os que você tem ou só os que faltam). A roleta gira e revela o carro, com efeito de recompensa.
- **Garagem:** lista de todos os carros, com busca, detalhes e marcações de *possuo*, *lista de desejos* e *favorito*.
- **Compras:** a lista de carros que você quer comprar.
- **Progresso:** quantos carros você já tem em cada jogo.
- **Fotos próprias:** envie a sua foto para qualquer carro. Ela tem prioridade sobre a imagem que vem com o app.
- **Ajustes:** tema (Clássico claro, Clássico escuro, Retrowave ou Retrowave 2), som, vibração e créditos das músicas e efeitos.
- **Tema Retrowave:** visual neon com brilho, trilha sonora em loop e efeitos sonoros. A barra de status e a barra de navegação do Android somem enquanto o app está aberto.

## Tecnologia

- [Expo](https://expo.dev) SDK 58 com React Native e TypeScript
- [Expo Router](https://docs.expo.dev/router/introduction/) para navegação
- `expo-sqlite` para o banco local (no navegador, usa OPFS, então só funciona em uma aba por vez)
- `expo-audio`, `expo-haptics`, `expo-image` e `expo-image-picker`

## Como rodar

Requisitos: Node.js 22 e npm.

```bash
npm ci
npx expo start            # abre o servidor de desenvolvimento
npx expo start --web      # teste no navegador
```

Lint e tipos:

```bash
npx expo lint
npx tsc --noEmit
```

## Gerar o APK

O build roda no [EAS Build](https://docs.expo.dev/build/introduction/):

```bash
npx eas-cli@latest build --platform android --profile preview
```

## Releases automáticas

Um push em `main` com `[minor]` ou `[major]` no título do commit cria uma tag, compila o APK no EAS e publica uma release no GitHub com o APK e as mudanças. Commits sem esse marcador não geram release. Detalhes, secrets necessários e testes em [docs/release-automatica.md](docs/release-automatica.md).

## Dados e créditos

- Os dados dos carros vêm de arquivos JSON empacotados em `assets/data/`, um por jogo.
- As imagens dos carros vêm de `assets/car-images/`.
- A trilha sonora e os efeitos têm licenças Creative Commons (CC0 e CC BY). Os créditos completos estão na tela Ajustes e em [docs/tema-retrowave-e-sons.md](docs/tema-retrowave-e-sons.md).

## Documentação

- [docs/tema-retrowave-e-sons.md](docs/tema-retrowave-e-sons.md): visual, temas e sons.
- [docs/release-automatica.md](docs/release-automatica.md): pipeline de release.
- [AGENTS.md](AGENTS.md): orientações para agentes de código neste repositório.
