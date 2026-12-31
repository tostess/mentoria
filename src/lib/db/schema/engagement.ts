import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgPolicy,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole } from "drizzle-orm/supabase";
import { orgs } from "./orgs";
import { profiles } from "./people";
import { partners } from "./partners";
import { bookings } from "./sessions";
import { isStaff } from "./auth";

/**
 * Quota mensal de presente do Parceiro. `period` é `YYYYMM`: a quota **não
 * acumula**, então o período é parte da chave e o mês novo começa zerado sem
 * precisar de job de reset.
 */
export const giftQuotas = pgTable(
  "gift_quotas",
  {
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    period: text("period").notNull(),
    giftsUsed: integer("gifts_used").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.partnerId, t.period] }),
    check("gift_quotas_period_format", sql`${t.period} ~ '^[0-9]{6}$'`),
    check("gift_quotas_gifts_nonneg", sql`${t.giftsUsed} >= 0`),
    pgPolicy("gift_quotas_select_self", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.partnerId} = auth.uid() or ${isStaff()}`,
    }),
  ],
);

/**
 * Horas doadas ou contratadas. A plataforma acompanha, mas **não processa
 * pagamento** — é registro, não folha.
 */
export const partnerHours = pgTable(
  "partner_hours",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id").references(() => bookings.id),
    minutes: integer("minutes").notNull(),
    kind: text("kind").notNull().default("session"),
    occurredOn: date("occurred_on").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("partner_hours_minutes_positive", sql`${t.minutes} > 0`),
    check("partner_hours_kind", sql`${t.kind} in ('session','prep','other')`),
    pgPolicy("partner_hours_select_self", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.partnerId} = auth.uid() or ${isStaff()}`,
    }),
  ],
);

/**
 * Mentoria entre o Parceiro e o Profissional: existe sessão dos dois que foi
 * confirmada ou feita. É a porta do chat e do plano de ação criado pelo
 * Parceiro — antes da primeira confirmação, um não fala com o outro.
 */
const mentoriaConfirmada = (parceiro: unknown, profissional: unknown) => sql`exists (
  select 1 from bookings b
  where b.partner_id = ${parceiro} and b.professional_id = ${profissional}
    and b.status in ('confirmed','done')
)`;

/**
 * Objetivo do Profissional, que é também o **plano de ação**. Escopo da empresa
 * (invariante 9).
 *
 * O plano pode nascer da mentoria: `booking_id` diz de qual sessão, e
 * `created_by` diz quem criou (o próprio Profissional ou o Parceiro que o
 * atendeu). Quem gerencia é sempre o Profissional; o Parceiro lê e acrescenta
 * passos só nos planos que criou.
 */
export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => orgs.id),
    professionalId: uuid("professional_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").notNull().default("active"),
    targetDate: date("target_date"),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
    createdBy: uuid("created_by").references(() => profiles.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("goals_status", sql`${t.status} in ('active','done','dropped')`),
    // Invariante 10: é conteúdo do Profissional, o RH não lê.
    pgPolicy("goals_own", {
      for: "all",
      to: authenticatedRole,
      using: sql`${t.professionalId} = auth.uid()`,
      withCheck: sql`${t.professionalId} = auth.uid()`,
    }),
    pgPolicy("goals_parceiro_le_os_que_criou", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.createdBy} = auth.uid() and auth_role() = 'partner'`,
    }),
    // O `org_id` não vem do cliente: o trigger `goals_org_do_profissional` copia o da
    // pessoa atendida. O Parceiro nem consegue ler esse perfil pela RLS.
    pgPolicy("goals_parceiro_cria_para_quem_atendeu", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${t.createdBy} = auth.uid() and auth_role() = 'partner'
        and ${t.status} = 'active'
        and ${mentoriaConfirmada(sql`auth.uid()`, t.professionalId)}
        and (${t.bookingId} is null or exists (
          select 1 from bookings b2 where b2.id = ${t.bookingId}
            and b2.partner_id = auth.uid() and b2.professional_id = ${t.professionalId}
        ))`,
    }),
  ],
);

/** Passo do plano de ação. O Profissional marca o que fez em `done_at`. */
export const goalSteps = pgTable(
  "goal_steps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    position: integer("position").notNull().default(0),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => profiles.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("goal_steps_text_size", sql`char_length(${t.text}) between 1 and 500`),
    pgPolicy("goal_steps_do_dono_do_plano", {
      for: "all",
      to: authenticatedRole,
      using: sql`exists (select 1 from goals g where g.id = ${t.goalId} and g.professional_id = auth.uid())`,
      withCheck: sql`exists (select 1 from goals g where g.id = ${t.goalId} and g.professional_id = auth.uid())`,
    }),
    pgPolicy("goal_steps_parceiro_le_os_do_plano_que_criou", {
      for: "select",
      to: authenticatedRole,
      using: sql`exists (select 1 from goals g where g.id = ${t.goalId} and g.created_by = auth.uid())`,
    }),
    pgPolicy("goal_steps_parceiro_acrescenta_no_plano_que_criou", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${t.createdBy} = auth.uid() and ${t.doneAt} is null
        and exists (select 1 from goals g where g.id = ${t.goalId} and g.created_by = auth.uid())`,
    }),
  ],
);

/**
 * Chat entre o Parceiro e o Profissional — uma conversa por par, aberta a
 * partir da primeira mentoria confirmada. Só os dois leem: nem RH, nem
 * operadora (invariante 10; a conversa é da mentoria, não da empresa).
 *
 * Mensagem não se edita nem se apaga. Quem recebe só marca `read_at` — o
 * privilégio de coluna em `*_chat.sql` deixa `update` só nessa coluna.
 */
export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    professionalId: uuid("professional_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("chat_messages_body_size", sql`char_length(${t.body}) between 1 and 4000`),
    check(
      "chat_messages_sender_is_party",
      sql`${t.senderId} = ${t.partnerId} or ${t.senderId} = ${t.professionalId}`,
    ),
    index("chat_messages_pair_created_idx").on(t.partnerId, t.professionalId, t.createdAt),
    pgPolicy("chat_messages_os_dois_leem", {
      for: "select",
      to: authenticatedRole,
      using: sql`auth.uid() = ${t.partnerId} or auth.uid() = ${t.professionalId}`,
    }),
    pgPolicy("chat_messages_envia_com_mentoria_confirmada", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${t.senderId} = auth.uid() and ${t.readAt} is null
        and ${mentoriaConfirmada(t.partnerId, t.professionalId)}`,
    }),
    pgPolicy("chat_messages_quem_recebe_marca_lida", {
      for: "update",
      to: authenticatedRole,
      using: sql`(auth.uid() = ${t.partnerId} or auth.uid() = ${t.professionalId}) and ${t.senderId} <> auth.uid()`,
      withCheck: sql`(auth.uid() = ${t.partnerId} or auth.uid() = ${t.professionalId}) and ${t.senderId} <> auth.uid()`,
    }),
  ],
);

/** Check-in 7 dias depois da sessão — mede se a conversa virou ação. */
export const checkins = pgTable(
  "checkins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .unique()
      .references(() => bookings.id, { onDelete: "cascade" }),
    professionalId: uuid("professional_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    progress: smallint("progress"),
    note: text("note"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("checkins_progress_range", sql`${t.progress} between 1 and 5`),
    // A sessão do check-in tem de ser da pessoa (revisão de 26/12/2026).
    pgPolicy("checkins_own", {
      for: "all",
      to: authenticatedRole,
      using: sql`${t.professionalId} = auth.uid()`,
      withCheck: sql`${t.professionalId} = auth.uid() and exists (
        select 1 from bookings b where b.id = ${t.bookingId} and b.professional_id = auth.uid()
      )`,
    }),
  ],
);

/** Invariante 16: `idempotency_key` impede o cron de notificar duas vezes. */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    channel: text("channel").notNull(),
    payload: jsonb("payload"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    readAt: timestamp("read_at", { withTimezone: true }),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("notifications_channel", sql`${t.channel} in ('email','whatsapp','inapp')`),
    pgPolicy("notifications_select_self", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.userId} = auth.uid()`,
    }),
    // Só marcar como lida; o resto é do `service_role`.
    pgPolicy("notifications_update_self", {
      for: "update",
      to: authenticatedRole,
      using: sql`${t.userId} = auth.uid()`,
      withCheck: sql`${t.userId} = auth.uid()`,
    }),
  ],
);

/** Fila de espera por um Parceiro sem vaga. */
export const waitlist = pgTable(
  "waitlist",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => orgs.id),
    professionalId: uuid("professional_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    desiredFrom: timestamp("desired_from", { withTimezone: true }),
    desiredTo: timestamp("desired_to", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("waitlist_select_participants", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.professionalId} = auth.uid() or ${t.partnerId} = auth.uid()`,
    }),
    // Na própria conta e só para Parceiro ativo (revisão de 26/12/2026).
    pgPolicy("waitlist_write_own", {
      for: "all",
      to: authenticatedRole,
      using: sql`${t.professionalId} = auth.uid()`,
      withCheck: sql`${t.professionalId} = auth.uid() and ${t.orgId} = auth_org_id() and exists (
        select 1 from partners p where p.id = ${t.partnerId} and p.status = 'active'
      )`,
    }),
  ],
);

/**
 * Pergunta assíncrona, dentro da janela de 24h depois da sessão. Chat livre
 * fora dessa janela foi descartado — `expires_at` é o que garante isso.
 */
export const asyncQuestions = pgTable(
  "async_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => orgs.id),
    professionalId: uuid("professional_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    answer: text("answer"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Invariante 10: conteúdo de sessão, o RH não lê.
    pgPolicy("async_questions_select_participants", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.professionalId} = auth.uid() or ${t.partnerId} = auth.uid()`,
    }),
  ],
);

/**
 * Invariante 14: o assistente recomenda **pessoas**, nunca horários.
 * Invariante 15: o sinal de demanda que sai daqui é agregado e anônimo — por
 * isso não existe policy de leitura para papel autenticado.
 */
export const suggestionEvents = pgTable(
  "suggestion_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => profiles.id, { onDelete: "set null" }),
    context: jsonb("context"),
    suggestedPartnerIds: uuid("suggested_partner_ids").array(),
    chosenPartnerId: uuid("chosen_partner_id").references(() => partners.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  () => [
    pgPolicy("suggestion_events_select_staff", {
      for: "select",
      to: authenticatedRole,
      using: isStaff(),
    }),
  ],
);
