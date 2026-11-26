import { useCallback, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Typography,
} from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { HiOutlineTrash, HiOutlineXMark } from 'react-icons/hi2';

export function useBulkSelection(availableIds: string[]) {
  const [rawSelected, setRawSelected] = useState<string[]>([]);

  const availableSet = useMemo(() => new Set(availableIds), [availableIds]);

  const selectedIds = useMemo(
    () => rawSelected.filter((id) => availableSet.has(id)),
    [rawSelected, availableSet]
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const isSelected = useCallback((id: string) => selectedSet.has(id), [selectedSet]);

  const toggleOne = useCallback((id: string) => {
    setRawSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const allSelected =
    availableIds.length > 0 && availableIds.every((id) => selectedSet.has(id));
  const someSelected =
    selectedIds.length > 0 && !allSelected;

  const toggleAll = useCallback(() => {
    setRawSelected((prev) => {
      const currentSet = new Set(prev.filter((id) => availableSet.has(id)));
      const everyVisibleSelected =
        availableIds.length > 0 && availableIds.every((id) => currentSet.has(id));
      if (everyVisibleSelected) {
        return [];
      }
      return [...availableIds];
    });
  }, [availableIds, availableSet]);

  const clearSelection = useCallback(() => {
    setRawSelected([]);
  }, []);

  return {
    selectedIds,
    selectedCount: selectedIds.length,
    isSelected,
    toggleOne,
    allSelected,
    someSelected,
    toggleAll,
    clearSelection,
  };
}

interface BulkActionToolbarProps {
  selectedCount: number;
  totalCount?: number;
  allSelected?: boolean;
  onToggleAll?: () => void;
  onClear: () => void;
  onBulkDelete: () => Promise<void> | void;
  deleting?: boolean;
  entityLabel?: string;
}

export function BulkActionToolbar({
  selectedCount,
  totalCount,
  allSelected,
  onToggleAll,
  onClear,
  onBulkDelete,
  deleting = false,
  entityLabel = 'élément(s)',
}: BulkActionToolbarProps) {
  return (
    <AnimatePresence>
      {selectedCount > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.99 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <Box
            data-testid="bulk-action-toolbar"
            sx={{
              mb: 2,
              px: 2.25,
              py: 1.25,
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1.5,
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.96) 0%, rgba(254,242,242,0.94) 100%)',
              border: '1px solid rgba(220, 38, 38, 0.24)',
              boxShadow: '0 10px 28px rgba(15, 23, 42, 0.08)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
              <Box
                sx={{
                  px: 1.25,
                  py: 0.4,
                  borderRadius: '8px',
                  bgcolor: 'rgba(220, 38, 38, 0.1)',
                  border: '1px solid rgba(220, 38, 38, 0.18)',
                }}
              >
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 700, color: '#B91C1C', fontVariantNumeric: 'tabular-nums' }}
                >
                  {selectedCount} {entityLabel} sélectionné(s)
                </Typography>
              </Box>

              {onToggleAll && typeof totalCount === 'number' && !allSelected && (
                <Button size="small" variant="text" color="inherit" onClick={onToggleAll}>
                  Tout sélectionner ({totalCount})
                </Button>
              )}

              <Button
                size="small"
                variant="text"
                color="inherit"
                startIcon={<HiOutlineXMark size={15} />}
                onClick={onClear}
                disabled={deleting}
              >
                Tout désélectionner
              </Button>
            </Box>

            <Button
              size="small"
              variant="contained"
              color="error"
              data-testid="bulk-delete-button"
              startIcon={
                deleting ? (
                  <CircularProgress size={14} color="inherit" />
                ) : (
                  <HiOutlineTrash size={16} />
                )
              }
              disabled={deleting}
              onClick={onBulkDelete}
              sx={{
                fontWeight: 700,
                borderRadius: '10px',
                px: 2,
                boxShadow: '0 6px 16px rgba(220, 38, 38, 0.24)',
              }}
            >
              Effacer la sélection ({selectedCount})
            </Button>
          </Box>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface SelectAllCardBarProps {
  totalCount: number;
  selectedCount: number;
  allSelected: boolean;
  someSelected: boolean;
  onToggleAll: () => void;
  label?: string;
}

export function SelectAllCardBar({
  totalCount,
  selectedCount,
  allSelected,
  someSelected,
  onToggleAll,
  label = 'Tout sélectionner',
}: SelectAllCardBarProps) {
  if (totalCount === 0) return null;
  return (
    <Box
      sx={{
        mb: 1.5,
        px: 1.5,
        py: 0.5,
        borderRadius: '10px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        bgcolor: 'rgba(255,255,255,0.72)',
        border: '1px solid rgba(15,23,42,0.08)',
      }}
    >
      <Checkbox
        size="small"
        checked={allSelected}
        indeterminate={someSelected}
        onChange={onToggleAll}
        slotProps={{ input: { 'aria-label': 'Tout sélectionner' } }}
      />
      <Typography
        variant="caption"
        onClick={onToggleAll}
        sx={{ fontWeight: 600, color: '#334155', cursor: 'pointer', userSelect: 'none' }}
      >
        {label} ({totalCount})
        {selectedCount > 0 ? ` · ${selectedCount} cochée(s)` : ''}
      </Typography>
    </Box>
  );
}
