import { createHmac, timingSafeEqual } from "node:crypto";
import type { Role } from "@/lib/auth/claims";

/**
 * O bilhete de volta do "agir como".
 *
 * Quando a operadora entra como outra pessoa, a sessão do navegador passa a
 * ser dessa pessoa — é o único jeito de a tela, o JWT e a RLS mostrarem
 * exatamente o que ela vê (invariante 19: papel vem do token). Para voltar
 * sem senha, fica um cookie assinado dizendo quem era a operadora e como quem
 * ela entrou. Ele só vale:
 *   - com a assinatura certa (HMAC com a chave secreta do servidor);
 *   - antes de expirar (`DURACAO_MS`);
 *   - enquanto a sessão aberta for a da pessoa em nome de quem se entrou —
 *     quem sair e entrar com outra conta no mesmo navegador não herda a volta.
 *
 * Módulo puro: a chave chega por parâmetro, para o teste não precisar de env.
 */

export const COOKIE_AGINDO_COMO = "mentoria_agindo_como";

/** Duas horas: o bastante para testar um fluxo, curto para não esquecer aberto. */
export const DURACAO_MS = 2 * 60 * 60 * 1000;

export type AgindoComo = {
  /** Quem é a operadora de verdade. */
  adminId: string;
  /** Em nome de quem ela entrou. */
  alvoId: string;
  alvoNome: string;
  alvoPapel: Role;
  /** Expiração, em milissegundos desde a época. */
  expira: number;
};

function assinatura(corpo: string, chave: string): string {
  return createHmac("sha256", chave).update(corpo).digest("base64url");
}

export function assinarAgindoComo(dados: AgindoComo, chave: string): string {
  const corpo = Buffer.from(JSON.stringify(dados), "utf8").toString("base64url");
  return `${corpo}.${assinatura(corpo, chave)}`;
}

/** O bilhete, se for válido agora; `null` para qualquer coisa fora do lugar. */
export function lerAgindoComo(
  valor: string | undefined,
  chave: string,
  agora: number = Date.now(),
): AgindoComo | null {
  if (!valor) return null;
  const partes = valor.split(".");
  if (partes.length !== 2) return null;
  const [corpo, recebida] = partes as [string, string];

  const esperada = Buffer.from(assinatura(corpo, chave));
  const veio = Buffer.from(recebida);
  if (esperada.length !== veio.length || !timingSafeEqual(esperada, veio)) return null;

  let dados: unknown;
  try {
    dados = JSON.parse(Buffer.from(corpo, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (typeof dados !== "object" || dados === null) return null;
  const d = dados as Record<string, unknown>;
  if (
    typeof d.adminId !== "string" ||
    typeof d.alvoId !== "string" ||
    typeof d.alvoNome !== "string" ||
    typeof d.alvoPapel !== "string" ||
    typeof d.expira !== "number"
  ) {
    return null;
  }
  if (d.expira <= agora) return null;
  return {
    adminId: d.adminId,
    alvoId: d.alvoId,
    alvoNome: d.alvoNome,
    alvoPapel: d.alvoPapel as Role,
    expira: d.expira,
  };
}

/** Papéis em nome de quem a operadora pode entrar. Nunca outra operadora. */
export const PAPEIS_QUE_ACEITAM_AGIR_COMO: readonly Role[] = ["partner", "professional", "org_admin"];
