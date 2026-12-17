import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors as c, fonts } from './theme';

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);
function Toast({ message }) {
  const reduced = useReduced();
  const v = useMotion(message, 2100);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        alignSelf: 'center',
        paddingHorizontal: 20,
        paddingVertical: 13,
        borderRadius: 24,
        backgroundColor: c.ok,
        opacity: reduced ? 1 : tween(v, 0, 1, 1, 1, 0),
        transform: [{ translateY: reduced ? 0 : tween(v, 24, 0, 0, 0, 24) }],
      }}
    >
      <Text
        accessibilityLiveRegion="polite"
        style={{ fontFamily: fonts.headingSemi, color: c.bg }}
      >
        ✓ {message.text}
      </Text>
    </Animated.View>
  );
}
const Reduced = createContext(false);
export const useReduced = () => useContext(Reduced);
export function MotionProvider({ children }) {
  const [reduced, set] = useState(true);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) set(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  const [message, notify] = useState(null);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => notify(null), 2200);
    return () => clearTimeout(timer);
  }, [message]);
  return (
    <Reduced.Provider value={reduced}>
      <ToastContext.Provider value={notify}>
        {children}
        {message && (
          <View
            pointerEvents="none"
            style={{ position: 'absolute', bottom: 105, left: 0, right: 0 }}
          >
            <Toast message={message} />
          </View>
        )}
      </ToastContext.Provider>
    </Reduced.Provider>
  );
}

function useMotion(trigger, duration = 380, repeat = false) {
  const reduced = useReduced();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return;
    }
    v.setValue(0);
    const run = Animated.timing(v, {
      toValue: 1,
      duration,
      useNativeDriver: true,
      isInteraction: false,
    });
    const animation = repeat ? Animated.loop(run) : run;
    animation.start();
    return () => animation.stop();
  }, [trigger, duration, repeat, reduced, v]);
  return v;
}
function tween(v, ...outputRange) {
  return v.interpolate({
    inputRange: outputRange.map((_, i) => i / (outputRange.length - 1)),
    outputRange,
  });
}
export function Motion({ children, kind, trigger, style }) {
  const v = useMotion(trigger);
  const effect =
    kind === 'shake'
      ? { transform: [{ translateX: tween(v, 0, -6, 5, -4, 3, 0) }] }
      : kind === 'pop'
        ? { transform: [{ scale: tween(v, 0.65, 1.22, 1) }] }
        : { opacity: v, transform: [{ translateY: tween(v, 12, 0) }] };
  return <Animated.View style={[style, effect]}>{children}</Animated.View>;
}
export function ClearInput({ style, value, onChangeText, ...props }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const reduced = useReduced();
  function clear() {
    Animated.timing(opacity, {
      toValue: 0,
      duration: reduced ? 0 : 190,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        onChangeText('');
        opacity.setValue(1);
      }
    });
  }
  return (
    <Animated.View style={{ opacity }}>
      <TextInput
        {...props}
        style={[style, { paddingRight: 44 }]}
        value={value}
        onChangeText={(t) => {
          opacity.setValue(1);
          onChangeText(t);
        }}
      />
      {!!value && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear text"
          onPress={clear}
          style={{ position: 'absolute', right: 0, top: 0, padding: 12 }}
        >
          <Feather name="x-circle" size={19} color={c.muted} />
        </Pressable>
      )}
    </Animated.View>
  );
}

export function Skeleton() {
  const v = useMotion(null, 1450, true);
  return (
    <View
      style={{ marginVertical: 16, gap: 9, overflow: 'hidden' }}
      accessibilityLabel="Working"
    >
      <View style={{ flexDirection: 'row' }}>
        {Array.from('Einen Moment…').map((letter, i) => (
          <Animated.Text
            key={i}
            style={{
              fontFamily: fonts.headingSemi,
              color: c.primary,
              opacity: v.interpolate({
                inputRange: [0, (i + 1) / 15, (i + 2) / 15, 1],
                outputRange: [0.6, 1, 0.6, 0.6],
              }),
            }}
          >
            {letter}
          </Animated.Text>
        ))}
      </View>
      {['94%', '74%', '48%'].map((width, i) => (
        <View
          key={width}
          style={{
            width,
            height: 10,
            borderRadius: 6,
            backgroundColor: c.elevated,
            overflow: 'hidden',
          }}
        >
          <Animated.View
            style={{
              width: 90,
              height: 10,
              backgroundColor: c.ok,
              borderRadius: 6,
              opacity: tween(v, 0, 0.45, 0),
              transform: [
                { translateX: tween(v, -90, 380) },
                { scaleX: tween(v, 0.4, 1 + i * 0.25, 0.4) },
              ],
            }}
          />
        </View>
      ))}
    </View>
  );
}
export function Burst() {
  const v = useMotion(null, 1100);
  return (
    <View
      pointerEvents="none"
      style={{
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {Array.from({ length: 32 }, (_, i) => {
        const a = (i * Math.PI) / 16,
          r = 58 + (i % 4) * 19;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              width: 6,
              height: 11,
              borderRadius: 2,
              backgroundColor: [c.primary, c.ok, c.danger, c.text][i % 4],
              opacity: tween(v, 1, 1, 0),
              transform: [
                { translateX: tween(v, 0, Math.cos(a) * r) },
                {
                  translateY: tween(
                    v,
                    0,
                    Math.sin(a) * r * 0.8 - 40,
                    Math.sin(a) * r + 55,
                  ),
                },
                { rotate: tween(v, '0deg', i % 2 ? '540deg' : '-540deg') },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
