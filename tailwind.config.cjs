module.exports = {
        content: ["./index.html", "./App.tsx", "./components/**/*.{ts,tsx}", "./hooks/**/*.{ts,tsx}"],
        theme: {
          extend: {
            colors: {
              'dark-bg': '#101722',
              'dark-card': '#172332',
              'dark-border': '#2b3c50',
              'dark-text': '#d1d5db',
              'dark-text-secondary': '#9ca3af',
              'accent': '#2dd4bf',
              'accent-hover': '#14b8a6',
            },
            animation: {
              'fade-in': 'fadeIn 0.5s ease-out forwards',
              'fade-in-content': 'fadeInContent 0.5s ease-out forwards',
              'stagger-in': 'staggeredFadeIn 0.6s ease-out forwards',
              'message-in': 'messageSlideIn 0.4s ease-out forwards',
            },
            keyframes: {
              fadeIn: {
                '0%': { opacity: '0' },
                '100%': { opacity: '1' },
              },
              fadeInContent: {
                '0%': { opacity: '0', transform: 'translateY(10px)' },
                '100%': { opacity: '1', transform: 'translateY(0)' },
              },
              staggeredFadeIn: {
                'from': { opacity: '0', transform: 'translateY(20px)' },
                'to': { opacity: '1', transform: 'translateY(0)' },
              },
              messageSlideIn: {
                'from': { opacity: '0', transform: 'translateY(10px)' },
                'to': { opacity: '1', transform: 'translateY(0)' },
              }
            }
          },
        },
      };
