import React from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  Dimensions,
  ImageSourcePropType,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeInDown,
  FadeInUp,
} from "react-native-reanimated";
import { Image } from "expo-image";
import Colors from "@/constants/colors";

const rivaLogo = require("@/assets/images/riva-logo.jpg");
const bannerImage = require("@/assets/images/banner.png");
const menuBgTrack = require("@/assets/images/menu-track.jpeg");
const menuBgLatest = require("@/assets/images/menu-latest.jpg");
const menuBgDirect = require("@/assets/images/menu-direct.jpg");
const menuBgContact = require("@/assets/images/menu-contact.jpg");

const { width } = Dimensions.get("window");

interface MenuButtonProps {
  icon: React.ReactNode;
  label: string;
  subtitle: string;
  onPress: () => void;
  index: number;
  bgImage: ImageSourcePropType;
}

function MenuButton({ icon, label, subtitle, onPress, index, bgImage }: MenuButtonProps) {
  const handlePress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  };

  return (
    <Animated.View entering={FadeInDown.delay(200 + index * 100).springify()}>
      <Pressable
        onPress={handlePress}
        style={({ pressed }) => [
          styles.menuButton,
          { transform: [{ scale: pressed ? 0.97 : 1 }], opacity: pressed ? 0.9 : 1 },
        ]}
      >
        <Image source={bgImage} style={styles.menuBgImage} contentFit="cover" />
        <LinearGradient
          colors={["rgba(255,255,255,0.88)", "rgba(255,255,255,0.75)"]}
          style={styles.menuOverlay}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        <View style={styles.menuContent}>
          <View style={styles.menuIconContainer}>{icon}</View>
          <View style={styles.menuTextContainer}>
            <Text style={styles.menuLabel}>{label}</Text>
            <Text style={styles.menuSubtitle}>{subtitle}</Text>
          </View>
          <Feather name="chevron-right" size={20} color={Colors.light.primaryLight} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const menuItems = [
    {
      icon: <MaterialCommunityIcons name="truck-delivery-outline" size={26} color={Colors.light.textLight} />,
      label: "Track Customer Orders",
      subtitle: "Track shipments from China to Iraq",
      route: "/track-orders" as const,
      bg: menuBgTrack,
    },
    {
      icon: <Ionicons name="receipt-outline" size={26} color={Colors.light.textLight} />,
      label: "Latest Orders",
      subtitle: "View most recent customer orders",
      route: "/latest-orders" as const,
      bg: menuBgLatest,
    },
    {
      icon: <MaterialCommunityIcons name="shopping-outline" size={26} color={Colors.light.textLight} />,
      label: "Direct Sales",
      subtitle: "Browse items available for purchase",
      route: "/direct-sales" as const,
      bg: menuBgDirect,
    },
    {
      icon: <Ionicons name="chatbubbles-outline" size={26} color={Colors.light.textLight} />,
      label: "Contact Us",
      subtitle: "Reach us on social media",
      route: "/contact" as const,
      bg: menuBgContact,
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.bannerSection}>
        <View style={styles.bannerWrapper}>
          <Image source={bannerImage} style={styles.bannerImage} contentFit="cover" />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.85)"]}
            style={styles.bannerGradient}
            start={{ x: 0, y: 0.3 }}
            end={{ x: 0, y: 1 }}
          />
          <View style={styles.headerCurve} />
        </View>
        <Animated.View entering={FadeInUp.delay(100).springify()} style={styles.logoFloating}>
          <Image source={rivaLogo} style={styles.logoImage} contentFit="cover" />
        </Animated.View>
        <Animated.Text entering={FadeInUp.delay(300).springify()} style={styles.brandTagline}>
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
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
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
    backgroundColor: Colors.light.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  logoFloating: {
    marginTop: -55,
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: "#fff",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  logoImage: {
    width: "100%",
    height: "100%",
  },
  brandTagline: {
    fontSize: 22,
    fontFamily: "MontserratAlternates_700Bold",
    color: Colors.light.primary,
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
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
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
  },
  menuContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
  },
  menuIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: Colors.light.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuLabel: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
    color: Colors.light.text,
  },
  menuSubtitle: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
});
