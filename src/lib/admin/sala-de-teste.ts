import "server-only";

import { registrarAuditoria } from "@/lib/audit";
import { getSql } from "@/lib/db";
import type { Ator } from "@/lib/ledger/operacoes";

/**
 * Liga ou desliga a sala de teste antecipada (provisória, 17/12/2026).
 *
 * Mexe só na chave `sala_de_teste` dentro de `app_config.flags`, preservando as
 * outras chaves, e grava `audit_logs` na mesma transação (invariante 12). Sem
 * mudança de esquema: `flags` é jsonb desde a Etapa 2; se a linha faltar, nasce.
 */
export async function definirSalaDeTeste(ligada: boolean, ator: Ator): Promise<void> {
  await getSql().begin(async (tx) => {
    const [antes] = await tx<{ value: Record<string, unknown> }[]>`
      select value from app_config where key = 'flags' for update`;
    const anterior = antes?.value?.sala_de_teste === true;

    await tx`
      insert into app_config (key, value, updated_by, updated_at)
      values ('flags', jsonb_build_object('sala_de_teste', ${ligada}::boolean), ${ator.id}, now())
      on conflict (key) do update
        set value = app_config.value || jsonb_build_object('sala_de_teste', ${ligada}::boolean),
            updated_by = excluded.updated_by,
            updated_at = now()`;

    await registrarAuditoria(tx, {
      ator,
      acao: "alterar_sala_de_teste",
      entidade: "app_config",
      entidadeId: null,
      antes: { ligada: anterior },
      depois: { ligada },
    });
  });
}
