import type { CommunityModerationRules } from "@/types/database";

export const DEFAULT_BLOCKED_WORDS: string[] = [
  "adu domba",
  "rasis",
  "ujaran kebencian",
  "provokasi sara",
  "slot gacor",
  "judi online",
  "togel",
  "scam",
];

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
