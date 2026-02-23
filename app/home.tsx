import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  Dimensions,
  ImageSourcePropType,
  I18nManager,
  ScrollView,
  Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { Image } from "expo-image";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { useStories } from "@/contexts/StoryContext";
import { t } from "@/constants/translations";
import StoryViewer from "@/components/StoryViewer";
import AsyncStorage from "@react-native-async-storage/async-storage";

const rivaLogo = require("@/assets/images/riva-logo.jpg");
const bannerImage = require("@/assets/images/banner.png");
const menuBgTrack = require("@/assets/images/menu-track.jpeg");
const menuBgLatest = require("@/assets/images/menu-latest.jpg");
const menuBgDirect = require("@/assets/images/menu-direct.jpg");
const menuBgContact = require("@/assets/images/menu-contact.jpg");
const reservedBg = require("@/assets/images/reserved-bg.jpg");

const { width } = Dimensions.get("window");

const LOGO_SIZE = 100;
const RING_SIZE = LOGO_SIZE + 12;
const RING_BORDER = 3;

interface MenuButtonProps {
  icon: React.ReactNode;
  label: string;
  subtitle: string;
  onPress: () => void;
  index: number;
  bgImage: ImageSourcePropType;
  isRTL: boolean;
}

function MenuButton({ icon, label, subtitle, onPress, index, bgImage, isRTL }: MenuButtonProps) {
  const darkOverlay = useSharedValue(0);
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (navTimer.current) clearTimeout(navTimer.current);
    };
  }, []);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: darkOverlay.value,
  }));

  const handlePress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    darkOverlay.value = withTiming(1, { duration: 400, easing: Easing.out(Easing.quad) });
    navTimer.current = setTimeout(() => {
      onPress();
      darkOverlay.value = 0;
    }, 450);
  };

  return (
    <Animated.View entering={FadeInDown.delay(200 + index * 100).springify()}>
      <Pressable
        onPress={handlePress}
        style={({ pressed }) => [
          styles.menuButton,
          { transform: [{ scale: pressed ? 0.97 : 1 }] },
        ]}
      >
        <Image source={bgImage} style={styles.menuBgImage} contentFit="cover" />
        <View style={styles.menuOverlay} />
        <Animated.View style={[styles.menuDarkOverlay, overlayStyle]} pointerEvents="none" />
        <View style={[styles.menuContent, isRTL && styles.menuContentRTL]}>
          <View style={[styles.menuIconContainer, isRTL ? { marginLeft: 16, marginRight: 0 } : {}]}>{icon}</View>
          <View style={[styles.menuTextContainer, isRTL && { alignItems: "flex-end" }]}>
            <Text style={[styles.menuLabel, isRTL && { textAlign: "right" }]}>{label}</Text>
            <Text style={[styles.menuSubtitle, isRTL && { textAlign: "right" }]}>{subtitle}</Text>
          </View>
          <Feather name={isRTL ? "chevron-left" : "chevron-right"} size={20} color="#D4A0E8" />
        </View>
      </Pressable>
    </Animated.View>
  );
}

function StoryRing({ hasStories, onPress, isDark }: { hasStories: boolean; onPress: () => void; isDark: boolean }) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (hasStories) {
      rotation.value = withRepeat(
        withTiming(360, { duration: 4000, easing: Easing.linear }),
        -1,
        false
      );
    } else {
      rotation.value = 0;
    }
  }, [hasStories]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const ringGapColor = isDark ? "#050E3C" : "#F5F5F5";

  return (
    <View style={styles.storyRingWrapper}>
      <Pressable onPress={onPress} testID="story-ring-pressable" style={styles.storyRingContainer}>
        <Animated.View style={[styles.storyRingOuter, animatedStyle]} pointerEvents="none">
          {hasStories ? (
            <LinearGradient
              colors={["#F58529", "#DD2A7B", "#8134AF", "#515BD4", "#DD2A7B", "#F58529"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.storyRingGradient}
            />
          ) : (
            <View style={[styles.storyRingGradient, { backgroundColor: "rgba(150,150,150,0.4)" }]} />
          )}
        </Animated.View>
        <View style={[styles.storyRingGap, { borderColor: ringGapColor }]} pointerEvents="none">
          <View style={styles.logoFloating}>
            <Image source={rivaLogo} style={styles.logoImage} contentFit="cover" />
          </View>
        </View>
      </Pressable>

    </View>
  );
}

interface ReservedProduct {
  id: string;
  imageUri: string;
  size: string;
  orderNumber: number;
  date: string;
}

const RESERVED_KEY = "riva_reserved_products";
const RESERVED_CARD_SIZE = 110;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const { language, isDark, toggleLanguage, toggleDarkMode } = useAppSettings();
  const { hasStories } = useStories();
  const colors = getColors(isDark);
  const isRTL = language === "ar";
  const [showStoryViewer, setShowStoryViewer] = useState(false);
  const [reservedProducts, setReservedProducts] = useState<ReservedProduct[]>([]);
  const [zoomImageUri, setZoomImageUri] = useState<string | null>(null);

  const loadReserved = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(RESERVED_KEY);
      if (stored) setReservedProducts(JSON.parse(stored));
    } catch {}
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReserved();
    }, [loadReserved])
  );

  const handleOpenStories = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setShowStoryViewer(true);
  };


  const menuItems = [
    {
      icon: <MaterialCommunityIcons name="truck-delivery-outline" size={26} color="#D4A0E8" />,
      label: t("trackCustomerOrders", language),
      subtitle: t("trackSubtitle", language),
      route: "/track-orders" as const,
      bg: menuBgTrack,
    },
    {
      icon: <MaterialCommunityIcons name="shopping-outline" size={26} color="#D4A0E8" />,
      label: t("directSales", language),
      subtitle: t("directSubtitle", language),
      route: "/direct-sales" as const,
      bg: menuBgDirect,
    },
    {
      icon: <Ionicons name="chatbubbles-outline" size={26} color="#D4A0E8" />,
      label: t("contactUs", language),
      subtitle: t("contactSubtitle", language),
      route: "/contact" as const,
      bg: menuBgContact,
    },
    {
      icon: <Ionicons name="people-outline" size={26} color="#D4A0E8" />,
      label: t("latestOrders", language),
      subtitle: t("latestSubtitle", language),
      route: "/latest-orders" as const,
      bg: menuBgLatest,
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomInset + 16 }}>
        <View style={styles.bannerSection}>
          <View style={styles.bannerWrapper}>
            <Image source={bannerImage} style={styles.bannerImage} contentFit="cover" />
            <LinearGradient
              colors={["transparent", isDark ? "#050E3C" : "rgba(0,0,0,0.85)"]}
              style={styles.bannerGradient}
              start={{ x: 0, y: 0.3 }}
              end={{ x: 0, y: 1 }}
            />
            <View style={[styles.headerCurve, { backgroundColor: colors.background }]} />
          </View>

          <View style={styles.logoRow}>
            <Pressable onPress={toggleLanguage} style={styles.toggleBtn}>
              <Ionicons name="language" size={16} color="#D4A0E8" />
              <Text style={styles.toggleText}>{language === "ar" ? "EN" : "عربي"}</Text>
            </Pressable>

            <Animated.View entering={FadeInUp.delay(100).springify()}>
              <StoryRing
                hasStories={hasStories}
                onPress={handleOpenStories}
                isDark={isDark}
              />
            </Animated.View>

            <Pressable onPress={toggleDarkMode} style={styles.toggleBtn}>
              <Ionicons name={isDark ? "sunny" : "moon"} size={16} color="#D4A0E8" />
              <Text style={styles.toggleText}>{isDark ? (language === "ar" ? "فاتح" : "Light") : (language === "ar" ? "داكن" : "Dark")}</Text>
            </Pressable>
          </View>

          <Animated.Text entering={FadeInUp.delay(300).springify()} style={[styles.brandTagline, { color: colors.primary }]}>
            Riva Shop
          </Animated.Text>
        </View>

        <View style={styles.menuContainer}>
          {menuItems.map((item, index) => (
            <MenuButton
              key={item.route}
              icon={item.icon}
              label={item.label}
              subtitle={item.subtitle}
              onPress={() => router.push(item.route)}
              index={index}
              bgImage={item.bg}
              isRTL={isRTL}
            />
          ))}
        </View>

        {reservedProducts.length > 0 && (
          <Animated.View entering={FadeInDown.delay(600).springify()}>
            <View style={styles.reservedSection}>
              <View style={styles.reservedHeaderWrapper}>
                <Image source={reservedBg} style={styles.reservedBgImage} contentFit="cover" />
                <LinearGradient
                  colors={["rgba(5,14,60,0.75)", "rgba(88,28,135,0.85)"]}
                  style={styles.reservedBgOverlay}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
                <View style={[styles.reservedHeaderContent, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                  <View style={styles.reservedIconBox}>
                    <Ionicons name="sparkles" size={22} color="#FDE68A" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.reservedTitle, { textAlign: isRTL ? "right" : "left" }]}>
                      {t("latestReserved", language)}
                    </Text>
                    <Text style={[styles.reservedSubtitle, { textAlign: isRTL ? "right" : "left" }]}>
                      {reservedProducts.length} {isRTL ? "منتج محجوز" : "reserved items"}
                    </Text>
                  </View>
                </View>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.reservedScroll}
                style={{ backgroundColor: colors.card }}
              >
                {reservedProducts.slice(0, 20).map((item, index) => (
                  <Animated.View key={item.id} entering={FadeInDown.delay(700 + index * 50).springify()}>
                    <Pressable onPress={() => setZoomImageUri(item.imageUri)}>
                      <View style={[styles.reservedCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Image source={{ uri: item.imageUri }} style={styles.reservedCardImage} contentFit="cover" />
                        <LinearGradient
                          colors={["transparent", "rgba(0,0,0,0.7)"]}
                          style={styles.reservedCardGradient}
                          start={{ x: 0, y: 0.4 }}
                          end={{ x: 0, y: 1 }}
                        />
                        <View style={styles.reservedCardInfo}>
                          {item.size ? (
                            <Text style={styles.reservedCardSize} numberOfLines={1}>{item.size}</Text>
                          ) : null}
                          <Text style={styles.reservedCardOrder}>#{String(item.orderNumber || 0).padStart(3, "0")}</Text>
                        </View>
                        <View style={styles.reservedCardBadge}>
                          <Ionicons name="bookmark" size={10} color="#FDE68A" />
                        </View>
                      </View>
                    </Pressable>
                  </Animated.View>
                ))}
              </ScrollView>
            </View>
          </Animated.View>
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

      <StoryViewer
        visible={showStoryViewer}
        onClose={() => setShowStoryViewer(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bannerSection: {
    alignItems: "center",
  },
  bannerWrapper: {
    position: "relative",
    width: "100%",
    height: 300,
  },
  bannerImage: {
    width: "100%",
    height: "100%",
  },
  bannerGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "60%",
  },
  headerCurve: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    marginTop: -60,
  },
  toggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(212,160,232,0.1)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(212,160,232,0.2)",
  },
  toggleText: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    color: "#D4A0E8",
  },
  storyRingWrapper: {
    width: RING_SIZE,
    height: RING_SIZE + 10,
    alignItems: "center",
  },
  storyRingContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  storyRingOuter: {
    position: "absolute",
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    overflow: "hidden",
  },
  storyRingGradient: {
    width: "100%",
    height: "100%",
  },
  storyRingGap: {
    width: RING_SIZE - RING_BORDER * 2,
    height: RING_SIZE - RING_BORDER * 2,
    borderRadius: (RING_SIZE - RING_BORDER * 2) / 2,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoFloating: {
    width: LOGO_SIZE - 6,
    height: LOGO_SIZE - 6,
    borderRadius: (LOGO_SIZE - 6) / 2,
    overflow: "hidden",
  },
  logoImage: {
    width: "100%",
    height: "100%",
  },
  brandTagline: {
    fontSize: 22,
    fontFamily: "MontserratAlternates_700Bold",
    marginTop: 8,
    marginBottom: 14,
    letterSpacing: 1,
  },
  menuContainer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 14,
  },
  menuButton: {
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  menuBgImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  menuOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  menuContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
  },
  menuContentRTL: {
    flexDirection: "row-reverse",
  },
  menuIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: "rgba(212,160,232,0.12)",
    borderWidth: 1,
    borderColor: "rgba(212,160,232,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuLabel: {
    fontSize: 16,
    fontFamily: "PlayfairDisplay_700Bold",
    color: "#E4C1F0",
  },
  menuSubtitle: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.5)",
    marginTop: 3,
  },
  menuDarkOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 16,
  },
  reservedSection: {
    marginTop: 24,
    marginHorizontal: 20,
    borderRadius: 20,
    overflow: "hidden",
  },
  reservedHeaderWrapper: {
    height: 90,
    overflow: "hidden",
  },
  reservedBgImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  reservedBgOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  reservedHeaderContent: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 18,
    gap: 14,
  },
  reservedIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(253,232,138,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  reservedTitle: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
  },
  reservedSubtitle: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.7)",
    marginTop: 2,
  },
  reservedScroll: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  reservedCard: {
    width: RESERVED_CARD_SIZE,
    height: RESERVED_CARD_SIZE + 30,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
  },
  reservedCardImage: {
    width: "100%",
    height: "100%",
  },
  reservedCardGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "60%",
  },
  reservedCardInfo: {
    position: "absolute",
    bottom: 6,
    left: 6,
    right: 6,
    gap: 2,
  },
  reservedCardSize: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
  },
  reservedCardOrder: {
    fontSize: 10,
    fontFamily: "Poppins_500Medium",
    color: "rgba(255,255,255,0.75)",
  },
  reservedCardBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(88,28,135,0.8)",
    alignItems: "center",
    justifyContent: "center",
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
