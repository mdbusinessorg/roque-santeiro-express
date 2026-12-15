# Manual do Administrador Geral — Roque Santeiro Express

**Versão 1.0 · Dezembro de 2026**
Documento interno. Não partilhar fora da equipa.

---

## 1. Acesso e contas

| Conta | Perfil | O que pode fazer |
|---|---|---|
| matiasdomingos70@gmail.com | **Administrador geral** (super_admin) | Tudo, incluindo gerir a equipa e as configurações globais |
| erivaldo@gmail.com | **Admin da equipa** | Tudo, excepto gerir a equipa de administradores |

- Entrada: **roquesanteiroexpress.netlify.app/entrar** (ou /admin, que redireciona para o login).
- O painel de administração fica em **/admin** e só aparece a contas com perfil de equipa.
- A palavra-passe deve ser trocada na primeira utilização e nunca partilhada por WhatsApp ou e-mail.

---

## 2. Mapa do painel

| Separador | Endereço | Para que serve |
|---|---|---|
| **Lojas** | /admin | Aprovar, suspender e acompanhar as lojas da plataforma |
| **Gestão por loja** | /vendedor | Painel operacional de cada loja: produtos, encomendas, carteira, dados da loja |
| **Serviços e marcações** | /admin/servicos | Criar serviços (barbearia, maquilhagem, etc.) e gerir os agendamentos |
| **Destaques** | /admin/destaques | Editar o hero e os destaques da página inicial + música de fundo do site |
| **Promoções e destaque** | /admin/produtos | Activar promoções com desconto e marcar produtos em destaque |
| **Pagamentos e encomendas** | /admin/pagamentos | Ver encomendas, validar comprovativos e confirmar pagamentos |
| **Central financeira** | /admin/financas | Recebimentos, repasses às lojas e fluxo de aprovação de pagamentos |
| **Roque Partners** | /admin/partners | Afiliados, agentes comerciais e representantes regionais |
| **AMARROS** | /admin/consignacao | Produtos de particulares entregues à Roque para venda em consignação |
| **Avaliações** | /admin/avaliacoes | Moderar avaliações de produtos (ocultar, rejeitar denúncias) |
| **Tracking** | /admin/tracking | Diagnóstico dos eventos de marketing e do Pixel |
| **Configuração** | /admin/config | Comissão, envios por província, pagamentos, número de WhatsApp |
| **Equipa / Admins** | /admin/equipa | **Só admin geral.** Dar e retirar acesso ao painel |

---

## 3. Rotina diária recomendada

1. **Pagamentos e encomendas** — verificar se há encomendas "A verificar" com comprovativo enviado. Confirmar ou rejeitar (ver secção 4.1).
2. **Marcações** — em Serviços e marcações, confirmar os agendamentos pedidos nas últimas 24 h.
3. **Encomendas pagas** — coordenar a saída do armazém/loja e actualizar o estado para que o cliente acompanhe no rastreio.
4. **AMARROS / Partners / Lojas novas** — analisar pedidos pendentes.
5. **Avaliações** — moderar denúncias.

---

## 4. Tarefas passo a passo

### 4.1 Confirmar um pagamento (a tarefa mais importante)

Os pagamentos são **sempre manuais**: o cliente paga por transferência ou Multicaixa Express e envia o comprovativo. Nada é confirmado automaticamente.

1. Abrir **Pagamentos e encomendas** (/admin/pagamentos).
2. No separador **A verificar** ou **Pendentes**, clicar na encomenda (código tipo `RS-A7K9MX`).
3. No painel de detalhe, comparar: valor pago = total da encomenda; titular/conta de origem faz sentido; data recente.
4. Se estiver correcto: **Confirmar pagamento**. A encomenda passa a paga e o cliente vê a actualização no rastreio.
5. Se o comprovativo for inválido ou o valor não chegar: **Pagamento falhado** e contactar o cliente pelo WhatsApp.
6. Em caso de dúvida, não confirmar. Falar primeiro com o cliente.

### 4.2 Acompanhar e actualizar o estado da entrega

Na página da encomenda (detalhe no painel de pagamentos) o estado avança por etapas: Encomenda recebida → Pagamento em verificação → Pagamento confirmado → Saiu do armazém/loja → Em trânsito → Entregue. O cliente acompanha tudo em **/rastrear** com o código da encomenda.

### 4.3 Colocar um produto em promoção

1. Abrir **Promoções e destaque** (/admin/produtos).
2. Pesquisar o produto (dá para filtrar por "Em promoção" e "Em destaque").
3. Escolher a percentagem (5%, 10%, 15%, 20% ou 30%) e activar **Promoção**.
4. No site aparece o selo **"Promoção -X%"** com o preço antigo riscado.
5. Para terminar, desactivar — o preço original é reposto automaticamente.

**Atenção:** a promoção muda o preço real de venda. Enquanto estiver activa, o cliente paga o preço promocional.

### 4.4 Marcar produtos em destaque

Na mesma página, activar **Destaque**. Os destaques da página inicial misturam produtos das três lojas automaticamente.

### 4.5 Editar o hero e os destaques da página inicial

1. Abrir **Destaques** (/admin/destaques).
2. Em cada cartão do hero ou dos destaques: usar o selector **"Usar um produto da plataforma"** (preenche imagem, título e link automaticamente) ou editar à mão título, texto, imagem (upload ou câmara), link e texto do botão.
3. Guardar. As alterações entram no ar em poucos minutos.

### 4.6 Mudar a música de fundo do site

1. Em **Destaques**, secção de música de fundo.
2. Carregar um ficheiro de áudio (MP3). Todos os visitantes passam a ouvir essa música.
3. **"Voltar à música original"** repõe a música padrão.
4. O visitante pode silenciar a música; a preferência dele é respeitada.

### 4.7 Alterar o número de WhatsApp das vendas

1. Abrir **Configuração** (/admin/config).
2. Campo **"Número do WhatsApp para compras"**: indicativo do país + número, sem `+` nem espaços (Angola: `2449XXXXXXXX`).
3. Este número é usado em "Comprar pelo WhatsApp", no envio do comprovativo e nos agendamentos de serviços.

### 4.8 Configurar envios e comissão

Em **Configuração**:

- **Envio por província** — valor em Kz por província (0 = grátis). Luanda está a 0.
- **Extra envio rápido** — valor somado quando o cliente escolhe envio rápido (actualmente 3 500 Kz).
- **Levantamento** — custo de levantamento em mãos (0 = grátis).
- **Comissão global (%)** — percentagem que a Roque retém sobre as vendas das lojas. A prioridade é: comissão da loja → da categoria → global.
- **Beneficiário e telefone Multicaixa Express** — dados mostrados ao cliente no checkout.

### 4.9 Gerir lojas

Em **Lojas** (/admin):

- **Aprovar** lojas novas que se registaram.
- **Suspender** uma loja esconde-a do site, mas **não apaga nada** — pode ser reactivada. Nunca apagar lojas.
- Gilberto Aqui Tem, Muralha de Mortalhas e Roque Santeiro Express são as lojas activas actuais; as restantes estão suspensas de forma reversível.

### 4.10 Serviços e marcações

1. Em **Serviços e marcações**, criar o serviço com nome, categoria (barbearia, salão, maquilhagem, unhas, etc.), descrição, preço, duração e fotografias (máx. 6).
2. Os clientes **agendam** (não compram) — escolhem data e hora.
3. Confirmar ou cancelar cada marcação neste painel. O cliente pode continuar a conversa pelo WhatsApp.

### 4.11 Moderar avaliações

Em **Avaliações**: ocultar avaliações abusivas, manter ou rejeitar denúncias. Avaliações verificadas vêm de compras reais.

### 4.12 AMARROS (consignação)

Produtos que particulares entregam à Roque para vender. Em **AMARROS**: analisar os artigos propostos, aprovar para publicação ou rejeitar, e acompanhar os vendidos.

### 4.13 Roque Partners

Gestão de afiliados, agentes comerciais e representantes regionais: aprovar candidaturas, acompanhar comissões e estados.

### 4.14 Gerir a equipa (só admin geral)

Em **Equipa / Admins** (/admin/equipa):

- **Dar acesso**: introduzir o e-mail da pessoa. Se ainda não tiver conta no site, fica como "convite pendente" e o acesso é activado automaticamente quando ela se registar e confirmar o e-mail.
- **Retirar acesso** com um clique.
- Membros da equipa têm acesso a quase tudo — só dar acesso a pessoas de confiança total.

### 4.15 Central financeira

Fluxo dos valores: pendente → em análise → aprovado → em processamento → pago (ou rejeitado). Serve para controlar o que foi recebido e o que falta repassar às lojas.

---

## 5. Regras de ouro

1. **Nunca confirmar pagamento sem comprovativo válido.** Em caso de dúvida, esperar.
2. **Nunca apagar lojas nem produtos** — suspender ou desactivar, que é reversível.
3. **Não alterar preços do Gilberto Aqui Tem nem da Muralha de Mortalhas** sem combinar com o Matias.
4. Promoções mexem no preço real — tirar a promoção quando a campanha acabar.
5. O número de WhatsApp, o IBAN e os dados Multicaixa só mudam por decisão do Matias.
6. Dados de clientes (nomes, telefones, moradas) são confidenciais.

## 6. Dados operacionais actuais

| Item | Valor |
|---|---|
| IBAN para transferências | AO06 0005 0000 0626 9321 1011 5 |
| Titular | MATIAS DOMINGOS |
| WhatsApp de vendas | +244 926 115 419 (editável em Configuração) |
| Envio em Luanda | Grátis |
| Envio rápido | +3 500 Kz |
| Site | roquesanteiroexpress.netlify.app (domínio roquesanteiroexpress.com em migração) |
