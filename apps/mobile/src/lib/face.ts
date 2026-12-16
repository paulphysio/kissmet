// Face reading (traditional Chinese mian xiang), the safe way:
//  - guided: you pick your face shape and features yourself (free, offline);
//    for someone else, you answer from what you know, with their OK;
//  - selfie: only on your own profile, read once by the chat server, never saved.
// Readings talk about personality only, never looks.
export type FaceElement = "wood" | "fire" | "earth" | "metal" | "water";
export type FaceFeatureKey = "shape" | "brows" | "eyes" | "nose" | "lips";
export interface FaceFeature { seen: string; meaning: string }
export interface FaceReading {
  element: FaceElement;
  shape: FaceFeature; brows: FaceFeature; eyes: FaceFeature; nose: FaceFeature; lips: FaceFeature;
  verdict: string;
  tip: string;
}
export interface SavedFace { reading: FaceReading; source: "guided" | "selfie"; taken: string }

export const ELEMENT_GLYPH: Record<FaceElement, string> = { wood: "木", fire: "火", earth: "土", metal: "金", water: "水" };

export const FACE: Record<FaceElement, { title: string; about: string; tip: string }> = {
  wood: { title: "The Wood Face", about: "A grower. Ambitious, principled, always reaching for the next level.",
    tip: "Pick one goal and give it 20 minutes a day this week, no more, no less." },
  fire: { title: "The Fire Face", about: "A spark. Passionate, expressive, and impossible to ignore in a room.",
    tip: "Before reacting this week, count to five. Then say the true thing, kindly." },
  earth: { title: "The Earth Face", about: "A rock. Steady, loyal, the one everyone leans on.",
    tip: "Let someone else carry something for you this week, and say thank you." },
  metal: { title: "The Metal Face", about: "A blade. Clear, refined, with high standards and a strong sense of right.",
    tip: "Finish one thing at 80% and call it done. Notice nothing breaks." },
  water: { title: "The Water Face", about: "A current. Intuitive, adaptable, easy to talk to and hard to fool.",
    tip: "Write down one gut feeling a day this week, and check back on Sunday." },
};

export const FEATURES: { key: FaceFeatureKey; name: string }[] = [
  { key: "shape", name: "Face shape" },
  { key: "brows", name: "Brows" },
  { key: "eyes", name: "Eyes" },
  { key: "nose", name: "Nose" },
  { key: "lips", name: "Lips" },
];

interface Option { value: string; label: string; seen: string; meaning: string; element?: FaceElement }
export interface FaceQuestion { key: FaceFeatureKey; ask: (them?: string) => string; help: string; options: Option[] }

const whose = (them?: string) => (them ? `${them}'s` : "your");

export const FACE_QUESTIONS: FaceQuestion[] = [
  { key: "shape", ask: (t) => `What shape is ${whose(t)} face?`, help: "Look straight on, hair back. Pick the closest.",
    options: [
      { value: "long", label: "Long and narrow", element: "wood", seen: "Long and narrow, with a tall forehead.",
        meaning: "Wood shape: built to grow. You set goals and keep climbing toward them." },
      { value: "heart", label: "Heart or pointed chin", element: "fire", seen: "Wider at the top, tapering to the chin.",
        meaning: "Fire shape: quick, warm and expressive. Ideas and feelings come out fast." },
      { value: "square", label: "Square, strong jaw", element: "earth", seen: "Square, with a broad jaw.",
        meaning: "Earth shape: steady and dependable. People trust you without knowing why." },
      { value: "oval", label: "Oval, clear cheekbones", element: "metal", seen: "Oval, with defined cheekbones.",
        meaning: "Metal shape: organised and principled. You like things done properly." },
      { value: "round", label: "Round and soft", element: "water", seen: "Round, with soft curves.",
        meaning: "Water shape: adaptable and intuitive. You read people and flow around problems." },
    ] },
  { key: "brows", ask: () => "And the brows?", help: "In face reading, brows show how you think and decide.",
    options: [
      { value: "straight", label: "Straight", seen: "Straight brows.", meaning: "Logical and direct. You decide with your head and say what you mean." },
      { value: "arched", label: "Arched", seen: "Arched brows.", meaning: "Creative and expressive. You read people well and like a little drama." },
      { value: "thick", label: "Thick or bold", seen: "Thick, bold brows.", meaning: "Strong-willed and action-first. Once you decide, it's happening." },
      { value: "light", label: "Fine or light", seen: "Fine, light brows.", meaning: "Sensitive and diplomatic. You notice small things others miss." },
    ] },
  { key: "eyes", ask: () => "The eyes?", help: "Eyes show how you take in the world.",
    options: [
      { value: "large", label: "Large and open", seen: "Large, open eyes.", meaning: "Open-hearted and curious. You feel things fully and show it." },
      { value: "almond", label: "Almond", seen: "Almond-shaped eyes.", meaning: "Balanced and observant. You watch first, then join in." },
      { value: "deep", label: "Deep-set", seen: "Deep-set eyes.", meaning: "Serious and private. You think deeply and trust slowly." },
      { value: "wide", label: "Set wide apart", seen: "Eyes set wide apart.", meaning: "Big-picture and patient. You see where things are heading." },
    ] },
  { key: "nose", ask: () => "The nose?", help: "In face reading, the nose is about work and drive.",
    options: [
      { value: "straight", label: "Straight", seen: "A straight nose.", meaning: "Principled and steady at work. You build slowly and it lasts." },
      { value: "rounded", label: "Rounded tip", seen: "A rounded tip.", meaning: "Generous and good with resources. People come to you for help." },
      { value: "high", label: "High bridge", seen: "A high bridge.", meaning: "Ambitious and independent. You'd rather lead than follow." },
      { value: "small", label: "Small or short", seen: "A small, short nose.", meaning: "Flexible and a natural team player. You make work feel easy." },
    ] },
  { key: "lips", ask: () => "And the lips?", help: "Lips show how you speak and show love.",
    options: [
      { value: "full", label: "Full", seen: "Full lips.", meaning: "Warm and affectionate. You show love out loud." },
      { value: "thin", label: "Thin", seen: "Thin lips.", meaning: "Careful with words. When you speak, people listen." },
      { value: "wide", label: "Wide smile", seen: "A wide smile.", meaning: "Sociable and funny. You make rooms easier to be in." },
      { value: "bow", label: "Clear cupid's bow", seen: "A defined cupid's bow.", meaning: "Expressive and creative. You say things in your own way." },
    ] },
];

export type FaceAnswers = Partial<Record<FaceFeatureKey, string>>;

export function guidedFaceReading(a: FaceAnswers): FaceReading {
  const feature = (k: FaceFeatureKey) => {
    const q = FACE_QUESTIONS.find((x) => x.key === k)!;
    return q.options.find((x) => x.value === a[k]) ?? q.options[0];
  };
  const shape = feature("shape");
  const element = shape.element ?? "metal";
  const f = (k: FaceFeatureKey): FaceFeature => ({ seen: feature(k).seen, meaning: feature(k).meaning });
  return {
    element,
    shape: f("shape"), brows: f("brows"), eyes: f("eyes"), nose: f("nose"), lips: f("lips"),
    verdict: FACE[element].about,
    tip: FACE[element].tip,
  };
}

const isFeature = (x: unknown): x is FaceFeature =>
  typeof x === "object" && x !== null && typeof (x as FaceFeature).seen === "string" && typeof (x as FaceFeature).meaning === "string";

export function isFaceReading(x: unknown): x is FaceReading {
  const r = x as FaceReading;
  return typeof r === "object" && r !== null && ["wood", "fire", "earth", "metal", "water"].includes(r.element)
    && FEATURES.every(({ key }) => isFeature(r[key]))
    && typeof r.verdict === "string" && typeof r.tip === "string";
}
