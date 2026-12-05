// One switch per showstopper feature. Set any of them to false to turn it off;
// docs/SHOWSTOPPER.md lists what each one does.
export const FEATURES = {
  titles: true, // the Barkeep's names for thieves, by casks robbed
  directorsCut: true, // the longer physics heist cinematic (falls back to the original)
  coldOpen: true, // the title cinematic, once per session
  livingProof: true, // live stats strip and heist ticker on the title screen
  score: true, // the adaptive tavern score and the brass sound lever
} as const;
