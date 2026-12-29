import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { comprarPacote, contaPessoal, operadora } from "./cenario-de-teste";

/**
 * As invariantes de banco, testadas contra o Postgres de verdade.
 *
 * Rodam só quando `DIRECT_URL` existe — em CI sem credencial a suíte inteira
 * é pulada em vez de falhar. Tudo acontece dentro de uma transação que
 * **sempre** sofre rollback: o banco fica exatamente como estava.
 *
 * Testar por SQL e não por camada de aplicação é o ponto. As invariantes 3, 6
 * e 7 dizem que a garantia é do banco; um teste que passasse pelo código não
 * provaria isso.
 */

const url = process.env.DIRECT_URL;
const sql = url ? postgres(url, { max: 1, connect_timeout: 15 }) : null;

afterAll(async () => {
  await sql?.end({ timeout: 5 });
});

const db = sql;
const run = db ? describe : describe.skip;

/** Executa dentro de uma transação e desfaz tudo no fim. */
async function inRollback<T>(fn: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  const sentinel = Symbol("rollback");
  try {
    return await db!.begin(async (tx) => {
      const out = await fn(tx);
      // Abortar de propósito: nada deste teste pode sobreviver.
      throw Object.assign(new Error("rollback"), { sentinel, out });
    });
  } catch (error) {
    if (error && typeof error === "object" && "sentinel" in error && error.sentinel === sentinel) {
      return (error as unknown as { out: T }).out;
    }
    throw error;
  }
}

/** Cenário mínimo: uma empresa, um profissional com carteira, um parceiro. */
async function seed(tx: postgres.TransactionSql) {
  const [org] = await tx<{ id: string }[]>`
    insert into orgs (name) values ('Empresa de Teste') returning id`;

  await tx`insert into org_wallets (org_id) values (${org.id})`;

  const [authUser] = await tx<{ id: string }[]>`
    insert into auth.users (id, instance_id, aud, role, email)
    values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000',
            'authenticated', 'authenticated', ${`pro-${Date.now()}@teste.local`})
    returning id`;

  const [partnerUser] = await tx<{ id: string }[]>`
    insert into auth.users (id, instance_id, aud, role, email)
    values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000',
            'authenticated', 'authenticated', ${`par-${Date.now()}@teste.local`})
    returning id`;

  await tx`
    insert into profiles (id, org_id, role, name, email)
    values (${authUser.id}, ${org.id}, 'professional', 'Pro Teste', 'pro@teste.local')`;

  await tx`
    insert into profiles (id, role, name, email)
    values (${partnerUser.id}, 'partner', 'Parceiro Teste', 'par@teste.local')`;

  await tx`insert into partners (id, status) values (${partnerUser.id}, 'active')`;
  await tx`insert into wallets (user_id, org_id) values (${authUser.id}, ${org.id})`;

  return { orgId: org.id, professionalId: authUser.id, partnerId: partnerUser.id };
}

run("invariante 3 — saldo é derivado do livro-caixa", () => {
  it("o trigger soma o lançamento no saldo e preenche balance_after", async () => {
    const result = await inRollback(async (tx) => {
      const { orgId, professionalId } = await seed(tx);

      await tx`
        insert into wallet_ledger (user_id, org_id, type, amount, balance_after, idempotency_key)
        values (${professionalId}, ${orgId}, 'allocate', 2, 0, ${`t-${Date.now()}-a`})`;

      const [wallet] = await tx<{ balance: number }[]>`
        select balance from wallets where user_id = ${professionalId}`;
      const [entry] = await tx<{ balance_after: number }[]>`
        select balance_after from wallet_ledger where user_id = ${professionalId}`;

      return { saldo: wallet.balance, registrado: entry.balance_after };
    });

    expect(result.saldo).toBe(2);
    // O valor que veio no insert era 0 — quem escreve balance_after é o trigger.
    expect(result.registrado).toBe(2);
  });

  it("saldo não fica negativo: o check derruba a transação", async () => {
    await expect(
      inRollback(async (tx) => {
        const { orgId, professionalId } = await seed(tx);
        await tx`
          insert into wallet_ledger (user_id, org_id, type, amount, balance_after, idempotency_key)
          values (${professionalId}, ${orgId}, 'spend', -1, 0, ${`t-${Date.now()}-b`})`;
      }),
    ).rejects.toThrow(/wallets_balance_nonneg|violates check constraint/i);
  });

  it("livro-caixa é imutável: update é bloqueado", async () => {
    await expect(
      inRollback(async (tx) => {
        const { orgId, professionalId } = await seed(tx);
        await tx`
          insert into wallet_ledger (user_id, org_id, type, amount, balance_after, idempotency_key)
          values (${professionalId}, ${orgId}, 'allocate', 1, 0, ${`t-${Date.now()}-c`})`;
        await tx`update wallet_ledger set amount = 99 where user_id = ${professionalId}`;
      }),
    ).rejects.toThrow(/imutável/i);
  });

  it("livro-caixa é imutável: delete é bloqueado", async () => {
    await expect(
      inRollback(async (tx) => {
        const { orgId, professionalId } = await seed(tx);
        await tx`
          insert into wallet_ledger (user_id, org_id, type, amount, balance_after, idempotency_key)
          values (${professionalId}, ${orgId}, 'allocate', 1, 0, ${`t-${Date.now()}-d`})`;
        await tx`delete from wallet_ledger where user_id = ${professionalId}`;
      }),
    ).rejects.toThrow(/imutável/i);
  });
});

run("invariante 16 — trabalho agendado é idempotente", () => {
  it("idempotency_key repetida é recusada", async () => {
    await expect(
      inRollback(async (tx) => {
        const { orgId, professionalId } = await seed(tx);
        const key = `t-${Date.now()}-dup`;
        for (let i = 0; i < 2; i++) {
          await tx`
            insert into wallet_ledger (user_id, org_id, type, amount, balance_after, idempotency_key)
            values (${professionalId}, ${orgId}, 'allocate', 1, 0, ${key})`;
        }
      }),
    ).rejects.toThrow(/idempotency_key|duplicate key/i);
  });
});

run("invariante 7 — sobreposição é impedida pelo banco", () => {
  const inicio = "2027-03-01T13:00:00Z";

  it("duas sessões do mesmo Parceiro não podem se cruzar", async () => {
    await expect(
      inRollback(async (tx) => {
        const { orgId, professionalId, partnerId } = await seed(tx);
        await tx`
          insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
          values (${orgId}, ${partnerId}, ${professionalId},
                  ${inicio}::timestamptz, ${inicio}::timestamptz + interval '30 min', 'confirmed')`;
        // Começa 15 min depois: cruza.
        await tx`
          insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
          values (${orgId}, ${partnerId}, ${professionalId},
                  ${inicio}::timestamptz + interval '15 min',
                  ${inicio}::timestamptz + interval '45 min', 'pending')`;
      }),
    ).rejects.toThrow(/bookings_no_overlap|conflicting key|exclusion constraint/i);
  });

  it("alongar o fim de uma sessão também é coberto, não só o insert", async () => {
    await expect(
      inRollback(async (tx) => {
        const { orgId, professionalId, partnerId } = await seed(tx);
        const [b] = await tx<{ id: string }[]>`
          insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
          values (${orgId}, ${partnerId}, ${professionalId},
                  ${inicio}::timestamptz, ${inicio}::timestamptz + interval '30 min', 'confirmed')
          returning id`;
        // Sessão seguinte, encostada — válida enquanto a primeira tem 30 min.
        await tx`
          insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
          values (${orgId}, ${partnerId}, ${professionalId},
                  ${inicio}::timestamptz + interval '30 min',
                  ${inicio}::timestamptz + interval '60 min', 'confirmed')`;
        // Empurrar o fim da primeira para 60 min invade a segunda.
        await tx`
          update bookings set end_at = ${inicio}::timestamptz + interval '60 min'
           where id = ${b.id}`;
      }),
    ).rejects.toThrow(/bookings_no_overlap|conflicting key|exclusion constraint/i);
  });

  it("sessão cancelada libera o horário", async () => {
    const ok = await inRollback(async (tx) => {
      const { orgId, professionalId, partnerId } = await seed(tx);
      await tx`
        insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
        values (${orgId}, ${partnerId}, ${professionalId},
                ${inicio}::timestamptz, ${inicio}::timestamptz + interval '30 min', 'cancelled')`;
      await tx`
        insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
        values (${orgId}, ${partnerId}, ${professionalId},
                ${inicio}::timestamptz, ${inicio}::timestamptz + interval '30 min', 'confirmed')`;
      const [r] = await tx<{ n: number }[]>`
        select count(*)::int n from bookings where partner_id = ${partnerId}`;
      return r.n;
    });
    expect(ok).toBe(2);
  });
});

run("invariante 9 — escopo assimétrico no esquema", () => {
  it("Profissional exige org_id", async () => {
    await expect(
      inRollback(async (tx) => {
        const [u] = await tx<{ id: string }[]>`
          insert into auth.users (id, instance_id, aud, role, email)
          values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000',
                  'authenticated', 'authenticated', ${`x-${Date.now()}@teste.local`})
          returning id`;
        await tx`
          insert into profiles (id, role, name, email)
          values (${u.id}, 'professional', 'Sem empresa', 'x@teste.local')`;
      }),
    ).rejects.toThrow(/profiles_org_scope/i);
  });

  it("Parceiro não pode ter org_id", async () => {
    await expect(
      inRollback(async (tx) => {
        const { orgId } = await seed(tx);
        const [u] = await tx<{ id: string }[]>`
          insert into auth.users (id, instance_id, aud, role, email)
          values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000',
                  'authenticated', 'authenticated', ${`y-${Date.now()}@teste.local`})
          returning id`;
        await tx`
          insert into profiles (id, org_id, role, name, email)
          values (${u.id}, ${orgId}, 'partner', 'Parceiro de empresa', 'y@teste.local')`;
      }),
    ).rejects.toThrow(/profiles_org_scope/i);
  });
});

run("invariantes 4 e 8 — o que o papel autenticado não pode escrever", () => {
  it("`authenticated` não tem insert/update/delete nas cinco tabelas travadas", async () => {
    const travadas = ["bookings", "wallets", "wallet_ledger", "org_wallets", "org_ledger"];
    const rows = await db!<{ table_name: string; privilege_type: string }[]>`
      select table_name, privilege_type
        from information_schema.role_table_grants
       where grantee = 'authenticated'
         and table_schema = 'public'
         and table_name = any(${travadas})
         and privilege_type in ('INSERT', 'UPDATE', 'DELETE')`;
    expect(rows).toEqual([]);
  });

  it("o Parceiro não tem privilégio de escrita na coluna `status`", async () => {
    const rows = await db!<{ column_name: string }[]>`
      select column_name
        from information_schema.column_privileges
       where grantee = 'authenticated'
         and table_schema = 'public'
         and table_name = 'partners'
         and privilege_type = 'UPDATE'
       order by column_name`;
    const colunas = rows.map((r) => r.column_name);
    expect(colunas).not.toContain("status");
    expect(colunas).toContain("headline");
  });

  it("o usuário não pode escrever o próprio `role` nem `org_id`", async () => {
    const rows = await db!<{ column_name: string }[]>`
      select column_name
        from information_schema.column_privileges
       where grantee = 'authenticated'
         and table_schema = 'public'
         and table_name = 'profiles'
         and privilege_type = 'UPDATE'`;
    const colunas = rows.map((r) => r.column_name);
    expect(colunas).not.toContain("role");
    expect(colunas).not.toContain("org_id");
    expect(colunas).toContain("name");
  });
});

run("invariante 10 — o RH nunca vê conteúdo de sessão", () => {
  it("nenhuma policy menciona org_admin nas tabelas de conteúdo", async () => {
    const conteudo = ["bookings", "briefings", "reviews", "session_events", "async_questions"];
    const rows = await db!<{ tablename: string; policyname: string }[]>`
      select tablename, policyname
        from pg_policies
       where schemaname = 'public'
         and tablename = any(${conteudo})
         and (coalesce(qual, '') like '%org_admin%'
              or coalesce(with_check, '') like '%org_admin%')`;
    expect(rows).toEqual([]);
  });

  it("RLS está ligada em toda tabela do schema public", async () => {
    const rows = await db!<{ tablename: string }[]>`
      select c.relname as tablename
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`;
    expect(rows).toEqual([]);
  });
});

/**
 * RLS exercitada como usuário de verdade, não por inspeção de catálogo.
 *
 * `set local role authenticated` + `request.jwt.claims` reproduzem exatamente
 * o contexto que o PostgREST monta a partir do JWT. É a diferença entre
 * "nenhuma policy menciona org_admin" e "o RH tentou ler e não veio linha".
 */
async function comoUsuario(
  tx: postgres.TransactionSql,
  claims: { sub?: string; user_role: string; org_id?: string },
) {
  await tx.unsafe(`set local role authenticated`);
  await tx.unsafe(
    `set local request.jwt.claims = ${literal(JSON.stringify({ role: "authenticated", ...claims }))}`,
  );
}

/** Aspas simples escapadas para literal SQL. */
function literal(value: string) {
  return `'${value.replace(/'/g, "''")}'`;
}

async function voltarAoServidor(tx: postgres.TransactionSql) {
  await tx.unsafe(`reset role`);
  await tx.unsafe(`select set_config('request.jwt.claims', '', true)`);
}

run("invariante 10 — comportamento, com RLS ativa", () => {
  it("o RH não enxerga uma única linha de bookings da própria empresa", async () => {
    const visto = await inRollback(async (tx) => {
      const { orgId, professionalId, partnerId } = await seed(tx);
      const [booking] = await tx<{ id: string }[]>`
        insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
        values (${orgId}, ${partnerId}, ${professionalId},
                '2027-04-01T13:00:00Z'::timestamptz,
                '2027-04-01T13:30:00Z'::timestamptz, 'confirmed')
        returning id`;

      // Sem estas duas linhas as asserções de briefing e livro-caixa passariam
      // vazias — tabela sem linha devolve zero por motivo nenhum.
      await tx`
        insert into briefings (booking_id, professional_id, goal)
        values (${booking.id}, ${professionalId}, 'Quero estruturar minha transição')`;
      await tx`
        insert into wallet_ledger (user_id, org_id, type, amount, balance_after, idempotency_key)
        values (${professionalId}, ${orgId}, 'allocate', 2, 0, ${`rh-${Date.now()}`})`;

      const [rh] = await tx<{ id: string }[]>`
        insert into auth.users (id, instance_id, aud, role, email)
        values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000',
                'authenticated', 'authenticated', ${`rh-${Date.now()}@teste.local`})
        returning id`;
      await tx`
        insert into profiles (id, org_id, role, name, email)
        values (${rh.id}, ${orgId}, 'org_admin', 'RH Teste', 'rh@teste.local')`;

      await comoUsuario(tx, { sub: rh.id, user_role: "org_admin", org_id: orgId });
      const bookings = await tx<{ id: string }[]>`select id from bookings`;
      const briefings = await tx<{ id: string }[]>`select id from briefings`;
      const ledger = await tx<{ id: string }[]>`select id from wallet_ledger`;
      await voltarAoServidor(tx);

      return { bookings: bookings.length, briefings: briefings.length, ledger: ledger.length };
    });

    expect(visto).toEqual({ bookings: 0, briefings: 0, ledger: 0 });
  });

  it("o Profissional dono enxerga a própria sessão", async () => {
    const n = await inRollback(async (tx) => {
      const { orgId, professionalId, partnerId } = await seed(tx);
      await tx`
        insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
        values (${orgId}, ${partnerId}, ${professionalId},
                '2027-04-01T13:00:00Z'::timestamptz,
                '2027-04-01T13:30:00Z'::timestamptz, 'confirmed')`;

      await comoUsuario(tx, { sub: professionalId, user_role: "professional", org_id: orgId });
      const rows = await tx<{ id: string }[]>`select id from bookings`;
      await voltarAoServidor(tx);
      return rows.length;
    });

    expect(n).toBe(1);
  });

  it("o Parceiro da sessão também enxerga", async () => {
    const n = await inRollback(async (tx) => {
      const { orgId, professionalId, partnerId } = await seed(tx);
      await tx`
        insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
        values (${orgId}, ${partnerId}, ${professionalId},
                '2027-04-01T13:00:00Z'::timestamptz,
                '2027-04-01T13:30:00Z'::timestamptz, 'confirmed')`;

      await comoUsuario(tx, { sub: partnerId, user_role: "partner" });
      const rows = await tx<{ id: string }[]>`select id from bookings`;
      await voltarAoServidor(tx);
      return rows.length;
    });

    expect(n).toBe(1);
  });
});

/**
 * A agenda do Parceiro é o único lugar em que o papel autenticado escreve. A
 * tela de folgas (F3) depende disso: grava pela sessão dele, e é a policy
 * `partner_exceptions_write_self` que impede a folga de cair na agenda de
 * outro — o `partner_id` vem do JWT na tela, mas um POST forjado mandaria o que
 * quisesse.
 */
run("agenda do Parceiro — escrita pela RLS", () => {
  it("grava e apaga folga na própria agenda, e não toca na de outro Parceiro", async () => {
    const r = await inRollback(async (tx) => {
      const a = await seed(tx);
      const b = await seed(tx);
      const [alheia] = await tx<{ id: string }[]>`
        insert into partner_exceptions (partner_id, day, kind)
        values (${b.partnerId}, '2027-04-01', 'block') returning id`;

      await comoUsuario(tx, { sub: a.partnerId, user_role: "partner" });
      await tx`
        insert into partner_exceptions (partner_id, day, kind)
        values (${a.partnerId}, '2027-04-02', 'block')`;
      const naAlheia = await tx
        .savepoint(async (sp) => {
          await sp`
            insert into partner_exceptions (partner_id, day, kind)
            values (${b.partnerId}, '2027-04-03', 'block')`;
          return null;
        })
        .catch((erro: { code?: string }) => erro.code ?? "erro");
      const apagouAlheia = await tx`delete from partner_exceptions where id = ${alheia.id}`;
      const apagouPropria = await tx`
        delete from partner_exceptions where partner_id = ${a.partnerId}`;
      await voltarAoServidor(tx);

      const [restou] = await tx<{ n: number }[]>`
        select count(*)::int as n from partner_exceptions where id = ${alheia.id}`;
      return {
        naAlheia,
        apagouAlheia: apagouAlheia.count,
        apagouPropria: apagouPropria.count,
        restou: restou.n,
      };
    });

    // 42501: violação da `with check` da policy.
    expect(r).toEqual({ naAlheia: "42501", apagouAlheia: 0, apagouPropria: 1, restou: 1 });
  });
});

run("invariante 9 — isolamento entre empresas concorrentes", () => {
  it("um Profissional não vê o perfil de colaborador de outra empresa", async () => {
    const visto = await inRollback(async (tx) => {
      const a = await seed(tx);
      const b = await seed(tx);

      await comoUsuario(tx, { sub: a.professionalId, user_role: "professional", org_id: a.orgId });
      const rows = await tx<{ id: string }[]>`
        select id from profiles where id = ${b.professionalId}`;
      // O Parceiro ativo, esse sim, é visível — é da plataforma.
      const parceiro = await tx<{ id: string }[]>`
        select id from profiles where id = ${b.partnerId}`;
      await voltarAoServidor(tx);

      return { outraEmpresa: rows.length, parceiro: parceiro.length };
    });

    expect(visto.outraEmpresa).toBe(0);
    expect(visto.parceiro).toBe(1);
  });

  it("e-mail e telefone não saem pela API, nem do Parceiro nem do colega", async () => {
    const r = await inRollback(async (tx) => {
      const a = await seed(tx);
      await comoUsuario(tx, { sub: a.professionalId, user_role: "professional", org_id: a.orgId });
      const tentar = (coluna: "email" | "phone") =>
        tx
          .savepoint(async (sp) => {
            await sp.unsafe(`select ${coluna} from profiles where id = $1`, [a.partnerId]);
            return "leu";
          })
          .catch((erro: { code?: string }) => erro.code ?? "erro");
      const email = await tentar("email");
      const telefone = await tentar("phone");
      const [nome] = await tx<{ name: string }[]>`select name from profiles where id = ${a.partnerId}`;
      await voltarAoServidor(tx);
      return { email, telefone, nome: nome?.name ?? null };
    });

    // 42501: permissão negada para a coluna (migração `privacidade_no_banco`).
    expect(r).toEqual({ email: "42501", telefone: "42501", nome: "Parceiro Teste" });
  });

  it("horas contratadas e cota do Parceiro não saem pela API", async () => {
    const rows = await db!<{ column_name: string }[]>`
      select column_name
        from information_schema.column_privileges
       where grantee = 'authenticated'
         and table_schema = 'public'
         and table_name = 'partners'
         and privilege_type = 'SELECT'`;
    const colunas = rows.map((r) => r.column_name);
    expect(colunas).toContain("headline");
    expect(colunas).not.toContain("contracted_hours_monthly");
    expect(colunas).not.toContain("gift_quota_monthly");
    expect(colunas).not.toContain("approved_by");
  });

  it("só avalia o Parceiro quem teve sessão realizada com ele", async () => {
    const r = await inRollback(async (tx) => {
      const a = await seed(tx);
      const [sessao] = await tx<{ id: string }[]>`
        insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
        values (${a.orgId}, ${a.partnerId}, ${a.professionalId},
                '2026-01-05 12:00+00', '2026-01-05 12:30+00', 'confirmed')
        returning id`;
      await comoUsuario(tx, { sub: a.professionalId, user_role: "professional", org_id: a.orgId });
      const avaliar = () =>
        tx
          .savepoint(async (sp) => {
            await sp`
              insert into reviews (booking_id, professional_id, partner_id, rating)
              values (${sessao.id}, ${a.professionalId}, ${a.partnerId}, 5)`;
            return "gravou";
          })
          .catch((erro: { code?: string }) => erro.code ?? "erro");
      const antes = await avaliar();
      await voltarAoServidor(tx);
      await tx`update bookings set status = 'done' where id = ${sessao.id}`;
      await comoUsuario(tx, { sub: a.professionalId, user_role: "professional", org_id: a.orgId });
      const depois = await avaliar();
      await voltarAoServidor(tx);
      return { antes, depois };
    });

    expect(r).toEqual({ antes: "42501", depois: "gravou" });
  });

  it("a carteira é só do dono, nem para colega da mesma empresa", async () => {
    const n = await inRollback(async (tx) => {
      const { orgId, professionalId } = await seed(tx);
      const [colega] = await tx<{ id: string }[]>`
        insert into auth.users (id, instance_id, aud, role, email)
        values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000',
                'authenticated', 'authenticated', ${`col-${Date.now()}@teste.local`})
        returning id`;
      await tx`
        insert into profiles (id, org_id, role, name, email)
        values (${colega.id}, ${orgId}, 'professional', 'Colega', 'col@teste.local')`;

      await comoUsuario(tx, { sub: colega.id, user_role: "professional", org_id: orgId });
      const rows = await tx<{ user_id: string }[]>`
        select user_id from wallets where user_id = ${professionalId}`;
      await voltarAoServidor(tx);
      return rows.length;
    });

    expect(n).toBe(0);
  });
});

run("perfil do Profissional visto pelo Parceiro — view partner_professionals", () => {
  async function comSessao(tx: postgres.TransactionSql) {
    const base = await seed(tx);
    await tx`update profiles set job_title = 'Analista' where id = ${base.professionalId}`;
    await tx`
      insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
      values (${base.orgId}, ${base.partnerId}, ${base.professionalId},
              '2027-04-01T13:00:00Z'::timestamptz,
              '2027-04-01T13:30:00Z'::timestamptz, 'pending')`;
    return base;
  }

  it("o Parceiro da sessão lê nome, cargo e empresa de quem pediu", async () => {
    const linhas = await inRollback(async (tx) => {
      const { partnerId } = await comSessao(tx);
      await comoUsuario(tx, { sub: partnerId, user_role: "partner" });
      const rows = await tx<{ name: string; job_title: string; org_name: string }[]>`
        select name, job_title, org_name from partner_professionals`;
      await voltarAoServidor(tx);
      return rows;
    });

    expect(linhas).toEqual([{ name: "Pro Teste", job_title: "Analista", org_name: "Empresa de Teste" }]);
  });

  it("não entrega contato: e-mail e telefone ficam fora da view", async () => {
    const colunas = await db!<{ column_name: string }[]>`
      select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'partner_professionals'`;
    const nomes = colunas.map((c) => c.column_name);

    expect(nomes).not.toContain("email");
    expect(nomes).not.toContain("phone");
    expect(nomes).not.toContain("notif_prefs");
  });

  it("outro Parceiro não vê quem não marcou com ele", async () => {
    const n = await inRollback(async (tx) => {
      await comSessao(tx);
      const [outro] = await tx<{ id: string }[]>`
        insert into auth.users (id, instance_id, aud, role, email)
        values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000',
                'authenticated', 'authenticated', ${`par2-${Date.now()}@teste.local`})
        returning id`;
      await tx`insert into profiles (id, role, name, email) values (${outro.id}, 'partner', 'Outro', 'o@teste.local')`;
      await tx`insert into partners (id, status) values (${outro.id}, 'active')`;

      await comoUsuario(tx, { sub: outro.id, user_role: "partner" });
      const rows = await tx`select id from partner_professionals`;
      await voltarAoServidor(tx);
      return rows.length;
    });

    expect(n).toBe(0);
  });

  it("o RH não lê par nenhum daqui (invariante 10)", async () => {
    const n = await inRollback(async (tx) => {
      const { orgId, partnerId } = await comSessao(tx);
      // Mesmo forjando o `sub` do Parceiro, o papel do token é o de RH.
      await comoUsuario(tx, { sub: partnerId, user_role: "org_admin", org_id: orgId });
      const rows = await tx`select id from partner_professionals`;
      await voltarAoServidor(tx);
      return rows.length;
    });

    expect(n).toBe(0);
  });
});

/**
 * A conta pessoal (A1) sob RLS. O avulso é uma empresa de uma pessoa: as
 * policies que já existiam o isolam sem caso especial, e as tabelas novas
 * seguem a mesma regra — cada um vê o próprio pagamento e o próprio lote, a
 * fila de cadastro é só da equipe da operadora, e ninguém autenticado escreve.
 */
run("conta pessoal — comportamento, com RLS ativa", () => {
  async function duasContas(tx: postgres.TransactionSql) {
    const ator = await operadora(tx);
    const a = await contaPessoal(tx, ator, "Avulsa A");
    const b = await contaPessoal(tx, ator, "Avulsa B");
    await comprarPacote(tx, { userId: a.userId, ator, fichas: 4 });
    await comprarPacote(tx, { userId: b.userId, ator, fichas: 1 });
    return { ator, a, b };
  }

  it("o avulso vê o próprio pagamento e o próprio lote, e nada do outro", async () => {
    const visto = await inRollback(async (tx) => {
      const { a, b } = await duasContas(tx);
      await comoUsuario(tx, { sub: a.userId, user_role: "professional", org_id: a.orgId });
      const pagamentos = await tx<{ user_id: string }[]>`select user_id from payments`;
      const lotes = await tx<{ user_id: string }[]>`select user_id from ficha_lots`;
      const perfis = await tx<{ id: string }[]>`
        select id from profiles where id in (${a.userId}, ${b.userId})`;
      await voltarAoServidor(tx);
      return { pagamentos, lotes, perfis };
    });

    expect(visto.pagamentos.map((p) => p.user_id)).toHaveLength(1);
    expect(visto.lotes).toHaveLength(1);
    expect(visto.perfis).toHaveLength(1);
  });

  it("ninguém autenticado escreve em pagamento, lote ou pedido de cadastro", async () => {
    const falhas = await inRollback(async (tx) => {
      const { a } = await duasContas(tx);
      await comoUsuario(tx, { sub: a.userId, user_role: "professional", org_id: a.orgId });
      const tentar = (comando: string) =>
        tx
          .savepoint((sp) => sp.unsafe(comando))
          .then(() => "passou")
          .catch((e: { code?: string }) => e.code ?? "erro");
      const resultado = {
        pagamento: await tentar(`update payments set amount_cents = 1`),
        lote: await tentar(`delete from ficha_lots`),
        cadastro: await tentar(
          `insert into individual_signups (name, email) values ('X', 'x@teste.local')`,
        ),
      };
      await voltarAoServidor(tx);
      return resultado;
    });

    // 42501 é falta de privilégio: a porta está fechada antes da policy.
    expect(falhas).toEqual({ pagamento: "42501", lote: "42501", cadastro: "42501" });
  });

  it("a fila de cadastro é só da equipe da operadora", async () => {
    const visto = await inRollback(async (tx) => {
      const { ator, a } = await duasContas(tx);
      await tx`
        insert into individual_signups (name, email, goal)
        values ('Pedido', ${`pedido-${Date.now()}@teste.local`}, 'Liderança')`;

      await comoUsuario(tx, { sub: a.userId, user_role: "professional", org_id: a.orgId });
      const peloAvulso = await tx`select id from individual_signups`;
      await voltarAoServidor(tx);

      await comoUsuario(tx, { sub: ator.id, user_role: "admin" });
      const pelaOperadora = await tx`select id from individual_signups`;
      await voltarAoServidor(tx);
      return { peloAvulso: peloAvulso.length, pelaOperadora: pelaOperadora.length };
    });

    expect(visto.peloAvulso).toBe(0);
    expect(visto.pelaOperadora).toBeGreaterThanOrEqual(1);
  });

  it("a taxa de utilização não conta conta pessoal", async () => {
    const linhas = await inRollback(async (tx) => {
      const { a } = await duasContas(tx);
      return tx<{ org_id: string }[]>`select org_id from org_usage where org_id = ${a.orgId}`;
    });
    expect(linhas).toHaveLength(0);
  });

  it("o Parceiro não lê empresa de quem é avulso", async () => {
    const linhas = await inRollback(async (tx) => {
      const { a } = await duasContas(tx);
      const { partnerId } = await seed(tx);
      await tx`
        insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status)
        values (${a.orgId}, ${partnerId}, ${a.userId},
                '2027-04-01T13:00:00Z'::timestamptz,
                '2027-04-01T13:30:00Z'::timestamptz, 'pending')`;
      await comoUsuario(tx, { sub: partnerId, user_role: "partner" });
      const rows = await tx<{ name: string; org_name: string | null }[]>`
        select name, org_name from partner_professionals`;
      await voltarAoServidor(tx);
      return rows;
    });
    expect(linhas).toEqual([{ name: "Avulsa A", org_name: null }]);
  });
});
