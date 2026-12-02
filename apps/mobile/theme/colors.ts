/**
 * Semantic colour roles from the TimeLeft-derived design tokens. The palette
 * stays private: components use the NativeWind classes generated from
 * `colors`, or `colors` itself where an API takes a colour value.
 *
 * Node loads this file for the Tailwind config, so it must stay free of imports.
 */

const palette = {
  white: '#FFFFFF',
  black: '#111111',
  neutral: {
    light: '#F7F3ED',
    100: '#EFE8DE',
    200: '#DED7CA',
    400: '#B2ACA6',
    600: '#958F8C',
    800: '#666362',
  },
  divider: '#D8D8D8',
  green: { 100: '#D4F7DD', 400: '#00BB7C', 700: '#007C5A' },
  blue: { 100: '#DFEFFF', 400: '#0AABE3' },
  purple: { 100: '#EAE8FF', 400: '#9788FD' },
  orange: { 100: '#FFEAE1', 400: '#F97709' },
  yellow: { 100: '#FFF7C2', 500: '#FFCC00', 600: '#EEB91B' },
  red: { 100: '#FFE1E1', 400: '#FF5555', 700: '#CF0606' },
} as const;

export const colors = {
  canvas: palette.neutral.light,
  surface: { DEFAULT: palette.white, muted: palette.neutral[100], inverse: palette.black },
  overlay: 'rgba(17, 17, 17, 0.5)',
  skeleton: { DEFAULT: palette.neutral[100], highlight: palette.neutral[200] },
  content: {
    DEFAULT: palette.black,
    secondary: palette.neutral[800],
    tertiary: palette.neutral[600],
    placeholder: palette.neutral[400],
    inverse: palette.white,
    danger: palette.red[400],
    accent: palette.orange[400],
  },
  line: {
    subtle: palette.neutral[100],
    DEFAULT: palette.neutral[200],
    strong: palette.neutral[800],
    inverse: palette.black,
    danger: palette.red[400],
    success: palette.green[700],
    divider: palette.divider,
  },
  accent: palette.orange[400],
  status: {
    success: palette.green[400],
    'success-bg': palette.green[100],
    warning: palette.yellow[500],
    'warning-bg': palette.yellow[100],
    danger: palette.red[400],
    'danger-strong': palette.red[700],
    'danger-bg': palette.red[100],
    info: palette.blue[400],
    'info-bg': palette.blue[100],
  },
  category: {
    dinner: { bg: palette.orange[100], fg: palette.orange[400] },
    drinks: { bg: palette.green[100], fg: palette.green[400] },
    coffee: { bg: palette.purple[100], fg: palette.purple[400] },
    walk: { bg: palette.yellow[100], fg: palette.yellow[600] },
    neutral: { bg: palette.neutral[100], fg: palette.neutral[600] },
  },
} as const;
