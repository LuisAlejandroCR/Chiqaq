// strings/levels.ts: ES/EN strings owned by the levels role of the UI/UX redesign; i18n.ts merges them after the core dictionary.
// A key that already exists in i18n.ts is overridden here (the later spread wins), so the core file is never edited by a role.

export const EN = {
  'levels.l3.q': 'Is the Huánuco signature more than chance?',
  'levels.l3.reach': 'Tried, and the control showed the rule is too permissive.',
  'levels.l3.nb': 'Findings here; validation in the notebook.',
  'levels.l2.q': 'Which khipus show patterns compatible with the model?',
  'levels.l2.reach': 'The order is shown, but none survives BH.',
  'levels.l1.q': 'Which khipus resemble a given one?',
  'levels.l1.reach': 'Search and compare any khipu of the corpus.',
  'levels.colab.run': 'Run the validation in Colab',
  'levels.colab.ipynb': 'View the .ipynb on GitHub',
  'levels.colab.soon': 'available once the repository is public',
  'levels.stop': '{label} · {level}',
} as const;

export const ES: Record<keyof typeof EN, string> = {
  'levels.l3.q': '¿Es la firma de Huánuco más que azar?',
  'levels.l3.reach': 'Se intentó y el control mostró que la regla es demasiado permisiva.',
  'levels.l3.nb': 'Hallazgos aquí; validación en el notebook.',
  'levels.l2.q': '¿Qué khipus muestran patrones compatibles con el modelo?',
  'levels.l2.reach': 'El orden se muestra, pero ninguno sobrevive a BH.',
  'levels.l1.q': '¿Qué khipus se parecen a uno dado?',
  'levels.l1.reach': 'Buscar y comparar cualquier khipu del corpus.',
  'levels.colab.run': 'Correr la validación en Colab',
  'levels.colab.ipynb': 'Ver el .ipynb en GitHub',
  'levels.colab.soon': 'disponible cuando el repositorio sea público',
  'levels.stop': '{label} · {level}',
};
