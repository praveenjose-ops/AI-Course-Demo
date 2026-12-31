// Topic categories and the rules the script writer follows for each one.

export const CATEGORIES = [
  {
    id: 'business',
    group: 'Stories',
    name: 'Business stories',
    nameHi: 'बिज़नेस कहानियाँ',
    blurb: 'How companies started and what founders learned',
    icon: 'rocket',
    theme: 'amber',
    ideas: ['How Amul began as a farmers’ cooperative', 'How Zoho grew without venture capital', 'How Nintendo started with playing cards', 'Why Kodak missed the digital camera shift'],
    rules:
      'Tell one true company story: a surprising hook, the humble start or problem, the turning point, and one practical lesson. Use only well-documented facts and dates. Never invent quotes. Do not give investment advice or stock recommendations.',
  },
  {
    id: 'science',
    group: 'Learning',
    name: 'Everyday science',
    nameHi: 'रोज़मर्रा का विज्ञान',
    blurb: 'Why ordinary things happen',
    icon: 'atom',
    theme: 'ocean',
    ideas: ['Why is the sky blue?', 'Why do onions make you cry?', 'How does a pressure cooker work?', 'Why does ice float?'],
    rules:
      'Open with a curious question, explain the mechanism in plain words with one everyday analogy, and end with a memorable takeaway. Keep the science accurate.',
  },
  {
    id: 'quiz',
    group: 'Learning',
    name: 'GK and quizzes',
    nameHi: 'सामान्य ज्ञान और क्विज़',
    blurb: 'Quick questions with a countdown',
    icon: 'globe',
    theme: 'violet',
    ideas: ['Three questions on Indian geography', 'Space quiz', 'Guess the capital city', 'Indian history quiz'],
    rules:
      'Make a quiz. The first scene is a short hook and the last is a closing line. Every middle scene has kind "quiz": the narration asks the question, options has exactly 3 short choices, answer is the zero-based index of the correct one, and reveal is one short spoken sentence giving the answer and a fact. Each question must have one unambiguous answer.',
  },
  {
    id: 'language',
    group: 'Learning',
    name: 'Language learning',
    nameHi: 'भाषा सीखें',
    blurb: 'Idioms, vocabulary and common mistakes',
    icon: 'chat',
    theme: 'rose',
    ideas: ['The idiom "break the ice"', 'Stop saying "I am having a doubt"', 'Five better words for "very good"', 'Since or for?'],
    rules:
      'Teach one English expression, grammar point or small set of words. Show the common mistake or the phrase, the correct usage, and a natural example sentence. Keep the English being taught in English even when the narration is in Hindi.',
  },
  {
    id: 'exam',
    group: 'Learning',
    name: 'Exam revision',
    nameHi: 'परीक्षा रिवीज़न',
    blurb: 'Shortcuts, formulas and memory tricks',
    icon: 'calculator',
    theme: 'forest',
    ideas: ['Quick trick to multiply by 11', 'Newton’s three laws of motion', 'Memory trick for the planets', 'Fundamental rights in the Indian Constitution'],
    rules:
      'Revise one concept, formula, shortcut or mnemonic. Show a worked example and say when the trick does not apply. Double-check every calculation. Use the "formula" kind for equations.',
  },
  {
    id: 'tech',
    group: 'Learning',
    name: 'Tech and AI basics',
    nameHi: 'टेक और AI की बातें',
    blurb: 'Simple explainers and online safety',
    icon: 'cpu',
    theme: 'teal',
    ideas: ['Do you need a UPI PIN to receive money?', 'How does an AI chatbot answer?', 'What is cloud storage?', 'How to make a strong password'],
    rules:
      'Explain one technology idea or online-safety habit for beginners, with a practical step the viewer can take today. Avoid brand-specific instructions that may be outdated.',
  },
  {
    id: 'books',
    group: 'Learning',
    name: 'Book lessons',
    nameHi: 'किताबों से सीख',
    blurb: 'One idea from a book, in fresh words',
    icon: 'book',
    theme: 'clay',
    ideas: ['The two-minute rule from Atomic Habits', 'A lesson from Wings of Fire', 'The compound effect from The Psychology of Money', 'Deep Work in 30 seconds'],
    rules:
      'Name the book and author, explain one idea in original words, and show how to apply it. Do not quote passages from the book. Add a fresh example of your own.',
  },
];

export const SCENE_KINDS = ['hook', 'stat', 'list', 'compare', 'formula', 'quiz', 'takeaway'];

export const ICONS = [
  'rocket', 'store', 'coins', 'users', 'chart', 'bulb', 'target', 'trophy', 'factory',
  'sun', 'cloud', 'droplet', 'flame', 'atom', 'leaf', 'eye', 'zap', 'snowflake', 'thermometer',
  'globe', 'map', 'mountain', 'landmark', 'help', 'chat', 'languages', 'calculator', 'clock',
  'brain', 'cpu', 'shield', 'lock', 'smartphone', 'wifi', 'bot', 'book', 'repeat', 'heart', 'check',
];

export const VOICES = [
  { id: 'Charon', label: 'Charon (informative)' },
  { id: 'Kore', label: 'Kore (firm)' },
  { id: 'Puck', label: 'Puck (upbeat)' },
  { id: 'Sulafat', label: 'Sulafat (warm)' },
  { id: 'Achird', label: 'Achird (friendly)' },
  { id: 'Erinome', label: 'Erinome (clear)' },
];

export const getCategory = (id) => CATEGORIES.find((c) => c.id === id) || null;
