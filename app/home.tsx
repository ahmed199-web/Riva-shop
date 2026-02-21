import React, { useState, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  Dimensions,
  ImageSourcePropType,
  I18nManager,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeIn,
  FadeOut,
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

const rivaLogo = require("@/assets/images/riva-logo.jpg");
const bannerImage = require("@/assets/images/banner.png");
const menuBgTrack = require("@/assets/images/menu-track.jpeg");
const menuBgLatest = require("@/assets/images/menu-latest.jpg");
const menuBgDirect = require("@/assets/images/menu-direct.jpg");
const menuBgContact = require("@/assets/images/menu-contact.jpg");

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
  const [showBubble, setShowBubble] = useState(false);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    };
  }, []);

  const handlePress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setShowBubble(true);
    bubbleTimer.current = setTimeout(() => {
      setShowBubble(false);
      onPress();
    }, 600);
  };

  return (
    <Animated.View entering={FadeInDown.delay(200 + index * 100).springify()}>
      <View style={{ position: "relative" }}>
        <Pressable
          onPress={handlePress}
          style={({ pressed }) => [
            styles.menuButton,
            { transform: [{ scale: pressed ? 0.97 : 1 }], opacity: pressed ? 0.9 : 1 },
          ]}
        >
          <Image source={bgImage} style={styles.menuBgImage} contentFit="cover" />
          <View style={styles.menuOverlay} />
          <View style={[styles.menuContent, isRTL && styles.menuContentRTL]}>
            <View style={[styles.menuIconContainer, isRTL ? { marginLeft: 16, marginRight: 0 } : {}]}>{icon}</View>
            <View style={[styles.menuTextContainer, isRTL && { alignItems: "flex-end" }]}>
              <Text style={[styles.menuLabel, isRTL && { textAlign: "right" }]}>{label}</Text>
              <Text style={[styles.menuSubtitle, isRTL && { textAlign: "right" }]}>{subtitle}</Text>
            </View>
            <Feather name={isRTL ? "chevron-left" : "chevron-right"} size={20} color="#D4A0E8" />
          </View>
        </Pressable>

        {showBubble && (
          <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(150)}
            style={[styles.bubble, isRTL ? { right: 16 } : { left: 16 }]}
          >
            <View style={styles.bubbleInner}>
              <Text style={styles.bubbleText}>{label}</Text>
            </View>
            <View style={[styles.bubbleArrow, isRTL ? { right: 14 } : { left: 14 }]} />
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
}

function StoryRing({ hasStories, onPress, onAddStory, isDark }: { hasStories: boolean; onPress: () => void; onAddStory: () => void; isDark: boolean }) {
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

      <Pressable onPress={onAddStory} style={styles.addStoryBtn}>
        <Ionicons name="add-circle" size={26} color="#D4A0E8" />
      </Pressable>
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const { language, isDark, toggleLanguage, toggleDarkMode } = useAppSettings();
  const { stories, hasStories, addStory } = useStories();
  const colors = getColors(isDark);
  const isRTL = language === "ar";
  const [showStoryViewer, setShowStoryViewer] = useState(false);

  const handleOpenStories = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setShowStoryViewer(true);
  };

  const handleAddStory = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [9, 16],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]) {
      await addStory(result.assets[0].uri);
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }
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
      icon: <Ionicons name="receipt-outline" size={26} color="#D4A0E8" />,
      label: t("latestOrders", language),
      subtitle: t("latestSubtitle", language),
      route: "/latest-orders" as const,
      bg: menuBgLatest,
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
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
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
              onAddStory={handleAddStory}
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

      <View style={[styles.menuContainer, { paddingBottom: bottomInset + 16 }]}>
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
  addStoryBtn: {
    position: "absolute",
    bottom: -2,
    right: -2,
    backgroundColor: "#050E3C",
    borderRadius: 14,
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTagline: {
    fontSize: 22,
    fontFamily: "MontserratAlternates_700Bold",
    marginTop: 8,
    marginBottom: 14,
    letterSpacing: 1,
  },
  menuContainer: {
    flex: 1,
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
  bubble: {
    position: "absolute",
    top: -44,
    zIndex: 10,
  },
  bubbleInner: {
    backgroundColor: "rgba(0,0,0,0.88)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bubbleText: {
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
    color: "#E4C1F0",
  },
  bubbleArrow: {
    position: "absolute",
    bottom: -6,
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 7,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "rgba(0,0,0,0.88)",
  },
});
