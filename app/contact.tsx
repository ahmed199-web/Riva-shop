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
import Colors from "@/constants/colors";

interface SocialLink {
  name: string;
  icon: React.ReactNode;
  color: string;
  url: string;
  description: string;
}

const socialLinks: SocialLink[] = [
  {
    name: "Facebook",
    icon: <FontAwesome name="facebook" size={28} color="#1877F2" />,
    color: "#E7F0FF",
    url: "https://www.facebook.com",
    description: "Follow us for updates and offers",
  },
  {
    name: "Instagram",
    icon: <FontAwesome name="instagram" size={28} color="#E4405F" />,
    color: "#FDEDF1",
    url: "https://www.instagram.com",
    description: "See our latest products and stories",
  },
  {
    name: "WhatsApp",
    icon: <FontAwesome name="whatsapp" size={28} color="#25D366" />,
    color: "#E6F9ED",
    url: "https://wa.me/",
    description: "Chat with us directly",
  },
];

export default function ContactScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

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
    <View style={styles.container}>
      <LinearGradient
        colors={[Colors.light.gradientStart, Colors.light.gradientEnd]}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={[styles.headerRow, { paddingTop: topInset + 8 }]}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={Colors.light.textLight} />
          </Pressable>
          <Text style={styles.headerTitle}>Contact Us</Text>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomInset + 20 }]}
      >
        <Animated.View entering={FadeInDown.delay(100).springify()} style={styles.infoCard}>
          <View style={styles.infoIconContainer}>
            <MaterialCommunityIcons name="headset" size={36} color={Colors.light.primary} />
          </View>
          <Text style={styles.infoTitle}>Get in Touch</Text>
          <Text style={styles.infoText}>
            We're here to help! Reach out to us through any of our social media channels below.
          </Text>
        </Animated.View>

        <View style={styles.socialContainer}>
          {socialLinks.map((link, index) => (
            <Animated.View
              key={link.name}
              entering={FadeInDown.delay(200 + index * 100).springify()}
            >
              <Pressable
                onPress={() => handleOpenLink(link.url, link.name)}
                style={({ pressed }) => [
                  styles.socialCard,
                  { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
                ]}
              >
                <View style={[styles.socialIconContainer, { backgroundColor: link.color }]}>
                  {link.icon}
                </View>
                <View style={styles.socialTextContainer}>
                  <Text style={styles.socialName}>{link.name}</Text>
                  <Text style={styles.socialDescription}>{link.description}</Text>
                </View>
                <Ionicons name="open-outline" size={18} color={Colors.light.textSecondary} />
              </Pressable>
            </Animated.View>
          ))}
        </View>

        <Animated.View entering={FadeInDown.delay(500).springify()} style={styles.footerCard}>
          <MaterialCommunityIcons name="clock-outline" size={20} color={Colors.light.primary} />
          <View style={styles.footerTextContainer}>
            <Text style={styles.footerTitle}>Working Hours</Text>
            <Text style={styles.footerText}>Saturday - Thursday: 9 AM - 9 PM</Text>
            <Text style={styles.footerText}>Friday: Closed</Text>
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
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
    color: Colors.light.textLight,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  infoCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.light.border,
    marginBottom: 20,
  },
  infoIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.light.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  infoTitle: {
    fontSize: 22,
    fontFamily: "Poppins_700Bold",
    color: Colors.light.text,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  socialContainer: {
    gap: 12,
    marginBottom: 20,
  },
  socialCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 16,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  socialIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  socialTextContainer: {
    flex: 1,
  },
  socialName: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
    color: Colors.light.text,
  },
  socialDescription: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  footerCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: Colors.light.accent,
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
    color: Colors.light.text,
    marginBottom: 4,
  },
  footerText: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
    lineHeight: 20,
  },
});
