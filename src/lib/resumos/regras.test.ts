import { describe, expect, it } from "vitest";
import {
  COMPARTILHAMENTO_PADRAO,
  ehCompartilhamento,
  opcoesDeCompartilhamento,
  podeResumir,
  quemLe,
  resumoAnteriorA,
  sugestaoDosPlanos,
} from "./regras";

const d = (iso: string) => new Date(iso);

describe("podeResumir", () => {
  const agora = d("2026-12-17T15:00:00Z");
  it("sessão confirmada que já começou, ou feita", () => {
    expect(podeResumir({ status: "confirmed", inicio: d("2026-12-17T14:30:00Z") }, agora)).toBe(true);
    expect(podeResumir({ status: "done", inicio: d("2026-12-10T14:30:00Z") }, agora)).toBe(true);
  });
  it("não antes de começar, nem de pedido, cancelada ou falta", () => {
    expect(podeResumir({ status: "confirmed", inicio: d("2026-12-17T15:30:00Z") }, agora)).toBe(false);
    for (const status of ["pending", "cancelled", "expired", "no_show_partner", "no_show_professional"]) {
      expect(podeResumir({ status, inicio: d("2026-12-10T14:30:00Z") }, agora)).toBe(false);
    }
  });
});

describe("compartilhamento", () => {
  it("o padrão é o mesmo Parceiro", () => {
    expect(COMPARTILHAMENTO_PADRAO).toBe("same_partner");
  });
  it("só aceita as três escolhas", () => {
    expect(ehCompartilhamento("next_partner")).toBe(true);
    expect(ehCompartilhamento("private")).toBe(true);
    expect(ehCompartilhamento("todos")).toBe(false);
    expect(ehCompartilhamento(null)).toBe(false);
  });
  it("oferece as três, com o nome de quem atendeu", () => {
    const opcoes = opcoesDeCompartilhamento("Helena", "Parceiro");
    expect(opcoes.map((o) => o.valor)).toEqual(["next_partner", "same_partner", "private"]);
    expect(opcoes[1].rotulo).toContain("Helena");
  });
  it("diz em frase quem lê", () => {
    expect(quemLe("private", "Helena", "Parceiro")).toBe("só você lê");
    expect(quemLe("next_partner", "Helena", "Parceiro")).toContain("próximo Parceiro");
    expect(quemLe("same_partner", "Helena", "Parceiro")).toContain("Helena");
  });
});

describe("resumoAnteriorA", () => {
  const r = (professionalId: string, iso: string) => ({ professionalId, sessaoEm: d(iso) });
  it("pega o mais recente antes da sessão, do mesmo Profissional", () => {
    const resumos = [
      r("ana", "2026-12-01T13:00:00Z"),
      r("ana", "2026-12-10T13:00:00Z"),
      r("bruno", "2026-12-15T13:00:00Z"),
      r("ana", "2026-12-20T13:00:00Z"),
    ];
    expect(resumoAnteriorA(resumos, { professionalId: "ana", inicio: d("2026-12-18T13:00:00Z") })).toBe(
      resumos[1],
    );
  });
  it("nenhum quando não há anterior", () => {
    expect(resumoAnteriorA([r("ana", "2026-12-20T13:00:00Z")], { professionalId: "ana", inicio: d("2026-12-18T13:00:00Z") })).toBeNull();
    expect(resumoAnteriorA([], { professionalId: "ana", inicio: d("2026-12-18T13:00:00Z") })).toBeNull();
  });
  it("o resumo da própria sessão não conta como anterior", () => {
    expect(resumoAnteriorA([r("ana", "2026-12-18T13:00:00Z")], { professionalId: "ana", inicio: d("2026-12-18T13:00:00Z") })).toBeNull();
  });
});

describe("sugestaoDosPlanos", () => {
  it("objetivo e passos por fazer, um por linha", () => {
    expect(
      sugestaoDosPlanos([
        {
          titulo: "Preparar a conversa de promoção",
          passos: [
            { texto: "Listar entregas", feito: false },
            { texto: "Já feito", feito: true },
          ],
        },
      ]),
    ).toBe("Preparar a conversa de promoção\n- Listar entregas");
  });
  it("vazio sem planos", () => {
    expect(sugestaoDosPlanos([])).toBe("");
  });
});
