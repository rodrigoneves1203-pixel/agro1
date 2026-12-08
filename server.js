require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');
const api = require('./src/routes/api.routes');
const app = express();
app.use(cors());
app.use(express.json());
app.get('/health', async (_req,res) => {
  try { await pool.query('SELECT 1'); res.json({status:'ok',database:'connected'}); }
  catch(e) { res.status(503).json({status:'error',database:'disconnected'}); }
});
app.use('/api', api);
const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => console.log(`AgroMulti novo API na porta ${port}`));
