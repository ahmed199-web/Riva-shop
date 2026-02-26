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
  const isRTL = language === "ar";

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
        colors={["rgba(5,14,60,0.2)", "rgba(5,14,60,0.75)", "rgba(5,14,60,0.95)"]}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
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
        <View style={[styles.sliderTrack, { direction: "ltr" }]}>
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
    borderWidth: 2.5,
    borderColor: "rgba(212,160,232,0.6)",
    overflow: "hidden",
    marginBottom: 20,
    shadowColor: "#D4A0E8",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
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
    textShadowColor: "rgba(212,160,232,0.4)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },
  subtitle: {
    fontSize: 17,
    fontFamily: "PlayfairDisplay_600SemiBold",
    color: "#E4C1F0",
    marginTop: 8,
    letterSpacing: 1.5,
    textAlign: "center",
    paddingHorizontal: 30,
  },
  sliderArea: {
    alignItems: "center",
    paddingBottom: Platform.OS === "web" ? 60 : 80,
  },
  sliderTrack: {
    width: TRACK_WIDTH,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    backgroundColor: "rgba(212,160,232,0.1)",
    borderWidth: 1,
    borderColor: "rgba(212,160,232,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  sliderText: {
    fontSize: 14,
    fontFamily: "PlayfairDisplay_600SemiBold",
    color: "rgba(228,193,240,0.7)",
    letterSpacing: 2,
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
