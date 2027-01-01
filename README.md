# Duo Finn — Finanças em casal

Dashboard para organizar finanças a dois, inspirado em planilha mensal no estilo Google Sheets. **React 18 + TypeScript + Vite.** Cada pessoa entra com a própria conta e vê só a sua planilha, no computador ou no celular.

## Onde ficam os dados?

Cada pessoa tem a própria planilha. Uma conta não vê a da outra.

Com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (veja `.env.example`), a planilha fica no **Supabase**, plano Free, uma linha por conta na tabela `public.planilhas`. O JSON dessa linha também guarda as compras parceladas (`installmentPurchases`). O site publicado no GitHub Pages usa essas mesmas chaves. Sem internet, o aparelho mostra a última cópia que carregou e não atualiza o outro aparelho até voltar a conectar.

Na **primeira entrada**, se a conta ainda estiver vazia no Supabase, ela começa com um mês vazio. O app não envia a planilha local deste computador. O nome na tela sai de `full_name` no usuário. Sem esse campo, o app usa a parte do e-mail antes do `@`.

Sem essas chaves, `npm run dev` continua no arquivo local: o Vite grava `data/duo-finn.json` em `/api/state`, e os navegadores deste PC compartilham a mesma planilha. Esse arquivo não vai para o git. Nesse modo o menu ainda mostra Pessoa 1 / Pessoa 2, e o botão só troca o rótulo.

**Limpar a cópia local:** DevTools → Application → Local Storage → apague `duo-finn-v2` (e `duo-finn-v2:<id da conta>` se já entrou com login).

## O que está no ar

O site publicado é [https://tiagolicoski.github.io/duo-finn/](https://tiagolicoski.github.io/duo-finn/). Ele pede e-mail e senha. No celular, a outra conta usa esse mesmo endereço no navegador. O endereço antigo, `https://tiagolicoski.github.io/Telas_Uteis/`, deve redirecionar para este site depois que o redirecionamento for publicado na `main` do repositório Telas_Uteis.

O banco é o projeto Supabase **duo-finn**, em `https://vqpgukezhmyqibjlkbpb.supabase.co` (o endereço é o Project ID mais `.supabase.co`). Abrir essa URL no navegador devolve `requested path is invalid`: ela é a API, não o site.

Neste computador, as mesmas duas variáveis ficam em `.env.local` na raiz do repositório, que o git ignora. O `npm run dev` precisa ser reiniciado depois de criar ou mudar esse arquivo.

## Melhorar sem mudar o site no ar

Existem duas branches:

| Branch | O que acontece no push |
|--------|------------------------|
| `main` | O GitHub publica o site de novo. Quem já usa o site vê a mudança. |
| `Homologação` | O código fica salvo no GitHub. O site no ar continua igual. |

O dia a dia é na **Homologação**. A `main` só recebe a melhoria quando ela já foi vista neste computador.

**1. Entre na branch de trabalho** (na pasta raiz do repositório):

```bash
cd c:\Users\admin\Desktop\Estudos\duo-finn
git switch Homologação
git pull
git merge main
```

O `git merge main` traz para a Homologação o que já está publicado, para a melhoria nascer em cima do site atual.

**2. Faça a mudança e olhe neste computador:**

```bash
npm run dev
```

Abra http://localhost:5173/ e confira a tela. Esse endereço usa o mesmo banco do site. Olhar a planilha é seguro. Digitar um valor, logado na sua conta, grava na planilha publicada e aparece nos outros aparelhos.

**3. Guarde na Homologação:**

```bash
cd c:\Users\admin\Desktop\Estudos\duo-finn
git add .
git commit -m "descreva a melhoria"
git push
```

O `.env.local` e a planilha `data/duo-finn.json` ficam de fora do git. Depois desse push o site publicado segue o mesmo.

**4. Quando a tela estiver boa, publique:**

```bash
git switch main
git pull
git merge Homologação
git push
git switch Homologação
```

O push da `main` dispara o workflow **Publicar Duo Finn**. Em cerca de um minuto o site em https://tiagolicoski.github.io/duo-finn/ passa a ter a melhoria. O último comando volta para a Homologação, pronta para a próxima mudança.

## Publicar de graça

O workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) gera o site a cada push na `main` e também pode ser disparado em **Actions → Publicar Duo Finn → Run workflow**. O repositório precisa estar **público**. No plano gratuito, um repositório privado não tem GitHub Pages; o botão Upgrade não entra nesse fluxo.

1. Crie um projeto no plano Free do Supabase. Deixe marcados **Enable Data API** e **Automatically expose new tables**. A senha do banco não é a senha de entrar no site.
2. Cole [`supabase/planilhas.sql`](supabase/planilhas.sql) no SQL Editor e rode. A regra do banco só devolve a linha do usuário logado.
3. Em **Authentication → Sign In / Providers → Email**, desligue **Allow new users to sign up**. Em **Authentication → Users → Add user → Create new user**, crie só as duas contas e marque **Auto Confirm User**.
4. O JSON da ficha do usuário é só leitura. O nome entra pelo SQL Editor:

```sql
update auth.users
set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"full_name":"Conta 1"}'::jsonb
where email = 'email-da-conta-1';

update auth.users
set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"full_name":"Conta 2"}'::jsonb
where email = 'email-da-conta-2';
```

5. Em **Project Settings → API Keys**, copie a **Publishable key** (`sb_publishable_...`). A **Secret key** (`sb_secret_...`) não vai para o site nem para o GitHub.
6. No GitHub, em **Settings → Secrets and variables → Actions**, crie `VITE_SUPABASE_URL` (a URL `https://<project-id>.supabase.co`) e `VITE_SUPABASE_ANON_KEY` (a publishable key).
7. Em **Settings → Pages**, a origem fica **GitHub Actions**.

A publishable key vai no site de propósito. Quem impede uma pessoa de ler a planilha da outra é a regra do banco.

O `.gitignore` usa `/data/` para ignorar só a planilha local `data/`. A pasta `src/data` precisa estar no git. Uma regra `data/` sem a barra inicial também esconde `src/data`, e o build do Pages quebra com `Cannot find module '../data/types'`.

## Pré-requisito

- [Node.js](https://nodejs.org/) **18+** (recomendado LTS), com `npm` na PATH.

## Ligar o servidor e acessar

**1. Abra um terminal** (PowerShell, CMD ou o terminal do Cursor).

**2. Entre na pasta do projeto** (ajuste o caminho se a sua for diferente):

```bash
cd c:\Users\admin\Desktop\Estudos\duo-finn
```

**3. Instale as dependências** (só na primeira vez, ou depois de clonar/atualizar):

```bash
npm install
```

**4. Suba o servidor de desenvolvimento:**

```bash
npm run dev
```

O Vite mostra algo como:

```text
  VITE v5.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

**5. Acesse no navegador:** abra **[http://localhost:5173/](http://localhost:5173/)** (porta padrão **5173**).

- Se a porta 5173 estiver ocupada, o Vite usa a próxima (5174, 5175…) — use o endereço que aparecer no terminal.
- **Parar o servidor:** no mesmo terminal, `Ctrl + C`.

**Outros comandos úteis:**

| Comando | Uso |
|---------|-----|
| `npm run build` | Gera a pasta `dist/` para publicar |
| `npm run preview` | Sobe um servidor local só para testar o build (`dist/`) — o terminal mostra o URL (também costuma ser `http://localhost:4173/`) |

Meses salvos com o modelo antigo (aluguel compartilhado em dois campos) são **migrados** ao carregar (`src/data/migrateSheet.ts`).

## Navegação

A troca de tela é estado interno, sem URL.

| Menu | Rota interna | O que é |
|------|----------------|---------|
| **Visão geral** | `overview` | Dashboard do mês ativo |
| **Planilha** | `cashflow` | Lançamentos do mês, blocos e totais |
| **Parcelas** | `installments` | Compras parceladas e a agenda mês a mês |
| **Relatórios** | `reports` | Recorte por mês, por ano ou de todos os meses: o que entrou, onde foi o gasto, itens repetidos, investimento e o card de parcelas |

A seção **Mês** da barra lateral é uma lista em português, agrupada por ano. Escolher um mês troca os números da tela atual. Cartões, Nossa renda e Contas da casa saíram do menu; um estado antigo nessas rotas volta para **Visão geral**. O card de cartões continua na visão geral.

No topo, o botão com o nome do mês (ex.: Dezembro/2026) abre a mesma lista e também só troca o mês, sem ir para a planilha. O rodapé da planilha e o filtro de mês dos relatórios usam essa lista. A primeira parcela usa uma grade Jan–Dez do ano escolhido.

## Planilha (modelo mensal)

No topo de cada mês:

- **Salário líquido** e o **dia** em que ele entra
- **Saldo mês anterior** — o valor que já estava na conta no começo do mês. Você digita; o app não soma os meses anteriores. Aceita zero e valor negativo. Ao criar outro mês, esse campo começa vazio
- **Entrada extra** — uma ou mais linhas, cada uma com descrição (ex.: freela, aluguel recebido), valor e o **dia** em que entra. **+ Entrada** inclui outra. A soma entra na sobra junto com o salário

Blocos padrão (linhas editáveis, valores começam zerados):

- ASSINATURAS, CASA, CARTÃO DE CRÉDITO, ITENS DO CARTÃO, GASTOS

Cada linha tem as colunas **ITEM**, **DIA** (1–31) e **VALOR**. O dia vazio fica de fora do caixa do mês. Em dados antigos, um “dia N” no nome da linha vira o dia na primeira carga; se você apagar o dia, ele permanece vazio.

Os blocos ficam em dois grupos:

- **No saldo** — entram no saldo previsto. O botão do bloco desce o grupo para fora do saldo
- **Fora do saldo** — aparecem em Detalhes da planilha e não reduzem a sobra. O botão sobe o bloco para o saldo

Recursos da planilha:

- Células de texto, dia e valor; commit ao **sair do campo** (blur), para não travar ao digitar
- **TOTAL** por bloco e **sobra do mês** no rodapé
- **+ Bloco** — colunas personalizadas; reordenar dentro do mesmo grupo; remover bloco; **Trazer de volta** para presets embutidos removidos
- No rodapé, setas e uma lista por ano para trocar o mês aberto, sem uma aba para cada mês
- **+ Mês anterior** cria o mês antes do mais antigo, copiando os dados do mês que está aberto
- **+ Mês** cria o mês seguinte ao mais recente, também com os dados do mês aberto
- **Remover mês** (confirmação) quando há mais de uma aba

Fórmula da sobra (mês ativo):

`saldo mês anterior + salário líquido + entrada extra − soma dos blocos no saldo`

Esse é o mesmo número do **Saldo previsto** e o saldo com que o caixa termina, quando salário, extras e as contas do saldo têm dia. Relatórios continuam somando, em cada mês, só `salário + entrada extra − blocos no saldo`, sem o saldo digitado, para a sobra acumulada não contar o mesmo dinheiro duas vezes.

## Parcelas

Cadastro à parte da planilha. O campo pede o **valor total** da compra. O app divide pela quantidade; a última parcela fica com os centavos que sobram. O valor cheio do cartão continua o que está digitado no bloco. Parcelas não entram no saldo, nas contas a pagar nem no caixa do mês. O resumo segue o mês do topo. A lista e a agenda continuam mostrando todas as compras.

Cada compra guarda:

- nome — precisa descrever a compra e não pode ficar vazio
- **valor da compra** — o total; zero não é aceito
- quantidade, de 1 a 48; o campo começa vazio
- mês da primeira parcela
- nome do cartão, só como etiqueta; a lista já traz Nubank, Bradesco e MercadoPago, e também os nomes já usados. **Outro cartão** abre um campo para digitar um nome novo. Cada cartão da lista pode ser removido; as compras já lançadas continuam com o nome

Com valor e quantidade válidos, o formulário mostra a prévia: `Nx de R$ …`, o mês da última parcela e, se a última for diferente, o valor dela. Se **Adicionar** ou **Salvar** não gravar, a tela diz o motivo: falta o nome, falta o valor, valor zero ou quantidade fora de 1 a 48. **Editar** abre os mesmos campos na própria linha da compra. O formulário de cima fica só para incluir.

No topo da lista há o resumo do mês escolhido no topo: falta pagar a partir desse mês, compras em aberto nesse mês, quanto cai nesse mês e o recorte por cartão. O mês escolhido ainda entra em **Falta pagar**. **Ver agenda** leva à agenda mês a mês, que continua abaixo da lista.

A lista mostra a primeira e a última parcela. Se a última tiver valor diferente, aparecem os dois valores. O progresso **já passaram / faltam** permanece. Compras em aberto vêm primeiro; as quitadas ficam no fim, com o rótulo **Quitada**. O filtro começa em **Em aberto**. **Quitadas** e **Todas** escondem ou mostram o outro grupo sem apagar nada. A ordem padrão é **Maior falta primeiro**: a compra em aberto com mais valor ainda a pagar aparece antes. **Menor falta primeiro** faz o contrário. **Primeira parcela** ordena pelo mês em que a compra começa, da mais antiga para a mais recente. **Termina primeiro** ordena pelo mês da última parcela. **Nome** ordena de A a Z. **Cartão** agrupa pelo nome do cartão; compra sem cartão fica no fim do grupo. Em empate, vale o nome. Em todas as ordens, as compras em aberto ficam antes das quitadas.

A agenda é calculada da primeira parcela até a última. Ela mostra meses que a planilha ainda não tem. No resumo, o mês escolhido no topo ainda conta em **Falta pagar**. Na lista, o mês atual do calendário ainda conta em **Falta pagar**. Quando a última parcela fica para trás, a compra permanece na lista com **Falta pagar R$ 0,00** e os meses anteriores ficam mais claros. Nada é arquivado nem apagado sozinho. **Excluir** tira a compra e as parcelas; a planilha não muda.

Conta nova abre essa tela vazia.

## Visão geral

Lê o mês ativo e monta:

- **Saldo previsto** — o que sobra depois dos pagamentos do mês, já com o saldo mês anterior digitado na planilha. A barra mostra esse saldo, o salário, a entrada extra e as despesas por bloco
- **Contas a pagar** — linhas com dia de vencimento; marcar pago ou desmarcar
- **Moradia** — itens do bloco CASA, quando houver valores
- **Cartões** — faturas do bloco de cartão, com a parte de cada uma no total e a lista (nome, dia e valor)
- **Detalhes da planilha** — blocos e linhas que ficaram fora do saldo
- **Caixa do mês** — ordem do dinheiro no mês. O caixa abre com o **Saldo mês anterior** digitado na planilha. No mesmo dia, o que entra conta antes do que sai. Conta marcada como paga não entra no aviso de falta de dinheiro; com todas pagas, o aviso some. Conta do saldo sem dia fica de fora e o card avisa o valor. Se a sobra deste mês for menor que a do mês anterior, o card pede atenção. Essa comparação usa o saldo previsto de cada mês, já com o saldo digitado

## O que mais existe

- **Tema** claro/escuro. Com login, o rodapé do menu mostra o nome da conta e **Sair**. Sem as chaves do Supabase, continua o botão Pessoa 1 / 2, que só troca o rótulo
- **Notificações** — o sino lista as contas do mês atual e dos meses anteriores que ainda não foram marcadas como pagas. Marcar como paga tira a conta da lista. Com todas pagas, o sino fica vazio. Meses futuros, a falta de caixa e a queda da sobra não entram nele; esses avisos ficam no card Caixa do mês

Valores começam em **R$ 0,00** até você preencher.

## Estrutura do código

| Pasta / arquivo | Função |
|-----------------|--------|
| `src/data/types.ts` | Tipos (`MonthSheet`, dias de entrada e vencimento, blocos, UI) |
| `src/data/initialState.ts` | Estado inicial |
| `src/data/storage.ts` | Cópia local, chave `duo-finn-v2` |
| `src/data/remoteState.ts` | Leitura e gravação da planilha compartilhada |
| `server/statePlugin.ts` | API `/api/state` e arquivo `data/duo-finn.json` |
| `src/data/sheetTemplate.ts` | Meses iniciais e presets de blocos |
| `src/data/migrateSheet.ts` | Migração de meses antigos e do dia lido no nome da linha |
| `src/context/` | `FinanceContext`, `financeReducer` |
| `src/utils/sheet.ts` | Totais, saldo do mês, blocos no saldo |
| `src/utils/sheetBlocks.ts` | Ordem dos blocos no saldo e fora dele |
| `src/utils/overviewFromSheet.ts` | Planilha → dashboard |
| `src/utils/cashTiming.ts` | Caixa do mês e queda da sobra |
| `src/utils/calculations.ts` | Contas e segmentos do orçamento |
| `src/utils/format.ts` | BRL, ids e o valor da compra enquanto se digita |
| `src/utils/installments.ts` | Divisão da compra, agenda e totais por cartão |
| `src/components/Parcelas.tsx` | Cadastro, lista e agenda |
| `src/components/MonthPicker.tsx` | Lista de meses e grade da primeira parcela |
| `src/components/planilha/` | Planilha, inputs, tabelas de bloco |
| `src/components/CaixaDoMes.tsx` | Card do caixa do mês |
| `src/components/` | Cards da visão geral, header, sidebar |

## Stack

- **Vite** — dev e build
- **React** — UI e contexto
- **TypeScript** — tipagem
- **lucide-react** — ícones
- **Supabase** — login e a planilha de cada conta, no plano gratuito. Sem as chaves, o arquivo `data/duo-finn.json` continua valendo só neste computador
