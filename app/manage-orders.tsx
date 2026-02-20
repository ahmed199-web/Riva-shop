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
import Colors from "@/constants/colors";

const STORAGE_KEY = "riva_tracked_orders";

const STATUS_STEPS = [
  { key: 0, label: "Order Placed", icon: "checkmark-circle" },
  { key: 1, label: "Shipped from China", icon: "cube-outline" },
  { key: 2, label: "In Transit", icon: "airplane-outline" },
  { key: 3, label: "Arrived in Iraq", icon: "flag-outline" },
  { key: 4, label: "Out for Delivery", icon: "bicycle-outline" },
];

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
    Alert.alert("Delete Order", "Are you sure you want to delete this order?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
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
      <View style={styles.orderCard}>
        <View style={styles.orderHeader}>
          <View style={styles.orderInfo}>
            <Text style={styles.orderTrackingNumber}>{item.trackingNumber}</Text>
            {item.customerName ? (
              <Text style={styles.orderCustomer}>{item.customerName}</Text>
            ) : null}
            <Text style={styles.orderDate}>{item.createdAt}</Text>
          </View>
          <View style={styles.orderActions}>
            <Pressable onPress={() => handleEdit(item)} style={styles.actionButton}>
              <Feather name="edit-2" size={16} color={Colors.light.primary} />
            </Pressable>
            <Pressable onPress={() => handleDelete(item.id)} style={styles.actionButton}>
              <Feather name="trash-2" size={16} color={Colors.light.error} />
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
                    ? Colors.light.success + "20"
                    : Colors.light.primary + "15",
              },
            ]}
          >
            <Ionicons
              name={STATUS_STEPS[item.statusStep].icon as any}
              size={14}
              color={item.statusStep >= 4 ? Colors.light.success : Colors.light.primary}
            />
            <Text
              style={[
                styles.statusText,
                {
                  color: item.statusStep >= 4 ? Colors.light.success : Colors.light.primary,
                },
              ]}
            >
              {STATUS_STEPS[item.statusStep].label}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: Colors.light.accent }]}>
            <MaterialCommunityIcons name="truck-delivery-outline" size={14} color={Colors.light.primary} />
            <Text style={[styles.statusText, { color: Colors.light.primary }]}>
              {item.deliveryPercent ?? 0}%
            </Text>
          </View>
        </View>
      </View>
    </Animated.View>
  );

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
          <Text style={styles.headerTitle}>Manage Orders</Text>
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
            <Ionicons name={isAdding ? "close" : "add"} size={24} color={Colors.light.textLight} />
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
              <View style={styles.formCard}>
                <Text style={styles.formTitle}>
                  {editingId ? "Edit Order" : "Add New Order"}
                </Text>

                <Text style={styles.fieldLabel}>Tracking Number *</Text>
                <View style={styles.inputContainer}>
                  <Feather name="hash" size={16} color={Colors.light.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. RV-2024-001234"
                    placeholderTextColor={Colors.light.textSecondary}
                    value={trackingNumber}
                    onChangeText={setTrackingNumber}
                    autoCapitalize="characters"
                  />
                </View>

                <Text style={styles.fieldLabel}>Customer Name</Text>
                <View style={styles.inputContainer}>
                  <Feather name="user" size={16} color={Colors.light.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder="Optional"
                    placeholderTextColor={Colors.light.textSecondary}
                    value={customerName}
                    onChangeText={setCustomerName}
                  />
                </View>

                <Text style={styles.fieldLabel}>Delivery Percentage (0 - 100%)</Text>
                <View style={styles.inputContainer}>
                  <MaterialCommunityIcons name="percent-outline" size={16} color={Colors.light.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. 50"
                    placeholderTextColor={Colors.light.textSecondary}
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
                  <Text style={styles.percentLabel}>%</Text>
                </View>

                <Text style={styles.fieldLabel}>Order Status</Text>
                <View style={styles.stepsSelector}>
                  {STATUS_STEPS.map((step) => (
                    <Pressable
                      key={step.key}
                      onPress={() => setSelectedStep(step.key)}
                      style={[
                        styles.stepOption,
                        selectedStep === step.key && styles.stepOptionActive,
                      ]}
                    >
                      <Ionicons
                        name={step.icon as any}
                        size={18}
                        color={selectedStep === step.key ? Colors.light.textLight : Colors.light.primary}
                      />
                      <Text
                        style={[
                          styles.stepOptionText,
                          selectedStep === step.key && styles.stepOptionTextActive,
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
                    { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
                  ]}
                >
                  <Text style={styles.saveButtonText}>
                    {editingId ? "Update Order" : "Add Order"}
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
              <MaterialCommunityIcons name="clipboard-text-outline" size={64} color={Colors.light.primaryLight} />
              <Text style={styles.emptyTitle}>No Orders Yet</Text>
              <Text style={styles.emptyText}>
                Tap the + button to add orders with tracking numbers and statuses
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
  formTitle: {
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
    color: Colors.light.text,
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    color: Colors.light.text,
    marginBottom: 6,
    marginTop: 8,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: Colors.light.border,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.text,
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
    borderColor: Colors.light.border,
    backgroundColor: Colors.light.background,
  },
  stepOptionActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  stepOptionText: {
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    color: Colors.light.text,
  },
  stepOptionTextActive: {
    color: Colors.light.textLight,
  },
  saveButton: {
    backgroundColor: Colors.light.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 16,
  },
  saveButtonText: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    color: Colors.light.textLight,
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  orderCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 14,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: Colors.light.border,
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
    color: Colors.light.text,
  },
  orderCustomer: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  orderDate: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: Colors.light.textSecondary,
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
    backgroundColor: Colors.light.background,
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
    color: Colors.light.primary,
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
