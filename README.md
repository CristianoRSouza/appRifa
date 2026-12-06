# Rifa Premiada

App de rifas com cartelas de **2 a 100 casas**, quantas a admin quiser (números ou nomes). O jogador entra na conta e escolhe as casas. Só a admin confirma a escolha; depois disso, a casa fica vinculada ao jogador e mostra o apelido dele. Por fim, a admin faz o sorteio.

Feito com Next.js 16 (App Router + Server Actions), PostgreSQL e Drizzle ORM. Não há API separada: o backend roda dentro do próprio Next.

## Rodar no seu PC

Precisa de Node 22 e do Docker Desktop aberto.

```bash
npm install
docker compose up -d                 # sobe o PostgreSQL na porta 5434
cp .env.example .env.local           # ajuste se quiser
npm run db:migrate                   # cria as tabelas
npm run admin -- seu@email.com "Seu Nome" 13999999999   # cria a conta da admin (pede a senha; o telefone vira o WhatsApp dela)
npm run dev                          # http://localhost:3000
```

## Como funciona

**Admin** (entra em `/admin`):
- **Meu WhatsApp:** cada admin cadastra o próprio número. O botão de comprovante de cada rifa abre conversa com a **responsável** por ela (quem criou; dá para trocar na tela da rifa, em "Responsável pela rifa"). Sem número cadastrado, o painel mostra um aviso.
- **Nova rifa:** nome, data do sorteio, valor de cada casa (botões + e −), o tipo das casas e o prêmio.
  - Prêmio Pod com foto: a admin escolhe num catálogo de 13 pods (Ignite V55, V80 e V400 Sweet; Elf Bar BC15K, com fotos de catálogo de lojas), e a descrição é preenchida sozinha. O jogador vê a foto pequena e, ao tocar nela, a foto amplia. A foto pode ser trocada na tela da rifa até o sorteio. Para incluir um pod novo, coloque a foto em `public/pods/<id>.webp` e acrescente uma linha em `src/lib/pods.ts`.
  - Quantidade de casas: de 2 a 100, com botões + e − e atalhos (2, 5, 10, 20, 40, 50, 100). Fica fixa depois de criada.
  - Tipos de casa: números em sequência (01 a N; com 100 casas, 001 a 100), números aleatórios de 000 a 999, nomes escolhidos pelo app (até 60) ou nomes digitados.
  - Prêmio: dinheiro (com o valor) ou Pod (com a descrição).
- **Confirmar:** a lista das escolhas que esperam a admin, com o nome completo, o apelido, o telefone e o **código** que chega junto na mensagem do WhatsApp.
  - **Confirmar:** a casa fica no nome do jogador e o apelido aparece na cartela.
  - **Recusar:** a casa volta a ficar livre.
- **Gerenciar a rifa:**
  - mudar o valor com + e − ou digitando um valor;
  - encerrar ou reabrir as vendas;
  - ver quem tem cada casa;
  - sortear automaticamente ou escolher a casa ganhadora.

**Jogador:**
1. Cria a conta com nome completo, apelido, telefone e e-mail, e entra.
2. Escolhe até 10 casas. O valor de cada casa e o total ficam sempre visíveis na tela.
3. As casas ficam separadas, aguardando a confirmação da admin. Não há prazo para expirar. Para mandar o comprovante, o jogador toca em **Enviar comprovante no WhatsApp**: abre a conversa com a admin já com a rifa, as casas, o valor, o nome e o código da escolha, e é só anexar o print. Enquanto a admin não confirma, o jogador pode cancelar a escolha.
4. Acompanha tudo em **Meus números**.

Na cartela pública aparece **só o apelido**. Nome completo, telefone e e-mail ficam visíveis apenas para a admin.

As regras (de 2 a 100 casas, máximo de 10 casas por escolha e de 3 escolhas aguardando por pessoa, passo de R$ 1,00) ficam em `src/lib/rules.ts`. O nome do app fica em `src/lib/brand.ts`.

## Segurança

| Ataque | Proteção |
|---|---|
| Virar admin pelo cadastro | O cadastro sempre cria conta comum. A admin só é criada pelo script `npm run admin`, no servidor |
| Chamar ações da admin direto | Toda ação da admin confere no servidor se quem chamou é admin. Esconder o botão não é a proteção |
| Mudar o preço pela tela | O valor sempre vem do banco e fica travado no momento da reserva |
| Duas pessoas na mesma casa | A reserva trava a rifa no banco e só reserva se todas as casas escolhidas estiverem livres. Há teste com reservas simultâneas |
| Robô "segurando" a cartela | Cada pessoa pode ter no máximo 5 casas esperando a admin em cada rifa e 3 escolhas abertas no total. O cadastro é limitado a 5 contas a cada 10 minutos por IP. Recusar libera as casas |
| Requisições em massa | Freio geral por IP em `src/proxy.ts`: 120 páginas e 40 envios por minuto; acima disso, o app responde 429. No Caddy: corpo de até 1 MB e tempos limite contra conexões lentas (slowloris). Testado com 150 acessos simultâneos: 30 foram bloqueados e outro IP continuou normal |
| Senhas vazadas | As senhas são guardadas com scrypt (lento de propósito). A sessão fica num cookie `httpOnly` e o banco guarda só o hash dela |
| Força bruta no login | Limite de tentativas por IP e por e-mail. A mensagem de erro é a mesma para e-mail inexistente e para senha errada |
| Arquivo malicioso | O app não recebe arquivos: o comprovante vai direto pelo WhatsApp |
| Ver dados dos outros | A cartela pública só mostra o apelido. A mensagem do WhatsApp sai do celular do próprio jogador |
| Injeção de SQL | Todas as consultas são parametrizadas (Drizzle) e as entradas validadas com Zod |
| Clickjacking, XSS, sniffing | Cabeçalhos CSP, `X-Frame-Options`, `nosniff` e HSTS em produção |
| CSRF | O Next confere a origem de toda Server Action e o cookie é `SameSite=Lax` |

**Limites conhecidos:**
- Os contadores ficam na memória, o que serve para um único servidor. Para rodar em vários servidores, troque por Redis.
- Um ataque de negação de serviço grande (DDoS, com milhares de IPs) não se segura dentro do app. Para isso, coloque o domínio atrás do **Cloudflare** (plano grátis), que absorve o tráfego antes de chegar ao servidor.
- Robôs usando muitos IPs diferentes ainda conseguem criar contas. Se isso acontecer, dá para adicionar um captcha no cadastro (Cloudflare Turnstile, grátis).

## Testes

```bash
npm test        # 25 testes: regras, arquivos, concorrência, confirmação da admin, privacidade, sorteio
npm run lint
npm run typecheck
```

Os testes de banco usam um banco separado (`rifa_test`), recriado a cada execução.

## Publicar

Num servidor com Docker, com o domínio já apontado para o IP dele:

```bash
cp .env.production.example .env.production   # preencha domínio e senha do banco
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml exec app node scripts/create-admin.mjs admin@seudominio.com "Nome" 13999999999
```

O Caddy emite o certificado HTTPS sozinho. O banco não fica exposto na internet. Os comprovantes ficam num volume próprio: inclua esse volume no backup, junto com o banco.

## Banco no Railway

1. No Railway, abra o serviço **Postgres**, clique em **Connect**, depois em **Public Network**, e copie a `DATABASE_PUBLIC_URL`.
2. Cole a URL no arquivo `.env.railway`, depois do `DATABASE_URL=`. Esse arquivo não vai para o git.
3. Rode `npm run railway:migrate` para criar as tabelas.
4. Rode `npm run railway:admin -- email@dela.com "Nome" 13999999999` para criar a admin. O comando pede a senha.

Quando o app também rodar no Railway, use a URL **interna** (`DATABASE_URL` do Postgres) nas variáveis do serviço do app. A URL pública serve só para rodar esses comandos do seu computador.

## Níveis de acesso

| Nível | O que faz |
|---|---|
| Jogador | Escolhe casas, cancela enquanto a escolha não foi confirmada, troca a própria senha em **Conta** |
| Admin | Tudo do jogador, mais criar e gerenciar rifas, confirmar escolhas, sortear e cadastrar o próprio WhatsApp |
| Master | Tudo da admin, mais a aba **★ Master**: ver todos os cadastros (jogadores e admins) com busca, criar admins, tornar ou tirar admin, redefinir a senha de qualquer pessoa e bloquear ou desbloquear contas |

- **Senhas não podem ser vistas por ninguém, nem pela master.** O banco guarda só o hash (scrypt), que não volta a ser senha. Quando alguém esquece a senha, a master usa **Redefinir senha**: o app gera uma senha provisória, mostra uma única vez e desconecta a pessoa.
- Ao tirar o acesso de uma admin, as rifas dela passam para a master.
- Uma conta bloqueada sai na hora e não consegue entrar.
- A conta master só é criada pelo terminal: `npm run admin -- email "Nome Completo" telefone --master` (no Railway: `npm run railway:admin -- ... --master`).

## Cada admin com os seus clientes

As rifas de uma admin são invisíveis para os clientes das outras.

- Cada admin tem um **link de convite** (`/c/<código>`) em **Meu link e WhatsApp**, com botões de copiar e de compartilhar no WhatsApp.
- Todo cadastro fica ligado a uma admin. Quem chega pelo link da Manuela já vem com ela escolhida, sem poder mudar. Quem chega sem link escolhe a admin num select obrigatório, que lista só as admins ativas, com o primeiro nome e as 4 primeiras letras do segundo (a master não aparece). O servidor confere a escolha: mandar outro id à mão não funciona.
- O jogador não troca de admin sozinho, nem em "Minha conta".
- O filtro é aplicado no servidor, em todo lugar: na lista de rifas, na página da rifa (a de outra admin responde 404 e não mostra nem o título), na escolha de casas, no comprovante e em todas as ações do painel.
- No painel, a admin só vê e gerencia as próprias rifas e escolhas. A master vê todas.
- Um jogador que já é cliente de uma admin não muda sozinho ao abrir o link de outra. Só a master troca, na área Master (campo "Cliente de").
- Quando a master tira o acesso de uma admin, as rifas e os clientes dela passam para a master, e o link dela para de funcionar.
