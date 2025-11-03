import { ObjectId } from 'mongodb';
import { connectDB, disconnectDB, COLLECTIONS } from './config';
import { seedUsers, seedQuizzes, questionTemplates } from './seedData';
import type { Question } from './models';

async function createIndexes(db: any) {
  console.log('📊 Creating indexes...');

  // Users indexes
  await db.collection(COLLECTIONS.USERS).createIndex({ email: 1 }, { unique: true });
  await db.collection(COLLECTIONS.USERS).createIndex({ createdAt: -1 });
  await db.collection(COLLECTIONS.USERS).createIndex({ role: 1 });
  console.log('✅ Users indexes created');

  // Quizzes indexes
  await db.collection(COLLECTIONS.QUIZZES).createIndex({ slug: 1 }, { unique: true });
  await db.collection(COLLECTIONS.QUIZZES).createIndex({ category: 1, difficulty: 1 });
  await db.collection(COLLECTIONS.QUIZZES).createIndex({ isActive: 1 });
  await db.collection(COLLECTIONS.QUIZZES).createIndex({ createdAt: -1 });
  console.log('✅ Quizzes indexes created');

  // Questions indexes
  await db.collection(COLLECTIONS.QUESTIONS).createIndex({ quizId: 1, orderIndex: 1 });
  await db.collection(COLLECTIONS.QUESTIONS).createIndex({ difficulty: 1 });
  await db.collection(COLLECTIONS.QUESTIONS).createIndex({ tags: 1 });
  console.log('✅ Questions indexes created');

  // Quiz Attempts indexes
  await db.collection(COLLECTIONS.QUIZ_ATTEMPTS).createIndex({ userId: 1, completedAt: -1 });
  await db.collection(COLLECTIONS.QUIZ_ATTEMPTS).createIndex({ quizId: 1, completedAt: -1 });
  await db.collection(COLLECTIONS.QUIZ_ATTEMPTS).createIndex({ status: 1 });
  console.log('✅ Quiz Attempts indexes created');

  // User Sessions indexes
  await db.collection(COLLECTIONS.USER_SESSIONS).createIndex({ token: 1 }, { unique: true });
  await db.collection(COLLECTIONS.USER_SESSIONS).createIndex({ userId: 1, isActive: 1 });
  await db.collection(COLLECTIONS.USER_SESSIONS).createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
  );
  console.log('✅ User Sessions indexes created');

  // Activity Logs indexes
  await db.collection(COLLECTIONS.USER_ACTIVITY_LOGS).createIndex({ userId: 1, timestamp: -1 });
  await db.collection(COLLECTIONS.USER_ACTIVITY_LOGS).createIndex({ activityType: 1, timestamp: -1 });
  console.log('✅ Activity Logs indexes created');

  // Feedback indexes
  await db.collection(COLLECTIONS.FEEDBACK).createIndex({ userId: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.FEEDBACK).createIndex({ status: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.FEEDBACK).createIndex({ category: 1 });
  console.log('✅ Feedback indexes created');
}

async function seedDatabase() {
  try {
    console.log('🌱 Starting database seeding...\n');

    const db = await connectDB();

    // Clear existing data
    console.log('🗑️  Clearing existing data...');
    const collections = [
      COLLECTIONS.USERS,
      COLLECTIONS.QUIZZES,
      COLLECTIONS.QUESTIONS,
      COLLECTIONS.QUIZ_ATTEMPTS,
      COLLECTIONS.USER_SESSIONS,
      COLLECTIONS.USER_ACTIVITY_LOGS,
      COLLECTIONS.FEEDBACK,
    ];

    for (const collection of collections) {
      await db.collection(collection).deleteMany({});
    }
    console.log('✅ Existing data cleared\n');

    // Seed Users
    console.log('👥 Seeding users...');
    const usersResult = await db.collection(COLLECTIONS.USERS).insertMany(seedUsers);
    const userIds = Object.values(usersResult.insertedIds);
    console.log(`✅ Inserted ${userIds.length} users\n`);

    // Seed Quizzes
    console.log('📚 Seeding quizzes...');
    const quizzesResult = await db.collection(COLLECTIONS.QUIZZES).insertMany(seedQuizzes);
    const quizIds = Object.values(quizzesResult.insertedIds);
    console.log(`✅ Inserted ${quizIds.length} quizzes\n`);

    // Get quiz IDs by slug for reference
    const quizzes = await db.collection(COLLECTIONS.QUIZZES).find({}).toArray();
    const quizIdMap = new Map(quizzes.map((q: any) => [q.slug, q._id]));

    // Seed Questions
    console.log('❓ Seeding questions...');
    let totalQuestions = 0;

    for (const [slug, questions] of Object.entries(questionTemplates)) {
      const quizId = quizIdMap.get(slug);
      if (!quizId) continue;

      const questionsToInsert: Omit<Question, '_id'>[] = questions.map((q) => ({
        ...q,
        quizId,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      await db.collection(COLLECTIONS.QUESTIONS).insertMany(questionsToInsert);
      totalQuestions += questionsToInsert.length;
    }
    console.log(`✅ Inserted ${totalQuestions} questions\n`);

    // Seed sample quiz attempts
    console.log('📝 Seeding quiz attempts...');
    const sampleAttempts = [
      {
        userId: userIds[0],
        quizId: quizIdMap.get('web-development-basics'),
        quizTitle: 'Web Development Basics',
        startedAt: new Date('2024-01-20T14:00:00.000Z'),
        completedAt: new Date('2024-01-20T14:15:00.000Z'),
        status: 'completed',
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        timeTaken: 15,
        answers: [],
        isPassed: true,
        certificateIssued: false,
        metadata: {
          browser: 'Chrome',
          device: 'Desktop',
          ipAddress: '192.168.1.1',
        },
      },
      {
        userId: userIds[1],
        quizId: quizIdMap.get('ai-machine-learning'),
        quizTitle: 'AI & Machine Learning',
        startedAt: new Date('2024-01-19T10:00:00.000Z'),
        completedAt: new Date('2024-01-19T10:28:00.000Z'),
        status: 'completed',
        score: 18,
        totalQuestions: 20,
        accuracy: 90,
        timeTaken: 28,
        answers: [],
        isPassed: true,
        certificateIssued: true,
        metadata: {
          browser: 'Firefox',
          device: 'Desktop',
          ipAddress: '192.168.1.2',
        },
      },
    ];

    await db.collection(COLLECTIONS.QUIZ_ATTEMPTS).insertMany(sampleAttempts);
    console.log(`✅ Inserted ${sampleAttempts.length} quiz attempts\n`);

    // Seed sample feedback
    console.log('💬 Seeding feedback...');
    const sampleFeedback = [
      {
        userId: userIds[0],
        name: 'John Doe',
        email: 'john@example.com',
        rating: 5,
        category: 'feature',
        message: 'It would be great to have a mobile app version!',
        status: 'pending',
        createdAt: new Date('2024-01-20T16:00:00.000Z'),
        respondedAt: null,
        response: null,
        metadata: {
          browser: 'Chrome',
          device: 'Desktop',
        },
      },
      {
        userId: userIds[1],
        name: 'Jane Smith',
        email: 'jane@example.com',
        rating: 5,
        category: 'suggestion',
        message: 'Love the quiz platform! Could you add a study mode?',
        status: 'reviewed',
        createdAt: new Date('2024-01-19T14:30:00.000Z'),
        respondedAt: new Date('2024-01-20T09:00:00.000Z'),
        response: "Thank you for the suggestion! We're working on adding a practice mode.",
        metadata: {
          browser: 'Firefox',
          device: 'Desktop',
        },
      },
    ];

    await db.collection(COLLECTIONS.FEEDBACK).insertMany(sampleFeedback);
    console.log(`✅ Inserted ${sampleFeedback.length} feedback entries\n`);

    // Create indexes
    await createIndexes(db);

    // Summary
    console.log('\n🎉 Database seeding completed successfully!\n');
    console.log('📊 Summary:');
    console.log(`   - Users: ${userIds.length}`);
    console.log(`   - Quizzes: ${quizIds.length}`);
    console.log(`   - Questions: ${totalQuestions}`);
    console.log(`   - Quiz Attempts: ${sampleAttempts.length}`);
    console.log(`   - Feedback: ${sampleFeedback.length}`);
    console.log('\n✅ All indexes created successfully');

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await disconnectDB();
  }
}

// Run the seed script
if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('\n✨ Seed script completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Seed script failed:', error);
      process.exit(1);
    });
}

export { seedDatabase };