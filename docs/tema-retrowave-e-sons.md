# Tema Retrowave e sons

Plano de visual e áudio do app. Estado atual: barras do sistema e a base do tema Retrowave estão implementados; grade de fundo, fonte display e sons ainda não.

## Barras do sistema (implementado)

O app esconde a faixa de notificações e a barra de navegação do celular enquanto está aberto.

- [_layout.tsx](../app/_layout.tsx): `<StatusBar hidden />` e `<NavigationBar hidden />` no layout raiz.
- Pacote: `expo-navigation-bar` (SDK 58).
- Android: as barras aparecem só ao deslizar a borda e somem sozinhas (`BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`).
- iOS: a barra de status some. A barra de home continua visível, porque o sistema não permite ocultá-la.

## Tema Retrowave (estilo GTA VI)

### Paleta

| Papel | Cor | Uso |
| --- | --- | --- |
| Fundo | `#0D0221` | Fundo das telas |
| Superfície | `#241240` | Cards, header e tab bar |
| Destaque | `#FF2E97` | Rosa neon: botões ativos e bordas em destaque |
| Secundária | `#00F0FF` | Ciano: ícones e links |
| Sol | `#FF6B35` → `#FF2E97` | Gradiente de pôr do sol |
| Texto | `#F5E6FF` | Texto principal |
| Texto secundário | `#B39DDB` | Textos auxiliares |
| Borda | `#7A1A4F` | Bordas de cards |

A inspiração é o pôr do sol quente, os rosas e turquesas e a estética Miami. Não usar logos nem elementos de marca.

Implementado em [Themes.ts](../constants/Themes.ts). Texto escuro (`#0D0221`) sobre o destaque rosa passa melhor no contraste do que texto branco.

### Estrutura técnica

- [Themes.ts](../constants/Themes.ts): registro dos temas `classic-light` (claro), `classic-dark` (escuro) e `retrowave` (sempre escuro). O usuário escolhe em Ajustes; o app não segue mais o tema do sistema.
- [ThemeProvider.tsx](../providers/ThemeProvider.tsx): contexto que guarda a escolha e a salva no SQLite.
- [settingsRepository.ts](../database/settingsRepository.ts): tabela `settings` (chave/valor). Criada com `CREATE TABLE IF NOT EXISTS` em [DatabaseProvider.tsx](../database/DatabaseProvider.tsx), sem subir a versão do schema, para não reexecutar o seed.
- [useThemeColors.ts](../hooks/useThemeColors.ts): é o único ponto que lê a paleta.
- Seletor de tema em [ajustes.tsx](../app/(tabs)/ajustes.tsx).
- Fora do hook há só uma cor fixa, em [+not-found.tsx](../app/+not-found.tsx).

### Tema Retrowave 2 (versão suave)

Opção `retrowave2` em [Themes.ts](../constants/Themes.ts), ao lado do `retrowave` original, que fica intacto como referência. Sempre escuro.

- Fundo `#121215`, superfícies e chips inativos `#1C1C22`, bordas `#2D2D36` de 1px.
- Magenta `#E11D74` só no filtro ativo, nos switches ligados e na aba selecionada. Ícones inativos `#71717A`.
- Botão Sortear com degradê `#E11D74` → `#FF5E3A`, texto branco em negrito, `borderRadius: 14`.
- Sem borda de destaque nem brilho neon nos cards. A miniatura tem respiro interno (`softCards`).
- Badge de classe com cores próprias por classe (`classColors`). Os valores são uma escolha de aparência e precisam ser conferidos com a tabela oficial do Forza.

Os campos extras (`gradient`, `switchOn`, `softCards`, `classColors`) são opcionais em `ThemeColors`. Os outros temas não os definem e seguem como antes.

### Tipografia

- Fonte display tipo Orbitron ou Audiowide para títulos, carregada com `expo-font`.
- Números continuam em SpaceMono.

### Efeitos visuais

- Grade em perspectiva e sol no fundo, feitos com `react-native-svg` (já instalado).
- Gradiente de pôr do sol: exige `expo-linear-gradient`, que ainda não está instalado.
- Brilho neon: no texto e nas bordas. No Android, sombra colorida quase não aparece, então o efeito usa borda luminosa em vez de glow.

### Regras

- O Retrowave é sempre escuro. Os temas são escolhidos pelo usuário em Ajustes, independentemente do modo claro/escuro do sistema.
- Verificar contraste de texto e do destaque.
- Verificar desempenho do grid em listas como a do [CarMosaic.tsx](../components/CarMosaic.tsx).

### Etapas

1. [x] Centralizar tokens e contexto de tema, com persistência.
2. [x] Criar o tema Retrowave e o seletor em Ajustes.
3. [ ] Fonte display e grade de fundo.
4. [ ] Ajustes de contraste e desempenho em aparelho.

## Sons e música

O app é silencioso hoje. A proposta é um áudio discreto, com clima de sessão de jogo.

### Implementado

- Efeitos em [assets/audio/sfx/](../assets/audio/sfx/), tocados por [useSoundEffects.ts](../hooks/useSoundEffects.ts):
  - Clique ao tocar em Sortear (`click.mp3`).
  - Roleta ao começar o sorteio (`roulette.mp3`).
  - Whoosh ao revelar o carro (`whoosh.mp3`).
  - Recompensa ao confirmar o resultado (`reward.mp3`, sfx_reward por MATUSTRM, CC0), acompanhada da revelação do carro em [WinnerReveal.tsx](../components/WinnerReveal.tsx): flash, tremor, holofote com borda na cor da classe, reflexo na lataria, selo de classe e faíscas.
- Trilha em loop [berlin-town-loop.mp3](../assets/audio/berlin-town-loop.mp3), tocada em [ajustes.tsx](../app/(tabs)/ajustes.tsx) pelo [useLoopingMusic.ts](../hooks/useLoopingMusic.ts), desligada por padrão. O início mistura o fim da faixa com o começo (crossfade de 10 s, com `afade` e `amix`), então ao repetir não há corte.
- Créditos dos sons na seção Sobre de Ajustes.

Ligar/desligar efeitos sonoros e vibração fica em Ajustes (ligados por padrão, salvos no banco). Volume da música e dos efeitos tem slider de 0 a 100% (passos de 5%), também salvo no banco e aplicado como multiplicador sobre o volume base de cada som. Os efeitos usam `mixWithOthers` e não pausam Spotify ou outros apps; a música do app mantém `doNotMix`, via [audioSession.ts](../lib/audioSession.ts). Pendente: testar em aparelho Android.

### Licenças

- Efeitos CC0 (sem atribuição obrigatória): clique e roleta.
- CC BY 4.0: recompensa. Exige crédito, presente em Ajustes.
- CC BY-NC 4.0: whoosh. Permitido porque o app é não comercial. Se o app virar comercial, trocar o som.
- Trilha: Berlin Town (kjartan_abel), CC BY 4.0. Exige crédito, presente em Ajustes.

### Efeitos sonoros (ligados por padrão, volume baixo)

- Tique mecânico curto durante o sorteio, sincronizado com a vibração (`expo-haptics`).
- "Whoosh" suave ao revelar o carro.
- Sino ou "ding" curto e quente para o resultado.
- Clique leve ao confirmar uma compra.

### Música de fundo (opcional, desligada por padrão)

- Synthwave ou chillwave lento, entre 80 e 100 BPM, com pads e batida suave.
- Evitar: trap, chiptune e sons de motor em loop, que ficam cafonas rápido.

### Fontes com licença para uso em app

- Freesound: efeitos em CC0 ou CC-BY.
- Pixabay Music: licença própria para uso em apps.
- Free Music Archive: verificar a licença de cada faixa.
- Epidemic Sound: pago, licenciado para apps.

Não usar trilhas de GTA nem sons de Forza: têm direitos autorais.

### Técnica

- `expo-audio` (recomendado pela documentação do SDK 58).
- Respeitar o modo silencioso do iPhone.
- Volume da música e dos efeitos, e liga/desliga, em Ajustes.

## Gerar o APK

```bash
npx eas-cli@latest build --platform android --profile preview
```

O perfil `preview` está em [eas.json](../eas.json) e gera APK (`buildType: apk`).
