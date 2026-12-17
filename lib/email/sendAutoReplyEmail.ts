import nodemailer from "nodemailer";
import type { LeadInquiryType } from "@/db/schema";
import { renderAutoReplyEmailHtml } from "@/lib/email/renderAutoReplyEmail";

const AUTO_REPLY_TEXT: Record<LeadInquiryType, string> = {
  SCHOOL: `Thank you for your interest in bringing the Rengini Method to your school. Malky will contact you personally within two business days to arrange a private briefing for your administration.`,
  PARENT: `Thank you for reaching out. To prepare for our consultation, I need to assess whether your child is a fit for the program. Please complete the following step:

Have your child read three Pesukim of Chumash or Tehillim that they are unfamiliar with and send the video to me via email at malky@masteringkriah.com or via WhatsApp at 323-627-5497.

Important notes for the video:

  - Please tell your child this is not a test; it is simply to see how we can make Hebrew reading easier for them.
  - Mention the child's age and the exact passage they are reading.
  - Ensure the child's face is visible in the video.
  - Note that there is no commitment involved in this assessment or the subsequent consultation.

We are here to help your child build accuracy, fluency, and confidence in Hebrew reading and this can happen in just weeks!!
I look forward to speaking with you.`,
};

export async function sendAutoReplyEmail(lead: {
  name: string;
  email: string;
  inquiryType: LeadInquiryType;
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

  const html = renderAutoReplyEmailHtml({ name: lead.name, inquiryType: lead.inquiryType });

  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: lead.email,
    subject: "Thank you for reaching out",
    text: `Hi ${lead.name},\n\n${AUTO_REPLY_TEXT[lead.inquiryType]}`,
    html,
  });
}
