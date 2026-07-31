## Problema confirmado

O `DialogContent` base (`src/components/ui/dialog.tsx`, linha 41) é um bloco `fixed` centralizado **sem limite de altura e sem rolagem**:

```
fixed left-[50%] top-[50%] ... grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] ...
```

Quando a lista interna (ex.: os CPPs em `src/components/relatorio/cpp-picker.tsx`) é maior que a tela do celular, o conteúdo cresce para fora da viewport nas duas pontas e não há área rolável — por isso os últimos itens ficam inacessíveis, exatamente como no print.

## Correção proposta

**1. `src/components/ui/dialog.tsx` (correção global)**
- Limitar a altura do diálogo à viewport com margem segura: `max-h-[calc(100svh-2rem)]` (usa `svh` para não quebrar com a barra de endereço do Chrome/Safari mobile).
- Tornar o conteúdo rolável: `overflow-y-auto overscroll-contain` e rolagem suave em iOS.
- Isso corrige de uma vez todos os diálogos do sistema que tenham conteúdo longo.

**2. `src/components/relatorio/cpp-picker.tsx` (ajuste fino)**
- Estruturar o diálogo como coluna: cabeçalho fixo + área da lista com rolagem própria (`flex-1 min-h-0 overflow-y-auto`), para que o título "Selecionar CPP" e o botão "Trocar grupo" continuem visíveis enquanto o usuário rola a lista.
- Adicionar `pb` extra no fim da lista para o último item não colar na borda inferior.

**3. Varredura dos demais diálogos/sheets com listas longas**
- Conferir e aplicar o mesmo padrão onde houver listas: seletor de policial (`novo-relatorio/index.tsx`), tutorial (`tutorial-dialog.tsx`) e diálogos do painel admin — garantindo que nenhum use altura livre sem rolagem no mobile.

## Detalhes técnicos

- Uso de `svh` em vez de `vh` evita corte quando a barra do navegador móvel aparece/desaparece.
- `overscroll-contain` impede que a rolagem "vaze" para a página de trás no iOS.
- Nenhuma mudança de lógica de negócio: apenas layout/CSS.
