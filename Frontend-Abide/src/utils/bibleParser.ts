export const BIBLE_BOOKS = [
  { name: "Genesis", abbr: ["gen", "ge", "gn"] },
  { name: "Exodus", abbr: ["exo", "ex", "exod"] },
  { name: "Leviticus", abbr: ["lev", "le", "lv"] },
  { name: "Numbers", abbr: ["num", "nu", "nm", "nb"] },
  { name: "Deuteronomy", abbr: ["deut", "de", "dt"] },
  { name: "Joshua", abbr: ["josh", "jos", "jsh"] },
  { name: "Judges", abbr: ["judg", "jdg", "jg", "jdgs"] },
  { name: "Ruth", abbr: ["ruth", "ru", "rth"] },
  { name: "1 Samuel", abbr: ["1sam", "1sa", "1s", "1 sam", "1 samuel"] },
  { name: "2 Samuel", abbr: ["2sam", "2sa", "2s", "2 sam", "2 samuel"] },
  { name: "1 Kings", abbr: ["1kgs", "1ki", "1k", "1 kgs", "1 kings"] },
  { name: "2 Kings", abbr: ["2kgs", "2ki", "2k", "2 kgs", "2 kings"] },
  { name: "1 Chronicles", abbr: ["1chr", "1ch", "1 ch", "1 chronicles"] },
  { name: "2 Chronicles", abbr: ["2chr", "2ch", "2 ch", "2 chronicles"] },
  { name: "Ezra", abbr: ["ezra", "ezr"] },
  { name: "Nehemiah", abbr: ["neh", "ne"] },
  { name: "Esther", abbr: ["est", "esth"] },
  { name: "Job", abbr: ["job", "jb"] },
  { name: "Psalms", abbr: ["ps", "psa", "psalm", "psalms"] },
  { name: "Proverbs", abbr: ["prov", "pro", "pr"] },
  { name: "Ecclesiastes", abbr: ["eccl", "ecc"] },
  { name: "Song of Solomon", abbr: ["song", "so", "sos", "canticles"] },
  { name: "Isaiah", abbr: ["isa", "is"] },
  { name: "Jeremiah", abbr: ["jer", "je"] },
  { name: "Lamentations", abbr: ["lam", "la"] },
  { name: "Ezekiel", abbr: ["ezek", "eze"] },
  { name: "Daniel", abbr: ["dan", "da"] },
  { name: "Hosea", abbr: ["hos", "ho"] },
  { name: "Joel", abbr: ["joel", "jl"] },
  { name: "Amos", abbr: ["amos", "am"] },
  { name: "Obadiah", abbr: ["obad", "ob"] },
  { name: "Jonah", abbr: ["jonah", "jon"] },
  { name: "Micah", abbr: ["mic", "mi"] },
  { name: "Nahum", abbr: ["nah", "na"] },
  { name: "Habakkuk", abbr: ["hab", "ha"] },
  { name: "Zephaniah", abbr: ["zeph", "zep"] },
  { name: "Haggai", abbr: ["hag", "hg"] },
  { name: "Zechariah", abbr: ["zech", "zec"] },
  { name: "Malachi", abbr: ["mal", "ml"] },
  { name: "Matthew", abbr: ["mat", "matt", "mt"] },
  { name: "Mark", abbr: ["mark", "mrk", "mk", "mr"] },
  { name: "Luke", abbr: ["luke", "luk", "lk"] },
  { name: "John", abbr: ["john", "joh", "jn", "jhn"] },
  { name: "Acts", abbr: ["acts", "act", "ac"] },
  { name: "Romans", abbr: ["rom", "ro", "rm"] },
  { name: "1 Corinthians", abbr: ["1cor", "1co", "1 cor"] },
  { name: "2 Corinthians", abbr: ["2cor", "2co", "2 cor"] },
  { name: "Galatians", abbr: ["gal", "ga"] },
  { name: "Ephesians", abbr: ["eph", "ep"] },
  { name: "Philippians", abbr: ["phil", "php", "pp"] },
  { name: "Colossians", abbr: ["col", "co"] },
  { name: "1 Thessalonians", abbr: ["1thess", "1th", "1 thess"] },
  { name: "2 Thessalonians", abbr: ["2thess", "2th", "2 thess"] },
  { name: "1 Timothy", abbr: ["1tim", "1ti", "1 tim"] },
  { name: "2 Timothy", abbr: ["2tim", "2ti", "2 tim"] },
  { name: "Titus", abbr: ["titus", "tit"] },
  { name: "Philemon", abbr: ["philem", "phm"] },
  { name: "Hebrews", abbr: ["heb", "he"] },
  { name: "James", abbr: ["jas", "jm"] },
  { name: "1 Peter", abbr: ["1pet", "1pe", "1 pet", "1 pt"] },
  { name: "2 Peter", abbr: ["2pet", "2pe", "2 pet", "2 pt"] },
  { name: "1 John", abbr: ["1jn", "1jhn", "1 jo", "1 john"] },
  { name: "2 John", abbr: ["2jn", "2jhn", "2 jo", "2 john"] },
  { name: "3 John", abbr: ["3jn", "3jhn", "3 jo", "3 john"] },
  { name: "Jude", abbr: ["jude", "jud"] },
  { name: "Revelation", abbr: ["rev", "re"] },
];

// Regex to match Book Name Chapter:Verse
// Example: Mat 6:33, 1Cor 13:1, Song of Solomon 1:1
// We map all abbreviations and names from the BIBLE_BOOKS list dynamically or statically.
// Static is faster, so we generate a robust one:
export const BIBLE_REGEX = /\b(?:1\s?Sam(?:uel)?|2\s?Sam(?:uel)?|1\s?K(?:in)?gs|2\s?K(?:in)?gs|1\s?Chr(?:onicles)?|2\s?Chr(?:onicles)?|1\s?Cor(?:inthians)?|2\s?Cor(?:inthians)?|1\s?Thess(?:alonians)?|2\s?Thess(?:alonians)?|1\s?Tim(?:othy)?|2\s?Tim(?:othy)?|1\s?Pet(?:er)?|2\s?Pet(?:er)?|1\s?J(?:oh)?n|2\s?J(?:oh)?n|3\s?J(?:oh)?n|Song(?: of Solomon)?|Gen(?:esis)?|Exo(?:dus)?|Lev(?:iticus)?|Num(?:bers)?|Deut(?:eronomy)?|Josh(?:ua)?|Judg(?:es)?|Ruth|Ezra|Neh(?:emiah)?|Esth?(?:er)?|Job|Ps(?:alms?)?|Prov(?:erbs)?|Eccl(?:esiastes)?|Isa(?:iah)?|Jer(?:emiah)?|Lam(?:entations)?|Ezek(?:iel)?|Dan(?:iel)?|Hos(?:ea)?|Joel|Amos|Obad(?:iah)?|Jonah?|Mic(?:ah)?|Nah(?:um)?|Hab(?:akkuk)?|Zeph(?:aniah)?|Hag(?:gai)?|Zech(?:ariah)?|Mal(?:achi)?|Matt?(?:hew)?|M[ar]k|L[uk]e|J[oh]n|Acts?|Rom(?:ans)?|Gal(?:atians)?|Eph(?:esians)?|Phil(?:ippians)?|Col(?:ossians)?|Tit(?:us)?|Philem(?:on)?|Heb(?:rews)?|Jas|James|Jude|Rev(?:elation)?)\s?\d+:\d+\b/gi;

export const parseBibleReferences = (text: string) => {
  const references = [];
  let match;
  while ((match = BIBLE_REGEX.exec(text)) !== null) {
    references.push(match[0]);
  }
  return [...new Set(references)]; // Unique references
};
