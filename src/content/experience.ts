export interface Job {
  period: string;
  title: string;
  company: string;
  href?: string;
  note: string;
}

export const jobs: Job[] = [
  {
    period: '2025 – now',
    title: 'Software Engineer',
    company: 'DigitalBeat',
    href: 'https://digibeat.com/',
    note: 'DB Games Grid, the Hard Rock Bet Mexico portal, edge services and automation tools for the team.',
  },
  {
    period: '2024 – 2025',
    title: 'Web operations',
    company: 'DigitalBeat',
    href: 'https://digibeat.com/',
    note: 'Campaign pages, QA and releases in Playtech CMS.',
  },
  {
    period: '2024',
    title: 'Web developer intern',
    company: 'The Rock Hotel',
    href: 'https://www.rockhotelgibraltar.com/',
    note: 'Turned the hotel’s Wall of Fame into a touchscreen web app.',
  },
  {
    period: '2023',
    title: 'Web developer intern',
    company: 'Informática CR',
    href: 'https://www.informaticacr.es/',
    note: 'A WordPress print-request and receipt system.',
  },
];
