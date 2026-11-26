import { createTheme } from '@mui/material/styles';

export function buildOptiVisionTheme(direction: 'ltr' | 'rtl' = 'ltr') {
  return createTheme({
    direction,
    palette: {
      mode: 'light',
      primary: {
        main: '#2563EB',
        light: '#3B82F6',
        dark: '#1D4ED8',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: '#0891B2',
        light: '#06B6D4',
        dark: '#0E7490',
        contrastText: '#FFFFFF',
      },
      background: {
        default: '#F5F7FB',
        paper: '#FFFFFF',
      },
      text: {
        primary: '#0F172A',
        secondary: '#475569',
      },
      success: {
        main: '#16A34A',
      },
      warning: {
        main: '#D97706',
      },
      error: {
        main: '#DC2626',
      },
      divider: 'rgba(15, 23, 42, 0.08)',
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: '"DM Sans", system-ui, -apple-system, sans-serif',
      h1: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.028em',
      },
      h2: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.025em',
      },
      h3: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.02em',
      },
      h4: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.015em',
      },
      h5: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.012em',
      },
      h6: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 600,
        letterSpacing: '-0.01em',
      },
      subtitle1: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 600,
      },
      subtitle2: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 600,
      },
      button: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        textTransform: 'none',
        fontWeight: 600,
        letterSpacing: '-0.005em',
      },
    },
    components: {
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            border: '1px solid rgba(15, 23, 42, 0.08)',
          },
        },
      },
      MuiCard: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            border: '1px solid rgba(15, 23, 42, 0.08)',
            borderRadius: 16,
            backgroundColor: '#FFFFFF',
            boxShadow:
              '0 1px 2px rgba(15, 23, 42, 0.03), 0 10px 28px -14px rgba(15, 23, 42, 0.08)',
            transition:
              'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 180ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease',
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 10,
            paddingLeft: 16,
            paddingRight: 16,
            minHeight: 38,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            transition:
              'transform 140ms cubic-bezier(0.16, 1, 0.3, 1), background-color 150ms ease, box-shadow 150ms ease, border-color 150ms ease',
            '&:active': {
              transform: 'scale(0.985)',
            },
          },
          contained: ({ ownerState }) =>
            ownerState.color === 'primary' || !ownerState.color
              ? {
                  background: 'linear-gradient(180deg, #2563EB 0%, #1D4ED8 100%)',
                  boxShadow:
                    '0 1px 2px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255,255,255,0.18)',
                  '&:hover': {
                    background: 'linear-gradient(180deg, #1D4ED8 0%, #1E40AF 100%)',
                    boxShadow: '0 6px 16px -4px rgba(37, 99, 235, 0.38)',
                  },
                }
              : {},
          outlined: {
            borderColor: 'rgba(15, 23, 42, 0.14)',
            backgroundColor: '#FFFFFF',
            '&:hover': {
              borderColor: 'rgba(37, 99, 235, 0.4)',
              backgroundColor: '#F8FAFF',
            },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            transition: 'transform 140ms ease, background-color 150ms ease, color 150ms ease',
            '&:active': {
              transform: 'scale(0.94)',
            },
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: '#F8FAFC',
            transition: 'background-color 150ms ease, box-shadow 150ms ease',
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: 'rgba(15, 23, 42, 0.12)',
              transition: 'border-color 150ms ease',
            },
            '&:hover': {
              backgroundColor: '#FFFFFF',
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: 'rgba(15, 23, 42, 0.24)',
            },
            '&.Mui-focused': {
              backgroundColor: '#FFFFFF',
              boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.12)',
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: '#2563EB',
              borderWidth: '1.5px',
            },
          },
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: {
            backgroundColor: '#F8FAFC',
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            transition: 'background-color 140ms ease',
            '&.MuiTableRow-hover:hover': {
              backgroundColor: 'rgba(37, 99, 235, 0.03)',
            },
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            paddingTop: 10,
            paddingBottom: 10,
          },
          head: {
            backgroundColor: '#F8FAFC',
            color: '#475569',
            fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
            fontWeight: 600,
            fontSize: '0.74rem',
            letterSpacing: '0.01em',
            borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
            whiteSpace: 'nowrap',
          },
          body: {
            fontSize: '0.84rem',
            borderBottom: '1px solid rgba(15, 23, 42, 0.05)',
          },
        },
      },
      MuiTabs: {
        styleOverrides: {
          root: {
            minHeight: 42,
          },
          indicator: {
            height: 2.5,
            borderRadius: '2px 2px 0 0',
            backgroundColor: '#2563EB',
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            minHeight: 42,
            textTransform: 'none',
            fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
            fontWeight: 600,
            fontSize: '0.86rem',
            whiteSpace: 'nowrap',
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          backdrop: {
            backgroundColor: 'rgba(7, 11, 25, 0.54)',
            backdropFilter: 'blur(6px)',
          },
          paper: {
            borderRadius: 18,
            border: '1px solid rgba(15, 23, 42, 0.08)',
            boxShadow: '0 28px 64px -12px rgba(7, 11, 25, 0.28)',
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            borderRadius: 12,
            border: '1px solid rgba(15, 23, 42, 0.08)',
            boxShadow: '0 16px 36px -8px rgba(15, 23, 42, 0.16)',
            marginTop: 6,
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            borderRadius: 14,
            border: '1px solid rgba(15, 23, 42, 0.08)',
            boxShadow: '0 20px 44px -10px rgba(15, 23, 42, 0.18)',
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: '#0B132B',
            color: '#F8FAFC',
            fontSize: '0.75rem',
            fontWeight: 500,
            borderRadius: 8,
            padding: '6px 10px',
          },
        },
      },
    },
  });
}
