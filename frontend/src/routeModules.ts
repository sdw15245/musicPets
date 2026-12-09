// Route modules that load on demand but are fetched early when someone is likely to open them,
// so moving between the landing, analysis and result screens does not wait for a download.
export const loadAnalyzePage = () => import('./features/analysis/AnalyzePage')
export const loadResultPage = () => Promise.all([import('./features/result/ResultPage'), loadTasteNav()]).then(([page]) => page)
// The taste pages' SEED Tabs, fetched with the result page so the tabs rarely show their placeholder.
export const loadTasteNav = () => import('./features/result/TasteNav')
