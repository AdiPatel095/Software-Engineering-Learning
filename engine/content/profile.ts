// Who the learner is, in the few lines the tutor needs: the background it is told at the start of a thread, and
// the projects a "Project deep dive" can read. The web app (web/src/core/about.ts, the tutor screen) and the
// server (src/tutor.rs, src/main.rs, read as data like the curriculum) both use it.
//
// The public checkout ships it empty. Your own goes in the personal overlay, at
// `<overlay>/engine/content/profile.ts` (README, "Your own content"). Pure data: literals only.

/** A project the deep-dive tutor runs inside, so it can read the real code. */
export type DeepDiveProject = {
  /** The project folder's name: the T3 project whose workspace ends with `/<name>` is used. */
  name: string;
  /** Words in the deep dive's focus that pick this project. A project with none is the default. */
  words: string[];
  /** The folder the tutor runs in (a leading `~/` is the home folder). */
  dir: string;
  /** An environment variable that, when set, overrides `dir`. */
  env?: string;
};

export type Profile = {
  /** The name used when the learner has given none. Empty: none. */
  name: string;
  /** One line on the learner's work and education, as the tutor is told it. Empty: not given. */
  background: string;
  deepDive: {
    /** The mode's line on the tutor screen. */
    blurb: string;
    /** The focus box's placeholder. */
    placeholder: string;
    /** What the deep dive is on when no focus is given. */
    fallback: string;
    projects: DeepDiveProject[];
  };
};

export const PROFILE: Profile = {
  name: '',
  background: '',
  deepDive: {
    blurb: 'Grilled on a project of yours by a tutor that asks how it works and why.',
    placeholder: 'Your project, and the part to be grilled on',
    fallback: 'the project the learner knows best',
    projects: [],
  },
};
