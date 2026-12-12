const config = require('./config');
const { connectDatabase, disconnectDatabase } = require('./config/database');
const { createApp } = require('./app');
const { seedIfEmpty } = require('./services/seed');

async function start() {
  console.log(`[app] Starting ${config.appName} (env=${config.env}, driver=${config.repositoryDriver})`);

  if (config.repositoryDriver === 'mongo') {
    await connectDatabase(config.mongoUri);
  }

  const { app, repositories, taskService, memberService } = createApp(config);

  if (config.seedOnStart) {
    await seedIfEmpty({ repositories, taskService, memberService });
  }

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`[app] Listening on port ${config.port}`);
  });

  // Graceful shutdown: `docker stop` sends SIGTERM.
  const shutdown = (signal) => {
    console.log(`[app] ${signal} received, shutting down gracefully`);
    server.close(async () => {
      if (config.repositoryDriver === 'mongo') await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error(`[app] Failed to start: ${err.message}`);
  process.exit(1);
});
