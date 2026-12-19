import ts from "typescript-eslint";
export default [
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: { parser: ts.parser },
    plugins: { "@typescript-eslint": ts.plugin },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { args: "none" }],
      "no-debugger": "error",
      "no-unreachable": "error",
    },
  },
];
