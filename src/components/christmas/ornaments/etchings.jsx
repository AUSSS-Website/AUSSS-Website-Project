// The small gold drawings etched into the baubles, one per committee and
// division. Each is drawn in a box 24 wide around its own centre (-12 to 12),
// in strokes only; Bauble.jsx gives them their gold and their weight.
export const ETCHINGS = {
  // SCOPE: a penguin (its members are the SCOPEnguins) in a small scarf.
  penguin: (
    <>
      <path d="M0-8.5C-5-8.5-6.2-2.5-6.2 2.5C-6.2 7-3.2 9 0 9C3.2 9 6.2 7 6.2 2.5C6.2-2.5 5-8.5 0-8.5Z" />
      <path d="M0-1.4C-2.6-1.4-3.4 1.6-3.4 3.6C-3.4 6-2 7 0 7C2 7 3.4 6 3.4 3.6C3.4 1.6 2.6-1.4 0-1.4Z" />
      <path d="M-1.1-4.4L0-3L1.1-4.4" />
      <path d="M-2.3-5.9h.01M2.3-5.9h.01" strokeWidth="1.6" />
      <path d="M-5.6-2Q0 0.3 5.6-2M3.6-1.2L5.2 2.6" />
    </>
  ),
  // SCORE: a research flask with a snowflake in it.
  flask: (
    <>
      <path d="M-2.8-9H2.8M-1.6-9V-3.4L-7 6.6Q-7.8 9-5.4 9H5.4Q7.8 9 7 6.6L1.6-3.4V-9" />
      <path d="M0 0.6V7.4M-3 2.3L3 5.7M3 2.3L-3 5.7" strokeWidth="0.9" />
    </>
  ),
  // SCOME: an academic laurel.
  laurel: (
    <>
      <path d="M-1.5 9C-7.5 7-9.5 1-7.5-6.5M1.5 9C7.5 7 9.5 1 7.5-6.5" />
      <path d="M-7.8-3.4L-4.6-4.6M-8.6 0.6L-5.2-0.2M-7.6 4.4L-4.6 2.8M-5 7.4L-2.8 5.2M7.8-3.4L4.6-4.6M8.6 0.6L5.2-0.2M7.6 4.4L4.6 2.8M5 7.4L2.8 5.2" />
      <path d="M0-6.5L0.9-4.2L3.3-4.2L1.4-2.7L2.1-0.4L0-1.8L-2.1-0.4L-1.4-2.7L-3.3-4.2L-0.9-4.2Z" strokeWidth="0.9" />
    </>
  ),
  // SCORP: an olive branch.
  olive: (
    <>
      <path d="M-8.5 7.5C-2 5.5 4.5 0.5 8.5-8" />
      <path d="M-4.6 6C-6 3.2-5 1-3.4 0.6C-2.4 2.6-2.8 4.8-4.6 6ZM0.4 3.2C-0.8 0.4 0.2-1.8 1.8-2.2C2.8-0.2 2.2 2 0.4 3.2ZM4.6-1C3.6-3.6 4.6-5.6 6.2-6C7 -4 6.4-2 4.6-1ZM-2 5.2C0.6 6.6 2.8 6 3.6 4.6C1.8 3.2-0.4 3.6-2 5.2ZM2.8 1.6C5.4 2.6 7.4 1.8 8 0.4C6.2-0.8 4.2-0.2 2.8 1.6Z" strokeWidth="0.9" />
    </>
  ),
  // SCOPH: a pulse that ends in a star.
  pulse: (
    <>
      <path d="M-10 3H-5.6L-3.6-2.6L-0.6 8L2 0.6H4.4" />
      <path d="M6.8-9L7.8-5.6L11-4.6L7.8-3.6L6.8-0.2L5.8-3.6L2.6-4.6L5.8-5.6Z" strokeWidth="0.9" />
    </>
  ),
  // SCORA: a ribbon.
  ribbon: <path d="M-4.6 9.5L3.2-3C5.4-6.6 3.4-9.5 0-9.5C-3.4-9.5-5.4-6.6-3.2-3L4.6 9.5" />,
  // PSD: an architect's star.
  star: (
    <>
      <path d="M0-9.5L2.4-2.4L9.5 0L2.4 2.4L0 9.5L-2.4 2.4L-9.5 0L-2.4-2.4Z" />
      <path d="M-5.6-5.6L5.6 5.6M5.6-5.6L-5.6 5.6" strokeWidth="0.7" />
    </>
  ),
  // PNSD: a pen's nib and a spark.
  nib: (
    <>
      <path d="M-1-9.5L4.6 1.6L1.6 8.5H-3.6L-6.6 1.6ZM-1-9.5V0.6" />
      <circle cx="-1" cy="2" r="1.3" />
      <path d="M8-8.5V-4.5M6-6.5H10" strokeWidth="0.9" />
    </>
  ),
  // CBSD: a compass rose.
  compass: (
    <>
      <circle r="9.5" strokeWidth="0.8" />
      <path d="M0-8L1.9-1.9L8 0L1.9 1.9L0 8L-1.9 1.9L-8 0L-1.9-1.9Z" />
    </>
  ),
  // RSD: a small constellation.
  constellation: (
    <>
      <path d="M-8 4.5L-3-1.5L1.5 2.5L6-5.5L9 1.5" strokeWidth="0.8" />
      <path d="M-8 4.5h.01M-3-1.5h.01M1.5 2.5h.01M9 1.5h.01" strokeWidth="2.6" />
      <path d="M6-8.5L6.8-6.3L9-5.5L6.8-4.7L6-2.5L5.2-4.7L3-5.5L5.2-6.3Z" strokeWidth="0.8" />
    </>
  ),
}

// Which etching each committee and division wears, by abbreviation.
export const ETCH_FOR = {
  SCOPE: 'penguin',
  SCORE: 'flask',
  SCOME: 'laurel',
  SCORP: 'olive',
  SCOPH: 'pulse',
  SCORA: 'ribbon',
  PSD: 'star',
  PNSD: 'nib',
  CBSD: 'compass',
  RSD: 'constellation',
}
