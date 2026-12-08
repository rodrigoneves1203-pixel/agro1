const pool=require('../../db');
const tables={cycles:{table:'cycles',fields:['name','crop','area','start_date','end_date','status','notes']},
expenses:{table:'expenses',fields:['cycle_id','description','category','amount','date']},
revenues:{table:'revenues',fields:['cycle_id','description','amount','date']},
production:{table:'production',fields:['cycle_id','product','quantity','unit','date','notes']},
notes:{table:'notes',fields:['title','content']}};
exports.list=async(req,res)=>{const {table}=req.params,def=tables[table];if(!def)return res.status(404).json({message:'Módulo não encontrado.'});
const r=await pool.query(`SELECT * FROM ${def.table} WHERE user_id=$1 ORDER BY id DESC`,[req.user.id]);res.json(r.rows);};
exports.create=async(req,res)=>{const def=tables[req.params.table];if(!def)return res.status(404).json({message:'Módulo não encontrado.'});
const fields=def.fields.filter(f=>req.body[f]!==undefined);if(!fields.length)return res.status(400).json({message:'Informe os dados.'});
const vals=fields.map(f=>req.body[f]);const cols=['user_id',...fields],placeholders=cols.map((_,i)=>`$${i+1}`);
const r=await pool.query(`INSERT INTO ${def.table}(${cols.join(',')}) VALUES(${placeholders.join(',')}) RETURNING *`,[req.user.id,...vals]);res.status(201).json(r.rows[0]);};
exports.update=async(req,res)=>{const def=tables[req.params.table];if(!def)return res.status(404).json({message:'Módulo não encontrado.'});
const fields=def.fields.filter(f=>req.body[f]!==undefined);if(!fields.length)return res.status(400).json({message:'Nenhum campo para atualizar.'});
const vals=fields.map(f=>req.body[f]);const set=fields.map((f,i)=>`${f}=$${i+1}`).join(',');
const r=await pool.query(`UPDATE ${def.table} SET ${set} WHERE id=$${fields.length+1} AND user_id=$${fields.length+2} RETURNING *`,[...vals,req.params.id,req.user.id]);
if(!r.rowCount)return res.status(404).json({message:'Registro não encontrado.'});res.json(r.rows[0]);};
exports.remove=async(req,res)=>{const def=tables[req.params.table];if(!def)return res.status(404).json({message:'Módulo não encontrado.'});
const r=await pool.query(`DELETE FROM ${def.table} WHERE id=$1 AND user_id=$2 RETURNING id`,[req.params.id,req.user.id]);
if(!r.rowCount)return res.status(404).json({message:'Registro não encontrado.'});res.json({message:'Excluído com sucesso.'});};
exports.report=async(req,res)=>{const uid=req.user.id;
const [e,r,c,p]=await Promise.all([
pool.query('SELECT COALESCE(SUM(amount),0) total FROM expenses WHERE user_id=$1',[uid]),
pool.query('SELECT COALESCE(SUM(amount),0) total FROM revenues WHERE user_id=$1',[uid]),
pool.query('SELECT COUNT(*) total FROM cycles WHERE user_id=$1',[uid]),
pool.query('SELECT COUNT(*) total FROM production WHERE user_id=$1',[uid])]);
const expenses=Number(e.rows[0].total),revenues=Number(r.rows[0].total);
res.json({expenses,revenues,balance:revenues-expenses,cycles:Number(c.rows[0].total),productionRecords:Number(p.rows[0].total)});};
