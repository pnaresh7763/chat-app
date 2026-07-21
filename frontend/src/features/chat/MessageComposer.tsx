import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Mic, Paperclip, SendHorizontal, Smile, X } from 'lucide-react';
import EmojiPicker, { type EmojiClickData } from 'emoji-picker-react';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { receiveMessage } from '@/features/chat/chatSlice';
import { setReplyToId } from '@/features/ui/uiSlice';
import { messageApi } from '@/services/chat.api';
import { socketService } from '@/services/socket';

interface MessageComposerProps {
  chatId: string;
}

export function MessageComposer({ chatId }: MessageComposerProps) {
  const dispatch = useAppDispatch();
  const replyToId = useAppSelector((s) => s.ui.replyToId);
  const messages = useAppSelector((s) => s.chat.messages[chatId] ?? []);
  const replyMessage = messages.find((m) => m.id === replyToId);

  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const typingTimeout = useRef<number | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const emitTyping = () => {
    socketService.typing(chatId);
    if (typingTimeout.current) window.clearTimeout(typingTimeout.current);
    typingTimeout.current = window.setTimeout(() => socketService.stopTyping(chatId), 1200);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  };

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      const voiceFile = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
      setFile(voiceFile);
      stream.getTracks().forEach((t) => t.stop());
    };
    mediaRecorderRef.current = recorder;
    recorder.start();
    setRecording(true);
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if ((!text.trim() && !file) || sending) return;

    setSending(true);
    setError(null);
    socketService.stopTyping(chatId);

    try {
      if (file) {
        const form = new FormData();
        form.append('chatId', chatId);
        form.append('file', file);
        if (text.trim()) form.append('content', text.trim());
        if (replyToId) form.append('replyToId', replyToId);
        if (file.type.startsWith('audio/') && file.name.startsWith('voice-')) {
          form.append('type', 'VOICE');
        }
        const { data } = await messageApi.send(form);
        dispatch(receiveMessage(data.data));
      } else {
        const { data } = await messageApi.send({
          chatId,
          content: text.trim(),
          type: 'TEXT',
          replyToId: replyToId || undefined,
        });
        dispatch(receiveMessage(data.data));
      }

      setText('');
      setFile(null);
      dispatch(setReplyToId(null));
      setShowEmoji(false);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message ?? 'Failed to send attachment');
      console.error('Failed to send message', err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="border-t border-[var(--border)] bg-[var(--bg-header)] px-3 py-2"
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      {replyMessage && (
        <div className="mb-2 flex items-center justify-between rounded-lg border-l-4 border-[var(--accent)] bg-[var(--bg-sidebar)] px-3 py-2 text-sm">
          <div className="min-w-0">
            <div className="font-medium text-[var(--accent)]">
              Replying to {replyMessage.sender.fullName}
            </div>
            <div className="truncate text-[var(--text-secondary)]">
              {replyMessage.content || replyMessage.type}
            </div>
          </div>
          <button type="button" onClick={() => dispatch(setReplyToId(null))}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="mb-2 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      {previewUrl && file && (
        <div className="mb-2 flex items-center gap-3 rounded-lg bg-[var(--bg-sidebar)] p-2">
          {file.type.startsWith('image/') ? (
            <img src={previewUrl} alt="preview" className="h-16 w-16 rounded object-cover" />
          ) : file.type.startsWith('video/') ? (
            <video src={previewUrl} className="h-16 w-24 rounded object-cover" />
          ) : file.type.startsWith('audio/') ? (
            <audio src={previewUrl} controls className="h-10 w-48" />
          ) : (
            <div className="text-sm">{file.name}</div>
          )}
          <button type="button" onClick={() => setFile(null)} className="ml-auto">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <form onSubmit={send} className="relative flex items-end gap-2">
        <button
          type="button"
          className="rounded-full p-2 text-[var(--text-secondary)] hover:bg-[var(--border)]"
          onClick={() => setShowEmoji((v) => !v)}
        >
          <Smile className="h-5 w-5" />
        </button>
        <button
          type="button"
          className="rounded-full p-2 text-[var(--text-secondary)] hover:bg-[var(--border)]"
          onClick={() => fileRef.current?.click()}
        >
          <Paperclip className="h-5 w-5" />
        </button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          accept="image/*,video/*,audio/*,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />

        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            emitTyping();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          rows={1}
          placeholder="Type a message"
          className="max-h-32 min-h-[44px] flex-1 resize-none rounded-lg bg-[var(--bg-input)] px-3 py-3 text-sm outline-none"
        />

        {text.trim() || file ? (
          <button
            type="submit"
            disabled={sending}
            className="rounded-full bg-[var(--accent)] p-3 text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            <SendHorizontal className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            className={`rounded-full p-3 text-white ${
              recording ? 'bg-[var(--danger)]' : 'bg-[var(--accent)]'
            }`}
          >
            <Mic className="h-5 w-5" />
          </button>
        )}

        {showEmoji && (
          <div className="absolute bottom-14 left-0 z-20">
            <EmojiPicker
              onEmojiClick={(emoji: EmojiClickData) => setText((t) => t + emoji.emoji)}
              height={350}
              width={300}
            />
          </div>
        )}
      </form>
    </div>
  );
}
