import { ObjectId } from 'mongodb';

// User Model
export interface User {
  _id?: ObjectId;
  name: string;
  email: string;
  password: string;
  avatar?: string;
  bio?: string;
  role: 'student' | 'admin' | 'instructor';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLogin?: Date;
  stats: {
    totalAttempts: number;
    avgScore: number;
    bestScore: number;
    topicsPracticed: number;
    totalTimeSpent: number;
  };
  preferences: {
    theme: 'light' | 'dark';
    notifications: boolean;
    emailUpdates: boolean;
  };
}

// Quiz Model
export interface Quiz {
  _id?: ObjectId;
  title: string;
  slug: string;
  description: string;
  category: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  icon: string;
  isActive: boolean;
  totalQuestions: number;
  timeLimit: number;
  passingScore: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  attemptCount: number;
  avgScore: number;
  metadata: {
    estimatedDuration: number;
    difficultyLevel: number;
    prerequisiteQuizzes: ObjectId[];
  };
}

// Question Model
export interface Question {
  _id?: ObjectId;
  quizId: ObjectId;
  questionText: string;
  questionType: 'multiple-choice' | 'true-false' | 'code';
  options: {
    id: string;
    text: string;
    isCorrect: boolean;
  }[];
  correctAnswer: string;
  explanation: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  points: number;
  tags: string[];
  orderIndex: number;
  createdAt: Date;
  updatedAt: Date;
}

// Quiz Attempt Model
export interface QuizAttempt {
  _id?: ObjectId;
  userId: ObjectId;
  quizId: ObjectId;
  quizTitle: string;
  startedAt: Date;
  completedAt?: Date;
  status: 'in-progress' | 'completed' | 'abandoned';
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeTaken: number;
  answers: {
    questionId: ObjectId;
    selectedAnswer: string;
    isCorrect: boolean;
    timeSpent: number;
  }[];
  isPassed: boolean;
  certificateIssued: boolean;
  metadata: {
    browser: string;
    device: string;
    ipAddress: string;
  };
}

// User Session Model
export interface UserSession {
  _id?: ObjectId;
  userId: ObjectId;
  token: string;
  isActive: boolean;
  loginAt: Date;
  lastActivity: Date;
  expiresAt: Date;
  ipAddress: string;
  userAgent: string;
  device: {
    type: string;
    os: string;
    browser: string;
  };
}

// Activity Log Model
export interface UserActivityLog {
  _id?: ObjectId;
  userId: ObjectId;
  activityType: string;
  activityDetails: any;
  timestamp: Date;
  ipAddress: string;
  userAgent: string;
  metadata?: any;
}

// Feedback Model
export interface Feedback {
  _id?: ObjectId;
  userId?: ObjectId;
  name: string;
  email: string;
  rating: number;
  category: 'bug' | 'feature' | 'suggestion' | 'other';
  message: string;
  status: 'pending' | 'reviewed' | 'resolved';
  createdAt: Date;
  respondedAt?: Date;
  response?: string;
  metadata: {
    browser: string;
    device: string;
  };
}