ALTER POLICY "goals_parceiro_cria_para_quem_atendeu" ON "goals" TO authenticated WITH CHECK ("goals"."created_by" = auth.uid() and auth_role() = 'partner'
        and "goals"."status" = 'active'
        and exists (
  select 1 from bookings b
  where b.partner_id = auth.uid() and b.professional_id = "goals"."professional_id"
    and b.status in ('confirmed','done')
)
        and ("goals"."booking_id" is null or exists (
          select 1 from bookings b2 where b2.id = "goals"."booking_id"
            and b2.partner_id = auth.uid() and b2.professional_id = "goals"."professional_id"
        )));--> statement-breakpoint
-- Escrito à mão. A empresa do plano é a da pessoa atendida, copiada aqui, e
-- não um valor que o cliente manda. SECURITY DEFINER porque o Parceiro não lê
-- o perfil do Profissional pela RLS; a função só copia um campo da linha que
-- já está sendo gravada e não é chamável por RPC (devolve trigger).
CREATE OR REPLACE FUNCTION public.goals_org_do_profissional() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT p.org_id INTO NEW.org_id FROM public.profiles p WHERE p.id = NEW.professional_id;
  ELSE
    NEW.org_id := OLD.org_id;
    NEW.professional_id := OLD.professional_id;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "goals_org_do_profissional" BEFORE INSERT OR UPDATE ON "goals"
  FOR EACH ROW EXECUTE FUNCTION public.goals_org_do_profissional();
