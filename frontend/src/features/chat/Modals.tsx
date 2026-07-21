import { useState } from 'react';
import { X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { openPrivateChat, createGroupChat } from '@/features/chat/chatSlice';
import { setShowNewChat, setShowNewGroup, setShowProfile } from '@/features/ui/uiSlice';
import { setUser } from '@/features/auth/authSlice';
import { userApi } from '@/services/auth.api';
import { Avatar } from '@/components/ui/Avatar';
import type { User } from '@/types';

export function NewChatModal() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((s) => s.ui.showNewChat);
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const search = async (value: string) => {
    setQ(value);
    if (!value.trim()) {
      setUsers([]);
      return;
    }
    setLoading(true);
    try {
      const { data } = await userApi.search(value);
      setUsers(data.data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="New chat" onClose={() => dispatch(setShowNewChat(false))}>
      <input
        value={q}
        onChange={(e) => void search(e.target.value)}
        placeholder="Search users"
        className="mb-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 outline-none"
      />
      <div className="max-h-80 space-y-1 overflow-y-auto">
        {loading && <p className="text-sm text-[var(--text-secondary)]">Searching…</p>}
        {users.map((u) => (
          <button
            key={u.id}
            type="button"
            className="flex w-full items-center gap-3 rounded-lg px-2 py-2 hover:bg-[var(--bg-header)]"
            onClick={async () => {
              await dispatch(openPrivateChat(u.id));
              dispatch(setShowNewChat(false));
            }}
          >
            <Avatar src={u.avatarUrl} name={u.fullName} online={u.isOnline} size="sm" />
            <div className="text-left">
              <div className="font-medium">{u.fullName}</div>
              <div className="text-xs text-[var(--text-secondary)]">@{u.username}</div>
            </div>
          </button>
        ))}
      </div>
    </Modal>
  );
}

export function NewGroupModal() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((s) => s.ui.showNewGroup);
  const [name, setName] = useState('');
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [selected, setSelected] = useState<string[]>([]);

  if (!open) return null;

  const search = async (value: string) => {
    setQ(value);
    if (!value.trim()) return;
    const { data } = await userApi.search(value);
    setUsers(data.data);
  };

  return (
    <Modal title="New group" onClose={() => dispatch(setShowNewGroup(false))}>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Group name"
        className="mb-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 outline-none"
      />
      <input
        value={q}
        onChange={(e) => void search(e.target.value)}
        placeholder="Add members"
        className="mb-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 outline-none"
      />
      <div className="mb-3 max-h-56 space-y-1 overflow-y-auto">
        {users.map((u) => {
          const checked = selected.includes(u.id);
          return (
            <label
              key={u.id}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-[var(--bg-header)]"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() =>
                  setSelected((prev) =>
                    checked ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                  )
                }
              />
              <Avatar src={u.avatarUrl} name={u.fullName} size="sm" />
              <span>{u.fullName}</span>
            </label>
          );
        })}
      </div>
      <button
        type="button"
        disabled={!name.trim() || selected.length === 0}
        className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-white disabled:opacity-50"
        onClick={async () => {
          await dispatch(createGroupChat({ name, memberIds: selected }));
          dispatch(setShowNewGroup(false));
          setName('');
          setSelected([]);
        }}
      >
        Create group
      </button>
    </Modal>
  );
}

export function ProfileModal() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((s) => s.ui.showProfile);
  const user = useAppSelector((s) => s.auth.user);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  if (!open || !user) return null;

  return (
    <Modal title="Profile" onClose={() => dispatch(setShowProfile(false))}>
      <div className="mb-4 flex flex-col items-center gap-3">
        <Avatar src={user.avatarUrl} name={user.fullName} size="lg" />
        <label className="cursor-pointer text-sm text-[var(--accent)]">
          Change photo
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const { data } = await userApi.uploadAvatar(file);
              dispatch(setUser(data.data));
            }}
          />
        </label>
      </div>

      <div className="space-y-3">
        <Field label="Full name" value={fullName} onChange={setFullName} />
        <Field label="Username" value={username} onChange={setUsername} />
        <Field label="Bio" value={bio} onChange={setBio} />
        <button
          type="button"
          className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-white"
          onClick={async () => {
            const { data } = await userApi.updateProfile({ fullName, username, bio });
            dispatch(setUser(data.data));
            setMessage('Profile updated');
          }}
        >
          Save profile
        </button>

        <div className="border-t border-[var(--border)] pt-3">
          <h3 className="mb-2 font-medium">Change password</h3>
          <Field
            label="Current password"
            value={currentPassword}
            onChange={setCurrentPassword}
            type="password"
          />
          <div className="h-2" />
          <Field
            label="New password"
            value={newPassword}
            onChange={setNewPassword}
            type="password"
          />
          <button
            type="button"
            className="mt-3 w-full rounded-lg border border-[var(--border)] px-4 py-2"
            onClick={async () => {
              await userApi.changePassword(currentPassword, newPassword);
              setCurrentPassword('');
              setNewPassword('');
              setMessage('Password changed');
            }}
          >
            Update password
          </button>
        </div>
        {message && <p className="text-sm text-[var(--accent)]">{message}</p>}
      </div>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="text-[var(--text-secondary)]">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 outline-none"
      />
    </label>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-[var(--bg-sidebar)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-1 hover:bg-[var(--border)]">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}
