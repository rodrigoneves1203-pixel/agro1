
const pool = require('../../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Gera o token de autenticação
function gerarToken(usuario) {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET não configurado.');
    }

    return jwt.sign(
        {
            id: usuario.id_usuario,
            email: usuario.email
        },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
    );
}

// CADASTRAR USUÁRIO
exports.register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: 'Preencha nome, e-mail e senha.'
            });
        }

        if (String(password).length < 6) {
            return res.status(400).json({
                message: 'A senha deve ter pelo menos 6 caracteres.'
            });
        }

        const emailNormalizado = String(email).trim().toLowerCase();

        const senhaHash = await bcrypt.hash(String(password), 10);

        const resultado = await pool.query(
            `INSERT INTO usuario (nome, email, senha)
             VALUES ($1, $2, $3)
             RETURNING id_usuario, nome, email`,
            [String(name).trim(), emailNormalizado, senhaHash]
        );

        const usuario = resultado.rows[0];

        return res.status(201).json({
            message: 'Cadastro realizado com sucesso.',
            user: {
                id: usuario.id_usuario,
                name: usuario.nome,
                email: usuario.email
            }
        });

    } catch (erro) {
        if (erro.code === '23505') {
            return res.status(409).json({
                message: 'Este e-mail já está cadastrado.'
            });
        }

        console.error('Erro no cadastro:', erro);

        return res.status(500).json({
            message: 'Erro ao cadastrar usuário.'
        });
    }
};

// LOGIN
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: 'Informe e-mail e senha.'
            });
        }

        const resultado = await pool.query(
            `SELECT id_usuario, nome, email, senha
             FROM usuario
             WHERE email = $1`,
            [String(email).trim().toLowerCase()]
        );

        if (resultado.rowCount === 0) {
            return res.status(401).json({
                message: 'E-mail ou senha inválidos.'
            });
        }

        const usuario = resultado.rows[0];

        const senhaValida = await bcrypt.compare(
            String(password),
            usuario.senha
        );

        if (!senhaValida) {
            return res.status(401).json({
                message: 'E-mail ou senha inválidos.'
            });
        }

        return res.json({
            token: gerarToken(usuario),
            user: {
                id: usuario.id_usuario,
                name: usuario.nome,
                email: usuario.email
            }
        });

    } catch (erro) {
        console.error('Erro no login:', erro);

        return res.status(500).json({
            message: 'Erro ao entrar na conta.'
        });
    }
};

// CONSULTAR PERFIL
exports.profile = async (req, res) => {
    try {
        const resultado = await pool.query(
            `SELECT
                id_usuario AS id,
                nome AS name,
                email
             FROM usuario
             WHERE id_usuario = $1`,
            [req.user.id]
        );

        if (resultado.rowCount === 0) {
            return res.status(404).json({
                message: 'Usuário não encontrado.'
            });
        }

        return res.json(resultado.rows[0]);

    } catch (erro) {
        console.error('Erro ao consultar perfil:', erro);

        return res.status(500).json({
            message: 'Erro ao consultar perfil.'
        });
    }
};

// ATUALIZAR PERFIL
exports.updateProfile = async (req, res) => {
    try {
        const { name, email } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                message: 'Informe nome e e-mail.'
            });
        }

        const resultado = await pool.query(
            `UPDATE usuario
             SET nome = $1, email = $2
             WHERE id_usuario = $3
             RETURNING id_usuario AS id, nome AS name, email`,
            [
                String(name).trim(),
                String(email).trim().toLowerCase(),
                req.user.id
            ]
        );

        if (resultado.rowCount === 0) {
            return res.status(404).json({
                message: 'Usuário não encontrado.'
            });
        }

        return res.json(resultado.rows[0]);

    } catch (erro) {
        if (erro.code === '23505') {
            return res.status(409).json({
                message: 'Este e-mail já está em uso.'
            });
        }

        console.error('Erro ao atualizar perfil:', erro);

        return res.status(500).json({
            message: 'Erro ao atualizar perfil.'
        });
    }
};

// RECUPERAÇÃO DE SENHA
exports.forgot = async (req, res) => {
    return res.json({
        message: 'A recuperação de senha precisa de configuração de envio de e-mail.'
    });
};
