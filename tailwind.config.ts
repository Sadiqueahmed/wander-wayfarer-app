import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";
import plugin from "tailwindcss/plugin";

export default {
	darkMode: ["class"],
	// Hover styles only on devices that really hover, so a tap on a phone
	// doesn't leave a button stuck in its hover look (P11.7).
	future: { hoverOnlyWhenSupported: true },
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px'
			}
		},
		extend: {
			fontFamily: {
				sans: ['Inter', 'system-ui', 'sans-serif'],
				display: ['"DM Serif Display"', 'Georgia', 'serif'],
				// The wordmark only ("ridgeloom", lowercase), as in the logo design.
				brand: ['Merriweather', 'Georgia', 'serif'],
			},
			colors: {
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))'
				},
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))'
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))'
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))'
				},
				accent: {
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))'
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))'
				},
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))'
				},
				// Warm editorial palette (values in src/index.css)
				paper: 'hsl(var(--paper))',
				brand: {
					DEFAULT: 'hsl(var(--brand))',
					foreground: 'hsl(var(--brand-foreground))'
				},
				espresso: 'hsl(var(--espresso))',
				forest: {
					DEFAULT: 'hsl(var(--forest))',
					light: 'hsl(var(--forest-light))',
					foreground: 'hsl(var(--forest-foreground))'
				},
				river: {
					DEFAULT: 'hsl(var(--river))',
					light: 'hsl(var(--river-light))',
					foreground: 'hsl(var(--river-foreground))'
				},
				clay: {
					DEFAULT: 'hsl(var(--clay))',
					light: 'hsl(var(--clay-light))',
					foreground: 'hsl(var(--clay-foreground))'
				},
				safe: {
					DEFAULT: 'hsl(var(--safe))',
					foreground: 'hsl(var(--safe-foreground))'
				},
				danger: {
					DEFAULT: 'hsl(var(--danger))',
					foreground: 'hsl(var(--danger-foreground))'
				},
				permit: {
					alert: 'hsl(var(--permit-alert))',
					foreground: 'hsl(var(--permit-foreground))'
				},
				travel: {
					success: 'hsl(var(--travel-success))',
					warning: 'hsl(var(--travel-warning))',
					info: 'hsl(var(--travel-info))'
				},
				sidebar: {
					DEFAULT: 'hsl(var(--sidebar-background))',
					foreground: 'hsl(var(--sidebar-foreground))',
					primary: 'hsl(var(--sidebar-primary))',
					'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
					accent: 'hsl(var(--sidebar-accent))',
					'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
					border: 'hsl(var(--sidebar-border))',
					ring: 'hsl(var(--sidebar-ring))'
				}
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			boxShadow: {
				'glow': 'var(--shadow-md)',
				'glow-lg': 'var(--shadow-lg)',
				'glass': '0 8px 32px hsl(var(--espresso) / 0.06)',
				'premium': 'var(--shadow-md)',
			},
			keyframes: {
				'accordion-down': {
					from: { height: '0' },
					to: { height: 'var(--radix-accordion-content-height)' }
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)' },
					to: { height: '0' }
				},
				'float': {
					'0%, 100%': { transform: 'translateY(0) rotate(0deg)' },
					'33%': { transform: 'translateY(-10px) rotate(1deg)' },
					'66%': { transform: 'translateY(-5px) rotate(-1deg)' },
				},
				'shimmer': {
					to: { transform: 'translateX(200%)' }
				},
				'pulse-subtle': {
					'0%, 100%': { opacity: '0.5' },
					'50%': { opacity: '1' }
				},
				'slide-in-bottom': {
					from: { opacity: '0', transform: 'translateY(24px)' },
					to: { opacity: '1', transform: 'translateY(0)' }
				},
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				'float': 'float 6s ease-in-out infinite',
				'shimmer': 'shimmer 0.8s ease-out forwards',
				'pulse-subtle': 'pulse-subtle 3s ease-in-out infinite',
				'slide-in-bottom': 'slide-in-bottom 0.6s ease-out forwards',
			},
			transitionDuration: {
				'400': '400ms',
			}
		}
	},
	plugins: [
		animate,
		// `desk:` = from `sm` up with a mouse (docs/sizing.md). Touch controls are
		// 40 px on phones and touch tablets; `desk:` shrinks them back to the
		// desktop size only where there's a precise pointer.
		plugin(({ addVariant }) => {
			addVariant("desk", "@media (min-width: 640px) and (hover: hover) and (pointer: fine)");
		}),
	],
} satisfies Config;
