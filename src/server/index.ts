import express from 'express';
import cors from 'cors';
import treesRouter from './routes/trees.js';
import progressRouter from './routes/progress.js';
import searchRouter from './routes/search.js';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/trees', treesRouter);
app.use('/api/progress', progressRouter);
app.use('/api/search', searchRouter);

app.listen(PORT, () => {
  console.log(`Skill-tree API running at http://localhost:${PORT}`);
});

export default app;
