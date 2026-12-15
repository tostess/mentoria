"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { CONTROLE } from "@/components/ui/Field";
import { FormFeedback } from "@/components/ui/FormFeedback";
import { Icone } from "@/components/ui/Icone";
import { Pill } from "@/components/ui/Pill";
import { useEnvioSemReset } from "@/components/ui/useEnvioSemReset";
import {
  acrescentarPassoAcao,
  marcarPassoAcao,
  mudarStatusDoPlanoAcao,
  removerPassoAcao,
} from "@/lib/planos/acoes";
import { LIMITES_DO_PLANO } from "@/lib/planos/passos";
import type { PlanoNaTela } from "@/lib/planos/tela";

const SITUACAO = {
  active: { rotulo: "Em andamento", variant: "accent" },
  done: { rotulo: "Concluído", variant: "on" },
  dropped: { rotulo: "Deixado de lado", variant: "off" },
} as const;

/**
 * Um plano de ação, com os passos.
 *
 * `dono`: é o Profissional — marca passo, tira passo e muda a situação.
 * `podeAcrescentar`: dono ou Parceiro que criou o plano.
 * Quem não é dono vê os passos marcados, sem caixa clicável.
 */
export function CartaoDoPlano({
  plano,
  dono,
  podeAcrescentar,
}: {
  plano: PlanoNaTela;
  dono: boolean;
  podeAcrescentar: boolean;
}) {
  const feitos = plano.passos.filter((p) => p.feito).length;
  const total = plano.passos.length;
  const situacao = SITUACAO[plano.status];
  const aberto = plano.status === "active";

  return (
    <article className="rounded-[14px] border border-line bg-surface p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className={`text-[16px] ${aberto ? "" : "text-stone"}`}>{plano.titulo}</h3>
          <p className="mt-0.5 text-[12px] text-stone">
            {[plano.origem, plano.prazo].filter(Boolean).join(" · ") || "Sem prazo"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {total > 0 && (
            <span className="font-mono text-[11px] text-stone">
              {feitos}/{total}
            </span>
          )}
          <Pill variant={situacao.variant}>{situacao.rotulo}</Pill>
        </div>
      </header>

      {total > 0 && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-mist" aria-hidden>
          <div className="h-full rounded-full bg-accent" style={{ width: `${(feitos / total) * 100}%` }} />
        </div>
      )}

      {plano.descricao !== null && (
        <p className="mt-3 whitespace-pre-wrap text-[13px] text-ink">{plano.descricao}</p>
      )}

      {total > 0 && (
        <ul className="mt-3 flex flex-col gap-1">
          {plano.passos.map((p) => (
            <PassoDoPlano key={p.id} passo={p} dono={dono && aberto} />
          ))}
        </ul>
      )}

      {podeAcrescentar && aberto && <NovoPasso planoId={plano.id} />}
      {dono && <SituacaoDoPlano planoId={plano.id} status={plano.status} />}
    </article>
  );
}

function PassoDoPlano({ passo, dono }: { passo: PlanoNaTela["passos"][number]; dono: boolean }) {
  const [marcou, aoMarcar, marcando] = useEnvioSemReset(marcarPassoAcao);
  const [removeu, aoRemover, removendo] = useEnvioSemReset(removerPassoAcao);
  const formulario = useRef<HTMLFormElement>(null);
  const erro = marcou.erro ?? removeu.erro;

  if (!dono) {
    return (
      <li className="flex items-start gap-2 text-[13px]">
        {passo.feito ? (
          <Icone nome="check" tamanho={14} className="mt-[3px] shrink-0 text-success" />
        ) : (
          <span aria-hidden className="mt-[5px] h-2.5 w-2.5 shrink-0 rounded-full border border-line2" />
        )}
        <span className={passo.feito ? "text-stone line-through" : "text-ink"}>{passo.texto}</span>
      </li>
    );
  }

  return (
    <li className="group flex flex-col gap-1">
      <div className="flex items-start gap-2">
        <form ref={formulario} onSubmit={aoMarcar} className="flex min-w-0 flex-1 items-start gap-2">
          <input type="hidden" name="passo" value={passo.id} />
          <input type="hidden" name="feito" value={passo.feito ? "0" : "1"} />
          <label className="flex min-w-0 cursor-pointer items-start gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={passo.feito}
              disabled={marcando}
              onChange={() => formulario.current?.requestSubmit()}
              className="mt-[3px] h-4 w-4 shrink-0 accent-accent"
            />
            <span className={passo.feito ? "text-stone line-through" : "text-ink"}>{passo.texto}</span>
          </label>
        </form>
        <form onSubmit={aoRemover}>
          <input type="hidden" name="passo" value={passo.id} />
          <button
            type="submit"
            disabled={removendo}
            aria-label={`Tirar o passo: ${passo.texto}`}
            className="rounded-[6px] p-1 text-faint opacity-60 transition hover:bg-mist hover:text-danger group-hover:opacity-100"
          >
            <Icone nome="x" tamanho={13} />
          </button>
        </form>
      </div>
      {erro !== null && <FormFeedback erro={erro} ok={null} credencial={null} />}
    </li>
  );
}

function NovoPasso({ planoId }: { planoId: string }) {
  const [estado, aoEnviar, enviando] = useEnvioSemReset(acrescentarPassoAcao);
  const [texto, setTexto] = useState("");

  const [visto, setVisto] = useState(estado);
  if (visto !== estado) {
    setVisto(estado);
    if (estado.ok !== null) setTexto("");
  }

  function enviar(e: FormEvent<HTMLFormElement>) {
    if (texto.trim() === "") {
      e.preventDefault();
      return;
    }
    aoEnviar(e);
  }

  return (
    <form onSubmit={enviar} className="mt-3 flex flex-col gap-2">
      <input type="hidden" name="plano" value={planoId} />
      <div className="flex gap-2">
        <label htmlFor={`passo-${planoId}`} className="sr-only">
          Novo passo
        </label>
        <input
          id={`passo-${planoId}`}
          name="texto"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={LIMITES_DO_PLANO.passo}
          placeholder="Acrescentar um passo"
          disabled={enviando}
          className={`${CONTROLE} py-2`}
        />
        <Button type="submit" variant="ghost" size="sm" disabled={enviando || texto.trim() === ""}>
          <Icone nome="plus" tamanho={14} />
          Passo
        </Button>
      </div>
      {estado.erro !== null && <FormFeedback erro={estado.erro} ok={null} credencial={null} />}
    </form>
  );
}

function SituacaoDoPlano({ planoId, status }: { planoId: string; status: PlanoNaTela["status"] }) {
  const [estado, aoEnviar, enviando] = useEnvioSemReset(mudarStatusDoPlanoAcao);
  const opcoes =
    status === "active"
      ? [
          { valor: "done", rotulo: "Concluir plano" },
          { valor: "dropped", rotulo: "Deixar de lado" },
        ]
      : [{ valor: "active", rotulo: "Reabrir" }];

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
      <div className="flex flex-wrap gap-2">
        {opcoes.map((o) => (
          <form key={o.valor} onSubmit={aoEnviar}>
            <input type="hidden" name="plano" value={planoId} />
            <input type="hidden" name="status" value={o.valor} />
            <Button type="submit" variant="ghost" size="sm" disabled={enviando}>
              {o.rotulo}
            </Button>
          </form>
        ))}
      </div>
      {estado.erro !== null && <FormFeedback erro={estado.erro} ok={null} credencial={null} />}
    </div>
  );
}
