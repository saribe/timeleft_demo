const { describe, it } = require('node:test');
const { RuleTester } = require('eslint');

const { rules } = require('./design-tokens');

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

ruleTester.run('no-raw-colors', rules['no-raw-colors'], {
  valid: [
    { code: '<View className="bg-canvas border-line" />' },
    { code: '<SymbolView tintColor={colors.content.DEFAULT} />' },
    { code: 'const style = { backgroundColor: colors.surface.DEFAULT, borderColor: "transparent" };' },
    { code: 'const label = "Event #12 is full";' },
  ],
  invalid: [
    { code: 'const style = { color: "#111111" };', errors: [{ messageId: 'rawColor' }] },
    { code: 'const style = { backgroundColor: "rgba(17, 17, 17, 0.5)" };', errors: [{ messageId: 'rawColor' }] },
    { code: 'const style = { borderColor: "red" };', errors: [{ messageId: 'rawColor' }] },
    { code: '<SymbolView tintColor="white" />', errors: [{ messageId: 'rawColor' }] },
    { code: '<View className="bg-[#F7F3ED]" />', errors: [{ messageId: 'rawColor' }] },
    { code: '<Text className={`text-[red] ${extra}`} />', errors: [{ messageId: 'rawColor' }] },
  ],
});

ruleTester.run('no-font-family', rules['no-font-family'], {
  valid: [
    { code: '<Text className="type-title-screen text-content">Lisbon</Text>' },
    { code: 'const label = "Newsreader is our display stand-in";' },
  ],
  invalid: [
    { code: 'const style = { fontFamily: "Georgia" };', errors: [{ messageId: 'fontFamily' }] },
    { code: '<Text style={{ fontFamily: family }} />', errors: [{ messageId: 'fontFamily' }] },
    { code: '<Text className="font-[Georgia]" />', errors: [{ messageId: 'arbitraryTypography' }] },
    { code: '<Text className="text-[34px] leading-[40px]" />', errors: [{ messageId: 'arbitraryTypography' }] },
    { code: 'const family = "FixelText-SemiBold";', errors: [{ messageId: 'familyName' }] },
  ],
});
