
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
        owner: 'ciclo'
    },

    notes: {
        table: 'notas',
        id: 'id_nota',
        fields: {
            title: 'titulo',
            content: 'texto'
        },
        owner: 'id_usuario'
    }
};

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

// LISTAR
exports.list = async (req, res) => {
    try {
        const def = getTable(req, res);
        if (!def) return;

        let query;
        let values = [req.user.id];

        if (def.owner === 'id_usuario') {
            query = `
                SELECT *, ${def.id} AS id
                FROM ${def.table}
                WHERE id_usuario = $1
                ORDER BY ${def.id} DESC
            `;
        } else if (def.owner === 'ciclo') {
            query = `
                SELECT t.*, t.${def.id} AS id
                FROM ${def.table} t
                INNER JOIN ciclo c ON c.id_ciclo = t.id_ciclo
                WHERE c.id_usuario = $1
                ORDER BY t.${def.id} DESC
            `;
        }

        const result = await pool.query(query, values);
        return res.json(result.rows);

    } catch (error) {
        console.error('Erro ao listar:', error);
        return res.status(500).json({
            message: 'Erro ao buscar registros.'
        });
    }
};

// CADASTRAR
exports.create = async (req, res) => {
    try {
        const def = getTable(req, res);
        if (!def) return;

        const body = req.body || {};
        const columns = [];
        const values = [];

        for (const [front, database] of Object.entries(def.fields)) {
            if (body[front] !== undefined) {
                columns.push(database);
                values.push(body[front]);
            }
        }

        if (def.table === 'gastos' && !columns.includes('descricao_gasto')) {
            columns.push('descricao_gasto');
            values.push('');
        }

        if (def.table === 'receita' && !columns.includes('quantidade')) {
            columns.push('quantidade');
            values.push('1');
        }

        if (def.table === 'notas') {
            columns.push('id_usuario');
            values.push(req.user.id);
        }

        if (!columns.length) {
            return res.status(400).json({
                message: 'Informe os dados necessários.'
            });
        }

        if (def.owner === 'ciclo') {
            const cycleId = body.cycle_id;

            if (!cycleId) {
                return res.status(400).json({
                    message: 'Informe o ID do ciclo.'
                });
            }

            const cycle = await pool.query(
                'SELECT id_ciclo FROM ciclo WHERE id_ciclo = $1 AND id_usuario = $2',
                [cycleId, req.user.id]
            );

            if (!cycle.rowCount) {
                return res.status(404).json({
                    message: 'Ciclo não encontrado.'
                });
            }
        }

        const placeholders = values.map((_, i) => `$${i + 1}`);

        const query = `
            INSERT INTO ${def.table} (${columns.join(', ')})
            VALUES (${placeholders.join(', ')})
            RETURNING *, ${def.id} AS id
        `;

        const result = await pool.query(query, values);

        return res.status(201).json(result.rows[0]);

    } catch (error) {
        console.error('Erro ao cadastrar:', error);
        return res.status(500).json({
            message: 'Erro ao cadastrar registro.'
        });
    }
};

// ATUALIZAR
exports.update = async (req, res) => {
    try {
        const def = getTable(req, res);
        if (!def) return;

        const body = req.body || {};
        const fields = Object.entries(def.fields).filter(
            ([front]) => body[front] !== undefined
        );

        if (!fields.length) {
            return res.status(400).json({
                message: 'Nenhum campo informado.'
            });
        }

        const values = fields.map(([front]) => body[front]);
        const set = fields.map(
            ([, database], i) => `${database} = $${i + 1}`
        ).join(', ');

        let query;
        const idPosition = values.length + 1;

        if (def.owner === 'id_usuario') {
            values.push(req.params.id, req.user.id);

            query = `
                UPDATE ${def.table}
                SET ${set}
                WHERE ${def.id} = $${idPosition}
                AND id_usuario = $${idPosition + 1}
                RETURNING *, ${def.id} AS id
            `;
        } else {
            values.push(req.params.id, req.user.id);

            query = `
                UPDATE ${def.table} t
                SET ${set}
                FROM ciclo c
                WHERE t.${def.id} = $${idPosition}
                AND c.id_ciclo = t.id_ciclo
                AND c.id_usuario = $${idPosition + 1}
                RETURNING t.*, t.${def.id} AS id
            `;
        }

        const result = await pool.query(query, values);

        if (!result.rowCount) {
            return res.status(404).json({
                message: 'Registro não encontrado.'
            });
        }

        return res.json(result.rows[0]);

    } catch (error) {
        console.error('Erro ao atualizar:', error);
        return res.status(500).json({
            message: 'Erro ao atualizar registro.'
        });
    }
};

// EXCLUIR
exports.remove = async (req, res) => {
    try {
        const def = getTable(req, res);
        if (!def) return;

        let query;
        const values = [req.params.id, req.user.id];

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
                USING ciclo c
                WHERE t.${def.id} = $1
                AND c.id_ciclo = t.id_ciclo
                AND c.id_usuario = $2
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
        const uid = req.user.id;

        const [expenses, revenues, cycles] = await Promise.all([
            pool.query(`
                SELECT COALESCE(SUM(g.valor), 0) AS total
                FROM gastos g
                INNER JOIN ciclo c ON c.id_ciclo = g.id_ciclo
                WHERE c.id_usuario = $1
            `, [uid]),

            pool.query(`
                SELECT COALESCE(SUM(r.valor_receita), 0) AS total
                FROM receita r
                INNER JOIN ciclo c ON c.id_ciclo = r.id_ciclo
                WHERE c.id_usuario = $1
            `, [uid]),

            pool.query(`
                SELECT COUNT(*) AS total
                FROM ciclo
                WHERE id_usuario = $1
            `, [uid])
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
