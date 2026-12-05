import { Fragment } from 'react';

/**
 * Wraps each word in a mask so a heading can rise into place word by word.
 * Put `data-split` on the heading; Page animates every one it finds.
 */
export function Split({ children }: { children: string }) {
  const words = children.split(' ');
  return words.map((word, index) => (
    <Fragment key={index}>
      <span className="w">
        <span className="w__i">{word}</span>
      </span>
      {index < words.length - 1 && ' '}
    </Fragment>
  ));
}

/** Plain per-word spans, for text that lights up as it is scrolled through. */
export function Words({ children }: { children: string }) {
  const words = children.split(' ');
  return words.map((word, index) => (
    <Fragment key={index}>
      <span className="sw">{word}</span>
      {index < words.length - 1 && ' '}
    </Fragment>
  ));
}
