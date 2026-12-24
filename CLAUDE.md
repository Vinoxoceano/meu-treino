# Manutenção dos apps de treino (Vini e Jojo)

Este repositório tem duas aplicações PWA independentes. **Não modifique o app do Vini ao alterar o da Jojo, nem o contrário.** O frontend do Vini está na raiz; o da Jojo está em `jojo/`. Ambos são HTML/CSS/JavaScript estáticos e usam Supabase Auth/Postgres e Vercel. Não há instalação de dependências para servir os arquivos.

- Vini: URL de produção https://meu-treino-jet.vercel.app, projeto Vercel `meu-treino`, raiz do repositório.
- Jojo: projeto Vercel `treino-jojo`, raiz `jojo`. URL de produção https://treino-jojo.vercel.app.
- GitHub: https://github.com/Vinoxoceano/meu-treino (branch `main`).
- Banco: mesmo projeto Supabase `moltssnwfnekeykqfraq`. Os usuários têm programas, históricos, configurações e notificações separados por Row Level Security. Nunca compartilhe chaves secretas, tokens ou senhas; a chave publishable do frontend é pública. Não desative RLS.
- Programa Jojo: `Treino da Jojo`, vinculado ao usuário dela. Assim como no Vini, mostre o indicador verde de progressão disponível e a sugestão de carga para a próxima sessão quando todas as séries da mesma variação atingirem o máximo de repetições, com carga constante e execução normal. Nunca aumente a carga automaticamente. A primeira carga digitada replica-se às séries pendentes, editáveis individualmente. Não há RIR, medidas corporais ou supersets. O plano está no banco, não neste repositório público.
- Exercício selecionado: destaque integral, demais campos bloqueados. Edição discreta de carga e repetições depois de concluir. Descanso automático com três bipes/vibração, notificações push e wake lock durante o treino. Históricos por exercício e variação. Não apague/recrie IDs de exercícios/variantes com logs.
- Em Ajustes, os testes de três bipes e de notificação do sistema são independentes. O primeiro executa a mesma função `beep()` usada no fim do descanso, sem registrar série; o segundo agenda um push e respeita o som configurado no celular. Não confundir o som do push com o áudio de mídia. `prepareAlertAudio()` apenas pré-carrega o WAV; nunca iniciar reprodução silenciosa no começo do descanso, pois isso pode baixar o volume da música no Android. `beep()` toca o WAV ao fim do descanso e libera o elemento de áudio ao terminar.
- Os dados do treino são `workout_programs` → `workout_days` → `workout_exercises` → `workout_exercise_variants`. `workout_sessions`, `workout_set_logs` e `workout_cardio_logs` guardam o histórico. `workout_user_settings` contém configurações. As tabelas workout_push_* e workout_rest_notifications suportam push. Não altere o banco sem checar o usuário, os vínculos e as políticas RLS.
- Para mudanças locais: abra o repositório clonado no Claude Code Local; use Git para versionar alterações; execute `node --check app.js` e `node --check jojo/app.js` para sintaxe (use extensão .mjs temporária se necessário). Para uma prévia sem login, sirva o diretório correto com `python -m http.server 8000` ou `npx serve .`. O aplicativo requer login verdadeiro e Supabase para validar o fluxo integral; teste primeiro sem dados reais.
- Para publicação: confirme o alvo Vercel, a pasta, a branch e o commit no painel. Git push para main aciona os builds conectados. Verifique o deploy e teste em celular. Não faça alterações destrutivas, nem compartilhamento de credenciais. Não use Claude remoto se o usuário pediu Claude Code Local.

## Instruções permanentes de manutenção

### 1. Código e versionamento
- Trabalhe sempre no repositório local `Vinoxoceano/meu-treino`.
- Antes de iniciar alterações, verifique o estado do Git (`git status`) e se a versão local está atualizada em relação à branch `main` do GitHub (`git fetch origin main` e comparação com `origin/main`).
- Preserve alterações locais ainda não publicadas: não descarte, não sobrescreva e não reverta trabalho local sem autorização.
- Mantenha o histórico de versões com commits descritivos, em português, indicando qual aplicativo foi alterado.

### 2. Manutenção dos aplicativos
- O aplicativo do Vinícius (Meu Treino) está na raiz do repositório e o da Jojo (Treino da Jojo) na pasta `jojo/`.
- Altere somente o aplicativo solicitado, exceto quando o usuário autorizar mudanças nos dois.
- Preserve todas as funcionalidades existentes, os históricos, as cargas, as repetições, as configurações e as variações dos exercícios.
- Não transfira funcionalidades entre os aplicativos sem autorização do usuário, mesmo quando um deles tiver uma versão mais recente de algum recurso.

### 3. Publicação das atualizações
- Teste as alterações antes da publicação (no mínimo, verificação de sintaxe e prévia local do app alterado).
- Após autorização do usuário, execute diretamente os comandos Git necessários para o commit e o push para o GitHub, sem pedir que ele execute comandos manualmente no CMD.
- Verifique se os projetos correspondentes na Vercel (`meu-treino` e/ou `treino-jojo`) receberam a atualização e se o deploy terminou com sucesso.
- Gerencie o cache e o service worker para que os aplicativos instalados nos celulares recebam as novas versões: ao publicar mudanças, incremente a constante `CACHE` no `sw.js` do aplicativo alterado (`meu-treino-vN` na raiz, `treino-jojo-vN` em `jojo/`), sem alterar o do outro app.
- Informe se a publicação foi concluída com sucesso.

### 4. Supabase e segurança dos dados
- Preserve as contas dos usuários e todos os dados históricos.
- Solicite autorização do usuário antes de realizar qualquer alteração no banco de dados (esquema, políticas, funções ou registros).
- Não exclua, sobrescreva ou reinicialize registros existentes sem autorização específica.
- Fique atento à separação dos dados entre Vinícius e Jojo (usuário, programa e RLS).
- Nunca exponha credenciais, tokens ou chaves privadas nos arquivos do repositório; apenas a chave publishable do Supabase pode constar no frontend.

### 5. Documentação
- Mantenha este CLAUDE.md atualizado quando houver mudanças relevantes na estrutura, nas funcionalidades ou nas integrações.
- Ao concluir cada tarefa, informe resumidamente o que foi alterado, quais arquivos foram modificados, quais testes foram realizados e o estado da publicação.

## Integrações verificadas (23/12/2026)

Verificação feita no Claude Code Local, somente leitura, sem publicar nem alterar dados.

- **GitHub:** Git para Windows funcionando; autenticação pelo Git Credential Manager com a conta `Vinoxoceano`; `git push --dry-run origin main` bem-sucedido. O Claude executa commit e push diretamente, após autorização do usuário.
- **Vercel:** acesso pelo conector Vercel da conta claude.ai. Time `vinox1` (plano Hobby). Projetos `meu-treino` e `treino-jojo` vinculados ao repositório `Vinoxoceano/meu-treino`, branch `main`. Cada push para `main` gera uma implantação de produção nos **dois** projetos; o Claude consegue listar implantações, consultar estados e ler logs de build e erros. Após cada publicação, confirmar que ambas ficaram `READY` no commit enviado.
- **Supabase:** acesso pelo conector Supabase da conta claude.ai. Esse conector tem **acesso total** (todos os projetos e ferramentas de escrita como `execute_sql` e `apply_migration`); a restrição de somente leitura é uma regra de conduta, não um bloqueio técnico. Projeto `moltssnwfnekeykqfraq`, Postgres 17.
  - RLS ativo nas 14 tabelas do schema `public`; cada tabela `workout_*` tem política de dono (`auth.uid()`), direta ou via sessão/programa.
  - Dois programas ativos, um por usuário: `Meu Treino` (Vinícius) e `Treino da Jojo`. Verificado que não há sessões nem séries de um usuário vinculadas ao programa do outro.
  - Edge Functions de push ativas: `workout-push-setup` e `workout-push-dispatch` (o código de envio não está neste repositório). Existe também a função antiga `meu-treino-test`.
  - O mesmo banco contém `grocery_items`, de outro aplicativo (lista de compras): não alterar ao mexer nos apps de treino.
  - Avisos do advisor de segurança, ainda não tratados: `allowed_emails` e `workout_push_config` com RLS sem políticas; funções `SECURITY DEFINER` `is_allowed_user()` e `schedule_workout_rest_notification()` executáveis por `anon`/`authenticated`; `set_grocery_updated_at` sem `search_path` fixo; proteção contra senhas vazadas desligada. Qualquer correção exige autorização.
- **Node.js:** necessário para `node --check`; instalar a versão LTS se ainda não estiver disponível.

### Regra para alterações no banco de dados
- Consultas de leitura (listagens e `SELECT`) podem ser feitas para diagnóstico.
- Antes de qualquer alteração (DDL, `INSERT`, `UPDATE`, `DELETE`, migrações, políticas RLS, funções, Edge Functions ou configurações do Auth), apresente ao usuário o SQL ou a ação exata, as tabelas e usuários afetados e o efeito esperado, e aguarde autorização explícita daquela operação específica.
- Uma autorização vale somente para a operação apresentada; não se estende a mudanças posteriores.
- Nunca exclua, sobrescreva ou reinicialize registros de histórico, cargas, repetições, configurações, variações ou contas sem autorização específica.
