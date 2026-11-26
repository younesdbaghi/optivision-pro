import React from 'react';
import { Box, Typography } from '@mui/material';
import { motion, useReducedMotion } from 'motion/react';
import { LUXURY_EASE } from './MotionPrimitives';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  kicker?: string;
  actions?: React.ReactNode;
}

export default function PageHeader({ title, subtitle, kicker, actions }: PageHeaderProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: LUXURY_EASE }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: { xs: 'flex-start', md: 'center' },
          justifyContent: 'space-between',
          gap: 2,
          mb: 3,
          pb: 2,
          borderBottom: '1px solid rgba(15, 23, 42, 0.06)',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          {kicker && (
            <Typography
              variant="caption"
              sx={{
                display: 'block',
                color: '#2563EB',
                fontWeight: 600,
                fontSize: '0.74rem',
                letterSpacing: '0.02em',
                mb: 0.35,
              }}
            >
              {kicker}
            </Typography>
          )}
          <Typography
            variant="h4"
            sx={{
              fontWeight: 700,
              color: '#0F172A',
              fontSize: { xs: '1.3rem', md: '1.55rem' },
              lineHeight: 1.2,
            }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 0.45, maxWidth: 680 }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>
        {actions && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap', flexShrink: 0 }}>
            {actions}
          </Box>
        )}
      </Box>
    </motion.div>
  );
}
