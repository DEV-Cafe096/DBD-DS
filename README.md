# DBD → Discord

Posta em dois canais do Discord, via webhook:

- **#dbd-noticias**: anúncios oficiais do Dead by Daylight na Steam (patch notes, eventos, chapters), traduzidos para PT-BR.
- **#dbd-codigos**: códigos novos encontrados nos anúncios oficiais (Steam e, se configurado, Bluesky).

Roda de graça no GitHub Actions a cada 30 minutos. Não precisa de servidor e não tem dependências (Node 20+).

## 1. Criar os webhooks no Discord

Em cada canal: **Editar canal → Integrações → Webhooks → Novo webhook → Copiar URL do webhook**.

## 2. Subir o projeto no GitHub

Crie um repositório (público ou privado) e envie estes arquivos.

> Em repositório privado, rodar a cada 30 min consome ~1.440 dos 2.000 minutos grátis por mês do Actions. Em repositório público não há limite.

## 3. Configurar segredos e variáveis

Em **Settings → Secrets and variables → Actions**:

**Secrets**

| Nome | Obrigatório | Valor |
| --- | --- | --- |
| `DISCORD_WEBHOOK_NEWS` | sim | URL do webhook do canal de notícias |
| `DISCORD_WEBHOOK_CODES` | sim | URL do webhook do canal de códigos |
| `DEEPL_API_KEY` | não | Chave da API DeepL Free (tradução melhor). Sem ela, usa o Google Tradutor |

**Variables**

| Nome | Valor |
| --- | --- |
| `BSKY_HANDLE` | Handle do Bluesky oficial do DBD, para buscar códigos lá também |
| `CODES_PING` | Menção no aviso de código, ex.: `<@&ID_DO_CARGO>` ou `@everyone` |
| `CODES_ONLY_BLOODPOINTS` | `false` para avisar também códigos de cosméticos (padrão: só Bloodpoints) |

## 4. Testar

**Actions → DBD Discord → Run workflow**, marcando **Enviar mensagens de teste**. Vai chegar a última notícia traduzida no canal de notícias e um código `EXEMPLO` no canal de códigos.

Depois rode uma vez sem marcar o teste. Essa primeira execução só registra o que já existe (para não despejar notícias antigas no canal). A partir daí, só chega o que for novo.

## Rodar localmente

```bash
DISCORD_WEBHOOK_NEWS=... DISCORD_WEBHOOK_CODES=... npm run test:discord
```
