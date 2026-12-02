/**
 * NativeWind theme built from the TimeLeft-derived design tokens.
 *
 * Colours, font families, sizes, weights, line heights and tracking replace
 * Tailwind's defaults rather than extending them: components can only reach
 * the semantic colour roles and the `type-*` typography variants.
 */
const plugin = require('tailwindcss/plugin');

const { colors } = require('./theme/colors.ts');
const { typeVariants } = require('./theme/typography.ts');

const px = (value) => `${value}px`;

const typography = plugin(({ addUtilities }) => {
  addUtilities(
    Object.fromEntries(
      Object.entries(typeVariants).map(([name, variant]) => [
        `.type-${name}`,
        {
          fontFamily: variant.fontFamily,
          fontSize: px(variant.fontSize),
          lineHeight: px(variant.lineHeight),
          letterSpacing: px(variant.letterSpacing),
          ...(variant.underline ? { textDecorationLine: 'underline' } : {}),
        },
      ]),
    ),
  );
});

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './theme/**/*.{ts,tsx}'],
  safelist: [{ pattern: /^type-/ }],
  presets: [require('nativewind/preset')],
  theme: {
    colors: { transparent: 'transparent', ...colors },
    fontFamily: {},
    fontSize: {},
    fontWeight: {},
    lineHeight: {},
    letterSpacing: {},
    extend: {
      spacing: {
        xxxs: '2px',
        xxs: '4px',
        xs: '8px',
        sm: '12px',
        md: '16px',
        'md-lg': '20px',
        lg: '24px',
        xl: '32px',
        xxl: '40px',
        '3xl': '48px',
        '4xl': '64px',
        '5xl': '80px',
        '6xl': '96px',
        'screen-x': '16px',
        'button-sm': '38px',
        'button-md': '44px',
        'button-lg': '52px',
        touch: '44px',
        badge: '56px',
      },
      borderRadius: {
        xxxs: '4px',
        xxs: '8px',
        xs: '10px',
        sm: '12px',
        md: '16px',
        lg: '20px',
        xl: '24px',
        '2xl': '26px',
        '3xl': '32px',
        xxl: '40px',
        full: '999px',
        card: '20px',
        'card-row': '24px',
        badge: '20px',
        input: '20px',
        sheet: '32px',
      },
      borderWidth: {
        thin: '1px',
        medium: '1.5px',
        thick: '2px',
      },
      opacity: {
        disabled: '0.5',
        'disabled-text': '0.3',
      },
      boxShadow: {
        sm: '0px 1px 3px 0px rgba(17, 17, 17, 0.10)',
        'sm-up': '0px -1px 3px 0px rgba(17, 17, 17, 0.10)',
        subtle: '0px 10px 4px 0px rgba(17, 17, 17, 0.05)',
        deep: '0px 10px 20px 4px rgba(17, 17, 17, 0.05)',
      },
      transitionDuration: {
        instant: '100ms',
        fast: '150ms',
        base: '250ms',
        enter: '300ms',
        slow: '400ms',
      },
      transitionTimingFunction: {
        standard: 'cubic-bezier(0.2, 0, 0, 1)',
        decelerate: 'cubic-bezier(0, 0, 0, 1)',
        accelerate: 'cubic-bezier(0.3, 0, 1, 1)',
        'out-quint': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [typography],
};
