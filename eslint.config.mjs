import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "dist-electron/**", "release/**", "public/**", "node_modules/**", "electron/preload.cjs"] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
);
