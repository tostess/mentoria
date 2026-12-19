"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useTerms } from "@/components/config/TermsProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Busca, Chip, normalizar } from "@/components/ui/Busca";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icone } from "@/components/ui/Icone";
import { Pill } from "@/components/ui/Pill";
import { CellStack, Table, Td, Th } from "@/components/ui/Table";
import type { UsuarioNaLista } from "@/lib/admin/tipos";
import { ORDEM_DOS_PAPEIS, ehDaOperacao, linkDoUsuario, rotuloDoPapel, type Papel } from "@/lib/admin/usuarios";
import { dia } from "@/lib/formato";

type Filtro = "todos" | Papel;

/**
 * Todas as contas da plataforma, com busca por nome, e-mail ou empresa e
 * filtro por papel. A linha de quem tem página própria leva a ela; a conta da
 * operação é cuidada no cartão ao lado.
 */
export function UsuariosTabela({ usuarios }: { usuarios: UsuarioNaLista[] }) {
  const t = useTerms();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const papeisPresentes = useMemo(
    () => ORDEM_DOS_PAPEIS.filter((p) => usuarios.some((u) => u.papel === p)),
    [usuarios],
  );

  const visiveis = useMemo(() => {
    const termo = normalizar(busca.trim());
    return usuarios.filter((u) => {
      if (filtro !== "todos" && u.papel !== filtro) return false;
      if (termo === "") return true;
      return normalizar([u.nome, u.email, u.empresa ?? ""].join(" ")).includes(termo);
    });
  }, [usuarios, busca, filtro]);

  const limpar = () => {
    setBusca("");
    setFiltro("todos");
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <Busca
          valor={busca}
          aoMudar={setBusca}
          rotulo="Buscar usuário"
          placeholder="Buscar por nome, e-mail ou empresa"
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por papel">
          <Chip ativo={filtro === "todos"} aoClicar={() => setFiltro("todos")}>
            Todos
          </Chip>
          {papeisPresentes.map((p) => (
            <Chip key={p} ativo={filtro === p} aoClicar={() => setFiltro(p)}>
              {rotuloDoPapel({ papel: p, tipoDeConta: null }, t)}
            </Chip>
          ))}
        </div>
      </div>

      {visiveis.length === 0 ? (
        <EmptyState
          icone="search"
          title="Nenhum resultado"
          description={
            busca.trim() === "" ? "Ninguém com este papel." : `Nada encontrado para “${busca.trim()}”.`
          }
          action={
            <Button type="button" variant="ghost" size="sm" onClick={limpar}>
              Limpar filtro
            </Button>
          }
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Pessoa</Th>
              <Th>Papel</Th>
              <Th className="max-sm:hidden">Desde</Th>
              <Th>Acesso</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {visiveis.map((u) => {
              const link = linkDoUsuario(u);
              return (
                <tr
                  key={u.id}
                  className={`group relative transition-colors ${link === null ? "" : "hover:bg-mist focus-within:bg-mist"}`}
                >
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={u.nome} photoUrl={u.foto} size="sm" />
                      <CellStack
                        title={
                          link === null ? (
                            u.nome
                          ) : (
                            <Link
                              href={link}
                              className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline"
                            >
                              {u.nome}
                            </Link>
                          )
                        }
                        sub={u.empresa === null ? u.email : `${u.email} · ${u.empresa}`}
                      />
                    </div>
                  </Td>
                  <Td>
                    <Pill variant={ehDaOperacao(u.papel) ? "accent" : "neutral"}>
                      {rotuloDoPapel(u, t)}
                    </Pill>
                  </Td>
                  <Td className="max-sm:hidden">
                    <span className="font-mono text-[12px] tabular-nums text-stone">{dia(u.criadoEm)}</span>
                  </Td>
                  <Td>
                    <Pill variant={u.ativo ? "on" : "off"}>{u.ativo ? "Ativo" : "Desativado"}</Pill>
                  </Td>
                  <Td align="right" className="w-8">
                    {link !== null && (
                      <Icone
                        nome="chevron-right"
                        className="text-ghost transition-colors group-hover:text-accent"
                      />
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </div>
  );
}
