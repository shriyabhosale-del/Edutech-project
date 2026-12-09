import type { NextFunction, Request, Response } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import type { UserRole } from '../types/domain.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  accessToken: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing or invalid Authorization header.' });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Empty access token.' });
      return;
    }

    const admin = getSupabaseAdmin();
    const { data: userData, error: userError } = await admin.auth.getUser(token);

    if (userError || !userData?.user) {
      res.status(401).json({ error: 'Invalid or expired Supabase session.' });
      return;
    }

    const authUser = userData.user;
    const email = (authUser.email || '').toLowerCase();
    const expectedRole: UserRole = email === 'admin@example.com' ? 'educator' : 'student';

    let { data: profile } = await admin
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('id', authUser.id)
      .maybeSingle();

    if (!profile) {
      const derivedName =
        (authUser.user_metadata?.full_name as string | undefined) ||
        (authUser.user_metadata?.name as string | undefined) ||
        email.split('@')[0] ||
        'Student';

      const { data: inserted, error: insertError } = await admin
        .from('profiles')
        .upsert(
          {
            id: authUser.id,
            email: authUser.email || '',
            full_name: derivedName,
            role: expectedRole,
          },
          { onConflict: 'id' }
        )
        .select('id, email, full_name, role')
        .single();

      if (insertError || !inserted) {
        res.status(500).json({ error: 'Failed to provision user profile.' });
        return;
      }
      profile = inserted;
    } else if (expectedRole === 'educator' && profile.role !== 'educator') {
      const { data: updated } = await admin
        .from('profiles')
        .update({ role: 'educator' })
        .eq('id', authUser.id)
        .select('id, email, full_name, role')
        .single();
      if (updated) profile = updated;
    }

    req.user = {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role as UserRole,
      accessToken: token,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(role: UserRole) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({
        error: `Access denied. This action requires the '${role}' persona.`,
      });
      return;
    }
    next();
  };
}
