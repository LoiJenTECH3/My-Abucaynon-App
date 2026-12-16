import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";

/** Time each slide stays before the carousel moves on by itself. */
const AUTO_ADVANCE_MS = 4000;
/**
 * The 2nd and 3rd slides are large SVG drawings. Drawing them while the screen
 * slides in made Welcome open slowly, so they wait until the transition is done.
 */
const OFFSCREEN_SLIDES_DELAY_MS = 400;
const DOT = 16;
const DOT_ACTIVE = "#1F4FF2";

export type CarouselSlide = {
  key: string;
  /** Spoken by screen readers for this slide. */
  accessibilityLabel: string;
  render: (width: number) => ReactNode;
};

type Props = {
  slides: CarouselSlide[];
  /** Height of every slide (they all share one shape). */
  height: number;
};

/**
 * Full-width paging carousel for the Welcome screen. Swipe between slides, tap a
 * dot to jump, and it auto-advances every 4s (looping back to the first).
 * Auto-advance stops for good once the person swipes or taps a dot, and never
 * runs when the OS "reduce motion" setting is on, so nothing moves under them.
 * Uses `.get()` / `.set()` on shared values for React Compiler compatibility.
 */
export function WelcomeCarousel({ slides, height }: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(0);
  const [page, setPage] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [offscreenReady, setOffscreenReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setOffscreenReady(true), OFFSCREEN_SLIDES_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.set(e.contentOffset.x);
  });

  const goTo = (index: number) => {
    scrollRef.current?.scrollTo({ x: index * width, animated: true });
    setPage(index);
  };

  useEffect(() => {
    if (!autoPlay || reduceMotion || slides.length < 2) return;
    const timer = setTimeout(() => {
      const next = (page + 1) % slides.length;
      scrollRef.current?.scrollTo({ x: next * width, animated: true });
      setPage(next);
    }, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [autoPlay, reduceMotion, page, slides.length, width, scrollRef]);

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  return (
    <View>
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={() => setAutoPlay(false)}
        onMomentumScrollEnd={onMomentumEnd}
        style={{ width, height }}
      >
        {slides.map((slide, i) => (
          <View
            key={slide.key}
            accessible
            accessibilityRole="image"
            accessibilityLabel={slide.accessibilityLabel}
            importantForAccessibility={i === page ? "yes" : "no-hide-descendants"}
            style={{ width, height }}
          >
            {i === 0 || offscreenReady ? slide.render(width) : null}
          </View>
        ))}
      </Animated.ScrollView>

      <View
        className="mt-[18px] flex-row justify-center"
        accessibilityLabel={t("welcome.page", { current: page + 1, total: slides.length })}
      >
        {slides.map((slide, i) => (
          <Pressable
            key={slide.key}
            accessibilityRole="button"
            accessibilityLabel={t("welcome.goToPage", { page: i + 1, total: slides.length })}
            accessibilityState={{ selected: i === page }}
            onPress={() => {
              setAutoPlay(false);
              goTo(i);
            }}
            // 48pt tap target around each 16pt dot (gaps between dots included).
            style={{ width: 30, height: 48, alignItems: "center", justifyContent: "center" }}
            hitSlop={{ left: 9, right: 9 }}
          >
            <Dot index={i} scrollX={scrollX} width={width} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Outlined dot whose blue fill fades in as its slide scrolls into view. */
function Dot({ index, scrollX, width }: { index: number; scrollX: SharedValue<number>; width: number }) {
  const fillStyle = useAnimatedStyle(() => {
    const position = scrollX.get() / width;
    return {
      opacity: interpolate(position, [index - 1, index, index + 1], [0, 1, 0], Extrapolation.CLAMP),
      transform: [
        {
          scale: interpolate(
            position,
            [index - 1, index, index + 1],
            [0.6, 1, 0.6],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  });

  return (
    <View
      style={{
        width: DOT,
        height: DOT,
        borderRadius: DOT / 2,
        borderWidth: 2.5,
        borderColor: "#AAB4C3",
      }}
    >
      <Animated.View
        style={[
          {
            position: "absolute",
            top: -2.5,
            left: -2.5,
            width: DOT,
            height: DOT,
            borderRadius: DOT / 2,
            backgroundColor: DOT_ACTIVE,
          },
          fillStyle,
        ]}
      />
    </View>
  );
}
