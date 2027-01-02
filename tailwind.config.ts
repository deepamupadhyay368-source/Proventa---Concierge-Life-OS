import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        editorial: ['var(--font-serif)', 'Cormorant Garamond', 'Playfair Display', 'Georgia', 'Times New Roman', 'serif'],
        display: ['var(--font-serif)', 'Cormorant Garamond', 'Playfair Display', 'Georgia', 'Times New Roman', 'serif'],
        mono: ['var(--font-mono)', 'JetBrains Mono', 'SFMono-Regular', 'ui-monospace', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        // PROVENTA CINEMATIC LUXURY (OFFICIAL SEMANTIC TOKENS)
        luxury: {
          midnight: 'var(--bg-canvas)',
          secondary: 'var(--bg-subtle)',
          surface: 'var(--bg-surface)',
          elevated: 'var(--bg-elevated)',
          gold: 'var(--brand-gold)',
          'gold-hover': 'var(--brand-gold-hover)',
          'gold-muted': 'var(--brand-gold-muted)',
          'gold-soft': 'var(--brand-gold-soft)',
          ivory: 'var(--text-primary)',
          'ivory-soft': 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          border: 'var(--border-default)',
          'border-strong': 'var(--border-strong)',
          'border-gold': 'var(--border-gold)',
        },
        enterprise: {
          canvas: 'var(--bg-canvas)',
          subtle: 'var(--bg-subtle)',
          surface: 'var(--bg-surface)',
          elevated: 'var(--bg-elevated)',
          text: 'var(--text-primary)',
          'text-secondary': 'var(--text-secondary)',
          'text-muted': 'var(--text-muted)',
          navy: 'var(--brand-navy)',
          'navy-hover': 'var(--brand-navy-hover)',
          blue: 'var(--brand-blue)',
          'blue-hover': 'var(--brand-blue-hover)',
          'blue-soft': 'var(--brand-blue-soft)',
          border: 'var(--border-default)',
          'border-strong': 'var(--border-strong)',
          ring: 'var(--ring-focus)',
          success: 'var(--status-success)',
          'success-bg': 'var(--status-success-bg)',
          warning: 'var(--status-warning)',
          'warning-bg': 'var(--status-warning-bg)',
          danger: 'var(--status-danger)',
          'danger-bg': 'var(--status-danger-bg)',
          info: 'var(--status-info)',
          'info-bg': 'var(--status-info-bg)',
        },
        // @deprecated backward-compatible aliases mapped to Cinematic Luxury tokens
        institutional: {
          bg: 'var(--bg-subtle)',
          primary: 'var(--brand-navy)',
          text: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          border: 'var(--border-default)',
          accent: 'var(--brand-blue)',
          surface: 'var(--bg-canvas)',
          success: 'var(--status-success)',
          warning: 'var(--status-warning)',
          danger: 'var(--status-danger)',
          muted: 'var(--bg-surface)',
        },
        // @deprecated backward-compatible aliases mapped to Cinematic Luxury tokens
        proventa: {
          navy: 'var(--brand-navy)',
          ivory: 'var(--bg-subtle)',
          green: 'var(--status-success)',
          stone: 'var(--border-strong)',
          stoneLight: 'var(--border-default)',
          white: 'var(--bg-canvas)',
          text: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
        },
        // @deprecated backward-compatible aliases mapped to Cinematic Luxury tokens
        arch: {
          bg: 'var(--bg-canvas)',
          secondary: 'var(--bg-subtle)',
          text: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
          blue: 'var(--brand-blue)',
          'blue-hover': 'var(--brand-blue-hover)',
          steel: 'var(--text-muted)',
          border: 'var(--border-default)',
          white: 'var(--bg-canvas)',
        },
        // @deprecated backward-compatible aliases mapped to Cinematic Luxury tokens
        infra: {
          bg: 'var(--bg-canvas)',
          nav: 'var(--bg-canvas)',
          secondary: 'var(--bg-subtle)',
          surface: 'var(--bg-canvas)',
          steel: 'var(--brand-navy)',
          'steel-hover': 'var(--brand-navy-hover)',
          orange: 'var(--brand-blue)',
          'orange-hover': 'var(--brand-blue-hover)',
          border: 'var(--border-default)',
          text: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
          white: 'var(--bg-canvas)',
        },
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 1px)',
        sm: 'calc(var(--radius) - 2px)',
        xs: '2px',
      },
      boxShadow: {
        subtle: '0 2px 8px 0 rgba(0, 0, 0, 0.35)',
        card: '0 6px 20px -4px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(30, 39, 54, 0.6)',
        elevated: '0 14px 36px -8px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(200, 169, 110, 0.18)',
        'gold-glow': '0 8px 28px rgba(200, 169, 110, 0.24)',
      },
      animation: {
        'fade-in': 'fadeIn 0.35s ease-out',
        'fade-up': 'fadeUp 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
