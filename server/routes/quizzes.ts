import { Router, Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { getDB, COLLECTIONS } from '../db/config';
import { authenticateToken, AuthRequest, extractUserId } from '../utils/auth';

const router = Router();

// GET /api/quizzes - Get all active quizzes
router.get('/', async (req: Request, res: Response) => {
  try {
    const { category, difficulty, search } = req.query;
    const db = getDB();

    const filter: any = { isActive: true };

    if (category) {
      filter.category = category;
    }

    if (difficulty) {
      filter.difficulty = difficulty;
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    const quizzes = await db
      .collection(COLLECTIONS.QUIZZES)
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray();

    res.json(quizzes);
  } catch (error) {
    console.error('Get quizzes error:', error);
    res.status(500).json({ error: 'Failed to fetch quizzes' });
  }
});

// GET /api/quizzes/:id - Get quiz by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDB();

    const quiz = await db
      .collection(COLLECTIONS.QUIZZES)
      .findOne({ _id: new ObjectId(id) });

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    res.json(quiz);
  } catch (error) {
    console.error('Get quiz error:', error);
    res.status(500).json({ error: 'Failed to fetch quiz' });
  }
});

// GET /api/quizzes/slug/:slug - Get quiz by slug
router.get('/slug/:slug', async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const db = getDB();

    const quiz = await db
      .collection(COLLECTIONS.QUIZZES)
      .findOne({ slug });

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    res.json(quiz);
  } catch (error) {
    console.error('Get quiz by slug error:', error);
    res.status(500).json({ error: 'Failed to fetch quiz' });
  }
});

// GET /api/quizzes/:id/questions - Get questions for a quiz
router.get('/:id/questions', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDB();

    // Verify quiz exists
    const quiz = await db
      .collection(COLLECTIONS.QUIZZES)
      .findOne({ _id: new ObjectId(id) });

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    // Get questions (exclude correct answers for security)
    const questions = await db
      .collection(COLLECTIONS.QUESTIONS)
      .find({ quizId: new ObjectId(id) })
      .sort({ orderIndex: 1 })
      .project({
        questionText: 1,
        questionType: 1,
        options: 1,
        difficulty: 1,
        points: 1,
        orderIndex: 1,
      })
      .toArray();

    res.json(questions);
  } catch (error) {
    console.error('Get questions error:', error);
    res.status(500).json({ error: 'Failed to fetch questions' });
  }
});

// POST /api/quizzes/:id/start - Start a quiz attempt
router.post('/:id/start', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = extractUserId(req);
    const db = getDB();

    // Verify quiz exists
    const quiz = await db
      .collection(COLLECTIONS.QUIZZES)
      .findOne({ _id: new ObjectId(id) });

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    // Create quiz attempt
    const attempt = {
      userId,
      quizId: new ObjectId(id),
      quizTitle: quiz.title,
      startedAt: new Date(),
      status: 'in-progress',
      score: 0,
      totalQuestions: quiz.totalQuestions,
      accuracy: 0,
      timeTaken: 0,
      answers: [],
      isPassed: false,
      certificateIssued: false,
      metadata: {
        browser: req.headers['user-agent'] || 'Unknown',
        device: 'Desktop', // TODO: Parse user agent
        ipAddress: req.ip || 'unknown',
      },
    };

    const result = await db.collection(COLLECTIONS.QUIZ_ATTEMPTS).insertOne(attempt);

    // Log activity
    await db.collection(COLLECTIONS.USER_ACTIVITY_LOGS).insertOne({
      userId,
      activityType: 'quiz_started',
      activityDetails: { quizId: id, quizTitle: quiz.title },
      timestamp: new Date(),
      ipAddress: req.ip || 'unknown',
      userAgent: req.headers['user-agent'] || 'unknown',
    });

    res.json({
      attemptId: result.insertedId.toString(),
      quiz: {
        id: quiz._id.toString(),
        title: quiz.title,
        totalQuestions: quiz.totalQuestions,
        timeLimit: quiz.timeLimit,
      },
    });
  } catch (error) {
    console.error('Start quiz error:', error);
    res.status(500).json({ error: 'Failed to start quiz' });
  }
});

// POST /api/quizzes/:id/submit - Submit quiz answers
router.post('/:id/submit', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { attemptId, answers, timeTaken } = req.body;
    const userId = extractUserId(req);
    const db = getDB();

    // Verify attempt exists and belongs to user
    const attempt = await db
      .collection(COLLECTIONS.QUIZ_ATTEMPTS)
      .findOne({ _id: new ObjectId(attemptId), userId });

    if (!attempt) {
      return res.status(404).json({ error: 'Quiz attempt not found' });
    }

    // Get all questions with correct answers
    const questions = await db
      .collection(COLLECTIONS.QUESTIONS)
      .find({ quizId: new ObjectId(id) })
      .toArray();

    // Calculate score
    let correctAnswers = 0;
    const processedAnswers = answers.map((answer: any) => {
      const question = questions.find(
        (q) => q._id.toString() === answer.questionId
      );
      const isCorrect = question && question.correctAnswer === answer.selectedAnswer;
      if (isCorrect) correctAnswers++;

      return {
        questionId: new ObjectId(answer.questionId),
        selectedAnswer: answer.selectedAnswer,
        isCorrect,
        timeSpent: answer.timeSpent || 0,
      };
    });

    const accuracy = Math.round((correctAnswers / questions.length) * 100);
    const quiz = await db
      .collection(COLLECTIONS.QUIZZES)
      .findOne({ _id: new ObjectId(id) });

    const isPassed = quiz && accuracy >= quiz.passingScore;

    // Update attempt
    await db.collection(COLLECTIONS.QUIZ_ATTEMPTS).updateOne(
      { _id: new ObjectId(attemptId) },
      {
        $set: {
          completedAt: new Date(),
          status: 'completed',
          score: correctAnswers,
          accuracy,
          timeTaken,
          answers: processedAnswers,
          isPassed,
        },
      }
    );

    // Update user stats
    const userAttempts = await db
      .collection(COLLECTIONS.QUIZ_ATTEMPTS)
      .find({ userId, status: 'completed' })
      .toArray();

    const totalAttempts = userAttempts.length;
    const avgScore =
      userAttempts.reduce((sum, a) => sum + a.accuracy, 0) / totalAttempts;
    const bestScore = Math.max(...userAttempts.map((a) => a.accuracy));

    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: userId },
      {
        $set: {
          'stats.totalAttempts': totalAttempts,
          'stats.avgScore': Math.round(avgScore),
          'stats.bestScore': bestScore,
        },
      }
    );

    // Update quiz stats
    await db.collection(COLLECTIONS.QUIZZES).updateOne(
      { _id: new ObjectId(id) },
      { $inc: { attemptCount: 1 } }
    );

    // Log activity
    await db.collection(COLLECTIONS.USER_ACTIVITY_LOGS).insertOne({
      userId,
      activityType: 'quiz_completed',
      activityDetails: {
        quizId: id,
        score: correctAnswers,
        accuracy,
        isPassed,
      },
      timestamp: new Date(),
      ipAddress: req.ip || 'unknown',
      userAgent: req.headers['user-agent'] || 'unknown',
    });

    res.json({
      score: correctAnswers,
      totalQuestions: questions.length,
      accuracy,
      isPassed,
      timeTaken,
      answers: processedAnswers,
    });
  } catch (error) {
    console.error('Submit quiz error:', error);
    res.status(500).json({ error: 'Failed to submit quiz' });
  }
});

// GET /api/quizzes/categories - Get all quiz categories
router.get('/meta/categories', async (req: Request, res: Response) => {
  try {
    const db = getDB();

    const categories = await db
      .collection(COLLECTIONS.QUIZZES)
      .distinct('category', { isActive: true });

    res.json(categories);
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

export default router;