import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Plus, Save, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { NoteRecord } from '../../types';

export function NotebooksView() {
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subjectTag, setSubjectTag] = useState<string>('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectNote = (note: NoteRecord) => {
    setSelectedId(note.id);
    setTitle(note.title);
    setSubjectTag(note.subject_tag || '');
    setContent(note.content);
    setStatusMsg(null);
  };

  const loadNotes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ notes: NoteRecord[] }>('/notes');
      setNotes(res.notes);
      if (res.notes.length > 0) {
        selectNote(res.notes[0]);
      } else {
        setSelectedId(null);
        setTitle('');
        setSubjectTag('');
        setContent('');
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notebooks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleNewNote = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ note: NoteRecord }>('/notes', {
        method: 'POST',
        body: JSON.stringify({
          title: 'New Study Note',
          content: '',
          subjectTag: null,
        }),
      });
      setNotes((prev) => [res.note, ...prev]);
      selectNote(res.note);
      setStatusMsg('Created new note.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create note.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      if (!selectedId) {
        const res = await apiRequest<{ note: NoteRecord }>('/notes', {
          method: 'POST',
          body: JSON.stringify({
            title: title || 'Untitled Note',
            content,
            subjectTag: subjectTag || null,
          }),
        });
        setNotes((prev) => [res.note, ...prev]);
        selectNote(res.note);
      } else {
        const res = await apiRequest<{ note: NoteRecord }>(`/notes/${selectedId}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: title || 'Untitled Note',
            content,
            subjectTag: subjectTag || null,
          }),
        });
        setNotes((prev) =>
          prev.map((n) => (n.id === res.note.id ? res.note : n))
        );
      }
      setStatusMsg('Saved to Supabase.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    setError(null);
    try {
      await apiRequest(`/notes/${noteId}`, { method: 'DELETE' });
      const remaining = notes.filter((n) => n.id !== noteId);
      setNotes(remaining);
      if (selectedId === noteId) {
        if (remaining.length > 0) {
          selectNote(remaining[0]);
        } else {
          setSelectedId(null);
          setTitle('');
          setSubjectTag('');
          setContent('');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete note.');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left Note List */}
      <div className="rounded-2xl border border-rose-200/80 bg-white shadow-sm lg:col-span-4">
        <div className="flex items-center justify-between border-b border-rose-100 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-purple-700" />
            <h3 className="text-sm font-bold text-[#1F1629]">My Notebooks</h3>
          </div>
          <button
            type="button"
            onClick={handleNewNote}
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-purple-700 to-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Note</span>
          </button>
        </div>

        <div className="max-h-[520px] divide-y divide-rose-100/70 overflow-y-auto">
          {loading ? (
            <p className="p-5 text-sm text-[#6B5A6E]">Loading saved notes...</p>
          ) : notes.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#6B5A6E]">
              No notes yet. Click <strong>New Note</strong> or start typing on the right.
            </div>
          ) : (
            notes.map((n) => {
              const active = n.id === selectedId;
              return (
                <div
                  key={n.id}
                  onClick={() => selectNote(n)}
                  className={`group flex items-start justify-between gap-2 px-4 py-3.5 transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-purple-50 to-orange-50/40 border-l-4 border-l-purple-700'
                      : 'hover:bg-[#FDF7FA]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#1F1629]">{n.title}</p>
                    <p className="mt-0.5 truncate text-xs text-[#6B5A6E]">
                      {n.content || 'Empty note...'}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      {n.subject_tag && (
                        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                          {n.subject_tag}
                        </span>
                      )}
                      <span className="text-[11px] text-[#8E7A93]">
                        {new Date(n.updated_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(n.id);
                    }}
                    title="Delete note"
                    className="rounded-lg p-1.5 text-[#9B87A0] opacity-70 hover:bg-rose-100 hover:text-rose-700 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Notepad Editor */}
      <div className="flex flex-col rounded-2xl border border-rose-200/80 bg-white p-5 shadow-sm lg:col-span-8">
        {error && (
          <div className="mb-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100 pb-4">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title..."
            className="flex-1 min-w-[200px] text-lg font-extrabold text-[#1F1629] placeholder-[#9B87A0] focus:outline-none"
          />
          <div className="flex items-center gap-2.5">
            <select
              value={subjectTag}
              onChange={(e) => setSubjectTag(e.target.value)}
              className="rounded-xl border border-rose-200 bg-[#FDF9FB] px-3 py-2 text-xs font-semibold text-[#1F1629] focus:border-purple-600 focus:outline-none"
            >
              <option value="">General Note</option>
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
              <option value="Mathematics">Mathematics</option>
            </select>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-700 via-rose-600 to-orange-500 px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Note'}</span>
            </button>
          </div>
        </div>

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write formulas, key definitions, or review takeaways from your wrong-answer reviews..."
          className="mt-4 min-h-[420px] w-full flex-1 resize-none rounded-xl border border-rose-100 bg-[#FEFAFC] p-4 text-sm leading-relaxed text-[#1F1629] placeholder-[#9B87A0] focus:border-purple-500 focus:outline-none"
        />

        <div className="mt-3 flex items-center justify-between text-xs text-[#6B5A6E]">
          <span>Persisted securely in your personal Supabase notebook</span>
          {statusMsg && (
            <span className="font-semibold text-purple-700">{statusMsg}</span>
          )}
        </div>
      </div>
    </div>
  );
}
