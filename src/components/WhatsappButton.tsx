import React from 'react';
import { Button, IconButton, Tooltip } from '@mui/material';
import { FaWhatsapp } from 'react-icons/fa';
import { buildWhatsappUrl } from '../utils/formatters';

interface WhatsappButtonProps {
  phone?: string;
  message: string;
  label?: string;
  compact?: boolean;
  variant?: 'outlined' | 'contained' | 'text';
}

export default function WhatsappButton({
  phone,
  message,
  label = 'WhatsApp',
  compact = false,
  variant = 'outlined',
}: WhatsappButtonProps) {
  if (!phone) return null;
  const href = buildWhatsappUrl(phone, message);

  if (compact) {
    return (
      <Tooltip title={`Contacter via WhatsApp (${phone})`}>
        <IconButton
          component="a"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          size="small"
          sx={{
            color: '#16A34A',
            border: '1px solid #DCFCE7',
            bgcolor: '#F0FDF4',
            '&:hover': { bgcolor: '#DCFCE7' },
          }}
        >
          <FaWhatsapp size={16} />
        </IconButton>
      </Tooltip>
    );
  }

  return (
    <Button
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      size="small"
      variant={variant}
      startIcon={<FaWhatsapp size={16} />}
      sx={{
        color: variant === 'contained' ? '#FFFFFF' : '#15803D',
        bgcolor: variant === 'contained' ? '#16A34A' : '#F0FDF4',
        borderColor: '#BBF7D0',
        '&:hover': {
          bgcolor: variant === 'contained' ? '#15803D' : '#DCFCE7',
          borderColor: '#86EFAC',
        },
      }}
    >
      {label}
    </Button>
  );
}
