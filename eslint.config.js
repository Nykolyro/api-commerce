import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

const restrictImports = (files, regex, message) => ({
  files,
  rules: {
    "no-restricted-imports": ["error", { patterns: [{ regex, message }] }],
  },
});

const featureMessage = "Une feature s'importe uniquement par son index.ts.";

export default defineConfig(
  globalIgnores(["dist", "coverage"]),
  js.configs.recommended,
  tseslint.configs.recommended,

  restrictImports(
    ["src/core/**"],
    "/features/",
    "core/ ne dépend d'aucune feature.",
  ),
  restrictImports(
    ["src/*.ts", "src/scripts/**"],
    "/features/[^/]+/(?!index\\.js$)",
    featureMessage,
  ),
  // Autre feature vue depuis features/<nom>/, puis depuis un sous-dossier features/<nom>/<sous-domaine>/.
  restrictImports(
    ["src/features/*/*.ts"],
    "^\\.\\./(?!\\.\\./)[^/]+/(?!index\\.js$)",
    featureMessage,
  ),
  restrictImports(
    ["src/features/*/*/*.ts"],
    "^\\.\\./\\.\\./(?!\\.\\./)[^/]+/(?!index\\.js$)",
    featureMessage,
  ),
);
