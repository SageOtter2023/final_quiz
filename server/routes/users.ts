import { Router, Response } from 'express';
import { ObjectId } from 'mongodb';
import { getDB, COLLECTIONS } from '../db/config';
import { authenticateToken, AuthRequest, extractUserId } from '../utils/auth';
import { validate } from '../utils/validation';

const router = Router();

// GET /api/user/me - Get current user profile
router.get('/me', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const userId = extractUserId(req);
    const db = getDB();

    const user = await db
      .collection(COLLECTIONS.USERS)
      .findOne(
        { _id: userId },
        { projection: { password: 0 } } // Exclude password
      );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// PUT /api/user/me - Update current user profile
router.put(
  '/me',
  authenticateToken,
  validate([
    {
      field: 'name',
      type: 'string',
      minLength: 2,
      maxLength: 64,
    },
    {
      field: 'bio',
      type: 'string',
      maxLength: 150,
      required: false,
    },
    {
      field: 'avatar',
      type: 'string',
      maxLength: 10,
      required: false,
    },
  ]),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = extractUserId(req);
      const { name, bio, avatar } = req.body;
      const db = getDB();

      const updateData: any = {
        updatedAt: new Date(),
      };

      if (name) updateData.name = name;
      if (bio !== undefined) updateData.bio = bio;
      if (avatar) updateData.avatar = avatar;

      const result = await db
        .collection(COLLECTIONS.USERS)
        .updateOne({ _id: userId }, { $set: updateData });

      if (result.matchedCount === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Log activity
      await db.collection(COLLECTIONS.USER_ACTIVITY_LOGS).insertOne({
        userId,
        activityType: 'profile_updated',
        activityDetails: { fields: Object.keys(updateData) },
        timestamp: new Date(),
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'] || 'unknown',
      });

      res.json({ message: 'Profile updated successfully' });
    } catch (error) {
      console.error('Update user error:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  }
);

// GET /api/users/:userId/attempts - Get user's quiz attempts
router.get(
  '/:userId/attempts',
  authenticateToken,
  async (req: AuthRequest, res: Response) => {
    try {
      const { userId } = req.params;
      const currentUserId = extractUserId(req);
      const db = getDB();

      // Users can only see their own attempts (unless admin)
      if (userId !== currentUserId.toString() && req.user?.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied' });
      }

      const attempts = await db
        .collection(COLLECTIONS.QUIZ_ATTEMPTS)
        .find({ userId: new ObjectId(userId) })
        .sort({ completedAt: -1 })
        .limit(50)
        .toArray();

      res.json(attempts);
    } catch (error) {
      console.error('Get attempts error:', error);
      res.status(500).json({ error: 'Failed to fetch attempts' });
    }
  }
);

// GET /api/user/stats - Get user statistics
router.get('/stats', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const userId = extractUserId(req);
    const db = getDB();

    // Get user with stats
    const user = await db
      .collection(COLLECTIONS.USERS)
      .findOne({ _id: userId }, { projection: { stats: 1 } });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get recent attempts
    const recentAttempts = await db
      .collection(COLLECTIONS.QUIZ_ATTEMPTS)
      .find({ userId, status: 'completed' })
      .sort({ completedAt: -1 })
      .limit(5)
      .toArray();

    res.json({
      stats: user.stats,
      recentAttempts,
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// PUT /api/user/preferences - Update user preferences
router.put(
  '/preferences',
  authenticateToken,
  validate([
    {
      field: 'theme',
      type: 'string',
      required: false,
      custom: (value) => ['light', 'dark'].includes(value),
      message: 'Theme must be either light or dark',
    },
    {
      field: 'notifications',
      type: 'boolean',
      required: false,
    },
    {
      field: 'emailUpdates',
      type: 'boolean',
      required: false,
    },
  ]),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = extractUserId(req);
      const { theme, notifications, emailUpdates } = req.body;
      const db = getDB();

      const updateData: any = {};
      if (theme) updateData['preferences.theme'] = theme;
      if (notifications !== undefined) updateData['preferences.notifications'] = notifications;
      if (emailUpdates !== undefined) updateData['preferences.emailUpdates'] = emailUpdates;

      await db
        .collection(COLLECTIONS.USERS)
        .updateOne({ _id: userId }, { $set: updateData });

      res.json({ message: 'Preferences updated successfully' });
    } catch (error) {
      console.error('Update preferences error:', error);
      res.status(500).json({ error: 'Failed to update preferences' });
    }
  }
);

export default router;