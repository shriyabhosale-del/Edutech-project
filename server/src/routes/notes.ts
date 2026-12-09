import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const notesRouter = Router();

notesRouter.use(requireAuth, requireRole('student'));

notesRouter.get('/', async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('notes')
      .select('*')
      .eq('student_id', req.user!.id)
      .order('updated_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to load notes: ${error.message}`);
    }

    res.json({ notes: data || [] });
  } catch (err) {
    next(err);
  }
});

notesRouter.post('/', async (req, res, next) => {
  try {
    const { title, content, subjectTag } = req.body as {
      title?: string;
      content?: string;
      subjectTag?: string | null;
    };

    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('notes')
      .insert({
        student_id: req.user!.id,
        title: (title || 'Untitled Note').trim() || 'Untitled Note',
        content: typeof content === 'string' ? content : '',
        subject_tag: subjectTag || null,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(`Failed to create note: ${error?.message}`);
    }

    res.status(201).json({ note: data });
  } catch (err) {
    next(err);
  }
});

notesRouter.put('/:noteId', async (req, res, next) => {
  try {
    const noteId = String(req.params.noteId);
    const { title, content, subjectTag } = req.body as {
      title?: string;
      content?: string;
      subjectTag?: string | null;
    };

    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('notes')
      .update({
        ...(title !== undefined ? { title: title.trim() || 'Untitled Note' } : {}),
        ...(content !== undefined ? { content } : {}),
        ...(subjectTag !== undefined ? { subject_tag: subjectTag } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq('id', noteId)
      .eq('student_id', req.user!.id)
      .select('*')
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to update note: ${error.message}`);
    }
    if (!data) {
      res.status(404).json({ error: 'Note not found or access denied.' });
      return;
    }

    res.json({ note: data });
  } catch (err) {
    next(err);
  }
});

notesRouter.delete('/:noteId', async (req, res, next) => {
  try {
    const noteId = String(req.params.noteId);
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('notes')
      .delete()
      .eq('id', noteId)
      .eq('student_id', req.user!.id)
      .select('id')
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to delete note: ${error.message}`);
    }
    if (!data) {
      res.status(404).json({ error: 'Note not found or access denied.' });
      return;
    }

    res.json({ deletedId: data.id });
  } catch (err) {
    next(err);
  }
});
