
const pool = require('../../db');

const tables = {
    cycles: {
        table: 'ciclo',
        id: 'id_ciclo',
        fields: {
            name: 'nome_ciclo',
            crop: 'tipo',
            start_date: 'data_inicio'
        },
        required: ['name', 'crop', 'start_date'],
        owner: 'id_usuario'
    },

    expenses: {
        table: 'gastos',
        id: 'id_gastos',
        fields: {
            cycle_id: 'id_ciclo',
            description: 'nome_gasto',
            amount: 'valor',
            date: 'data_inicio',
            notes: 'descricao_gasto'
        },
        required: ['cycle_id', 'description', 'amount', 'date'],
        owner: 'ciclo'
    },

    revenues: {
        table: 'receita',
        id: 'id_receita',
        fields: {
            cycle_id: 'id_ciclo',
            description: 'nome_produto',
            amount: 'valor_receita',
            date: 'data_venda',
            quantity: 'quantidade',
            notes: 'descricao_venda'
        },
        required: ['cycle_id', 'description', 'amount', 'date', 'quantity'],
        owner: 'ciclo'
    },

    notes: {
        table: 'notas',
        id: 'id_nota',
        fields: {
            title: 'titulo',
            content: 'texto'
        },
        required: ['title', 'content'],
        owner: 'id_usuario'
    }
};

function getUserId(req) {
    const id = Number(req.user?.id ?? req.user?.id_usuario);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function getTable(req, res) {
    const def = tables[req.params.table];

    if (!def) {
        res.status(404).json({
            message: 'Módulo não encontrado ou não disponível.'
        });
        return null;
    }

    return def;
}

function validarData(value) {
    if (typeof value !== 'string') return false;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

function validarCampos(body, def, parcial = false) {
    if (!parcial) {
        for (const campo of def.required) {
            if (
                body[campo] === undefined ||
                body[campo] === null ||
                String(body[campo]).trim() === ''
            ) {
                return `O campo ${campo} é obrigatório.`;
            }
        }
    }

    if (
        body.date !== undefined &&
        !validarData(body.date)
    ) {
        return 'Informe uma data válida no formato AAAA-MM-DD.';
    }

    if (
        body.start_date !== undefined &&
        !validarData(body.start_date)
    ) {
        return 'Informe uma data válida no formato AAAA-MM-DD.';
    }

    if (body.amount !== undefined) {
        const amount = Number(body.amount);

        if (!Number.isFinite(amount) || amount < 0) {
            return 'Informe um valor numérico válido.';
        }
    }

    if (
        body.cycle_id !== undefined &&
        (!Number.isInteger(Number(body.cycle_id)) ||
            Number(body.cycle_id) <= 0)
    ) {
        return 'Selecione um ciclo válido.';
    }

    return null;
}

function formatarRegistro(def, row) {
    const registro = {
        id: row[def.id]
    };

    for (const [front, database] of Object.entries(def.fields)) {
        let value = row[database];

        if (
            (front === 'date' || front === 'start_date') &&
            value instanceof Date
        ) {
            value = value.toISOString().slice(0, 10);
        }

        registro[front] = value;
    }

    return registro;
}

async function verificarCiclo(cycleId, userId) {
    const result = await pool.query(
        `SELECT id_ciclo
         FROM ciclo
         WHERE id_ciclo = $1
         AND id_usuario = $2`,
        [cycleId, userId]
    );

    return result.rowCount > 0;
}

// LISTAR REGISTROS
exports.list = async (req, res) => {
    try {
        const def = getTable(req, res);
        if (!def) return;

        const userId = getUserId(req);

        if (!userId) {
            return res.status(401).json({
                message: 'Usuário não identificado. Faça login novamente.'
            });
        }

        let query;

        if (def.owner === 'id_usuario') {
            query = `
                SELECT *
                FROM ${def.table}
                WHERE id_usuario = $1
                ORDER BY ${def.id} DESC
            `;
        } else {
            query = `
                SELECT t.*
                FROM ${def.table} t
                INNER JOIN ciclo c ON c.id_ciclo = t.id_ciclo
                WHERE c.id_usuario = $1
                ORDER BY t.${def.id} DESC
            `;
        }

        const result = await pool.query(query, [userId]);

        return res.json(
            result.rows.map(row => formatarRegistro(def, row))
        );

    } catch (error) {
        console.error('Erro ao listar:', error);

        return res.status(500).json({
            message: 'Erro ao buscar registros.'
        });
    }
};

// CADASTRAR REGISTRO
exports.create = async (req, res) => {
    try {
        const def = getTable(req, res);
        if (!def) return;

        const userId = getUserId(req);

        if (!userId) {
            return res.status(401).json({
                message: 'Usuário não identificado. Faça login novamente.'
            });
        }

        const body = req.body || {};

        const erroValidacao = validarCampos(body, def);

        if (erroValidacao) {
            return res.status(400).json({
                message: erroValidacao
            });
        }

        if (def.owner === 'ciclo') {
            const pertence = await verificarCiclo(
                body.cycle_id,
                userId
            );

            if (!pertence) {
                return res.status(404).json({
                    message: 'Ciclo não encontrado.'
                });
            }
        }

        const columns = [];
        const values = [];

        for (const [front, database] of Object.entries(def.fields)) {
            if (body[front] !== undefined) {
                columns.push(database);

                if (front === 'amount') {
                    values.push(Number(body[front]));
                } else if (front === 'cycle_id') {
                    values.push(Number(body[front]));
                } else {
                    values.push(body[front]);
                }
            }
        }

        // CORREÇÃO PRINCIPAL:
        // Todo ciclo precisa receber o ID do usuário autenticado.
        if (def.table === 'ciclo' || def.table === 'notas') {
            columns.push('id_usuario');
            values.push(userId);
        }

        const placeholders = values.map(
            (_, index) => `$${index + 1}`
        );

        const query = `
            INSERT INTO ${def.table} (${columns.join(', ')})
            VALUES (${placeholders.join(', ')})
            RETURNING *
        `;

        const result = await pool.query(query, values);

        return res.status(201).json(
            formatarRegistro(def, result.rows[0])
        );

    } catch (error) {
        console.error('Erro ao cadastrar:', error);

        return res.status(500).json({
            message: 'Erro ao cadastrar registro.'
        });
    }
};

// ATUALIZAR REGISTRO
exports.update = async (req, res) => {
    try {
        const def = getTable(req, res);
        if (!def) return;

        const userId = getUserId(req);

        if (!userId) {
            return res.status(401).json({
                message: 'Usuário não identificado. Faça login novamente.'
            });
        }

        const body = req.body || {};

        const erroValidacao = validarCampos(body, def, true);

        if (erroValidacao) {
            return res.status(400).json({
                message: erroValidacao
            });
        }

        const fields = Object.entries(def.fields).filter(
            ([front]) => body[front] !== undefined
        );

        if (!fields.length) {
            return res.status(400).json({
                message: 'Nenhum campo informado.'
            });
        }

        // Confere se o ciclo informado pertence ao usuário.
        if (def.owner === 'ciclo' && body.cycle_id !== undefined) {
            const pertence = await verificarCiclo(
                body.cycle_id,
                userId
            );

            if (!pertence) {
                return res.status(404).json({
                    message: 'Ciclo não encontrado.'
                });
            }
        }

        const values = fields.map(([front]) => {
            if (front === 'amount') return Number(body[front]);
            if (front === 'cycle_id') return Number(body[front]);
            return body[front];
        });

        const set = fields.map(
            ([, database], index) => `${database} = $${index + 1}`
        ).join(', ');

        const idPosition = values.length + 1;

        values.push(req.params.id);
        values.push(userId);

        let query;

        if (def.owner === 'id_usuario') {
            query = `
                UPDATE ${def.table}
                SET ${set}
                WHERE ${def.id} = $${idPosition}
                AND id_usuario = $${idPosition + 1}
                RETURNING *
            `;
        } else {
            query = `
                UPDATE ${def.table} t
                SET ${set}
                WHERE t.${def.id} = $${idPosition}
                AND EXISTS (
                    SELECT 1
                    FROM ciclo c
                    WHERE c.id_ciclo = t.id_ciclo
                    AND c.id_usuario = $${idPosition + 1}
                )
                RETURNING t.*
            `;
        }

        const result = await pool.query(query, values);

        if (!result.rowCount) {
            return res.status(404).json({
                message: 'Registro não encontrado.'
            });
        }

        return res.json(
            formatarRegistro(def, result.rows[0])
        );

    } catch (error) {
        console.error('Erro ao atualizar:', error);

        return res.status(500).json({
            message: 'Erro ao atualizar registro.'
        });
    }
};

// EXCLUIR REGISTRO
exports.remove = async (req, res) => {
    try {
        const def = getTable(req, res);
        if (!def) return;

        const userId = getUserId(req);

        if (!userId) {
            return res.status(401).json({
                message: 'Usuário não identificado. Faça login novamente.'
            });
        }

        let query;

        const values = [
            req.params.id,
            userId
        ];

        if (def.owner === 'id_usuario') {
            query = `
                DELETE FROM ${def.table}
                WHERE ${def.id} = $1
                AND id_usuario = $2
                RETURNING ${def.id}
            `;
        } else {
            query = `
                DELETE FROM ${def.table} t
                WHERE t.${def.id} = $1
                AND EXISTS (
                    SELECT 1
                    FROM ciclo c
                    WHERE c.id_ciclo = t.id_ciclo
                    AND c.id_usuario = $2
                )
                RETURNING t.${def.id}
            `;
        }

        const result = await pool.query(query, values);

        if (!result.rowCount) {
            return res.status(404).json({
                message: 'Registro não encontrado.'
            });
        }

        return res.json({
            message: 'Registro excluído com sucesso.'
        });

    } catch (error) {
        console.error('Erro ao excluir:', error);

        return res.status(500).json({
            message: 'Erro ao excluir registro.'
        });
    }
};

// RELATÓRIOS
exports.report = async (req, res) => {
    try {
        const userId = getUserId(req);

        if (!userId) {
            return res.status(401).json({
                message: 'Usuário não identificado. Faça login novamente.'
            });
        }

        const [expenses, revenues, cycles] = await Promise.all([
            pool.query(`
                SELECT COALESCE(SUM(g.valor), 0) AS total
                FROM gastos g
                INNER JOIN ciclo c ON c.id_ciclo = g.id_ciclo
                WHERE c.id_usuario = $1
            `, [userId]),

            pool.query(`
                SELECT COALESCE(SUM(r.valor_receita), 0) AS total
                FROM receita r
                INNER JOIN ciclo c ON c.id_ciclo = r.id_ciclo
                WHERE c.id_usuario = $1
            `, [userId]),

            pool.query(`
                SELECT COUNT(*) AS total
                FROM ciclo
                WHERE id_usuario = $1
            `, [userId])
        ]);

        const totalExpenses = Number(expenses.rows[0].total);
        const totalRevenues = Number(revenues.rows[0].total);

        return res.json({
            expenses: totalExpenses,
            revenues: totalRevenues,
            balance: totalRevenues - totalExpenses,
            cycles: Number(cycles.rows[0].total),
            productionRecords: 0
        });

    } catch (error) {
        console.error('Erro nos relatórios:', error);

        return res.status(500).json({
            message: 'Erro ao gerar relatórios.'
        });
    }
};
