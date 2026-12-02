import { EMBUSEN, Kata, KataLink, KataRecord } from '../models/kata.model';

/** "Heian Shodan" -> "heian-shodan" (auch für die Migration alter, namensbasierter Einstellungen). */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '–';
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')} min`;
}

function channelSearch(channel: string, query: string): string {
  return `https://www.youtube.com/@${channel}/search?query=${encodeURIComponent(query)}`;
}

export function buildLinks(r: KataRecord): KataLink[] {
  return [
    {
      label: 'Video DKV (Karamitsos)',
      url: r.urlDKV || channelSearch('BudocenterKaramitsos', r.name),
      kind: 'video',
      isSearch: !r.urlDKV,
    },
    {
      label: 'Video JKA',
      url: r.urlJKA || channelSearch('japankarateassociation2049', r.name),
      kind: 'video',
      isSearch: !r.urlJKA,
    },
    {
      label: 'Bunkai',
      url:
        r.urlBunkai ||
        `https://www.youtube.com/results?search_query=${encodeURIComponent(`${r.name} Bunkai Shotokan`)}`,
      kind: 'video',
      isSearch: !r.urlBunkai,
    },
    {
      label: 'Ablauf (PDF, Pflüger)',
      url: r.pdf || `pdf/${r.name.replace(/ /g, '_')}.pdf`,
      kind: 'pdf',
      isSearch: false,
    },
  ];
}

export function isKataRecord(v: unknown): v is KataRecord {
  if (!v || typeof v !== 'object') return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r['id'] === 'string' &&
    typeof r['name'] === 'string' &&
    typeof r['kanji'] === 'string' &&
    typeof r['movements'] === 'number' &&
    typeof r['durationSec'] === 'number' &&
    typeof r['embusen'] === 'string' &&
    r['embusen'] in EMBUSEN
  );
}

export function toKata(r: KataRecord): Kata {
  return {
    ...r,
    meaning: r.meaning ?? '',
    info: r.info ?? '',
    durationLabel: formatDuration(r.durationSec),
    links: buildLinks(r),
  };
}
