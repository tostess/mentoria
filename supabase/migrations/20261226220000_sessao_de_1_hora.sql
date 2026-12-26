-- Sessão de 1 hora (26/12/2026).
--
-- A sessão passa de 30 minutos para 1 hora, decisão de produto do João.
-- O app sempre grava `duration_min` explícito na reserva (a partir de
-- `DURACAO_DA_SESSAO_MIN`), então isto só alinha o default da coluna à regra
-- nova. Sessões já marcadas ficam como foram marcadas: nada existente muda.
ALTER TABLE "bookings" ALTER COLUMN "duration_min" SET DEFAULT 60;
