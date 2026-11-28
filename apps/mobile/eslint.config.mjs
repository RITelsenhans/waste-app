import wasteConfig from "@waste/eslint-config";

const config = [
  ...wasteConfig,
  {
    ignores: ["dist/**", "ios/**"],
  },
  {
    rules: {
      "@next/next/no-html-link-for-pages": "off",
      // This is a Vite/Capacitor client; Next Image is unavailable. Logos are local, bounded assets.
      "@next/next/no-img-element": "off",
    },
  },
];

export default config;
