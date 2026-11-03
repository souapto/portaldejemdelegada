# Envio sem bloqueio e sem aviso falso de "perdeu a posse"

## Situação verificada
- Hoje só há **1 escala em aberto**: 8954909 (RE 133553-7, 7º BPM/I), no início do preenchimento e com atividade agora. Os 3 relatórios pendentes de antes (8898962, 8950268, 8952491) já foram enviados.
- Causa do aviso falso: o aparelho confere a posse a cada 10 s. Logo depois de "Confirmar e enviar", essa conferência encontra o relatório **já enviado** e abre a tela "outro aparelho assumiu", mesmo que tenha sido o próprio policial que enviou.
- O envio é recusado ("Posse do rascunho inválida") se o rascunho no servidor estiver em nome de outro aparelho ou tiver sido apagado, mesmo com o formulário completo no celular.

## O que muda
1. **Sem aviso falso durante/após o envio:** a conferência de posse pausa assim que o policial toca em "Confirmar e enviar" e não reabre a tela de posse enquanto o envio está em andamento ou depois de concluído.
2. **Relatório enviado por este aparelho:** se a conferência encontrar a escala já enviada, o sistema leva para a tela de sucesso (ou mostra "Relatório já enviado"), em vez de "perdeu a posse".
3. **Envio não bloqueado por posse:** se o rascunho não estiver mais vinculado a este aparelho (página antiga, atualização no meio, rascunho apagado), o envio segue em vez de recusar. O caso fica registrado no histórico de posses ("envio de aparelho diferente"), visível ao administrador. Continua bloqueado só se outro aparelho já **enviou** a escala (duplicado).
4. **Atualização no meio:** se o envio falhar por versão antiga, o sistema tenta recarregar a identificação do aparelho e reenviar sozinho uma vez, sem perder o preenchimento; só mostra o pedido de recarregar se isso falhar.
5. O código do relatório só é reservado depois das verificações, evitando códigos perdidos em envios recusados.

## Detalhes técnicos
- `novo-relatorio/index.tsx`: ref `enviandoRef`; o polling de `verificarPosseFn` retorna cedo se `submitting`/`enviandoRef`; `resp.enviado` vira estado "enviado" sem `setPosseTomada`.
- `relatorio.functions.ts` (`submitRelatorio`): trocar o `throw` de posse por registro de evento `envio_outro_aparelho` em `historico_posses`, usando RE do formulário quando não houver rascunho; mover `gerar_codigo_relatorio` para depois da checagem.
- Remover "posse" da lista `naoRetentar` só onde aplicável; manter duplicado/já enviado.
- Teste: caso de envio aceito com device diferente gravando o evento; polling não abre diálogo após envio.
