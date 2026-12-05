// Words that carry no strategic meaning in a short survey answer. Plain data: extend freely.
export const STOPWORDS = new Set(`
a about above across after again against all also am an and any are around as at be because been before being
below between both but by can could did do does doing done down during each either else even ever every few
for from further get gets getting go going got had has have having he her here hers him his how i if in into
is it its itself just keep let lets like make makes making many may me might more most much must my need needs
no nor not now of off on once one only or other our ours ourselves out over own per put really same say she
should so some such than that the their them then there these they thing things this those through to too
under until up upon us very via want was way we well were what when where which while who whom why will with
within without would yes yet you your
quarter quarters q1 q2 q3 q4 year years h1 h2 next this-quarter month months week weeks
team teams company focus focused priority priorities goal goals metric metrics risk risks biggest top main
single key number one two three first important most-important actually basically probably think believe
sure clearly obviously stuff lot lots bit really new
`.trim().split(/\s+/));

/** Answers that mean "I don't know" or nothing at all. Compared after lowercasing and trimming punctuation. */
export const NON_ANSWERS = new Set([
  '', 'n/a', 'na', 'none', 'nothing', 'no idea', 'not sure', 'unsure', 'unknown', 'dont know', "don't know", 'do not know',
  'idk', 'dunno', 'tbd', 'tbc', '?', '??', '???', '-', '--', 'pass', 'skip', 'no answer', 'not clear', 'unclear',
  'no clue', 'good question', 'hard to say',
]);
