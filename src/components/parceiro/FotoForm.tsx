"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { FotoDoParceiro } from "@/components/profissional/FotoDoParceiro";
import { Button } from "@/components/ui/Button";
import { FormFeedback } from "@/components/ui/FormFeedback";
import { Icone } from "@/components/ui/Icone";
import { FORM_INICIAL } from "@/lib/forms";
import { reduzirFoto } from "@/lib/imagem/reduzir";
import { salvarFotoAcao, tirarFotoAcao } from "@/lib/parceiro/acoes";
import { LADO_MAIOR_DA_FOTO, problemaNaFoto } from "@/lib/parceiro/foto";

/**
 * A foto que o Profissional vê na vitrine, do tamanho e com o recorte da
 * vitrine — o Parceiro escolhe vendo exatamente o resultado.
 *
 * A imagem é reduzida aqui, no navegador, antes de subir: foto de celular tem
 * de 3 a 10 MB e a Server Action aceita 1 MB. A prévia mostra a versão reduzida,
 * a mesma que vai ser salva.
 */
export function FotoForm({ nome, foto }: { nome: string; foto: string | null }) {
  const [estadoSalvar, salvar, salvando] = useActionState(salvarFotoAcao, FORM_INICIAL);
  const [estadoTirar, tirar, tirando] = useActionState(tirarFotoAcao, FORM_INICIAL);
  const [escolhida, setEscolhida] = useState<{ arquivo: File; previa: string } | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  // Libera a prévia da memória quando troca ou quando a tela sai.
  useEffect(() => {
    if (escolhida === null) return;
    return () => URL.revokeObjectURL(escolhida.previa);
  }, [escolhida]);

  const ocupado = preparando || salvando || tirando;
  const ultimo = estadoTirar.ok !== null || estadoTirar.erro !== null ? estadoTirar : estadoSalvar;

  async function aoEscolher(evento: React.ChangeEvent<HTMLInputElement>) {
    const original = evento.target.files?.[0];
    evento.target.value = "";
    if (original === undefined) return;
    setErroLocal(null);
    if (!original.type.startsWith("image/")) {
      setErroLocal("Escolha um arquivo de imagem.");
      return;
    }
    setPreparando(true);
    try {
      const reduzida = await reduzirFoto(original, LADO_MAIOR_DA_FOTO);
      const problema = problemaNaFoto(reduzida.type, reduzida.size);
      if (problema !== null) {
        setErroLocal(problema);
        return;
      }
      const arquivo = new File([reduzida], "foto.jpg", { type: "image/jpeg" });
      setEscolhida({ arquivo, previa: URL.createObjectURL(reduzida) });
    } catch {
      setErroLocal("Não consegui abrir essa imagem. Tente outra, em JPG ou PNG.");
    } finally {
      setPreparando(false);
    }
  }

  function aoSalvar() {
    if (escolhida === null) return;
    const form = new FormData();
    form.set("foto", escolhida.arquivo);
    startTransition(() => {
      salvar(form);
      setEscolhida(null);
    });
  }

  function aoTirar() {
    startTransition(() => tirar());
  }

  const mostrando = escolhida?.previa ?? foto;

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="w-full max-w-[220px] shrink-0 self-center sm:self-start">
        <FotoDoParceiro
          nome={nome || "Você"}
          foto={mostrando}
          className="rounded-[22px] ring-1 ring-line"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="text-[13.5px] leading-[1.5] text-stone-dark">
          É a primeira coisa que aparece na busca, em tamanho grande. Uma foto sorrindo, de frente
          e com o rosto bem iluminado faz muita diferença.
        </p>
        <ul className="flex flex-col gap-1.5 text-[12.5px] text-stone">
          <Dica>Rosto na parte de cima da foto, sem óculos escuros.</Dica>
          <Dica>Fundo simples e luz natural, de preferência.</Dica>
          <Dica>Foto em pé (retrato) fica melhor no cartão.</Dica>
        </ul>

        {erroLocal !== null ? (
          <FormFeedback erro={erroLocal} ok={null} credencial={null} />
        ) : (
          escolhida === null && <FormFeedback erro={ultimo.erro} ok={ultimo.ok} credencial={null} />
        )}

        <input
          ref={entrada}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          className="sr-only"
          onChange={aoEscolher}
          disabled={ocupado}
          aria-label="Escolher foto"
        />

        <div className="flex flex-wrap gap-2">
          {escolhida !== null ? (
            <>
              <Button type="button" onClick={aoSalvar} disabled={ocupado}>
                <Icone nome="check" tamanho={15} />
                {salvando ? "Salvando…" : "Usar esta foto"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEscolhida(null)}
                disabled={ocupado}
              >
                Cancelar
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant={foto === null ? "primary" : "ghost"}
                onClick={() => entrada.current?.click()}
                disabled={ocupado}
              >
                <Icone nome="user" tamanho={15} />
                {preparando ? "Preparando…" : foto === null ? "Escolher foto" : "Trocar foto"}
              </Button>
              {foto !== null && (
                <Button type="button" variant="ghost" onClick={aoTirar} disabled={ocupado}>
                  {tirando ? "Tirando…" : "Tirar foto"}
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Dica({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-1.5">
      <Icone nome="check" tamanho={14} className="mt-[2px] text-accent" />
      <span>{children}</span>
    </li>
  );
}
