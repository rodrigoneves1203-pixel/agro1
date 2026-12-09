
const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth');
const a = require('../controllers/auth.controller');
const d = require('../controllers/data.controller');

// AUTENTICAÇÃO
router.post('/auth/register', a.register);
router.post('/auth/login', a.login);
router.post('/auth/forgot-password', a.forgot);

// PERFIL
router.get('/profile', auth, a.profile);
router.put('/profile', auth, a.updateProfile);

// RELATÓRIOS
router.get('/reports/summary', auth, d.report);

// MÓDULOS
// O parâmetro :table é necessário para o data.controller.js.

router.get('/:table', auth, d.list);
router.post('/:table', auth, d.create);
router.put('/:table/:id', auth, d.update);
router.delete('/:table/:id', auth, d.remove);

module.exports = router;
