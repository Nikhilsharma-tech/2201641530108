"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestLogger = requestLogger;
exports.errorHandler = errorHandler;
const logger_1 = require("./logger");
function requestLogger(req, res, next) {
    const start = Date.now();
    res.on('finish', () => {
        const ms = Date.now() - start;
        logger_1.logger.info({ method: req.method, url: req.url, status: res.statusCode, ms }, 'req');
    });
    next();
}
function errorHandler(err, _req, res, _next) {
    const status = err.status || 500;
    const message = err.message || 'Internal Server Error';
    logger_1.logger.error({ err }, message);
    res.status(status).json({ error: message });
}
