/** Authored line icons, one stroke and weight; decorative, so the control next to them carries the name. */
const PATHS = {
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0',
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM3 12h18M12 3c2.5 2.6 3.5 5.6 3.5 9s-1 6.4-3.5 9c-2.5-2.6-3.5-5.6-3.5-9s1-6.4 3.5-9z',
  users: 'M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.5 3.5 5.2',
  today: 'M3.5 6.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM3.5 10h17M8 2.5v4M16 2.5v4M9 15l2 2 4-4',
  history: 'M3.5 19.5h17M5 15l4-5 4 3 6-7',
  export: 'M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6',
  filter: 'M4 6.5h16M7 12h10M10 17.5h4',
  calendar: 'M3.5 6.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM3.5 10h17M8 2.5v4M16 2.5v4',
  report: 'M8.5 4.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-13a2 2 0 0 0-2-2h-1.5M9 3h6v3H9zM8.5 11h7M8.5 14.5h7M8.5 18h4',
  heart: 'M12 20c-4.6-3-8.5-6.3-8.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8.5 2.2C20.5 13.7 16.6 17 12 20zM6.5 12.5h3l1.5-2.5 2 4 1.5-1.5h3',
  drop: 'M12 3.5c3.2 4 6 7.3 6 10.7a6 6 0 0 1-12 0c0-3.4 2.8-6.7 6-10.7zM9.2 14.6a2.9 2.9 0 0 0 2.6 2.7',
  scale: 'M5.5 4.5h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2zM8 11a4 4 0 0 1 8 0zM12 11l1.6-2.2',
  pill: 'M4.6 12.4l7.8-7.8a4.24 4.24 0 0 1 6 6l-7.8 7.8a4.24 4.24 0 0 1-6-6zM8.5 8.5l7 7',
  print: 'M7 8.5v-5h10v5M7 17H5.5A1.5 1.5 0 0 1 4 15.5v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1.5 1.5 0 0 1-1.5 1.5H17M7 13.5h10v7H7z',
  link: 'M10.5 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M13.5 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2',
  download: 'M12 3.5V15M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15',
  share: 'M17 8.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5zM7 14.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5zM17 20.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5zM9.2 10.8l5.6-3.1M9.2 13.2l5.6 3.1',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  chevron: 'M9.5 6l6 6-6 6',
  down: 'M6 9.5l6 6 6-6',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
