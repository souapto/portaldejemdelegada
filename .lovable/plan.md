# Recomendação do MIKE TOOLS na tela "Relatório enviado"

## Como vai ficar (celular)

```text
┌─────────────────────────────────┐
│            ( ✓ )                │
│  Relatório enviado com sucesso  │
│ Guarde o protocolo abaixo...    │
│ ┌─────────────────────────────┐ │
│ │ PROTOCOLO DIGITAL  XXXX-... │ │
│ └─────────────────────────────┘ │
│ ┌─────────────────────────────┐ │
│ │ Código · Data · Hora        │ │
│ └─────────────────────────────┘ │
│ [ + Novo Relatório ]            │
│                                 │
│ ┌── RECOMENDAMOS ─────────────┐ │
│ │ 🛠  MIKE TOOLS               │ │
│ │ Ferramentas do PM em um só  │ │
│ │ lugar: consulte suas escalas│ │
│ │ DEJEM e Delegada, veja o    │ │
│ │ calendário de plantões,     │ │
│ │ lembretes e atalhos para a  │ │
│ │ intranet. Gratuito, sem     │ │
│ │ anúncios.                   │ │
│ │ [ Conhecer o MIKE TOOLS ↗ ] │ │
│ │ Projeto independente, sem   │ │
│ │ vínculo oficial com a PMESP.│ │
│ └─────────────────────────────┘ │
└─────────────────────────────────┘
```

- O cartão fica abaixo da confirmação, para não competir com o aviso de envio.
- Botão abre https://miketools.top/ em nova aba.
- Aparece para todos os batalhões.

## Detalhes técnicos
- Editar só `src/routes/novo-relatorio/sucesso.tsx`: adicionar cartão com ícone `Wrench`, texto e `<a href target="_blank" rel="noopener noreferrer">`.
- Conferir no navegador em celular e computador.
