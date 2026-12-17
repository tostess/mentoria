import { describe, expect, it } from "vitest";
import { MAX_SESSAO_PADRAO, modoDaConexao, opcoesDaConexao } from "./modo";

const transacao =
  "postgresql://postgres.ref:senha@aws-0-sa-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true";
const sessao =
  "postgresql://postgres.ref:senha@aws-0-sa-east-1.pooler.supabase.com:5432/postgres";
const direta = "postgresql://postgres:senha@db.ref.supabase.co:5432/postgres";
const local = "postgres://postgres:postgres@127.0.0.1:54322/postgres";

describe("modoDaConexao", () => {
  it("reconhece o pooler de transação pela porta ou pelo parâmetro", () => {
    expect(modoDaConexao(transacao)).toBe("transacao");
    expect(
      modoDaConexao(
        "postgresql://u:p@aws-0-sa-east-1.pooler.supabase.com:6543/postgres",
      ),
    ).toBe("transacao");
    expect(modoDaConexao("postgres://u:p@localhost:5432/db?pgbouncer=true")).toBe(
      "transacao",
    );
  });

  it("reconhece o pooler de sessão pelo host do Supabase na 5432", () => {
    expect(modoDaConexao(sessao)).toBe("sessao");
  });

  it("trata o resto como conexão direta", () => {
    expect(modoDaConexao(direta)).toBe("direta");
    expect(modoDaConexao(local)).toBe("direta");
    expect(modoDaConexao("não é url")).toBe("direta");
  });
});

describe("opcoesDaConexao", () => {
  it("mantém o pooler de transação como estava", () => {
    expect(opcoesDaConexao(transacao)).toMatchObject({
      prepare: false,
      max: 1,
      max_pipeline: 0,
    });
  });

  it("não manda consulta em fila fora do pooler de transação", () => {
    expect(opcoesDaConexao(sessao).max_pipeline).toBeUndefined();
    expect(opcoesDaConexao(direta).max_pipeline).toBeUndefined();
  });

  it("abre poucas conexões no pooler de sessão, com prepared statement", () => {
    expect(opcoesDaConexao(sessao)).toMatchObject({
      prepare: true,
      max: MAX_SESSAO_PADRAO,
      idle_timeout: 5,
    });
  });

  it("aceita DATABASE_POOL_MAX entre 1 e 10 no pooler de sessão", () => {
    expect(opcoesDaConexao(sessao, "5").max).toBe(5);
    expect(opcoesDaConexao(sessao, "0").max).toBe(MAX_SESSAO_PADRAO);
    expect(opcoesDaConexao(sessao, "50").max).toBe(MAX_SESSAO_PADRAO);
    expect(opcoesDaConexao(sessao, "abc").max).toBe(MAX_SESSAO_PADRAO);
  });

  it("ignora DATABASE_POOL_MAX fora do pooler de sessão", () => {
    expect(opcoesDaConexao(transacao, "5").max).toBe(1);
    expect(opcoesDaConexao(direta, "5").max).toBe(10);
  });
});
