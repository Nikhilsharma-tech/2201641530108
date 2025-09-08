import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import { logger } from './logger';
import { errorHandler, requestLogger } from './middleware';
import routes from './routes';

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(requestLogger);

app.use('/', routes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

app.use(errorHandler);

const port = Number(process.env.PORT) || 4002;
app.listen(port, () => logger.info(`url-service listening on :${port}`));


