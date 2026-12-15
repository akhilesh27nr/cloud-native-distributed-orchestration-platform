import React, { useState } from 'react';
import { Box, TextField, InputAdornment, Button, Select, MenuItem, FormControl, InputLabel, type SelectChangeEvent } from '@mui/material';
import { Search, Filter, X } from 'lucide-react';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterConfig {
  key: string;
  label: string;
  options: FilterOption[];
}

interface FilterBarProps {
  searchPlaceholder?: string;
  searchValue: string;
  onSearchChange: (val: string) => void;
  filters?: FilterConfig[];
  filterValues?: Record<string, string>;
  onFilterChange?: (key: string, val: string) => void;
  onClearFilters?: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  searchPlaceholder = 'Search...',
  searchValue,
  onSearchChange,
  filters = [],
  filterValues = {},
  onFilterChange,
  onClearFilters,
}) => {
  const [localSearch, setLocalSearch] = useState(searchValue);

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onSearchChange(localSearch);
    }
  };

  const handleApplySearch = () => {
    onSearchChange(localSearch);
  };

  const handleClear = () => {
    setLocalSearch('');
    if (onClearFilters) onClearFilters();
  };

  return (
    <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
      <TextField
        placeholder={searchPlaceholder}
        value={localSearch}
        onChange={(e) => setLocalSearch(e.target.value)}
        onKeyDown={handleSearchKeyDown}
        size="small"
        sx={{ minWidth: 300, flexGrow: 1 }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Search size={18} />
              </InputAdornment>
            ),
            endAdornment: localSearch ? (
              <InputAdornment position="end">
                <Button size="small" onClick={handleClear} sx={{ minWidth: 0, p: 0.5 }} color="inherit">
                  <X size={16} />
                </Button>
              </InputAdornment>
            ) : undefined
          }
        }}
      />
      
      {filters.map((filter) => (
        <FormControl key={filter.key} size="small" sx={{ minWidth: 150 }}>
          <InputLabel>{filter.label}</InputLabel>
          <Select
            label={filter.label}
            value={filterValues[filter.key] || ''}
            onChange={(e: SelectChangeEvent) => onFilterChange?.(filter.key, e.target.value)}
          >
            <MenuItem value="">
              <em>All</em>
            </MenuItem>
            {filter.options.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
            ))}
          </Select>
        </FormControl>
      ))}

      <Button 
        variant="outlined" 
        onClick={handleApplySearch}
        startIcon={<Filter size={16} />}
      >
        Apply
      </Button>
    </Box>
  );
};
