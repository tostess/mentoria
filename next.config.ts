import type { NextConfig } from "next";

/**
 * Cabeçalhos de segurança (revisão de 26/12/2026).
 *
 * Sem `frame-ancestors`, qualquer site podia abrir o app num iframe invisível e
 * fazer a operadora clicar em "Agir como" ou "Nova senha" sem ver (clickjacking).
 * Não há CSP completa de propósito: os estilos da marca vão inline no `<html>` e
 * a sala carrega o Daily; uma CSP de scripts pede medição antes.
 */
const BASE = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const NINGUEM_EMOLDURA = [
  ...BASE,
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
];

/**
 * A tela de fim da sala abre **dentro** do iframe do Daily quando a pessoa clica
 * em sair (`redirect_on_meeting_exit`), e de lá manda a janela de cima para a
 * mesma tela (`SairDoIframe`). Os ancestrais são o Daily e o próprio app.
 */
const DENTRO_DO_DAILY = [
  ...BASE,
  { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://*.daily.co" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/((?!sala/[^/]+/fim).*)", headers: NINGUEM_EMOLDURA },
      { source: "/sala/:id/fim", headers: DENTRO_DO_DAILY },
    ];
  },
};

export default nextConfig;
