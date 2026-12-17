import nodemailer from "nodemailer";

export async function sendLeadEmail(lead: {
  name: string;
  email: string;
  phone?: string | null;
  referralSource: string;
  message?: string | null;
  inquiryType?: string;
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

  const html = `
    <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; color: #1a3d6b;">
      <h2 style="color: #1a3d6b; border-bottom: 2px solid #e8a830; padding-bottom: 8px;">
        New Lead from Website
      </h2>
      <table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
        <tr>
          <td style="padding: 8px 0; font-weight: bold; width: 160px;">Name</td>
          <td style="padding: 8px 0;">${lead.name}</td>
        </tr>
        <tr style="background: #f8f9fa;">
          <td style="padding: 8px 0; font-weight: bold;">Email</td>
          <td style="padding: 8px 0;"><a href="mailto:${lead.email}">${lead.email}</a></td>
        </tr>
        ${lead.phone ? `
        <tr>
          <td style="padding: 8px 0; font-weight: bold;">Phone</td>
          <td style="padding: 8px 0;">${lead.phone}</td>
        </tr>` : ""}
        <tr style="${lead.phone ? "background: #f8f9fa;" : ""}">
          <td style="padding: 8px 0; font-weight: bold;">Heard about us</td>
          <td style="padding: 8px 0;">${lead.referralSource}</td>
        </tr>
        ${lead.message ? `
        <tr style="background: #f8f9fa;">
          <td style="padding: 8px 4px 8px 0; font-weight: bold; vertical-align: top;">Message</td>
          <td style="padding: 8px 0;">${lead.message.replace(/\n/g, "<br>")}</td>
        </tr>` : ""}
      </table>
      <p style="margin-top: 24px; color: #666; font-size: 13px;">
        This lead was submitted through the Mastering Kriah website contact form.
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: "malky@masteringkriah.com",
    subject: `New ${lead.inquiryType === "SCHOOL" ? "school " : ""}lead: ${lead.name}`,
    html,
    text: [
      `New Lead from Website`,
      ``,
      `Name: ${lead.name}`,
      `Email: ${lead.email}`,
      lead.phone ? `Phone: ${lead.phone}` : null,
      `Heard about us: ${lead.referralSource}`,
      lead.message ? `Message: ${lead.message}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
  });
}
