# SEEDS: mapa do sistema atual e plano de recriação

Levantado em 23/12/2026 em https://controle-seeds-09176.goskip.app/ sem salvar, editar ou apagar nada.
Feito no Skip. O backend é PocketBase. Este arquivo não contém dados pessoais.

## Telas

| Rota | Tela | O que tem |
|---|---|---|
| `/login` | Login | email e senha |
| `/select-church` | Escolha de igreja | (só vista no código) |
| `/` | Painel | visão global ou por igreja; totais de Seeds, equipe, eventos, presenças, proporção; gráficos de frequência e crescimento; tabela por igreja |
| `/seeds` | Seeds | busca, filtros (11, 12, 13 anos, alérgicos, meninos, meninas), novo, importar, baixar modelo, exportar filtrados |
| `/equipe` | Equipe | busca, filtros (líderes, membros, EBM, TE), novo, importar, modelo CSV; coluna de frequência |
| `/eventos` | Eventos | calendário, próximos, passados, busca, novo |
| `/eventos/:id` | Detalhe do evento | (só vista no código) |
| `/eventos/:id/check-in` | Check-in de presença | (só vista no código) |
| `/dashboard-presenca` | Dashboard de presença | por igreja |
| `/admin/users` | Usuários | criar, editar, excluir; nível de acesso, status, igrejas associadas |
| `/admin/churches` | Igrejas | criar, editar, excluir; líderes e quantidades |

## Formulários

- **Seed:** nome*, nascimento, sexo, método de entrada (Kids 4, Novo Membro, Convidado por Membro), 2 responsáveis com telefone, alergia, medicação, observações, foto.
- **Membro da equipe:** nome*, nascimento*, função*, sexo*, telefone, mês/ano de entrada, foto, EBM* e TE* (Não feito, Em progresso, Completo).
- **Evento:** título*, data*, horário*, categoria* (Culto, Hangout, Show de Talentos, Reunião, Camp, Connection, Outro), local, descrição.
- **Usuário:** nome, email, senha (mínimo 8), nível (Usuário Padrão, Administrador Geral), status (Ativo, Inativo), igrejas associadas*.
- **Igreja:** nome, endereço, igreja host para eventos.

## Coleções no banco

`users`, `churches`, `church_users`, `seeds`, `team_members`, `events`, `attendances`

## Regras vistas no código do site

- Usuário Padrão escolhe a igreja ao entrar, não vê Usuários nem Igrejas e não cria eventos Camp ou Connection.
- Uma igreja pode ter uma "igreja host"; a host enxerga os Seeds e eventos das igrejas ligadas a ela.
- Check-in: presença de Seed, equipe ou visitante (nome digitado). Camp só lista Seeds importados para o evento. Há campos de participação e detalhes do talento.
- Importação: CSV separado por `;`, com a coluna `Igreja`. Seeds exigem Nome, DataNascimento, Responsavel1 e Telefone1. Equipe exige Nome e Nascimento (dd/mm/aaaa); EBM e TE aceitam Sim ou Cursando.
- Frequência em eventos: presenças consolidadas dos últimos 10 eventos. Proporção: Seeds por membro da equipe.

## Problemas no sistema atual

- O formulário grava a categoria `Show de Talentos`, mas o check-in compara com `Show de talentos`. A tela especial provavelmente não aparece.
- **A conferir (não testado):** o código tem uma função de cadastro aberto e define o nível de acesso pelo navegador. Se as regras do banco não bloquearem, alguém de fora pode criar uma conta, até de administrador.

## Ainda falta

- Conferir visualmente o detalhe do evento e o check-in.
- Testar com um Usuário Padrão.
- Fórmulas completas dos gráficos.

## Plano de recriação

1. Fechar os pontos acima.
2. Criar o banco no Supabase, com regras para cada usuário ver só as igrejas dele.
3. Criar o app (Next.js) na ordem: login e igrejas, Seeds, equipe, eventos e check-in, painéis, usuários.
4. Testar com dados fictícios.
5. Migrar os dados reais e publicar na Vercel.

## Cuidado com os dados

O sistema guarda dados de crianças: saúde (alergia, medicação), foto e telefone dos responsáveis. Isso é dado sensível pela LGPD. No sistema novo, o acesso precisa ser restrito no próprio banco, e os testes devem usar dados fictícios.

## Novidades pedidas (não existiam no sistema antigo)

- Fotos de Seeds e equipe.
- Trajetória de cada pessoa: visitante, Seed, Winner (automático aos 14 anos), mudança de sede, outra igreja, saída, retorno.
- Aba de visitantes com histórico.
- Squads: pequenos grupos por igreja, com reunião dentro dos eventos marcados como "tem squad".
- Relatórios do ano, por evento, da equipe e dos squads.

O banco em `supabase/migrations/0001_inicial.sql` ainda **não** inclui essas novidades.

### Regras que assumi e precisam de confirmação

- Confirmado: Winner é automático no aniversário de 14 anos.
- Confirmado: o tamanho do squad é o de Seeds cadastrados, comparado à média da igreja; falta não é desnível.
- Camp e Connection: eventos gerais, criados pelo administrador; cada igreja marca os seus Seeds.
- A confirmar: a frequência geral não considera Camp e Connection.

### Acrescentado depois

- Cada igreja liga ou desliga squads no cadastro. Os líderes dos squads são membros da equipe.
- Membro da equipe tem perfil com foto, data de entrada e presenças.
- Evento geral: cada igreja marca só os seus Seeds e a sua equipe.
- Relatório por evento em caixas e apresentação do ano (com opção de salvar em PDF).
