export default {
  devIndicators: false,
  serverExternalPackages: ["pdfkit", "pdf-parse", "mammoth", "docx"],
  outputFileTracingIncludes: {
    "/api": [
      "./node_modules/@fontsource/roboto/files/roboto-latin-*-normal.woff",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
    ],
  },
  outputFileTracingExcludes: { "/*": ["./.private/**/*", "./.env*"] },
};
