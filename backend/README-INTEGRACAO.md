# Integração inicial — Inclusão Escolar

## 1. Credenciais
1. Copie `.env.example` para `.env`.
2. Preencha `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` e `DB_NAME`.
3. Não compartilhe o `.env` nem o coloque no ZIP.

Recomendado: use um usuário próprio do MySQL, com permissões apenas no banco `inclusao_escolar`, em vez de `root`.

## 2. Criar a tabela da API
No MySQL Workbench, abra e execute `database/inclusao_escolar.sql`. O script preserva as tabelas existentes e adiciona `ie_registros`, usada pela API para manter os objetos do Storage atuais.

## 3. Iniciar
No terminal do VS Code:
```powershell
cd C:\Users\frann\Downloads\full\backend
npm install
npm start
```

Teste `http://localhost:3000/api/health/db`.

## 4. Frontend
Abra a pasta `frontend` com um servidor local (por exemplo, Live Server). Evite abrir os HTML com `file://`. A integração usa `http://localhost:3000/api` por padrão.

## Observações importantes
- A API inicial expõe CRUD de registros por coleção e deve ser usada somente em ambiente local de desenvolvimento até adicionarmos autenticação, autorização por perfil, validação específica de cada entidade, proteção contra CSRF conforme a forma de autenticação e auditoria no servidor.
- O cache local é mantido para compatibilidade com os módulos atuais; a sincronização inicial importa registros locais que ainda não existem no servidor.
- O adaptador é uma etapa de transição. Antes de produção, precisamos migrar cada módulo para chamadas assíncronas diretas e testar regras de negócio, exclusões, anexos e permissões.
