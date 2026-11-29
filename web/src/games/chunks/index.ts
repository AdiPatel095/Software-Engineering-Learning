import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { parFor, type Sync } from './logic.ts';

export type Setup = ({ kind: 'sync' } & Sync) | { kind: 'both' };

const HINT = 'A list of hashes is small and costs one upload. It tells you which blocks the server lacks.';

const sync = (id: string, name: string, data: Sync, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: parFor(data),
  fair: 8,
  goal,
  how,
  hint,
  insight,
  setup: { kind: 'sync', ...data },
});

const game: GameDef<Setup> = {
  id: 'chunks',
  title: 'Chunks',
  pitch: 'Sync a changed file by sending only the blocks the server does not have.',
  track: 'system-design',
  unit: 'sd-classics',
  concepts: ['sd-design-dropbox'],
  minutes: 6,
  counts: ['upload', 'uploads'],
  aim: 'An upload is one block sent, one hash list compared, or one Done refused. Fewest wins.',
  levels: [
    sync(
      'one',
      'One block changed',
      { lacks: [5] },
      'A file sync: the file is 8 blocks, each named by its hash, and one changed since the last sync. Leave the server with the whole file in the fewest uploads.',
      'Tap a block on this device to upload it, or press Compare hashes. Press Done once the server has every block.',
      HINT,
      'A hash list costs one upload and shows that only block 5 differs: two uploads against eight.',
    ),
    sync(
      'three',
      'Three blocks changed',
      { lacks: [2, 5, 7] },
      'A file sync: the file is 8 blocks, each named by its hash, and three changed since the last sync. Leave the server with the whole file in the fewest uploads.',
      'Tap a block on this device to upload it, or press Compare hashes. Press Done once the server has every block.',
      HINT,
      'One list and three blocks: four uploads. The cost follows what changed, not the size of the file.',
    ),
    sync(
      'shift',
      'One byte at the front',
      { lacks: [1, 2, 3, 4, 5, 6, 7, 8], cuts: { fixed: [1, 2, 3, 4, 5, 6, 7, 8], content: [1] } },
      'A file sync: one byte was inserted at the front of an 8 block file. Choose how it is cut into blocks, then get the whole file to the server in fewest uploads.',
      'Tap Fixed size or By content before anything else. Then tap blocks to upload or press Compare hashes, and press Done at the end.',
      'With blocks of a fixed size, what happens to every boundary after the new byte?',
      'With fixed sizes the new byte pushed every boundary along, so all eight hashes changed. Cut where the content says, and only the first block was new.',
    ),
    sync(
      'shared',
      'Someone else has it',
      { lacks: [3, 6, 8] },
      'A file sync: this 8 block file is new to you, but some of its blocks are on the server from another user. Leave the server with the whole file, fewest uploads.',
      'Tap a block on this device to upload it, or press Compare hashes. Press Done once the server has every block.',
      HINT,
      'Five blocks are already stored under the same hashes and need not be sent. That is deduplication, and it comes from naming blocks by their content.',
    ),
    {
      id: 'both',
      name: 'Two edits, one file',
      par: 0,
      fair: 0,
      goal: 'A sync conflict: laptop and phone both edited version 7 offline, and the laptop has committed version 8. Decide what the server does with the phone\'s commit.',
      how: 'Tap Last save wins or Keep both, mark the conflict. The level ends on the choice that loses nobody\'s edit.',
      aim: 'Choosing a rule that loses an edit adds 5. None is best.',
      hint: 'The commit says which version it started from.',
      insight: 'The second commit named a base version that was no longer the newest, so it was kept as a conflict copy beside the first. Nobody\'s work vanished.',
      setup: { kind: 'both' },
    },
  ],
  lesson: {
    name: 'Hashed chunks: delta sync and dedup',
    principle:
      'Cut a file into blocks and name each block by the hash of its content. To sync, send the list of hashes and upload only the blocks the server lacks. The same names give deduplication for free. Blocks of a fixed size have a trap: one byte inserted at the front moves every boundary and changes every hash, so cut where the content says instead. Two edits of the same version are a conflict to keep, never to resolve silently.',
    interview:
      'Split metadata from bytes: a database for the catalog, blob storage for chunks. Upload in three steps: send the chunk hashes, get presigned URLs for the missing ones, commit the new version. Say the numbers: 5 MB chunks make a 50 GB file 10,000 parts. Then sync: a cursor into the change log, and a commit that carries its base version so the second writer gets a conflict copy.',
    code: `Version sync(File f, long baseVersion) {
  List<String> hashes = new ArrayList<>();
  for (Chunk c : chunker.cut(f)) // by content
    hashes.add(sha256(c.bytes));
  // one call: which of these do you lack?
  Set<String> missing = meta.missing(hashes);
  for (Chunk c : chunker.cut(f))
    if (missing.contains(sha256(c.bytes)))
      blob.put(presign(c), c.bytes);
  try {
    return meta.commit(
        f.id, baseVersion, hashes);
  } catch (StaleBase e) {         // someone
    return meta.conflictCopy(f, hashes);
  }                               // else won
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
