import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

const BLUE = "#2563EB";
const GRAY = "#6B7280";
const LIGHT = "#F3F4F6";

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#111827",
  },
  headerBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 2,
    borderBottomColor: BLUE,
    paddingBottom: 12,
    marginBottom: 16,
  },
  companyName: { fontSize: 16, fontFamily: "Helvetica-Bold", color: BLUE },
  companyMeta: { fontSize: 8, color: GRAY, marginTop: 2 },
  docTitle: { fontSize: 12, fontFamily: "Helvetica-Bold", textAlign: "right" },
  docMeta: { fontSize: 8, color: GRAY, textAlign: "right", marginTop: 2 },
  infoGrid: {
    flexDirection: "row",
    backgroundColor: LIGHT,
    borderRadius: 4,
    padding: 10,
    marginBottom: 16,
  },
  infoCol: { flex: 1 },
  infoLabel: { fontSize: 7, color: GRAY, textTransform: "uppercase" },
  infoValue: { fontSize: 10, marginTop: 1 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: LIGHT,
    padding: 6,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
  },
  tableRow: {
    flexDirection: "row",
    padding: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: "#E5E7EB",
    fontSize: 9,
  },
  colDesc: { flex: 4 },
  colQty: { flex: 1, textAlign: "right" },
  colPrice: { flex: 1.5, textAlign: "right" },
  colTotal: { flex: 1.5, textAlign: "right" },
  totals: {
    marginTop: 10,
    marginLeft: "auto",
    width: 180,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
    fontSize: 9,
    color: GRAY,
  },
  totalRowFinal: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
    marginTop: 2,
    borderTopWidth: 1,
    borderTopColor: BLUE,
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: BLUE,
    marginBottom: 6,
    marginTop: 16,
  },
  paragraph: { lineHeight: 1.5, color: "#374151" },
  terms: { fontSize: 8, color: GRAY, lineHeight: 1.5 },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 40,
    right: 40,
    borderTopWidth: 0.5,
    borderTopColor: "#E5E7EB",
    paddingTop: 6,
    fontSize: 7,
    color: GRAY,
    textAlign: "center",
  },
});

export type QuotePdfProps = {
  company: { name: string; phone?: string | null; email?: string | null };
  quote: {
    number: string;
    date: string;
    validUntil: string;
    subtotal: string;
    taxLabel: string;
    tax: string;
    total: string;
    notes?: string | null;
    terms?: string | null;
  };
  customer: { name: string };
  items: {
    description: string;
    quantity: string;
    unitPrice: string;
    total: string;
  }[];
};

export function QuotePDF(props: QuotePdfProps) {
  const { company, quote, customer, items } = props;

  return (
    <Document title={`Cotización ${quote.number} — ${company.name}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBar}>
          <View>
            <Text style={styles.companyName}>{company.name}</Text>
            <Text style={styles.companyMeta}>
              {[company.phone, company.email].filter(Boolean).join("  ·  ")}
            </Text>
          </View>
          <View>
            <Text style={styles.docTitle}>COTIZACIÓN</Text>
            <Text style={styles.docMeta}>N° {quote.number}</Text>
            <Text style={styles.docMeta}>{quote.date}</Text>
          </View>
        </View>

        <View style={styles.infoGrid}>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Cliente</Text>
            <Text style={styles.infoValue}>{customer.name}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Válida hasta</Text>
            <Text style={styles.infoValue}>{quote.validUntil}</Text>
          </View>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colDesc}>Descripción</Text>
          <Text style={styles.colQty}>Cant.</Text>
          <Text style={styles.colPrice}>P. unitario</Text>
          <Text style={styles.colTotal}>Total</Text>
        </View>
        {items.map((it, i) => (
          <View key={i} style={styles.tableRow}>
            <Text style={styles.colDesc}>{it.description}</Text>
            <Text style={styles.colQty}>{it.quantity}</Text>
            <Text style={styles.colPrice}>{it.unitPrice}</Text>
            <Text style={styles.colTotal}>{it.total}</Text>
          </View>
        ))}

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text>Neto</Text>
            <Text>{quote.subtotal}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>{quote.taxLabel}</Text>
            <Text>{quote.tax}</Text>
          </View>
          <View style={styles.totalRowFinal}>
            <Text>Total</Text>
            <Text>{quote.total}</Text>
          </View>
        </View>

        {quote.notes ? (
          <View>
            <Text style={styles.sectionTitle}>Notas</Text>
            <Text style={styles.paragraph}>{quote.notes}</Text>
          </View>
        ) : null}

        {quote.terms ? (
          <View>
            <Text style={styles.sectionTitle}>Condiciones</Text>
            <Text style={styles.terms}>{quote.terms}</Text>
          </View>
        ) : null}

        <Text style={styles.footer} fixed>
          {company.name} · Cotización generada con OperadorPro IA
        </Text>
      </Page>
    </Document>
  );
}
