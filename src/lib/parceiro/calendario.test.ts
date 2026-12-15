import { describe, expect, it } from "vitest";
import {
  andar,
  blocosDoDia,
  diasDaVisao,
  faixaVisivel,
  folgaDoDiaInteiro,
  foraDoAtendimento,
  gradeDoMes,
  livreNoDia,
  semanaDe,
  tituloDoPeriodo,
  type Disponibilidade,
  type SessaoNaGrade,
} from "./calendario";

const sessao = (id: string, dia: string, inicioMin: number, fimMin: number, status = "confirmed"): SessaoNaGrade => ({
  id,
  dia,
  inicioMin,
  fimMin,
  status,
});

// 2026-12-15 é terça-feira.
const DISP: Disponibilidade = {
  regras: [
    { diaDaSemana: 2, inicioMin: 9 * 60, fimMin: 12 * 60, valeDe: null, valeAte: null },
    { diaDaSemana: 2, inicioMin: 14 * 60, fimMin: 17 * 60, valeDe: null, valeAte: null },
    { diaDaSemana: 4, inicioMin: 19 * 60, fimMin: 21 * 60, valeDe: null, valeAte: null },
  ],
  excecoes: [
    { dia: "2026-12-22", tipo: "bloqueio", inicioMin: null, fimMin: null },
    { dia: "2026-12-16", tipo: "extra", inicioMin: 7 * 60, fimMin: 8 * 60 },
  ],
};

describe("semanas e períodos", () => {
  it("semana vai de segunda a domingo", () => {
    expect(semanaDe("2026-12-15")).toEqual([
      "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
    expect(semanaDe("2026-12-20")[0]).toBe("2026-12-14");
  });

  it("semana útil tem cinco dias e dia tem um", () => {
    expect(diasDaVisao("util", "2026-12-15")).toHaveLength(5);
    expect(diasDaVisao("dia", "2026-12-15")).toEqual(["2026-12-15"]);
  });

  it("anda um dia, uma semana ou um mês", () => {
    expect(andar("dia", "2026-12-31", 1)).toBe("2027-01-01");
    expect(andar("semana", "2026-12-15", -1)).toBe("2026-12-08");
    expect(andar("mes", "2026-12-31", 1)).toBe("2027-01-01");
  });

  it("grade do mês cobre o mês todo, de segunda a domingo", () => {
    const grade = gradeDoMes("2026-12-15");
    expect(grade[0]?.[0]).toBe("2026-11-30");
    expect(grade.flat()).toContain("2026-12-31");
    expect(grade.every((s) => s.length === 7)).toBe(true);
  });

  it("título do período atravessa mês e ano", () => {
    expect(tituloDoPeriodo("semana", "2026-12-15")).toBe("14 a 20 de dezembro de 2026");
    expect(tituloDoPeriodo("semana", "2026-12-30")).toBe("28 de dezembro de 2026 a 3 de janeiro de 2027");
    expect(tituloDoPeriodo("mes", "2026-12-15")).toBe("dezembro de 2026");
  });
});

describe("blocosDoDia", () => {
  it("sessões sobrepostas ficam lado a lado", () => {
    const b = blocosDoDia(
      [sessao("a", "2026-12-15", 600, 630, "done"), sessao("b", "2026-12-15", 615, 645, "no_show_professional"), sessao("c", "2026-12-15", 700, 730)],
      "2026-12-15",
    );
    const por = Object.fromEntries(b.map((x) => [x.sessao.id, x]));
    expect([por.a?.col, por.a?.cols]).toEqual([0, 2]);
    expect([por.b?.col, por.b?.cols]).toEqual([1, 2]);
    expect([por.c?.col, por.c?.cols]).toEqual([0, 1]);
  });

  it("cancelada e expirada não aparecem; outro dia também não", () => {
    const b = blocosDoDia(
      [sessao("a", "2026-12-15", 600, 630, "cancelled"), sessao("b", "2026-12-15", 600, 630, "expired"), sessao("c", "2026-12-16", 600, 630)],
      "2026-12-15",
    );
    expect(b).toEqual([]);
  });
});

describe("disponibilidade na grade", () => {
  it("livre do dia vem do motor: regra, extra e folga", () => {
    expect(livreNoDia(DISP, "2026-12-15")).toEqual([
      { inicio: 540, fim: 720 },
      { inicio: 840, fim: 1020 },
    ]);
    expect(livreNoDia(DISP, "2026-12-16")).toEqual([{ inicio: 420, fim: 480 }]);
    expect(livreNoDia(DISP, "2026-12-22")).toEqual([]);
    expect(folgaDoDiaInteiro(DISP, "2026-12-22")).toBe(true);
    expect(folgaDoDiaInteiro(DISP, "2026-12-15")).toBe(false);
  });

  it("fora do atendimento é o complemento dentro da faixa", () => {
    expect(foraDoAtendimento(livreNoDia(DISP, "2026-12-15"), { inicio: 480, fim: 1080 })).toEqual([
      { inicio: 480, fim: 540 },
      { inicio: 720, fim: 840 },
      { inicio: 1020, fim: 1080 },
    ]);
    expect(foraDoAtendimento([], { inicio: 480, fim: 1080 })).toEqual([{ inicio: 480, fim: 1080 }]);
  });

  it("faixa visível nunca é menor que 8h–18h e abre para a noite e a madrugada", () => {
    expect(faixaVisivel({ regras: [], excecoes: [] }, ["2026-12-15"], [])).toEqual({ inicio: 480, fim: 1080 });
    expect(faixaVisivel(DISP, semanaDe("2026-12-15"), [])).toEqual({ inicio: 420, fim: 1260 });
    expect(faixaVisivel(DISP, ["2026-12-15"], [sessao("x", "2026-12-15", 1350, 1380)]).fim).toBe(1380);
  });
});
