import { createRef, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, View, type KeyboardEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * The root view of the app, set up in app/_layout.tsx. The hook measures how far a screen
 * sits from the bottom of this view; see useKeyboardOverlap.
 */
export const keyboardRoot = { ref: createRef<View>(), height: 0 };

/** How long the keyboard takes to finish sliding up, with some margin */
const SETTLE_MS = 300;

/**
 * Keeps a screen's bottom edge (typically a text input) above the on-screen keyboard.
 *
 * Use it on a container that fills the screen area you want kept visible:
 *
 *   const { ref, overlap } = useKeyboardOverlap();
 *   <View ref={ref} style={{ flex: 1, paddingBottom: overlap }}>...</View>
 *
 * Why not KeyboardAvoidingView or adjustResize: the Android build is edge-to-edge, where
 * the keyboard is drawn over the app instead of resizing it, and KeyboardAvoidingView
 * has to be told how far the view is from the top of the screen (it changes with the
 * safe area, the offline banner, and so on). This works out how much of the container the
 * keyboard really covers.
 *
 * On Android it does so in the app's own layout space: the keyboard is `height` (plus the
 * navigation bar, which sits under it) tall, measured from the bottom of the app, and the
 * container ends `distance` above that same bottom. Their difference is the overlap. It
 * deliberately avoids window coordinates (measureInWindow, the event's screenY): React Native
 * makes those relative to the window's "visible frame", which starts below the status bar, so
 * they are off by the status bar's height and don't line up with each other.
 */
export function useKeyboardOverlap() {
  const ref = useRef<View>(null);
  const [overlap, setOverlap] = useState(0);

  // Read inside the listener, which is set up only once
  const bottomInset = useSafeAreaInsets().bottom;
  const bottomInsetRef = useRef(bottomInset);
  bottomInsetRef.current = bottomInset;

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    let lastEvent: KeyboardEvent | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const apply = (value: number, details: Record<string, number>) => {
      const rounded = Math.max(0, Math.round(value));
      if (__DEV__) console.log('[keyboard] overlap', rounded, details);
      setOverlap(rounded);
    };

    const measure = () => {
      const view = ref.current;
      const event = lastEvent;
      if (!view || !event) return;
      const { height: keyboardHeight, screenY } = event.endCoordinates;

      const root = keyboardRoot.ref.current;
      if (!ios && root && keyboardRoot.height > 0) {
        // The system reports the height without the navigation bar when the window extends
        // under it (Android 11+, edge-to-edge); the bar then has to be added back
        const fromBottom = keyboardHeight + (Number(Platform.Version) >= 30 ? bottomInsetRef.current : 0);
        view.measureLayout(
          root,
          (_x, top, _width, height) => {
            const distanceToBottom = keyboardRoot.height - (top + height);
            apply(fromBottom - distanceToBottom, {
              keyboardHeight,
              navBar: bottomInsetRef.current,
              rootHeight: Math.round(keyboardRoot.height),
              containerBottom: Math.round(top + height),
            });
          },
          () => {}
        );
        return;
      }

      // iOS: the event's screenY is the keyboard's top edge and window coordinates are exact
      // (also the fallback if the root view isn't available)
      view.measureInWindow((_x, y, _width, height) => {
        apply(y + height - screenY, {
          y: Math.round(y),
          height: Math.round(height),
          screenY: Math.round(screenY),
          screen: Math.round(Dimensions.get('screen').height),
        });
      });
    };

    const onShow = (e: KeyboardEvent) => {
      lastEvent = e;
      measure();
      // Measure again once the keyboard has stopped moving and the layout has settled
      if (timer) clearTimeout(timer);
      timer = setTimeout(measure, SETTLE_MS);
    };
    const onHide = () => {
      lastEvent = null;
      if (timer) clearTimeout(timer);
      setOverlap(0);
    };

    const subscriptions = [
      Keyboard.addListener(ios ? 'keyboardWillChangeFrame' : 'keyboardDidShow', onShow),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', onHide),
    ];
    return () => {
      if (timer) clearTimeout(timer);
      subscriptions.forEach((s) => s.remove());
    };
  }, []);

  return { ref, overlap };
}
