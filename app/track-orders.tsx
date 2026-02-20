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
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors from "@/constants/colors";

const STORAGE_KEY = "riva_tracked_orders";

interface TrackedOrder {
  id: string;
  trackingNumber: string;
  customerName: string;
  statusStep: number;
  deliveryPercent: number;
  createdAt: string;
}

interface TrackingStep {
  title: string;
  subtitle: string;
  icon: string;
  completed: boolean;
  active: boolean;
}

const STEP_DATA = [
  { title: "Order Placed", subtitle: "Your order has been confirmed", icon: "checkmark-circle" },
  { title: "Shipped from China", subtitle: "Package dispatched from warehouse", icon: "cube-outline" },
  { title: "In Transit", subtitle: "On the way to Iraq", icon: "airplane-outline" },
  { title: "Arrived in Iraq", subtitle: "Package cleared customs", icon: "flag-outline" },
  { title: "Out for Delivery", subtitle: "Will be delivered soon", icon: "bicycle-outline" },
];

export default function TrackOrdersScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;
  const [trackingNumber, setTrackingNumber] = useState("");
  const [isTracking, setIsTracking] = useState(false);
  const [trackingSteps, setTrackingSteps] = useState<TrackingStep[]>([]);
  const [foundOrder, setFoundOrder] = useState<TrackedOrder | null>(null);
  const [notFound, setNotFound] = useState(false);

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
        const steps: TrackingStep[] = STEP_DATA.map((step, index) => ({
          ...step,
          completed: index <= order.statusStep,
          active: index === order.statusStep,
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
          <Text style={styles.headerTitle}>Track Orders</Text>
          <Pressable onPress={() => router.push("/manage-orders")} style={styles.manageButton}>
            <Feather name="settings" size={20} color={Colors.light.textLight} />
          </Pressable>
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={styles.content}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomInset + 20 }]}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View entering={FadeInDown.delay(100).springify()} style={styles.searchCard}>
            <Text style={styles.searchLabel}>Enter Tracking Number</Text>
            <View style={styles.searchRow}>
              <View style={styles.inputContainer}>
                <Feather name="search" size={18} color={Colors.light.textSecondary} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="e.g. RV-2024-001234"
                  placeholderTextColor={Colors.light.textSecondary}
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
                    <Ionicons name="close-circle" size={20} color={Colors.light.textSecondary} />
                  </Pressable>
                )}
              </View>
              <Pressable
                onPress={handleTrack}
                style={({ pressed }) => [
                  styles.trackButton,
                  { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] },
                ]}
              >
                <Ionicons name="locate" size={22} color={Colors.light.textLight} />
              </Pressable>
            </View>
          </Animated.View>

          {notFound && (
            <Animated.View entering={FadeInDown.delay(100).springify()} style={styles.notFoundCard}>
              <Ionicons name="alert-circle-outline" size={24} color={Colors.light.warning} />
              <View style={styles.notFoundText}>
                <Text style={styles.notFoundTitle}>Order Not Found</Text>
                <Text style={styles.notFoundSubtitle}>
                  No order matches "{trackingNumber}". Please check the tracking number and try again.
                </Text>
              </View>
            </Animated.View>
          )}

          {isTracking && foundOrder && trackingSteps.length > 0 && (
            <Animated.View entering={FadeInDown.delay(200).springify()} style={styles.trackingCard}>
              <View style={styles.trackingHeader}>
                <MaterialCommunityIcons name="package-variant" size={22} color={Colors.light.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.trackingId}>{foundOrder.trackingNumber}</Text>
                  {foundOrder.customerName ? (
                    <Text style={styles.trackingCustomer}>{foundOrder.customerName}</Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.routeRow}>
                <View style={styles.routePoint}>
                  <View style={[styles.routeDot, { backgroundColor: Colors.light.primary }]} />
                  <Text style={styles.routeText}>China</Text>
                </View>
                <View style={styles.routeLineContainer}>
                  <View style={styles.routeLineTrack}>
                    <View
                      style={[
                        styles.routeLineFill,
                        { width: `${foundOrder.deliveryPercent ?? 0}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.routePercent}>{foundOrder.deliveryPercent ?? 0}%</Text>
                </View>
                <View style={styles.routePoint}>
                  <View style={[styles.routeDot, { backgroundColor: Colors.light.success }]} />
                  <Text style={styles.routeText}>Iraq</Text>
                </View>
              </View>

              <View style={styles.stepsContainer}>
                {trackingSteps.map((step, index) => (
                  <View key={index} style={styles.stepRow}>
                    <View style={styles.stepIndicator}>
                      <View
                        style={[
                          styles.stepCircle,
                          step.completed
                            ? { backgroundColor: Colors.light.primary }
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
                              ? { backgroundColor: Colors.light.primary }
                              : { backgroundColor: "#E5E7EB" },
                          ]}
                        />
                      )}
                    </View>
                    <View style={styles.stepContent}>
                      <Text
                        style={[
                          styles.stepTitle,
                          step.completed
                            ? { color: Colors.light.text }
                            : { color: Colors.light.textSecondary },
                        ]}
                      >
                        {step.title}
                      </Text>
                      <Text style={styles.stepSubtitle}>{step.subtitle}</Text>
                    </View>
                    <Ionicons
                      name={step.icon as any}
                      size={20}
                      color={step.completed ? Colors.light.primary : Colors.light.textSecondary}
                    />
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
                color={Colors.light.primaryLight}
              />
              <Text style={styles.emptyTitle}>Track Your Shipment</Text>
              <Text style={styles.emptyText}>
                Enter your tracking number above to see the current status of your order from China to Iraq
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
  manageButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.15)",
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
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 18,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  searchLabel: {
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
    color: Colors.light.text,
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
    backgroundColor: Colors.light.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: Colors.light.border,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.text,
  },
  trackButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.light.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  notFoundCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: Colors.light.warning + "15",
    borderRadius: 14,
    padding: 16,
    marginTop: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.light.warning + "30",
  },
  notFoundText: {
    flex: 1,
  },
  notFoundTitle: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    color: Colors.light.text,
  },
  notFoundSubtitle: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
  trackingCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 18,
    marginTop: 16,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.light.border,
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
    color: Colors.light.text,
  },
  trackingCustomer: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 1,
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
    color: Colors.light.text,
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
    backgroundColor: Colors.light.primary,
    borderRadius: 3,
  },
  routePercent: {
    fontSize: 13,
    fontFamily: "Poppins_700Bold",
    color: Colors.light.primary,
  },
  stepsContainer: {
    gap: 0,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    minHeight: 56,
  },
  stepIndicator: {
    alignItems: "center",
    width: 28,
    marginRight: 12,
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
    minHeight: 28,
    marginTop: 4,
    borderRadius: 1,
  },
  stepContent: {
    flex: 1,
    paddingBottom: 16,
  },
  stepTitle: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
  },
  stepSubtitle: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "Poppins_600SemiBold",
    color: Colors.light.text,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 22,
  },
});
