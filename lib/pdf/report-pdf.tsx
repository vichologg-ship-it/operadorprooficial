import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

/**
 * Plantilla PDF del reporte de servicio. Diseño limpio para impresión:
 * papel blanco, membrete con acento azul, secciones claras.
 */

const BLUE = "#2563EB";
const GREEN = "#059669";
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
    alignItems: "flex-start",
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
  sectionTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: BLUE,
    marginBottom: 6,
    marginTop: 14,
  },
  paragraph: { lineHeight: 1.5 },
  listItem: { flexDirection: "row", marginBottom: 3 },
  bullet: { width: 12, color: GREEN },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: LIGHT,
    padding: 5,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
  },
  tableRow: {
    flexDirection: "row",
    padding: 5,
    borderBottomWidth: 0.5,
    borderBottomColor: "#E5E7EB",
    fontSize: 9,
  },
  colName: { flex: 3 },
  colQty: { flex: 1, textAlign: "right" },
  colUnit: { flex: 1, textAlign: "right" },
  photosRow: { flexDirection: "row", gap: 8, marginTop: 6 },
  photoBox: { flex: 1 },
  photo: {
    width: "100%",
    height: 110,
    objectFit: "cover",
    borderRadius: 4,
  },
  photoLabel: { fontSize: 7, color: GRAY, marginTop: 2, textAlign: "center" },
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

export type ReportPdfProps = {
  company: { name: string; phone?: string | null; email?: string | null };
  job: {
    number: string;
    title: string;
    address?: string | null;
    date: string;
  };
  customer: { name: string };
  worker?: string | null;
  report: {
    summary: string | null;
    actions: string[];
    materials: { nombre: string; cantidad: string; unidad: string }[];
    issues: string[];
    recommendations: string[];
    finalText: string | null;
  };
  photos: { url: string; label: string }[];
};

export function ReportPDF(props: ReportPdfProps) {
  const { company, job, customer, worker, report, photos } = props;

  return (
    <Document title={`Reporte ${job.number} — ${company.name}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBar}>
          <View>
            <Text style={styles.companyName}>{company.name}</Text>
            <Text style={styles.companyMeta}>
              {[company.phone, company.email].filter(Boolean).join("  ·  ")}
            </Text>
          </View>
          <View>
            <Text style={styles.docTitle}>REPORTE DE SERVICIO</Text>
            <Text style={styles.docMeta}>N° {job.number}</Text>
            <Text style={styles.docMeta}>{job.date}</Text>
          </View>
        </View>

        <View style={styles.infoGrid}>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Cliente</Text>
            <Text style={styles.infoValue}>{customer.name}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Trabajo</Text>
            <Text style={styles.infoValue}>{job.title}</Text>
          </View>
          {job.address ? (
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Dirección</Text>
              <Text style={styles.infoValue}>{job.address}</Text>
            </View>
          ) : null}
          {worker ? (
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Técnico</Text>
              <Text style={styles.infoValue}>{worker}</Text>
            </View>
          ) : null}
        </View>

        {report.summary ? (
          <View>
            <Text style={styles.sectionTitle}>Resumen técnico</Text>
            <Text style={styles.paragraph}>{report.summary}</Text>
          </View>
        ) : null}

        {report.actions.length > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>Trabajos realizados</Text>
            {report.actions.map((a, i) => (
              <View key={i} style={styles.listItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={{ flex: 1 }}>{a}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {report.materials.length > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>Materiales utilizados</Text>
            <View style={styles.tableHeader}>
              <Text style={styles.colName}>Material</Text>
              <Text style={styles.colQty}>Cantidad</Text>
              <Text style={styles.colUnit}>Unidad</Text>
            </View>
            {report.materials.map((m, i) => (
              <View key={i} style={styles.tableRow}>
                <Text style={styles.colName}>{m.nombre}</Text>
                <Text style={styles.colQty}>{m.cantidad || "—"}</Text>
                <Text style={styles.colUnit}>{m.unidad || "—"}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {report.issues.length > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>Observaciones</Text>
            {report.issues.map((p, i) => (
              <View key={i} style={styles.listItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={{ flex: 1 }}>{p}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {report.recommendations.length > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>Recomendaciones</Text>
            {report.recommendations.map((r, i) => (
              <View key={i} style={styles.listItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={{ flex: 1 }}>{r}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {photos.length > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>Registro fotográfico</Text>
            <View style={styles.photosRow}>
              {photos.map((p, i) => (
                <View key={i} style={styles.photoBox}>
                  {/* eslint-disable-next-line jsx-a11y/alt-text */}
                  <Image src={p.url} style={styles.photo} />
                  <Text style={styles.photoLabel}>{p.label}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {report.finalText ? (
          <View>
            <Text style={styles.sectionTitle}>Informe</Text>
            <Text style={styles.paragraph}>{report.finalText}</Text>
          </View>
        ) : null}

        <Text style={styles.footer} fixed>
          {company.name} · Reporte generado con OperadorPro IA
        </Text>
      </Page>
    </Document>
  );
}
