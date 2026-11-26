import React, { useEffect, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { Box, Button, Card, CardProps, Typography } from '@mui/material';
import { HiOutlineEye } from 'react-icons/hi2';

export const LUXURY_EASE = [0.16, 1, 0.3, 1] as const;

export function AnimatedNumber({
  value,
  formatter,
  duration = 0.75,
}: {
  value: number;
  formatter?: (n: number) => string;
  duration?: number;
}) {
  const prefersReduced = useReducedMotion();
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = useState<number>(prefersReduced ? target : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(target);
      return;
    }
    const controls = animate(display, target, {
      duration,
      ease: LUXURY_EASE,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, prefersReduced]);

  return (
    <span className="tabular-nums">
      {formatter ? formatter(display) : display.toLocaleString('fr-FR')}
    </span>
  );
}

export function PageTransition({
  children,
  routeKey,
}: {
  children: React.ReactNode;
  routeKey?: string;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <Box>{children}</Box>;
  }

  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: LUXURY_EASE }}
      style={{ willChange: 'transform, opacity' }}
    >
      {children}
    </motion.div>
  );
}

export function InteractiveCard({
  children,
  delay = 0,
  hoverLift = true,
  sx,
  ...rest
}: CardProps & { delay?: number; hoverLift?: boolean }) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay, ease: LUXURY_EASE }}
      whileHover={hoverLift && !prefersReduced ? { y: -2 } : undefined}
      style={{ height: '100%', willChange: 'transform, opacity' }}
    >
      <Card
        sx={{
          height: '100%',
          ...(hoverLift
            ? {
                '&:hover': {
                  borderColor: 'rgba(37, 99, 235, 0.26)',
                  boxShadow:
                    '0 6px 20px -6px rgba(15, 23, 42, 0.1), 0 0 0 1px rgba(37, 99, 235, 0.08)',
                },
              }
            : {}),
          ...sx,
        }}
        {...rest}
      >
        {children}
      </Card>
    </motion.div>
  );
}

export function OpticalImage({
  src,
  alt,
  category,
  height = 180,
  borderRadius = 0,
  zoomOnHover = true,
  style,
}: {
  src?: string;
  alt: string;
  category?: string;
  height?: number | string;
  borderRadius?: number | string;
  zoomOnHover?: boolean;
  style?: React.CSSProperties;
}) {
  const [failed, setFailed] = useState(false);
  const resolvedHeight = style?.height ?? height;

  if (!src || failed) {
    return (
      <Box
        sx={{
          height: resolvedHeight,
          width: style?.width,
          borderRadius,
          background: 'linear-gradient(135deg, #F1F5F9 0%, #E2E8F0 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#64748B',
          gap: 0.75,
          px: 1.5,
          textAlign: 'center',
        }}
        data-category={category}
      >
        <HiOutlineEye size={22} />
        {Number(resolvedHeight) > 60 && (
          <Typography variant="caption" sx={{ fontWeight: 600, maxWidth: '90%' }} noWrap>
            {alt}
          </Typography>
        )}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        height: resolvedHeight,
        width: style?.width,
        borderRadius,
        overflow: 'hidden',
        bgcolor: '#F8FAFC',
        position: 'relative',
        '& img': {
          width: '100%',
          height: '100%',
          objectFit: style?.objectFit || 'cover',
          transition: 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)',
        },
        ...(zoomOnHover
          ? {
              '&:hover img': {
                transform: 'scale(1.04)',
              },
            }
          : {}),
      }}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    </Box>
  );
}

export function EmptyStatePanel({
  icon,
  title,
  description,
  subtitle,
  action,
  actionLabel,
  onAction,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  subtitle?: string;
  action?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const text = description || subtitle || '';
  return (
    <Box
      sx={{
        py: 6,
        px: 3,
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1.25,
      }}
    >
      <Box
        sx={{
          width: 52,
          height: 52,
          borderRadius: '14px',
          bgcolor: 'rgba(37, 99, 235, 0.08)',
          color: '#2563EB',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          mb: 0.5,
        }}
      >
        {icon || <HiOutlineEye size={24} />}
      </Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0F172A' }}>
        {title}
      </Typography>
      {text && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
          {text}
        </Typography>
      )}
      {action ? (
        <Box sx={{ mt: 1 }}>{action}</Box>
      ) : (
        actionLabel &&
        onAction && (
          <Button variant="contained" size="small" onClick={onAction} sx={{ mt: 1 }}>
            {actionLabel}
          </Button>
        )
      )}
    </Box>
  );
}
