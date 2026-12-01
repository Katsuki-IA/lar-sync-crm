export const originsBefore = "['painel imobiliaria', 'painel corretor', 'portal corretor']";
export const originsAfter = "['painel imobiliaria', 'painel corretor', 'portal corretor', 'painel gestor']";

export function includeManagerPanel(condition) {
  if (!condition.includes('if (Number(company) !== 19) return origin === legacy;')) {
    throw new Error('Regra de empresa inesperada');
  }
  if (condition.includes(originsAfter)) return condition;
  if (!condition.includes(originsBefore)) throw new Error('Lista de origens inesperada');
  return condition.replace(originsBefore, originsAfter);
}
