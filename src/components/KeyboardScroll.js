import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, ScrollView, TextInput, View } from 'react-native';

// Context so FormInput can ask its KeyboardScroll parent to scroll into view.
const RevealContext = createContext(null);
// Hook for focused fields to trigger scroll-into-view — FormInput inside KeyboardScroll.
export const useRevealOnFocus = () => useContext(RevealContext);

const GAP = 24; // space kept between the focused field and the keyboard

// Live keyboard height for FlatList bottom padding — Profile, Orders, OrderTracking.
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

// ScrollView that keeps focused fields above the keyboard — auth, checkout, admin forms.
export default function KeyboardScroll({ children, ...props }) {
  const scrollRef = useRef(null);
  const offset = useRef(0); // current scroll position
  const keyboard = useRef(0); // current keyboard height
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Scroll the focused TextInput just above the keyboard — KeyboardScroll / FormInput.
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
