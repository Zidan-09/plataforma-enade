import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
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
