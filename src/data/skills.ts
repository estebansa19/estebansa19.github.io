/** The only values a job's `stack` may use; src/content.config.ts enforces it. */
export const SKILL_GROUPS = [
  {
    label: 'Languages & frameworks',
    ink: 'accent',
    items: ['Ruby', 'Ruby on Rails', 'RSpec', 'ViewComponents', 'TypeScript', 'JavaScript', 'React', 'Next.js'],
  },
  {
    label: 'Data & infrastructure',
    ink: 'petrol',
    items: ['PostgreSQL', 'MySQL', 'Redis', 'Elasticsearch', 'Sidekiq', 'Docker', 'Google Cloud', 'AWS'],
  },
  {
    label: 'AI tooling',
    ink: 'ochre',
    items: ['Claude Code', 'Cursor', 'MCP', 'AI Agents'],
  },
] as const;

export type Skill = (typeof SKILL_GROUPS)[number]['items'][number];

export const SKILLS: Skill[] = SKILL_GROUPS.flatMap((group) => group.items);

/** The color token each skill's threads are drawn in. */
export const inkOf = (skill: Skill): string =>
  `var(--${SKILL_GROUPS.find((group) => (group.items as readonly Skill[]).includes(skill))!.ink})`;
