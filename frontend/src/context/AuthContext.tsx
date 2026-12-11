import axios from 'axios';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AUTH_STORAGE_KEYS, apiClient } from '../lib/api';
import type { ApiResponse } from '../types/api';
import type { AuthUser, LoginResponse, UserRole } from '../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isDemoMode: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  loginAsDemo: (role: UserRole) => AuthUser;
  logout: () => Promise<void>;
}

const DEMO_USERS: Record<UserRole, AuthUser> = {
  ADMIN: {
    id: 'demo-admin-001',
    email: 'admin@logistic.local',
    fullName: 'Nguyễn Quản Trị',
    phone: '0901000001',
    role: 'ADMIN',
  },
  SHIPPER: {
    id: 'demo-shipper-001',
    email: 'shipper1@logistic.local',
    fullName: 'Trần Văn Giao',
    phone: '0902000001',
    role: 'SHIPPER',
  },
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function clearAuthStorage() {
  localStorage.removeItem(AUTH_STORAGE_KEYS.TOKEN);
  localStorage.removeItem(AUTH_STORAGE_KEYS.USER);
  localStorage.removeItem(AUTH_STORAGE_KEYS.MODE);
}

function readStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEYS.USER);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readStoredUser());
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(AUTH_STORAGE_KEYS.TOKEN),
  );
  const [isDemoMode, setIsDemoMode] = useState<boolean>(
    () => localStorage.getItem(AUTH_STORAGE_KEYS.MODE) === 'demo',
  );
  const [loading, setLoading] = useState<boolean>(true);

  const resetSession = useCallback(() => {
    clearAuthStorage();
    setUser(null);
    setToken(null);
    setIsDemoMode(false);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      resetSession();
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, [resetSession]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      const storedMode = localStorage.getItem(AUTH_STORAGE_KEYS.MODE);
      const storedToken = localStorage.getItem(AUTH_STORAGE_KEYS.TOKEN);
      const storedUser = readStoredUser();

      if (storedMode === 'demo' && storedUser) {
        if (active) {
          setUser(storedUser);
          setToken(null);
          setIsDemoMode(true);
          setLoading(false);
        }
        return;
      }

      if (!storedToken) {
        if (active) {
          if (storedMode !== 'demo') {
            resetSession();
          }
          setLoading(false);
        }
        return;
      }

      try {
        const res = await apiClient.get<ApiResponse<AuthUser>>('/auth/me');
        if (active && res.data.success && res.data.data) {
          localStorage.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(res.data.data));
          setUser(res.data.data);
          setToken(storedToken);
          setIsDemoMode(false);
        } else if (active) {
          resetSession();
        }
      } catch {
        if (active) {
          resetSession();
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void bootstrapSession();
    return () => {
      active = false;
    };
  }, [resetSession]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    try {
      const response = await apiClient.post<ApiResponse<LoginResponse>>('/auth/login', {
        email: email.trim(),
        password,
      });

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error?.message || 'Đăng nhập không thành công.');
      }

      const { accessToken, user: loggedInUser } = response.data.data;
      localStorage.setItem(AUTH_STORAGE_KEYS.TOKEN, accessToken);
      localStorage.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(loggedInUser));
      localStorage.setItem(AUTH_STORAGE_KEYS.MODE, 'live');

      setToken(accessToken);
      setUser(loggedInUser);
      setIsDemoMode(false);
      return loggedInUser;
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const apiMessage = (err.response?.data as ApiResponse<unknown> | undefined)?.error?.message;
        if (apiMessage) {
          throw new Error(apiMessage);
        }
        if (err.response?.status === 401 || err.response?.status === 403) {
          throw new Error('Email hoặc mật khẩu không đúng.');
        }
        if (err.response?.status === 404) {
          throw new Error(
            'API /auth/login chưa được bật ở Backend. Bạn có thể dùng chế độ Xem trước giao diện bên dưới.',
          );
        }
        if (!err.response) {
          throw new Error(
            'Không kết nối được tới máy chủ Backend. Hãy kiểm tra Backend hoặc dùng chế độ Xem trước bên dưới.',
          );
        }
      }
      throw err instanceof Error ? err : new Error('Đăng nhập thất bại. Vui lòng thử lại.');
    }
  }, []);

  const loginAsDemo = useCallback((role: UserRole): AuthUser => {
    const demoUser = DEMO_USERS[role];
    localStorage.removeItem(AUTH_STORAGE_KEYS.TOKEN);
    localStorage.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(demoUser));
    localStorage.setItem(AUTH_STORAGE_KEYS.MODE, 'demo');

    setToken(null);
    setUser(demoUser);
    setIsDemoMode(true);
    return demoUser;
  }, []);

  const logout = useCallback(async () => {
    const currentMode = localStorage.getItem(AUTH_STORAGE_KEYS.MODE);
    const currentToken = localStorage.getItem(AUTH_STORAGE_KEYS.TOKEN);

    if (currentMode !== 'demo' && currentToken) {
      try {
        await apiClient.post('/auth/logout');
      } catch {
        // Best-effort revocation; always clear local session
      }
    }

    resetSession();
  }, [resetSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isDemoMode,
      loading,
      login,
      loginAsDemo,
      logout,
    }),
    [user, token, isDemoMode, loading, login, loginAsDemo, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
