import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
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
  FlatList,
  Share,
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

const getApiBase = () => {
  return Platform.OS === "web"
    ? ""
    : `https://${process.env.EXPO_PUBLIC_DOMAIN || ""}`;
};

const headerDirectBg = require("@/assets/images/header-direct.jpg");
const rivaLogo = require("@/assets/images/riva-logo.jpg");
const { width, height } = Dimensions.get("window");
const CARD_WIDTH = (width - 52) / 2;
const SLIDER_CARD_WIDTH = width - 64;
const SLIDER_CARD_HEIGHT = SLIDER_CARD_WIDTH * (4 / 3);
const STORY_WIDTH = width * 0.85;
const STORY_HEIGHT = STORY_WIDTH * (16 / 9);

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

function CategoryCarousel({
  items,
  onPress,
  onWhatsApp,
  onStoryCard,
  colors,
  language,
}: {
  items: SaleItem[];
  onPress: (item: SaleItem) => void;
  onWhatsApp: (item: SaleItem) => void;
  onStoryCard: (item: SaleItem) => void;
  colors: any;
  language: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const isAr = language === "ar";

  useEffect(() => {
    setActiveIndex(0);
  }, [items]);

  const onScroll = useCallback((e: any) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / (SLIDER_CARD_WIDTH + 12));
    setActiveIndex(idx);
  }, []);

  const renderSliderItem = useCallback(({ item, index }: { item: SaleItem; index: number }) => (
    <Animated.View entering={FadeInUp.delay(100 + index * 30).springify()} style={{ width: SLIDER_CARD_WIDTH, marginRight: 12 }}>
      <View style={[sliderStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Pressable onPress={() => onPress(item)}>
          <Image source={{ uri: item.imageUri }} style={sliderStyles.cardImage} contentFit="cover" />
          <View style={styles.cardImageOverlay}>
            <Ionicons name="expand-outline" size={16} color="#FFF" />
          </View>
        </Pressable>
        <View style={styles.cardInfo}>
          {item.size ? (
            <Text style={[styles.cardSize, { color: colors.textSecondary, flex: 1 }]} numberOfLines={1}>
              {t("size", language)}: {item.size}
            </Text>
          ) : <View style={{ flex: 1 }} />}
          <Pressable onPress={() => onStoryCard(item)} style={styles.storyCardBtn}>
            <MaterialCommunityIcons name="card-text-outline" size={16} color={colors.primary} />
          </Pressable>
          <Pressable onPress={() => onWhatsApp(item)} style={styles.shareBtn}>
            <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
          </Pressable>
        </View>
      </View>
    </Animated.View>
  ), [colors, language, onPress, onWhatsApp, onStoryCard]);

  return (
    <View>
      <FlatList
        data={items}
        renderItem={renderSliderItem}
        keyExtractor={item => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={SLIDER_CARD_WIDTH + 12}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: 16 }}
        onScroll={onScroll}
        scrollEventThrottle={16}
      />
      {items.length > 1 && (
        <View style={sliderStyles.paginationRow}>
          {items.map((_, i) => (
            <Text
              key={i}
              style={[
                sliderStyles.paginationNum,
                {
                  color: i === activeIndex ? colors.primary : colors.textSecondary,
                  fontFamily: i === activeIndex ? "Poppins_700Bold" : "Poppins_400Regular",
                  opacity: i === activeIndex ? 1 : 0.5,
                },
              ]}
            >
              {i + 1}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

export default function DirectSalesScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const [items, setItems] = useState<SaleItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [storyCardItem, setStoryCardItem] = useState<SaleItem | null>(null);
  const galleryRef = useRef<FlatList>(null);
  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isAr = language === "ar";

  const syncVersionRef = useRef<number>(0);

  const pushSalesToServer = async (data: SaleItem[]) => {
    try {
      const response = await fetch(`${getApiBase()}/api/sync/directSales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data, deviceId: "direct_sales_sync" }),
      });
      const result = await response.json();
      if (result.success) {
        syncVersionRef.current = result.version;
      }
    } catch (e) {
      console.log("Direct sales push error:", e);
    }
  };

  const pullSalesFromServer = async (): Promise<SaleItem[] | null> => {
    try {
      const response = await fetch(`${getApiBase()}/api/sync/directSales`);
      const result = await response.json();
      if (result.success && result.data) {
        syncVersionRef.current = result.version || 0;
        return result.data;
      }
    } catch (e) {
      console.log("Direct sales pull error:", e);
    }
    return null;
  };

  const loadItems = useCallback(async () => {
    try {
      const serverData = await pullSalesFromServer();
      if (serverData && serverData.length > 0) {
        setItems(serverData);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(serverData));
      } else {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const localItems = JSON.parse(stored);
          setItems(localItems);
          if (localItems.length > 0) {
            pushSalesToServer(localItems);
          }
        }
      }
    } catch (e) {
      console.error("Failed to load items", e);
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) setItems(JSON.parse(stored));
      } catch {}
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`${getApiBase()}/api/sync/version`);
        const result = await response.json();
        if (result.success && result.versions?.directSales) {
          const serverVersion = result.versions.directSales.version;
          if (serverVersion > syncVersionRef.current) {
            const serverData = await pullSalesFromServer();
            if (serverData) {
              setItems(serverData);
              await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(serverData));
            }
          }
        }
      } catch {}
    }, 10000);
    return () => clearInterval(interval);
  }, []);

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
            pushSalesToServer(updated);
          },
        },
      ]
    );
  };

  const shareViaWhatsApp = (item: SaleItem) => {
    haptic();
    const lines: string[] = [];
    lines.push(isAr ? "منتج من Riva" : "Product from Riva");
    if (item.title) lines.push(`${isAr ? "الصنف" : "Category"}: ${item.title}`);
    if (item.size) lines.push(`${t("size", language)}: ${item.size}`);
    lines.push("");
    lines.push(isAr ? "للطلب تواصل معنا عبر واتساب" : "Contact us on WhatsApp to order");
    lines.push("https://wa.me/9647783371599");
    const message = encodeURIComponent(lines.join("\n"));
    Linking.openURL(`https://wa.me/?text=${message}`);
  };

  const openGallery = (item: SaleItem) => {
    haptic();
    const idx = filteredItems.findIndex(i => i.id === item.id);
    setGalleryIndex(idx >= 0 ? idx : 0);
    setGalleryVisible(true);
  };

  const shareProduct = async (item: SaleItem) => {
    haptic();
    const lines: string[] = [];
    lines.push(isAr ? "منتج حصري من Riva" : "Exclusive product from Riva");
    if (item.title) lines.push(`${isAr ? "الصنف" : "Category"}: ${item.title}`);
    if (item.size) lines.push(`${t("size", language)}: ${item.size}`);
    lines.push("");
    lines.push(isAr ? "للطلب تواصل معنا عبر واتساب" : "Contact us on WhatsApp to order");
    lines.push("https://wa.me/9647783371599");
    try {
      await Share.share({ message: lines.join("\n") });
    } catch (e) {
      console.error("Share failed", e);
    }
  };

  const renderGalleryItem = ({ item, index }: { item: SaleItem; index: number }) => (
    <View style={[galleryStyles.gallerySlide, { width }]}>
      <Image source={{ uri: item.imageUri }} style={galleryStyles.galleryFullImage} contentFit="contain" />
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.8)"]}
        style={galleryStyles.galleryInfoGradient}
      >
        <View style={galleryStyles.galleryInfoContent}>
          {item.title ? (
            <Text style={galleryStyles.galleryItemTitle}>{item.title}</Text>
          ) : null}
          <View style={galleryStyles.galleryInfoRow}>
            {item.size ? (
              <View style={galleryStyles.galleryInfoBadge}>
                <MaterialCommunityIcons name="ruler" size={14} color="#FFF" />
                <Text style={galleryStyles.galleryInfoBadgeText}>{item.size}</Text>
              </View>
            ) : null}
          </View>
          <View style={galleryStyles.galleryActions}>
            <Pressable onPress={() => shareViaWhatsApp(item)} style={galleryStyles.galleryActionBtn}>
              <Ionicons name="logo-whatsapp" size={22} color="#25D366" />
            </Pressable>
            <Pressable onPress={() => shareProduct(item)} style={galleryStyles.galleryActionBtn}>
              <Ionicons name="share-outline" size={22} color="#FFF" />
            </Pressable>
            <Pressable onPress={() => { setGalleryVisible(false); setStoryCardItem(item); }} style={galleryStyles.galleryActionBtn}>
              <MaterialCommunityIcons name="card-text-outline" size={22} color="#F472B6" />
            </Pressable>
          </View>
        </View>
      </LinearGradient>
    </View>
  );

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

      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomInset + 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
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

        {filteredItems.length === 0 ? (
          <View style={[styles.listContent, styles.emptyState]}>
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
              <Animated.View key={cat.key} entering={FadeInDown.delay(150 + catIdx * 80).springify()} style={styles.listContent}>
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
                <CategoryCarousel
                  items={catItems}
                  onPress={openGallery}
                  onWhatsApp={shareViaWhatsApp}
                  onStoryCard={(item) => setStoryCardItem(item)}
                  colors={colors}
                  language={language}
                />
              </Animated.View>
            );
          })
        ) : (
          <View style={styles.listContent}>
            <CategoryCarousel
              items={filteredItems}
              onPress={openGallery}
              onWhatsApp={shareViaWhatsApp}
              onStoryCard={(item) => setStoryCardItem(item)}
              colors={colors}
              language={language}
            />
          </View>
        )}
      </ScrollView>

      <Modal visible={galleryVisible} transparent animationType="fade" onRequestClose={() => setGalleryVisible(false)}>
        <View style={galleryStyles.galleryOverlay}>
          <View style={[galleryStyles.galleryHeader, { paddingTop: topInset + 8 }]}>
            <Pressable onPress={() => setGalleryVisible(false)} style={galleryStyles.galleryCloseBtn}>
              <Ionicons name="close" size={26} color="#FFF" />
            </Pressable>
            <Text style={galleryStyles.galleryCounter}>
              {filteredItems.length > 0 ? `${galleryIndex + 1} ${t("productOf", language)} ${filteredItems.length}` : ""}
            </Text>
            <View style={{ width: 44 }} />
          </View>
          <FlatList
            ref={galleryRef}
            data={filteredItems}
            renderItem={renderGalleryItem}
            keyExtractor={item => item.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={galleryIndex}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / width);
              setGalleryIndex(idx);
            }}
          />
        </View>
      </Modal>

      <Modal visible={!!storyCardItem} transparent animationType="slide" onRequestClose={() => setStoryCardItem(null)}>
        <View style={galleryStyles.storyOverlay}>
          <View style={[galleryStyles.storyHeader, { paddingTop: topInset + 8 }]}>
            <Pressable onPress={() => setStoryCardItem(null)} style={galleryStyles.galleryCloseBtn}>
              <Ionicons name="close" size={26} color="#FFF" />
            </Pressable>
            <Text style={galleryStyles.storyHeaderTitle}>{t("createStoryCard", language)}</Text>
            <View style={{ width: 44 }} />
          </View>
          {storyCardItem && (
            <View style={galleryStyles.storyCardContainer}>
              <View style={[galleryStyles.storyCard, { width: STORY_WIDTH, height: STORY_HEIGHT }]}>
                <Image source={{ uri: storyCardItem.imageUri }} style={galleryStyles.storyCardImage} contentFit="cover" />
                <LinearGradient
                  colors={["rgba(0,0,0,0.4)", "transparent", "transparent", "rgba(0,0,0,0.7)"]}
                  locations={[0, 0.25, 0.6, 1]}
                  style={galleryStyles.storyCardGradient}
                >
                  <View style={galleryStyles.storyCardTop}>
                    <View style={galleryStyles.storyLogoBadge}>
                      <Image source={rivaLogo} style={galleryStyles.storyLogoImg} contentFit="cover" />
                    </View>
                    <View>
                      <Text style={galleryStyles.storyBrandName}>RIVA</Text>
                      <Text style={galleryStyles.storyBrandSub}>{t("exclusiveCollection", language)}</Text>
                    </View>
                  </View>
                  <View style={galleryStyles.storyCardBottom}>
                    {storyCardItem.title ? (
                      <Text style={galleryStyles.storyProductTitle}>{storyCardItem.title}</Text>
                    ) : null}
                    <View style={galleryStyles.storyInfoRow}>
                      {storyCardItem.size ? (
                        <View style={galleryStyles.storyInfoPill}>
                          <Text style={galleryStyles.storyInfoPillText}>{t("size", language)}: {storyCardItem.size}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={galleryStyles.storyCTARow}>
                      <View style={galleryStyles.storyCTABtn}>
                        <Text style={galleryStyles.storyCTAText}>{t("orderNow", language)}</Text>
                        <Ionicons name="logo-whatsapp" size={16} color="#FFF" />
                      </View>
                    </View>
                  </View>
                </LinearGradient>
              </View>
              <View style={galleryStyles.storyShareRow}>
                <Pressable onPress={() => { if (storyCardItem) shareViaWhatsApp(storyCardItem); }} style={[galleryStyles.storyShareBtn, { backgroundColor: "#25D366" }]}>
                  <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
                  <Text style={galleryStyles.storyShareBtnText}>{t("whatsapp", language)}</Text>
                </Pressable>
                <Pressable onPress={() => { if (storyCardItem) shareProduct(storyCardItem); }} style={[galleryStyles.storyShareBtn, { backgroundColor: colors.primary }]}>
                  <Ionicons name="share-outline" size={20} color="#FFF" />
                  <Text style={galleryStyles.storyShareBtnText}>{t("shareProduct", language)}</Text>
                </Pressable>
              </View>
            </View>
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
  storyCardBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardImageOverlay: {
    position: "absolute",
    top: 8,
    left: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.4)",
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
});

const galleryStyles = StyleSheet.create({
  galleryOverlay: {
    flex: 1,
    backgroundColor: "#000",
  },
  galleryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: "rgba(0,0,0,0.6)",
    zIndex: 10,
  },
  galleryCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  galleryCounter: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    color: "#FFF",
  },
  gallerySlide: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  galleryFullImage: {
    width: "100%",
    height: "100%",
  },
  galleryInfoGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 200,
    justifyContent: "flex-end",
  },
  galleryInfoContent: {
    padding: 20,
    paddingBottom: 40,
  },
  galleryItemTitle: {
    fontSize: 20,
    fontFamily: "Poppins_700Bold",
    color: "#FFF",
    marginBottom: 8,
  },
  galleryInfoRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  galleryInfoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  galleryInfoBadgeText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    color: "#FFF",
  },
  galleryActions: {
    flexDirection: "row",
    gap: 12,
  },
  galleryActionBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  storyOverlay: {
    flex: 1,
    backgroundColor: "#111",
  },
  storyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  storyHeaderTitle: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
    color: "#FFF",
  },
  storyCardContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 20,
  },
  storyCard: {
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  storyCardImage: {
    width: "100%",
    height: "100%",
  },
  storyCardGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "space-between",
    padding: 20,
  },
  storyCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  storyLogoBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.6)",
  },
  storyLogoImg: {
    width: "100%",
    height: "100%",
  },
  storyBrandName: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    color: "#FFF",
    letterSpacing: 3,
  },
  storyBrandSub: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.8)",
  },
  storyCardBottom: {
    gap: 10,
  },
  storyProductTitle: {
    fontSize: 22,
    fontFamily: "Poppins_700Bold",
    color: "#FFF",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  storyInfoRow: {
    flexDirection: "row",
    gap: 8,
  },
  storyInfoPill: {
    backgroundColor: "rgba(255,255,255,0.25)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  storyInfoPillText: {
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
    color: "#FFF",
  },
  storyCTARow: {
    flexDirection: "row",
    marginTop: 4,
  },
  storyCTABtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#25D366",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
  },
  storyCTAText: {
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
    color: "#FFF",
  },
  storyShareRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    justifyContent: "center",
  },
  storyShareBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
  },
  storyShareBtnText: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    color: "#FFF",
  },
});

const sliderStyles = StyleSheet.create({
  card: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  cardImage: {
    width: "100%",
    height: SLIDER_CARD_HEIGHT,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  paginationRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    marginBottom: 4,
  },
  paginationNum: {
    fontSize: 12,
    minWidth: 18,
    textAlign: "center",
  },
});
