import PDFDocument from "pdfkit";
import { Document, Packer, Paragraph, TextRun } from "docx";
import mammoth from "mammoth";
import path from "node:path";
export async function readPDF(data: Buffer) {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: new Uint8Array(data) });
  try {
    return (await parser.getText({ pageJoiner: "" })).text;
  } finally {
    await parser.destroy();
  }
}
export async function render(text: string, pdf: boolean) {
  const lines = text.trim().split("\n");
  const heading = (line: string) =>
    line.length > 1 && line.length < 40 && line === line.toUpperCase();
  let buffer: Buffer;
  if (pdf) {
    const doc = new PDFDocument({ size: "A4", margin: 52 });
    const chunks: Buffer[] = [];
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on("data", (c) => chunks.push(c));
      doc.on("error", reject);
      doc.on("end", () => resolve(Buffer.concat(chunks)));
    });
    for (const w of [400, 700])
      doc.registerFont(
        String(w),
        path.join(
          process.cwd(),
          "node_modules/@fontsource/roboto/files",
          "roboto-latin-" + w + "-normal.woff",
        ),
      );
    lines.forEach((v, i) => {
      const h = heading(v) || (!i && v.length < 45 && !v.endsWith(","));
      doc
        .font(h ? "700" : "400")
        .fillColor(h ? "#08625b" : "#192e39")
        .fontSize(!i && h ? 18 : 11)
        .text(v || " ", { lineGap: 3, paragraphGap: 3 });
    });
    doc.end();
    buffer = await done;
  } else {
    buffer = await Packer.toBuffer(
      new Document({
        sections: [
          {
            properties: { page: { size: { width: 11906, height: 16838 } } },
            children: lines.map(
              (v, i) =>
                new Paragraph({
                  spacing: { after: 100 },
                  children: [
                    new TextRun({
                      text: v,
                      font: "Arial",
                      size: i === 0 && !v.endsWith(",") ? 32 : 22,
                      bold: heading(v),
                      color: heading(v) ? "08625B" : "192E39",
                    }),
                  ],
                }),
            ),
          },
        ],
      }),
    );
  }
  const recovered = pdf
    ? await readPDF(buffer)
    : (await mammoth.extractRawText({ buffer })).value;
  const normalize = (s: string) => s.normalize("NFKC").replace(/\s/g, "");
  if (normalize(recovered) !== normalize(text))
    throw Error(
      "Text recovery failed. Check special characters or try another format.",
    );
  return buffer;
}
