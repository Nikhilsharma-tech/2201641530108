"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const cors_1 = __importDefault(require("cors"));
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const logger_1 = require("./logger");
const middleware_1 = require("./middleware");
const routes_1 = __importDefault(require("./routes"));
const app = (0, express_1.default)();
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use(middleware_1.requestLogger);
app.use('/', routes_1.default);
app.use((_req, res) => {
    res.status(404).json({ error: 'Not Found' });
});
app.use(middleware_1.errorHandler);
const port = Number(process.env.PORT) || 4002;
app.listen(port, () => logger_1.logger.info(`url-service listening on :${port}`));
