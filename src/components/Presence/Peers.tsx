import type { CSSProperties } from 'react';
import type { Peer } from './usePresence';

const colors = [
  'var(--blue)',
  'var(--mustard)',
  'var(--coral)',
  'var(--teal)',
  'var(--pink)',
  'var(--violet)',
];

function visible(value: number | null): value is number {
  return value !== null && value >= -0.05 && value <= 1.05;
}

/** Everyone else's pointer, drawn over the page where they have it. */
export default function Peers({ peers }: { peers: Peer[] }) {
  return (
    <div className="peers" aria-hidden="true">
      {peers.map(
        (peer) =>
          visible(peer.x) &&
          visible(peer.y) && (
            <svg
              key={peer.id}
              className="live-cursor"
              viewBox="0 0 16 20"
              style={
                {
                  left: `${peer.x * 100}%`,
                  top: `${peer.y * 100}%`,
                  color: colors[peer.color % colors.length],
                } as CSSProperties
              }
            >
              <path d="M1 1 L1 16 L5 12 L8 19 L11 17.6 L8 11 L14 11 Z" />
            </svg>
          ),
      )}
    </div>
  );
}
