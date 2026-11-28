// strings/onboarding.ts: ES/EN strings owned by the onboarding role of the UI/UX redesign; i18n.ts merges them after the core dictionary.
// A key that already exists in i18n.ts is overridden here (the later spread wins), so the core file is never edited by a role.

export const EN = {} as const;

export const ES: Record<keyof typeof EN, string> = {};
