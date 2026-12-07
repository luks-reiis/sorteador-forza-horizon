# Download das imagens dos carros

Como o app baixa as imagens dos carros no aparelho, por que o processo está lento e instável, e o plano para empacotar as imagens em lotes compactados.

## Situação atual

- O repositório [sorteador-forza-horizon-images](https://github.com/luks-reiis/sorteador-forza-horizon-images) tem cerca de 3221 arquivos (`.webp` e `.png`), com cerca de 100 MB no total.
- O app baixa cada arquivo separadamente pelo jsDelivr, no commit exato (`@<sha>`), em [services/carImageSync.ts](/workspaces/sorteador-forza-horizon/services/carImageSync.ts).
- Parâmetros atuais: `CONCURRENCY = 6` downloads em paralelo e `MAX_ROUNDS = 3` rodadas de tentativa.
- Em atualizações, a API de comparação do GitHub lista só os arquivos alterados.

### Por que está lento

- Medido a partir do Codespace (não do celular): média de 0,4 s por arquivo, com pico de 1,75 s, todos com status 200.
- Com 3221 arquivos e 6 em paralelo, o tempo fica perto de 3 a 4 minutos só de requisições, antes de contar a rede do celular.
- O custo está no número de requisições, não no volume. Cada arquivo paga DNS, TLS e latência.

### Por que fica instável

- Cada arquivo é uma requisição independente. Uma queda de rede no meio atinge só os arquivos em andamento, mas com 3221 requisições a chance de alguma falhar é alta.
- Depois de três rodadas, se algum arquivo ainda falhar, o download inteiro é reportado como erro, mesmo que 99% já esteja no aparelho.
- Não há retomada dentro de um arquivo: a `expo-file-system` não faz `Range` e o `downloadFileAsync` começa de novo.

## Proposta: lotes compactados

Empacotar as imagens em poucos arquivos (lotes), baixar esses lotes e descompactar no aparelho.

### O que o empacotamento resolve e o que não resolve

- **Resolve:** o número de requisições cai de 3221 para algumas dezenas. Cada lote pode ser baixado e verificado de forma independente, e uma falha só repete aquele lote.
- **Não resolve sozinho:** o tamanho total. `.webp` e `.png` já são comprimidos, então um zip reduz pouco (estimativa: menos de 5%). Não conte com ganho de espaço.

### Tamanho dos lotes

- O jsDelivr só serve arquivos de até 20 MB. Cada lote precisa ficar abaixo desse limite.
- Sugestão: lotes de cerca de 15 MB, com cerca de 7 a 8 lotes no total.

### Hospedagem

Opção recomendada: manter o repositório de imagens e colocar os lotes nele, servidos pelo jsDelivr no commit exato (`@<sha>`), como hoje.

Alternativa: publicar os lotes como assets de uma GitHub Release. Não tem o limite de 20 MB, mas o download não passa pelo jsDelivr, então o cache e o comportamento de rede mudam.

### Descompactação no aparelho

- A `expo-file-system` não descompacta arquivos. Isso foi conferido no pacote instalado.
- Opção A: biblioteca nativa, como `react-native-zip-archive`. É rápida, mas é código nativo. Exige um APK novo com o build do EAS. Não pode ir só por OTA.
- Opção B: descompactar em JavaScript (JSZip ou fflate). Não exige APK novo, mas é lenta e consome muita memória para 100 MB no Hermes. Precisa ser medida antes de adotar.

Minha recomendação: opção A. O custo é um APK novo, que já estamos planejando para o `2.0.0`.

### Retomada e integridade

- Cada lote tem um SHA-256 registrado em um manifesto junto com o lote. Depois do download, o app confere o hash antes de descompactar.
- Se um lote falhar, só ele é baixado de novo. Os lotes já válidos são mantidos.
- Não é preciso retomar um arquivo pela metade: o lote é pequeno.

### Atualizações

- O manifesto lista os lotes com o SHA-256 de cada um.
- Na atualização, o app compara os hashes e baixa só os lotes que mudaram, por isso a mudança de um carro refaz só um lote, não o conjunto inteiro.
- Esse modelo substitui a comparação por arquivo, que vale só para a versão atual.

## Plano de implementação

1. Script novo (ou extensão de `scripts/bundle-car-images.js`) que gera os lotes e o manifesto a partir de `assets/car-images/`.
2. Publicar os lotes e o manifesto no repositório de imagens, com um commit por atualização.
3. Trocar `downloadCarImages` em `services/carImageSync.ts` para baixar lotes, conferir o hash e descompactar.
4. Manter o CDN por arquivo como fallback (já é o modo `remote`).
5. Medir no celular o tempo total e a taxa de falha antes e depois.

## Decisões em aberto

- Opção de descompactação: nativa (exige APK novo) ou JavaScript (medir antes).
- Hospedagem: repositório de imagens com jsDelivr, ou GitHub Release.
- Tamanho alvo dos lotes (sugestão: 15 MB).
- Direitos de redistribuição das imagens, que continuam pendentes.

## Como validar

- `npx tsc --noEmit` e `npx expo lint` depois de cada mudança no código.
- Teste no celular: primeira instalação com rede boa, com rede instável (ativar e desativar o Wi-Fi no meio) e atualização de um carro.
- Verificar que um lote com hash errado é rejeitado e baixado de novo.
