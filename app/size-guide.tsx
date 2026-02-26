import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  ScrollView,
  Dimensions,
  TextInput,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";

const { width } = Dimensions.get("window");
const sizeGuideBg = require("@/assets/images/size-guide-bg.jpg");

type CategoryKey = "clothes" | "shoes" | "accessories" | "makeup" | "hijabs" | "lingerie";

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
  { key: "hijabs", icon: "hat-fedora", titleAr: "حجابات وقبعات", titleEn: "Hijabs & Hats", color: "#6366F1" },
  { key: "lingerie", icon: "hanger", titleAr: "لانجري", titleEn: "Lingerie", color: "#F43F5E" },
];

const WEIGHT_SIZES = [
  { min: 0, max: 44, size: "XS", sizeAr: "XS" },
  { min: 45, max: 54, size: "S", sizeAr: "S" },
  { min: 55, max: 64, size: "M", sizeAr: "M" },
  { min: 65, max: 74, size: "L", sizeAr: "L" },
  { min: 75, max: 84, size: "XL", sizeAr: "XL" },
  { min: 85, max: 94, size: "XXL / 1XL", sizeAr: "XXL / 1XL" },
  { min: 95, max: 104, size: "2XL / 0XL", sizeAr: "2XL / 0XL" },
  { min: 105, max: 114, size: "3XL", sizeAr: "3XL" },
  { min: 115, max: 124, size: "4XL", sizeAr: "4XL" },
  { min: 125, max: 999, size: "5XL+", sizeAr: "5XL أو أكثر حسب الحاجة" },
];

const BOUNDARY_WEIGHTS = [45, 55, 65, 75, 85, 95, 105, 115, 125];

type NonClothesKey = Exclude<CategoryKey, "clothes">;

const SIZE_DATA: Record<NonClothesKey, { headers: string[]; rows: string[][] }> = {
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
  hijabs: {
    headers: ["النوع", "القياس", "التفاصيل"],
    rows: [
      ["حجاب مربع صغير", "90×90 سم", "للف بسيط"],
      ["حجاب مربع كبير", "110×110 سم", "للف متعدد"],
      ["شال طويل", "180×70 سم", "للف والتنسيق"],
      ["حجاب جيرسي", "170×60 سم", "مرن ومريح"],
      ["بونيه S", "محيط 52-54 سم", "رأس صغير"],
      ["بونيه M", "محيط 54-56 سم", "رأس متوسط"],
      ["بونيه L", "محيط 56-58 سم", "رأس كبير"],
      ["قبعة S/M", "محيط 54-56 سم", "رأس صغير-متوسط"],
      ["قبعة L/XL", "محيط 57-59 سم", "رأس كبير"],
      ["بيريه", "مقاس موحد", "يناسب الجميع"],
    ],
  },
  lingerie: {
    headers: ["النوع", "القياس", "التفاصيل"],
    rows: [
      ["حمالة 32", "A-B-C-D", "محيط الصدر 68-72 سم"],
      ["حمالة 34", "A-B-C-D", "محيط الصدر 73-77 سم"],
      ["حمالة 36", "A-B-C-D", "محيط الصدر 78-82 سم"],
      ["حمالة 38", "A-B-C-D", "محيط الصدر 83-87 سم"],
      ["حمالة 40", "A-B-C-D", "محيط الصدر 88-92 سم"],
      ["كيلوت S", "36-38", "خصر 60-65 سم"],
      ["كيلوت M", "38-40", "خصر 66-71 سم"],
      ["كيلوت L", "40-42", "خصر 72-77 سم"],
      ["كيلوت XL", "42-44", "خصر 78-83 سم"],
      ["بيجامة S-M", "36-40", "وزن 45-64 كغ"],
      ["بيجامة L-XL", "42-46", "وزن 65-84 كغ"],
      ["بيجامة XXL+", "48+", "وزن 85+ كغ"],
    ],
  },
};

const TIPS: Record<CategoryKey, { ar: string; en: string }[]> = {
  clothes: [
    { ar: "ادخلي وزنك بالكيلوغرام وسيظهر المقاس المناسب لكِ", en: "Enter your weight in kg to find your size" },
    { ar: "إذا كنتِ بين قياسين، اختاري الأكبر دائماً", en: "If between sizes, always choose the larger one" },
    { ar: "المقاس المقترح من ريفا يعتمد على الوزن كمرجع أساسي", en: "Riva's suggested size uses weight as primary reference" },
    { ar: "قياسات المتاجر الإلكترونية قد تكون أصغر من الماركات المحلية", en: "Online store sizes may run smaller than local brands" },
  ],
  shoes: [
    { ar: "قيسي قدمك في نهاية اليوم (القدم تتورم قليلاً)", en: "Measure feet at end of day" },
    { ar: "ضعي قدمك على ورقة وارسمي حولها ثم قيسي الطول", en: "Trace foot on paper and measure length" },
    { ar: "اضيفي 0.5-1 سم للراحة", en: "Add 0.5-1cm for comfort" },
    { ar: "الأحذية عادة مناسبة للقياس أو أصغر بنصف مقاس", en: "Shoes usually fit true or run half size small" },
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
  hijabs: [
    { ar: "قيسي محيط رأسك بشريط القياس فوق الأذنين", en: "Measure head circumference above ears" },
    { ar: "الحجاب المربع الكبير أفضل للفات المتعددة", en: "Large square hijabs are better for multiple wraps" },
    { ar: "الجيرسي مناسب للمبتدئات لسهولة التثبيت", en: "Jersey hijabs are easy to pin for beginners" },
    { ar: "القبعات تحتاج قياس دقيق لمحيط الرأس", en: "Hats need accurate head circumference measurement" },
  ],
  lingerie: [
    { ar: "قيسي محيط الصدر من أوسع نقطة وأسفل الصدر مباشرة", en: "Measure bust at widest point and underbust" },
    { ar: "الفرق بين القياسين يحدد حجم الكوب (A, B, C, D)", en: "Difference between measurements determines cup size" },
    { ar: "إذا كنتِ بين قياسين اختاري الأكبر للراحة", en: "If between sizes, choose larger for comfort" },
    { ar: "البيجامات تُختار حسب الوزن عادة", en: "Pajamas are usually chosen by weight" },
  ],
};

function getSizeFromWeight(weight: number): { size: string; warning: boolean } | null {
  if (weight <= 0 || isNaN(weight)) return null;
  const isBoundary = BOUNDARY_WEIGHTS.includes(weight);
  const match = WEIGHT_SIZES.find(s => weight >= s.min && weight <= s.max);
  if (!match) return null;
  return { size: match.sizeAr, warning: isBoundary };
}

export default function SizeGuideScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isAr = language === "ar";
  const [activeCategory, setActiveCategory] = useState<CategoryKey>("clothes");
  const [weightInput, setWeightInput] = useState("");

  const haptic = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const tips = TIPS[activeCategory];
  const activeCat = CATEGORIES.find(c => c.key === activeCategory)!;
  const weightNum = parseInt(weightInput) || 0;
  const sizeResult = getSizeFromWeight(weightNum);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.headerImageWrapper}>
        <Image source={sizeGuideBg} style={styles.headerBgImage} contentFit="cover" />
        <LinearGradient
          colors={["transparent", isDark ? "#050E3C" : "rgba(0,0,0,0.85)", isDark ? "#050E3C" : colors.background]}
          style={styles.headerGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
        />
        <View style={[styles.headerOverlay, { paddingTop: topInset + 12 }]}>
          <View style={styles.headerRow}>
            <Pressable onPress={() => { haptic(); router.back(); }} style={styles.backBtn}>
              <Ionicons name={isAr ? "chevron-forward" : "chevron-back"} size={24} color="#FFF" />
            </Pressable>
            <View style={styles.headerCenter}>
              <Text style={styles.headerTitle}>{isAr ? "دليل المقاسات" : "Size Guide"}</Text>
              <Text style={styles.headerSub}>RIVA</Text>
            </View>
            <View style={{ width: 40 }} />
          </View>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomInset + 20 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          {CATEGORIES.map((cat, idx) => (
            <Animated.View key={cat.key} entering={FadeInDown.delay(100 + idx * 60).springify()}>
              <Pressable
                onPress={() => { haptic(); setActiveCategory(cat.key); }}
                style={[
                  styles.categoryBtn,
                  activeCategory === cat.key && { backgroundColor: cat.color + "20", borderColor: cat.color },
                ]}
              >
                <MaterialCommunityIcons
                  name={cat.icon as any}
                  size={20}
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
        </ScrollView>

        {activeCategory === "clothes" ? (
          <Animated.View entering={FadeInDown.delay(300).springify()} style={{ marginHorizontal: 16 }}>
            <View style={[styles.weightCalcCard, { borderColor: activeCat.color + "30" }]}>
              <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 16 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: activeCat.color + "15", alignItems: "center", justifyContent: "center" }}>
                  <MaterialCommunityIcons name="scale-bathroom" size={22} color={activeCat.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.weightCalcTitle, { color: isDark ? "#E5E7EB" : "#1E1B4B" }]}>
                    {isAr ? "المقاس المقترح من ريفا" : "Riva's Suggested Size"}
                  </Text>
                  <Text style={[styles.weightCalcSub, { color: isDark ? "#9CA3AF" : "#6B7280" }]}>
                    {isAr ? "ادخلي وزنك لمعرفة المقاس المناسب" : "Enter your weight to find your size"}
                  </Text>
                </View>
              </View>

              <View style={styles.weightInputRow}>
                <TextInput
                  style={[styles.weightInput, { color: isDark ? "#FFF" : "#1E1B4B", borderColor: activeCat.color + "40" }]}
                  placeholder={isAr ? "الوزن بالكيلوغرام" : "Weight in kg"}
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  value={weightInput}
                  onChangeText={setWeightInput}
                  textAlign="center"
                />
                <Text style={[styles.kgLabel, { color: isDark ? "#9CA3AF" : "#6B7280" }]}>kg</Text>
              </View>

              {sizeResult && (
                <Animated.View entering={FadeInDown.duration(400)} style={[styles.sizeResultBox, { backgroundColor: activeCat.color + "12", borderColor: activeCat.color + "30" }]}>
                  <Text style={[styles.sizeResultLabel, { color: isDark ? "#D1D5DB" : "#4B5563" }]}>
                    {isAr ? "المقاس المناسب لكِ" : "Your recommended size"}
                  </Text>
                  <Text style={[styles.sizeResultValue, { color: activeCat.color }]}>
                    {sizeResult.size}
                  </Text>
                  {sizeResult.warning && (
                    <View style={styles.warningBox}>
                      <Ionicons name="warning" size={16} color="#F59E0B" />
                      <Text style={styles.warningText}>
                        {isAr ? "القياس ضيق جداً، اختاري مقاس أكبر من ذلك" : "Size may be too tight, choose a larger size"}
                      </Text>
                    </View>
                  )}
                </Animated.View>
              )}
            </View>

            <View style={[styles.weightTableContainer, { borderColor: activeCat.color + "20" }]}>
              <View style={[styles.tableHeader, { backgroundColor: activeCat.color }]}>
                <View style={[styles.tableHeaderCell, { flex: 1.2 }]}>
                  <Text style={styles.tableHeaderText}>{isAr ? "الوزن (كغ)" : "Weight (kg)"}</Text>
                </View>
                <View style={styles.tableHeaderCell}>
                  <Text style={styles.tableHeaderText}>{isAr ? "المقاس" : "Size"}</Text>
                </View>
              </View>
              {WEIGHT_SIZES.map((item, idx) => (
                <View key={idx} style={[
                  styles.tableRow,
                  idx % 2 === 0 && { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "#F9FAFB" },
                  weightNum >= item.min && weightNum <= item.max && { backgroundColor: activeCat.color + "15" },
                ]}>
                  <View style={[styles.tableCell, { flex: 1.2 }]}>
                    <Text style={[styles.tableCellText, { color: isDark ? "#E5E7EB" : "#374151" }]}>
                      {item.max === 999 ? (isAr ? `${item.min} فأكثر` : `${item.min}+`) : (item.min === 0 ? (isAr ? `أقل من ${item.max + 1}` : `< ${item.max + 1}`) : `${item.min} – ${item.max}`)}
                    </Text>
                  </View>
                  <View style={styles.tableCell}>
                    <Text style={[styles.tableCellText, { fontFamily: "Poppins_700Bold", color: activeCat.color }]}>
                      {item.sizeAr}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeInDown.delay(400).springify()} style={styles.tableContainer}>
            <View style={[styles.tableHeader, { backgroundColor: activeCat.color }]}>
              {SIZE_DATA[activeCategory as NonClothesKey].headers.map((h, i) => (
                <View key={i} style={[styles.tableHeaderCell, i === 0 && { flex: 0.8 }]}>
                  <Text style={styles.tableHeaderText}>{h}</Text>
                </View>
              ))}
            </View>
            {SIZE_DATA[activeCategory as NonClothesKey].rows.map((row, rowIdx) => (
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
        )}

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
                ? "المقاس المقترح من ريفا يعتمد على الوزن كمرجع أساسي. ادخلي وزنك بالكيلوغرام وسيظهر المقاس المناسب تلقائياً. عند تقارب الوزن مع نهاية المقاس، يُفضل اختيار المقاس الأكبر للراحة."
                : "Riva's suggested size uses weight as the primary reference. Enter your weight in kg and the appropriate size will appear automatically. When weight is close to a size boundary, choose the larger size for comfort.")
              : activeCategory === "shoes" ? (isAr
                ? "ضعي قدمك على ورقة بيضاء وارسمي خطاً حول قدمك. قيسي المسافة من الكعب الى أطول إصبع. هذا هو طول قدمك. قارنيه بالجدول أعلاه."
                : "Place your foot on white paper and trace around it. Measure from heel to longest toe. This is your foot length. Compare with the table above.")
              : activeCategory === "accessories" ? (isAr
                ? "للخواتم: لفي خيطاً حول إصبعك واقطعيه عند نقطة الالتقاء. قيسي الخيط بالمسطرة. للأساور: قيسي معصمك وأضيفي 1-2 سم."
                : "For rings: wrap string around finger and cut at meeting point. Measure with ruler. For bracelets: measure wrist and add 1-2cm.")
              : activeCategory === "hijabs" ? (isAr
                ? "قيسي محيط رأسك بشريط قياس مرن فوق الأذنين وحول الجبهة. سجلي القياس بالسنتيمتر. للحجابات المربعة: الحجم الكبير أفضل للفات المتعددة."
                : "Measure head circumference with flexible tape above ears and around forehead. Record in cm. For square hijabs: larger size is better for multiple wraps.")
              : activeCategory === "lingerie" ? (isAr
                ? "قيسي محيط الصدر من أوسع نقطة وأسفل الصدر مباشرة. الفرق بين القياسين يحدد حجم الكوب. كل 2.5 سم فرق = حجم كوب واحد (A=2.5, B=5, C=7.5, D=10)."
                : "Measure bust at widest point and underbust. The difference determines cup size. Every 2.5cm difference = one cup size (A=2.5, B=5, C=7.5, D=10).")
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
  headerImageWrapper: {
    width: "100%",
    height: 200,
    position: "relative",
  },
  headerBgImage: {
    width: "100%",
    height: "100%",
  },
  headerGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "70%",
  },
  headerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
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
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  headerSub: {
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
    color: "#FDE68A",
    letterSpacing: 4,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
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
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(156,163,175,0.2)",
    gap: 4,
  },
  categoryText: {
    fontSize: 10,
    fontFamily: "Poppins_600SemiBold",
  },
  weightCalcCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    marginBottom: 16,
    backgroundColor: "rgba(124,58,237,0.04)",
  },
  weightCalcTitle: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    textAlign: "right",
  },
  weightCalcSub: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    textAlign: "right",
  },
  weightInputRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  weightInput: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    fontSize: 18,
    fontFamily: "Poppins_600SemiBold",
    paddingHorizontal: 16,
  },
  kgLabel: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
  },
  sizeResultBox: {
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    alignItems: "center",
  },
  sizeResultLabel: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    marginBottom: 6,
  },
  sizeResultValue: {
    fontSize: 36,
    fontFamily: "Poppins_700Bold",
  },
  warningBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    color: "#92400E",
    textAlign: "right",
  },
  weightTableContainer: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    marginBottom: 4,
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
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  tipsTitle: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
  },
  tipRow: {
    flexDirection: "row-reverse",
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
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  howToTitle: {
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
    textAlign: "right",
  },
  howToText: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    lineHeight: 22,
  },
});
