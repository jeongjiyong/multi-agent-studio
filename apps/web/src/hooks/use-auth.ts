"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api-client";

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user is already logged in
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("user");
      if (stored && api.isAuthenticated()) {
        setUser(JSON.parse(stored));
      }
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.login({ email, password });
    setUser(data.user);
    localStorage.setItem("user", JSON.stringify(data.user));
    return data;
  }, []);

  const register = useCallback(
    async (email: string, password: string, name: string, organizationName: string) => {
      const data = await api.register({ email, password, name, organizationName });
      setUser(data.user);
      localStorage.setItem("user", JSON.stringify(data.user));
      return data;
    },
    [],
  );

  const logout = useCallback(() => {
    api.logout();
    setUser(null);
    localStorage.removeItem("user");
  }, []);

  return { user, loading, login, register, logout, isAuthenticated: !!user };
}
