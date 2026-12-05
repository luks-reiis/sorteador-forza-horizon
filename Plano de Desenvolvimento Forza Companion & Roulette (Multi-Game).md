# 🏁 Forza Companion & Car Roulette — Plano de Arquitetura (Multi-Game)

## 1. Visão Geral do Projeto
Aplicativo mobile **Offline-First** em **React Native + Expo (APK via EAS)** que funciona como um **Gerenciador de Garagem, Lista de Compras e Roleta de Sorteio** para toda a franquia Forza (FH1, FH2, FH3, FH4, FH5 e Forza Motorsport).

### Arquitetura Híbrida (Zero Backend)
* **Dados Base Offline:** Snapshots estruturados em JSON de todos os jogos empacotados no app (funcionamento instantâneo sem internet).
* **Cache Inteligente de Imagens (`expo-image`):** As fotos são carregadas via URLs da CDN oficial da Wiki na primeira visualização e armazenadas permanentemente no disco do aparelho, mantendo o `.apk` leve (< 35 MB) e garantindo acesso offline posterior.
* **Consulta Externa Segura (Sem Backend):** Para buscar informações adicionais (como formas de obtenção, preço no Autoshow ou atualizações de jogos ativos como FH5), o app consulta diretamente a **API pública oficial do MediaWiki** (`forza.fandom.com/api.php`) em formato JSON, sem necessidade de scraping de HTML bruto no dispositivo.

---

## 2. Stack Tecnológica
* **Pipeline Inicial (PC - Execução Única):** Node.js (`axios`, `cheerio`) para gerar os JSONs iniciais de cada jogo.
* **Framework Mobile:** React Native + Expo (SDK 52+ com TypeScript) + Expo Router.
* **Banco de Dados Local:** `expo-sqlite` (essencial para lidar com ~3.500+ carros somando todos os jogos, permitindo filtros rápidos, estatísticas de progresso e busca instantânea).
* **Imagens e Cache:** `expo-image` (com política `cachePolicy="disk"`).
* **UI & Feedback:** `lucide-react-native`, `react-native-reanimated`, `expo-haptics`.

---

## 3. Jogos Suportados (Seletor Global)
O usuário pode alternar o jogo ativo a qualquer momento no topo do app:
1. **Forza Horizon 5** *(Jogo ativo — suporta sincronização via API Wiki)*
2. **Forza Horizon 4** *(Snapshot definitivo)*
3. **Forza Horizon 3** *(Snapshot definitivo)*
4. **Forza Horizon 2** *(Snapshot definitivo)*
5. **Forza Horizon 1** *(Snapshot definitivo)*
6. **Forza Motorsport (2023)** *(Jogo ativo — suporta sincronização via API Wiki)*

---

## 4. Modelagem de Dados (`expo-sqlite`)

Cada veículo terá a seguinte estrutura unificada:

```typescript
export interface ForzaCar {
  id: string;              // Ex: "fh4-2018-porsche-911-gt2-rs"
  gameId: 'fh1' | 'fh2' | 'fh3' | 'fh4' | 'fh5' | 'fm8';
  year: number;
  make: string;
  model: string;
  fullName: string;
  pi: number;              // Performance Index (ex: 958)
  carClass: 'D' | 'C' | 'B' | 'A' | 'S1' | 'S2' | 'X' | 'R' | 'P' | 'E';
  rarity: string;          // Common, Rare, Epic, Legendary, Forza Edition
  price: number | null;    // Valor em Créditos (CR)
  acquisition: string;     // Autoshow, Wheelspin, Barn Find, Festival Playlist, DLC
  imageUrl: string;        // URL direta da CDN (Fandom Static)
  
  // Estados gerenciados localmente pelo usuário no SQLite:
  isOwned: boolean;        // Tenho na garagem
  isWishlist: boolean;     // Quero comprar / Foco atual
  isFavorite: boolean;     // Favorito para sorteios rápidos
  timesRolled: number;     // Contador de vezes sorteado
}
```

---

## 5. Estrutura de Pastas do Projeto

```text
forza-companion/
├── scripts/
│   └── fetch-games-data.js    # Gera os JSONs iniciais usando a API do MediaWiki
├── assets/
│   └── data/
│       ├── fh1.json
│       ├── fh2.json
│       ├── fh3.json
│       ├── fh4.json
│       ├── fh5.json
│       └── fm8.json
├── database/
│   ├── schema.ts              # Criação das tabelas SQLite e índices
│   ├── seed.ts                # Popula o SQLite na primeira abertura do app
│   └── carRepository.ts       # Queries otimizadas (filtros, stats, updates)
├── services/
│   └── wikiApiService.ts      # Consulta segura à API oficial do MediaWiki
├── components/
│   ├── GameSelectorModal.tsx  # Troca rápida entre FH1..FH5 / FM
│   ├── CarCard.tsx            # Card detalhado com preço, classe e ações
│   ├── CarDetailModal.tsx     # Modal com consulta extra na Wiki (online opcional)
│   └── FilterSheet.tsx        # Filtros avançados para Roleta e Garagem
├── app/
│   ├── (tabs)/
│   │   ├── index.tsx          # 🎰 Roleta de Sorteio (com filtros inteligentes)
│   │   ├── garage.tsx         # 🚘 Minha Garagem & Catálogo Completo
│   │   ├── wishlist.tsx       # 🛒 Lista de Compras (Carros que faltam + Custo total)
│   │   └── stats.tsx          # 📊 Progresso de coleção por jogo e marca
│   └── _layout.tsx
└── eas.json
```

---

## 6. Módulos e Funcionalidades Principais

### 6.1. Módulo de Consulta Externa Segura (`wikiApiService.ts`)
Para evitar bloqueios e garantir estabilidade sem backend:
* Utiliza exclusivamente endpoints JSON oficiais da API MediaWiki (`https://forza.fandom.com/api.php?action=parse&format=json&origin=*&page=...`) com `User-Agent` identificado e *rate limiting* (máximo 1 requisição por segundo).
* **Uso no App:**
  1. **Botão "Verificar Novos Carros" (FH5/FM):** Compara a lista da API com o banco SQLite local e insere apenas os carros inéditos sem apagar o progresso do usuário.
  2. **Detalhes Sob Demanda:** Ao abrir um carro específico com internet ativa, busca curiosidades, motorização ou dicas de como desbloquear e salva no banco local.

### 6.2. Roleta de Sorteio Avançada (`index.tsx`)
* **Pool Dinâmico:** O usuário escolhe sortear entre:
  * *Apenas carros que eu tenho na garagem* (ideal para escolher o próximo carro para dirigir).
  * *Apenas carros que NÃO tenho* (ideal para decidir qual carro comprar agora).
  * *Todos os carros do jogo*.
* **Filtros Combinados:** Classe (`D` até `X`), Marca, Faixa de Preço (ex: "carros até 100.000 CR") e Raridade.
* **Animação e Haptics:** Roleta visual fluida com `Reanimated` e vibração tátil no resultado.

### 6.3. Gerenciador de Garagem e Lista de Compras (`garage.tsx` & `wishlist.tsx`)
* **Checklist Rápido:** Botão direto na lista para marcar **"Na Garagem"** ou **"Lista de Desejos (Comprar)"**.
* **Calculadora de Compras (`wishlist.tsx`):**
  * Exibe todos os carros marcados para compra ou filtrados como "Não Possuídos" (ex: *apenas carros de Autoshow que ainda faltam*).
  * Soma automaticamente o **valor total em Créditos (CR)** necessário para comprar todos os carros da lista.
* **Backup Local (Exportar/Importar):** Como o app é offline, incluir um botão para exportar o progresso da garagem em um arquivo `.json` (via `expo-sharing`) para você nunca perder sua coleção se trocar de celular.

---

## 7. Roteiro de Execução (Prompts para o Copilot)

1. **Setup Inicial:** Criar projeto Expo com TypeScript e instalar `expo-sqlite`, `expo-image`, `expo-haptics`, `expo-sharing`, `expo-file-system`, `lucide-react-native` e `react-native-reanimated`.
2. **Script de Coleta (`scripts/fetch-games-data.js`):** Criar script Node.js que consulta a API do MediaWiki para cada jogo (`Forza_Horizon_4/Cars`, `Forza_Horizon_5/Cars`, etc.) e gera os arquivos JSON limpos em `assets/data/`.
3. **Camada SQLite (`database/`):** Implementar o `seed.ts` (que importa os JSONs para o SQLite na primeira abertura com barra de progresso) e o `carRepository.ts`.
4. **Telas Principais:** Construir a navegação por abas (`Roleta`, `Catálogo/Garagem`, `Comprar`, `Progresso`) conectadas ao seletor global de jogo.
5. **Sincronização Opcional:** Implementar o `wikiApiService.ts` com tratamento de erro offline gracioso.
6. **Build APK:** Configurar `eas.json` com `"buildType": "apk"` e rodar `npx eas-cli build -p android --profile preview`.