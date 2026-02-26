import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  Linking,
  ScrollView,
  Alert,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, FontAwesome, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Image } from "expo-image";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";

const headerContactBg = require("@/assets/images/header-contact.jpg");

const { width } = Dimensions.get("window");

interface RivaPage {
  nameAr: string;
  nameEn: string;
  icon: string;
  iconColor: string;
  bgColor: string;
  facebook: string;
  instagram: string;
}

const RIVA_PAGES: RivaPage[] = [
  {
    nameAr: "ريفا للملابس النسائية",
    nameEn: "Riva Women's Clothing",
    icon: "tshirt-crew-outline",
    iconColor: "#E91E8C",
    bgColor: "#E91E8C",
    facebook: "https://www.facebook.com/share/17x56UCZCV/",
    instagram: "https://www.instagram.com/riva.women.shop?igsh=bXN1Mjc5eThra2k=",
  },
  {
    nameAr: "ريفا للاكسسوارات",
    nameEn: "Riva Accessories",
    icon: "diamond-stone",
    iconColor: "#FF9500",
    bgColor: "#FF9500",
    facebook: "https://www.facebook.com/share/18GgE2kTpd/",
    instagram: "https://www.instagram.com/riva.accessories.shop?igsh=MW5obXJ5ZWJjZHZ1Ng==",
  },
  {
    nameAr: "ريفا للحجابات والقبعات",
    nameEn: "Riva Veils & Hats",
    icon: "hat-fedora",
    iconColor: "#8B5CF6",
    bgColor: "#8B5CF6",
    facebook: "https://www.facebook.com/share/1AwtJqFq8W/",
    instagram: "https://www.instagram.com/riva.veil.shop?igsh=MXFwaHkxNHptc3Buaw==",
  },
  {
    nameAr: "ريفا للمكياج والجمال",
    nameEn: "Riva Makeup & Beauty",
    icon: "brush",
    iconColor: "#EC4899",
    bgColor: "#EC4899",
    facebook: "https://www.facebook.com/share/17jX4yznNe/",
    instagram: "https://www.instagram.com/riva.makeup.shop?igsh=d3BjYXg2czloYXRy",
  },
  {
    nameAr: "ريفا للأحذية",
    nameEn: "Riva Shoes",
    icon: "shoe-heel",
    iconColor: "#14B8A6",
    bgColor: "#14B8A6",
    facebook: "https://www.facebook.com/share/1CVrwTn2jT/",
    instagram: "https://www.instagram.com/riva.shoes.shop?igsh=MTI2ZWJwMGtzODlqdQ==",
  },
  {
    nameAr: "ريفا لانجري",
    nameEn: "Riva Lingerie",
    icon: "heart-outline",
    iconColor: "#F43F5E",
    bgColor: "#F43F5E",
    facebook: "https://www.facebook.com/share/1E1KB8HYfp/",
    instagram: "https://www.instagram.com/riva.lingerie.shop?igsh=MTRhbGZkcGE4eTR3Zg==",
  },
];

export default function ContactScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isAr = language === "ar";
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const openLink = async (url: string) => {
    haptic();
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(isAr ? "خطأ" : "Error", isAr ? "تعذر فتح الرابط" : "Could not open link");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.headerImageWrapper}>
        <Image source={headerContactBg} style={styles.headerBgImage} contentFit="cover" />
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
              <Text style={styles.headerTitleImg}>{t("contactUs", language)}</Text>
              <Text style={styles.headerSubText}>RIVA</Text>
            </View>
            <View style={{ width: 40 }} />
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomInset + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.delay(80).springify()} style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <LinearGradient
            colors={["#7C3AED20", "#EC489920"]}
            style={styles.heroGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          <View style={styles.heroIconRow}>
            <FontAwesome name="facebook-square" size={28} color="#1877F2" />
            <FontAwesome name="instagram" size={28} color="#E4405F" />
          </View>
          <Text style={[styles.heroTitle, { color: colors.text }]}>
            {isAr ? "تابعونا على مواقع التواصل" : "Follow Us on Social Media"}
          </Text>
          <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
            {isAr ? "6 صفحات متخصصة لكل قسم من أقسام ريفا" : "6 specialized pages for each Riva department"}
          </Text>
        </Animated.View>

        <View style={styles.cardsContainer}>
          {RIVA_PAGES.map((page, index) => {
            const isExpanded = expandedIndex === index;
            return (
              <Animated.View
                key={index}
                entering={FadeInDown.delay(150 + index * 80).springify()}
              >
                <Pressable
                  onPress={() => {
                    haptic();
                    setExpandedIndex(isExpanded ? null : index);
                  }}
                  style={[
                    styles.pageCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: isExpanded ? page.bgColor + "50" : colors.border,
                      borderWidth: isExpanded ? 1.5 : 1,
                    },
                  ]}
                >
                  <View style={[styles.pageCardHeader, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                    <View style={[styles.pageIconBox, { backgroundColor: page.bgColor + "18" }]}>
                      <MaterialCommunityIcons name={page.icon as any} size={26} color={page.iconColor} />
                    </View>
                    <View style={[styles.pageTextBox, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
                      <Text style={[styles.pageName, { color: colors.text }]}>
                        {isAr ? page.nameAr : page.nameEn}
                      </Text>
                      <Text style={[styles.pageHint, { color: colors.textSecondary }]}>
                        {isAr ? "اضغط لعرض الروابط" : "Tap to view links"}
                      </Text>
                    </View>
                    <Ionicons
                      name={isExpanded ? "chevron-up" : "chevron-down"}
                      size={20}
                      color={colors.textSecondary}
                    />
                  </View>

                  {isExpanded && (
                    <View style={styles.linksContainer}>
                      <View style={[styles.linkDivider, { backgroundColor: colors.border }]} />
                      <View style={[styles.linksRow, { flexDirection: isAr ? "row-reverse" : "row" }]}>
                        <Pressable
                          onPress={() => openLink(page.facebook)}
                          style={[styles.linkButton, { backgroundColor: "#1877F2" + "12" }]}
                        >
                          <FontAwesome name="facebook-square" size={22} color="#1877F2" />
                          <Text style={[styles.linkButtonText, { color: "#1877F2" }]}>Facebook</Text>
                          <Ionicons name="open-outline" size={14} color="#1877F2" />
                        </Pressable>

                        <Pressable
                          onPress={() => openLink(page.instagram)}
                          style={[styles.linkButton, { backgroundColor: "#E4405F" + "12" }]}
                        >
                          <FontAwesome name="instagram" size={22} color="#E4405F" />
                          <Text style={[styles.linkButtonText, { color: "#E4405F" }]}>Instagram</Text>
                          <Ionicons name="open-outline" size={14} color="#E4405F" />
                        </Pressable>
                      </View>
                    </View>
                  )}
                </Pressable>
              </Animated.View>
            );
          })}
        </View>

        <Animated.View entering={FadeInDown.delay(700).springify()} style={[styles.whatsappCard, { backgroundColor: "#25D366" + "12", borderColor: "#25D366" + "30" }]}>
          <Pressable
            onPress={() => openLink("https://wa.me/9647783371599")}
            style={[styles.whatsappInner, { flexDirection: isAr ? "row-reverse" : "row" }]}
          >
            <View style={[styles.whatsappIconBox, { backgroundColor: "#25D366" + "20" }]}>
              <FontAwesome name="whatsapp" size={28} color="#25D366" />
            </View>
            <View style={[styles.pageTextBox, { alignItems: isAr ? "flex-end" : "flex-start" }]}>
              <Text style={[styles.pageName, { color: "#25D366" }]}>
                {isAr ? "تواصل معنا عبر واتساب" : "Contact Us on WhatsApp"}
              </Text>
              <Text style={[styles.pageHint, { color: "#25D366" + "90" }]}>
                {isAr ? "للاستفسارات والطلبات" : "For inquiries and orders"}
              </Text>
            </View>
            <Ionicons name="open-outline" size={18} color="#25D366" />
          </Pressable>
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
    color: "#67E8F9",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  headerSubText: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    color: "#F9A8D4",
    letterSpacing: 5,
    marginTop: -2,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  heroCard: {
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    marginBottom: 16,
    overflow: "hidden",
  },
  heroGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  heroIconRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 19,
    fontFamily: "Poppins_700Bold",
    textAlign: "center",
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  cardsContainer: {
    gap: 10,
    marginBottom: 16,
  },
  pageCard: {
    borderRadius: 16,
    padding: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  pageCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  pageIconBox: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  pageTextBox: {
    flex: 1,
  },
  pageName: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  pageHint: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    marginTop: 2,
  },
  linksContainer: {
    marginTop: 12,
  },
  linkDivider: {
    height: 1,
    marginBottom: 12,
  },
  linksRow: {
    flexDirection: "row",
    gap: 10,
  },
  linkButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  linkButtonText: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
  },
  whatsappCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  whatsappInner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  whatsappIconBox: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
