import React, { createContext, useContext, useEffect, useState } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { clearAllLocalData, getLocalSetting, saveLocalSetting } from '../lib/database';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  userName: string;
  biometricEnabled: boolean;
  isLocked: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signup: (email: string, password: string, name?: string) => Promise<{ success: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<{ success: boolean; error?: string }>;
  updatePassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>;
  updateDisplayName: (name: string) => Promise<{ success: boolean; error?: string }>;
  toggleBiometric: (enabled: boolean) => Promise<{ success: boolean; error?: string }>;
  unlockWithBiometric: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('User');
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const [{ data }, bioSetting] = await Promise.all([
          supabase.auth.getSession(),
          getLocalSetting('biometric_lock_enabled'),
        ]);
        if (!active) return;
        const bioOn = bioSetting === 'true';
        setBiometricEnabled(bioOn);
        setSession(data.session);
        setUser(data.session?.user ?? null);
        if (data.session?.user?.user_metadata?.name) {
          setUserName(String(data.session.user.user_metadata.name));
        }
        if (data.session?.user && bioOn) {
          setIsLocked(true);
        }
      } catch {
        // Offline startup
      } finally {
        if (active) setLoading(false);
      }
    })();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user?.user_metadata?.name) {
        setUserName(String(nextSession.user.user_metadata.name));
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { success: false, error: error.message };
    if (data.user?.user_metadata?.name) {
      setUserName(String(data.user.user_metadata.name));
    }
    setIsLocked(false);
    return { success: true };
  };

  const signup = async (email: string, password: string, name?: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name: name?.trim() || 'User' } },
    });
    if (error) return { success: false, error: error.message };
    if (name?.trim()) setUserName(name.trim());
    return { success: true };
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) return { success: false, error: error.message };
    return { success: true };
  };

  const logout = async () => {
    await supabase.auth.signOut().catch(() => {});
    await clearAllLocalData().catch(() => {});
    setUser(null);
    setSession(null);
    setUserName('User');
    setIsLocked(false);
    setBiometricEnabled(false);
  };

  const deleteAccount = async () => {
    try {
      const { error } = await supabase.functions.invoke('delete-account');
      if (error) {
        return {
          success: false,
          error: error.message || 'Account deletion service unavailable. Please try again later.',
        };
      }
      await logout();
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unable to delete account.',
      };
    }
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { success: false, error: error.message };
    return { success: true };
  };

  const updateDisplayName = async (name: string) => {
    const clean = name.trim();
    if (!clean) return { success: false, error: 'Name cannot be empty.' };
    setUserName(clean);
    const { error } = await supabase.auth.updateUser({ data: { name: clean } });
    if (error) return { success: false, error: error.message };
    return { success: true };
  };

  const toggleBiometric = async (enabled: boolean) => {
    if (enabled) {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        return {
          success: false,
          error: 'No biometric authentication (Face ID / Fingerprint) is enrolled on this device.',
        };
      }
    }
    setBiometricEnabled(enabled);
    await saveLocalSetting('biometric_lock_enabled', String(enabled));
    return { success: true };
  };

  const unlockWithBiometric = async () => {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Ledgerly',
      cancelLabel: 'Cancel',
      fallbackLabel: 'Use Passcode',
    });
    if (res.success) {
      setIsLocked(false);
      return true;
    }
    return false;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        userName,
        biometricEnabled,
        isLocked,
        login,
        signup,
        resetPassword,
        logout,
        deleteAccount,
        updatePassword,
        updateDisplayName,
        toggleBiometric,
        unlockWithBiometric,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
