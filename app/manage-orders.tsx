import React, { useState, useEffect, useCallback } from "react";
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

const STORAGE_KEY = "riva_tracked_orders";

export interface TrackedOrder {
  id: string;
  trackingNumber: string;
  customerName: string;
  statusStep: number;
  deliveryPercent: number;
  createdAt: string;
}

export default function ManageOrdersScreen() {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const { language, isDark } = useAppSettings();
  const colors = getColors(isDark);

  const STATUS_STEPS = [
    { key: 0, label: t("orderPlaced", language), icon: "checkmark-circle" },
    { key: 1, label: t("shippedFromChina", language), icon: "cube-outline" },
    { key: 2, label: t("inTransit", language), icon: "airplane-outline" },
    { key: 3, label: t("arrivedInIraq", language), icon: "flag-outline" },
    { key: 4, label: t("outForDelivery", language), icon: "bicycle-outline" },
  ];

  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [selectedStep, setSelectedStep] = useState(0);
  const [deliveryPercent, setDeliveryPercent] = useState("0");
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        setOrders(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Failed to load orders", e);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const saveOrders = async (updated: TrackedOrder[]) => {
    setOrders(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const handleSave = async () => {
    if (!trackingNumber.trim()) {
      Alert.alert("Required", "Please enter a tracking number");
      return;
    }
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    const percent = Math.min(100, Math.max(0, parseInt(deliveryPercent) || 0));

    if (editingId) {
      const updated = orders.map((o) =>
        o.id === editingId
          ? { ...o, trackingNumber: trackingNumber.trim(), customerName: customerName.trim(), statusStep: selectedStep, deliveryPercent: percent }
          : o
      );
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
        customerName: customerName.trim(),
        statusStep: selectedStep,
        deliveryPercent: percent,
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
    setCustomerName("");
    setSelectedStep(0);
    setDeliveryPercent("0");
    setIsAdding(false);
    setEditingId(null);
  };

  const handleEdit = (order: TrackedOrder) => {
    setTrackingNumber(order.trackingNumber);
    setCustomerName(order.customerName);
    setSelectedStep(order.statusStep);
    setDeliveryPercent((order.deliveryPercent ?? 0).toString());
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

  const renderOrder = ({ item, index }: { item: TrackedOrder; index: number }) => (
    <Animated.View entering={FadeInDown.delay(50 + index * 30).springify()}>
      <View style={[styles.orderCard, { backgroundColor: colors.card, shadowColor: colors.primary, borderColor: colors.border }]}>
        <View style={styles.orderHeader}>
          <View style={styles.orderInfo}>
            <Text style={[styles.orderTrackingNumber, { color: colors.text }]}>{item.trackingNumber}</Text>
            {item.customerName ? (
              <Text style={[styles.orderCustomer, { color: colors.textSecondary }]}>{item.customerName}</Text>
            ) : null}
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
                  item.statusStep >= 4
                    ? colors.success + "20"
                    : colors.primary + "15",
              },
            ]}
          >
            <Ionicons
              name={STATUS_STEPS[item.statusStep].icon as any}
              size={14}
              color={item.statusStep >= 4 ? colors.success : colors.primary}
            />
            <Text
              style={[
                styles.statusText,
                {
                  color: item.statusStep >= 4 ? colors.success : colors.primary,
                },
              ]}
            >
              {STATUS_STEPS[item.statusStep].label}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: colors.accent }]}>
            <MaterialCommunityIcons name="truck-delivery-outline" size={14} color={colors.primary} />
            <Text style={[styles.statusText, { color: colors.primary }]}>
              {item.deliveryPercent ?? 0}%
            </Text>
          </View>
        </View>
      </View>
    </Animated.View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={[styles.headerRow, { paddingTop: topInset + 8 }]}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.textLight} />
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
                <Text style={[styles.formTitle, { color: colors.text }]}>
                  {editingId ? t("addOrder", language) : t("addOrder", language)}
                </Text>

                <Text style={[styles.fieldLabel, { color: colors.text }]}>{t("trackingNumber", language)} *</Text>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Feather name="hash" size={16} color={colors.textSecondary} />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="e.g. RV-2024-001234"
                    placeholderTextColor={colors.textSecondary}
                    value={trackingNumber}
                    onChangeText={setTrackingNumber}
                    autoCapitalize="characters"
                  />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.text }]}>{t("customerName", language)}</Text>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Feather name="user" size={16} color={colors.textSecondary} />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="Optional"
                    placeholderTextColor={colors.textSecondary}
                    value={customerName}
                    onChangeText={setCustomerName}
                  />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.text }]}>{t("deliveryPercent", language)}</Text>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <MaterialCommunityIcons name="percent-outline" size={16} color={colors.textSecondary} />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="e.g. 50"
                    placeholderTextColor={colors.textSecondary}
                    value={deliveryPercent}
                    onChangeText={(text) => {
                      const num = text.replace(/[^0-9]/g, "");
                      if (num === "" || parseInt(num) <= 100) {
                        setDeliveryPercent(num);
                      }
                    }}
                    keyboardType="numeric"
                    maxLength={3}
                  />
                  <Text style={[styles.percentLabel, { color: colors.primary }]}>%</Text>
                </View>

                <Text style={[styles.fieldLabel, { color: colors.text }]}>{t("selectStatus", language)}</Text>
                <View style={styles.stepsSelector}>
                  {STATUS_STEPS.map((step) => (
                    <Pressable
                      key={step.key}
                      onPress={() => setSelectedStep(step.key)}
                      style={[
                        styles.stepOption,
                        { borderColor: colors.border, backgroundColor: colors.background },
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
                          { color: colors.text },
                          selectedStep === step.key && { color: colors.textLight },
                        ]}
                      >
                        {step.label}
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
    maxHeight: 420,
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
    gap: 8,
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
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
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
  orderCustomer: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    marginTop: 2,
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
  percentLabel: {
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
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
