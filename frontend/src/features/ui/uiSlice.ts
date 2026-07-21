import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface UiState {
  theme: 'light' | 'dark';
  soundEnabled: boolean;
  sidebarOpen: boolean;
  showProfile: boolean;
  showNewChat: boolean;
  showNewGroup: boolean;
  replyToId: string | null;
}

const savedTheme = (localStorage.getItem('theme') as 'light' | 'dark' | null) ?? 'light';

const initialState: UiState = {
  theme: savedTheme,
  soundEnabled: localStorage.getItem('soundEnabled') !== 'false',
  sidebarOpen: true,
  showProfile: false,
  showNewChat: false,
  showNewGroup: false,
  replyToId: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      localStorage.setItem('theme', state.theme);
      document.documentElement.classList.toggle('dark', state.theme === 'dark');
    },
    setTheme(state, action: PayloadAction<'light' | 'dark'>) {
      state.theme = action.payload;
      localStorage.setItem('theme', state.theme);
      document.documentElement.classList.toggle('dark', state.theme === 'dark');
    },
    toggleSound(state) {
      state.soundEnabled = !state.soundEnabled;
      localStorage.setItem('soundEnabled', String(state.soundEnabled));
    },
    setSidebarOpen(state, action: PayloadAction<boolean>) {
      state.sidebarOpen = action.payload;
    },
    setShowProfile(state, action: PayloadAction<boolean>) {
      state.showProfile = action.payload;
    },
    setShowNewChat(state, action: PayloadAction<boolean>) {
      state.showNewChat = action.payload;
    },
    setShowNewGroup(state, action: PayloadAction<boolean>) {
      state.showNewGroup = action.payload;
    },
    setReplyToId(state, action: PayloadAction<string | null>) {
      state.replyToId = action.payload;
    },
  },
});

export const {
  toggleTheme,
  setTheme,
  toggleSound,
  setSidebarOpen,
  setShowProfile,
  setShowNewChat,
  setShowNewGroup,
  setReplyToId,
} = uiSlice.actions;

export default uiSlice.reducer;
