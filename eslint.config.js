// Birdi lint rules. `npm run lint`
const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  { ignores: ["node_modules/", "dist/", "archive/", "kingdom/vendor/", "primal/vendor/"] },
  js.configs.recommended,
  {
    // Browser scripts: plain <script> files sharing window.B
    files: ["js/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser, B: "writable", module: "readonly", require: "readonly", globalThis: "readonly" },
    },
    rules: {
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // Lucky City (separate game in lucky-city/): plain <script> files sharing window.LC
    files: ["lucky-city/js/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser, LC: "writable", module: "readonly", globalThis: "readonly" },
    },
    rules: {
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // Gladiator (separate game in gladiator/): plain <script> files sharing window.GL
    files: ["gladiator/js/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser, GL: "writable", module: "readonly", globalThis: "readonly" },
    },
    rules: {
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // Wyrmcrown (separate game in wyrmcrown/): plain <script> files sharing window.GL with Gladiator, and window.WY
    files: ["wyrmcrown/js/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser, GL: "writable", WY: "writable", module: "readonly", globalThis: "readonly" },
    },
    rules: {
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // Sovereign (medieval kingdom sandbox in kingdom/): ES modules, three.js vendored
    files: ["kingdom/**/*.js"],
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.browser, ...globals.node } },
    rules: {
      "no-unused-vars": ["warn", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // PRIMAL (prehistoric survival game in primal/): ES modules, three.js vendored
    files: ["primal/**/*.js", "primal/**/*.mjs"],
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.browser, ...globals.node } },
    rules: {
      "no-unused-vars": ["warn", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    files: ["tools/**/*.js", "tests/**/*.js", "lucky-city/tests/**/*.js", "lucky-city/server/**/*.js", "eslint.config.js", "gladiator/tests/**/*.js", "wyrmcrown/tests/**/*.js", "wyrmcrown/voice/tools/**/*.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "commonjs", globals: { ...globals.node } },
    rules: { "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }] },
  },
];
