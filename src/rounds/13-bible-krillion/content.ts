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
    passedHelp: 'Watch your teammates below and help by talking it through.',
    outTitle: 'No more tries',
    outHelp: "You gave it everything! Watch your teammates below and cheer them on.",
    watching: '👀 Watching', // when you are done: a teammate's question, live
    notTyped: 'Nothing typed yet…',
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

  // ---- the prompts, in play order (owner's lists of 2026-12-28; reorder freely)
  // The owner's four levels were split over the five tiers: Plankton -> plankton or
  // schooler, Mid-Tier -> schooler or rare, Deep Cut -> rare or deepCut, Abyssal ->
  // deepCut or krillion. A thing listed twice in one question is kept once.
  prompts: [
    {
      id: 'animal',
      enabled: true,
      emoji: '🐑',
      prompt: 'Name an animal mentioned in the Bible',
      plankton: [
        'Sheep / Lamb / Ram / Ewe',
        'Lion',
        'Donkey / Colt / Mule',
        'Dove / Pigeon',
        'Snake / Serpent',
        'Fish / Great Fish | Jonah',
      ],
      schooler: [
        'Horse', 'Camel', 'Goat / Kid', 'Dog', 'Bear', 'Wolf | | Wolves', 'Eagle', 'Raven', 'Sparrow',
        'Cattle / Cow / Bull / Ox / Calf | | Oxen, Calves',
        'Pig / Swine / Boar',
        'Rooster / Cock / Hen / Chick | | Chicken',
        'Frog | Exodus 8:2',
        'Locust / Grasshopper | Exodus 10:4',
        'Fly | Exodus 8:21 | Flies',
        'Whale / Sea Monster | Genesis 1:21',
      ],
      rare: [
        'Gnat / Lice | Exodus 8:16 | Louse',
        'Fox | Judges 15:4', 'Leopard | Isaiah 11:6',
        'Deer / Hind / Roe / Gazelle / Hart | Psalm 42:1 | Stag',
        'Quail | Exodus 16:13', 'Ant | Proverbs 6:6', 'Bee | Judges 14:8', 'Scorpion | Luke 10:19',
        'Moth | Matthew 6:19', 'Worm / Maggot | Jonah 4:7',
        'Viper / Adder / Asp / Cobra | Acts 28:3',
        'Jackal | Isaiah 13:22', 'Ape / Monkey | 1 Kings 10:22 | Baboon', 'Peacock | 1 Kings 10:22',
        'Ostrich | Job 39:13', 'Vulture | Leviticus 11:14', 'Hawk / Falcon | Job 39:26', 'Owl | Psalm 102:6',
        'Bat | Leviticus 11:19', 'Spider | Job 8:14', 'Lizard / Gecko | Leviticus 11:30',
        'Swallow | Psalm 84:3', 'Turtledove | Jeremiah 8:7',
        'Behemoth | Job 40:15', 'Leviathan | Job 41:1',
        'Hare / Rabbit | Leviticus 11:6', 'Mouse / Rat | 1 Samuel 6:4 | Mice',
      ],
      deepCut: [
        'Rock Badger / Hyrax / Coney | Proverbs 30:26', 'Wild Ox / Unicorn | Numbers 23:22',
        'Stork | Jeremiah 8:7', 'Heron | Leviticus 11:19', 'Pelican | Psalm 102:6', 'Cormorant | Leviticus 11:17',
        'Kite / Buzzard | Leviticus 11:14', 'Crane | Isaiah 38:14', 'Partridge | 1 Samuel 26:20', 'Swift | Jeremiah 8:7',
        'Wild Goat / Ibex | Psalm 104:18', 'Antelope / Oryx | Deuteronomy 14:5', 'Wild Donkey / Onager | Job 39:5',
        'Mole / Shrew | Leviticus 11:29-30', 'Weasel | Leviticus 11:29', 'Chameleon | Leviticus 11:30',
        'Snail | Psalm 58:8', 'Hornet / Wasp | Exodus 23:28', 'Flea | 1 Samuel 24:14', 'Caterpillar | Joel 1:4',
        'Cricket | Leviticus 11:22', 'Leech / Horseleech | Proverbs 30:15', 'Hedgehog | Isaiah 14:23',
        'Hyena | Jeremiah 12:9', 'Satyr / Goat Demon | Isaiah 13:21',
        'Beetle | Leviticus 11:22', 'Dragon / Tannim | Job 30:29', 'Sea Gull / Cuckoo | Leviticus 11:16 | Gull',
        'Fiery Serpent / Seraph Serpent | Numbers 21:6',
      ],
      krillion: [
        'Hoopoe / Lapwing | Leviticus 11:19', 'Osprey | Leviticus 11:13',
        'Bearded Vulture / Ossifrage | Leviticus 11:13', 'Gier Eagle / Carrion Vulture | Leviticus 11:18',
        'Screech Owl / Night Hawk | Leviticus 11:16', 'Chamois / Mountain Sheep | Deuteronomy 14:5',
        'Pygarg / Addax | Deuteronomy 14:5', 'Fallow Deer | 1 Kings 4:23', 'Ferret | Leviticus 11:30',
        'Skink / Sand Lizard | Leviticus 11:30', 'Monitor Lizard | Leviticus 11:29',
        'Badger / Sea Cow / Dugong / Porpoise | Exodus 25:5', 'Cockatrice / Basilisk | Isaiah 11:8',
        'Bittern | Zephaniah 2:14', 'Cankerworm / Palmerworm | Joel 1:4', 'Bald Locust | Leviticus 11:22',
        'Katydid | Leviticus 11:22', 'Gadfly | Jeremiah 46:20', 'Arrow Snake / Darting Snake | Isaiah 34:15',
        'Nightbird / Lilith / Night Creature | Isaiah 34:14', 'Ibis / Great Owl | Leviticus 11:17',
      ],
    },
    {
      id: 'water',
      enabled: true,
      emoji: '🌊',
      prompt: 'Name a body of water (river, sea, lake, pool) in the Bible',
      ignoreWords: [
        'river', 'rivers', 'sea', 'lake', 'pool', 'pools', 'brook', 'brooks', 'valley', 'water', 'waters', 'wadi',
        'well', 'wells', 'spring', 'springs', 'stream', 'streams', 'canal',
      ],
      plankton: [
        'Jordan River | Matthew 3:5-6',
        'Red Sea / Sea of Reeds | Exodus 13:18',
        'Sea of Galilee / Sea of Tiberias / Lake of Gennesaret | Matthew 4:18',
      ],
      schooler: [
        'Dead Sea / Salt Sea | Genesis 14:3',
        'Nile River | Exodus 1:22',
        'Euphrates River | Genesis 2:14',
        'Tigris River / Hiddekel | Genesis 2:14',
        'Mediterranean Sea / Great Sea | Joshua 1:4',
        "Jacob's Well | John 4:6",
      ],
      rare: [
        'Pool of Siloam / Pool of Shelah | John 9:7', 'Pool of Bethesda | John 5:2',
        'Brook Kidron | John 18:1',
        'River of the Water of Life / River of Life | Revelation 22:1', 'Sea of Glass / Crystal Sea | Revelation 4:6',
        'Gihon River / Gihon Spring | Genesis 2:13; 1 Kings 1:33', 'Pishon River | Genesis 2:11',
        'Jabbok River | Genesis 32:22', 'Arnon River | Numbers 21:13', 'Kishon River | Judges 4:7',
        'Brook Cherith | 1 Kings 17:3', 'Beersheba | Genesis 21:31', 'Marah / Bitter Waters | Exodus 15:23',
        'Waters of Meribah | Exodus 17:7', 'En Gedi | 1 Samuel 23:29', 'Adriatic Sea | Acts 27:27',
        'Sea of Chinnereth | Numbers 34:11 | Kinnereth', 'Eastern Sea / Sea of the Arabah | Joshua 3:16',
        'Western Sea | Deuteronomy 11:24',
      ],
      deepCut: [
        'Abana River / Amana River | 2 Kings 5:12', 'Pharpar River | 2 Kings 5:12', 'Chebar River | Ezekiel 1:1',
        'Ulai River | Daniel 8:2', 'Ahava River | Ezra 8:15', 'Zered Brook | Numbers 21:12', 'Besor Brook | 1 Samuel 30:9',
        'Eshcol | Numbers 13:23', 'Sorek | Judges 16:4', 'Waters of Merom | Joshua 11:5', 'Waters of Megiddo | Judges 5:19',
        'Waters of Shiloah | Isaiah 8:6', 'Pool of Gibeon | 2 Samuel 2:13', 'Pool of Hebron | 2 Samuel 4:12',
        'Pool of Samaria | 1 Kings 22:38', 'Pools of Heshbon | Song of Solomon 7:4', 'Upper Pool | 2 Kings 18:17',
        'Lower Pool | Isaiah 22:9', 'Old Pool | Isaiah 22:11', 'Pools of Solomon | Ecclesiastes 2:6',
        'Beer Lahai Roi | Genesis 16:14', 'En Harod / Spring of Harod | Judges 7:1', 'En Rogel | 2 Samuel 17:17',
        'En Dor | Joshua 17:11', 'River of Egypt / Brook of Egypt / Wadi el-Arish | Numbers 34:5',
        'Sea of the Philistines | Exodus 23:31', 'Shihor | Joshua 13:3',
        'Rehoboth | Genesis 26:22',
      ],
      krillion: [
        'River of Gozan / Habor | 2 Kings 17:6', 'Kanah | Joshua 16:8', 'Brooks of Gaash | 2 Samuel 23:30',
        'Gerar | Genesis 26:17', 'Shittim | Joel 3:18', 'Sea of Jazer | Jeremiah 48:32', 'Beer | Numbers 21:16',
        'Esek | Genesis 26:20', 'Sitnah | Genesis 26:21', 'Shibah | Genesis 26:33', 'En Eglaim | Ezekiel 47:10',
        'En Hakkore | Judges 15:19', 'En Mishpat | Genesis 14:7', 'En Rimmon | Nehemiah 11:29', 'En Shemesh | Joshua 15:7',
        'En Tappuah | Joshua 17:7', 'Waters of Nephtoah | Joshua 15:9', 'Waters of Nimrim | Isaiah 15:6',
      ],
    },
    {
      id: 'jesus-towns',
      enabled: true,
      emoji: '🏘️',
      prompt: 'Name a town or village Jesus visited',
      plankton: [
        'Nazareth | Luke 4:16',
        'Bethlehem | Luke 2:4-7',
        'Jerusalem | John 2:13',
      ],
      schooler: [
        'Capernaum | Mark 2:1',
        'Jericho | Luke 19:1',
        'Bethany | John 11:1',
        'Cana | John 2:1',
        'Gethsemane | a garden, but often named; Matthew 26:36',
      ],
      rare: [
        'Emmaus | Luke 24:13', 'Sychar | John 4:5', 'Nain | Luke 7:11', 'Bethsaida | Mark 8:22',
        'Tyre | Mark 7:24', 'Sidon | Mark 7:31', 'Bethphage | Mark 11:1', 'Gadara | Matthew 8:28', 'Gerasa | Mark 5:1',
        // Regions, not towns: accepted, but kept out of the top tiers (too easy to guess).
        'Egypt | Matthew 2:14-15', 'Samaria | Luke 9:52', 'Judea | Luke 4:44',
      ],
      deepCut: [
        'Caesarea Philippi | Matthew 16:13', 'Chorazin | Matthew 11:21',
        'Magdala / Dalmanutha / Magadan | Matthew 15:39; Mark 8:10', 'Gennesaret | Mark 6:53',
        'Decapolis | a region of ten cities, Mark 7:31',
      ],
      krillion: [
        'Ephraim | John 11:54', 'Aenon / Salim | John 3:22-23',
        'Bethabara / Bethany beyond the Jordan | John 1:28; 10:40',
      ],
    },
    {
      id: 'clothing',
      enabled: true,
      emoji: '👘',
      prompt: 'Name a piece of clothing or accessory in the Bible',
      plankton: [
        'Robe / Coat / Tunic | Genesis 37:3 | Coat of many colors, Coat of many colours',
        'Sandals / Shoes | Exodus 3:5',
        'Crown / Diadem | Revelation 19:12 | Crown of thorns',
        'Belt / Sash / Girdle | Ephesians 6:14',
      ],
      schooler: [
        'Cloak / Mantle | 1 Kings 19:13', 'Sackcloth | Jonah 3:5', 'Ring / Signet Ring | Luke 15:22',
        'Veil | Exodus 34:33', 'Linen / Fine Linen | Luke 16:19', 'Fig Leaves | Genesis 3:7 | Fig leaf',
        'Earring | Exodus 32:2', 'Necklace / Chain | Daniel 5:7', 'Bracelet / Armlet | Genesis 24:22',
        'Purple Robe / Scarlet Robe | Mark 15:17', 'Staff / Walking Stick | Mark 6:8',
      ],
      rare: [
        'Ephod | 1 Samuel 2:18 | Linen ephod', 'Breastplate / Breastpiece | Exodus 28:15',
        'Turban / Mitre / Headwrap | Exodus 28:4 | Miter', 'Tassels / Fringes | Numbers 15:38 | Tzitzit',
        'Swaddling Cloths / Strips of Cloth | Luke 2:7 | Swaddling clothes',
        'Apron / Loincloth / Undergarment | Genesis 3:7', "Camel's Hair Garment | Matthew 3:4 | Camel's hair, Camel hair",
        'Handkerchief / Facecloth / Napkin | John 11:44', 'Kerchief / Scarf / Headscarf | Isaiah 3:19',
        'Leather Belt | 2 Kings 1:8', 'Leather Sandals | Ezekiel 16:10',
        'Wreath / Garland | 1 Corinthians 9:25', 'Shawl / Outer Garment | Ruth 3:15',
      ],
      deepCut: [
        'Urim and Thummim | Exodus 28:30 | Urim, Thummim', "Gold Plate / Holy Crown | Exodus 28:36",
        'Golden Bells / Pomegranates | Exodus 28:33-34 | Bells, Pomegranates and golden bells', 'Nose Ring | Genesis 24:47',
        'Anklet / Ankle Chains | Isaiah 3:18', 'Amulet / Charm | Isaiah 3:20', 'Hairnet / Headband | Isaiah 3:18',
        'Crescent Ornament | Judges 8:21', 'Phylactery | Matthew 23:5 | Tefillin',
        'Hat / Boot / Hose / Garter | Daniel 3:21', 'Purse / Moneybag / Sack | Luke 10:4', 'Bonnet / Tiara | Ezekiel 24:17',
      ],
      krillion: [
        'Wimple / Crisping Pin | Isaiah 3:22', 'Mantilla / Cape | Isaiah 3:22-23', 'Stomacher | Isaiah 3:24',
        'Caul | Isaiah 3:18', 'Muffler | Isaiah 3:19', 'Perfume Box / Tablet | Isaiah 3:20',
        'Breeches / Linen Undergarments | Exodus 28:42', 'Signet and Cord / Cord / Plumb Line | Genesis 38:18',
        'Spindle / Distaff | Proverbs 31:19',
      ],
    },
    {
      id: 'weapons',
      enabled: true,
      emoji: '🛡️',
      prompt: 'Name a weapon or piece of armor used in the Bible',
      plankton: [
        'Sword | Ephesians 6:17 | Sword of the Spirit',
        'Shield | Ephesians 6:16 | Shield of faith',
        'Sling | 1 Samuel 17:40 | Slingshot',
        'Spear | John 19:34',
      ],
      schooler: [
        'Bow and Arrow | Psalm 127:4 | Bow, Arrow',
        'Helmet | Ephesians 6:17 | Helmet of salvation',
        'Breastplate | Ephesians 6:14 | Breastplate of righteousness',
        'Belt / Girdle | Ephesians 6:14 | Belt of truth',
        'Sandals / Boots / Footwear | Ephesians 6:15 | Shoes',
        'Chariot / Iron Chariot | Exodus 14:7', 'Club / Staff / Rod | 1 Samuel 17:43', 'Hammer / Mallet | Judges 4:21',
      ],
      rare: [
        'Dagger | Judges 3:16 | Short sword', 'Javelin / Dart | 1 Samuel 17:6',
        'Jawbone of a Donkey | Judges 15:15 | Jawbone', 'Tent Peg | Judges 4:21',
        'Coat of Mail / Scale Armor | 1 Samuel 17:5 | Scale armour', 'Buckler | Psalm 35:2',
        'Greaves / Shin Guards | 1 Samuel 17:6', 'Quiver | Isaiah 49:2', 'Axe / Battle Axe | Jeremiah 51:20 | Ax, Battle ax',
        'Stone / Slingstone | 1 Samuel 17:40', 'Double-Edged Sword / Two-Edged Sword | Judges 3:16',
      ],
      deepCut: [
        'Ox Goad | Judges 3:31', 'Lance | Jeremiah 50:42', 'Mace / War Club | Proverbs 25:18', 'Battering Ram | Ezekiel 4:2',
        'Siege Engine / Catapult | 2 Chronicles 26:15', 'Scabbard / Sheath | John 18:11', 'Sickle | Joel 3:13',
        'Plumb Line | prophetic war imagery', 'Fishing Hook / Harpoon | Amos 4:2; Job 41:7',
        'Torch / Firebrand | Judges 7:16', 'Millstone | Judges 9:53',
        'Flaming Arrows / Fiery Darts | Ephesians 6:16 | Flaming darts, Fiery arrows',
      ],
      krillion: [
        'Habergeon | Nehemiah 4:16', 'Brigandine | Jeremiah 46:4', 'Target | 1 Samuel 17:6',
        'Plowshare / Pruning Hook | Joel 3:10 | Plowshares and pruning hooks, Ploughshare',
        'Bow of Bronze / Bow of Steel | 2 Samuel 22:35 | Bronze bow, Steel bow', 'Scythe | Jeremiah 50:16',
        'Goad / Spike | 1 Samuel 13:21', 'Mantlet / Siege Mound | Nahum 2:5', 'Makhaira | John 18:10',
      ],
    },
    {
      id: 'gems',
      enabled: true,
      emoji: '💎',
      prompt: 'Name a gemstone or precious material from the Bible',
      ignoreWords: ['stone', 'gem', 'gemstone'],
      plankton: [
        'Gold',
        'Silver',
        'Pearl | Matthew 13:45-46',
        'Diamond | Exodus 28:18',
      ],
      schooler: [
        'Ruby | Proverbs 31:10', 'Emerald | Revelation 4:3', 'Sapphire | Exodus 24:10',
        'Bronze / Brass / Copper | Numbers 21:9', 'Iron | Daniel 2:33', 'Ivory | 1 Kings 10:18',
        'Crystal / Rock Crystal | Revelation 4:6', 'Glass | Revelation 21:18', 'Frankincense / Myrrh | Matthew 2:11 | Frankincense and myrrh',
      ],
      rare: [
        'Jasper | Revelation 21:11', 'Topaz | Exodus 28:17', 'Amethyst | Exodus 28:19', 'Onyx | Genesis 2:12',
        'Turquoise | Exodus 28:18', 'Agate | Exodus 28:19', 'Beryl | Exodus 28:20', 'Coral | Job 28:18',
        'Marble / Alabaster | Esther 1:6', 'Tin | Numbers 31:22', 'Lead | Exodus 15:10',
      ],
      deepCut: [
        'Carnelian / Sardius | Revelation 21:20', 'Sardonyx | Revelation 21:20', 'Chrysolite | Revelation 21:20',
        'Chrysoprase | Revelation 21:20', 'Chalcedony | Revelation 21:19', 'Jacinth / Hyacinth | Revelation 21:20',
        'Carbuncle | Isaiah 54:12', 'Peridot | Exodus 28:17', 'Ebony | Ezekiel 27:15', 'Porphyry | Esther 1:6',
        'Mother-of-Pearl | Esther 1:6', 'Electrum / Amber | Ezekiel 1:4',
        'Opal | Exodus 28:19', 'White Marble / Black Marble | Esther 1:6', 'Lapis Lazuli | Job 28:6 | Lapis',
      ],
      krillion: [
        'Bdellium | Genesis 2:12', 'Ligure | Exodus 28:19', 'Sard / Sardine Stone | Revelation 4:3',
        'Ophir Gold | 1 Kings 9:28 | Gold of Ophir, Ophir', 'Gold of Uphaz | Daniel 10:5 | Uphaz',
        'Gold of Parvaim | 2 Chronicles 3:6 | Parvaim', 'Gold of Havilah | Genesis 2:11-12 | Havilah',
        'Fine Brass / Burnished Bronze | Revelation 1:15', 'Antimony / Kohl | 2 Kings 9:30',
        'Adamant / Flint | Ezekiel 3:9', 'Malachite | Esther 1:6',
      ],
    },
    {
      id: 'food',
      enabled: true,
      emoji: '🍞',
      prompt: 'Name a food or drink found in the Bible',
      plankton: [
        'Bread / Unleavened Bread / Loaf | Matthew 26:26 | Loaves',
        'Wine | John 2:3',
        'Water | John 4:7',
        'Fish | Matthew 14:17',
      ],
      schooler: [
        'Milk | Exodus 3:8', 'Honey | Exodus 3:8', 'Manna | Exodus 16:31', 'Olive Oil / Oil | 1 Kings 17:12',
        'Grapes / Raisins | Numbers 13:23', 'Figs | Matthew 21:19', 'Salt | Matthew 5:13',
        'Meat / Beef / Lamb / Goat | Genesis 18:7 | Fatted calf', 'Wheat / Grain / Flour | Genesis 41:49', 'Barley | John 6:9',
        'Apples | Proverbs 25:11', 'Olives | Deuteronomy 8:8', 'Eggs | Luke 11:12', 'Mustard Seed | Matthew 13:31 | Mustard',
      ],
      rare: [
        'Locusts | Matthew 3:4', 'Lentils / Lentil Stew | Genesis 25:34', 'Pomegranates | Numbers 13:23',
        'Dates / Palm Fruit | 2 Samuel 6:19', 'Almonds | Genesis 43:11', 'Vinegar / Sour Wine | John 19:29',
        'Butter / Curds / Yogurt | Genesis 18:8', 'Cheese | 1 Samuel 17:18', 'Quail | Exodus 16:13',
        'Onions | Numbers 11:5', 'Garlic | Numbers 11:5', 'Leeks | Numbers 11:5', 'Cucumbers | Numbers 11:5',
        'Melons / Watermelons | Numbers 11:5', 'Beans | Ezekiel 4:9', 'New Wine / Must | Acts 2:13',
        'Strong Drink / Beer | Proverbs 20:1', 'Cinnamon | Exodus 30:23', 'Herbs / Bitter Herbs | Exodus 12:8',
        'Vegetables / Pulse | Daniel 1:12', 'Honeycomb | 1 Samuel 14:27',
      ],
      deepCut: [
        'Pistachios / Nuts | Genesis 43:11', 'Spelt | Ezekiel 4:9', 'Millet | Ezekiel 4:9',
        'Parched Grain / Roasted Grain | Ruth 2:14', 'Raisin Cakes | 2 Samuel 6:19', 'Cumin | Matthew 23:23 | Cummin',
        'Mint | Matthew 23:23', 'Dill / Anise | Matthew 23:23', 'Rue | Luke 11:42', 'Coriander Seed | Exodus 16:31 | Coriander',
        'Venison / Wild Game / Deer / Gazelle | Genesis 25:28', 'Fatted Fowl / Poultry | 1 Kings 4:23',
        'Pigeon / Turtledove | Leviticus 1:14', 'Marrow | Isaiah 25:6', 'Mulberries / Sycamore Figs | Amos 7:14',
        'Carob Pods | Luke 15:16 | Carob', 'Fig Cakes / Cakes of Figs | 2 Kings 20:7',
        'Pottage | Genesis 25:29', 'Wafers / Wafers Made with Honey | Exodus 16:31', 'Leaven / Sourdough | Matthew 13:33 | Yeast',
        'Myrrh | Mark 15:23', 'Gall | Matthew 27:34', "Goat's Milk / Sheep's Milk / Camel's Milk | Proverbs 27:27",
      ],
      krillion: [
        'Spiced Wine / Mixed Wine | Song of Solomon 8:2', 'Wine of Pomegranate / Pomegranate Wine | Song of Solomon 8:2 | Pomegranate juice',
        'Wine on the Lees / Aged Wine | Isaiah 25:6', 'Gourds / Wild Gourds | 2 Kings 4:39', 'Mallow / Saltwort | Job 30:4',
        'Broom Tree Roots | Job 30:4', 'Cakes Baked in Oil / Oil Cakes | Leviticus 2:4', 'Crushed Grain / Groats | Proverbs 27:22',
        'Cracknels / Honey Cakes | 1 Kings 14:3', "Dove's Dung / Pigeon's Dung | 2 Kings 6:25",
        'Black Cumin / Fitchet | Isaiah 28:25', 'Fitches / Vetch | Isaiah 28:25', 'Wormwood | Revelation 8:11',
        'Saffron | Song of Solomon 4:14', 'Calamus / Sweet Cane | Exodus 30:23', 'Cassia | Exodus 30:24',
        'Fat Portions / Fat Tail | Leviticus 3:9',
      ],
    },

    // ---- switched off (set enabled: true to play them)
    {
      id: 'money',
      enabled: false,
      emoji: '🪙',
      prompt: 'Name a unit of money or weight used in the Bible',
      ignoreWords: ['coin', 'coins'],
      plankton: [
        'Shekel | Genesis 23:15',
        'Pieces of Silver | Matthew 26:15',
        'Talent | Matthew 25:15',
      ],
      schooler: [
        'Denarius | Matthew 20:2 | Denarii', 'Mite / Lepton | Mark 12:42 | Lepta', 'Pound / Mina | Luke 19:13',
        'Penny / Farthing / Quadrans | Matthew 10:29 | Pence, Pennies',
      ],
      rare: [
        'Half-Shekel / Beka | Exodus 38:26 | Bekah', 'Drachma | Luke 15:8', 'Didrachma / Double Drachma | Matthew 17:24',
        'Stater / Four-Drachma Coin | Matthew 17:27', 'Gerah | Exodus 30:13', 'Daric | Ezra 8:27', 'Hundredweight | 1 Kings 9:14',
      ],
      deepCut: [
        'Kesitah | Job 42:11', 'Assarion | Luke 12:6', 'Pim | 1 Samuel 13:21', 'Litra | John 12:3',
        'Twenty-Shekel Weight / Maneh | Ezekiel 45:12', 'Sanctuary Shekel / Shekel of the Sanctuary | Exodus 30:13',
        'Omer | Exodus 16:16', 'Sovereign / Crown | older translations',
      ],
      krillion: [
        'Dram | Ezra 2:69', 'Kikkar | Exodus 25:39', 'Tetradrachm | Matthew 17:27', 'Sestertius | Roman coin',
        "Shekel of the King's Weight | 2 Samuel 14:26 | King's weight, King's shekel, Royal shekel",
      ],
    },
    {
      id: 'body-idioms',
      enabled: false,
      emoji: '🫀',
      prompt: 'Name a body part used in a biblical metaphor or idiom',
      plankton: [
        'Heart | Ezekiel 36:26',
        'Eye | Matthew 7:3-5',
        'Hand / Right Hand | Psalm 110:1',
        'Foot / Feet | Psalm 119:105',
      ],
      schooler: [
        'Tongue | James 3:5-6', 'Ear | Matthew 11:15', 'Arm | Exodus 6:6', 'Head | Ephesians 5:23',
        'Face | Numbers 6:25', 'Lips / Mouth | Isaiah 6:5', 'Blood | Matthew 16:17', 'Flesh | 2 Corinthians 12:7', 'Bone | Jeremiah 20:9',
      ],
      rare: [
        'Neck | Exodus 32:9', 'Finger | Exodus 8:19', 'Knee | Philippians 2:10', 'Back | Isaiah 38:17',
        'Chest / Breast / Bosom | Luke 16:22', 'Shoulder | Isaiah 9:6', 'Cheek | Matthew 5:39', 'Teeth | Matthew 8:12 | Tooth',
        'Hair | Luke 12:7', 'Heel | Genesis 3:15', 'Skin | Job 19:20',
      ],
      deepCut: [
        'Bowels / Stomach / Gut | Philippians 2:1', 'Kidneys / Reins | Jeremiah 17:10', 'Loins | 1 Peter 1:13',
        'Forehead | Ezekiel 3:9', 'Jaw / Jawbone | Ezekiel 29:4', 'Throat | Psalm 5:9',
        'Palate / Roof of the Mouth | Psalm 137:6', 'Palm | Isaiah 49:16', 'Nostrils / Nose | 2 Samuel 22:9',
        'Womb | Psalm 110:3', 'Thigh | Genesis 24:2', 'Beard | 2 Samuel 10:4',
      ],
      krillion: [
        'Eyelids | Psalm 132:4', 'Navel / Belly | John 7:38', 'Liver | Lamentations 2:11', 'Gall / Gallbladder | Job 16:13',
        'Brow | Isaiah 48:4', 'Elbow | Ezekiel 13:18', 'Sinew / Tendon | Isaiah 48:4', 'Thumb / Big Toe | Judges 1:6-7',
        'Ankle | Psalm 18:36', 'Little Finger | 1 Kings 12:10',
      ],
    },
  ] as KrillionPrompt[],
};

export type KrillionContent = typeof content;
