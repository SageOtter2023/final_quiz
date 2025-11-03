import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./db/config";

// Import routes
import authRoutes from "./routes/auth";
import userRoutes from "./routes/users";
import quizRoutes from "./routes/quizzes";
import feedbackRoutes from "./routes/feedback";

export function createServer() {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Request logging middleware
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
  });

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "OK", 
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development'
    });
  });

  // API Routes
  app.use("/api/auth", authRoutes);
  app.use("/api/user", userRoutes);
  app.use("/api/quizzes", quizRoutes);
  app.use("/api/feedback", feedbackRoutes);

  // Legacy demo endpoint
  app.get("/api/demo", (req, res) => {
    res.json({ message: "API is working!" });
  });

  // 404 handler for API routes
  app.use("/api/*", (req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });

  // Global error handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Server error:', err);
    res.status(500).json({ 
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  });

  return app;
}

// Initialize database connection when server starts
async function initializeServer() {
  try {
    await connectDB();
    console.log('✅ Database connection established');
  } catch (error) {
    console.error('❌ Failed to connect to database:', error);
    process.exit(1);
  }
}

// Call initialization
initializeServer();