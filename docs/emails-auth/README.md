# E-mails do login (Supabase Auth) e como ligar o e-mail

Os três modelos desta pasta vão para o painel do Supabase, em
**Authentication → Emails → Templates**, no projeto `mentoria`. Cada um tem o assunto
(`*.assunto.txt`) e o HTML (`*.html`).

| Arquivo | Modelo no painel |
|---|---|
| `confirmar_cadastro` | Confirm signup |
| `redefinir_senha` | Reset password |
| `trocar_email` | Change email address |

Antes de colar, troque `NOME_DA_PLATAFORMA` pelo nome escolhido pela Odília. Os
marcadores `{{ .ConfirmationURL }}`, `{{ .Email }}` e `{{ .NewEmail }}` ficam como estão.
Os arquivos saem de `modeloDoAuth` (`src/lib/email/modelos.ts`), e um teste confere que
os dois não divergem.

## Ligar o e-mail quando o domínio chegar

Nada disto foi feito ainda. Cada passo em produção espera o sim do João.

1. **Vercel:** adicionar o domínio (e `www`) ao projeto `mentoria` e apontar o DNS.
2. **Resend:** adicionar o domínio de envio (o próprio domínio ou `mail.dominio`) e criar
   no DNS os registros que o Resend mostrar (SPF, DKIM, MX de retorno), mais um DMARC
   simples (`v=DMARC1; p=none`).
3. **Variáveis na Vercel** (sensíveis):
   - `RESEND_API_KEY`: a chave do Resend, em Production e Preview.
   - `EMAIL_FROM`: `Nome <nao-responda@dominio>`, em Production e Preview.
   - `EMAIL_REPLY_TO` (opcional): o e-mail de suporte da operadora.
   - `APP_URL`: `https://dominio`, em Production.
   - `EMAIL_DESTINO_TESTE`: uma caixa de teste, **obrigatória no Preview** (o Preview grava
     no banco de produção; sem ela, o Preview não manda nada). Em Production, deixá-la
     enquanto testa faz todo e-mail ir para ela; apagar para ligar de verdade.
4. **Supabase Auth, SMTP próprio:** host `smtp.resend.com`, porta 465, usuário `resend`,
   senha = chave do Resend, remetente `nao-responda@dominio`.
5. **Supabase Auth, modelos:** colar os três desta pasta com o nome preenchido.
6. **Supabase Auth, endereços:** Site URL = `https://dominio`; Redirect URLs com
   `https://dominio/**` (manter o da Vercel enquanto ele existir).
7. **Teste:** com `EMAIL_DESTINO_TESTE` em Production, aprovar um cadastro de teste, mandar
   uma mensagem no chat e marcar uma sessão para dali a 1 h; conferir cada e-mail na caixa
   de teste e a nota no mail-tester. Depois, apagar `EMAIL_DESTINO_TESTE` e publicar.

## O que sai pelo app (Resend)

| E-mail | Quando | Chave (`notifications.idempotency_key`) |
|---|---|---|
| Cadastro aprovado | depois da aprovação na fila | `signup_approved_{userId}` |
| Cadastro não aprovado | depois da recusa (sem o motivo) | só no Resend: `signup_rejected_{pedidoId}` |
| Lembrete de 24 h | `send-reminders`, de 24 h a 3 h antes | `reminder24_{bookingId}_{userId}` |
| Lembrete de 1 h | `send-reminders`, na última hora | `reminder1_{bookingId}_{userId}` |
| Mensagem nova | depois da mensagem, no máximo 1 a cada 3 h por conversa | `msg_{destinatário}_{remetente}_{janela}` |

Todos respeitam `notif_prefs.email` e conta ativa. O texto da mensagem do chat não vai no
e-mail.
