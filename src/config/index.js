// Application configuration.
// Every setting is read from environment variables so the same Docker image
// can run in development, testing and production without code changes.
require('dotenv').config();

const config = Object.freeze({
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3000,
  appName: process.env.APP_NAME || 'ThumbTask',
  // "mongo" (default) or "memory" — chooses which Repository implementation to use.
  repositoryDriver: (process.env.REPOSITORY_DRIVER || 'mongo').toLowerCase(),
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/thumbtask',
  seedOnStart: (process.env.SEED_ON_START || 'true').toLowerCase() === 'true',
});

module.exports = config;
