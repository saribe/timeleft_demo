/**
 * Keeps components on the semantic design tokens: colours come from NativeWind
 * classes or `theme/colors`, typography from the `type-*` classes generated
 * from `theme/typography` (ADR-0010).
 */
const { typefaces } = require('../theme/typography.ts');

const RAW_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i;
const ARBITRARY_COLOR_CLASS = /\b(?:bg|text|border|fill|stroke|tint|decoration|outline|ring|shadow)-\[(?!\d)/;
const ARBITRARY_TYPOGRAPHY_CLASS = /\b(?:font|text|leading|tracking)-\[\d|\bfont-\[/;
const COLOR_KEY = /colou?r$/i;
const ALLOWED_COLOR_VALUES = new Set(['transparent']);
const FAMILY_NAMES = new Set(Object.values(typefaces).flatMap((weights) => Object.values(weights)));

function keyName(node) {
  if (node.type === 'Identifier' || node.type === 'JSXIdentifier') return node.name;
  if (node.type === 'Literal') return String(node.value);
  return undefined;
}

function stringValue(node) {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'JSXExpressionContainer') return stringValue(node.expression);
  return undefined;
}

function eachString(context, check) {
  return {
    Literal(node) {
      if (typeof node.value === 'string') check(node, node.value);
    },
    TemplateElement(node) {
      check(node, node.value.cooked ?? node.value.raw);
    },
  };
}

const noRawColors = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow raw colours; use semantic colour tokens.' },
    messages: { rawColor: 'Use a semantic colour token instead of a raw colour.' },
    schema: [],
  },
  create(context) {
    const reported = new Set();
    const report = (node) => {
      if (reported.has(node)) return;
      reported.add(node);
      context.report({ node, messageId: 'rawColor' });
    };
    const checkNamedColor = (key, value) => {
      const name = keyName(key);
      const color = stringValue(value);
      if (name && COLOR_KEY.test(name) && color !== undefined && !ALLOWED_COLOR_VALUES.has(color)) {
        report(value.type === 'JSXExpressionContainer' ? value.expression : value);
      }
    };
    return {
      ...eachString(context, (node, value) => {
        if (RAW_COLOR.test(value) || ARBITRARY_COLOR_CLASS.test(value)) report(node);
      }),
      Property(node) {
        checkNamedColor(node.key, node.value);
      },
      JSXAttribute(node) {
        if (node.value) checkNamedColor(node.name, node.value);
      },
    };
  },
};

const noFontFamily = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow naming font families; use the semantic `type-*` variants.' },
    messages: {
      fontFamily: 'Use a `type-*` typography variant instead of setting fontFamily.',
      arbitraryTypography: 'Use a `type-*` typography variant instead of arbitrary font classes.',
      familyName: 'Only theme/typography names font families; use a `type-*` variant.',
    },
    schema: [],
  },
  create(context) {
    return {
      ...eachString(context, (node, value) => {
        if (ARBITRARY_TYPOGRAPHY_CLASS.test(value)) {
          context.report({ node, messageId: 'arbitraryTypography' });
        } else if (FAMILY_NAMES.has(value)) {
          context.report({ node, messageId: 'familyName' });
        }
      }),
      Property(node) {
        if (keyName(node.key) === 'fontFamily') context.report({ node, messageId: 'fontFamily' });
      },
      JSXAttribute(node) {
        if (keyName(node.name) === 'fontFamily') context.report({ node, messageId: 'fontFamily' });
      },
    };
  },
};

module.exports = {
  meta: { name: 'timeleft-design-tokens' },
  rules: {
    'no-raw-colors': noRawColors,
    'no-font-family': noFontFamily,
  },
};
