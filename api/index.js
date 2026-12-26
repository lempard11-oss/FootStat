'use strict';
// Vercel Serverless Function: проксирует все запросы в обычный HTTP-сервер приложения.
const { server } = require('../server.js');

module.exports = (req, res) => server.emit('request', req, res);
