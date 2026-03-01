import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  Dimensions,
  FlatList,
  Modal,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Image } from "expo-image";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";
import AsyncStorage from "@react-native-async-storage/async-storage";

const getApiBase = () => {
  return Platform.OS === "web"
    ? ""
    : `https://${process.env.EXPO_PUBLIC_DOMAIN || ""}`;
};

const headerReservationsBg = require("@/assets/images/header-reservations.png");

const { width } = Dimensions.get("window");
const RESERVED_KEY = "riva_reserved_products";
const NUM_COLUMNS = 2;
const CARD_GAP = 10;
const CARD_SIZE = (width - 52) / 2;

interface ReservedProduct {
  id: string;
  imageUri: string;
  size: string;
  orderNumber: number;
  date: string;
}

export default function ReservationsScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isAr = language === "ar";
  const [products, setProducts] = useState<ReservedProduct[]>([]);
  const [zoomImageUri, setZoomImageUri] = useState<string | null>(null);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          try {
            const response = await fetch(`${getApiBase()}/api/sync/reservedProducts`);
            const result = await response.json();
            if (result.success && result.data && result.data.length > 0) {
              const now = Date.now();
              const DAY_360 = 360 * 24 * 60 * 60 * 1000;
              const filtered = result.data.filter((item: any) => {
                if (!item.date) return true;
                const parts = item.date.split("/");
                if (parts.length < 3) return true;
                const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])).getTime();
                return (now - d) < DAY_360;
              });
              setProducts(filtered);
              await AsyncStorage.setItem(RESERVED_KEY, JSON.stringify(filtered));
              return;
            }
          } catch {}
          const stored = await AsyncStorage.getItem(RESERVED_KEY);
          if (stored) {
            const all: ReservedProduct[] = JSON.parse(stored);
            const now = Date.now();
            const DAY_360 = 360 * 24 * 60 * 60 * 1000;
            const filtered = all.filter(item => {
              if (!item.date) return true;
              const parts = item.date.split("/");
              if (parts.length < 3) return true;
              const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])).getTime();
              return (now - d) < DAY_360;
            });
            if (filtered.length < all.length) {
              await AsyncStorage.setItem(RESERVED_KEY, JSON.stringify(filtered));
            }
            setProducts(filtered);
          }
        } catch {}
      })();
    }, [])
  );

  const renderItem = ({ item, index }: { item: ReservedProduct; index: number }) => (
    <Animated.View entering={FadeInDown.delay(index * 30).springify()}>
      <Pressable onPress={() => { haptic(); setZoomImageUri(item.imageUri); }}>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Image source={{ uri: item.imageUri }} style={styles.cardImage} contentFit="cover" />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.75)"]}
            style={styles.cardGradient}
            start={{ x: 0, y: 0.4 }}
            end={{ x: 0, y: 1 }}
          />
          <View style={styles.cardInfo}>
            {item.size ? <Text style={styles.cardSize} numberOfLines={1}>{item.size}</Text> : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.headerImageWrapper}>
        <Image source={headerReservationsBg} style={styles.headerBgImage} contentFit="cover" />
        <LinearGradient
          colors={["transparent", isDark ? "#050E3C" : "rgba(0,0,0,0.85)", isDark ? "#050E3C" : colors.background]}
          style={styles.headerGradientOverlay}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
        />
        <View style={[styles.headerOverlay, { paddingTop: topInset + 12 }]}>
          <View style={styles.headerRowImg}>
            <Pressable onPress={() => { haptic(); router.back(); }} style={styles.headerBtn}>
              <Ionicons name={isAr ? "chevron-forward" : "chevron-back"} size={24} color="#FFF" />
            </Pressable>
            <View style={styles.headerCenter}>
              <Text style={styles.headerTitleImg}>{t("latestReservations", language)}</Text>
              <Text style={styles.headerSubText}>RIVA</Text>
            </View>
            <View style={{ width: 40 }} />
          </View>
        </View>
      </View>

      <Animated.View entering={FadeInDown.delay(80).springify()}>
        <Pressable
          onPress={() => { haptic(); Linking.openURL("https://wa.me/9647783371599"); }}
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

      <View style={[styles.countBadge, { backgroundColor: colors.primaryLight + "20" }]}>
        <Ionicons name="bookmark" size={16} color={colors.primary} />
        <Text style={[styles.countText, { color: colors.primary }]}>
          {products.length} {isAr ? "منتج محجوز" : "reserved items"}
        </Text>
      </View>

      {products.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="bookmark-outline" size={48} color={colors.textSecondary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            {t("noReserved", language)}
          </Text>
        </View>
      ) : (
        <FlatList
          data={products}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          numColumns={NUM_COLUMNS}
          contentContainerStyle={[styles.list, { paddingBottom: bottomInset + 20 }]}
          columnWrapperStyle={styles.row}
          showsVerticalScrollIndicator={false}
        />
      )}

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
  headerGradientOverlay: {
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
  headerBtn: {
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
    color: "#E879F9",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  headerSubText: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    color: "#FDE68A",
    letterSpacing: 5,
    marginTop: -2,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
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
  countBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: 8,
    marginVertical: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  countText: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
  },
  list: {
    paddingHorizontal: 16,
  },
  row: {
    gap: CARD_GAP,
    marginBottom: CARD_GAP,
  },
  card: {
    width: CARD_SIZE,
    height: CARD_SIZE,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  cardGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "60%",
  },
  cardInfo: {
    position: "absolute",
    bottom: 6,
    left: 6,
    right: 6,
    gap: 2,
  },
  cardSize: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
  },
  cardOrder: {
    fontSize: 10,
    fontFamily: "Poppins_500Medium",
    color: "rgba(255,255,255,0.75)",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "Poppins_500Medium",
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
