/**
 * Dispara várias requisições ao mesmo tempo contra um deploy e conta quantas
 * voltam. Serve para reproduzir o travamento do pooler de transação e conferir
 * a correção (ver CLAUDE.md, "Achado na verificação da F4b").
 *
 *   node scripts/check-concorrencia.mts https://<deploy> [quantas] [rota]
 *
 * Padrão: 12 requisições a `/api/health`, 20 s de limite cada. Só lê: a rota
 * de saúde faz `select 1` e não grava nada. Se o Preview tiver proteção, a
 * variável `VERCEL_AUTOMATION_BYPASS_SECRET` vai no cabeçalho de bypass.
 */

const [base, quantasArg = "12", rota = "/api/health"] = process.argv.slice(2);
if (!base) {
  console.error("Uso: node scripts/check-concorrencia.mts https://<deploy> [quantas] [rota]");
  process.exit(2);
}

const quantas = Number.parseInt(quantasArg, 10);
const limiteMs = 20_000;
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const headers: Record<string, string> = { "cache-control": "no-store" };
if (bypass) headers["x-vercel-protection-bypass"] = bypass;

type Resultado = { i: number; status: number | "parou"; ms: number; banco?: boolean };

async function uma(i: number): Promise<Resultado> {
  const inicio = Date.now();
  try {
    const resposta = await fetch(new URL(rota, base), {
      headers,
      signal: AbortSignal.timeout(limiteMs),
    });
    const corpo = await resposta.json().catch(() => null);
    return {
      i,
      status: resposta.status,
      ms: Date.now() - inicio,
      banco: corpo?.database?.ok,
    };
  } catch {
    return { i, status: "parou", ms: Date.now() - inicio };
  }
}

// Aquece a instância, para as simultâneas caírem numa conexão já usada.
const aquecimento = await uma(0);
console.log(`aquecimento: ${aquecimento.status} em ${aquecimento.ms} ms`);

const resultados = await Promise.all(
  Array.from({ length: quantas }, (_, k) => uma(k + 1)),
);
for (const r of resultados) {
  console.log(
    `#${r.i}  ${r.status}  ${r.ms} ms${r.banco === undefined ? "" : `  banco ${r.banco ? "ok" : "FALHA"}`}`,
  );
}

const voltaram = resultados.filter((r) => r.status === 200 && r.banco).length;
console.log(`\n${voltaram} de ${quantas} voltaram com o banco ok.`);
process.exit(voltaram === quantas ? 0 : 1);
