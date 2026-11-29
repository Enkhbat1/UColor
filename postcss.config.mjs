// Tailwind v4 emits modern CSS (@layer, oklch). The two csstools plugins add fallbacks so
// older browsers (e.g. outdated, organization-managed Edge/Chrome, older phones) still get styles.
export default {
  plugins: {
    "@tailwindcss/postcss": {},
    "@csstools/postcss-cascade-layers": {},
    "@csstools/postcss-oklab-function": { preserve: true },
  },
};
