import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, ScrollView, TextInput, View } from 'react-native';

// Lets a text field ask its scroll container to bring it into view (see FormInput)
const RevealContext = createContext(null);
export const useRevealOnFocus = () => useContext(RevealContext);

const GAP = 24; // space kept between the focused field and the keyboard

// Current keyboard height (0 when it is closed). Used by list screens (FlatList)
// to add empty space at the end of the list while the keyboard is open.
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates.height));
    const onHide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);
  return height;
}

/**
 * ScrollView for screens with text fields.
 * - While the keyboard is open it adds empty space under the content, as tall as
 *   the keyboard, so the user can always scroll up to the field being typed in.
 * - When the keyboard opens, or another field is focused, it scrolls just enough
 *   to keep the focused field above the keyboard.
 */
export default function KeyboardScroll({ children, ...props }) {
  const scrollRef = useRef(null);
  const offset = useRef(0); // current scroll position
  const keyboard = useRef(0); // current keyboard height
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Scroll so that the focused text field sits above the keyboard
  const reveal = () => {
    const input = TextInput.State.currentlyFocusedInput?.();
    if (!input?.measureInWindow || !keyboard.current) return;
    input.measureInWindow((x, y, width, height) => {
      const visibleBottom = Dimensions.get('window').height - keyboard.current - GAP;
      const hiddenBy = y + height - visibleBottom;
      if (hiddenBy > 0) scrollRef.current?.scrollTo({ y: offset.current + hiddenBy, animated: true });
    });
  };

  useEffect(() => {
    // iOS announces the keyboard before it moves, Android after
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = Keyboard.addListener(showEvent, (e) => {
      keyboard.current = e.endCoordinates.height;
      setKeyboardHeight(e.endCoordinates.height);
      setTimeout(reveal, 80); // wait for the extra space to be laid out
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      keyboard.current = 0;
      setKeyboardHeight(0);
    });
    // cleanup: remove the listeners when the screen is closed
    return () => {
      onShow.remove();
      onHide.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <RevealContext.Provider value={reveal}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
        }}
        {...props}
      >
        {children}
        {/* empty space as tall as the keyboard */}
        <View style={{ height: keyboardHeight }} />
      </ScrollView>
    </RevealContext.Provider>
  );
}
