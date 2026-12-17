-- Resumo da sessão anterior (17/12/2026).
--
-- O Profissional escreve, ao fim da sessão, o que ficou combinado e o que ele
-- vai fazer. O resumo é dele: ele escolhe se fica só com ele, se o mesmo
-- Parceiro vê (padrão — ele estava lá) ou se vai também para o Parceiro da
-- sessão seguinte, seja quem for. Só aditiva: uma tabela, uma função de leitura
-- e um trigger. Nada existente muda.
CREATE TABLE "session_summaries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"org_id" uuid NOT NULL,
	"professional_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"session_start_at" timestamp with time zone NOT NULL,
	"agreed" text,
	"next_steps" text,
	"sharing" text DEFAULT 'same_partner' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_summaries_booking_id_unique" UNIQUE("booking_id"),
	CONSTRAINT "session_summaries_sharing" CHECK ("session_summaries"."sharing" in ('private','same_partner','next_partner')),
	CONSTRAINT "session_summaries_tamanho" CHECK (coalesce(char_length("session_summaries"."agreed"), 0) <= 2000 and coalesce(char_length("session_summaries"."next_steps"), 0) <= 2000),
	CONSTRAINT "session_summaries_nao_vazio" CHECK (coalesce(btrim("session_summaries"."agreed"), '') <> '' or coalesce(btrim("session_summaries"."next_steps"), '') <> '')
);
--> statement-breakpoint
ALTER TABLE "session_summaries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "session_summaries" ADD CONSTRAINT "session_summaries_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_summaries" ADD CONSTRAINT "session_summaries_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_summaries" ADD CONSTRAINT "session_summaries_professional_id_profiles_id_fk" FOREIGN KEY ("professional_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_summaries" ADD CONSTRAINT "session_summaries_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "session_summaries_professional_start_idx" ON "session_summaries" USING btree ("professional_id","session_start_at");--> statement-breakpoint

-- Escrito à mão (o Drizzle não modela função nem trigger).
--
-- Quem é o Parceiro da sessão seguinte do Profissional. SECURITY DEFINER porque
-- o Parceiro não enxerga, pela RLS, as sessões do Profissional com outros
-- Parceiros — e "a seguinte" depende delas. A função só responde sobre quem
-- pergunta (`auth.uid()`): sim ou não, sem dizer quem é o outro.
CREATE OR REPLACE FUNCTION public.sou_parceiro_da_sessao_seguinte(p_professional uuid, p_depois timestamptz)
  RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((
    SELECT b.partner_id = auth.uid()
      FROM public.bookings b
     WHERE b.professional_id = p_professional
       AND b.start_at > p_depois
       AND b.status IN ('pending','confirmed','done')
     ORDER BY b.start_at
     LIMIT 1
  ), false);
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.sou_parceiro_da_sessao_seguinte(uuid, timestamptz) FROM public, anon;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.sou_parceiro_da_sessao_seguinte(uuid, timestamptz) TO authenticated;--> statement-breakpoint

CREATE POLICY "session_summaries_do_profissional" ON "session_summaries" AS PERMISSIVE FOR ALL TO "authenticated" USING ("session_summaries"."professional_id" = auth.uid()) WITH CHECK ("session_summaries"."professional_id" = auth.uid());--> statement-breakpoint
CREATE POLICY "session_summaries_parceiro_le_o_compartilhado" ON "session_summaries" AS PERMISSIVE FOR SELECT TO "authenticated" USING (("session_summaries"."sharing" in ('same_partner','next_partner') and "session_summaries"."partner_id" = auth.uid())
        or ("session_summaries"."sharing" = 'next_partner' and public.sou_parceiro_da_sessao_seguinte("session_summaries"."professional_id", "session_summaries"."session_start_at")));--> statement-breakpoint

-- De qual sessão, de quem, com quem e quando são copiados da sessão, e não do
-- formulário. Recusa (42501) sessão que não é de quem escreve, que não foi
-- confirmada ou que ainda não começou. No update, nada disso muda.
-- SECURITY DEFINER pelo mesmo motivo de `goals_org_do_profissional`: só copia
-- campos da sessão da própria pessoa; não é chamável por RPC (devolve trigger).
CREATE OR REPLACE FUNCTION public.resumo_da_sessao() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  b record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT org_id, professional_id, partner_id, start_at, status
      INTO b
      FROM public.bookings
     WHERE id = NEW.booking_id;
    IF NOT FOUND
       OR (auth.uid() IS NOT NULL AND b.professional_id <> auth.uid())
       OR b.status NOT IN ('confirmed','done')
       OR b.start_at > now() THEN
      RAISE EXCEPTION 'resumo só de sessão sua que já começou' USING ERRCODE = '42501';
    END IF;
    NEW.org_id := b.org_id;
    NEW.professional_id := b.professional_id;
    NEW.partner_id := b.partner_id;
    NEW.session_start_at := b.start_at;
    NEW.created_at := now();
  ELSE
    NEW.booking_id := OLD.booking_id;
    NEW.org_id := OLD.org_id;
    NEW.professional_id := OLD.professional_id;
    NEW.partner_id := OLD.partner_id;
    NEW.session_start_at := OLD.session_start_at;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "session_summaries_da_sessao" BEFORE INSERT OR UPDATE ON "session_summaries"
  FOR EACH ROW EXECUTE FUNCTION public.resumo_da_sessao();
