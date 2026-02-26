import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  Dimensions,
  RefreshControl,
  ScrollView,
  Alert,
  Modal,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";

const headerDirectBg = require("@/assets/images/header-direct.jpg");
const { width } = Dimensions.get("window");
const CARD_WIDTH = (width - 52) / 2;

interface SaleItem {
  id: string;
  imageUri: string;
  title: string;
  price: string;
  size?: string;
}

const STORAGE_KEY = "riva_direct_sales";

const SALE_CATEGORIES = [
  { key: "all", icon: "view-grid-outline" as const, labelAr: "الكل", labelEn: "All" },
  { key: "clothes", icon: "tshirt-crew-outline" as const },
  { key: "accessories", icon: "watch" as const },
  { key: "hijabsHats", icon: "hat-fedora" as const },
  { key: "makeup", icon: "lipstick" as const },
  { key: "shoes", icon: "shoe-heel" as const },
  { key: "lingerie", icon: "hanger" as const },
  { key: "generalOrder", icon: "package-variant-closed" as const },
];

const CATEGORY_TITLE_MAP: Record<string, string[]> = {
  clothes: ["ملابس", "Clothes", "ملابس نسائية", "Women's Clothing"],
  accessories: ["اكسسوارات", "Accessories", "إكسسوارات"],
  hijabsHats: ["حجابات وقبعات", "Hijabs & Hats"],
  makeup: ["مكياج", "Makeup"],
  shoes: ["احذية", "Shoes", "أحذية"],
  lingerie: ["لانجري", "Lingerie"],
  generalOrder: ["طلب عام", "General Order"],
};

const haptic = () => {
  if (Platform.OS !== "web") {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
};

export default function DirectSalesScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const [items, setItems] = useState<SaleItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [zoomImageUri, setZoomImageUri] = useState<string | null>(null);
  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isAr = language === "ar";

  const loadItems = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        setItems(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Failed to load items", e);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadItems();
    setRefreshing(false);
  };

  const getCategoryForItem = (item: SaleItem): string => {
    for (const [catKey, titles] of Object.entries(CATEGORY_TITLE_MAP)) {
      if (titles.some(title => item.title.toLowerCase() === title.toLowerCase())) {
        return catKey;
      }
    }
    return "generalOrder";
  };

  const filteredItems = useMemo(() => {
    if (selectedCategory === "all") return items;
    return items.filter(item => getCategoryForItem(item) === selectedCategory);
  }, [items, selectedCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    for (const item of items) {
      const cat = getCategoryForItem(item);
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [items]);

  const deleteItem = async (id: string) => {
    haptic();
    Alert.alert(
      t("deleteItem", language),
      t("confirmDeleteItem", language),
      [
        { text: t("cancel", language), style: "cancel" },
        {
          text: t("delete", language),
          style: "destructive",
          onPress: async () => {
            const updated = items.filter((i) => i.id !== id);
            setItems(updated);
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          },
        },
      ]
    );
  };

  const shareViaWhatsApp = (item: SaleItem) => {
    haptic();
    const lines: string[] = [];
    lines.push(isAr ? "🛍️ منتج من Riva" : "🛍️ Product from Riva");
    if (item.title) lines.push(`${isAr ? "الصنف" : "Category"}: ${item.title}`);
    if (item.size) lines.push(`${t("size", language)}: ${item.size}`);
    if (item.price) lines.push(`${t("price", language)}: ${item.price}`);
    lines.push("");
    lines.push(isAr ? "للطلب تواصل معنا عبر واتساب" : "Contact us on WhatsApp to order");
    lines.push("https://wa.me/9647783371599");
    const message = encodeURIComponent(lines.join("\n"));
    Linking.openURL(`https://wa.me/?text=${message}`);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.headerImageWrapper}>
        <Image source={headerDirectBg} style={styles.headerBgImage} contentFit="cover" />
        <LinearGradient
          colors={["transparent", isDark ? "#050E3C" : "rgba(0,0,0,0.85)", isDark ? "#050E3C" : colors.background]}
          style={styles.headerGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
        />
        <View style={[styles.headerOverlay, { paddingTop: topInset + 12 }]}>
          <View style={styles.headerRowImg}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name={isAr ? "chevron-forward" : "chevron-back"} size={24} color="#FFF" />
            </Pressable>
            <View style={styles.headerCenter}>
              <Text style={styles.headerTitleImg}>{t("directSales", language)}</Text>
              <Text style={styles.headerSub}>RIVA</Text>
            </View>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.statsRow}>
            <View style={[styles.statBadge, { backgroundColor: "rgba(0,0,0,0.35)" }]}>
              <Text style={styles.statNumber}>{items.length}</Text>
              <Text style={styles.statLabel}>{isAr ? "منتج" : "Items"}</Text>
            </View>
            <View style={[styles.statBadge, { backgroundColor: "rgba(0,0,0,0.35)" }]}>
              <Text style={styles.statNumber}>
                {Object.keys(categoryCounts).filter(k => k !== "all" && categoryCounts[k] > 0).length}
              </Text>
              <Text style={styles.statLabel}>{isAr ? "تصنيف" : "Categories"}</Text>
            </View>
          </View>
        </View>
      </View>

      <Animated.View entering={FadeInDown.delay(80).springify()}>
        <Pressable
          onPress={() => { if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); Linking.openURL("https://wa.me/9647783371599"); }}
          style={styles.whatsappBanner}
        >
          <LinearGradient
            colors={["#25D366", "#128C7E"]}
            style={styles.whatsappBannerGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <View style={styles.whatsappBannerContent}>
              <View style={styles.whatsappIconCircle}>
                <Ionicons name="logo-whatsapp" size={22} color="#FFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.whatsappBannerTitle}>
                  {isAr ? "للحجز والاستفسار راسلونا الان" : "Contact us now for booking & inquiries"}
                </Text>
                <Text style={styles.whatsappBannerSub}>
                  مجموعة ريفا ⁞ Riva للتسوق
                </Text>
              </View>
              <Ionicons name="arrow-forward-circle" size={24} color="rgba(255,255,255,0.8)" />
            </View>
          </LinearGradient>
        </Pressable>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).springify()}>
        <View style={styles.deliveryNoticeContainer}>
          <LinearGradient
            colors={["#10B981", "#059669"]}
            style={styles.deliveryNotice}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <View style={styles.deliveryNoticeIcon}>
              <Ionicons name="rocket-outline" size={20} color="#FFF" />
            </View>
            <Text style={styles.deliveryNoticeText}>
              {isAr ? "مدة التوصيل خلال يومان فقط" : "Delivery within 2 days only"}
            </Text>
            <Ionicons name="flash" size={18} color="#FDE68A" />
          </LinearGradient>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(150).springify()}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {SALE_CATEGORIES.map((cat) => {
            const count = categoryCounts[cat.key] || 0;
            const isActive = selectedCategory === cat.key;
            if (cat.key !== "all" && count === 0) return null;
            return (
              <Pressable
                key={cat.key}
                onPress={() => { haptic(); setSelectedCategory(cat.key); }}
                style={[
                  styles.categoryChip,
                  {
                    backgroundColor: isActive ? colors.primary : colors.card,
                    borderColor: isActive ? colors.primary : colors.border,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={cat.icon}
                  size={18}
                  color={isActive ? colors.textLight : colors.textSecondary}
                />
                <Text style={[
                  styles.categoryChipText,
                  { color: isActive ? colors.textLight : colors.text },
                ]}>
                  {cat.key === "all"
                    ? (isAr ? cat.labelAr : cat.labelEn)
                    : t(cat.key as any, language)}
                </Text>
                <View style={[
                  styles.categoryCount,
                  { backgroundColor: isActive ? "rgba(255,255,255,0.25)" : colors.primaryLight + "20" },
                ]}>
                  <Text style={[
                    styles.categoryCountText,
                    { color: isActive ? colors.textLight : colors.primary },
                  ]}>
                    {count}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>

      <ScrollView
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomInset + 20 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {filteredItems.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="storefront-outline" size={64} color={colors.primaryLight} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("noItems", language)}</Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {t("addFirstItem", language)}
            </Text>
          </View>
        ) : selectedCategory === "all" ? (
          SALE_CATEGORIES.filter(cat => cat.key !== "all" && (categoryCounts[cat.key] || 0) > 0).map((cat, catIdx) => {
            const catItems = items.filter(item => getCategoryForItem(item) === cat.key);
            return (
              <Animated.View key={cat.key} entering={FadeInDown.delay(150 + catIdx * 80).springify()}>
                <View style={[styles.sectionHeader, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                  <View style={[styles.sectionIconBox, { backgroundColor: colors.primary + "15" }]}>
                    <MaterialCommunityIcons name={cat.icon} size={20} color={colors.primary} />
                  </View>
                  <Text style={[styles.sectionTitle, { color: colors.text, textAlign: isAr ? "right" : "left" }]}>
                    {t(cat.key as any, language)}
                  </Text>
                  <View style={[styles.sectionCount, { backgroundColor: colors.primaryLight + "20" }]}>
                    <Text style={[styles.sectionCountText, { color: colors.primary }]}>{catItems.length}</Text>
                  </View>
                </View>
                <View style={styles.gridContainer}>
                  {catItems.map((item, index) => (
                    <Animated.View key={item.id} entering={FadeInUp.delay(200 + index * 40).springify()} style={{ width: CARD_WIDTH }}>
                      <View style={[styles.card, { backgroundColor: colors.card, shadowColor: colors.primary, borderColor: colors.border }]}>
                        <Pressable onPress={() => setZoomImageUri(item.imageUri)}>
                          <Image source={{ uri: item.imageUri }} style={[styles.cardImage, { backgroundColor: colors.accent }]} contentFit="cover" />
                        </Pressable>
                        <View style={styles.cardInfo}>
                          {item.size ? (
                            <Text style={[styles.cardSize, { color: colors.textSecondary, flex: 1 }]} numberOfLines={1}>
                              {t("size", language)}: {item.size}
                            </Text>
                          ) : <View style={{ flex: 1 }} />}
                          <Pressable onPress={() => shareViaWhatsApp(item)} style={styles.shareBtn}>
                            <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
                          </Pressable>
                        </View>
                      </View>
                    </Animated.View>
                  ))}
                  {catItems.length % 2 !== 0 && <View style={{ width: CARD_WIDTH }} />}
                </View>
              </Animated.View>
            );
          })
        ) : (
          <View style={styles.gridContainer}>
            {filteredItems.map((item, index) => (
              <Animated.View key={item.id} entering={FadeInUp.delay(100 + index * 40).springify()} style={{ width: CARD_WIDTH }}>
                <View style={[styles.card, { backgroundColor: colors.card, shadowColor: colors.primary, borderColor: colors.border }]}>
                  <Pressable onPress={() => setZoomImageUri(item.imageUri)}>
                    <Image source={{ uri: item.imageUri }} style={[styles.cardImage, { backgroundColor: colors.accent }]} contentFit="cover" />
                  </Pressable>
                  <View style={styles.cardInfo}>
                    {item.size ? (
                      <Text style={[styles.cardSize, { color: colors.textSecondary, flex: 1 }]} numberOfLines={1}>
                        {t("size", language)}: {item.size}
                      </Text>
                    ) : <View style={{ flex: 1 }} />}
                    <Pressable onPress={() => shareViaWhatsApp(item)} style={styles.shareBtn}>
                      <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
                    </Pressable>
                  </View>
                </View>
              </Animated.View>
            ))}
            {filteredItems.length % 2 !== 0 && <View style={{ width: CARD_WIDTH }} />}
          </View>
        )}
      </ScrollView>

      <Modal visible={!!zoomImageUri} transparent animationType="fade" onRequestClose={() => setZoomImageUri(null)}>
        <View style={styles.zoomOverlay}>
          <Pressable onPress={() => setZoomImageUri(null)} style={styles.zoomCloseBtn}>
            <Ionicons name="close" size={28} color="#FFF" />
          </Pressable>
          {zoomImageUri && (
            <Image source={{ uri: zoomImageUri }} style={styles.zoomImage} contentFit="contain" />
          )}
        </View>
      </Modal>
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
  headerRowImg: {
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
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
  headerTitleImg: {
    fontSize: 24,
    fontFamily: "Poppins_700Bold",
    color: "#F472B6",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  headerSub: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    color: "#C4B5FD",
    letterSpacing: 5,
    marginTop: -2,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  statBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statNumber: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
  },
  statLabel: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.8)",
  },
  whatsappBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#25D366",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  whatsappBannerGradient: {
    borderRadius: 16,
  },
  whatsappBannerContent: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  whatsappIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  whatsappBannerTitle: {
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
    color: "#FFF",
    textAlign: "right",
  },
  whatsappBannerSub: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.8)",
    textAlign: "right",
    marginTop: 2,
  },
  deliveryNoticeContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  deliveryNotice: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    gap: 10,
  },
  deliveryNoticeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  deliveryNoticeText: {
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    flex: 1,
    textAlign: "center",
  },
  categoryScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  categoryChipText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
  },
  categoryCount: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  categoryCountText: {
    fontSize: 12,
    fontFamily: "Poppins_700Bold",
  },
  sectionHeader: {
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
    marginTop: 8,
  },
  sectionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
  },
  sectionCount: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  sectionCountText: {
    fontSize: 13,
    fontFamily: "Poppins_700Bold",
  },
  listContent: {
    padding: 16,
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  card: {
    borderRadius: 16,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
  },
  cardImage: {
    width: "100%",
    height: CARD_WIDTH,
  },
  cardInfo: {
    padding: 10,
    gap: 2,
    flexDirection: "row",
    alignItems: "center",
  },
  shareBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardSize: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
  },
  cardPrice: {
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
  },
  deleteButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "Poppins_600SemiBold",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 22,
  },
  zoomOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  zoomImage: {
    width: "90%",
    height: "80%",
  },
  zoomCloseBtn: {
    position: "absolute",
    top: 60,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
});
