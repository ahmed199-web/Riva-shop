import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  Platform,
  ScrollView,
  KeyboardAvoidingView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t, Language } from "@/constants/translations";

const headerTrackBg = require("@/assets/images/header-track.jpg");

const STORAGE_KEY = "riva_tracked_orders";
const TOTAL_STEPS = 10;

interface TrackedOrder {
  id: string;
  trackingNumber: string;
  statusStep: number;
  stepDates: string[];
  createdAt: string;
}

interface TrackingStep {
  title: string;
  icon: string;
  completed: boolean;
  active: boolean;
  date: string;
}

const STEP_ICONS = [
  "checkmark-circle",
  "cube-outline",
  "car-outline",
  "airplane-outline",
  "send-outline",
  "navigate-outline",
  "location-outline",
  "time-outline",
  "layers-outline",
  "car-outline",
];

const STEP_KEYS: (keyof typeof import("@/constants/translations"))[] = [
  "step1", "step2", "step3", "step4", "step5", "step6", "step7", "step8", "step9", "step10",
] as any;

const getStepData = (lang: Language) =>
  STEP_KEYS.map((key, i) => ({
    title: t(key as any, lang),
    icon: STEP_ICONS[i],
  }));

function getAutoPercent(step: number): number {
  return Math.min(100, Math.round(((step + 1) / TOTAL_STEPS) * 100));
}

function formatStepDate(dateStr: string, lang: string): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    const month = d.getMonth() + 1;
    const day = d.getDate();
    return `${month}/${day}`;
  } catch {
    return "";
  }
}

export default function TrackOrdersScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const [trackingNumber, setTrackingNumber] = useState("");
  const [isTracking, setIsTracking] = useState(false);
  const [trackingSteps, setTrackingSteps] = useState<TrackingStep[]>([]);
  const [foundOrder, setFoundOrder] = useState<TrackedOrder | null>(null);
  const [notFound, setNotFound] = useState(false);

  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isRTL = language === "ar";

  const STEP_DATA = getStepData(language);

  const handleTrack = async () => {
    if (!trackingNumber.trim()) return;
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      const orders: TrackedOrder[] = stored ? JSON.parse(stored) : [];
      const order = orders.find(
        (o) => o.trackingNumber.toLowerCase() === trackingNumber.trim().toLowerCase()
      );

      if (order) {
        setFoundOrder(order);
        setNotFound(false);
        setIsTracking(true);
        const stepDates = order.stepDates || [];
        const steps: TrackingStep[] = STEP_DATA.map((step, index) => ({
          ...step,
          completed: index <= order.statusStep,
          active: index === order.statusStep,
          date: stepDates[index] || "",
        }));
        setTrackingSteps(steps);
      } else {
        setFoundOrder(null);
        setNotFound(true);
        setIsTracking(false);
        setTrackingSteps([]);
      }
    } catch (e) {
      console.error("Failed to search orders", e);
    }
  };

  const handleClear = () => {
    setTrackingNumber("");
    setIsTracking(false);
    setTrackingSteps([]);
    setFoundOrder(null);
    setNotFound(false);
  };

  const deliveryPercent = foundOrder ? getAutoPercent(foundOrder.statusStep) : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.headerImageWrapper}>
        <Image source={headerTrackBg} style={styles.headerBgImage} contentFit="cover" />
        <LinearGradient
          colors={["transparent", isDark ? "#050E3C" : "rgba(0,0,0,0.85)", isDark ? "#050E3C" : colors.background]}
          style={styles.headerGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
        />
        <View style={[styles.headerOverlay, { paddingTop: topInset + 12 }]}>
          <View style={styles.headerRow}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name={isRTL ? "chevron-forward" : "chevron-back"} size={24} color="#FFF" />
            </Pressable>
            <View style={styles.headerCenter}>
              <Text style={styles.headerTitleImg}>{t("trackOrders", language)}</Text>
              <Text style={styles.headerSub}>RIVA</Text>
            </View>
            <Pressable onPress={() => router.push("/manage-orders")} style={styles.manageButton}>
              <Feather name="settings" size={20} color="#FFF" />
            </Pressable>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={styles.content}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomInset + 20 }]}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View entering={FadeInDown.delay(100).springify()} style={[styles.searchCard, { backgroundColor: colors.card, shadowColor: colors.primary, borderColor: colors.border }]}>
            <Text style={[styles.searchLabel, { color: colors.text, textAlign: isRTL ? "right" : "left" }]}>{t("enterTracking", language)}</Text>
            <View style={[styles.searchRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Feather name="search" size={18} color={colors.textSecondary} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text, textAlign: isRTL ? "right" : "left" }]}
                  placeholder="e.g. RV-2024-001234"
                  placeholderTextColor={colors.textSecondary}
                  value={trackingNumber}
                  onChangeText={(text) => {
                    setTrackingNumber(text);
                    if (notFound) setNotFound(false);
                  }}
                  autoCapitalize="characters"
                  returnKeyType="search"
                  onSubmitEditing={handleTrack}
                />
                {trackingNumber.length > 0 && (
                  <Pressable onPress={handleClear}>
                    <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                  </Pressable>
                )}
              </View>
              <Pressable
                onPress={handleTrack}
                style={({ pressed }) => [
                  styles.trackButton,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] },
                ]}
              >
                <Ionicons name="locate" size={22} color={colors.textLight} />
              </Pressable>
            </View>
          </Animated.View>

          {notFound && (
            <Animated.View entering={FadeInDown.delay(100).springify()} style={[styles.notFoundCard, { backgroundColor: colors.warning + "15", borderColor: colors.warning + "30" }]}>
              <Ionicons name="alert-circle-outline" size={24} color={colors.warning} />
              <View style={styles.notFoundText}>
                <Text style={[styles.notFoundTitle, { color: colors.text }]}>{t("noOrderFound", language)}</Text>
                <Text style={[styles.notFoundSubtitle, { color: colors.textSecondary }]}>
                  {t("checkTracking", language)}
                </Text>
              </View>
            </Animated.View>
          )}

          {isTracking && foundOrder && trackingSteps.length > 0 && (
            <Animated.View entering={FadeInDown.delay(200).springify()} style={[styles.trackingCard, { backgroundColor: colors.card, shadowColor: colors.primary, borderColor: colors.border }]}>
              <View style={styles.trackingHeader}>
                <MaterialCommunityIcons name="package-variant" size={22} color={colors.primary} />
                <Text style={[styles.trackingId, { color: colors.text }]}>{foundOrder.trackingNumber}</Text>
              </View>

              {(() => {
                const createdDate = new Date(foundOrder.stepDates?.[0] || foundOrder.createdAt);
                const minDate = new Date(createdDate);
                minDate.setDate(minDate.getDate() + 10);
                const maxDate = new Date(createdDate);
                maxDate.setDate(maxDate.getDate() + 15);
                const formatD = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
                return (
                  <View style={[styles.estimatedRow, { borderColor: colors.primary + "40" }]}>
                    <Text style={[styles.estimatedText, { color: colors.text }]}>
                      {t("estimatedDelivery", language)} {t("from" as any, language)} {formatD(minDate)} {t("to" as any, language)} {formatD(maxDate)}
                    </Text>
                    <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                  </View>
                );
              })()}

              <View style={[styles.routeRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                <View style={styles.routePoint}>
                  <View style={[styles.routeDot, { backgroundColor: colors.primary }]} />
                  <Text style={[styles.routeText, { color: colors.text }]}>{t("china", language)}</Text>
                </View>
                <View style={styles.routeLineContainer}>
                  <View style={styles.routeLineTrack}>
                    <View
                      style={[
                        styles.routeLineFill,
                        {
                          width: `${deliveryPercent}%`,
                          backgroundColor: colors.primary,
                          alignSelf: isRTL ? "flex-end" : "flex-start",
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.routePercent, { color: colors.primary }]}>{deliveryPercent}%</Text>
                </View>
                <View style={styles.routePoint}>
                  <View style={[styles.routeDot, { backgroundColor: colors.success }]} />
                  <Text style={[styles.routeText, { color: colors.text }]}>{t("iraq", language)}</Text>
                </View>
              </View>

              <View style={styles.stepsContainer}>
                {trackingSteps.map((step, index) => (
                  <View key={index} style={[styles.stepRow, { flexDirection: isRTL ? "row" : "row-reverse" }]}>
                    <View style={[styles.stepContent, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
                      <Text
                        style={[
                          styles.stepTitle,
                          { textAlign: isRTL ? "right" : "left" },
                          step.completed
                            ? { color: colors.text, fontFamily: "Poppins_600SemiBold" }
                            : { color: colors.textSecondary, fontFamily: "Poppins_400Regular" },
                        ]}
                      >
                        {step.title}
                      </Text>
                    </View>
                    <View style={[styles.stepIconWrap, { backgroundColor: step.completed ? colors.primary + "15" : "#E5E7EB30" }]}>
                      <Ionicons
                        name={step.icon as any}
                        size={18}
                        color={step.completed ? colors.primary : colors.textSecondary}
                      />
                    </View>
                    <View style={styles.stepIndicator}>
                      <View
                        style={[
                          styles.stepCircle,
                          step.completed
                            ? { backgroundColor: colors.primary }
                            : { backgroundColor: "#E5E7EB" },
                        ]}
                      >
                        {step.completed ? (
                          <Ionicons name="checkmark" size={14} color="#fff" />
                        ) : (
                          <View style={styles.stepInner} />
                        )}
                      </View>
                      {index < trackingSteps.length - 1 && (
                        <View
                          style={[
                            styles.stepLine,
                            step.completed
                              ? { backgroundColor: colors.primary }
                              : { backgroundColor: "#E5E7EB" },
                          ]}
                        />
                      )}
                    </View>
                    <View style={styles.stepDateColumn}>
                      {step.date ? (
                        <Text style={[styles.stepDate, { color: step.completed ? colors.primary : colors.textSecondary }]}>
                          {formatStepDate(step.date, language)}
                        </Text>
                      ) : (
                        <Text style={styles.stepDatePlaceholder}>{" "}</Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            </Animated.View>
          )}

          {!isTracking && !notFound && (
            <Animated.View entering={FadeInDown.delay(300).springify()} style={styles.emptyState}>
              <MaterialCommunityIcons
                name="truck-fast-outline"
                size={64}
                color={colors.primaryLight}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("locatePackage", language)}</Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {t("searchPrompt", language)}
              </Text>
            </Animated.View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
    color: "#A78BFA",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  headerSub: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    color: "#FDE68A",
    letterSpacing: 5,
    marginTop: -2,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  manageButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  searchCard: {
    borderRadius: 16,
    padding: 18,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
  },
  searchLabel: {
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
    marginBottom: 10,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  inputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
  },
  trackButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  notFoundCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 14,
    padding: 16,
    marginTop: 16,
    gap: 12,
    borderWidth: 1,
  },
  notFoundText: {
    flex: 1,
  },
  notFoundTitle: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
  },
  notFoundSubtitle: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginTop: 4,
    lineHeight: 18,
  },
  trackingCard: {
    borderRadius: 16,
    padding: 18,
    marginTop: 16,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
  },
  trackingHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  trackingId: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  estimatedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
  estimatedText: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    letterSpacing: 0.2,
  },
  routeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  routePoint: {
    alignItems: "center",
    gap: 4,
  },
  routeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  routeText: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
  },
  routeLineContainer: {
    flex: 1,
    alignItems: "center",
    marginHorizontal: 10,
    gap: 6,
  },
  routeLineTrack: {
    width: "100%",
    height: 6,
    backgroundColor: "#E5E7EB",
    borderRadius: 3,
    overflow: "hidden",
  },
  routeLineFill: {
    height: "100%",
    borderRadius: 3,
  },
  routePercent: {
    fontSize: 13,
    fontFamily: "Poppins_700Bold",
  },
  stepsContainer: {
    gap: 0,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    minHeight: 52,
  },
  stepDateColumn: {
    width: 38,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 3,
  },
  stepDate: {
    fontSize: 11,
    fontFamily: "Poppins_700Bold",
    letterSpacing: 0.3,
  },
  stepDatePlaceholder: {
    fontSize: 11,
  },
  stepIndicator: {
    alignItems: "center",
    width: 28,
    marginHorizontal: 4,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  stepInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stepLine: {
    width: 2,
    flex: 1,
    minHeight: 22,
    marginTop: 4,
    borderRadius: 1,
  },
  stepIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 6,
  },
  stepContent: {
    flex: 1,
    paddingBottom: 12,
    justifyContent: "center",
  },
  stepTitle: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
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
