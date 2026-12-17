# Análise de UX — 17/12/2026

Pedido do João: aplicar a skill de análise de UX ao Mentoria e publicar em produção para testar no
celular. Foco em Profissional e Parceiro, que usam no celular.

## O que apps parecidos mostram

| Achado | Fonte |
|---|---|
| Menu escondido atrás do botão de três linhas reduz o uso da navegação no celular: 44% num site só com menu escondido contra 89% num site com navegação à vista | [NN/g](https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/) |
| Em plataformas de mentoria corporativa, a queixa mais comum é navegação com cliques demais para achar agenda e materiais; os lembretes são elogiados ("Regular notifications kept us accountable") | [Capterra — MentorcliQ](https://capterra.com/p/146511/MentorcliQ-Employee-Mentoring/reviews/) |
| Quem é mentorado elogia achar mentor fácil e a conversa de apresentação; reclama de formulário de cadastro com validação que falha | [Trustpilot — MentorCruise](https://br.trustpilot.com/review/mentorcruise.com) |
| No Brasil, reclamação típica de mentoria é perder a continuidade: sem próxima sessão marcada e sem saber quantas faltam | [Reclame Aqui](https://www.reclameaqui.com.br/pra-carreiras/mentoria-com-gaps-desde-o-inicio-oportunidades-de-correcao-sem-solucao-e-falta-de-agendamento-da-continuidade_4wku8ALmdrQEJE6s/) |
| 82% das pessoas marcam horário pelo celular; lembrete por mensagem é aberto muito mais que e-mail (dado do fornecedor) | [Acuity](https://acuityscheduling.com/learn/mobile-appointment-scheduling-best-practices) |

## Feito nesta rodada (sem migração)

1. **Barra de abas no celular** (Profissional e Parceiro): Início, Parceiros/Agenda, Agenda/Sessões,
   Conversas e "Mais", que abre o menu completo. `abasFor` em `lib/roles.ts`.
2. **Número de mensagens não lidas** na aba Conversas (`contarNaoLidas`, PostgREST no layout).
3. **Saldo de fichas no topo do celular**, ao lado do menu, levando a `/fichas` (antes só aparecia
   abrindo o menu).
4. **Horários com tamanho de dedo**: botões de horário com 44px de altura no celular; botão de
   agendar com 48px; o cartão de confirmação não fica mais escondido sob a barra do topo ao rolar.
5. **Salvar no calendário** (Google Agenda ou `.ics` para iPhone/Outlook, com lembrete 15 min antes):
   na confirmação do agendamento, na próxima sessão do início, na agenda do Profissional e nas
   próximas sessões do Parceiro. `lib/agenda-externa`, puro, com testes.
6. Itens do menu aberto no celular com área de toque maior.

## Para uma próxima rodada (pedem banco, serviço ou regra)

- Lembrete por WhatsApp (Z-API) ou e-mail 24 h e 1 h antes da sessão (`send-reminders`, chave
  `reminder24_{bookingId}`), já previsto no roteiro.
- Aviso de mensagem nova por e-mail/WhatsApp quando a pessoa está fora da plataforma.
- Depois da sessão, sugerir o próximo horário com o mesmo Parceiro direto na tela de fim (hoje há o
  botão "Marcar outra", que leva à página dele).
- Filtro por área/tema na busca de Parceiros e "próximo horário livre" como ordenação.
- Aplicar a barra de abas e o "Salvar no calendário" também no Colo e no Vínculo.
