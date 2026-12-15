import React, { useState, useEffect } from 'react';
import { 
  Box, TextField, InputAdornment, List, ListItem, ListItemButton, ListItemText, 
  CircularProgress, Paper, IconButton, Chip 
} from '@mui/material';
import { Search, X, Server, Activity, Briefcase } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGlobalSearch } from '../../api/hooks/useAnalytics';

export function DashboardGlobalSearch() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [isFocused, setIsFocused] = useState(false);

  // Debounce input to prevent request-per-keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTerm(searchTerm);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const { data: results = [], isLoading, isError } = useGlobalSearch(debouncedTerm);

  const handleClear = () => {
    setSearchTerm('');
    setDebouncedTerm('');
  };

  const handleSelect = (route: string) => {
    setIsFocused(false);
    navigate(route);
  };

  const getIconForType = (type: string) => {
    switch (type.toUpperCase()) {
      case 'WORKER': return <Server size={18} />;
      case 'WORKFLOW': return <Activity size={18} />;
      case 'TASK': return <Briefcase size={18} />;
      default: return <Search size={18} />;
    }
  };

  const showResults = isFocused && debouncedTerm.length > 0;

  return (
    <Box sx={{ position: 'relative', width: '100%', maxWidth: 400, zIndex: 10 }}>
      <TextField
        fullWidth
        size="small"
        placeholder="Global Search... (ID, key, reference)"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setTimeout(() => setIsFocused(false), 200)}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start" sx={{ color: 'text.secondary' }}>
                <Search size={18} />
              </InputAdornment>
            ),
            endAdornment: searchTerm && (
              <InputAdornment position="end">
                {isLoading ? (
                  <CircularProgress size={16} />
                ) : (
                  <IconButton size="small" onClick={handleClear} edge="end">
                    <X size={16} />
                  </IconButton>
                )}
              </InputAdornment>
            )
          }
        }}
        sx={{
          bgcolor: 'background.paper',
          '& .MuiOutlinedInput-root': {
            borderRadius: 2,
          }
        }}
      />

      {showResults && (
        <Paper 
          elevation={4} 
          sx={{ 
            position: 'absolute', 
            top: '100%', 
            left: 0, 
            right: 0, 
            mt: 1, 
            maxHeight: 400, 
            overflowY: 'auto',
            borderRadius: 2,
            border: '1px solid var(--border-color)'
          }}
        >
          {isError ? (
            <Box sx={{ p: 2, textAlign: 'center', color: 'error.main' }}>
              Search failed. Please try again.
            </Box>
          ) : results.length === 0 && !isLoading ? (
            <Box sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}>
              No results found for "{debouncedTerm}"
            </Box>
          ) : (
            <List disablePadding>
              {results.map((result, i) => (
                <ListItem 
                  key={`${result.id}-${i}`}
                  disablePadding
                  sx={{ borderBottom: '1px solid var(--border-color)', '&:last-child': { borderBottom: 'none' } }}
                >
                  <ListItemButton onClick={() => handleSelect(result.route)}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%' }}>
                      <Box sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center' }}>
                        {getIconForType(result.type)}
                      </Box>
                      <ListItemText 
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <span style={{ fontWeight: 500 }}>{result.title}</span>
                            <Chip label={result.type} size="small" sx={{ height: 16, fontSize: '0.6rem' }} />
                          </Box>
                        }
                        secondary={
                          <span style={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>
                            {result.subtitle}
                          </span>
                        }
                      />
                    </Box>
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          )}
        </Paper>
      )}
    </Box>
  );
}
