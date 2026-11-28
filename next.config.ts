import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Sem cacheComponents/partialPrefetching: nenhum "use cache" no código
  // (app 100% dinâmica por sessão); as flags experimentais proibiam o
  // `dynamic = "force-dynamic"` das rotas autenticadas e o
  // partialPrefetching exige cacheComponents.
  reactCompiler: true,
  // pdfjs-dist monta seu worker importando pdf.worker.mjs ao lado do
  // próprio módulo; fora do bundle (require nativo) o arquivo existe em
  // node_modules, dentro de .next/dev ele nunca é emitido (falso
  // CORRUPTED no botão de extração).
  serverExternalPackages: ["pdfjs-dist"],
  experimental: {
    // Alinha o parser de Server Actions ao contrato de domínio
    // PDF_MAX_BYTES = 20MB (pdf-validation.ts): uploads maiores que
    // o default de 1MB seriam rejeitados antes da action rodar.
    serverActions: {
      bodySizeLimit: "20mb",
    },
  },
};

export default nextConfig;
