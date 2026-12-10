import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ServiceCard } from "@/components/service-card";
import {
  AlertBox,
  EmptyState,
  LoadingView,
  PageHeader,
  Screen,
} from "@/components/ui";
import { fetchServiceRatings, fetchServices } from "@/lib/api";
import { useAsyncData } from "@/lib/use-async-data";
import { colors, font, radius, shadow, spacing } from "@/theme";

export default function ServicesScreen() {
  const { data, loading, error, reload } = useAsyncData(async () => {
    const [services, ratings] = await Promise.all([
      fetchServices(),
      fetchServiceRatings(),
    ]);
    return { services, ratings };
  });
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | undefined>();

  const services = data?.services;
  const ratings = useMemo(() => data?.ratings ?? {}, [data?.ratings]);
  const list = useMemo(() => services ?? [], [services]);
  const categories = useMemo(
    () => Array.from(new Set(list.map((service) => service.category))),
    [list],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return list.filter((service) => {
      const matchesCategory = !category || service.category === category;
      const matchesQuery =
        !needle ||
        [service.name, service.description ?? "", service.category].some(
          (value) => value.toLowerCase().includes(needle),
        );
      return matchesCategory && matchesQuery;
    });
  }, [list, category, query]);

  if (loading && !services) return <LoadingView />;

  return (
    <Screen>
      <PageHeader
        title="บริการทั้งหมด"
        subtitle="เลือกบริการที่ต้องการ แล้วนัดหมายช่างได้ทันที"
      />

      {error ? (
        <AlertBox>
          {error}{" "}
          <Text style={styles.retry} onPress={() => void reload()}>
            ลองใหม่
          </Text>
        </AlertBox>
      ) : null}

      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔎</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="ค้นหาบริการ เช่น ล้างแอร์ ซ่อมท่อ"
          placeholderTextColor={colors.slate400}
          style={styles.search}
          returnKeyType="search"
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        style={styles.chipsScroll}
      >
        <Pressable
          onPress={() => setCategory(undefined)}
          style={[styles.chip, !category && styles.chipActive]}
        >
          <Text style={[styles.chipText, !category && styles.chipTextActive]}>
            ทั้งหมด
          </Text>
        </Pressable>
        {categories.map((item) => {
          const active = category === item;
          return (
            <Pressable
              key={item}
              onPress={() => setCategory(item)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {item}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {filtered.length === 0 ? (
        <EmptyState
          icon="🔍"
          title={
            query.trim()
              ? `ไม่พบบริการที่ตรงกับ "${query.trim()}"`
              : "ไม่พบบริการในหมวดนี้"
          }
          description="ลองค้นหาด้วยคำอื่น เลือกหมวดอื่น หรือดูบริการทั้งหมด"
          action={
            query.trim() || category ? (
              <Text
                style={styles.reset}
                onPress={() => {
                  setQuery("");
                  setCategory(undefined);
                }}
              >
                ดูบริการทั้งหมด
              </Text>
            ) : undefined
          }
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              rating={ratings[service.id] ?? null}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    ...shadow.card,
  },
  searchIcon: {
    fontSize: 16,
  },
  search: {
    flex: 1,
    minHeight: 48,
    paddingVertical: spacing.sm,
    fontSize: 14,
    color: colors.slate900,
  },
  chipsScroll: {
    marginTop: spacing.md,
    marginHorizontal: -spacing.lg,
  },
  chips: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  chip: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  chipActive: {
    backgroundColor: colors.blue600,
    borderColor: colors.blue600,
  },
  chipText: {
    fontSize: 13,
    fontWeight: font.medium,
    color: colors.slate600,
  },
  chipTextActive: {
    color: colors.white,
  },
  retry: {
    fontWeight: font.semibold,
    textDecorationLine: "underline",
  },
  reset: {
    fontSize: 14,
    fontWeight: font.semibold,
    color: colors.white,
    backgroundColor: colors.blue600,
    borderRadius: radius.full,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    overflow: "hidden",
  },
  list: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
});
