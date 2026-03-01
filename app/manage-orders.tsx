import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  Platform,
  ScrollView,
  Alert,
  FlatList,
  KeyboardAvoidingView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";

const getApiBase = () => {
  return Platform.OS === "web"
    ? ""
    : `https://${process.env.EXPO_PUBLIC_DOMAIN || ""}`;
};

const STORAGE_KEY = "riva_tracked_orders";
const TOTAL_STEPS = 10;

export interface TrackedOrder {
  id: string;
  trackingNumber: string;
  statusStep: number;
  stepDates: string[];
  createdAt: string;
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

function getAutoPercent(step: number): number {
  return Math.min(100, Math.round(((step + 1) / TOTAL_STEPS) * 100));
}

function generateStepDates(statusStep: number): string[] {
  const dates: string[] = [];
  const now = new Date();
  for (let i = 0; i <= statusStep; i++) {
    dates.push(now.toISOString());
  }
  return dates;
}

export default function ManageOrdersScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);
  const isRTL = language === "ar";

  const STATUS_STEPS = Array.from({ length: TOTAL_STEPS }, (_, i) => ({
    key: i,
    label: t((`step${i + 1}`) as any, language),
    icon: STEP_ICONS[i],
  }));

  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [selectedStep, setSelectedStep] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const syncVersionRef = useRef<number>(0);

  const pushTrackedToServer = async (data: TrackedOrder[]) => {
    try {
      const response = await fetch(`${getApiBase()}/api/sync/trackedOrders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data, deviceId: "manage_orders_sync" }),
      });
      const result = await response.json();
      if (result.success) syncVersionRef.current = result.version;
    } catch (e) {
      console.log("Tracked orders push error:", e);
    }
  };

  const loadOrders = useCallback(async () => {
    try {
      try {
        const response = await fetch(`${getApiBase()}/api/sync/trackedOrders`);
        const result = await response.json();
        if (result.success && result.data && result.data.length > 0) {
          syncVersionRef.current = result.version || 0;
          const parsed = result.data.map((o: any) => ({ ...o, stepDates: o.stepDates || [] }));
          setOrders(parsed);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
          return;
        }
      } catch {}
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored).map((o: any) => ({
          ...o,
          stepDates: o.stepDates || [],
        }));
        setOrders(parsed);
        if (parsed.length > 0) pushTrackedToServer(parsed);
      }
    } catch (e) {
      console.error("Failed to load orders", e);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`${getApiBase()}/api/sync/version`);
        const result = await response.json();
        if (result.success && result.versions?.trackedOrders) {
          const serverV = result.versions.trackedOrders.version;
          if (serverV > syncVersionRef.current) {
            const pullRes = await fetch(`${getApiBase()}/api/sync/trackedOrders`);
            const pullResult = await pullRes.json();
            if (pullResult.success && pullResult.data) {
              syncVersionRef.current = pullResult.version || 0;
              const parsed = pullResult.data.map((o: any) => ({ ...o, stepDates: o.stepDates || [] }));
              setOrders(parsed);
              await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
            }
          }
        }
      } catch {}
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const saveOrders = async (updated: TrackedOrder[]) => {
    setOrders(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    pushTrackedToServer(updated);
  };

  const handleSave = async () => {
    if (!trackingNumber.trim()) {
      Alert.alert("Required", "Please enter a tracking number");
      return;
    }
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    if (editingId) {
      const updated = orders.map((o) => {
        if (o.id !== editingId) return o;
        const existingDates = o.stepDates || [];
        const newDates = [...existingDates];
        const now = new Date().toISOString();
        for (let i = 0; i <= selectedStep; i++) {
          if (!newDates[i]) {
            newDates[i] = now;
          }
        }
        return {
          ...o,
          trackingNumber: trackingNumber.trim(),
          statusStep: selectedStep,
          stepDates: newDates,
        };
      });
      await saveOrders(updated);
    } else {
      const duplicate = orders.find(
        (o) => o.trackingNumber.toLowerCase() === trackingNumber.trim().toLowerCase()
      );
      if (duplicate) {
        Alert.alert("Duplicate", "An order with this tracking number already exists");
        return;
      }
      const newOrder: TrackedOrder = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        trackingNumber: trackingNumber.trim(),
        statusStep: selectedStep,
        stepDates: generateStepDates(selectedStep),
        createdAt: new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
      };
      await saveOrders([newOrder, ...orders]);
    }

    resetForm();
  };

  const resetForm = () => {
    setTrackingNumber("");
    setSelectedStep(0);
    setIsAdding(false);
    setEditingId(null);
  };

  const handleEdit = (order: TrackedOrder) => {
    setTrackingNumber(order.trackingNumber);
    setSelectedStep(order.statusStep);
    setEditingId(order.id);
    setIsAdding(true);
  };

  const handleDelete = (id: string) => {
    Alert.alert(t("deleteOrder", language), t("confirmDelete", language), [
      { text: t("cancel", language), style: "cancel" },
      {
        text: t("delete", language),
        style: "destructive",
        onPress: async () => {
          if (Platform.OS !== "web") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          }
          const updated = orders.filter((o) => o.id !== id);
          await saveOrders(updated);
        },
      },
    ]);
  };

  const renderOrder = ({ item, index }: { item: TrackedOrder; index: number }) => {
    const safeStep = Math.min(item.statusStep, STATUS_STEPS.length - 1);
    return (
      <Animated.View entering={FadeInDown.delay(50 + index * 30).springify()}>
        <View style={[styles.orderCard, { backgroundColor: colors.card, shadowColor: colors.primary, borderColor: colors.border }]}>
          <View style={styles.orderHeader}>
            <View style={styles.orderInfo}>
              <Text style={[styles.orderTrackingNumber, { color: colors.text }]}>{item.trackingNumber}</Text>
              <Text style={[styles.orderDate, { color: colors.textSecondary }]}>{item.createdAt}</Text>
            </View>
            <View style={styles.orderActions}>
              <Pressable onPress={() => handleEdit(item)} style={[styles.actionButton, { backgroundColor: colors.background }]}>
                <Feather name="edit-2" size={16} color={colors.primary} />
              </Pressable>
              <Pressable onPress={() => handleDelete(item.id)} style={[styles.actionButton, { backgroundColor: colors.background }]}>
                <Feather name="trash-2" size={16} color={colors.error} />
              </Pressable>
            </View>
          </View>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor:
                    safeStep >= TOTAL_STEPS - 1
                      ? colors.success + "20"
                      : colors.primary + "15",
                },
              ]}
            >
              <Ionicons
                name={STATUS_STEPS[safeStep].icon as any}
                size={14}
                color={safeStep >= TOTAL_STEPS - 1 ? colors.success : colors.primary}
              />
              <Text
                style={[
                  styles.statusText,
                  {
                    color: safeStep >= TOTAL_STEPS - 1 ? colors.success : colors.primary,
                  },
                ]}
                numberOfLines={2}
              >
                {STATUS_STEPS[safeStep].label}
              </Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: colors.accent }]}>
              <MaterialCommunityIcons name="truck-delivery-outline" size={14} color={colors.primary} />
              <Text style={[styles.statusText, { color: colors.primary }]}>
                {getAutoPercent(safeStep)}%
              </Text>
            </View>
          </View>
        </View>
      </Animated.View>
    );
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
          <Text style={[styles.headerTitle, { color: colors.textLight }]}>{t("manageOrders", language)}</Text>
          <Pressable
            onPress={() => {
              if (isAdding) {
                resetForm();
              } else {
                setIsAdding(true);
              }
            }}
            style={styles.addBtn}
          >
            <Ionicons name={isAdding ? "close" : "add"} size={24} color={colors.textLight} />
          </Pressable>
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {isAdding && (
          <Animated.View entering={FadeInDown.springify()}>
            <ScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.formContainer}
              keyboardShouldPersistTaps="handled"
            >
              <View style={[styles.formCard, { backgroundColor: colors.card, shadowColor: colors.primary, borderColor: colors.border }]}>
                <Text style={[styles.formTitle, { color: colors.text, textAlign: isRTL ? "right" : "left" }]}>
                  {t("addOrder", language)}
                </Text>

                <Text style={[styles.fieldLabel, { color: colors.text, textAlign: isRTL ? "right" : "left" }]}>{t("trackingNumber", language)} *</Text>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Feather name="hash" size={16} color={colors.textSecondary} />
                  <TextInput
                    style={[styles.input, { color: colors.text, textAlign: isRTL ? "right" : "left" }]}
                    placeholder="e.g. RV-2024-001234"
                    placeholderTextColor={colors.textSecondary}
                    value={trackingNumber}
                    onChangeText={setTrackingNumber}
                    autoCapitalize="characters"
                  />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.text, textAlign: isRTL ? "right" : "left" }]}>{t("selectStatus", language)}</Text>
                <View style={styles.stepsSelector}>
                  {STATUS_STEPS.map((step) => (
                    <Pressable
                      key={step.key}
                      onPress={() => setSelectedStep(step.key)}
                      style={[
                        styles.stepOption,
                        { borderColor: colors.border, backgroundColor: colors.background, flexDirection: isRTL ? "row-reverse" : "row" },
                        selectedStep === step.key && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}
                    >
                      <Ionicons
                        name={step.icon as any}
                        size={18}
                        color={selectedStep === step.key ? colors.textLight : colors.primary}
                      />
                      <Text
                        style={[
                          styles.stepOptionText,
                          { color: colors.text, flex: 1, textAlign: isRTL ? "right" : "left" },
                          selectedStep === step.key && { color: colors.textLight },
                        ]}
                        numberOfLines={2}
                      >
                        {step.label}
                      </Text>
                      <Text
                        style={[
                          styles.stepPercent,
                          { color: colors.textSecondary },
                          selectedStep === step.key && { color: colors.textLight },
                        ]}
                      >
                        {getAutoPercent(step.key)}%
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Pressable
                  onPress={handleSave}
                  style={({ pressed }) => [
                    styles.saveButton,
                    { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
                  ]}
                >
                  <Text style={[styles.saveButtonText, { color: colors.textLight }]}>
                    {t("addOrder", language)}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </Animated.View>
        )}

        <FlatList
          data={orders}
          renderItem={renderOrder}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomInset + 20 }]}
          scrollEnabled={orders.length > 0}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="clipboard-text-outline" size={64} color={colors.primaryLight} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("noOrders", language)}</Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {t("addFirstOrder", language)}
              </Text>
            </View>
          }
        />
      </KeyboardAvoidingView>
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
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  formScroll: {
    maxHeight: 480,
  },
  formContainer: {
    padding: 16,
  },
  formCard: {
    borderRadius: 16,
    padding: 18,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
  },
  formTitle: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    marginBottom: 6,
    marginTop: 8,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
  },
  stepsSelector: {
    gap: 6,
    marginTop: 4,
  },
  stepOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  stepOptionText: {
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
  },
  stepPercent: {
    fontSize: 12,
    fontFamily: "Poppins_700Bold",
    minWidth: 36,
    textAlign: "right",
  },
  saveButton: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 16,
  },
  saveButtonText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  orderCard: {
    borderRadius: 14,
    padding: 14,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  orderInfo: {
    flex: 1,
  },
  orderTrackingNumber: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  orderDate: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    marginTop: 2,
  },
  orderActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statusRow: {
    marginTop: 10,
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    maxWidth: "70%",
  },
  statusText: {
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
    flexShrink: 1,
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
