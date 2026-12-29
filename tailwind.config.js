/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Noto Sans TC"', '"PingFang TC"', '"Microsoft JhengHei"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        'washi-canvas': '#FAF4E8',
        'washi-card': '#FFFDF7',
        'washi-hero': '#FFF8EC',
        'washi-tint': '#FBF0DD',
        'washi-border': '#E7D8C0',
        'washi-dashed': '#DD9A74',
        'washi-tip-border': '#DFB775',
        'washi-primary': '#E06D43',
        'washi-deep': '#C4532E',
        'washi-shadow': '#B54A24',
        'washi-gold': '#F2B84B',
        'washi-star': '#E8A838',
        'washi-blue': '#4F759B',
        'washi-ink': '#3B281E',
        'washi-muted': '#7C5E4B',
      },
    },
  },
  plugins: [],
};
