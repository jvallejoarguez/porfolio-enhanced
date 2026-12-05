export interface Layer {
  key: 'interfaces' | 'backend' | 'realtime' | 'production';
  name: string;
  line: string;
  color: string;
  proof: string;
  link: { label: string; to: string };
}

// The four layers of the stack, in page order. The first three each get a
// chapter acted out by the hardware in the scene; the fourth introduces the
// work.
export const layers: Layer[] = [
  {
    key: 'interfaces',
    name: 'Interfaces',
    line: 'Web, native iOS, touchscreen kiosks',
    color: 'var(--blue)',
    proof:
      'DB Games Grid ships to six casino brands as one script: 27 kB gzipped, with no framework inside.',
    link: { label: 'DB Games Grid', to: '/work/db-games-grid/' },
  },
  {
    key: 'backend',
    name: 'Backend',
    line: 'Node and Python APIs, on my own server or on Cloudflare',
    color: 'var(--mustard)',
    proof:
      'Nosotros runs a Node.js API and PostgreSQL on a server I look after. At work I wrote Cloudflare Workers that build product cards from a data feed ahead of time and always serve the last good copy.',
    link: { label: 'Nosotros', to: '/work/nosotros/' },
  },
  {
    key: 'realtime',
    name: 'Real time',
    line: 'Live casino tables, multiplayer, offline sync',
    color: 'var(--teal)',
    proof:
      'Every El Impostor room is a Durable Object that holds the game state, the WebSockets and the round timers.',
    link: { label: 'El Impostor', to: '/work/el-impostor/' },
  },
  {
    key: 'production',
    name: 'Production',
    line: 'Six casino brands from one build, SEO, CI',
    color: 'var(--violet)',
    proof:
      'The same build runs Hard Rock Bet Mexico, NorthStar Bets, 888, RoyalsCasino, Galera.bet and Brasilbet.',
    link: { label: 'How it ships', to: '/work/db-games-grid/' },
  },
];
