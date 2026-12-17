import nodemailer from "nodemailer";
import fs from "node:fs/promises";
import path from "node:path";

export async function sendInvoiceEmail(args: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  pdfBuffer: Buffer;
  filename: string;
}) {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: 465,
    secure: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const logoPath = path.join(process.cwd(), "assets", "logo.png");
  const logoBytes = await fs.readFile(logoPath);

await transporter.sendMail({
  from: process.env.SMTP_USER,
  to: args.to,
  subject: args.subject,
  html: args.html,
  text: args.text,
  attachments: [
    {
      filename: args.filename,
      content: args.pdfBuffer,
      contentType: "application/pdf",
      contentDisposition: "attachment",
    },
  ],
});
}