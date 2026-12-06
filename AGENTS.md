<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Use o diálogo compartilhado de edição para listas administrativas de nome e ordem, garantindo comportamento consistente no celular.
- Ao criar um Documento CPP, crie também um Local de Emprego ativo com mesmo nome, grupo e unidade; edições e exclusões posteriores permanecem independentes.
- O painel administrativo usa a direção "Ações em destaque": Outfit/Figtree, menu por objetivo e acessos com descrição e resultado explícito, para orientar usuários iniciantes.
- Compartilhe a consulta em cache do perfil e das permissões entre a proteção das telas e o cabeçalho, evitando novas verificações a cada navegação.
- Use `relatorios.baixado_em` como fonte do estado de download; a auditoria permanece apenas como histórico detalhado, evitando varreduras a cada listagem.
- Sincronize `relatorios.dejem_subtipo` por unidade ao renomear uma categoria DEJEM, preservando filtros e agrupamentos históricos.
- Na folha de escala, só aplique a assinatura quando o RE selecionado for o comandante identificado no PDF; em troca ou dúvida, preserve o campo original em branco.
- Use a classificação da versão mais recente da escala como fonte do tipo de serviço e do grupo no relatório; seleção manual existe apenas para escala sem cadastro/classificação.
- Modele equipes RPM como linhas de uma moto e um policial, unidas por `grupo_equipe`, para preservar uma linha por moto no PDF e manter compatibilidade com viaturas.
- Apresente equipes RPM como blocos salvos: duas motos iniciais, local compartilhado, resumo recolhido e criação sequencial da próxima equipe, reduzindo ambiguidades no preenchimento.
- Use the shared assignment checker before leaving distribution and generating a preview; warn once per officer/report in the current session, then allow subsequent attempts without requiring complete assignment.
- Use the shared rank normalizer for PDF extraction and contaminated draft restoration; update matching assignment labels together to preserve officer assignments.
- Keep schedule version ranking in the shared browser-safe version module and calculate admin status before filtering/pagination, so admin history and officer downloads agree.
- Compare numeric schedule revisions only within the normalized filename family of the latest upload; renamed operations start a new sequence so an older operation cannot hide its replacement.
- Compute received-report absence counts with the shared strict-boolean counter over embedded `equipe(ausente)` in the existing scoped list query; avoid legacy `equipe(count)` because its total can mislabel present officers, and preserve pagination without per-report requests.
- Apply the absence quick filter through an embedded team existence filter before pagination in both listing and exports; keep quick-filter state in search parameters so combinations survive navigation.
- Use the shared bounded PDF download queue for individual and bulk schedule downloads, so each file retains its name and partial failures can be retried independently.
- Keep report composition metadata in service-only private storage and publish immutable PDF paths atomically; this preserves signed pages and prevents partial updates or signature disclosure.
- All report viewers, printing and downloads must resolve the persisted current PDF path; this prevents serving obsolete signed documents after schedule completion.
- Distinguish a schedule available in the report's unit from one included in its PDF; offer confirmed completion with the current registered version instead of requesting another upload.
- Identify the schedule commander by the labelled section's page coordinates and RE column, never PDF object order; exported PDFs may store the section title after its values.
- Normalize report text through the shared WinAnsi-safe PDF helper before measuring or drawing; unsupported input must not prevent PDF generation or modify stored data.
- Resolve public form data with the active unit link and scope draft keys by unit plus schedule code; identical codes must not mix battalions.
- Generate both static tutorial PDFs (user and admin) with scripts/gerar-tutoriais-pdf.py from shared tutorial content and captured fictitious screens; screen and download stay consistent.
- Preserve unit slugs in redirect search parameters so SSR redirects cannot lose the selected battalion.
- Authorize legacy uploaded schedule paths using service-only upload bindings, never editable draft payloads; polling must not expose device ownership identifiers.
- Use the shared report PDF filename helper for user attachments and individual/bulk report downloads; service metadata supplies standard names without internal upload identifiers.
- Use the shared report search filters with a separate empty team embed in both listing and exports; match any officer before pagination without duplicating reports, changing absence counts, or crossing unit scope.
- Return matching officers through a separate display embed filtered by the shared search predicate; show their names and REs without replacing the report's responsible officer or changing absence counts.
- Keep report and schedule retention cutoffs separate in the shared retention module; calendar-month calculations must clamp month-end dates, and purge callbacks must use the generated managed cron authenticator to prevent public deletion.
- Admin schedule uploads keep standard filenames untouched; non-standard names are rebuilt from the PDF text (`escala-dados-pdf.ts`) with the DEJEM group (or "DEJEM") or the asked Delegada operation as suffix, so all stored names share one pattern.
- Folder sync (escalas upload / pending reports save) uses `src/lib/pasta-sincronizacao.ts` with one-by-one Confirmar/Pular review, reusing the existing upload and download functions; it is optional and hidden where the browser lacks folder access, so manual flows stay unchanged. Each DEJEM subgroup (and Delegada) links once to its own folder, remembered per user in browser IndexedDB; one click scans all linked folders, each file inheriting its folder group. Pending reports reuse it (keys `relatorios:`), routed by `dejem_subtipo`.
