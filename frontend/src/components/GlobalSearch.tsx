import { useState, useEffect, useRef } from 'react';
import { Box, Popover, Typography, List, ListItem, ListItemButton, ListItemText, CircularProgress, Chip } from '@mui/material';
import { Search } from 'lucide-react';
import { apiClient } from '../api/client';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../hooks/useAppStore';

export function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [anchorEl, setAnchorEl] = useState<HTMLInputElement | null>(null);
  const { namespaceId } = useAppStore();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!query || query.length < 2 || !namespaceId) {
      setResults([]);
      return;
    }

    const delay = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiClient.get('/search', { params: { namespaceId, q: query } });
        setResults(res.data);
      } catch (err) {
        console.error('Search failed', err);
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(delay);
  }, [query, namespaceId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setAnchorEl(e.target);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleSelect = (route: string) => {
    navigate(route);
    setAnchorEl(null);
    setQuery('');
  };

  const open = Boolean(anchorEl) && (results.length > 0 || loading || query.length >= 2);

  return (
    <Box>
      <input
        ref={inputRef}
        type="text"
        placeholder="Search workflows, tasks..."
        value={query}
        onChange={handleChange}
        style={{
          background: 'rgba(255,255,255,0.05)',
          border: 'none',
          color: 'white',
          padding: '8px 12px 8px 36px',
          borderRadius: '4px',
          width: '250px',
          outline: 'none',
        }}
      />
      <Search size={16} style={{ position: 'absolute', marginLeft: '-240px', marginTop: '10px', color: '#94a3b8' }} />

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'left',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'left',
        }}
        disableAutoFocus
        disableEnforceFocus
        slotProps={{
          paper: { sx: { width: 350, mt: 1, maxHeight: 400, bgcolor: '#1e293b', backgroundImage: 'none' } }
        }}
      >
        {loading ? (
          <Box sx={{ p: 2, textAlign: 'center' }}><CircularProgress size={24} /></Box>
        ) : results.length > 0 ? (
          <List sx={{ p: 0 }}>
            {results.map((r, i) => (
              <ListItem disablePadding key={i}>
                <ListItemButton onClick={() => handleSelect(r.route)} sx={{ py: 1.5 }}>
                  <ListItemText 
                    primary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 'bold' }}>{r.title}</Typography>
                        <Chip label={r.type} size="small" sx={{ height: 16, fontSize: '0.65rem' }} />
                      </Box>
                    }
                    secondary={<Typography variant="caption" color="text.secondary">{r.id}</Typography>}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        ) : (
          <Box sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">No results found for "{query}"</Typography>
          </Box>
        )}
      </Popover>
    </Box>
  );
}
