# Esporte Clube Vila Ferreira

Site oficial do Esporte Clube Vila Ferreira, time de futebol de várzea de São Bernardo do Campo fundado em 1984.

Astro + TypeScript + CSS próprio, conteúdo no [Orbia](https://orbiacms.com.br), gerado como site estático e hospedado na Vercel.
A arquitetura, os modelos de conteúdo e o plano de etapas estão em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Rodando localmente

Requer Node 22.12 ou mais recente.

```sh
npm install
npm run dev       # http://localhost:4321
npm run build     # verifica tipos e gera dist/
npm run preview   # serve o build
```

Sem configurar nada, o site usa o conteúdo de exemplo de `src/data/fallback.ts`.

## Conteúdo (Orbia)

O conteúdo é editado no [painel do Orbia](https://app.orbiacms.com.br) (organização *Peterson Simião*, projeto *Vila Ferreira*) ou no app do Orbia no celular. Só o que está **publicado** entra no site.

Antes de cada build, `scripts/orbia-baixar-conteudo.mjs` lê a Delivery API e grava `src/data/orbia.json`, com as imagens convertidas para WebP em vários tamanhos em `public/conteudo/` (as URLs de mídia do Orbia são assinadas e expiram em minutos). Os dois ficam fora do Git. `npm run dev` e `npm run build` já fazem isso.

- Para usar o conteúdo real no seu computador, copie `.env.example` para `.env` e preencha `ORBIA_DELIVERY_API_KEY`. Sem a chave, o site usa o conteúdo de exemplo.
- Na produção da Vercel a chave é obrigatória: sem ela, ou com a API ou uma imagem falhando, o build para e o deploy anterior continua no ar.
- Os tipos de conteúdo estão em `scripts/orbia/modelos.mjs`. O Orbia não tem listas nem grupos, então as galerias são campos fixos (`foto_1` … `foto_6` com legendas) e os tamanhos do produto vão separados por vírgula. O endereço (slug) é opcional: vazio, ele é gerado a partir do título.
- *Esgotado* (produto) e *Esconder do site* (patrocinador) começam desmarcados, então um registro novo já aparece no site.

### Migração do Prismic

O conteúdo antigo ficava no Prismic (`ecvilaferreira`). `npm run orbia:migrar` copia tudo para o Orbia: cria os tipos que faltam, cria e publica os registros que ainda não existem e, nos que já existem, envia só as imagens que estão faltando. Pode rodar de novo quantas vezes quiser.

```sh
ORBIA_EMAIL=voce@exemplo.com npm run orbia:migrar    # a senha é pedida no terminal
```

## Deploy na Vercel

1. Importe o repositório na Vercel (o framework Astro é detectado automaticamente).
2. Em Environment Variables, defina `ORBIA_DELIVERY_API_KEY` (Production e Preview, tipo Sensitive). O endereço do site (canonical, Open Graph, sitemap) vem do domínio de produção configurado na Vercel; use `SITE_URL` só se quiser forçar outro.
3. O Orbia ainda não tem webhooks. O workflow `.github/workflows/republicar.yml` confere a cada 10 minutos se algo foi publicado, alterado ou despublicado e, só nesse caso, chama um Deploy Hook da Vercel. Crie o hook em Settings → Git → Deploy Hooks e cadastre os segredos `ORBIA_DELIVERY_API_KEY` e `VERCEL_DEPLOY_HOOK_URL` em GitHub → Settings → Secrets and variables → Actions. Para publicar na hora, rode o workflow manualmente em *Actions*.
