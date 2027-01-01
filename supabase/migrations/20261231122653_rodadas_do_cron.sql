-- Painel de status (31/12/2026): a última rodada de cada cron, uma linha por cron.
-- Só aditiva: tabela nova, sem tocar em dado existente. Escrita só pelo servidor.
CREATE TABLE "cron_runs" (
	"job" text PRIMARY KEY NOT NULL,
	"last_run_at" timestamp with time zone NOT NULL,
	"last_status" integer NOT NULL,
	"last_ms" integer NOT NULL,
	"last_ok_at" timestamp with time zone,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "cron_runs_failures" CHECK ("cron_runs"."consecutive_failures" >= 0)
);
--> statement-breakpoint
ALTER TABLE "cron_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "cron_runs_select_staff" ON "cron_runs" AS PERMISSIVE FOR SELECT TO "authenticated" USING (auth_role() in ('admin','moderator'));