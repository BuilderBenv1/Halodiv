/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        void: '#0A0E12',
        panel: { DEFAULT: '#111820', raised: '#18212C' },
        edge: '#1C2733',
        scan: { DEFAULT: '#3DD6F5', dim: '#1B7F96' },
        spartan: '#F5A524',
        mjolnir: '#8FBF6A',
        banished: '#EF6A61',
        ink: { DEFAULT: '#E6EDF3', dim: '#93A1B2' },
      },
      fontFamily: {
        display: ['"Chakra Petch"', '"Eurostile"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', '"JetBrains Mono"', 'ui-monospace', '"Cascadia Mono"', 'Menlo', 'monospace'],
      },
      maxWidth: { shell: '1600px' },
    },
  },
  plugins: [],
}
