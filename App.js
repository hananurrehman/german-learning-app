import { demoMode } from './lib/store';
import { useEffect, useMemo, useRef } from 'react';
import { MotionProvider, useReduced } from './screens/Motion';
import { Animated, Easing, useWindowDimensions, Platform, I18nManager, View, Text, TouchableOpacity } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused, NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import {
  useFonts,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
} from '@expo-google-fonts/instrument-sans';

import TranslateScreen from './screens/TranslateScreen';
import WriteScreen from './screens/WriteScreen';
import ScrumScreen from './screens/ScrumScreen';
import VocabScreen from './screens/VocabScreen';
import SettingsScreen from './screens/SettingsScreen';
import PracticeScreen from './screens/PracticeScreen';
import { colors, fonts } from './screens/theme';
import { FEATURE_FLAGS } from './config/features';

const Tab = createBottomTabNavigator();
const VocabStack = createNativeStackNavigator();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.border,
    primary: colors.primary,
  },
};

const headerOptions = {
  headerStyle: { backgroundColor: colors.bg },
  headerShadowVisible: false,
  headerTintColor: colors.text,
  headerTitleStyle: {
    fontFamily: fonts.heading,
    fontSize: 26,
    color: colors.text,
  },
};

// The Vocab tab is a stack so its header can carry the gear → Settings.
function VocabTab() {
  return (
    <VocabStack.Navigator screenOptions={headerOptions}>
      <VocabStack.Screen
        name="VocabList"
        component={VocabScreen}
        options={({ navigation }) => ({
          title: 'Vocab',
          headerRight: () => (
            <TouchableOpacity
              onPress={() => navigation.navigate('Settings')}
              hitSlop={10}
              style={{
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Feather name="settings" size={20} color={colors.muted} />
            </TouchableOpacity>
          ),
        })}
      />
      <VocabStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          title: 'Settings',
          headerTitleStyle: { ...headerOptions.headerTitleStyle, fontSize: 24 },
        }}
      />
    </VocabStack.Navigator>
  );
}

const TAB_ICON = {
  Translate: 'globe',
  Write: 'edit-3',
  ...(FEATURE_FLAGS.quickScrum ? { Scrum: 'clipboard' } : {}),
  Vocab: 'book-open',
  Practice: 'target',
};

// Observe touches without taking the scroll view's responder or blocking taps.
const tabNames = Object.keys(TAB_ICON);
const axis = I18nManager.isRTL ? -1 : 1;

function SwipeScreen({ children, navigation, page, width, swipeTarget }) {
  const start = useRef(null);
  const focused = useIsFocused();
  const reduced = useReduced();
  const opacity = useRef(new Animated.Value(1)).current;

  // Fade only the incoming content, keeping it readable from the first frame.
  useEffect(() => {
    start.current = null;
    if (!focused) {
      opacity.setValue(1);
      return;
    }
    const index = navigation.getState().index;
    const swiped = swipeTarget.current === index;
    swipeTarget.current = null;
    page.setValue(index);
    if (swiped || reduced) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0.74);
    const fade = Animated.timing(opacity, {
      toValue: 1,
      duration: 140,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [focused, reduced, opacity, navigation, page, swipeTarget, width]);

  function begin({ nativeEvent: e }) {
    const { routes, index } = navigation.getState();
    if (e.touches.length !== 1) {
      cancel();
      return;
    }
    if (routes[index].state?.index > 0 ||
        e.target?.closest?.('input, textarea, [contenteditable="true"]')) return;
    page.setValue(index);
    const touch = e.touches[0];
    start.current = { x: touch.pageX, y: touch.pageY, index, time: Date.now() };
  }

  function move(touch) {
    const origin = start.current;
    if (!origin || !touch) return;
    const dx = (origin.x - touch.pageX) * axis;
    const dy = Math.abs(touch.pageY - origin.y);
    if (!origin.horizontal) {
      if (Math.max(Math.abs(dx), dy) < 10) return;
      if (Math.abs(dx) < 2 * dy) {
        start.current = null;
        return;
      }
      origin.horizontal = true;
    }
    const { index } = origin;
    const distance = Math.max(-1, Math.min(1, dx / width));
    origin.offset = tabNames[index + Math.sign(distance)] ? distance : 0;
    if (!reduced) page.setValue(index + origin.offset);
  }

  function settle(origin, destination) {
    const complete = () => {
      if (destination !== origin.index && navigation.isFocused()) {
        swipeTarget.current = destination;
        navigation.jumpTo(tabNames[destination]);
      }
    };
    if (reduced) return complete();
    Animated.timing(page, {
      toValue: destination,
      duration: 185,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => { if (finished) complete(); });
  }

  function cancel() {
    const origin = start.current;
    start.current = null;
    if (origin?.offset) settle(origin, origin.index);
  }

  function finish({ nativeEvent: e }) {
    move(e.changedTouches[0]);
    const origin = start.current;
    start.current = null;
    if (!origin?.offset || !navigation.isFocused()) return;
    const pixels = Math.abs(origin.offset) * width;
    const flick = pixels >= 45 && Date.now() - origin.time < 250;
    const step = flick || pixels >= width * 0.23 ? Math.sign(origin.offset) : 0;
    settle(origin, origin.index + step);
  }

  return (
    <Animated.View
      style={{ flex: 1, opacity, ...Platform.select({ web: { touchAction: 'pan-y pinch-zoom' } }) }}
      // Offscreen tabs remain mounted for dragging. Keyboard Next must skip them.
      inert={Platform.OS === 'web' ? !focused : undefined}
      onTouchStart={begin}
      onTouchMove={event => move(event.nativeEvent.touches[0])}
      onTouchEnd={finish}
      onTouchCancel={cancel}
    >
      {children}
    </Animated.View>
  );
}

// Must render inside SafeAreaProvider so useSafeAreaInsets reports real values.
function Tabs() {
  const { width } = useWindowDimensions();
  const page = useRef(new Animated.Value(0)).current;
  // Keep the animated nodes attached when a tap re-renders the navigator.
  const positions = useMemo(() => tabNames.map((_, index) => ({
    transform: [{ translateX: Animated.multiply(Animated.subtract(index, page), width * axis) }],
  })), [page, width]);
  const swipeTarget = useRef(null);
  const insets = useSafeAreaInsets();
  // Keep labels above the Android gesture pill / iOS home indicator; never let
  // them hug the screen edge on button-nav devices that report inset 0.
  const bottomPad = Math.max(insets.bottom, 8);

  return (
    <Tab.Navigator
      detachInactiveScreens={false}
      screenLayout={props => (
        <SwipeScreen {...props} page={page} width={width} swipeTarget={swipeTarget} />
      )}
      screenOptions={({ route }) => ({
        animation: 'none',
        // Keep adjacent pages ready to follow a drag, including their headers.
        lazy: false,
        sceneStyle: positions[tabNames.indexOf(route.name)],
        tabBarLabelPosition: 'below-icon',
        ...headerOptions,
        tabBarStyle: {
          backgroundColor: 'rgba(18,46,56,0.92)',
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 8,
          paddingBottom: bottomPad,
          height: 56 + bottomPad,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabel: ({ focused, color }) => (
          <Text
            style={{
              fontFamily: focused ? fonts.headingSemi : fonts.headingMedium,
              fontSize: 11,
              color,
            }}
          >
            {route.name}
          </Text>
        ),
        tabBarIcon: ({ color }) => (
          <Feather name={TAB_ICON[route.name]} size={19} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Translate" component={TranslateScreen} />
      <Tab.Screen name="Write" component={WriteScreen} />
      {FEATURE_FLAGS.quickScrum && (
        <Tab.Screen name="Scrum" component={ScrumScreen} />
      )}
      <Tab.Screen
        name="Vocab"
        component={VocabTab}
        options={{ headerShown: false }}
      />
      <Tab.Screen name="Practice" component={PracticeScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
  });

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  }

  return (
    <SafeAreaProvider>
      <MotionProvider><NavigationContainer theme={navTheme}>
        <StatusBar style="light" />
        {demoMode && <Text style={{ backgroundColor: colors.primary, color: colors.bg, textAlign: 'center', padding: 7, fontFamily: fonts.headingSemi }}>Demo · Fixed examples only · No AI requests</Text>}
        <Tabs />
      </NavigationContainer></MotionProvider>
    </SafeAreaProvider>
  );
}
