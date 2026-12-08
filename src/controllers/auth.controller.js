const pool=require('../../db'), bcrypt=require('bcryptjs'), jwt=require('jsonwebtoken');
exports.register=async(req,res)=>{try{const {name,email,password}=req.body||{};
if(!name||!email||!password)return res.status(400).json({message:'Preencha nome, e-mail e senha.'});
if(String(password).length<6)return res.status(400).json({message:'A senha deve ter pelo menos 6 caracteres.'});
const e=String(email).trim().toLowerCase();const exists=await pool.query('SELECT id FROM users WHERE email=$1',[e]);
if(exists.rowCount)return res.status(409).json({message:'E-mail já cadastrado.'});
const hash=await bcrypt.hash(String(password),10);const r=await pool.query('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id,name,email',[String(name).trim(),e,hash]);
res.status(201).json({message:'Cadastro realizado.',user:r.rows[0]});}catch(e){console.error(e);res.status(500).json({message:'Erro ao cadastrar.'});}};
exports.login=async(req,res)=>{try{const {email,password}=req.body||{};const r=await pool.query('SELECT * FROM users WHERE email=$1',[String(email||'').trim().toLowerCase()]);
if(!r.rowCount||!(await bcrypt.compare(String(password||''),r.rows[0].password_hash)))return res.status(401).json({message:'E-mail ou senha inválidos.'});
const u=r.rows[0],token=jwt.sign({id:u.id,email:u.email},process.env.JWT_SECRET,{expiresIn:'7d'});
res.json({token,user:{id:u.id,name:u.name,email:u.email}});}catch(e){console.error(e);res.status(500).json({message:'Erro ao entrar.'});}};
exports.profile=async(req,res)=>{const r=await pool.query('SELECT id,name,email FROM users WHERE id=$1',[req.user.id]);res.json(r.rows[0]);};
exports.updateProfile=async(req,res)=>{const {name,email}=req.body||{};if(!name||!email)return res.status(400).json({message:'Informe nome e e-mail.'});
try{const r=await pool.query('UPDATE users SET name=$1,email=$2 WHERE id=$3 RETURNING id,name,email',[name,String(email).trim().toLowerCase(),req.user.id]);res.json(r.rows[0]);}
catch(e){res.status(409).json({message:'Não foi possível atualizar. Verifique se o e-mail já está em uso.'});}};
exports.forgot=async(req,res)=>res.json({message:'Solicitação recebida. O envio de código por e-mail precisa ser configurado no servidor.'});
