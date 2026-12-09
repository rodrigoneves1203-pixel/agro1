
const pool = require('../../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// CADASTRAR USUÁRIO
exports.register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: 'Preencha todos os campos.'
            });
        }

        const emailFormatado = email.trim().toLowerCase();

        const existente = await pool.query(
            'SELECT id_usuario FROM usuario WHERE email = $1',
            [emailFormatado]
        );

        if (existente.rowCount > 0) {
            return res.status(409).json({
                message: 'E-mail já cadastrado.'
            });
        }

        const senhaHash = await bcrypt.hash(password, 10);

        const resultado = await pool.query(
            `INSERT INTO usuario (nome, email, senha)
             VALUES ($1, $2, $3)
             RETURNING id_usuario, nome, email`,
            [name.trim(), emailFormatado, senhaHash]
        );

        const usuario = resultado.rows[0];

        const token = jwt.sign(
            {
                id: usuario.id_usuario,
                email: usuario.email
            },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        return res.status(201).json({
            message: 'Cadastro realizado com sucesso.',
            token,
            user: {
                id: usuario.id_usuario,
                name: usuario.nome,
                email: usuario.email
            }
        });

    } catch (error) {
        console.error('Erro no cadastro:', error);
        return res.status(500).json({
            message: 'Erro ao cadastrar usuário.'
        });
    }
};

// LOGIN
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const resultado = await pool.query(
            'SELECT * FROM usuario WHERE email = $1',
            [String(email || '').trim().toLowerCase()]
        );

        if (resultado.rowCount === 0) {
            return res.status(401).json({
                message: 'E-mail ou senha inválidos.'
            });
        }

        const usuario = resultado.rows[0];

        const senhaCorreta = await bcrypt.compare(
            String(password || ''),
            usuario.senha
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                message: 'E-mail ou senha inválidos.'
            });
        }

        const token = jwt.sign(
            {
                id: usuario.id_usuario,
                email: usuario.email
            },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        return res.json({
            token,
            user: {
                id: usuario.id_usuario,
                name: usuario.nome,
                email: usuario.email
            }
        });

    } catch (error) {
        console.error('Erro no login:', error);
        return res.status(500).json({
            message: 'Erro ao realizar login.'
        });
    }
};

// RECUPERAÇÃO DE SENHA
exports.forgot = async (req, res) => {
    return res.json({
        message: 'Solicitação recebida.'
    });
};

// PERFIL
exports.profile = async (req, res) => {
    try {
        const resultado = await pool.query(
            `SELECT id_usuario AS id, nome AS name, email
             FROM usuario
             WHERE id_usuario = $1`,
            [req.user.id]
        );

        if (!resultado.rowCount) {
            return res.status(404).json({
                message: 'Usuário não encontrado.'
            });
        }

        return res.json(resultado.rows[0]);

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Erro ao buscar perfil.'
        });
    }
};

// ATUALIZAR PERFIL
exports.updateProfile = async (req, res) => {
    try {
        const { name, email } = req.body;

        const resultado = await pool.query(
            `UPDATE usuario
             SET nome = $1, email = $2
             WHERE id_usuario = $3
             RETURNING id_usuario AS id, nome AS name, email`,
            [name, email.trim().toLowerCase(), req.user.id]
        );

        return res.json(resultado.rows[0]);

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Erro ao atualizar perfil.'
        });
    }
};
