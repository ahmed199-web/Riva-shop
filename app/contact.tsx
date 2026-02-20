import React from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  Linking,
  ScrollView,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, FontAwesome, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";

interface SocialLink {
  name: string;
  icon: React.ReactNode;
  color: string;
  url: string;
  description: string;
}

export default function ContactScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isRTL = language === "ar";

  const socialLinks: SocialLink[] = [
    {
      name: t("facebook", language),
      icon: <FontAwesome name="facebook" size={28} color="#1877F2" />,
      color: "#E7F0FF",
      url: "https://www.facebook.com",
      description: t("followUs", language),
    },
    {
      name: t("instagram", language),
      icon: <FontAwesome name="instagram" size={28} color="#E4405F" />,
      color: "#FDEDF1",
      url: "https://www.instagram.com",
      description: t("seeProducts", language),
    },
    {
      name: t("whatsapp", language),
      icon: <FontAwesome name="whatsapp" size={28} color="#25D366" />,
      color: "#E6F9ED",
      url: "https://wa.me/",
      description: t("chatWithUs", language),
    },
  ];

  const handleOpenLink = async (url: string, name: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert("Cannot Open", `Unable to open ${name}. Please try again later.`);
      }
    } catch (error) {
      Alert.alert("Error", `Failed to open ${name}`);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={[styles.headerRow, { paddingTop: topInset + 8, flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name={isRTL ? "arrow-forward" : "arrow-back"} size={24} color={colors.textLight} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.textLight }]}>{t("contactUs", language)}</Text>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomInset + 20 }]}
      >
        <Animated.View entering={FadeInDown.delay(100).springify()} style={[styles.infoCard, { backgroundColor: colors.card, shadowColor: colors.primary, borderColor: colors.border }]}>
          <View style={[styles.infoIconContainer, { backgroundColor: colors.accent }]}>
            <MaterialCommunityIcons name="headset" size={36} color={colors.primary} />
          </View>
          <Text style={[styles.infoTitle, { color: colors.text }]}>{t("getInTouch", language)}</Text>
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            {t("connectMessage", language)}
          </Text>
        </Animated.View>

        <View style={styles.socialContainer}>
          {socialLinks.map((link, index) => (
            <Animated.View
              key={index}
              entering={FadeInDown.delay(200 + index * 100).springify()}
            >
              <Pressable
                onPress={() => handleOpenLink(link.url, link.name)}
                style={({ pressed }) => [
                  styles.socialCard,
                  {
                    opacity: pressed ? 0.9 : 1,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                    backgroundColor: colors.card,
                    shadowColor: colors.primary,
                    borderColor: colors.border,
                    flexDirection: isRTL ? "row-reverse" : "row",
                  },
                ]}
              >
                <View style={[styles.socialIconContainer, { backgroundColor: link.color, marginRight: isRTL ? 0 : 14, marginLeft: isRTL ? 14 : 0 }]}>
                  {link.icon}
                </View>
                <View style={styles.socialTextContainer}>
                  <Text style={[styles.socialName, { color: colors.text, textAlign: isRTL ? "right" : "left" }]}>{link.name}</Text>
                  <Text style={[styles.socialDescription, { color: colors.textSecondary, textAlign: isRTL ? "right" : "left" }]}>{link.description}</Text>
                </View>
                <Ionicons name="open-outline" size={18} color={colors.textSecondary} />
              </Pressable>
            </Animated.View>
          ))}
        </View>

        <Animated.View entering={FadeInDown.delay(500).springify()} style={[styles.footerCard, { backgroundColor: colors.accent }]}>
          <MaterialCommunityIcons name="clock-outline" size={20} color={colors.primary} />
          <View style={styles.footerTextContainer}>
            <Text style={[styles.footerTitle, { color: colors.text }]}>Working Hours</Text>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>Saturday - Thursday: 9 AM - 9 PM</Text>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>Friday: Closed</Text>
          </View>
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
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Poppins_600SemiBold",
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  infoCard: {
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    marginBottom: 20,
  },
  infoIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  infoTitle: {
    fontSize: 22,
    fontFamily: "Poppins_700Bold",
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    lineHeight: 22,
  },
  socialContainer: {
    gap: 12,
    marginBottom: 20,
  },
  socialCard: {
    alignItems: "center",
    borderRadius: 16,
    padding: 16,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
  },
  socialIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  socialTextContainer: {
    flex: 1,
  },
  socialName: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
  },
  socialDescription: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginTop: 2,
  },
  footerCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  footerTextContainer: {
    flex: 1,
  },
  footerTitle: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    marginBottom: 4,
  },
  footerText: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    lineHeight: 20,
  },
});
