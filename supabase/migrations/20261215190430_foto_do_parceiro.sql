-- Foto do Parceiro na vitrine (15/12/2026).
--
-- Até aqui `profiles.photo_url` existia, mas nada no app gravava nela: a
-- vitrine só tinha iniciais. Agora o Parceiro envia a própria foto pela tela
-- de perfil.
--
-- Bucket **público** para leitura: a foto é o que o Profissional vê na busca,
-- na sala e na agenda, e `photo_url` vai direto num `<img>` em vários lugares.
-- Link assinado expiraria e obrigaria cada carregador a assinar de novo. O nome
-- do arquivo leva um carimbo de tempo, então trocar a foto troca o link.
--
-- Escrita pelo cliente da sessão, não por `service_role` (mesma linha de
-- `lib/parceiro/acoes.ts`): cada Parceiro só mexe na própria pasta, `<id>/…`,
-- e só quem tem `user_role = partner` no JWT. Tamanho e tipo também são
-- conferidos aqui, não só na tela.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('fotos', 'fotos', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

DROP POLICY IF EXISTS "fotos_parceiro_le_a_propria" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "fotos_parceiro_le_a_propria" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'fotos'
    AND public.auth_role() = 'partner'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
--> statement-breakpoint

DROP POLICY IF EXISTS "fotos_parceiro_envia_a_propria" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "fotos_parceiro_envia_a_propria" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'fotos'
    AND public.auth_role() = 'partner'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
--> statement-breakpoint

DROP POLICY IF EXISTS "fotos_parceiro_apaga_a_propria" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "fotos_parceiro_apaga_a_propria" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'fotos'
    AND public.auth_role() = 'partner'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
