// lib/email/renderAutoReplyEmail.ts
import type { LeadInquiryType } from "@/db/schema";

export type AutoReplyEmailArgs = {
  name: string;
  inquiryType: LeadInquiryType;
};

const brand = {
  navy: "#1a3d6b",
  navyDeep: "#0f2848",
  teal: "#6EC1E4",
  gold: "#e8a830",
  cream: "#fdfaf5",
  muted: "#5a6880",
  border: "rgba(26,61,107,0.10)",
};

export function renderAutoReplyEmailHtml(args: AutoReplyEmailArgs) {
  const greeting = `Hi ${args.name},`;

  const body =
    args.inquiryType === "SCHOOL" ? renderSchoolBody() : renderParentBody();

  return `
  <div style="background:${brand.cream};padding:24px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
    <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:18px;box-shadow:0 10px 30px rgba(15,40,72,0.10);overflow:hidden;border:1px solid ${brand.border}">

      <div style="background:linear-gradient(135deg, ${brand.teal} 0%, ${brand.navy} 100%);padding:28px 24px;text-align:center">
        <img
          src="https://masteringkriah.com/logo.png"
          alt="Rengini Method"
          style="height:64px;display:block;margin:0 auto 14px"
        />
        <span style="display:inline-block;background:rgba(255,255,255,0.18);color:#fff;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;border-radius:999px;padding:5px 12px">
          Thank you for reaching out
        </span>
      </div>

      <div style="padding:24px 24px 26px">
        <p style="margin:0 0 14px;color:${brand.navy};font-size:14px;font-weight:700">${greeting}</p>
        ${body}

        <hr style="border:none;border-top:1px solid ${brand.border};margin:22px 0 16px" />

        <div>
          <div style="font-size:13px;font-weight:700;color:${brand.navy}">Malky Shapiro</div>
          <div style="font-size:11px;color:${brand.muted}">Rengini Method · (323) 627-5497</div>
        </div>
      </div>
    </div>
  </div>
  `;
}

function renderSchoolBody() {
  return `
    <p style="margin:0;color:${brand.navy};font-size:13px;line-height:1.65">
      Thank you for your interest in bringing the Rengini Method to your school. I will contact you personally within two business days to arrange a private briefing for your administration.
    </p>
  `;
}

function renderParentBody() {
  const notes = [
    "Please tell your child this is not a test; it is simply to see how we can make Hebrew reading easier for them.",
    "Mention the child's age and the exact passage they are reading.",
    "Ensure the child's face is visible in the video.",
    "Note that there is no commitment involved in this assessment or the subsequent consultation.",
  ];

  return `
    <p style="margin:0 0 14px;color:${brand.navy};font-size:13px;line-height:1.65">
      To prepare for our consultation, I need to assess whether your child is a fit for the program. Please complete the following step:
    </p>

    <div style="background:${brand.cream};border:1px solid ${brand.border};border-radius:14px;padding:14px 16px;margin:0 0 16px">
      <p style="margin:0;color:${brand.navy};font-size:13px;line-height:1.65;font-weight:600">
        Have your child read three Pesukim of Chumash or Tehillim that they are unfamiliar with, and send the video to:
      </p>
      <div style="margin-top:10px;font-size:13px;line-height:1.6">
        <div style="color:${brand.navy}">📧 <a href="mailto:malky@masteringkriah.com" style="color:${brand.navy};font-weight:700;text-decoration:none">malky@masteringkriah.com</a></div>
        <div style="color:${brand.navy};margin-top:4px">📱 WhatsApp: <span style="font-weight:700">323-627-5497</span></div>
      </div>
    </div>

    <p style="margin:0 0 8px;color:${brand.navy};font-size:12px;font-weight:700;letter-spacing:0.02em;text-transform:uppercase">
      Important notes for the video
    </p>
    <ul style="margin:0 0 16px;padding:0;list-style:none">
      ${notes
        .map(
          (n) => `
        <li style="display:flex;gap:8px;margin-bottom:8px;color:${brand.navy};font-size:13px;line-height:1.55">
          <span style="color:${brand.gold};font-weight:800;flex-shrink:0">✓</span>
          <span>${n}</span>
        </li>
      `,
        )
        .join("")}
    </ul>

    <p style="margin:0 0 6px;color:${brand.navy};font-size:13px;line-height:1.65;font-weight:600">
      We are here to help your child build accuracy, fluency, and confidence in Hebrew reading — and this can happen in just weeks!
    </p>
    <p style="margin:0;color:${brand.navy};font-size:13px;line-height:1.65">
      I look forward to speaking with you.
    </p>
  `;
}
