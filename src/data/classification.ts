import type { GamePlatform, GameVariant } from './schema';

export function classifyRelease(title: string, genres: unknown[] = [], knownSwitchSource = false): { platform: GamePlatform; variant: GameVariant } {
  const text = `${title} ${genres.filter((value): value is string => typeof value === 'string').join(' ')}`;
  const platform: GamePlatform = /\b(?:NSW2|NUP)\b|Nintendo\s+Switch\s*2/i.test(text)
    ? 'switch2' : /Nintendo\s+Switch(?!\s*2)/i.test(text) || knownSwitchSource ? 'switch' : 'unknown';
  let variant: GameVariant = 'unknown';
  if (/recomp/i.test(text)) variant = 'recomp';
  else if (/decomp(?:il(?:ed|ation)?)?|ship\s+of\s+harkinian/i.test(text)) variant = 'decomp';
  else if (/homebrew|хоумбрю|\bNRO\b|\bport\b|(?:^|[^\p{L}])порт(?:$|[^\p{L}])/iu.test(text)) variant = 'homebrew';
  else if (platform !== 'unknown') variant = 'standard';
  return { platform, variant };
}
