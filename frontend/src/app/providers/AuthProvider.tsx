import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import Keycloak from 'keycloak-js';
import { jwtDecode } from 'jwt-decode';
import { Box, CircularProgress, Typography } from '@mui/material';

interface AuthContextType {
  isAuthenticated: boolean;
  isInitialized: boolean;
  token: string | null;
  operatorName: string | null;
  operatorUsername: string | null;
  roles: string[];
  tenantId: string | null;
  namespaceId: string | null;
  login: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  isInitialized: false,
  token: null,
  operatorName: null,
  operatorUsername: null,
  roles: [],
  tenantId: null,
  namespaceId: null,
  login: () => {},
  logout: () => {},
});

export const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8180',
  realm: 'platform-realm',
  clientId: 'platform-frontend',
});

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [operatorName, setOperatorName] = useState<string | null>(null);
  const [operatorUsername, setOperatorUsername] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [namespaceId, setNamespaceId] = useState<string | null>(null);

  const isRun = React.useRef(false);

  useEffect(() => {
    if (isRun.current) return;
    isRun.current = true;

    keycloak.init({ onLoad: 'check-sso', checkLoginIframe: false })
      .then((authenticated) => {
        setIsAuthenticated(authenticated);
        if (authenticated && keycloak.token) {
          setToken(keycloak.token);
          const decoded = jwtDecode<any>(keycloak.token);
          setOperatorName(decoded.name || decoded.given_name || decoded.preferred_username || null);
          setOperatorUsername(decoded.preferred_username || null);
          setRoles(decoded.realm_access?.roles || []);
          setTenantId(decoded.tenantId || import.meta.env.VITE_PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111');
          setNamespaceId(decoded.namespaceId || import.meta.env.VITE_PLATFORM_NAMESPACE_ID || '44444444-4444-4444-4444-444444444444');
        }
        setIsInitialized(true);
      })
      .catch((err) => {
        console.error(err);
        setIsInitialized(true);
      });

    keycloak.onTokenExpired = () => {
      keycloak.updateToken(30).then((refreshed) => {
        if (refreshed && keycloak.token) {
          setToken(keycloak.token);
        }
      }).catch(() => {
        setIsAuthenticated(false);
        setToken(null);
      });
    };
  }, []);

  const login = () => keycloak.login();
  const logout = () => keycloak.logout();

  if (!isInitialized) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: '#0f172a' }}>
        <CircularProgress />
        <h3 style={{ marginTop: '16px', color: '#94a3b8' }}>Initializing Platform Security...</h3>
      </div>
    );
  }


  return (
    <AuthContext.Provider value={{ isAuthenticated, isInitialized, token, operatorName, operatorUsername, roles, tenantId, namespaceId, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
