import React, { useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  Dimensions,
  Platform,
  PanResponder,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Image } from "expo-image";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
  FadeIn,
  FadeInUp,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { getColors } from "@/constants/colors";
import { useAppSettings } from "@/contexts/AppSettingsContext";
import { t } from "@/constants/translations";

const splashBg = require("@/assets/images/splash-bg.png");
const rivaLogo = require("@/assets/images/riva-logo.jpg");

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const TRACK_WIDTH = SCREEN_WIDTH - 80;
const KNOB_SIZE = 56;
const SLIDE_THRESHOLD = TRACK_WIDTH - KNOB_SIZE - 10;

export default function WelcomeScreen() {
  const { language } = useAppSettings();
  const colors = getColors(true);
  const translateX = useSharedValue(0);
  const unlocked = useRef(false);

  const navigateHome = () => {
    if (!unlocked.current) {
      unlocked.current = true;
      router.replace("/home");
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gestureState) => {
        const newX = Math.max(0, Math.min(gestureState.dx, TRACK_WIDTH - KNOB_SIZE));
        translateX.value = newX;
      },
      onPanResponderRelease: (_, gestureState) => {
        const finalX = Math.max(0, Math.min(gestureState.dx, TRACK_WIDTH - KNOB_SIZE));
        if (finalX >= SLIDE_THRESHOLD) {
          translateX.value = withTiming(TRACK_WIDTH - KNOB_SIZE, { duration: 200 });
          runOnJS(navigateHome)();
        } else {
          translateX.value = withSpring(0, { damping: 15, stiffness: 150 });
        }
      },
    })
  ).current;

  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const textOpacityStyle = useAnimatedStyle(() => ({
    opacity: 1 - translateX.value / (TRACK_WIDTH - KNOB_SIZE),
  }));

  return (
    <View style={styles.container}>
      <Image source={splashBg} style={styles.bgImage} contentFit="cover" />
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.7)"]}
        style={styles.gradient}
        start={{ x: 0, y: 0.4 }}
        end={{ x: 0, y: 1 }}
      />

      <View style={styles.content}>
        <Animated.View entering={FadeIn.delay(300).duration(800)} style={styles.logoWrapper}>
          <Image source={rivaLogo} style={styles.logo} contentFit="cover" />
        </Animated.View>

        <Animated.Text entering={FadeInUp.delay(500).duration(600)} style={styles.title}>
          {t("rivaShop", language)}
        </Animated.Text>
        <Animated.Text entering={FadeInUp.delay(700).duration(600)} style={styles.subtitle}>
          {t("onlineShopping", language)}
        </Animated.Text>
      </View>

      <Animated.View entering={FadeInUp.delay(900).duration(600)} style={styles.sliderArea}>
        <View style={styles.sliderTrack}>
          <Animated.Text style={[styles.sliderText, textOpacityStyle]}>
            {t("slideToStart", language)}
          </Animated.Text>
          <Animated.View style={[styles.knob, knobStyle]} {...panResponder.panHandlers}>
            <LinearGradient
              colors={[colors.primary, colors.gradientEnd]}
              style={styles.knobGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Ionicons name="chevron-forward" size={28} color="#fff" />
            </LinearGradient>
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  bgImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: SCREEN_HEIGHT * 0.15,
  },
  logoWrapper: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.6)",
    overflow: "hidden",
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
  },
  logo: {
    width: "100%",
    height: "100%",
  },
  title: {
    fontSize: 36,
    fontFamily: "MontserratAlternates_700Bold",
    color: "#fff",
    letterSpacing: 1,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.8)",
    marginTop: 6,
    letterSpacing: 3,
    textTransform: "uppercase",
  },
  sliderArea: {
    alignItems: "center",
    paddingBottom: Platform.OS === "web" ? 60 : 80,
  },
  sliderTrack: {
    width: TRACK_WIDTH,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  sliderText: {
    fontSize: 15,
    fontFamily: "Poppins_500Medium",
    color: "rgba(255,255,255,0.7)",
    letterSpacing: 2,
    textTransform: "uppercase",
    position: "absolute",
  },
  knob: {
    position: "absolute",
    left: 0,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    overflow: "hidden",
  },
  knobGradient: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
});
