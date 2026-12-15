import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider, Table, TableHead, TableRow, TableCell } from '@mui/material';
import React from 'react';
import { darkTheme, lightTheme } from './app/theme/theme';
import { safeFormatDate, safeFormatDistanceToNow } from './utils/formatters';

describe('Frontend Tests', () => {
  it('renders MUI TableCell cleanly with dark and light themes', () => {
    const html = renderToStaticMarkup(
      <>
        <ThemeProvider theme={darkTheme}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>DarkCell</TableCell>
              </TableRow>
            </TableHead>
          </Table>
        </ThemeProvider>
        <ThemeProvider theme={lightTheme}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>LightCell</TableCell>
              </TableRow>
            </TableHead>
          </Table>
        </ThemeProvider>
      </>
    );
    expect(html).toContain('DarkCell');
    expect(html).toContain('LightCell');
  });

  it('safely formats missing or invalid timestamps without throwing RangeError', () => {
    expect(safeFormatDistanceToNow(undefined, 'Just now')).toBe('Just now');
    expect(safeFormatDistanceToNow(null, 'Never')).toBe('Never');
    expect(safeFormatDistanceToNow('invalid-date')).toBe('Unknown time');
    expect(safeFormatDistanceToNow(new Date(Date.now() - 5000))).toContain('ago');
    expect(safeFormatDate(undefined, 'MMM dd')).toBe('-');
    expect(safeFormatDate('invalid-date', 'MMM dd')).toBe('-');
    expect(safeFormatDate('2026-12-15T10:00:00Z', 'yyyy')).toBe('2026');
  });
});
