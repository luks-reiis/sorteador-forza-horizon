# Release automática do APK (GitHub Actions + EAS)

Cada push em `main` gera uma nova versão: incrementa o número, cria a tag, compila o APK no EAS e publica uma release no GitHub com o APK e as mudanças.

Arquivos envolvidos:
- [release.yml](../.github/workflows/release.yml): o workflow.
- [bump-version.mjs](../scripts/bump-version.mjs): calcula a nova versão e grava em `app.json` e `package.json`.
- [eas.json](../eas.json): perfil `preview` com `autoIncrement`, que faz o `versionCode` do APK subir a cada build.

## Fluxo

1. Você dá push em `main`.
2. O job valida se o secret `EXPO_TOKEN_FH_SORTEIO` existe. Se não existir, para aqui sem criar nada.
3. `bump-version.mjs` lê a mensagem do último commit:
   - sem marcador: não faz nada, o workflow termina sem release (commits comuns não geram APK);
   - `[minor]`: minor (`1.0.1` → `1.1.0`);
   - `[major]`: major (`1.1.0` → `2.0.0`).
4. O workflow faz commit `chore(release): vX.Y.Z [skip ci]` com `app.json` e `package.json`, cria a tag `vX.Y.Z` e envia ambos para `main`.
5. `eas build --platform android --profile preview --wait` compila o APK na nuvem. A versão (`versionName`) vem de `app.json`, e o `versionCode` vem do `autoIncrement` no EAS.
6. O APK é baixado do link do build.
7. É criada a release `vX.Y.Z` no GitHub com o APK e as notas. As notas listam os commits desde a tag anterior, sem o commit de release.

O commit de release tem `[skip ci]`, então o próprio push dele não dispara o workflow de novo.

## Configuração única

1. **Token do Expo:** entre em [expo.dev/settings/access-tokens](https://expo.dev/settings/access-tokens) (menu da conta → Access tokens) e clique em criar token. O valor aparece uma única vez, copie na hora. Você pode criar um token pessoal; para algo mais isolado, use um robot user da conta. Veja [Programmatic access](https://docs.expo.dev/accounts/programmatic-access/).
2. **Secret no GitHub:** no repositório, Settings → Secrets and variables → Actions → New repository secret, nome `EXPO_TOKEN_FH_SORTEIO`, com o token. Essa secret precisa estar em **Actions**, não em Codespaces, porque o workflow roda no GitHub Actions. Não cole o token em arquivos do projeto.
3. **Branch protection:** se `main` tiver proteção que exija pull request ou bloqueie pushes, o workflow não consegue enviar o commit e a tag. Em Settings → Branches, libere o push para o `github-actions[bot]` ou desative a proteção para esse caso.
4. **Permissões do Actions:** Settings → Actions → General → Workflow permissions → "Read and write permissions". O workflow também declara `contents: write`.

## Como escrever o commit para versionar

Você não precisa mexer em `app.json`. Só commits com `[minor]` ou `[major]` **no título** (primeira linha da mensagem) geram release. O corpo da mensagem não é verificado, então pode citar os marcadores sem disparar nada. Sem marcador, o push vai para `main` normalmente e nenhum APK é gerado:

```
Ajusta filtro de marca              → sem release
Adiciona tema Retrowave [minor]     → release minor
Reescreve banco de dados [major]    → release major
```

As linhas do commit viram a descrição da release, então prefira mensagens curtas e claras, uma por mudança.

## Testar localmente antes do push

Calcular a próxima versão sem publicar nada (o último commit precisa ter `[minor]` ou `[major]`, senão o script não altera nada):

```bash
node scripts/bump-version.mjs     # imprime a nova versão e altera app.json/package.json
git checkout -- app.json package.json   # desfaz a alteração de teste
```

Compilar manualmente, como antes:

```bash
npx eas-cli@latest build --platform android --profile preview
```

## Pontos de atenção

- O script aborta se a tag `vX.Y.Z` já existir, para não sobrescrever uma release.
- Se o build falhar depois da tag, a tag e o commit de versão continuam em `main`. Para refazer, apague a tag remota (`git push origin :refs/tags/vX.Y.Z`) e a release, e rode de novo com um novo push.
- `eas build --wait --json` imprime um array de builds com `artifacts.buildUrl` (verificado no código do `eas-cli` 28.2.0). Se um upgrade mudar esse formato, o passo de download falha com `null` na URL.
- Se o build falhar, o `eas-cli` sai com erro e o workflow para antes de baixar o APK e criar a release.
- O workflow usa `eas-cli@latest`. Se um upgrade quebrar o build, fixe uma versão no comando.
- Builds do EAS no plano gratuito têm fila e limite mensal. Cada push em `main` gera um build.
