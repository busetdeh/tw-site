import type { CommunityModerationRules } from "@/types/database";

export const PRESET_SARA_WORDS: string[] = [
  "adu domba",
  "rasis",
  "rasisme",
  "ujaran kebencian",
  "provokasi sara",
  "kafir",
  "pribumi",
  "non pribumi",
  "antek asing",
  "penistaan agama",
  "benci agama",
  "hina agama",
  "hina ras",
  "hina suku",
  "intoleran",
  "fanatik buta",
  "separatis",
  "teroris",
  "cina babi",
  "kadrun",
  "cebong",
  "kampret",
];

export const PRESET_PROFANITY_WORDS: string[] = [
  "anjing",
  "anjir",
  "anjay",
  "anjg",
  "anjrit",
  "babi",
  "bangsat",
  "bajingan",
  "keparat",
  "brengsek",
  "kampret",
  "kunyuk",
  "bedebah",
  "sialan",
  "bangke",
  "goblok",
  "tolol",
  "bego",
  "bodoh",
  "idiot",
  "dungu",
  "geblek",
  "oon",
  "goblog",
  "koplak",
  "sinting",
  "gila lu",
  "otak udang",
  "otak dengkul",
  "kontol",
  "kntl",
  "memek",
  "mmk",
  "pepek",
  "puki",
  "pukimak",
  "ngentot",
  "entot",
  "jembut",
  "jembud",
  "titit",
  "pantek",
  "pntk",
  "jancok",
  "jancuk",
  "dancok",
  "cok",
  "asu",
  "asuu",
  "kimak",
  "sundal",
  "lonte",
  "pelacur",
  "pecun",
  "jablay",
  "jalang",
  "perek",
  "bencong",
  "banci",
  "waria",
  "maho",
  "sange",
  "bokep",
  "porno",
  "colmek",
  "coli",
  "cuki",
  "cukimai",
  "taik",
  "tai",
  "ampas",
  "sampah lu",
  "bacot",
  "bcot",
  "congor",
  "cangkem",
  "matamu",
  "ndasmu",
  "mampus",
  "modar",
  "fuck",
  "fucking",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "dick",
  "pussy",
  "nigger",
  "faggot",
  "retard",
];

export const PRESET_SPAM_SCAM_WORDS: string[] = [
  "slot gacor",
  "judi online",
  "judol",
  "togel",
  "maxwin",
  "scatter hitam",
  "sbobet",
  "pragmatic play",
  "situs gacor",
  "depo murah",
  "wd cair",
  "scam",
  "penipu",
  "penipuan",
  "tipu",
  "pinjol ilegal",
  "dana kaget palsu",
];

export const DEFAULT_BLOCKED_WORDS: string[] = Array.from(
  new Set([
    ...PRESET_SARA_WORDS,
    ...PRESET_PROFANITY_WORDS,
    ...PRESET_SPAM_SCAM_WORDS,
  ])
);

export const DEFAULT_MODERATION_RULES: CommunityModerationRules = {
  id: "global",
  is_enabled: true,
  action_mode: "flag_warning",
  blocked_words: DEFAULT_BLOCKED_WORDS,
  warning_message:
    "Postingan Anda mengandung kata yang dibatasi oleh sistem moderasi komunitas (anti-SARA & etika diskusi).",
  updated_by: null,
  updated_at: "",
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[@]/g, "a")
    .replace(/[0]/g, "o")
    .replace(/[1!]/g, "i")
    .replace(/[3]/g, "e")
    .replace(/[4]/g, "a")
    .replace(/[5$]/g, "s")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Mengecek apakah teks mengandung kata/frasa dalam daftar blacklist.
 * Mendukung normalisasi sederhana (huruf besar/kecil, tanda baca, angka substitusi).
 */
export function findBlockedWords(
  content: string,
  blockedWords: string[]
): string[] {
  const normalizedContent = normalizeText(content);
  if (!normalizedContent || blockedWords.length === 0) return [];

  const matched = new Set<string>();
  for (const raw of blockedWords) {
    const clean = raw.trim();
    if (!clean) continue;
    const normWord = normalizeText(clean);
    if (!normWord) continue;

    if (normWord.includes(" ")) {
      if (normalizedContent.includes(normWord)) {
        matched.add(clean);
      }
    } else {
      const re = new RegExp(`(?:^|\\s)${escapeRegex(normWord)}(?:$|\\s)`, "i");
      if (re.test(normalizedContent)) {
        matched.add(clean);
      }
    }
  }
  return Array.from(matched);
}
