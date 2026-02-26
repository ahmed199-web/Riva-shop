import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  ScrollView,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";

const { width } = Dimensions.get("window");

type CategoryKey = "clothes" | "shoes" | "accessories" | "makeup";

interface SizeCategory {
  key: CategoryKey;
  icon: string;
  titleAr: string;
  titleEn: string;
  color: string;
}

const CATEGORIES: SizeCategory[] = [
  { key: "clothes", icon: "tshirt-crew-outline", titleAr: "ملابس", titleEn: "Clothes", color: "#7C3AED" },
  { key: "shoes", icon: "shoe-heel", titleAr: "أحذية", titleEn: "Shoes", color: "#EC4899" },
  { key: "accessories", icon: "watch", titleAr: "إكسسوارات", titleEn: "Accessories", color: "#F59E0B" },
  { key: "makeup", icon: "lipstick", titleAr: "مكياج", titleEn: "Makeup", color: "#10B981" },
];

const SIZE_DATA: Record<CategoryKey, { headers: string[]; rows: string[][] }> = {
  clothes: {
    headers: ["القياس", "الصدر (سم)", "الخصر (سم)", "الأرداف (سم)"],
    rows: [
      ["XS", "78-82", "60-64", "86-90"],
      ["S", "82-86", "64-68", "90-94"],
      ["M", "86-92", "68-74", "94-100"],
      ["L", "92-98", "74-80", "100-106"],
      ["XL", "98-104", "80-86", "106-112"],
      ["XXL", "104-112", "86-94", "112-120"],
      ["3XL", "112-120", "94-102", "120-128"],
      ["4XL", "120-128", "102-110", "128-136"],
    ],
  },
  shoes: {
    headers: ["القياس", "EU", "طول القدم (سم)", "US"],
    rows: [
      ["35", "35", "22.5", "5"],
      ["36", "36", "23", "5.5"],
      ["37", "37", "23.5", "6"],
      ["38", "38", "24", "6.5"],
      ["39", "39", "24.5", "7.5"],
      ["40", "40", "25", "8"],
      ["41", "41", "25.5", "8.5"],
      ["42", "42", "26", "9"],
      ["43", "43", "26.5", "9.5"],
      ["44", "44", "27", "10"],
    ],
  },
  accessories: {
    headers: ["النوع", "القياس", "التفاصيل"],
    rows: [
      ["خواتم S", "6-7", "محيط 5.1-5.4 سم"],
      ["خواتم M", "7-8", "محيط 5.4-5.7 سم"],
      ["خواتم L", "8-9", "محيط 5.7-6.0 سم"],
      ["أساور S", "15-16 سم", "معصم صغير"],
      ["أساور M", "16-17 سم", "معصم متوسط"],
      ["أساور L", "17-19 سم", "معصم كبير"],
      ["سلاسل قصيرة", "40-45 سم", "حول العنق"],
      ["سلاسل متوسطة", "50-60 سم", "أسفل العنق"],
      ["حزام S", "65-75 سم", "خصر 60-70 سم"],
      ["حزام M", "75-85 سم", "خصر 70-80 سم"],
      ["حزام L", "85-95 سم", "خصر 80-90 سم"],
    ],
  },
  makeup: {
    headers: ["النوع", "الدرجة", "مناسب لـ"],
    rows: [
      ["فاونديشن فاتح", "10-20", "بشرة بيضاء فاتحة"],
      ["فاونديشن متوسط", "25-35", "بشرة حنطية"],
      ["فاونديشن غامق", "40-50", "بشرة سمراء"],
      ["بودرة فاتحة", "01-02", "بشرة فاتحة"],
      ["بودرة متوسطة", "03-04", "بشرة حنطية"],
      ["كونسيلر فاتح", "01-03", "لتفتيح تحت العين"],
      ["كونسيلر متوسط", "04-06", "لتغطية متوسطة"],
      ["أحمر شفاه", "رقم اللون", "حسب الذوق الشخصي"],
    ],
  },
};

const TIPS: Record<CategoryKey, { ar: string; en: string }[]> = {
  clothes: [
    { ar: "قيسي محيط الصدر من أوسع نقطة", en: "Measure bust at the widest point" },
    { ar: "قيسي الخصر من أضيق نقطة", en: "Measure waist at the narrowest point" },
    { ar: "قيسي الأرداف من أوسع نقطة", en: "Measure hips at the widest point" },
    { ar: "إذا كنتِ بين قياسين، اختاري الأكبر", en: "If between sizes, choose the larger one" },
    { ar: "قياسات SHEIN قد تكون أصغر من الماركات المحلية", en: "SHEIN sizes may run smaller than local brands" },
  ],
  shoes: [
    { ar: "قيسي قدمك في نهاية اليوم (القدم تتورم قليلاً)", en: "Measure feet at end of day" },
    { ar: "ضعي قدمك على ورقة وارسمي حولها ثم قيسي الطول", en: "Trace foot on paper and measure length" },
    { ar: "اضيفي 0.5-1 سم للراحة", en: "Add 0.5-1cm for comfort" },
    { ar: "أحذية SHEIN عادة مناسبة للقياس أو أصغر بنصف مقاس", en: "SHEIN shoes usually fit true or run half size small" },
  ],
  accessories: [
    { ar: "لمعرفة مقاس الخاتم: لفي خيط حول الإصبع وقيسي الطول", en: "For ring size: wrap string around finger" },
    { ar: "للأساور: قيسي معصمك بشريط قياس واضيفي 1-2 سم", en: "For bracelets: measure wrist + 1-2cm" },
    { ar: "السلاسل القصيرة مناسبة للياقات المفتوحة", en: "Short necklaces suit open necklines" },
  ],
  makeup: [
    { ar: "جربي الفاونديشن على خط الفك وليس اليد", en: "Test foundation on jawline, not hand" },
    { ar: "اختاري درجة قريبة من لون رقبتك", en: "Choose shade close to your neck color" },
    { ar: "في الصيف قد تحتاجين درجة أغمق", en: "In summer you may need a darker shade" },
    { ar: "صور المنتج قد تختلف عن اللون الحقيقي", en: "Product photos may differ from actual color" },
  ],
};

export default function SizeGuideScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isAr = language === "ar";
  const [activeCategory, setActiveCategory] = useState<CategoryKey>("clothes");

  const haptic = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const data = SIZE_DATA[activeCategory];
  const tips = TIPS[activeCategory];
  const activeCat = CATEGORIES.find(c => c.key === activeCategory)!;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={["#1E1B4B", "#312E81"]}
        style={[styles.header, { paddingTop: topInset + 12 }]}
      >
        <View style={styles.headerRow}>
          <Pressable onPress={() => { haptic(); router.back(); }} style={styles.backBtn}>
            <Ionicons name={isAr ? "chevron-forward" : "chevron-back"} size={24} color="#FFF" />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>{isAr ? "دليل المقاسات" : "Size Guide"}</Text>
            <Text style={styles.headerSub}>SHEIN</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomInset + 20 }}>
        <View style={styles.categoryRow}>
          {CATEGORIES.map((cat, idx) => (
            <Animated.View key={cat.key} entering={FadeInDown.delay(100 + idx * 80).springify()}>
              <Pressable
                onPress={() => { haptic(); setActiveCategory(cat.key); }}
                style={[
                  styles.categoryBtn,
                  activeCategory === cat.key && { backgroundColor: cat.color + "20", borderColor: cat.color },
                ]}
              >
                <MaterialCommunityIcons
                  name={cat.icon as any}
                  size={22}
                  color={activeCategory === cat.key ? cat.color : "#9CA3AF"}
                />
                <Text style={[
                  styles.categoryText,
                  { color: activeCategory === cat.key ? cat.color : "#9CA3AF" },
                ]}>
                  {isAr ? cat.titleAr : cat.titleEn}
                </Text>
              </Pressable>
            </Animated.View>
          ))}
        </View>

        <Animated.View entering={FadeInDown.delay(400).springify()} style={styles.tableContainer}>
          <View style={[styles.tableHeader, { backgroundColor: activeCat.color }]}>
            {data.headers.map((h, i) => (
              <View key={i} style={[styles.tableHeaderCell, i === 0 && { flex: 0.8 }]}>
                <Text style={styles.tableHeaderText}>{h}</Text>
              </View>
            ))}
          </View>
          {data.rows.map((row, rowIdx) => (
            <View key={rowIdx} style={[styles.tableRow, rowIdx % 2 === 0 && { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "#F9FAFB" }]}>
              {row.map((cell, cellIdx) => (
                <View key={cellIdx} style={[styles.tableCell, cellIdx === 0 && { flex: 0.8 }]}>
                  <Text style={[styles.tableCellText, { color: isDark ? "#E5E7EB" : "#374151" }, cellIdx === 0 && { fontFamily: "Poppins_700Bold", color: activeCat.color }]}>
                    {cell}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(500).springify()} style={styles.tipsContainer}>
          <View style={styles.tipsHeader}>
            <Ionicons name="bulb" size={20} color="#F59E0B" />
            <Text style={[styles.tipsTitle, { color: isDark ? "#FDE68A" : "#92400E" }]}>
              {isAr ? "نصائح مهمة" : "Important Tips"}
            </Text>
          </View>
          {tips.map((tip, idx) => (
            <View key={idx} style={styles.tipRow}>
              <View style={[styles.tipDot, { backgroundColor: activeCat.color }]} />
              <Text style={[styles.tipText, { color: isDark ? "#D1D5DB" : "#4B5563", textAlign: isAr ? "right" : "left" }]}>
                {isAr ? tip.ar : tip.en}
              </Text>
            </View>
          ))}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(600).springify()} style={styles.howToMeasure}>
          <LinearGradient
            colors={[activeCat.color + "15", activeCat.color + "05"]}
            style={styles.howToContent}
          >
            <View style={styles.howToHeader}>
              <MaterialCommunityIcons name="tape-measure" size={22} color={activeCat.color} />
              <Text style={[styles.howToTitle, { color: isDark ? "#E5E7EB" : "#1F2937" }]}>
                {isAr ? "كيف تأخذين القياس الصحيح؟" : "How to measure correctly?"}
              </Text>
            </View>
            <Text style={[styles.howToText, { color: isDark ? "#9CA3AF" : "#6B7280", textAlign: isAr ? "right" : "left" }]}>
              {activeCategory === "clothes" ? (isAr
                ? "استخدمي شريط القياس المرن. قفي بشكل مستقيم وأنتِ ترتدين ملابس خفيفة. لا تشدي الشريط بقوة ولا تتركيه فضفاضاً. سجلي القياسات بالسنتيمتر."
                : "Use a flexible measuring tape. Stand straight wearing light clothing. Don't pull the tape too tight or leave it too loose. Record measurements in centimeters.")
              : activeCategory === "shoes" ? (isAr
                ? "ضعي قدمك على ورقة بيضاء وارسمي خطاً حول قدمك. قيسي المسافة من الكعب الى أطول إصبع. هذا هو طول قدمك. قارنيه بالجدول أعلاه."
                : "Place your foot on white paper and trace around it. Measure from heel to longest toe. This is your foot length. Compare with the table above.")
              : activeCategory === "accessories" ? (isAr
                ? "للخواتم: لفي خيطاً حول إصبعك واقطعيه عند نقطة الالتقاء. قيسي الخيط بالمسطرة. للأساور: قيسي معصمك وأضيفي 1-2 سم."
                : "For rings: wrap string around finger and cut at meeting point. Measure with ruler. For bracelets: measure wrist and add 1-2cm.")
              : (isAr
                ? "لمعرفة درجة الفاونديشن: ضعي عينة صغيرة على خط الفك وانتظري دقيقة. الدرجة المناسبة تختفي وتندمج مع بشرتك. جربي بالضوء الطبيعي."
                : "To find foundation shade: apply small sample on jawline and wait a minute. The right shade disappears and blends with skin. Test in natural light.")}
            </Text>
          </LinearGradient>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
  },
  headerSub: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
    color: "rgba(255,255,255,0.6)",
    letterSpacing: 2,
  },
  categoryRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 8,
  },
  categoryBtn: {
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(156,163,175,0.2)",
    gap: 4,
  },
  categoryText: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
  },
  tableContainer: {
    marginHorizontal: 16,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(156,163,175,0.15)",
  },
  tableHeader: {
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  tableHeaderCell: {
    flex: 1,
    alignItems: "center",
  },
  tableHeaderText: {
    fontSize: 11,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    textAlign: "center",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: "rgba(156,163,175,0.1)",
  },
  tableCell: {
    flex: 1,
    alignItems: "center",
  },
  tableCellText: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
    textAlign: "center",
  },
  tipsContainer: {
    marginHorizontal: 16,
    marginTop: 20,
    backgroundColor: "rgba(245,158,11,0.08)",
    borderRadius: 16,
    padding: 16,
  },
  tipsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  tipsTitle: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 8,
  },
  tipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    lineHeight: 20,
  },
  howToMeasure: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    overflow: "hidden",
  },
  howToContent: {
    padding: 18,
    borderRadius: 16,
  },
  howToHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  howToTitle: {
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
  },
  howToText: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    lineHeight: 22,
  },
});
