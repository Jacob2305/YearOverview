// Thanksgiving Bible Krillion: everything you can change lives here.
//
// HOW AN ANSWER LINE WORKS
//   'Shown name / Also accepted | note | hidden extra spellings'
//   - Before the first |: the answer's name. Every part split by " / " is
//     accepted as typed (so 'Cow / Ox / Bull' accepts cow, ox and bull).
//   - After the first | (optional): the Bible reference or note, for you.
//     Players never see answer lists or notes, only their own answer's tier.
//   - After the second | (optional): more accepted spellings, comma-separated
//     (e.g. 'Oxen').
//   Small words (the, a, of, and…) and plurals never matter, and each prompt
//   can list `ignoreWords` (e.g. river, sea) so "Jordan" = "Jordan River".
//   A close spelling gets "Did you mean …?". No answer may appear twice in a
//   prompt (a test checks this). To move an answer to another tier, just move
//   its line to another list.

// The five tiers, from most obvious to rarest.
export type Tier = 'plankton' | 'schooler' | 'rare' | 'deepCut' | 'krillion';

export interface KrillionPrompt {
  id: string;           // letters and - only
  enabled: boolean;     // false = kept here but not played
  prompt: string;       // shown big
  emoji: string;
  ignoreWords?: string[]; // words that never matter for this prompt
  plankton: string[];   // what almost everyone says first
  schooler: string[];   // common answers
  rare: string[];       // you have to think a bit
  deepCut: string[];    // people who really know their Bible
  krillion: string[];   // true deep cuts, Bible nerds only
}

export const content = {
  title: 'Friendsgiving',
  instructions: 'Everyone answers on their own phone, at their own pace. 30 seconds per question: keep guessing until you hit an answer on the list. Rarer right answers score more. Get 200 points to pass, then help your teammates get there too!',

  // ---- scoring
  points: { plankton: 10, schooler: 30, rare: 60, deepCut: 85, krillion: 100 } as Record<Tier, number>,
  // Each player needs this many points to pass. Under it after the last
  // question, they go back to the questions where they got less than the top
  // points and try a NEW answer (the question keeps their best points).
  passPoints: 200,
  // Answers (or skips) a player gets per question, the first one included.
  // When every question is at top points or out of tries, they are done.
  maxTries: 3,
  // Time for each question (and each retry of it). Out of time without a
  // listed answer = 0 points for that try, and the try is used.
  // A guess that is NOT on the list never uses a try: keep guessing!
  questionMs: 30_000,
  // Round score 0-100 = each player's points (counted up to passPoints) as a
  // share of passPoints, averaged over the team. 100 = everyone passed.

  // Shown from top (rarest) to bottom in the climb picture.
  tiers: {
    krillion: { label: 'Krillion', emoji: '🌌', zone: 'Space', color: '#ffd76a', ink: '#3d2a00' },
    deepCut: { label: 'Deep Cut', emoji: '🌙', zone: 'High sky', color: '#d7b8ff', ink: '#2b1050' },
    rare: { label: 'Rare', emoji: '☁️', zone: 'Sky', color: '#9fd0ff', ink: '#0b2a4a' },
    schooler: { label: 'Schooler', emoji: '🐟', zone: 'Sea', color: '#7fe0d0', ink: '#05332d' },
    plankton: { label: 'Plankton', emoji: '🦐', zone: 'Sea floor', color: '#f2b38a', ink: '#3a1a06' },
    miss: { label: 'Not on our list', emoji: '🍂', zone: '', color: '#c9c2d6', ink: '#2a2433' },
  },

  text: {
    brand: '🍂 Bible Krillion 🦃',
    placeholder: 'Type your answer…',
    submit: 'Go',
    skip: 'Skip',
    next: 'Next ➜',
    didYouMean: 'Did you mean',
    yes: 'Yes!',
    beSpecific: 'Be more specific:',
    empty: 'Type an answer first.',
    // {guess} = what the player typed. Neither of these uses a try.
    invalidGuess: '❌ "{guess}" isn\'t on the list. Try again!',
    alreadySaid: '🔁 You already said "{guess}" here. Try a NEW answer!',
    questionTimeUp: "⏰ Time's up!",
    noAnswer: 'No answer in time',
    secondsLeft: 's',
    notOnList: 'Not on our list! Good try 🙂',
    skipped: 'Skipped',
    youSaid: 'You said',
    question: 'Question',
    retry: 'Try again',
    retryHelp: 'Give a NEW answer to beat your best here.',
    bestHere: 'Your best here',
    triesLeft: 'tries left',
    tryLeft: 'try left',
    newBest: 'New best on this question!',
    notBetter: 'Your best here stays',
    goal: 'Goal',
    passedTitle: 'You passed! 🎉',
    passedHelp: 'Help your teammates by talking it through (no peeking at phones 😉).',
    outTitle: 'No more tries',
    outHelp: "You gave it everything! Cheer your teammates on.",
    waitingFor: 'Your team',
    everyoneDone: 'Everyone is done! 🦃',
    timeUp: "Time's up!",
    timeLeft: 'left',
    statusPassed: 'passed',
    statusOut: 'done',
    statusPlaying: 'still going',
    statusOffline: 'offline',
    you: 'you',
    team: 'Team',
    pts: 'pts',
    yourPoints: 'Your points',
    noScores: 'No scores yet.',
  },

  // ---- the prompts, in play order (owner's lists; reorder freely)
  prompts: [
    {
      id: 'animal',
      enabled: true,
      emoji: '🐑',
      prompt: 'Name an animal mentioned in the Bible',
      plankton: [
        'Sheep / Lamb',
        'Donkey',
        'Lion',
        'Dove / Pigeon',
        'Serpent / Snake',
        'Fish',
      ],
      schooler: [
        'Camel',
        'Dog',
        'Horse',
        'Goat',
        'Cow / Ox / Bull | | Oxen',
        'Pig / Swine',
        'Raven | Noah, Elijah',
        'Locust | Plagues, John the Baptist',
        'Frog | Plagues',
      ],
      rare: [
        'Bear | David, Elisha',
        'Wolf | parables, Isaiah | Wolves',
        'Fox | Samson, Jesus calling Herod',
        'Eagle | Isaiah 40:31',
        'Quail | Exodus 16',
        'Scorpion | Luke 10:19',
        'Deer / Stag / Gazelle | Psalm 42',
        'Ant | Proverbs 6:6',
        'Viper | Acts 28, John the Baptist',
        'Leopard | Isaiah 11:6',
        'Swallow / Sparrow | Psalm 84:3',
        'Moth | Matthew 6:19',
      ],
      deepCut: [
        'Peacock | 1 Kings 10:22',
        'Ostrich | Job 39:13',
        'Bat | Leviticus 11:19',
        'Owl | Leviticus 11:16–17',
        'Gnat | Matthew 23:24',
        'Spider | Proverbs 30:28',
        'Jackal | Lamentations 5:18',
        'Leviathan / Behemoth | Job 40–41 (legendary picks!)',
      ],
      krillion: [
        'Hyrax / Rock badger / Coney | Proverbs 30:26',
        'Ape / Baboon | 1 Kings 10:22',
        'Chameleon | Leviticus 11:30',
        'Gecko / Lizard | Leviticus 11:30',
        'Wild ox | Numbers 23:22',
        'Stork / Heron / Hoopoe | Leviticus 11:19',
        'Leech | Proverbs 30:15',
        'Mole / Shrew | Leviticus 11:29–30',
      ],
    },
    {
      id: 'water',
      enabled: true,
      emoji: '🌊',
      prompt: 'Name a body of water (river, sea, lake, pool)',
      ignoreWords: ['river', 'sea', 'lake', 'pool', 'brook', 'valley', 'waters', 'wadi'],
      plankton: [
        'Red Sea | Exodus 14',
        'Jordan River | Joshua 3, Matthew 3',
        'Sea of Galilee | also Sea of Tiberias / Lake Gennesaret | Sea of Tiberias, Lake Gennesaret',
      ],
      schooler: [
        'Dead Sea | also Salt Sea / Sea of the Arabah | Salt Sea, Sea of the Arabah',
        'Nile River | Exodus 2, 7',
        'Euphrates River | Genesis 2:14',
      ],
      rare: [
        'Tigris River | Hiddekel, Genesis 2:14 | Hiddekel',
        'Mediterranean Sea | the Great Sea | Great Sea',
        'Pool of Siloam | John 9:7',
        'Pool of Bethesda | John 5:2',
        'Sea of Reeds | alternate translation of Red Sea',
      ],
      deepCut: [
        'Jabbok River | Genesis 32:22 (Jacob wrestles)',
        'Kidron Valley / Kidron Brook | John 18:1',
        'Pishon River | Genesis 2:11',
        'Gihon River | Genesis 2:13',
        'Adriatic Sea | Acts 27:27',
        'Brook Cherith | 1 Kings 17:3 (Elijah & the ravens)',
        'Kishon River | Judges 4:7, 1 Kings 18:40',
      ],
      krillion: [
        'River Chebar | Ezekiel 1:1',
        "Abana River | 2 Kings 5:12 (Naaman's choice)",
        'Pharpar River | 2 Kings 5:12',
        'Brook Besor | 1 Samuel 30:9',
        'Arnon River | Numbers 21:13',
        'Pool of Gibeon | 2 Samuel 2:13',
        'Waters of Merom | Joshua 11:5',
        'River Ulai | Daniel 8:2',
        'Ahava River | Ezra 8:15',
        'Brook of Egypt | Wadi el-Arish, Numbers 34:5 | Wadi el-Arish',
        'Pool of Hebron | 2 Samuel 4:12',
        'En-rogel | spring/well, 2 Samuel 17:17',
      ],
    },
    {
      id: 'jesus-towns',
      enabled: true,
      emoji: '🏘️',
      prompt: 'Name a town or village Jesus visited',
      plankton: [
        'Bethlehem | birth',
        'Nazareth | childhood',
        'Jerusalem | crucifixion, resurrection, temple',
      ],
      schooler: [
        'Capernaum | ministry headquarters',
        'Cana | water to wine',
        'Bethany | Lazarus, Mary & Martha',
        'Jericho | Zacchaeus, Bartimaeus',
      ],
      rare: [
        'Emmaus | post-resurrection walk',
        'Bethsaida | feeding of 5,000, blind man',
        'Tyre | Syrophoenician woman',
        'Sidon | Mark 7:31',
        'Magdala | implied/region of Dalmanutha',
      ],
      deepCut: [
        'Sychar | Samaritan woman at the well',
        'Bethphage | Palm Sunday',
        "Nain | raising the widow's son, Luke 7:11",
        "Caesarea Philippi | Peter's confession, Matt. 16:13",
        'Chorazin | woe pronounced, Matt. 11:21',
        'Gadara / Gerasa | region of the Gerasene demoniac',
        'Gennesaret | healing many, Matt. 14:34',
      ],
      krillion: [
        'Ephraim | withdrew there before Passover, John 11:54',
        'Dalmanutha | Mark 8:10',
        'Magadan | Matthew 15:39',
        "Aenon / Salim | near John's baptisms, John 3:23",
        'Bethany beyond the Jordan | John 1:28, 10:40',
      ],
    },
    {
      id: 'clothing',
      enabled: true,
      emoji: '👘',
      prompt: 'Name a piece of clothing or accessory',
      plankton: [
        'Coat of many colors | Genesis 37:3 | Coat of many colours',
        'Sandals',
        'Robe | purple robe, white robes',
        'Crown | of thorns, of gold',
      ],
      schooler: [
        "Cloak / Mantle | Elijah's mantle",
        'Sackcloth | for mourning',
        'Belt / Sash / Girdle',
        "Tunic | Jesus's seamless tunic, John 19:23",
        'Ring / Signet ring | Prodigal Son, Joseph, Esther',
      ],
      rare: [
        'Turban / Headwrap | Exodus 28:4',
        "Veil | Moses's veil, Rebecca's veil",
        "Camel's hair garment | John the Baptist, Matt. 3:4 | Camel's hair, Camel hair",
        'Swaddling cloths | Luke 2:7 | Swaddling clothes',
      ],
      deepCut: [
        "Bracelet / Nose ring | Genesis 24:22 (Abraham's servant to Rebekah)",
        'Linen ephod | 1 Samuel 2:18, 2 Samuel 6:14 | Ephod',
        'Phylacteries | tefillin: leather boxes with Scripture, Matt. 23:5 | Tefillin',
        "Tassels / Fringes | Tzitzit, Numbers 15:38, hem of Jesus's garment | Tzitzit",
        "Necklace / Chain | Joseph's gold chain, Gen. 41:42; Prov. 1:9",
        'Apron / Loincloth | fig leaves, Gen. 3:7; Acts 19:12',
        'Handkerchief / Napkin | Acts 19:12, John 11:44',
      ],
      krillion: [
        'Breeches / Undergarments | priestly linen undergarments, Exodus 28:42',
        'Headband / Diadem | Exodus 28:36, Job 29:14',
        'Brooch / Pin | Exodus 35:22',
        'Anklet / Bells on garments | Isaiah 3:18, Exodus 28:34 | Bells',
      ],
    },
    {
      id: 'weapons',
      enabled: true,
      emoji: '🛡️',
      prompt: 'Name a weapon or piece of armor',
      plankton: [
        'Sword',
        'Sling | David and Goliath | Slingshot',
        'Shield',
        'Spear',
      ],
      schooler: [
        'Helmet | of salvation | Helmet of salvation',
        'Breastplate | of righteousness | Breastplate of righteousness',
        'Belt | of truth | Belt of truth',
        'Bow and arrow | | Bow, Arrow',
      ],
      rare: [
        'Javelin | Saul throwing at David, 1 Sam. 18:11',
        'Dagger / Short sword | Ehud, Judges 3:16',
        'Jawbone of a donkey | Samson, Judges 15:15 | Jawbone',
        'Club / Rod / Staff | Psalm 23:4',
        'Axe / Battle-axe | Jeremiah 51:20',
      ],
      deepCut: [
        'Tent peg | Jael, Judges 4:21',
        'Battering ram | Ezekiel 4:2',
        "Millstone | dropped on Abimelech's head, Judges 9:53",
        'Coat of mail / Scale armor | Goliath, 1 Sam. 17:5 | Scale armour',
        'Quiver | Isaiah 49:2',
      ],
      krillion: [
        'Ox goad | Shamgar, Judges 3:31',
        'Greaves | bronze shin guards, 1 Sam. 17:6',
        'Buckler | small shield, Psalm 35:2',
        'Sickle | Joel 3:13',
        'Flesh-hook / Three-pronged fork | used as a weapon/tool, 1 Sam. 2:13',
      ],
    },
    {
      id: 'gems',
      enabled: true,
      emoji: '💎',
      prompt: 'Name a gemstone or precious material',
      plankton: [
        'Gold',
        'Silver',
        'Pearl',
      ],
      schooler: [
        'Diamond | Jeremiah 17:1, Ezekiel 28:13',
        'Ruby',
        'Sapphire | lapis lazuli in ancient context',
        'Emerald',
        'Bronze / Brass',
        'Iron',
      ],
      rare: [
        'Ivory',
        'Marble | Esther 1:6, Rev. 18:12',
        'Jasper | Rev. 21:19',
        'Amethyst | Rev. 21:20',
        'Topaz | Rev. 21:20',
        'Onyx | Genesis 2:12, Exodus 28:20',
        'Crystal | Revelation 4:6',
        'Alabaster | Luke 7:37',
      ],
      deepCut: [
        'Beryl | Exodus 28:20, Rev. 21:20',
        'Turquoise | Exodus 28:18',
        'Agate | Exodus 28:19',
        'Coral | Job 28:18',
        'Lapis Lazuli | Exodus 24:10',
        'Tin / Lead | Numbers 31:22',
      ],
      krillion: [
        'Carnelian / Sardius | Exodus 28:17, Rev. 21:20',
        'Sardonyx | Rev. 21:20',
        'Chrysolite | Rev. 21:20',
        'Chrysoprase | Rev. 21:20',
        'Jacinth | Rev. 21:20',
        'Chalcedony | Rev. 21:19',
        'Bdellium | Genesis 2:12 (aromatic resin/pearl-like)',
        'Carbuncle | Isaiah 54:12',
        'Electrum | Ezekiel 1:4 (amber/gold-silver alloy)',
      ],
    },
    {
      id: 'food',
      enabled: true,
      emoji: '🍞',
      prompt: 'Name a food mentioned in the Bible',
      plankton: [
        'Bread',
        'Wine',
        'Water',
        'Fish',
      ],
      schooler: [
        'Manna',
        'Milk',
        'Honey',
        'Meat / Lamb',
        'Figs',
        'Grapes / Raisins',
      ],
      rare: [
        'Olives / Olive oil',
        "Lentils | Esau's stew",
        'Barley / Wheat',
        'Pomegranate',
        'Salt',
        'Vinegar / Sour wine | crucifixion',
        'Quail',
        'Locusts',
        'Fatted calf | Luke 15:23',
      ],
      deepCut: [
        'Dates | implied/honey of dates',
        'Eggs | Job 6:6, Luke 11:12',
        'Onions | Numbers 11:5',
        'Garlic | Numbers 11:5',
        'Cucumbers / Melons | Numbers 11:5',
        'Almonds / Pistachios | Genesis 43:11',
        'Curds / Cheese | Genesis 18:8, 1 Sam. 17:18',
        'Butter | Proverbs 30:33',
        'Mustard | Matthew 13:31 | Mustard seed',
        'Carob pods | what the prodigal son longed for, Luke 15:16 | Carob',
        'Cinnamon / Spices | Proverbs 7:17',
      ],
      krillion: [
        'Leeks | Numbers 11:5',
        'Coriander seed | Exodus 16:31 | Coriander',
        'Cummin / Dill / Mint | Matthew 23:23 | Cumin',
        'Mallow | Job 30:4',
      ],
    },

    // ---- switched off (set enabled: true to play them)
    {
      id: 'money',
      enabled: false,
      emoji: '🪙',
      prompt: 'Name a unit of money or weight',
      plankton: [
        'Shekel | Exodus 30:13',
        'Pieces of silver | 30 pieces for Judas',
        "Denarius | a day's wage, Matt. 20:2 | Denarii",
      ],
      schooler: [
        'Talent | Parable of the Talents, Matt. 25',
        "Mite / Lepton | the widow's two mites, Mark 12:42",
        'Pound / Mina | Luke 19:13',
        'Assarion / Penny | two sparrows sold for a penny, Matt. 10:29',
      ],
      rare: [
        'Drachma | Luke 15:8 (the lost coin)',
        'Half-shekel | temple tax, Exodus 30:13',
        'Farthing / Quadrans | Matt. 5:26, Mark 12:42',
      ],
      deepCut: [
        "Stater | the four-drachma coin in the fish's mouth, Matt. 17:27",
        'Omer / Ephah | dry volume/weight measurements, Exodus 16:36',
        'Bath / Hin | liquid measures, Exodus 29:40, Isaiah 5:10',
      ],
      krillion: [
        'Gerah | 1/20th of a shekel, Exodus 30:13',
        'Beka / Bekah | half-shekel weight, Genesis 24:22, Exodus 38:26',
        'Pim | two-thirds of a shekel, 1 Sam. 13:21',
        'Daric / Dram | Persian gold coin, Ezra 2:69',
        "Litra | Roman pound of ~12 oz, John 12:3 (Mary's nard)",
      ],
    },
    {
      id: 'body-idioms',
      enabled: false,
      emoji: '🫀',
      prompt: 'Name a body part used in a metaphor or idiom',
      plankton: [
        "Heart | \"hardened heart,\" \"clean heart,\" \"man after God's own heart\"",
        'Eye | "apple of my eye," "eye for an eye," "log in your own eye"',
        'Hand | "right hand of God," "washing one\'s hands"',
      ],
      schooler: [
        'Tongue | "power of life and death is in the tongue," "double-tongued"',
        'Foot / Feet | "feet of clay," "dust off your feet," "lamp to my feet"',
        'Ear | "ears to hear," "itching ears"',
        'Mouth | "out of the mouth of babes," "sword from His mouth"',
      ],
      rare: [
        'Head | "heaping burning coals on his head," "anoint my head"',
        'Neck | "stiff-necked people," "millstone around the neck"',
        'Face | "set his face like flint," "face of the deep"',
        'Arm | "arm of the Lord," "strong arm"',
        'Teeth | "gnashing of teeth," "by the skin of my teeth" (Job 19:20) | Tooth',
      ],
      deepCut: [
        'Heel | "strike his heel," "lift up his heel against me"',
        'Back | "cast behind your back," "give the back"',
        'Loins | "gird up your loins," Job 38:3, 1 Peter 1:13',
        'Bones | "valley of dry bones," "marrow to your bones," Prov. 3:8',
        'Finger | "finger of God," Exodus 8:19, Luke 11:20',
        'Shoulder | "government will be on His shoulders," Isaiah 9:6',
        'Lip | "uncircumcised lips," Exodus 6:12; "fruit of lips"',
      ],
      krillion: [
        'Bowels / Gut | Hebrew rachamim / KJV "bowels of mercy," Phil. 2:1',
        'Kidneys / Reins | "tries the hearts and kidneys," Psalm 7:9, Jer. 11:20',
        'Forehead | "forehead like flint," Ezekiel 3:9; mark on the forehead',
        'Jawbone | "hooks in your jaws," Ezekiel 29:4',
        'Nostrils | "blast of Your nostrils," Exodus 15:8; "breath in his nostrils"',
        'Heel of the foot / Sole | "sole of your foot," Joshua 1:3 | Sole of the foot',
      ],
    },
  ] as KrillionPrompt[],
};

export type KrillionContent = typeof content;
