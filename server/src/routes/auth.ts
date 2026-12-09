import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const { data: profile, error } = await admin
      .from('profiles')
      .select('id, email, full_name, role, engagement_status, average_score, attempt_count, last_active_at, created_at')
      .eq('id', req.user!.id)
      .single();

    if (error || !profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    res.json({ user: profile });
  } catch (err) {
    next(err);
  }
});
