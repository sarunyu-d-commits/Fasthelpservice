import { StyleSheet, Text, View } from "react-native";

import { formatTHB, formatTHB2 } from "@/lib/format";
import { vatBreakdown, vatRatePercent } from "@/lib/tax";
import { colors, font, spacing } from "@/theme";

export function PriceBreakdown({
  total,
  tone = "light",
}: {
  total: number;
  tone?: "light" | "emerald";
}) {
  const { net, vat } = vatBreakdown(total);
  const labelColor = tone === "emerald" ? colors.emerald700 : colors.slate500;
  const valueColor = tone === "emerald" ? colors.emerald700 : colors.slate700;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: labelColor }]}>
          ค่าบริการ (ก่อน VAT)
        </Text>
        <Text style={[styles.value, { color: valueColor }]}>
          {formatTHB2(net)}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: labelColor }]}>
          ภาษีมูลค่าเพิ่ม {vatRatePercent()}%
        </Text>
        <Text style={[styles.value, { color: valueColor }]}>
          {formatTHB2(vat)}
        </Text>
      </View>
      <View style={[styles.row, styles.totalRow]}>
        <Text style={styles.totalLabel}>ยอดชำระรวม (รวม VAT)</Text>
        <Text style={styles.totalValue}>{formatTHB(total)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  label: {
    fontSize: 13,
  },
  value: {
    fontSize: 13,
    fontWeight: font.medium,
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.slate200,
    paddingTop: 6,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: font.semibold,
    color: colors.ink,
  },
  totalValue: {
    fontSize: 15,
    fontWeight: font.bold,
    color: colors.ink,
  },
});
