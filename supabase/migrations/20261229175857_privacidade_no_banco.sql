-- Privacidade no banco (revisão de 26/12/2026).
--
-- 1. Políticas de escrita que só conferiam `professional_id = auth.uid()` passam
--    a conferir que a sessão (ou o Parceiro) é mesmo da pessoa. Nenhuma tela
--    escreve nessas tabelas ainda; pela API, dava para avaliar um Parceiro sem
--    ter tido sessão, ou apontar um briefing para a sessão de outro.
-- 2. E-mail e telefone saem da leitura direta de `profiles`. A policy abre o
--    perfil de todo Parceiro ativo a qualquer autenticado, e o dos colegas da
--    mesma empresa: pela API, qualquer pessoa logada lia o contato de todos os
--    Parceiros. RLS decide linha; privilégio de coluna decide coluna.
-- 3. Horas contratadas, cota de presente e quem aprovou saem da leitura direta de
--    `partners`. São da operadora; o servidor lê pela conexão própria.
-- 4. `pg_net` sai: foi instalada só para o teste de 17/12 e deixa o banco fazer
--    chamadas HTTP para fora.
--
-- Atenção para as próximas migrações: coluna nova em `profiles` ou `partners`
-- não fica legível pelo papel autenticado sozinha. Quem a ler pela sessão
-- precisa de `GRANT SELECT ("coluna") ON ... TO authenticated` na mesma migração.
ALTER POLICY "briefings_write_own" ON "briefings" TO authenticated USING ("briefings"."professional_id" = auth.uid()) WITH CHECK ("briefings"."professional_id" = auth.uid() and exists (
        select 1 from bookings b where b.id = "briefings"."booking_id" and b.professional_id = auth.uid()
      ));--> statement-breakpoint
ALTER POLICY "reviews_insert_own" ON "reviews" TO authenticated WITH CHECK ("reviews"."professional_id" = auth.uid() and exists (
        select 1 from bookings b
         where b.id = "reviews"."booking_id" and b.professional_id = auth.uid()
           and b.partner_id = "reviews"."partner_id" and b.status = 'done'
      ));--> statement-breakpoint
ALTER POLICY "checkins_own" ON "checkins" TO authenticated USING ("checkins"."professional_id" = auth.uid()) WITH CHECK ("checkins"."professional_id" = auth.uid() and exists (
        select 1 from bookings b where b.id = "checkins"."booking_id" and b.professional_id = auth.uid()
      ));--> statement-breakpoint
ALTER POLICY "waitlist_write_own" ON "waitlist" TO authenticated USING ("waitlist"."professional_id" = auth.uid()) WITH CHECK ("waitlist"."professional_id" = auth.uid() and "waitlist"."org_id" = auth_org_id() and exists (
        select 1 from partners p where p.id = "waitlist"."partner_id" and p.status = 'active'
      ));--> statement-breakpoint
ALTER POLICY "reports_insert_own" ON "reports" TO authenticated WITH CHECK ("reports"."reporter_id" = auth.uid() and "reports"."status" = 'open'
        and "reports"."resolved_by" is null and "reports"."resolved_at" is null);
--> statement-breakpoint
REVOKE SELECT ON "profiles" FROM authenticated;--> statement-breakpoint
GRANT SELECT ("id", "org_id", "role", "name", "photo_url", "timezone", "job_title", "area",
              "notif_prefs", "active", "deleted_at", "created_at")
   ON "profiles" TO authenticated;--> statement-breakpoint
REVOKE SELECT ON "partners" FROM authenticated;--> statement-breakpoint
GRANT SELECT ("id", "status", "headline", "bio", "areas", "skills", "seniority", "buffer_min",
              "max_per_week", "auto_confirm", "engagement", "rating_avg", "rating_count",
              "session_count")
   ON "partners" TO authenticated;--> statement-breakpoint
DROP EXTENSION IF EXISTS pg_net;
