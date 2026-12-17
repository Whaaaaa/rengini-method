// lib/invoices/renderInvoicePdf.ts
import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
  renderToStream,
  Font,
} from "@react-pdf/renderer";
import type { Readable } from "node:stream";
import fs from "node:fs";
import path from "node:path";

// Optional: register nicer fonts (ship the .ttf with your app)
Font.register({
  family: "Inter",
  fonts: [
    { src: path.resolve(process.cwd(), "assets/fonts/Inter_18pt-Regular.ttf") },
    { src: path.resolve(process.cwd(), "assets/fonts/Inter_18pt-SemiBold.ttf"), fontWeight: 600 },
    { src: path.resolve(process.cwd(), "assets/fonts/Inter_18pt-Bold.ttf"), fontWeight: 700 },
  ],
});

export type InvoicePdfInput = {
  invoiceId: number;
  studentName: string;
  programType: string;
  amountCents: number;
  createdAt: Date;
  notes?: string | null;
  dueDate?: Date;
  isPaid: boolean;
  paymentInstructions?: string;

  // NEW: optional installment context (omit for full invoices)
  installment?: {
    number: number;
    totalInstallments: number;
    dueDate: string; // YYYY-MM-DD
    planTotalCents: number;
    paidInstallments: number;
    paidCents: number;
    remainingCents: number;
  };
};

// ===== Brand tokens =====
const BRAND = {
  navy: "#0B2C4D",
  gold: "#B89B5E",
  ink: "#0E1B2A",
  muted: "#6B7280",
  line: "#E5E7EB",
  bg: "#F7F8FA",
  white: "#FFFFFF",
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 28,
    paddingHorizontal: 32,
    fontSize: 10.5,
    fontFamily: "Inter",
    color: BRAND.ink,
    backgroundColor: BRAND.white,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 10,
    backgroundColor: BRAND.navy,
  },
  topBarGold: {
    position: "absolute",
    top: 10,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: BRAND.gold,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginTop: 10,
    marginBottom: 18,
  },
  logo: {
    width: 120,
    height: 120,
    objectFit: "contain",
  },
  headerRight: {
    flexGrow: 1,
    alignItems: "flex-end",
  },
  invoiceTitle: {
    fontSize: 22,
    fontWeight: 700,
    color: BRAND.navy,
    letterSpacing: 0.2,
  },
  invoiceSub: {
    marginTop: 6,
    fontSize: 10,
    color: BRAND.muted,
  },
  divider: {
    height: 1,
    backgroundColor: BRAND.line,
    marginBottom: 14,
  },
  twoCol: {
    flexDirection: "row",
    gap: 16,
  },
  col: {
    flex: 1,
  },
  card: {
    borderWidth: 1,
    borderColor: BRAND.line,
    borderRadius: 10,
    padding: 12,
    backgroundColor: BRAND.bg,
  },
  cardTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: BRAND.navy,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  row: {
    marginBottom: 6,
  },
  label: {
    fontSize: 9,
    color: BRAND.muted,
    marginBottom: 2,
  },
  value: {
    fontSize: 11,
    fontWeight: 600,
    color: BRAND.ink,
  },
  amountCard: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: BRAND.gold,
    borderRadius: 12,
    padding: 14,
    backgroundColor: BRAND.white,
  },
  amountLabel: {
    fontSize: 9.5,
    color: BRAND.muted,
    marginBottom: 6,
  },
  amountValue: {
    fontSize: 22,
    fontWeight: 700,
    color: BRAND.navy,
  },
  statusPill: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: BRAND.navy,
  },
  statusText: {
    fontSize: 9,
    color: BRAND.white,
    fontWeight: 700,
    letterSpacing: 0.3,
  },
  notesBlock: {
    marginTop: 14,
  },
  notesText: {
    fontSize: 10.5,
    color: BRAND.ink,
    lineHeight: 1.35,
  },

  // Plan summary section
  planSummaryCard: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: BRAND.line,
    borderRadius: 10,
    padding: 12,
    backgroundColor: BRAND.bg,
  },
  planSummaryTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: BRAND.navy,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  planSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  planSummaryLabel: {
    fontSize: 9.5,
    color: BRAND.muted,
  },
  planSummaryValue: {
    fontSize: 9.5,
    fontWeight: 600,
    color: BRAND.ink,
  },

  footer: {
    position: "absolute",
    left: 32,
    right: 32,
    bottom: 22,
    borderTopWidth: 1,
    borderTopColor: BRAND.line,
    paddingTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerText: {
    fontSize: 9,
    color: BRAND.muted,
  },
});

function fileToDataUri(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === ".png"
      ? "image/png"
      : ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : "application/octet-stream";

  const base64 = fs.readFileSync(filePath).toString("base64");
  return `data:${mime};base64,${base64}`;
}

function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "2-digit" }).format(d);
}

function formatDateStr(s: string) {
  const d = new Date(s + "T00:00:00.000Z");
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

function InvoiceDoc({ data, logoSrc }: { data: InvoicePdfInput; logoSrc: string }) {
  const amount = formatMoney(data.amountCents);
  const isPaid = data.isPaid === true;
  const status = isPaid ? "PAID" : "DUE";
  const inst = data.installment;
  const isInstallment = !!inst;

  // Title line
  const titleText = isInstallment
    ? `Installment ${inst!.number} of ${inst!.totalInstallments}`
    : "Invoice";

  // Amount label
  const amountLabelText = isInstallment
    ? `Installment ${inst!.number}/${inst!.totalInstallments} — Amount ${isPaid ? "Paid" : "Due"}`
    : `Amount ${isPaid ? "Paid" : "Due"}`;

  return (
    <Document title={isInstallment ? `Installment ${inst!.number} — Invoice ${data.invoiceId}` : `Invoice ${data.invoiceId}`}>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.topBar} />
        <View style={styles.topBarGold} />

        <View style={styles.header}>
          <Image style={styles.logo} src={logoSrc} />

          <View style={styles.headerRight}>
            <Text style={styles.invoiceTitle}>{titleText}</Text>
            <Text style={styles.invoiceSub}>Invoice #{data.invoiceId}</Text>
            <Text style={styles.invoiceSub}>Issued {formatDate(data.createdAt)}</Text>
            {isInstallment && inst!.dueDate ? (
              <Text style={styles.invoiceSub}>Due {formatDateStr(inst!.dueDate)}</Text>
            ) : data.dueDate ? (
              <Text style={styles.invoiceSub}>Due {formatDate(data.dueDate)}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.twoCol}>
          <View style={styles.col}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Bill To</Text>

              <View style={styles.row}>
                <Text style={styles.label}>Student</Text>
                <Text style={styles.value}>{data.studentName}</Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.label}>Program</Text>
                <Text style={styles.value}>{data.programType}</Text>
              </View>
            </View>
          </View>

          <View style={styles.col}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Details</Text>

              <View style={styles.row}>
                <Text style={styles.label}>Invoice #</Text>
                <Text style={styles.value}>{String(data.invoiceId)}</Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.label}>Issue date</Text>
                <Text style={styles.value}>{formatDate(data.createdAt)}</Text>
              </View>

              {isInstallment && (
                <View style={styles.row}>
                  <Text style={styles.label}>Due date</Text>
                  <Text style={styles.value}>{formatDateStr(inst!.dueDate)}</Text>
                </View>
              )}

              <View style={styles.row}>
                <Text style={styles.label}>Status</Text>
                <Text style={styles.value}>{status}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Amount card */}
        <View style={styles.amountCard}>
          <Text style={styles.amountLabel}>{amountLabelText}</Text>
          <Text style={styles.amountValue}>{amount}</Text>

          <View style={styles.statusPill}>
            <Text style={styles.statusText}>{status}</Text>
          </View>

          {data.paymentInstructions ? (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.label}>Payment instructions</Text>
              <Text style={styles.notesText}>{data.paymentInstructions}</Text>
            </View>
          ) : null}
        </View>

        {/* Plan summary (installment invoices only) */}
        {isInstallment && (
          <View style={styles.planSummaryCard}>
            <Text style={styles.planSummaryTitle}>Payment Plan Summary</Text>

            <View style={styles.planSummaryRow}>
              <Text style={styles.planSummaryLabel}>Plan total</Text>
              <Text style={styles.planSummaryValue}>{formatMoney(inst!.planTotalCents)}</Text>
            </View>

            <View style={styles.planSummaryRow}>
              <Text style={styles.planSummaryLabel}>This installment</Text>
              <Text style={styles.planSummaryValue}>
                {inst!.number} of {inst!.totalInstallments}
              </Text>
            </View>

            <View style={styles.planSummaryRow}>
              <Text style={styles.planSummaryLabel}>Installments paid</Text>
              <Text style={styles.planSummaryValue}>
                {inst!.paidInstallments} of {inst!.totalInstallments}
              </Text>
            </View>

            <View style={styles.planSummaryRow}>
              <Text style={styles.planSummaryLabel}>Amount paid so far</Text>
              <Text style={styles.planSummaryValue}>{formatMoney(inst!.paidCents)}</Text>
            </View>

            <View style={{ ...styles.planSummaryRow, marginBottom: 0 }}>
              <Text style={styles.planSummaryLabel}>Remaining balance</Text>
              <Text style={{ ...styles.planSummaryValue, color: BRAND.navy, fontWeight: 700 }}>
                {formatMoney(inst!.remainingCents)}
              </Text>
            </View>
          </View>
        )}

        {/* Notes */}
        {data.notes ? (
          <View style={styles.notesBlock}>
            <Text style={styles.label}>Notes</Text>
            <Text style={styles.notesText}>{data.notes}</Text>
          </View>
        ) : null}

        <View style={styles.footer}>
          <Text style={styles.footerText}>Thank you</Text>
          {isInstallment && (
            <Text style={styles.footerText}>
              Installment {inst!.number}/{inst!.totalInstallments}
            </Text>
          )}
        </View>
      </Page>
    </Document>
  );
}

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export async function renderInvoicePdfBuffer(data: InvoicePdfInput): Promise<Buffer> {
  const logoPath = path.resolve(process.cwd(), "assets/logo.png");
  const logoSrc = fileToDataUri(logoPath);

  const stream = await renderToStream(<InvoiceDoc data={data} logoSrc={logoSrc} />);
  return streamToBuffer(stream as any);
}
