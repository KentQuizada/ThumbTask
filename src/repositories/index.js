/**
 * Builds the set of repositories for the configured storage driver.
 *
 * This is the ONLY place in the app that knows which storage is in use.
 * Switching from MongoDB to in-memory storage is a one-line environment
 * change (REPOSITORY_DRIVER=memory) — no service, controller or view changes.
 */
const MongoTaskRepository = require('./mongo/MongoTaskRepository');
const MongoMemberRepository = require('./mongo/MongoMemberRepository');
const MongoActivityRepository = require('./mongo/MongoActivityRepository');
const MemoryTaskRepository = require('./memory/MemoryTaskRepository');
const MemoryMemberRepository = require('./memory/MemoryMemberRepository');
const MemoryActivityRepository = require('./memory/MemoryActivityRepository');

function createRepositories(driver = 'mongo') {
  switch (driver) {
    case 'mongo':
      return {
        tasks: new MongoTaskRepository(),
        members: new MongoMemberRepository(),
        activities: new MongoActivityRepository(),
      };
    case 'memory': {
      const members = new MemoryMemberRepository();
      return {
        tasks: new MemoryTaskRepository(members),
        members,
        activities: new MemoryActivityRepository(),
      };
    }
    default:
      throw new Error(`Unknown REPOSITORY_DRIVER "${driver}". Use "mongo" or "memory".`);
  }
}

module.exports = { createRepositories };
