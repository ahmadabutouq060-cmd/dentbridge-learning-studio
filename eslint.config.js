import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist",
      ".output",
      ".vinxi",
      ".oj-cache",
      ".tanstack/**",
      ".wrangler/**",
      ".nitro/**",
      "drizzle/**",
      ".lovable/**",
      "src/generated/**",
      "supabase/functions/_shared/cron-auth.ts",
      "src/routeTree.gen.ts",
      "src/integrations/lovable-client.ts",
      "src/integrations/lovable.server.ts",
      "src/integrations/auth/setup.ts",
      "src/integrations/lovable/index.ts",
      "src/integrations/supabase/auth-attacher.ts",
      "src/integrations/supabase/auth-factory.server.ts",
      "src/integrations/supabase/auth-factory.ts",
      "src/integrations/supabase/auth-middleware.ts",
      "src/integrations/supabase/client.server.ts",
      "src/integrations/supabase/client.ts",
      "src/integrations/supabase/cloud-audience.ts",
      "src/integrations/supabase/cron-auth.ts",
      "src/integrations/supabase/previewAuthStorage.ts",
      "src/integrations/supabase/realtime-auth.ts",
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "server-only",
              message:
                "TanStack Start does not use the Next.js `server-only` package. Rename the module to `*.server.ts` or mark it with `@tanstack/react-start/server-only`.",
            },
          ],
        },
      ],
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  eslintPluginPrettier,
);
