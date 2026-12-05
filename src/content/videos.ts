export interface Video {
  id: string;
  title: string;
  length: string;
}

// The two devlogs shown on the home page: the most watched, then the latest.
export const videos: Video[] = [
  {
    id: 'cJJ62uArbOM',
    title: 'Mi mayor problema haciendo mi juego con IA',
    length: '14 min',
  },
  {
    id: '5CQzKnXcKps',
    title:
      'Si la IA hace juegos en 1 prompt, ¿por qué llevo más de 2 meses con mi juego?',
    length: '15 min',
  },
];

export const videoUrl = (video: Video) => `https://youtu.be/${video.id}`;

/** The video's own thumbnail, served by YouTube. */
export const videoThumbnail = (video: Video) =>
  `https://i.ytimg.com/vi/${video.id}/maxresdefault.jpg`;
