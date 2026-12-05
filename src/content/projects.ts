export interface ProjectLink {
  label: string;
  href: string;
}

export interface Project {
  slug: string;
  title: string;
  year: string;
  line: string;
  intro: string;
  image: string;
  fallbackImage: string;
  imageAlt: string;
  imageCaption?: string;
  /** Background behind the screenshot in the gallery and case study. */
  color: string;
  /** How the project appears in the homepage gallery; omitted means a text row. */
  layout?: 'wide' | 'half';
  /** Show the screenshot at its own size instead of stretching it to fit. */
  compact?: boolean;
  stack: string[];
  /** Public places to see it. Empty for work that only exists privately. */
  links: ProjectLink[];
  sections: { heading: string; text: string }[];
}

export const projects: Project[] = [
  {
    slug: 'db-games-grid',
    title: 'DB Games Grid',
    year: '2025 – now',
    line: 'The game catalogue on the Hard Rock Bet Mexico casino.',
    intro:
      'DB Games Grid is the part of an online casino where you search, filter and open games. It’s a set of web components that DigitalBeat adds to portals running on Playtech, with a configuration per brand. I took it over around version 1.4 and have been its main developer since. It’s on version 3 now.',
    image: '/img/db-games-grid.webp',
    fallbackImage: '/img/db-games-grid.jpg',
    imageAlt:
      'Casino page with three promotion banners, a row of category filters and a grid of game tiles',
    imageCaption:
      'The Hard Rock Bet Mexico casino on 22 September 2026, without the portal header. The grid is my work; the game art belongs to the studios.',
    color: 'var(--blue)',
    layout: 'wide',
    stack: [
      'TypeScript',
      'Web Components',
      'Vite',
      'Playtech APIs',
      'WebSockets',
    ],
    links: [
      { label: 'Hard Rock Bet Mexico', href: 'https://www.hardrockbet.mx' },
      { label: 'NorthStar Bets', href: 'https://www.northstarbets.ca' },
    ],
    sections: [
      {
        heading: 'What it does',
        text: 'Search, favourites, recently played, provider filters, jackpots, and live tables that update over WebSockets. The categories change depending on who is logged in. The same build runs on Hard Rock Bet Mexico and, with a different configuration, on NorthStar Bets, 888 (Arabic), RoyalsCasino, Galera.bet and Brasilbet.',
      },
      {
        heading: 'The portal around it',
        text: 'For Hard Rock Bet Mexico I also built the portal shell: route and theme set-up before the first paint, the header and mobile navigation, content that changes when you log in, and the hand-off between the casino and sportsbook pages.',
      },
      {
        heading: 'Keeping it light',
        text: 'The grid has to stay smooth on low-end phones. The tiles share one set of timers and caches, visual updates wait for the next animation frame, and only what’s on screen gets rendered.',
      },
      {
        heading: 'Taking the framework out',
        text: 'Versions 1 and 2 were written in Svelte. For version 3 I rewrote the grid as framework-free TypeScript custom elements. The script went from 140.6 kB to 84.1 kB, and from 46.7 kB to 27.4 kB gzipped.',
      },
      {
        heading: 'What I can’t show',
        text: 'The code, client data and contracts are private, so this page only uses the public site.',
      },
    ],
  },
  {
    slug: 'writ-in-water',
    title: 'Writ in Water',
    year: '2026 – now',
    line: 'A dark-fantasy action roguelite, built in the open on YouTube.',
    intro:
      'Writ in Water is a small 2D action roguelite for PC: dark fantasy, moonlit pixel art, sword combat one room at a time, and builds that change how you fight. I’m making it in Godot and telling the story of how on my YouTube channel, in Spanish.',
    image: '/img/writ-in-water.png',
    fallbackImage: '/img/writ-in-water.png',
    imageAlt:
      'Pixel-art key art: a pale mask lying among the roots of a dark, moonlit forest',
    imageCaption:
      'The title key art, drawn at the game’s own 320 × 180 resolution.',
    color: 'var(--coral)',
    layout: 'wide',
    stack: ['Godot 4', 'GDScript', 'Pixel art', 'Python tooling'],
    links: [
      {
        label: 'Watch the most-viewed devlog',
        href: 'https://youtu.be/cJJ62uArbOM',
      },
      {
        label: 'YouTube channel',
        href: 'https://www.youtube.com/@jvallejodev',
      },
    ],
    sections: [
      {
        heading: 'Where it is',
        text: 'The current beta has five zones and 41 rooms, sword combat with card families that change the build, an inn called Lanternrest with its own cast, and credited sound.',
      },
      {
        heading: 'How the project is run',
        text: 'The repository has over a thousand commits, a numbered log of every design decision with the reason behind it, research notes, and a written handoff for each build.',
      },
      {
        heading: 'In the open',
        text: 'The first video is “Mi videojuego con IA no es slop (o eso intento)”: making a game with AI tools without letting them make it for me. I use AI for research, art and code support and say so; the design decisions and the playtesting are mine.',
      },
    ],
  },
  {
    slug: 'el-impostor',
    title: 'El Impostor',
    year: '2025',
    line: 'A party game for 3 to 16 friends, played on their phones.',
    intro:
      'El Impostor is a social deduction game in Spanish. Everyone gets the same secret word except one player, the impostor, who has to bluff their way through. Someone creates a room, friends join with the code, and nobody needs an account.',
    image: '/img/el-impostor.avif',
    fallbackImage: '/img/el-impostor.jpg',
    imageAlt:
      'El Impostor home screen: a chunky white logo on a violet background, “Todos reciben la misma palabra menos el impostor”, and buttons to create a room or join with a code',
    color: 'var(--mustard)',
    layout: 'half',
    stack: [
      'React',
      'Vite',
      'Cloudflare Workers',
      'Durable Objects',
      'WebSockets',
    ],
    links: [
      { label: 'Play it', href: 'https://juegoimpostor.app/' },
      {
        label: 'Source',
        href: 'https://github.com/jvallejoarguez/el_Impostor',
      },
    ],
    sections: [
      {
        heading: 'One room, one object',
        text: 'Each room is a Cloudflare Durable Object. It holds the game state, the WebSocket connections and the round timers, so every player sees the same game and the server decides what happens next.',
      },
      {
        heading: 'Keeping the secret',
        text: 'The server sends the public state to everyone and the secret word only to the players who should have it. Opening the browser’s dev tools won’t tell you who the impostor is.',
      },
      {
        heading: 'Phones drop out',
        text: 'Phones lock and change networks mid-round. Each player keeps an identity they can reconnect with, and server alarms move the round on if someone goes quiet, so one bad connection doesn’t stop the game.',
      },
    ],
  },
  {
    slug: 'nosotros',
    title: 'Nosotros',
    year: '2025',
    line: 'A private app for two: shared calendar, photos and lists.',
    intro:
      'Nosotros (“us” in Spanish) is an app for two people to share a calendar, photos, lists, moods, memories and a few games. It installs like a phone app and isn’t public, so there’s a short demo video instead.',
    image: '/img/nosotros.avif',
    fallbackImage: '/img/nosotros.png',
    imageAlt:
      'Nosotros illustration: two chinchillas, one with a flower and one with a bow tie',
    color: 'var(--pink)',
    layout: 'half',
    compact: true,
    stack: ['Next.js', 'React', 'Node.js', 'PostgreSQL', 'Drizzle', 'Zod'],
    links: [
      {
        label: 'Watch the demo',
        href: 'https://youtube.com/shorts/zm5x7qSL5IQ?feature=share',
      },
    ],
    sections: [
      {
        heading: 'How it’s built',
        text: 'A Next.js frontend and a Node.js API in one repository. They share Zod schemas and TypeScript types, so both sides agree on what the data looks like. The frontend is hosted; the API and PostgreSQL run on a server I look after, reached through a Cloudflare tunnel.',
      },
      {
        heading: 'Why self-hosted',
        text: 'It holds personal photos and memories, and I wanted that data on a machine I control.',
      },
    ],
  },
  {
    slug: 'gym-recomp',
    title: 'Gym Recomp',
    year: '2026',
    line: 'A native iPhone app for my own training plan, with no backend and no account.',
    intro:
      'Gym Recomp is a private iPhone app for my own training plan. It is native Swift: SwiftUI for the interface, SwiftData for storage, and HealthKit to read and write workouts. Everything stays on the phone.',
    image: '/img/gym-recomp.webp',
    fallbackImage: '/img/gym-recomp.png',
    imageAlt:
      'Gym Recomp app icon: a barbell under a rising blue bar chart, with a heartbeat line beneath',
    imageCaption:
      'The app icon. The app itself is private, so there is no link.',
    color: 'var(--text)',
    compact: true,
    stack: ['Swift', 'SwiftUI', 'SwiftData', 'HealthKit'],
    links: [],
    sections: [
      {
        heading: 'One tap per set',
        text: 'A workout runs on one screen with a total timer and a rest timer. Each set is a single tap, filled in from the last time, with quick changes for reps, weight and effort, and an undo.',
      },
      {
        heading: 'Apple Health',
        text: 'It reads cycling workouts, active energy, heart rate and body mass from HealthKit, and writes strength workouts back. If permission is denied it says so and carries on with manual check-ins.',
      },
      {
        heading: 'Progression',
        text: 'For each exercise it shows the last performance, a suggested next step, the best weight and reps, and an estimated one-rep max.',
      },
    ],
  },
  {
    slug: 'morrow-lab',
    title: 'Morrow Lab',
    year: '2026',
    line: 'Eleven front-end tickets to practise on, worked entirely in the browser.',
    intro:
      'Morrow Lab is a practice track I built for front-end developers. Each exercise opens as a ticket with an editor, a live preview and automated checks, all in the browser. The company, its tools and its data are invented.',
    image: '/img/morrow-lab.webp',
    fallbackImage: '/img/morrow-lab.jpg',
    imageAlt:
      'Morrow Lab workspace: a ticket on the left, a code editor in the middle, a live preview of a landing page on the right and a checks panel below',
    imageCaption:
      'The first exercise. The lab is private, so there is no link.',
    color: 'var(--blue)',
    stack: ['React', 'Vite', 'CodeMirror', 'Cloudflare D1', 'Drizzle'],
    links: [],
    sections: [
      {
        heading: 'Tickets that read like real work',
        text: 'Every exercise has a reporter, a description, acceptance criteria and attachments. The harder ones start from a customer report with no technical detail, and part of the task is asking the right questions and writing down what is still unknown.',
      },
      {
        heading: 'The workspace',
        text: 'The editor holds the exercise files. The preview runs them at phone, tablet and desktop widths, with controls to act out the scenario. The checks open each scenario in a fresh hidden page and test the behaviour the ticket describes, not how the code was written.',
      },
      {
        heading: 'Where the problems come from',
        text: 'The tickets go from a landing page to an investigation into a broken sign-up: handoffs, tracking, state that has to survive a registration, navigation in a single-page app. Each is an independent reproduction with invented names, interfaces and data.',
      },
    ],
  },
  {
    slug: 'lineup',
    title: 'LineUp',
    year: '2024',
    line: 'A task list and a focus timer on one screen. Prototype.',
    intro:
      'LineUp was an experiment: put the task list and the focus timer on the same screen, and show AI planning suggestions next to the tasks they’re about.',
    image: '/img/lineup.avif',
    fallbackImage: '/img/lineup.jpg',
    imageAlt: 'LineUp dashboard with a task list and a focus timer',
    color: 'var(--violet)',
    stack: ['React', 'TypeScript', 'Supabase', 'Tailwind CSS'],
    links: [
      { label: 'Open the prototype', href: 'https://lineupai.vercel.app/' },
      {
        label: 'Source',
        href: 'https://github.com/jvallejoarguez/lineup-code',
      },
    ],
    sections: [
      {
        heading: 'Status',
        text: 'It stayed a prototype. Tasks are saved in Supabase, and both the demo and the source are public.',
      },
    ],
  },
  {
    slug: 'icloud-passwords-plus',
    title: 'iCloud Passwords+',
    year: '2026',
    line: 'A patch that fixes Apple’s password extension for Brave and Chrome.',
    intro:
      'iCloud Passwords+ is a patch for Apple’s iCloud Passwords extension on Brave and other Chromium browsers. It gives the extension a popup that looks like the rest of macOS, suggests strong passwords without opening the Passwords app, and fixes a set of bugs. It doesn’t contain Apple’s code: a build script downloads the official extension and applies the changes.',
    image: '/img/icloud-passwords-plus.png',
    fallbackImage: '/img/icloud-passwords-plus.png',
    imageAlt:
      'iCloud Passwords+ popup in light mode: a blurred strong password with a Copy button, three saved accounts and a “Use Strong Password” link',
    imageCaption: 'The popup in light mode. The accounts are examples.',
    color: 'var(--teal)',
    compact: true,
    stack: ['JavaScript', 'Chrome extensions', 'Native messaging', 'Node.js'],
    links: [
      {
        label: 'Source',
        href: 'https://github.com/jvallejoarguez/icloud-passwords-plus',
      },
    ],
    sections: [
      {
        heading: 'Patching code I don’t own',
        text: 'The build downloads the extension from the Chrome Web Store, formats Apple’s minified code with a pinned Prettier version so the patch has readable context, and applies it. It keeps Apple’s extension ID, so the macOS password helper accepts it like the store version. If Apple changes the code enough that the patch no longer applies, the build stops and leaves the installed copy alone.',
      },
      {
        heading: 'Strong passwords',
        text: 'On sign-up and change-password forms it offers a strong password in Safari’s format, generated locally with crypto.getRandomValues. If the site’s password rules or maxlength don’t allow that format, it generates one that fits. Apple’s own fill and save flow stores it in iCloud Keychain, and it’s only offered once the extension is paired, so it never creates a password that can’t be saved.',
      },
      {
        heading: 'Bugs fixed',
        text: 'The popup re-rendered whenever it got focus back, wiping a half-typed code, and every iframe on the page raced to draw into it. The in-page list ran a busy loop while open, broke on usernames with & or #, and threw on any password field with a passwordrules attribute, because Apple’s build calls a function it never ships.',
      },
    ],
  },
];

export function getProject(slug: string | undefined) {
  return projects.find((project) => project.slug === slug);
}
