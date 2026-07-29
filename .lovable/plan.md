## Recomendação sobre janela de edição

Recomendo **manter o envio como definitivo** (sem janela de edição posterior), pelos seguintes motivos:

- O sistema já gera **código sequencial + hash SHA-256** no momento do envio para garantir integridade do relatório. Permitir edição após envio invalidaria esse mecanismo.
- Cada relatório é vinculado a assinaturas coletadas no dispositivo. Uma edição posterior obrigaria a recolher todas as assinaturas de novo — na prática é o mesmo que refazer.
- O admin já pode **excluir** um relatório enviado; se o policial precisar corrigir, basta pedir a exclusão e reenviar. Isso mantém o histórico auditável (quem excluiu, quando).
- Uma janela de edição “até o fim do serviço” abriria brecha para o policial alterar dados depois de fatos ocorridos no serviço (o que contraria o propósito do relatório).

Por isso o plano não cria janela de edição — apenas reforça o aviso antes de enviar.

## O que será feito

### 1. Diálogo de confirmação de envio (novo)

No botão **"Confirmar e enviar"** do preview do PDF (`src/routes/novo-relatorio/index.tsx`, ~linha 1654), em vez de disparar `onSubmit()` direto, abre-se um diálogo com:

- Título: **"Tem certeza que deseja enviar?"**
- Corpo em destaque (ícone de alerta):
  - "Ao enviar, **não será possível editar** o relatório."
  - "O envio deve ser feito **apenas ao final do serviço**, com todas as ocorrências e assinaturas já registradas."
  - "Se precisar corrigir algo depois, será necessário solicitar ao administrador a exclusão e refazer o preenchimento do zero (incluindo assinaturas)."
- Botões: **"Voltar e revisar"** (fecha) / **"Sim, enviar agora"** (executa `onSubmit()`).

Novo estado: `const [confirmEnvio, setConfirmEnvio] = useState(false);`

### 2. Aviso na tela inicial (RE + ID da escala)

Adicionar um alerta discreto porém visível, logo abaixo do formulário de RE/ID (~linha 1365 do mesmo arquivo):

> ⏰ **Preencha durante o serviço, envie apenas ao final.**
> Você pode iniciar agora e continuar depois no mesmo aparelho. Envie somente após concluir o serviço — depois de enviar não é possível editar.

### 3. Aviso na etapa de Revisão (etapa 8)

No topo do card da etapa 8 (Revisão / antes do botão de pré-visualização), incluir um bloco de aviso amarelo:

> ⚠️ **Este é o envio final.** Confirme que o serviço já terminou e que todos os dados e assinaturas estão corretos. Após o envio, o relatório não poderá ser editado.

## Arquivos alterados

- `src/routes/novo-relatorio/index.tsx`
  - Novo estado `confirmEnvio` e diálogo de confirmação.
  - Troca do `onClick={onSubmit}` do botão "Confirmar e enviar" por `onClick={() => setConfirmEnvio(true)}`.
  - Banner de aviso na tela inicial de RE + ID.
  - Bloco de aviso na etapa 8 (Revisão).

Nenhuma mudança em schema, servidor ou fluxo de dados — apenas UI e UX de confirmação.
