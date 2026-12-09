import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';

export const messagesRouter = Router();

messagesRouter.use(requireAuth);

async function getPrimaryEducatorProfile() {
  const admin = getSupabaseAdmin();
  const { data: adminEmailProfile } = await admin
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('email', 'admin@example.com')
    .maybeSingle();

  if (adminEmailProfile) return adminEmailProfile;

  const { data: anyEducator } = await admin
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('role', 'educator')
    .limit(1)
    .maybeSingle();

  return anyEducator;
}

messagesRouter.get('/conversations', async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();

    if (req.user!.role === 'student') {
      const educator = await getPrimaryEducatorProfile();
      const { data: msgs, error } = await admin
        .from('messages')
        .select('id, content, message_type, created_at, sender_id, receiver_id, is_read')
        .eq('conversation_student_id', req.user!.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw new Error(error.message);

      const latest = msgs && msgs.length > 0 ? msgs[0] : null;
      const unreadCount = (msgs || []).filter(
        (m) => m.receiver_id === req.user!.id && !m.is_read
      ).length;

      res.json({
        conversations: [
          {
            studentId: req.user!.id,
            counterpartId: educator?.id || null,
            counterpartName: educator?.full_name || 'Course Educator',
            counterpartEmail: educator?.email || 'admin@example.com',
            lastMessage: latest?.content || 'No messages yet. Ask your educator a question anytime.',
            lastMessageType: latest?.message_type || 'custom_message',
            lastMessageAt: latest?.created_at || null,
            unreadCount,
          },
        ],
      });
      return;
    }

    // Educator: list conversations ordered by most recent message first
    const { data: allMessages, error } = await admin
      .from('messages')
      .select('conversation_student_id, content, message_type, created_at, receiver_id, is_read')
      .order('created_at', { ascending: false })
      .limit(1000);

    if (error) throw new Error(error.message);

    const latestByStudent = new Map<
      string,
      {
        lastMessage: string;
        lastMessageType: string;
        lastMessageAt: string;
        unreadCount: number;
      }
    >();

    for (const m of allMessages || []) {
      const existing = latestByStudent.get(m.conversation_student_id);
      const isUnreadForEducator = m.receiver_id === req.user!.id && !m.is_read;
      if (!existing) {
        latestByStudent.set(m.conversation_student_id, {
          lastMessage: m.content,
          lastMessageType: m.message_type,
          lastMessageAt: m.created_at,
          unreadCount: isUnreadForEducator ? 1 : 0,
        });
      } else if (isUnreadForEducator) {
        existing.unreadCount += 1;
      }
    }

    const studentIds = Array.from(latestByStudent.keys());
    if (studentIds.length === 0) {
      res.json({ conversations: [] });
      return;
    }

    const { data: studentProfiles, error: profError } = await admin
      .from('profiles')
      .select('id, full_name, email, engagement_status')
      .in('id', studentIds);

    if (profError) throw new Error(profError.message);

    const profileMap = new Map((studentProfiles || []).map((p) => [p.id, p]));

    const conversations = studentIds
      .map((studentId) => {
        const meta = latestByStudent.get(studentId)!;
        const prof = profileMap.get(studentId);
        return {
          studentId,
          counterpartId: studentId,
          counterpartName: prof?.full_name || 'Student',
          counterpartEmail: prof?.email || '',
          engagementStatus: prof?.engagement_status || 'Insufficient Data',
          lastMessage: meta.lastMessage,
          lastMessageType: meta.lastMessageType,
          lastMessageAt: meta.lastMessageAt,
          unreadCount: meta.unreadCount,
        };
      })
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());

    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

messagesRouter.get('/thread/:studentId', async (req, res, next) => {
  try {
    const studentId = String(req.params.studentId);
    if (req.user!.role === 'student' && studentId !== req.user!.id) {
      res.status(403).json({ error: 'Students may only access their own conversation.' });
      return;
    }

    const admin = getSupabaseAdmin();
    const { data: messages, error } = await admin
      .from('messages')
      .select('*')
      .eq('conversation_student_id', studentId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);

    // Mark unread messages directed to the current viewer as read
    await admin
      .from('messages')
      .update({ is_read: true })
      .eq('conversation_student_id', studentId)
      .eq('receiver_id', req.user!.id)
      .eq('is_read', false);

    res.json({ messages: messages || [] });
  } catch (err) {
    next(err);
  }
});

messagesRouter.post('/send', async (req, res, next) => {
  try {
    const { studentId, content } = req.body as {
      studentId?: string;
      content?: string;
    };

    const trimmed = (content || '').trim();
    if (!trimmed) {
      res.status(400).json({ error: 'Message content cannot be empty.' });
      return;
    }

    const admin = getSupabaseAdmin();

    if (req.user!.role === 'student') {
      const educator = await getPrimaryEducatorProfile();
      if (!educator) {
        res.status(400).json({ error: 'No educator account found to receive messages.' });
        return;
      }

      const { data: inserted, error } = await admin
        .from('messages')
        .insert({
          conversation_student_id: req.user!.id,
          sender_id: req.user!.id,
          receiver_id: educator.id,
          message_type: 'custom_message',
          content: trimmed,
          metadata: { senderRole: 'student', senderName: req.user!.fullName },
        })
        .select('*')
        .single();

      if (error || !inserted) throw new Error(error?.message || 'Failed to send message.');
      res.status(201).json({ message: inserted });
      return;
    }

    // Educator sending custom message
    if (!studentId) {
      res.status(400).json({ error: 'studentId is required for educator messages.' });
      return;
    }

    const { data: targetStudent } = await admin
      .from('profiles')
      .select('id, role')
      .eq('id', studentId)
      .eq('role', 'student')
      .maybeSingle();

    if (!targetStudent) {
      res.status(404).json({ error: 'Target student not found.' });
      return;
    }

    const { data: inserted, error } = await admin
      .from('messages')
      .insert({
        conversation_student_id: studentId,
        sender_id: req.user!.id,
        receiver_id: studentId,
        message_type: 'custom_message',
        content: trimmed,
        metadata: { senderRole: 'educator', senderName: req.user!.fullName },
      })
      .select('*')
      .single();

    if (error || !inserted) throw new Error(error?.message || 'Failed to send message.');
    res.status(201).json({ message: inserted });
  } catch (err) {
    next(err);
  }
});
