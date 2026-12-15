export const JAR_THEMES = ['sauge', 'rose', 'jaune', 'lavande', 'bois'] as const;
export type JarTheme = (typeof JAR_THEMES)[number];

export const isJarTheme = (value: unknown): value is JarTheme =>
  (JAR_THEMES as readonly unknown[]).includes(value);
