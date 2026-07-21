import { useEffect } from 'react';
import { useAppDispatch } from './useAppDispatch';
import { setTheme } from '@/features/ui/uiSlice';

export function useThemeInit() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const saved = (localStorage.getItem('theme') as 'light' | 'dark' | null) ?? 'light';
    dispatch(setTheme(saved));
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
  }, [dispatch]);
}
