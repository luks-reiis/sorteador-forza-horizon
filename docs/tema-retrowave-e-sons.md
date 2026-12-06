# Tema Retrowave e sons

Plano de visual e áudio do app. Nada disso está implementado ainda, exceto a parte de barras do sistema, marcada abaixo.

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
| Borda | `#FF2E97` com 40% de opacidade | Bordas de cards |

A inspiração é o pôr do sol quente, os rosas e turquesas e a estética Miami. Não usar logos nem elementos de marca.

### Estrutura técnica

- Hoje o tema é claro/escuro em [Colors.ts](../constants/Colors.ts), lido por [useThemeColors.ts](../hooks/useThemeColors.ts).
- Criar um registro de temas (`classic` e `retrowave`) com um contexto.
- Salvar a escolha numa tabela `settings` no SQLite (`expo-sqlite`, já usado no projeto).
- Seletor de tema em [ajustes.tsx](../app/(tabs)/ajustes.tsx).
- Quase todas as cores já passam por `useThemeColors`. Fora dele há só uma cor fixa, em [+not-found.tsx](../app/+not-found.tsx).

### Tipografia

- Fonte display tipo Orbitron ou Audiowide para títulos, carregada com `expo-font`.
- Números continuam em SpaceMono.

### Efeitos visuais

- Grade em perspectiva e sol no fundo, feitos com `react-native-svg` (já instalado).
- Gradiente de pôr do sol: exige `expo-linear-gradient`, que ainda não está instalado.
- Brilho neon: no texto e nas bordas. No Android, sombra colorida quase não aparece, então o efeito usa borda luminosa em vez de glow.

### Regras

- Tema só escuro. Quando o Retrowave estiver selecionado, ignora o modo claro do sistema.
- Verificar contraste de texto e do destaque.
- Verificar desempenho do grid em listas como a do [CarMosaic.tsx](../components/CarMosaic.tsx).

### Etapas

1. Centralizar tokens e contexto de tema.
2. Criar o tema Retrowave e o seletor em Ajustes.
3. Fonte display e grade de fundo.
4. Ajustes de contraste e desempenho.

## Sons e música

O app é silencioso hoje. A proposta é um áudio discreto, com clima de sessão de jogo.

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
- Controle de volume e liga/desliga em Ajustes.

## Gerar o APK

```bash
npx eas-cli@latest build --platform android --profile preview
```

O perfil `preview` está em [eas.json](../eas.json) e gera APK (`buildType: apk`).
