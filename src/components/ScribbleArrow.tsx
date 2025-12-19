import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { View, StyleSheet } from 'react-native';

interface ScribbleArrowProps {
  size?: number;
  color?: string;
}

const ScribbleArrow: React.FC<ScribbleArrowProps> = ({
  size = 150,
  color = '#000',
}) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg
        width={size}
        height={size}
        viewBox="0 0 300 200"
        style={styles.svg}
      >
        {/* main scribble line */}
        <Path
          d="
            M 40 40
            C 10 60, 10 120, 70 120
            C 120 120, 120 60, 80 70
            C 60 80, 60 110, 100 110
            C 160 110, 200 110, 240 120
          "
          stroke={color}
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

         {/* arrow head - pointing to the right */}
         <Path
           d="
             M 240 120
             L 220 105
             L 260 120
             L 220 135
             Z
           "
           fill={color}
         />

         {/* arrow hatch lines */}
         <Path
           d="
             M 228 110 L 242 120
             M 228 115 L 242 125
             M 228 120 L 242 130
           "
           stroke="#fff"
           strokeWidth={1}
           strokeLinecap="round"
         />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 35,
    bottom: 65,
    pointerEvents: 'none',
    zIndex: 10,
  },
  svg: {
    transform: [{ rotate: '45deg' }],
  },
});

export default ScribbleArrow;
