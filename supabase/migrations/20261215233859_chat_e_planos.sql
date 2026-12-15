CREATE TABLE "chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"professional_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"body" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chat_messages_body_size" CHECK (char_length("chat_messages"."body") between 1 and 4000),
	CONSTRAINT "chat_messages_sender_is_party" CHECK ("chat_messages"."sender_id" = "chat_messages"."partner_id" or "chat_messages"."sender_id" = "chat_messages"."professional_id")
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "goal_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"goal_id" uuid NOT NULL,
	"text" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"done_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_steps_text_size" CHECK (char_length("goal_steps"."text") between 1 and 500)
);
--> statement-breakpoint
ALTER TABLE "goal_steps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "booking_id" uuid;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_professional_id_profiles_id_fk" FOREIGN KEY ("professional_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_sender_id_profiles_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_steps" ADD CONSTRAINT "goal_steps_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_steps" ADD CONSTRAINT "goal_steps_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chat_messages_pair_created_idx" ON "chat_messages" USING btree ("partner_id","professional_id","created_at");--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "goals_parceiro_le_os_que_criou" ON "goals" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("goals"."created_by" = auth.uid() and auth_role() = 'partner');--> statement-breakpoint
CREATE POLICY "goals_parceiro_cria_para_quem_atendeu" ON "goals" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("goals"."created_by" = auth.uid() and auth_role() = 'partner'
        and "goals"."status" = 'active'
        and exists (
  select 1 from bookings b
  where b.partner_id = auth.uid() and b.professional_id = "goals"."professional_id"
    and b.status in ('confirmed','done')
)
        and exists (select 1 from profiles pr where pr.id = "goals"."professional_id" and pr.org_id = "goals"."org_id")
        and ("goals"."booking_id" is null or exists (
          select 1 from bookings b2 where b2.id = "goals"."booking_id"
            and b2.partner_id = auth.uid() and b2.professional_id = "goals"."professional_id"
        )));--> statement-breakpoint
CREATE POLICY "chat_messages_os_dois_leem" ON "chat_messages" AS PERMISSIVE FOR SELECT TO "authenticated" USING (auth.uid() = "chat_messages"."partner_id" or auth.uid() = "chat_messages"."professional_id");--> statement-breakpoint
CREATE POLICY "chat_messages_envia_com_mentoria_confirmada" ON "chat_messages" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("chat_messages"."sender_id" = auth.uid() and "chat_messages"."read_at" is null
        and exists (
  select 1 from bookings b
  where b.partner_id = "chat_messages"."partner_id" and b.professional_id = "chat_messages"."professional_id"
    and b.status in ('confirmed','done')
));--> statement-breakpoint
CREATE POLICY "chat_messages_quem_recebe_marca_lida" ON "chat_messages" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((auth.uid() = "chat_messages"."partner_id" or auth.uid() = "chat_messages"."professional_id") and "chat_messages"."sender_id" <> auth.uid()) WITH CHECK ((auth.uid() = "chat_messages"."partner_id" or auth.uid() = "chat_messages"."professional_id") and "chat_messages"."sender_id" <> auth.uid());--> statement-breakpoint
CREATE POLICY "goal_steps_do_dono_do_plano" ON "goal_steps" AS PERMISSIVE FOR ALL TO "authenticated" USING (exists (select 1 from goals g where g.id = "goal_steps"."goal_id" and g.professional_id = auth.uid())) WITH CHECK (exists (select 1 from goals g where g.id = "goal_steps"."goal_id" and g.professional_id = auth.uid()));--> statement-breakpoint
CREATE POLICY "goal_steps_parceiro_le_os_do_plano_que_criou" ON "goal_steps" AS PERMISSIVE FOR SELECT TO "authenticated" USING (exists (select 1 from goals g where g.id = "goal_steps"."goal_id" and g.created_by = auth.uid()));--> statement-breakpoint
CREATE POLICY "goal_steps_parceiro_acrescenta_no_plano_que_criou" ON "goal_steps" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("goal_steps"."created_by" = auth.uid() and "goal_steps"."done_at" is null
        and exists (select 1 from goals g where g.id = "goal_steps"."goal_id" and g.created_by = auth.uid()));--> statement-breakpoint

-- Escrito à mão (o Drizzle não modela privilégio de coluna nem trigger).
-- Chat: mensagem não se edita. Quem recebe só marca `read_at`.
REVOKE UPDATE ON "chat_messages" FROM authenticated, anon;--> statement-breakpoint
GRANT UPDATE ("read_at") ON "chat_messages" TO authenticated;--> statement-breakpoint

-- Plano de ação: quem criou e de qual sessão saiu não se escolhem nem se
-- trocam pelo cliente. No insert vale quem está logado; no update fica o que era.
CREATE OR REPLACE FUNCTION public.fixa_autor_do_plano() RETURNS trigger
  LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  ELSE
    NEW.created_by := OLD.created_by;
    IF TG_TABLE_NAME = 'goals' THEN
      NEW.booking_id := OLD.booking_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "goals_fixa_autor" BEFORE INSERT OR UPDATE ON "goals"
  FOR EACH ROW EXECUTE FUNCTION public.fixa_autor_do_plano();--> statement-breakpoint
CREATE TRIGGER "goal_steps_fixa_autor" BEFORE INSERT OR UPDATE ON "goal_steps"
  FOR EACH ROW EXECUTE FUNCTION public.fixa_autor_do_plano();
