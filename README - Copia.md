# AgroMulti — recriado do zero

Aplicativo mobile independente, com funcionalidades equivalentes ao escopo do AgroMulti original, mas com implementação nova. Nenhum código do projeto anterior foi reutilizado.

## Módulos
- Cadastro, login e recuperação de senha (fluxo inicial de solicitação; envio de e-mail requer configuração SMTP).
- Painel inicial.
- Ciclos agrícolas: criar, listar, editar e excluir.
- Gastos e receitas: registrar, listar e excluir lançamentos.
- Produção: registrar e acompanhar registros vinculados a ciclos.
- Anotações: criar, listar, editar e excluir.
- Relatórios: resumo financeiro e consolidação por ciclo.
- Perfil: visualizar e editar nome/e-mail.

## Arquitetura
Expo / React Native → API Node.js + Express → PostgreSQL.

## 1. Banco de dados
No pgAdmin, crie um banco chamado `agromulti_novo`.

Na raiz, copie `.env.example` para `.env` e configure a senha do PostgreSQL:
```env
DATABASE_URL=postgresql://postgres:SUA_SENHA@localhost:5432/agromulti_novo
JWT_SECRET=coloque_uma_chave_longa_e_aleatoria
PORT=3000
NODE_ENV=development
```
Não compartilhe o arquivo `.env`.

## 2. API
Na pasta raiz:
```powershell
npm install
npm run db:init
npm start
```
Teste `http://localhost:3000/health`.

## 3. Aplicativo
Descubra o IPv4 do computador (`ipconfig`). Crie `mobile/.env`:
```env
EXPO_PUBLIC_API_URL=http://SEU_IPV4:3000
```
No segundo terminal:
```powershell
cd mobile
npm install
npx expo start
```
Abra o QR Code no Expo Go. Computador e celular devem estar na mesma rede Wi-Fi.

## Notas
- A API usa JWT e senhas com hash bcrypt.
- O app comunica com o PostgreSQL somente pela API; não conecte o celular diretamente ao banco.
- Recuperação de senha nesta versão fornece a base de solicitação. Para envio de link/código por e-mail, configure um provedor SMTP e domínio.
