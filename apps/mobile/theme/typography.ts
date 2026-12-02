/**
 * The only module that names typefaces (ADR-0010). Font loading reads
 * `fontSources`, and the NativeWind theme turns `typeVariants` into the
 * `type-*` classes, so swapping a typeface means editing `typefaces` and
 * `fontSources` here and adding the asset.
 *
 * React Native does not synthesize weights for custom fonts, so each weight is
 * its own family name. Feature Deck is commercial and must not be shipped.
 *
 * Node loads this file for the Tailwind config, so it must stay free of
 * imports and only `require` font assets inside `fontSources`.
 */

export const typefaces = {
  display: {
    regular: 'Newsreader-Regular',
    medium: 'Newsreader-Medium',
  },
  text: {
    regular: 'FixelText-Regular',
    medium: 'FixelText-Medium',
    semibold: 'FixelText-SemiBold',
  },
} as const;

export function fontSources() {
  return {
    [typefaces.display.regular]: require('@expo-google-fonts/newsreader/400Regular/Newsreader_400Regular.ttf'),
    [typefaces.display.medium]: require('@expo-google-fonts/newsreader/500Medium/Newsreader_500Medium.ttf'),
    [typefaces.text.regular]: require('../assets/fonts/fixel-text/FixelText-Regular.ttf'),
    [typefaces.text.medium]: require('../assets/fonts/fixel-text/FixelText-Medium.ttf'),
    [typefaces.text.semibold]: require('../assets/fonts/fixel-text/FixelText-SemiBold.ttf'),
  };
}

type TypeVariantStyle = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  underline?: true;
};

const { display, text } = typefaces;

export const typeVariants = {
  'display-md': { fontFamily: display.medium, fontSize: 48, lineHeight: 56, letterSpacing: -1.2 },
  'display-sm': { fontFamily: display.medium, fontSize: 40, lineHeight: 48, letterSpacing: -1 },
  'display-xs': { fontFamily: display.medium, fontSize: 28, lineHeight: 37, letterSpacing: -0.28 },
  'title-screen': { fontFamily: display.regular, fontSize: 34, lineHeight: 40, letterSpacing: -0.34 },
  'title-screen-md': { fontFamily: display.regular, fontSize: 28, lineHeight: 36, letterSpacing: -0.28 },
  'title-screen-sm': { fontFamily: display.regular, fontSize: 24, lineHeight: 32, letterSpacing: -0.24 },
  'title-section': { fontFamily: text.semibold, fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  'title-subsection': { fontFamily: text.semibold, fontSize: 22, lineHeight: 28, letterSpacing: -0.22 },
  'title-body': { fontFamily: text.regular, fontSize: 18, lineHeight: 24, letterSpacing: -0.18 },
  'title-body-strong': { fontFamily: text.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.18 },
  'title-group': { fontFamily: text.medium, fontSize: 14, lineHeight: 24, letterSpacing: -0.07 },
  'body-lg': { fontFamily: text.regular, fontSize: 16, lineHeight: 24, letterSpacing: -0.08 },
  'body-lg-strong': { fontFamily: text.semibold, fontSize: 16, lineHeight: 24, letterSpacing: -0.08 },
  body: { fontFamily: text.regular, fontSize: 14, lineHeight: 22, letterSpacing: -0.14 },
  'body-strong': { fontFamily: text.semibold, fontSize: 14, lineHeight: 22, letterSpacing: -0.14 },
  caption: { fontFamily: text.medium, fontSize: 12, lineHeight: 18, letterSpacing: -0.12 },
  link: { fontFamily: text.regular, fontSize: 14, lineHeight: 22, letterSpacing: -0.17, underline: true },
  'link-lg': { fontFamily: text.semibold, fontSize: 16, lineHeight: 24, letterSpacing: -0.12, underline: true },
} satisfies Record<string, TypeVariantStyle>;

export type TypeVariant = keyof typeof typeVariants;
