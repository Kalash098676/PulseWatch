import { app } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { startDemo } from './services/demo.js';
import { startKeepAwake } from './services/keepAwake.js';
import { startAllMonitors } from './services/scheduler.js';

try {
  await connectDatabase();
} catch (err) {
  console.error(`Could not connect to MongoDB: ${err.message}`);
  console.error('Check that MongoDB is running and MONGO_URI in .env is correct.');
  process.exit(1);
}

app.listen(env.port, async (err) => {
  if (err) {
    console.error(`Could not start the server: ${err.message}`);
    process.exit(1);
  }
  console.log(`API running at http://localhost:${env.port}`);
  await startAllMonitors();
  await startDemo(); // after listen, because the demo checks this same server
  startKeepAwake(env.publicUrl);
});
