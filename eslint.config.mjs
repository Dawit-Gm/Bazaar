// Destination in: eslint.config.mjs  (repo root, new file; also DELETE .eslintrc.json)
//
// Install first:  npm install -D eslint@^9 eslint-config-next@^16
import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'

const eslintConfig = defineConfig([
  ...nextVitals,

  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'public/**']),

  // These rules are new in eslint-config-next 16 (React Hooks v7). The code they flag works
  // today, so they are warnings you can fix one file at a time instead of blocking errors.
  {
    rules: {
      // Layout.js cart counter, LoginModal.js, admin/orders.js: "setState inside an effect"
      'react-hooks/set-state-in-effect': 'warn',
      // TawkTo.js, cart.js: ref-during-render (the cart.js one is react-hook-form's handleSubmit, a false alarm)
      'react-hooks/refs': 'warn',
      // Only matters when the React Compiler is switched on, which this project does not do
      'react-hooks/incompatible-library': 'off',
      // utils/db.js exports an object literal on purpose
      'import/no-anonymous-default-export': 'off',
    },
  },
])

export default eslintConfig