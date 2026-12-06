//! Jejueo forms in Hangeul and in McCune–Reischauer romanization.
//!
//! The conjugator builds forms in the romanization of Yang, Yang and
//! O'Grady, one Latin letter (or digraph) per Hangeul letter, with hyphens
//! between morphemes: meog-eoms-jeo. [`to_hangeul`] spells them in Hangeul,
//! as the Jeju government orthography does (먹어ᇝ저):
//!
//! * each morpheme keeps its own spelling, so a suffix that starts with a
//!   vowel starts a new syllable with ㅇ (먹엇우다, 주엇저);
//! * a suffix with no vowel (-n, -s, -ms, -b, -lgeo's l) closes the syllable
//!   before it (간다, 팟저, 가ᇝ우다, 추립서, 갈거여);
//! * the prospective -k- opens the next syllable instead (데끼쿠과, 가켜);
//! * a stem that lost its final eu (singg-eoms) or i (dekky-eoms) joins the
//!   suffix's vowel (싱거ᇝ, 데껴ᇝ).
//!
//! [`mccune_reischauer`] then writes how that Hangeul is said, with the usual
//! sound changes (먹는가 mŏngnŭn'ga, 먹엇저 mŏgŏtchŏ). ㆍ, which standard
//! McCune–Reischauer doesn't cover, is written ă.

/// Letters of the romanization, longest first: (romanization, is vowel).
const LETTERS: &[(&str, bool)] = &[
    ("yae", true),
    ("yeo", true),
    ("wae", true),
    ("pp", false),
    ("tt", false),
    ("kk", false),
    ("jj", false),
    ("ss", false),
    ("ch", false),
    ("ng", false),
    ("ae", true),
    ("aw", true),
    ("ya", true),
    ("ye", true),
    ("yo", true),
    ("yu", true),
    ("wa", true),
    ("wo", true),
    ("we", true),
    ("wi", true),
    ("oe", true),
    ("ui", true),
    ("eo", true),
    ("eu", true),
    ("a", true),
    ("e", true),
    ("i", true),
    ("o", true),
    ("u", true),
    ("b", false),
    ("p", false),
    ("d", false),
    ("t", false),
    ("g", false),
    ("k", false),
    ("j", false),
    ("s", false),
    ("m", false),
    ("n", false),
    ("l", false),
    ("h", false),
    ("y", false), // a glide left at the end of a stem: dekky-eoms
];

#[derive(Debug, Clone, Default, PartialEq)]
struct Syllable {
    onset: String,
    vowel: String,
    coda: String,
}

fn letters(morpheme: &str) -> Option<Vec<(&'static str, bool)>> {
    let mut out = Vec::new();
    let mut rest = morpheme;
    while !rest.is_empty() {
        let &(l, v) = LETTERS.iter().find(|(l, _)| rest.starts_with(l))?;
        out.push((l, v));
        rest = &rest[l.len()..];
    }
    Some(out)
}

/// The syllables of one word (morphemes joined by hyphens).
fn syllables(word: &str) -> Option<Vec<Syllable>> {
    let mut syl: Vec<Syllable> = Vec::new();
    // A consonant waiting to open the next syllable (prospective -k-, the
    // g of singg-, the y of dekky-).
    let mut carry = String::new();
    let morphemes: Vec<&str> = word.split('-').filter(|m| !m.is_empty()).collect();
    for (mi, m) in morphemes.iter().enumerate() {
        let ls = letters(m)?;
        let has_vowel = ls.iter().any(|(_, v)| *v);
        let last_morpheme = mi + 1 == morphemes.len();
        if !has_vowel {
            // -k- before a vowel opens the next syllable: 쿠, 켜.
            let next_starts_with_vowel = morphemes
                .get(mi + 1)
                .and_then(|n| letters(n))
                .and_then(|l| l.first().map(|(_, v)| *v))
                .unwrap_or(false);
            if *m == "k" && next_starts_with_vowel && !syl.is_empty() {
                carry = "k".into();
                continue;
            }
            match syl.last_mut() {
                Some(last) => last.coda.push_str(&ls.iter().map(|(l, _)| *l).collect::<String>()),
                None => return None,
            }
            continue;
        }
        // Consonants before the first vowel.
        let first_v = ls.iter().position(|(_, v)| *v).unwrap();
        let lead: Vec<&str> = ls[..first_v].iter().map(|(l, _)| *l).collect();
        let mut onset = std::mem::take(&mut carry);
        match lead.len() {
            0 => {}
            1 => {
                if lead[0] == "y" {
                    onset.push('y');
                } else if onset.is_empty() {
                    onset = lead[0].into();
                } else {
                    return None;
                }
            }
            // -lgeo after a vowel: l closes the syllable before it.
            _ => {
                let (coda, on) = lead.split_at(lead.len() - 1);
                syl.last_mut()?.coda.push_str(&coda.concat());
                onset = on[0].into();
            }
        }
        // Inside the morpheme: V C V → V.CV, V C C V → VC.CV.
        let mut i = first_v;
        let mut cur = Syllable { onset, ..Default::default() };
        // A carried y glide joins the vowel: y + eo → yeo.
        if cur.onset.ends_with('y') {
            cur.onset.pop();
            let v = format!("y{}", ls[i].0);
            if !LETTERS.iter().any(|(l, isv)| *isv && *l == v) {
                return None;
            }
            cur.vowel = v;
        } else {
            cur.vowel = ls[i].0.into();
        }
        i += 1;
        loop {
            let mut cons = Vec::new();
            while i < ls.len() && !ls[i].1 {
                cons.push(ls[i].0);
                i += 1;
            }
            if i >= ls.len() {
                // End of the morpheme. A stem that lost its last vowel
                // (singg-, dekky-) hands its last consonant to the suffix
                // when two are left (ng + g) or it is the glide y.
                let next_vowel_initial = morphemes
                    .get(mi + 1)
                    .and_then(|n| letters(n))
                    .and_then(|l| l.first().map(|(_, v)| *v))
                    .unwrap_or(false);
                if cons.last() == Some(&"y") {
                    // dekky-: the consonant before the glide goes with it.
                    cons.pop();
                    carry = format!("{}y", cons.pop().unwrap_or(""));
                } else if next_vowel_initial && !last_morpheme {
                    // singg-: ng + g isn't a final cluster, so g goes on;
                    // the prospective -euk-'s k goes on too (먹으켜).
                    let cluster = cons.concat();
                    let not_a_coda = cons.len() >= 2 && cluster != "ms" && !CODAS.contains(&cluster.as_str());
                    if not_a_coda || cluster == "k" {
                        carry = cons.pop().unwrap().into();
                    }
                }
                cur.coda = cons.concat();
                syl.push(cur);
                break;
            }
            // Another vowel in the morpheme.
            let onset = if cons.is_empty() { String::new() } else { cons.pop().unwrap().to_string() };
            cur.coda = cons.concat();
            syl.push(cur);
            cur = Syllable { onset, vowel: ls[i].0.into(), coda: String::new() };
            i += 1;
        }
    }
    if !carry.is_empty() {
        return None;
    }
    Some(syl)
}

const ONSETS: [&str; 19] = ["g", "kk", "n", "d", "tt", "l", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const VOWELS: [&str; 21] = [
    "a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i",
];
const CODAS: [&str; 28] = [
    "", "g", "kk", "gs", "n", "nj", "nh", "d", "l", "lg", "lm", "lb", "ls", "lt", "lp", "lh", "m", "b", "bs", "s", "ss", "ng", "j",
    "ch", "k", "t", "p", "h",
];

fn hangeul_syllable(s: &Syllable) -> Option<String> {
    let o = ONSETS.iter().position(|x| *x == s.onset)?;
    let c = CODAS.iter().position(|x| *x == s.coda);
    if let (Some(v), Some(c)) = (VOWELS.iter().position(|x| *x == s.vowel), c) {
        let code = 0xAC00 + (o as u32 * 21 + v as u32) * 28 + c as u32;
        return char::from_u32(code).map(String::from);
    }
    // Old letters: conjoining jamo (ᄒᆞ, 어ᇝ).
    let mut out = String::new();
    out.push(char::from_u32(0x1100 + o as u32)?);
    out.push(match s.vowel.as_str() {
        "aw" => '\u{119E}',
        v => char::from_u32(0x1161 + VOWELS.iter().position(|x| *x == v)? as u32)?,
    });
    match s.coda.as_str() {
        "" => {}
        "ms" => out.push('\u{11DD}'),
        c => out.push(char::from_u32(0x11A8 + CODAS.iter().position(|x| *x == c)? as u32 - 1)?),
    }
    Some(out)
}

/// A form in Hangeul, or None if it can't be spelled (a typed word with
/// letters the romanization doesn't have).
pub fn to_hangeul(form: &str) -> Option<String> {
    form.split(' ')
        .map(|w| syllables(w)?.iter().map(hangeul_syllable).collect::<Option<String>>())
        .collect::<Option<Vec<_>>>()
        .map(|w| w.join(" "))
}

fn mr_vowel(v: &str) -> &'static str {
    match v {
        "a" => "a",
        "ae" => "ae",
        "ya" => "ya",
        "yae" => "yae",
        "eo" => "ŏ",
        "e" => "e",
        "yeo" => "yŏ",
        "ye" => "ye",
        "o" => "o",
        "wa" => "wa",
        "wae" => "wae",
        "oe" => "oe",
        "yo" => "yo",
        "u" => "u",
        "wo" => "wŏ",
        "we" => "we",
        "wi" => "wi",
        "yu" => "yu",
        "eu" => "ŭ",
        "ui" => "ŭi",
        "i" => "i",
        "aw" => "ă",
        _ => "?",
    }
}

/// A coda as said before a consonant or at the end of a word.
fn neutral(coda: &str) -> &'static str {
    match coda {
        "" => "",
        "g" | "kk" | "k" | "gs" | "lg" => "k",
        "n" | "nj" | "nh" => "n",
        "d" | "t" | "s" | "ss" | "j" | "ch" | "h" => "t",
        "l" | "ls" | "lt" | "lh" | "lb" => "l",
        "m" | "lm" | "ms" => "m",
        "b" | "p" | "bs" | "lp" => "p",
        "ng" => "ng",
        _ => "",
    }
}

/// An onset after a voiced sound (vowel, n, m, ng, l).
fn voiced_onset(o: &str) -> &'static str {
    match o {
        "g" => "g",
        "d" => "d",
        "b" => "b",
        "j" => "j",
        "l" => "r",
        _ => plain_onset(o),
    }
}

/// An onset at the start of a word or after k, t, p.
fn plain_onset(o: &str) -> &'static str {
    match o {
        "g" => "k",
        "kk" => "kk",
        "n" => "n",
        "d" => "t",
        "tt" => "tt",
        "l" => "r",
        "m" => "m",
        "b" => "p",
        "pp" => "pp",
        "s" => "s",
        "ss" => "ss",
        "" => "",
        "j" => "ch",
        "jj" => "tch",
        "ch" => "ch'",
        "k" => "k'",
        "t" => "t'",
        "p" => "p'",
        "h" => "h",
        _ => "?",
    }
}

/// The coda moved onto a following vowel (먹어 mŏgŏ, 엇우 ŏsu).
fn linked(coda: &str) -> (&'static str, &'static str) {
    match coda {
        "g" => ("", "g"),
        "kk" => ("", "kk"),
        "k" => ("", "k'"),
        "d" => ("", "d"),
        "t" => ("", "t'"),
        "s" => ("", "s"),
        "ss" => ("", "ss"),
        "j" => ("", "j"),
        "ch" => ("", "ch'"),
        "h" => ("", ""),
        "l" => ("", "r"),
        "b" => ("", "b"),
        "p" => ("", "p'"),
        "m" => ("", "m"),
        "n" => ("", "n"),
        "ng" => ("ng", ""),
        "ms" => ("m", "s"),
        "bs" => ("p", "s"),
        "gs" => ("k", "s"),
        "lg" => ("l", "g"),
        "lm" => ("l", "m"),
        "lb" => ("l", "b"),
        "nj" => ("n", "j"),
        _ => ("", ""),
    }
}

fn mr_word(syl: &[Syllable]) -> String {
    let mut out = String::new();
    for (i, s) in syl.iter().enumerate() {
        let prev = i.checked_sub(1).map(|p| &syl[p]);
        // The previous coda and this onset, together.
        let (coda_text, onset_text): (String, String) = match prev {
            None => (String::new(), if s.onset.is_empty() { String::new() } else { plain_onset(&s.onset).into() }),
            Some(p) if s.onset.is_empty() => {
                let (c, o) = linked(&p.coda);
                (c.into(), o.into())
            }
            Some(p) => {
                let c = neutral(&p.coda);
                let o = s.onset.as_str();
                match (c, o) {
                    ("", _) => (String::new(), voiced_onset(o).into()),
                    // h + lenis, lenis + h: aspirated.
                    ("t", "g") if p.coda == "h" => (String::new(), "k'".into()),
                    ("t", "d") if p.coda == "h" => (String::new(), "t'".into()),
                    ("t", "j") if p.coda == "h" => (String::new(), "ch'".into()),
                    ("k", "h") => (String::new(), "k'".into()),
                    ("t", "h") => (String::new(), "t'".into()),
                    ("p", "h") => (String::new(), "p'".into()),
                    // Nasalization.
                    ("k", "n" | "m") => ("ng".into(), o.into()),
                    ("t", "n" | "m") => ("n".into(), o.into()),
                    ("p", "n" | "m") => ("m".into(), o.into()),
                    ("k", "l") => ("ng".into(), "n".into()),
                    ("t", "l") => ("n".into(), "n".into()),
                    ("p", "l") => ("m".into(), "n".into()),
                    ("m" | "ng", "l") => (c.into(), "n".into()),
                    ("n", "l") | ("l", "n") | ("l", "l") => ("l".into(), "l".into()),
                    // After k, t, p: plain (tense) consonants; t + s is ss.
                    ("t", "s") => (String::new(), "ss".into()),
                    ("k" | "t" | "p", _) => (c.into(), plain_onset(o).into()),
                    // n + g: n'g, to keep it apart from ng.
                    ("n", "g") => ("n'".into(), "g".into()),
                    (_, _) => (c.into(), voiced_onset(o).into()),
                }
            }
        };
        out.push_str(&coda_text);
        out.push_str(&onset_text);
        out.push_str(mr_vowel(&s.vowel));
        if i + 1 == syl.len() {
            out.push_str(neutral(&s.coda));
        }
    }
    out
}

/// A form in McCune–Reischauer, from its Hangeul spelling.
pub fn mccune_reischauer(form: &str) -> Option<String> {
    form.split(' ')
        .map(|w| syllables(w).map(|s| mr_word(&s)))
        .collect::<Option<Vec<_>>>()
        .map(|w| w.join(" "))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spelling() {
        // Spellings from the Jeju government orthography.
        assert_eq!(to_hangeul("meog-da").unwrap(), "먹다");
        assert_eq!(to_hangeul("meog-eos-jeo").unwrap(), "먹엇저");
        assert_eq!(to_hangeul("jil-eos-u-da").unwrap(), "질엇우다");
        assert_eq!(to_hangeul("meog-eub-seo").unwrap(), "먹읍서");
        assert_eq!(to_hangeul("aj-ib-ne-kka").unwrap(), "앚입네까");
        assert_eq!(to_hangeul("dekki-k-u-gwa").unwrap(), "데끼쿠과");
        assert_eq!(to_hangeul("ga-ms-u-da").unwrap(), "\u{1100}\u{1161}\u{11DD}우다");
        assert_eq!(to_hangeul("haw-yeos-jeo").unwrap(), "\u{1112}\u{119E}엿저");
        assert_eq!(to_hangeul("dekky-eoms-ga").unwrap(), "데\u{1101}\u{1167}\u{11DD}가");
        assert_eq!(to_hangeul("singg-eos-jeo").unwrap(), "싱것저");
        assert_eq!(to_hangeul("ga-n-da").unwrap(), "간다");
        assert_eq!(to_hangeul("ga-lgeo-u-da").unwrap(), "갈거우다");
        assert_eq!(to_hangeul("meog-neu-n-ga").unwrap(), "먹는가");
        assert_eq!(to_hangeul("menggeu-neu-n-ga").unwrap(), "멩그는가");
        assert_eq!(to_hangeul("an meog-eos-jeo").unwrap(), "안 먹엇저");
        assert_eq!(to_hangeul("gobji-ji mal-la").unwrap(), "곱지지 말라");
        assert_eq!(to_hangeul("seolleu-la").unwrap(), "설르라");
        assert_eq!(to_hangeul("meog-eoms-u-da").unwrap(), "먹어\u{11DD}우다".replace("어\u{11DD}", "\u{110B}\u{1165}\u{11DD}"));
        assert_eq!(to_hangeul("meog-euk-yeo").unwrap(), "먹으켜");
        assert!(to_hangeul("xyz").is_none());
    }

    #[test]
    fn romanization() {
        let mr = |f: &str| mccune_reischauer(f).unwrap();
        assert_eq!(mr("meog-da"), "mŏkta");
        assert_eq!(mr("meog-eos-jeo"), "mŏgŏtchŏ");
        assert_eq!(mr("meog-eoms-jeo"), "mŏgŏmjŏ");
        assert_eq!(mr("ga-ms-u-da"), "kamsuda");
        assert_eq!(mr("meog-neu-n-ga"), "mŏngnŭn'ga");
        assert_eq!(mr("meog-eub-ne-da"), "mŏgŭmneda");
        assert_eq!(mr("jus-eon-ga"), "chusŏn'ga");
        assert_eq!(mr("ga-k-yeo"), "kak'yŏ");
        assert_eq!(mr("haw-yeos-u-da"), "hăyŏsuda");
        assert_eq!(mr("an meog-eos-jeo"), "an mŏgŏtchŏ");
        assert_eq!(mr("mos meog-eos-jeo"), "mot mŏgŏtchŏ");
        assert_eq!(mr("gal-as-jeo"), "karatchŏ");
        assert_eq!(mr("seolleu-la"), "sŏllŭra");
        assert_eq!(mr("sim-ub-ne-da"), "simumneda");
    }
}
