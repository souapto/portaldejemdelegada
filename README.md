# Relatório Digital

Portal DJEM/Delegada

Crie uma aplicação web responsiva chamada Portal DJEM/Delegada.

Objetivo

O sistema será utilizado internamente para que policiais militares preencham digitalmente relatórios de serviço da DJEM e da Atividade Delegada.

O policial preencherá um formulário eletrônico baseado no modelo oficial de relatório e anexará o PDF da escala assinada.

Após o envio, o sistema deverá gerar automaticamente um PDF com o mesmo layout do documento oficial e armazenar ambos os arquivos.

O administrador apenas consultará os relatórios recebidos.

Não haverá fluxo de aprovação, rejeição ou edição pelo administrador.

Tecnologias

Utilize:

 React

 TypeScript

 Vite

 Tailwind CSS

 shadcn/ui

 Supabase

A aplicação deverá ser totalmente responsiva para celular e computador.

Autenticação

Utilizar Supabase Authentication.

Criar dois perfis:

Usuário

Policial responsável pelo preenchimento dos relatórios.

Administrador

Responsável apenas pela consulta dos relatórios enviados.

Criar uma tabela profiles, vinculada ao usuário autenticado, contendo:

 id

 nome

 RE

 posto_graduação

 perfil (usuario ou administrador)

 unidade

 criado_em

Banco de Dados

Criar as seguintes tabelas:

relatorios

Campos:

 id (UUID)

 codigo_relatorio (gerado automaticamente)

 numero_escala

 opm

 livro_id

 protocolo

 data_servico

 hora_inicio

 hora_termino

 oficiais

 pracas

 total_efetivo

 viaturas_4_rodas

 viaturas_2_rodas

 historico

 observacoes

 mapa_forca

 protocolo_resultado

 usuario_id

 criado_em

equipe

Relacionada ao relatório.

Campos:

 id

 relatorio_id

 posto_graduação

 RE

 nome

 telefone

distribuicao

Campos:

 id

 relatorio_id

 viatura

 equipe

 local

anexos

Campos:

 id

 relatorio_id

 tipo_arquivo

 caminho_storage

 criado_em

Storage

Criar dois buckets:

 relatorios_pdf

 escalas_assinadas

Segurança

Implementar Row Level Security.

Usuário:

 pode visualizar apenas os próprios relatórios.

Administrador:

 pode visualizar todos.

Navegação

Criar as páginas:

Login

Dashboard do Usuário

Menus:

 Novo Relatório

 Meus Relatórios

Dashboard do Administrador

Menus:

 Relatórios Recebidos

 Pesquisar

 Usuários

Layout

Visual moderno.

Interface institucional.

Tema claro.

Barra lateral.

Cabeçalho contendo:

Portal DJEM/Delegada

Nesta fase

NÃO criar ainda:

 formulário do relatório

 geração de PDF

 upload de arquivos

Criar apenas toda a estrutura da aplicação, autenticação, banco de dados, segurança, layout e navegação.

Após concluir

Ao finalizar, verificar se:

 todas as tabelas foram criadas corretamente;

 as políticas de segurança (RLS) estão funcionando;

 o login redireciona corretamente conforme o perfil do usuário;

 a estrutura está preparada para as próximas fases sem necessidade de refatoração.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://portaldejemdelegada.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b46f88c5-fb66-47ac-8660-92fbb4e5d484).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
