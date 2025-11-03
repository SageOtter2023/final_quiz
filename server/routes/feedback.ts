import { Router, Response } from 'express';
import { ObjectId } from 'mongodb';
import { getDB, COLLECTIONS } from '../db/config';
import { authenticateToken, AuthRequest, extractUserId, authorizeRole } from '../utils/auth';
import { validate } from '../utils/validation';

// resilient import: works whether rateLimiter.ts uses `export const rateLimiters = ...`
// or `export default rateLimiters;`
import * as rateLimiterModule from '../utils/rateLimiter';
const rateLimiters = (rateLimiterModule as any).rateLimiters ?? (rateLimiterModule as any).default ?? {};

const router = Router();

// POST /api/feedback - Submit feedback
router.post(
  '/',
  rateLimiters.feedback,
  validate([
    {
      field: 'name',
      required: true,
      type: 'string',
      minLength: 2,
      maxLength: 64,
    },
    {
      field: 'email',
      required: true,
      type: 'email',
    },
    {
      field: 'rating',
      required: true,
      type: 'number',
      min: 1,
      max: 5,
    },
    {
      field: 'category',
      required: true,
      type: 'string',
      custom: (value) => ['bug', 'feature', 'suggestion', 'other'].includes(value),
      message: 'Invalid category',
    },
    {
      field: 'message',
      required: true,
      type: 'string',
      minLength: 10,
      maxLength: 1000,
    },
  ]),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, email, rating, category, message } = req.body;
      const db = getDB();

      // Get userId if authenticated
      let userId = null;
      if (req.headers['authorization']) {
        try {
          userId = extractUserId(req);
        } catch (error) {
          // User not authenticated, continue without userId
        }
      }

      const feedback = {
        userId,
        name,
        email: email.toLowerCase(),
        rating,
        category,
        message,
        status: 'pending',
        createdAt: new Date(),
        respondedAt: null,
        response: null,
        metadata: {
          browser: req.headers['user-agent'] || 'Unknown',
          device: 'Desktop', // TODO: Parse user agent
        },
      };

      const result = await db.collection(COLLECTIONS.FEEDBACK).insertOne(feedback);

      // Log activity if user is authenticated
      if (userId) {
        await db.collection(COLLECTIONS.USER_ACTIVITY_LOGS).insertOne({
          userId,
          activityType: 'feedback_submitted',
          activityDetails: { category, rating },
          timestamp: new Date(),
          ipAddress: req.ip || 'unknown',
          userAgent: req.headers['user-agent'] || 'unknown',
        });
      }

      res.status(201).json({
        message: 'Feedback submitted successfully',
        feedbackId: result.insertedId.toString(),
      });
    } catch (error) {
      console.error('Submit feedback error:', error);
      res.status(500).json({ error: 'Failed to submit feedback' });
    }
  }
);

// GET /api/feedback - Get all feedback (Admin only)
router.get(
  '/',
  authenticateToken,
  authorizeRole('admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { status, category } = req.query;
      const db = getDB();

      const filter: any = {};
      if (status) filter.status = status;
      if (category) filter.category = category;

      const feedback = await db
        .collection(COLLECTIONS.FEEDBACK)
        .find(filter)
        .sort({ createdAt: -1 })
        .toArray();

      res.json(feedback);
    } catch (error) {
      console.error('Get feedback error:', error);
      res.status(500).json({ error: 'Failed to fetch feedback' });
    }
  }
);

// GET /api/feedback/my - Get current user's feedback
router.get('/my', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const userId = extractUserId(req);
    const db = getDB();

    const feedback = await db
      .collection(COLLECTIONS.FEEDBACK)
      .find({ userId })
      .sort({ createdAt: -1 })
      .toArray();

    res.json(feedback);
  } catch (error) {
    console.error('Get user feedback error:', error);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// PUT /api/feedback/:id - Update feedback status (Admin only)
router.put(
  '/:id',
  authenticateToken,
  authorizeRole('admin'),
  validate([
    {
      field: 'status',
      required: true,
      type: 'string',
      custom: (value) => ['pending', 'reviewed', 'resolved'].includes(value),
      message: 'Invalid status',
    },
    {
      field: 'response',
      type: 'string',
      maxLength: 500,
      required: false,
    },
  ]),
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const { status, response } = req.body;
      const db = getDB();

      const updateData: any = {
        status,
        updatedAt: new Date(),
      };

      if (response) {
        updateData.response = response;
        updateData.respondedAt = new Date();
      }

      const result = await db
        .collection(COLLECTIONS.FEEDBACK)
        .updateOne({ _id: new ObjectId(id) }, { $set: updateData });

      if (result.matchedCount === 0) {
        return res.status(404).json({ error: 'Feedback not found' });
      }

      res.json({ message: 'Feedback updated successfully' });
    } catch (error) {
      console.error('Update feedback error:', error);
      res.status(500).json({ error: 'Failed to update feedback' });
    }
  }
);

export default router;