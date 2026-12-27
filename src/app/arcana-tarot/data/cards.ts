export type TarotCard = {
  name: string;
  numeral: string;
  element: "Air" | "Earth" | "Fire" | "Water";
  /** The planet or sign it belongs to. */
  ruler: string;
  meaning: string;
  details: string;
  /** Details of the traditional card, and what they stand for. */
  symbols: Record<string, string>;
};

/** The Major Arcana, in order. */
export const TAROT_CARDS: TarotCard[] = [
  {
    name: "The Fool",
    numeral: "0",
    element: "Air",
    ruler: "Uranus",
    meaning: "New beginnings, optimism, trust in life",
    details:
      "The Fool is the spirit of new beginnings, representing a leap of faith into the unknown. It calls upon you to trust the journey, embrace innocence, and step forward with an open heart. Do not let fear of the unseen hold you back, for the universe clears the way for the pure of intent.",
    symbols: {
      "The White Rose": "innocence",
      "The Dog": "instinctual warning",
      "The Cliff": "edge of transition",
    },
  },
  {
    name: "The Magician",
    numeral: "I",
    element: "Air",
    ruler: "Mercury",
    meaning: "Action, the power to manifest",
    details:
      "The Magician represents power, focus, and the capacity to manifest your dreams into physical reality. Armed with the elements of the earth, you possess all the tools necessary to succeed. Direct your will with absolute clarity and shape the raw energies around you.",
    symbols: {
      "The Infinity Sign": "limitless mind",
      "The Four Tools": "earthly elements",
      "The Red Rose": "passionate will",
    },
  },
  {
    name: "The High Priestess",
    numeral: "II",
    element: "Water",
    ruler: "The Moon",
    meaning: "Inaction, going within, the subconscious",
    details:
      "The High Priestess sits at the threshold of the conscious and subconscious mind. She represents intuition, secret knowledge, and divine feminine wisdom. Silence the noise of the external world, look inward, and trust the quiet voice that speaks within the shadows.",
    symbols: {
      "The Pomegranates": "hidden fertility",
      "The Columns": "duality of reality",
      "The Scroll": "sacred law",
    },
  },
  {
    name: "The Empress",
    numeral: "III",
    element: "Earth",
    ruler: "Venus",
    meaning: "Abundance, nurturing, fertility, life in bloom",
    details:
      "The Empress is the mother of abundance, nurturing growth, creativity, and the fertile power of nature. She reminds you to connect with your senses, embrace beauty, and allow your projects or relationships to blossom in their own natural time.",
    symbols: {
      "The Wheat": "harvest and success",
      "The Crown of Stars": "cosmic guidance",
      "The Shield": "abundant safety",
    },
  },
  {
    name: "The Emperor",
    numeral: "IV",
    element: "Fire",
    ruler: "Aries",
    meaning: "Structure, stability, rules and power",
    details:
      "The Emperor brings structure, order, and authority. He represents the protective father figure who establishes rules, boundaries, and logical systems. Focus on discipline, step into your authority, and lay down solid foundations to secure your empire.",
    symbols: {
      "The Stone Throne": "rigid rule",
      "The Ankh": "life and authority",
      "The Rams": "fierce leadership",
    },
  },
  {
    name: "The Hierophant",
    numeral: "V",
    element: "Earth",
    ruler: "Taurus",
    meaning: "Institutions, tradition, society and its rules",
    details:
      "The Hierophant is the keeper of sacred tradition, representing spiritual education, institutions, and conventional beliefs. He calls you to seek wisdom in established paths, respect lineage, or search for a mentor who can guide your spiritual learning.",
    symbols: {
      "The Triple Crown": "divine authority",
      "The Crossed Keys": "heavenly portals",
      "The Pillars": "shared structure",
    },
  },
  {
    name: "The Lovers",
    numeral: "VI",
    element: "Air",
    ruler: "Gemini",
    meaning: "Love, passion, choice, union",
    details:
      "The Lovers signify deep harmony, passion, and critical choices. While they represent union and relationship, they also highlight the alignment of personal values and the necessity of making choices from a place of moral truth and self-love.",
    symbols: {
      "The Angel": "higher protection",
      "The Serpent": "temptation of choice",
      "The Mountain": "noble ascension",
    },
  },
  {
    name: "The Chariot",
    numeral: "VII",
    element: "Water",
    ruler: "Cancer",
    meaning: "Movement, progress, integration",
    details:
      "The Chariot is the symbol of willpower, conquest, and triumph over opposing forces. By steering your resolve and keeping opposing impulses in check, you can charge forward toward victory. Success is claimed through focus and sheer determination.",
    symbols: {
      "The Black and White Sphinxes": "opposing forces",
      "The Starry Canopy": "celestial shelter",
      "The Shield": "steely armor",
    },
  },
  {
    name: "Strength",
    numeral: "VIII",
    element: "Fire",
    ruler: "Leo",
    meaning: "Courage, subtle power, integration of the animal self",
    details:
      "Strength represents the quiet fortitude of the human spirit. Rather than raw physical force, it is the soft power of compassion, patience, and self-belief that tames the wild beast within. Meet adversity with a gentle heart and enduring courage.",
    symbols: {
      "The Lion": "wild passions",
      "The Garland of Flowers": "gentle ties",
      "The Infinity Sign": "eternal resolve",
    },
  },
  {
    name: "The Hermit",
    numeral: "IX",
    element: "Earth",
    ruler: "Virgo",
    meaning: "Meditation, solitude, consciousness",
    details:
      "The Hermit retreats from the worldly clamor, holding a lantern to illuminate the path of self-discovery. This card advises a period of solitude, meditation, and deep introspection. The answers you seek cannot be found in others; they lie inside you.",
    symbols: {
      "The Lantern": "inner consciousness",
      "The Staff": "spiritual guidance",
      "The Snowy Peaks": "high isolation",
    },
  },
  {
    name: "Wheel of Fortune",
    numeral: "X",
    element: "Fire",
    ruler: "Jupiter",
    meaning: "Cycles, change, ups and downs",
    details:
      "The Wheel of Fortune reminds us that change is the only constant in the cosmos. Luck, fate, and destiny spin in cycles of ups and downs. Embrace both the triumphs and the trials, for this moment too shall pass, clearing the path for what is to come.",
    symbols: {
      "The Wheel": "cyclical movement",
      "The Sphinx": "karmic balance",
      "The Four Beasts": "fixed knowledge",
    },
  },
  {
    name: "Justice",
    numeral: "XI",
    element: "Air",
    ruler: "Libra",
    meaning: "Fairness, equality, balance",
    details:
      "Justice represents truth, fairness, and the karmic law of cause and effect. Your past actions have led to your present circumstances. Look at your life with complete honesty, accept responsibility, and resolve to act with integrity moving forward.",
    symbols: {
      "The Scales": "balanced karma",
      "The Double-Edged Sword": "clear-cut truth",
      "The Purple Veil": "guarded structure",
    },
  },
  {
    name: "The Hanged Man",
    numeral: "XII",
    element: "Water",
    ruler: "Neptune",
    meaning: "Surrender, new perspective, enlightenment",
    details:
      "The Hanged Man suspends himself in time, choosing sacrifice to gain a higher perspective. This card suggests letting go of control, pausing your actions, and looking at your dilemmas upside down. True enlightenment comes when you surrender the struggle.",
    symbols: {
      "The Halo": "internal awakening",
      "The Crossed Leg": "free choice in pause",
      "The Living Tree": "sustaining life",
    },
  },
  {
    name: "Death",
    numeral: "XIII",
    element: "Water",
    ruler: "Scorpio",
    meaning: "The end of a cycle, beginnings, change, metamorphosis",
    details:
      "Death is not a physical end, but a profound transformation, signifying the closing of one door so another may open. Let go of old habits, relationships, or beliefs that no longer serve you. Embrace the beautiful metamorphosis of rebirth.",
    symbols: {
      "The White Rose Banner": "rebirth",
      "The Rising Sun": "eternal return",
      "The White Horse": "purity",
    },
  },
  {
    name: "Temperance",
    numeral: "XIV",
    element: "Fire",
    ruler: "Sagittarius",
    meaning: "Balance, moderation, being sensible",
    details:
      "Temperance calls for moderation, balance, and the peaceful blending of opposites. It encourages patience, self-restraint, and finding the middle path. By bringing harmony to your inner state, you will flow naturally around any obstacle.",
    symbols: {
      "The Golden Cups": "blending opposites",
      "The Rising Path": "spiritual journey",
      "The Wings": "heavenly guide",
    },
  },
  {
    name: "The Devil",
    numeral: "XV",
    element: "Earth",
    ruler: "Capricorn",
    meaning: "Addiction, materialism, playfulness",
    details:
      "The Devil warns of attachment, illusion, and the chains of materialism or addiction. The chains around your neck are loose; they are held only by your own beliefs. Acknowledge your shadow self, break free from self-imposed prisons, and reclaim your freedom.",
    symbols: {
      "The Inverted Pentagram": "material focus",
      "The Loose Chains": "self-bondage",
      "The Flame": "burning desire",
    },
  },
  {
    name: "The Tower",
    numeral: "XVI",
    element: "Fire",
    ruler: "Mars",
    meaning: "Sudden upheaval, broken pride, disaster",
    details:
      "The Tower represents sudden, chaotic change and the destruction of false foundations. While the collapse is terrifying, it is necessary to shatter illusions and clear the ground. Build anew on honest, unbreakable bedrock.",
    symbols: {
      "The Lightning": "divine revelation",
      "The Falling Crown": "toppled ego",
      "The Flames": "cleansing fire",
    },
  },
  {
    name: "The Star",
    numeral: "XVII",
    element: "Air",
    ruler: "Aquarius",
    meaning: "Hope, faith, rejuvenation",
    details:
      "The Star pours water of hope and rejuvenation into the earth. It represents faith, healing, and spiritual guidance after a great storm. Trust that the night is passing, peace is returning, and you are being guided by divine light.",
    symbols: {
      "The Great Star": "divine hope",
      "The Water Pitchers": "emotional relief",
      "The Bird": "awakened soul",
    },
  },
  {
    name: "The Moon",
    numeral: "XVIII",
    element: "Water",
    ruler: "Pisces",
    meaning: "Unconscious, illusions, intuition",
    details:
      "The Moon shines upon the path of illusions, fears, and wild dreams. Things may not be as they seem in the pale light of night. Pay close attention to your dreams, trust your intuition, and navigate the shadows with care.",
    symbols: {
      "The Two Towers": "guarded borders",
      "The Pool of Water": "subconscious",
      "The Wolf and Dog": "wild and tamed",
    },
  },
  {
    name: "The Sun",
    numeral: "XIX",
    element: "Fire",
    ruler: "The Sun",
    meaning: "Joy, success, celebration, positivity",
    details:
      "The Sun is the ultimate beacon of joy, success, and vitality. It radiates warmth, clarity, and positive energy upon your path. Embrace your achievements, express gratitude, and share your inner light with the world.",
    symbols: {
      "The Sunflower": "fulfillment",
      "The Child and White Horse": "purity and freedom",
      "The Red Banner": "vitality",
    },
  },
  {
    name: "Judgement",
    numeral: "XX",
    element: "Fire",
    ruler: "Pluto",
    meaning: "Reflection, reckoning, awakening",
    details:
      "Judgement calls you to rise, reflect upon your life's journey, and answer a higher spiritual calling. It is a moment of self-evaluation, forgiveness, and awakening. Wash away past regrets and step into a renewed version of yourself.",
    symbols: {
      "The Angel's Trumpet": "destiny call",
      "The Open Graves": "rebirth and relief",
      "The Sea": "collective mind",
    },
  },
  {
    name: "The World",
    numeral: "XXI",
    element: "Earth",
    ruler: "Saturn",
    meaning: "Fulfillment, harmony, completion",
    details:
      "The World represents the completion of a major cycle, harmony, and cosmic triumph. You have traveled the path, integrated your lessons, and reached a place of wholeness. Celebrate your success and prepare to begin the loop anew.",
    symbols: {
      "The Laurel Wreath": "victory",
      "The Dancer": "harmonious float",
      "The Four Corners": "cosmic pillars",
    },
  },
];
