import { Router, Request, Response } from 'express';
import { getDB, COLLECTIONS } from '../db/config';
import { hashPassword, comparePassword, generateToken } from '../utils/auth';
import { validate, commonValidations } from '../utils/validation';
import * as rateLimiterModule from '../utils/rateLimiter';
const rateLimiters = (rateLimiterModule as any).rateLimiters ?? (rateLimiterModule as any).default;
import { User } from '../db/models';

const router = Router();

// POST /api/auth/signup - Register new user
router.post(
  '/signup',
  rateLimiters.auth,
  validate([
    commonValidations.name,
    commonValidations.email,
    commonValidations.password,
  ]),
  async (req: Request, res: Response) => {
    try {
      const { name, email, password } = req.body;
      const db = getDB();

      // Check if user already exists
      const existingUser = await db
        .collection(COLLECTIONS.USERS)
        .findOne({ email: email.toLowerCase() });

      if (existingUser) {
        return res.status(400).json({ error: 'Email already registered' });
      }

      // Hash password
      const hashedPassword = await hashPassword(password);

      // Create new user
      const newUser: Omit<User, '_id'> = {
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        avatar: '👤',
        bio: '',
        role: 'student',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastLogin: new Date(),
        stats: {
          totalAttempts: 0,
          avgScore: 0,
          bestScore: 0,
          topicsPracticed: 0,
          totalTimeSpent: 0,
        },
        preferences: {
          theme: 'dark',
          notifications: true,
          emailUpdates: false,
        },
      };

      const result = await db.collection(COLLECTIONS.USERS).insertOne(newUser);

      // Generate token
      const token = generateToken({
        userId: result.insertedId.toString(),
        email: newUser.email,
        role: newUser.role,
      });

      // Log activity
      await db.collection(COLLECTIONS.USER_ACTIVITY_LOGS).insertOne({
        userId: result.insertedId,
        activityType: 'user_registered',
        activityDetails: { email: newUser.email },
        timestamp: new Date(),
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'] || 'unknown',
      });

      res.status(201).json({
        token,
        user: {
          id: result.insertedId.toString(),
          name: newUser.name,
          email: newUser.email,
          avatar: newUser.avatar,
          role: newUser.role,
        },
      });
    } catch (error) {
      console.error('Signup error:', error);
      res.status(500).json({ error: 'Registration failed' });
    }
  }
);

// POST /api/auth/login - Login user
router.post(
  '/login',
  rateLimiters.auth,
  validate([commonValidations.email, commonValidations.password]),
  async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      const db = getDB();

      // Find user
      const user = await db
        .collection(COLLECTIONS.USERS)
        .findOne({ email: email.toLowerCase() });

      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Check password
      const isValidPassword = await comparePassword(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Check if user is active
      if (!user.isActive) {
        return res.status(403).json({ error: 'Account is deactivated' });
      }

      // Update last login
      await db.collection(COLLECTIONS.USERS).updateOne(
        { _id: user._id },
        { $set: { lastLogin: new Date() } }
      );

      // Generate token
      const token = generateToken({
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
      });

      // Create session
      await db.collection(COLLECTIONS.USER_SESSIONS).insertOne({
        userId: user._id,
        token,
        isActive: true,
        loginAt: new Date(),
        lastActivity: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'] || 'unknown',
        device: {
          type: 'Desktop', // TODO: Parse user agent
          os: 'Unknown',
          browser: 'Unknown',
        },
      });

      // Log activity
      await db.collection(COLLECTIONS.USER_ACTIVITY_LOGS).insertOne({
        userId: user._id,
        activityType: 'user_login',
        activityDetails: { email: user.email },
        timestamp: new Date(),
        ipAddress: req.ip || 'unknown',
        userAgent: req.headers['user-agent'] || 'unknown',
      });

      res.json({
        token,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          role: user.role,
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  }
);

// POST /api/auth/logout - Logout user
router.post('/logout', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const db = getDB();
      
      // Deactivate session
      await db.collection(COLLECTIONS.USER_SESSIONS).updateOne(
        { token },
        { $set: { isActive: false } }
      );
    }

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

export default router;