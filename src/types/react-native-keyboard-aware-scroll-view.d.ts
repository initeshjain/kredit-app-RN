declare module 'react-native-keyboard-aware-scroll-view' {
  import { Component } from 'react';
  import { ScrollViewProps, StyleProp, ViewStyle } from 'react-native';

  export interface KeyboardAwareScrollViewProps extends ScrollViewProps {
    enableOnAndroid?: boolean;
    enableAutomaticScroll?: boolean;
    extraScrollHeight?: number;
    extraHeight?: number;
    resetScrollToCoords?: { x: number; y: number };
    scrollEnabled?: boolean;
    keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
    keyboardOpeningTime?: number;
    viewIsInsideTabBar?: boolean;
    enableResetScrollToCoords?: boolean;
    enableScrollToFocusedInput?: boolean;
    innerRef?: (ref: any) => void;
    contentContainerStyle?: StyleProp<ViewStyle>;
  }

  export class KeyboardAwareScrollView extends Component<KeyboardAwareScrollViewProps> {}
}

