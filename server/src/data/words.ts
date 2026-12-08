import { countWordsInPhrase, normalizeWord, type RoomRules } from '@scribble/shared';

// Curated family-friendly, fun-to-draw word bank:
// ~1,150+ single-word entries, ~280 two-word entries, ~95 three-word entries.

const ONE_WORD_RAW: string[] = [
  // Animals & Creatures
  'dog', 'cat', 'elephant', 'giraffe', 'penguin', 'kangaroo', 'dolphin', 'octopus', 'butterfly', 'dragonfly',
  'crocodile', 'alligator', 'hippopotamus', 'rhinoceros', 'flamingo', 'peacock', 'hedgehog', 'squirrel', 'raccoon', 'platypus',
  'chameleon', 'cheetah', 'leopard', 'jaguar', 'panther', 'gorilla', 'chimpanzee', 'orangutan', 'sloth', 'koala',
  'panda', 'walrus', 'narwhal', 'jellyfish', 'starfish', 'seahorse', 'lobster', 'crab', 'shrimp', 'squid',
  'whale', 'shark', 'stingray', 'turtle', 'tortoise', 'frog', 'toad', 'salamander', 'iguana', 'cobra',
  'python', 'rattlesnake', 'eagle', 'hawk', 'falcon', 'owl', 'parrot', 'toucan', 'pelican', 'seagull',
  'pigeon', 'crow', 'raven', 'swan', 'duck', 'goose', 'turkey', 'rooster', 'chicken', 'ostrich',
  'emu', 'kiwi', 'hummingbird', 'woodpecker', 'bat', 'mouse', 'rat', 'hamster', 'guinea', 'rabbit',
  'hare', 'beaver', 'otter', 'badger', 'skunk', 'fox', 'wolf', 'coyote', 'hyena', 'lion',
  'tiger', 'bear', 'deer', 'moose', 'elk', 'reindeer', 'camel', 'llama', 'alpaca', 'zebra',
  'horse', 'pony', 'donkey', 'mule', 'cow', 'bull', 'pig', 'sheep', 'goat', 'buffalo',
  'bison', 'antelope', 'gazelle', 'meerkat', 'armadillo', 'porcupine', 'anteater', 'ferret', 'weasel', 'mole',
  'bee', 'wasp', 'hornet', 'ant', 'beetle', 'ladybug', 'grasshopper', 'cricket', 'mantis', 'caterpillar',
  'moth', 'mosquito', 'spider', 'scorpion', 'snail', 'slug', 'worm', 'centipede', 'firefly', 'cockroach',
  'unicorn', 'dragon', 'phoenix', 'griffin', 'mermaid', 'centaur', 'minotaur', 'yeti', 'bigfoot', 'werewolf',
  'vampire', 'zombie', 'ghost', 'skeleton', 'mummy', 'goblin', 'troll', 'ogre', 'elf', 'fairy',
  'gnome', 'wizard', 'witch', 'genie', 'kraken', 'pegasus', 'cyclops', 'dinosaur', 'triceratops', 'stegosaurus',
  'pterodactyl', 'velociraptor', 'mammoth', 'crab', 'clam', 'oyster', 'barnacle', 'urchin', 'manatee', 'seal',

  // Food & Drink
  'pizza', 'burger', 'sandwich', 'taco', 'burrito', 'nachos', 'quesadilla', 'sushi', 'ramen', 'noodles',
  'spaghetti', 'lasagna', 'ravioli', 'pancake', 'waffle', 'croissant', 'bagel', 'donut', 'muffin', 'cupcake',
  'cake', 'pie', 'cheesecake', 'brownie', 'cookie', 'biscuit', 'cracker', 'pretzel', 'popcorn', 'chips',
  'fries', 'steak', 'bacon', 'sausage', 'ham', 'turkey', 'omelette', 'egg', 'cheese', 'butter',
  'yogurt', 'milk', 'milkshake', 'smoothie', 'juice', 'lemonade', 'soda', 'coffee', 'espresso', 'tea',
  'cocoa', 'wine', 'beer', 'cocktail', 'water', 'ice', 'chocolate', 'candy', 'lollipop', 'gummy',
  'marshmallow', 'caramel', 'fudge', 'toffee', 'honey', 'jam', 'jelly', 'syrup', 'ketchup', 'mustard',
  'mayonnaise', 'salsa', 'guacamole', 'hummus', 'salad', 'soup', 'stew', 'curry', 'rice', 'bread',
  'toast', 'baguette', 'tortilla', 'dumpling', 'dimsum', 'falafel', 'kebab', 'paella', 'risotto', 'fondue',
  'apple', 'banana', 'orange', 'lemon', 'lime', 'grape', 'strawberry', 'blueberry', 'raspberry', 'blackberry',
  'watermelon', 'melon', 'pineapple', 'mango', 'papaya', 'peach', 'plum', 'pear', 'cherry', 'coconut',
  'avocado', 'tomato', 'potato', 'carrot', 'broccoli', 'cauliflower', 'spinach', 'lettuce', 'cabbage', 'cucumber',
  'zucchini', 'eggplant', 'pepper', 'chili', 'onion', 'garlic', 'mushroom', 'corn', 'pea', 'bean',
  'pumpkin', 'radish', 'beet', 'turnip', 'celery', 'asparagus', 'artichoke', 'olive', 'pickle', 'peanut',
  'almond', 'walnut', 'cashew', 'pistachio', 'chestnut', 'sunflower', 'cereal', 'oatmeal', 'granola', 'pudding',
  'custard', 'gelato', 'sorbet', 'sundae', 'brownie', 'macaron', 'eclair', 'churro', 'crepe', 'cinnamon',

  // Everyday Objects & Tools
  'chair', 'table', 'sofa', 'couch', 'bed', 'pillow', 'blanket', 'mattress', 'lamp', 'lantern',
  'flashlight', 'candle', 'chandelier', 'mirror', 'clock', 'watch', 'hourglass', 'calendar', 'alarm', 'bell',
  'key', 'lock', 'padlock', 'chain', 'door', 'window', 'curtain', 'carpet', 'rug', 'shelf',
  'bookcase', 'desk', 'drawer', 'cabinet', 'closet', 'hanger', 'broom', 'mop', 'bucket', 'sponge',
  'vacuum', 'iron', 'toaster', 'blender', 'microwave', 'oven', 'stove', 'fridge', 'freezer', 'dishwasher',
  'kettle', 'teapot', 'pot', 'pan', 'skillet', 'spatula', 'whisk', 'ladle', 'grater', 'peeler',
  'knife', 'fork', 'spoon', 'chopsticks', 'plate', 'bowl', 'cup', 'mug', 'glass', 'bottle',
  'jar', 'can', 'thermos', 'pitcher', 'napkin', 'towel', 'soap', 'shampoo', 'toothbrush', 'toothpaste',
  'comb', 'brush', 'razor', 'scissors', 'tweezers', 'nail', 'hammer', 'screwdriver', 'wrench', 'pliers',
  'saw', 'drill', 'axe', 'shovel', 'rake', 'hoe', 'wheelbarrow', 'ladder', 'rope', 'tape',
  'glue', 'stapler', 'paperclip', 'binder', 'folder', 'envelope', 'stamp', 'letter', 'postcard', 'notebook',
  'book', 'dictionary', 'magazine', 'newspaper', 'bookmark', 'pencil', 'pen', 'marker', 'crayon', 'highlighter',
  'eraser', 'sharpener', 'ruler', 'compass', 'protractor', 'calculator', 'backpack', 'suitcase', 'luggage', 'briefcase',
  'wallet', 'purse', 'handbag', 'umbrella', 'raincoat', 'sunglasses', 'glasses', 'monocle', 'binoculars', 'telescope',
  'microscope', 'magnifying', 'camera', 'tripod', 'lens', 'microphone', 'speaker', 'headphones', 'earbuds', 'radio',
  'television', 'remote', 'antenna', 'satellite', 'phone', 'smartphone', 'tablet', 'laptop', 'computer', 'keyboard',
  'mouse', 'monitor', 'printer', 'scanner', 'router', 'usb', 'battery', 'charger', 'plug', 'socket',
  'lightbulb', 'wire', 'magnet', 'compass', 'thermometer', 'stethoscope', 'syringe', 'bandage', 'crutch', 'wheelchair',
  'wheel', 'gear', 'spring', 'screw', 'bolt', 'nut', 'brick', 'plank', 'pipe', 'faucet',
  'sink', 'bathtub', 'shower', 'toilet', 'plunger', 'trashcan', 'recycle', 'mailbox', 'fence', 'gate',

  // Clothing & Accessories
  'shirt', 'tshirt', 'sweater', 'hoodie', 'jacket', 'coat', 'vest', 'suit', 'tie', 'bowtie',
  'dress', 'skirt', 'jeans', 'pants', 'shorts', 'leggings', 'socks', 'shoes', 'sneakers', 'boots',
  'sandals', 'slippers', 'heels', 'hat', 'cap', 'beanie', 'beret', 'fedora', 'cowboy', 'crown',
  'tiara', 'helmet', 'scarf', 'gloves', 'mittens', 'belt', 'buckle', 'suspenders', 'apron', 'pajamas',
  'robe', 'swimsuit', 'bikini', 'goggles', 'snorkel', 'flippers', 'mask', 'cape', 'earrings', 'necklace',
  'bracelet', 'ring', 'pendant', 'brooch', 'watch', 'bandana', 'turban', 'sombrero', 'kimono', 'overalls',

  // Nature, Weather & Space
  'sun', 'moon', 'star', 'planet', 'earth', 'mars', 'saturn', 'jupiter', 'comet', 'asteroid',
  'meteor', 'galaxy', 'nebula', 'constellation', 'eclipse', 'rainbow', 'cloud', 'rain', 'raindrop', 'storm',
  'thunder', 'lightning', 'tornado', 'hurricane', 'cyclone', 'wind', 'snow', 'snowflake', 'blizzard', 'hail',
  'fog', 'mist', 'dew', 'frost', 'icicle', 'glacier', 'iceberg', 'mountain', 'hill', 'valley',
  'canyon', 'cliff', 'cave', 'volcano', 'lava', 'magma', 'earthquake', 'island', 'peninsula', 'beach',
  'coast', 'shore', 'ocean', 'sea', 'wave', 'tsunami', 'river', 'stream', 'creek', 'waterfall',
  'lake', 'pond', 'swamp', 'marsh', 'desert', 'dune', 'oasis', 'forest', 'jungle', 'woods',
  'meadow', 'prairie', 'savanna', 'tundra', 'tree', 'oak', 'pine', 'palm', 'willow', 'bamboo',
  'cactus', 'bush', 'shrub', 'vine', 'moss', 'fern', 'grass', 'clover', 'leaf', 'branch',
  'trunk', 'root', 'stump', 'log', 'acorn', 'pinecone', 'seed', 'sprout', 'flower', 'rose',
  'tulip', 'daisy', 'lily', 'orchid', 'daffodil', 'lavender', 'dandelion', 'lotus', 'poppy', 'iris',
  'rock', 'stone', 'pebble', 'boulder', 'sand', 'mud', 'clay', 'crystal', 'diamond', 'emerald',
  'ruby', 'sapphire', 'gold', 'silver', 'pearl', 'fossil', 'amber', 'sunrise', 'sunset', 'horizon',

  // Places, Buildings & Landmarks
  'house', 'home', 'cottage', 'cabin', 'mansion', 'castle', 'palace', 'fortress', 'tower', 'skyscraper',
  'apartment', 'hotel', 'motel', 'tent', 'igloo', 'teepee', 'yurt', 'treehouse', 'barn', 'silo',
  'farm', 'greenhouse', 'lighthouse', 'windmill', 'watermill', 'bridge', 'tunnel', 'dam', 'pier', 'dock',
  'harbor', 'port', 'airport', 'station', 'subway', 'highway', 'road', 'street', 'alley', 'sidewalk',
  'crosswalk', 'intersection', 'roundabout', 'park', 'playground', 'garden', 'zoo', 'aquarium', 'circus', 'carnival',
  'stadium', 'arena', 'gym', 'pool', 'theater', 'cinema', 'museum', 'library', 'school', 'university',
  'classroom', 'hospital', 'clinic', 'pharmacy', 'bakery', 'cafe', 'restaurant', 'diner', 'bar', 'market',
  'supermarket', 'mall', 'store', 'shop', 'bank', 'postoffice', 'church', 'cathedral', 'temple', 'mosque',
  'pagoda', 'pyramid', 'sphinx', 'colosseum', 'monument', 'statue', 'fountain', 'graveyard', 'cemetery', 'prison',
  'factory', 'warehouse', 'garage', 'workshop', 'laboratory', 'observatory', 'bunker', 'dungeon', 'maze', 'labyrinth',

  // Vehicles & Transportation
  'car', 'sedan', 'convertible', 'limousine', 'taxi', 'police', 'ambulance', 'firetruck', 'truck', 'pickup',
  'van', 'minivan', 'bus', 'trolley', 'tram', 'train', 'locomotive', 'monorail', 'bicycle', 'tricycle',
  'unicycle', 'motorcycle', 'scooter', 'skateboard', 'rollerblade', 'sled', 'sleigh', 'toboggan', 'snowmobile', 'tractor',
  'bulldozer', 'excavator', 'crane', 'forklift', 'airplane', 'jet', 'glider', 'biplane', 'helicopter', 'blimp',
  'zeppelin', 'balloon', 'rocket', 'spaceship', 'shuttle', 'ufo', 'rover', 'boat', 'ship', 'sailboat',
  'yacht', 'canoe', 'kayak', 'raft', 'rowboat', 'ferry', 'cruise', 'submarine', 'jetski', 'hovercraft',
  'gondola', 'carriage', 'wagon', 'chariot', 'rickshaw', 'parachute', 'anchor', 'propeller', 'paddle', 'oar',

  // Sports, Games & Hobbies
  'soccer', 'football', 'basketball', 'baseball', 'softball', 'tennis', 'badminton', 'volleyball', 'golf', 'hockey',
  'lacrosse', 'rugby', 'cricket', 'bowling', 'billiards', 'darts', 'archery', 'fencing', 'boxing', 'wrestling',
  'karate', 'judo', 'gymnastics', 'yoga', 'pilates', 'swimming', 'diving', 'surfing', 'windsurfing', 'skiing',
  'snowboarding', 'skating', 'cycling', 'running', 'marathon', 'hurdles', 'javelin', 'discus', 'weightlifting', 'climbing',
  'hiking', 'camping', 'fishing', 'hunting', 'kayaking', 'rowing', 'sailing', 'chess', 'checkers', 'domino',
  'dice', 'cards', 'poker', 'puzzle', 'jigsaw', 'rubik', 'crossword', 'sudoku', 'bingo', 'monopoly',
  'joystick', 'controller', 'console', 'arcade', 'pinball', 'boomerang', 'frisbee', 'yoyo', 'kite', 'swing',
  'slide', 'seesaw', 'trampoline', 'sandbox', 'marbles', 'origami', 'knitting', 'sewing', 'pottery', 'sculpting',
  'painting', 'sketching', 'trophy', 'medal', 'ribbon', 'whistle', 'scoreboard', 'goalpost', 'racket', 'bat',

  // Music & Arts
  'guitar', 'piano', 'keyboard', 'violin', 'cello', 'harp', 'banjo', 'ukulele', 'mandolin', 'drums',
  'drumstick', 'cymbal', 'tambourine', 'maracas', 'xylophone', 'flute', 'clarinet', 'saxophone', 'trumpet', 'trombone',
  'tuba', 'harmonica', 'accordion', 'bagpipes', 'kazoo', 'metronome', 'note', 'clef', 'microphone', 'speaker',
  'record', 'vinyl', 'cassette', 'cd', 'radio', 'jukebox', 'stage', 'curtain', 'spotlight', 'easel',
  'canvas', 'palette', 'paintbrush', 'paint', 'spraypaint', 'chisel', 'clay', 'statue', 'bust', 'mosaic',
  'portrait', 'landscape', 'cartoon', 'comic', 'ballet', 'tutu', 'opera', 'choir', 'orchestra', 'band',

  // People, Professions & Fantasy Roles
  'doctor', 'nurse', 'surgeon', 'dentist', 'vet', 'teacher', 'professor', 'student', 'scientist', 'chemist',
  'astronaut', 'pilot', 'captain', 'sailor', 'pirate', 'ninja', 'samurai', 'knight', 'king', 'queen',
  'prince', 'princess', 'emperor', 'jester', 'clown', 'magician', 'acrobat', 'juggler', 'detective', 'spy',
  'police', 'firefighter', 'soldier', 'guard', 'chef', 'baker', 'butcher', 'waiter', 'barista', 'farmer',
  'gardener', 'fisherman', 'hunter', 'lumberjack', 'miner', 'carpenter', 'plumber', 'electrician', 'mechanic', 'builder',
  'architect', 'artist', 'painter', 'sculptor', 'photographer', 'musician', 'singer', 'dancer', 'actor', 'director',
  'writer', 'author', 'journalist', 'librarian', 'judge', 'lawyer', 'mayor', 'president', 'athlete', 'referee',
  'coach', 'lifeguard', 'cowboy', 'sheriff', 'viking', 'gladiator', 'pharaoh', 'monk', 'angel', 'cupid',
  'baby', 'toddler', 'teenager', 'adult', 'elder', 'twin', 'giant', 'dwarf', 'hero', 'villain',

  // Body & Health
  'head', 'face', 'hair', 'forehead', 'eyebrow', 'eyelash', 'eye', 'nose', 'ear', 'cheek',
  'mouth', 'lip', 'tooth', 'tongue', 'chin', 'beard', 'mustache', 'neck', 'shoulder', 'arm',
  'elbow', 'wrist', 'hand', 'palm', 'finger', 'thumb', 'nail', 'chest', 'heart', 'lung',
  'stomach', 'rib', 'spine', 'back', 'hip', 'leg', 'knee', 'ankle', 'foot', 'heel',
  'toe', 'brain', 'skull', 'bone', 'muscle', 'blood', 'sweat', 'tear', 'smile', 'frown',
  'wink', 'yawn', 'sneeze', 'cough', 'hiccup', 'footprint', 'fingerprint', 'shadow', 'reflection', 'scar',

  // Actions, Concepts & Events
  'jump', 'run', 'walk', 'crawl', 'climb', 'swim', 'fly', 'fall', 'trip', 'slip',
  'dance', 'sing', 'shout', 'whisper', 'laugh', 'cry', 'sleep', 'dream', 'snore', 'wake',
  'eat', 'drink', 'cook', 'bake', 'chop', 'stir', 'pour', 'spill', 'clean', 'wash',
  'sweep', 'dig', 'plant', 'water', 'cut', 'glue', 'fold', 'tear', 'draw', 'write',
  'read', 'think', 'hug', 'kiss', 'wave', 'clap', 'point', 'salute', 'shrug', 'bow',
  'kick', 'punch', 'throw', 'catch', 'push', 'pull', 'lift', 'drop', 'break', 'fix',
  'build', 'destroy', 'explode', 'burn', 'melt', 'freeze', 'boil', 'steam', 'bubble', 'drip',
  'splash', 'float', 'sink', 'bounce', 'spin', 'roll', 'slide', 'swing', 'balance', 'stretch',
  'birthday', 'wedding', 'graduation', 'party', 'parade', 'fireworks', 'festival', 'holiday', 'christmas', 'halloween',
  'easter', 'thanksgiving', 'valentine', 'picnic', 'barbecue', 'camping', 'vacation', 'adventure', 'treasure', 'magic',
  'mystery', 'secret', 'danger', 'warning', 'luck', 'peace', 'love', 'anger', 'fear', 'joy',
  'surprise', 'boredom', 'gravity', 'magnetism', 'electricity', 'energy', 'echo', 'music', 'silence', 'noise',
  'time', 'future', 'past', 'speed', 'balance', 'symmetry', 'pattern', 'spiral', 'zigzag', 'triangle',
  'square', 'circle', 'oval', 'cube', 'sphere', 'cone', 'cylinder', 'pyramid', 'prism', 'arrow',
  'cross', 'plus', 'infinity', 'hashtag', 'percent', 'dollar', 'euro', 'exclamation', 'question', 'check',

  // Extra Everyday & Fun Drawables
  'balloon', 'confetti', 'pinata', 'gift', 'present', 'ribbon', 'bow', 'card', 'ticket', 'passport',
  'compass', 'map', 'globe', 'atlas', 'flag', 'banner', 'sign', 'billboard', 'poster', 'sticker',
  'badge', 'button', 'zipper', 'velcro', 'pocket', 'shoelace', 'knot', 'thread', 'needle', 'pin',
  'thimble', 'yarn', 'spool', 'fabric', 'velvet', 'denim', 'leather', 'feather', 'fur', 'scale',
  'horn', 'antler', 'tusk', 'claw', 'paw', 'hoof', 'tail', 'wing', 'beak', 'fin',
  'gill', 'shell', 'nest', 'hive', 'beehive', 'anthill', 'web', 'cobweb', 'cocoon', 'egg',
  'cage', 'aquarium', 'terrarium', 'kennel', 'leash', 'collar', 'saddle', 'horseshoe', 'bell', 'whistle',
  'megaphone', 'siren', 'horn', 'trophy', 'pedestal', 'podium', 'throne', 'carpet', 'curtain', 'chandelier',
  'fireplace', 'chimney', 'hearth', 'smoke', 'ash', 'spark', 'flame', 'bonfire', 'campfire', 'torch',
  'match', 'lighter', 'lantern', 'beacon', 'spotlight', 'laser', 'hologram', 'prism', 'kaleidoscope', 'telescope',
  'periscope', 'sonar', 'radar', 'antenna', 'satellite', 'drone', 'robot', 'cyborg', 'android', 'alien',
  'spacesuit', 'jetpack', 'portal', 'wormhole', 'timebomb', 'dynamite', 'cannon', 'catapult', 'slingshot', 'bow',
  'arrow', 'quiver', 'shield', 'sword', 'dagger', 'spear', 'lance', 'trident', 'mace', 'club',
  'boomerang', 'wand', 'staff', 'potion', 'cauldron', 'spellbook', 'scroll', 'crystalball', 'amulet', 'talisman',
  'hourglass', 'sundial', 'pendulum', 'windmill', 'pinwheel', 'weathervane', 'scarecrow', 'snowman', 'sandcastle', 'statue',
  'gargoyle', 'totem', 'totempole', 'obelisk', 'arch', 'pillar', 'column', 'dome', 'spire', 'balcony',
  'staircase', 'escalator', 'elevator', 'ramp', 'bridge', 'drawbridge', 'moat', 'well', 'bucket', 'fountain',
  'birdbath', 'mailbox', 'lamppost', 'hydrant', 'bench', 'hammock', 'umbrella', 'parasol', 'awning', 'canopy',
  'gazebo', 'pergola', 'patio', 'deck', 'porch', 'attic', 'basement', 'cellar', 'roof', 'gutter',
  'shutter', 'doormat', 'doorbell', 'peephole', 'knocker', 'keyhole', 'safe', 'vault', 'chest', 'coffer',
];

const TWO_WORD_RAW: string[] = [
  'ice cream', 'hot dog', 'french fries', 'peanut butter', 'grilled cheese', 'apple pie', 'chocolate chip', 'cotton candy',
  'bubble gum', 'jelly bean', 'candy cane', 'gingerbread man', 'birthday cake', 'wedding cake', 'pizza slice', 'onion ring',
  'fried egg', 'scrambled eggs', 'maple syrup', 'orange juice', 'iced tea', 'hot chocolate', 'milk carton', 'root beer',
  'banana split', 'fruit salad', 'taco shell', 'fortune cookie', 'corn dog', 'meatball sub', 'cheese burger', 'chicken wing',
  'roller coaster', 'ferris wheel', 'bumper cars', 'water slide', 'merrygoround', 'haunted house', 'escape room', 'magic trick',
  'treasure chest', 'treasure map', 'pirate ship', 'desert island', 'message bottle', 'light house', 'tree house', 'bird house',
  'dog house', 'green house', 'fire station', 'police car', 'fire truck', 'school bus', 'ice cream', 'garbage truck',
  'tow truck', 'monster truck', 'race car', 'sports car', 'golf cart', 'cable car', 'space shuttle', 'space station',
  'flying saucer', 'black hole', 'shooting star', 'milky way', 'solar eclipse', 'lunar eclipse', 'full moon', 'crescent moon',
  'northern lights', 'acid rain', 'snow globe', 'snow angel', 'snow man', 'ice cube', 'ice skate', 'iceberg tip',
  'sand castle', 'beach ball', 'flip flops', 'sun glasses', 'sun screen', 'life jacket', 'swimming pool', 'diving board',
  'surf board', 'paddle board', 'scuba diver', 'coral reef', 'sea shell', 'star fish', 'jelly fish', 'sword fish',
  'clown fish', 'hammerhead shark', 'killer whale', 'polar bear', 'grizzly bear', 'teddy bear', 'panda bear', 'koala bear',
  'rubber duck', 'lucky charm', 'four leaf', 'wishing well', 'magic wand', 'crystal ball', 'witch hat', 'broom stick',
  'jack olantern', 'trick treat', 'candy corn', 'spider web', 'bat cave', 'full moon', 'grave stone', 'vampire bat',
  'santa claus', 'christmas tree', 'candy cane', 'snow flake', 'reindeer sleigh', 'stocking stuffer', 'wrapping paper', 'gift box',
  'alarm clock', 'wrist watch', 'pocket watch', 'hour glass', 'stop watch', 'traffic light', 'stop sign', 'yield sign',
  'speed limit', 'street lamp', 'fire hydrant', 'parking meter', 'cross walk', 'manhole cover', 'bus stop', 'train station',
  'telephone booth', 'vending machine', 'washing machine', 'sewing machine', 'coffee maker', 'toaster oven', 'microwave oven', 'vacuum cleaner',
  'ceiling fan', 'air conditioner', 'space heater', 'lawn mower', 'leaf blower', 'chain saw', 'power drill', 'paint brush',
  'paint roller', 'spray can', 'color wheel', 'sketch book', 'comic book', 'pop up', 'paper airplane', 'origami crane',
  'paper clip', 'rubber band', 'sticky note', 'index card', 'chalk board', 'white board', 'bulletin board', 'pencil sharpener',
  'magnifying glass', 'test tube', 'petri dish', 'bunsen burner', 'first aid', 'band aid', 'ice pack', 'thermometer',
  'blood pressure', 'x ray', 'wheel chair', 'hearing aid', 'tooth brush', 'tooth paste', 'dental floss', 'mouth wash',
  'hair dryer', 'curling iron', 'nail polish', 'lip stick', 'eye shadow', 'perfume bottle', 'bubble bath', 'bath bomb',
  'toilet paper', 'paper towel', 'trash bag', 'laundry basket', 'ironing board', 'coat hanger', 'welcome mat', 'door bell',
  'key chain', 'pad lock', 'piggy bank', 'credit card', 'cash register', 'shopping cart', 'price tag', 'gift card',
  'video game', 'game boy', 'arcade cabinet', 'pinball machine', 'pool table', 'ping pong', 'air hockey', 'foosball table',
  'bowling ball', 'bowling alley', 'golf club', 'tennis racket', 'baseball bat', 'hockey stick', 'soccer ball', 'basket ball',
  'volley ball', 'football helmet', 'boxing glove', 'punching bag', 'jump rope', 'hula hoop', 'pogo stick', 'balance beam',
  'rock climbing', 'bungee jumping', 'sky diving', 'hang gliding', 'ice hockey', 'figure skating', 'water skiing', 'snow boarding',
  'gold medal', 'silver trophy', 'finish line', 'starting line', 'photo finish', 'red card', 'yellow card', 'home run',
  'slam dunk', 'hole in', 'bulls eye', 'dart board', 'chess board', 'playing cards', 'magic eight', 'jigsaw puzzle',
  'electric guitar', 'acoustic guitar', 'grand piano', 'drum set', 'music box', 'vinyl record', 'boom box', 'disco ball',
  'stage fright', 'standing ovation', 'red carpet', 'movie star', 'camera crew', 'clapper board', 'film reel', 'popcorn bucket',
  'hot air', 'time machine', 'rocket launcher', 'laser beam', 'force field', 'invisible cloak', 'jet pack', 'hover board',
  'super hero', 'mad scientist', 'secret agent', 'cowboy hat', 'pirate hook', 'knight armor', 'royal crown', 'glass slipper',
  'sleeping beauty', 'robin hood', 'big foot', 'loch ness', 'trojan horse', 'eiffel tower', 'statue liberty', 'leaning tower',
  'golden gate', 'mount rushmore', 'great wall', 'taj mahal', 'stone henge', 'palm tree', 'apple tree', 'weeping willow',
  'venus flytrap', 'poison ivy', 'sun flower', 'dandelion puff', 'rose petal', 'cherry blossom', 'autumn leaf', 'rain cloud',
  'thunder storm', 'lightning bolt', 'dust devil', 'tidal wave', 'quicksand pit', 'campfire song', 'sleeping bag', 'flashlight beam',
  'pocket knife', 'compass needle', 'fishing rod', 'tackle box', 'canoe paddle', 'rubber boot', 'rain coat', 'trench coat',
  'bow tie', 'high heels', 'cowboy boots', 'boxing ring', 'wedding ring', 'diamond ring', 'ear muffs', 'baseball cap',
  'party hat', 'graduation cap', 'chef hat', 'hard hat', 'safety vest', 'life raft', 'anchor chain', 'lighthouse beam',
  'pillow fight', 'food fight', 'thumb war', 'arm wrestling', 'hide seek', 'leap frog', 'musical chairs', 'hot potato',
  'duck goose', 'freeze tag', 'water balloon', 'snowball fight', 'paper lantern', 'wind chime', 'dream catcher', 'lava lamp',
];

const THREE_WORD_RAW: string[] = [
  'ice cream cone',
  'ice cream truck',
  'ice cream sandwich',
  'hot air balloon',
  'rock paper scissors',
  'peanut butter jelly',
  'jack in box',
  'pot of gold',
  'tug of war',
  'hide and seek',
  'duck duck goose',
  'walk the plank',
  'spill the beans',
  'piece of cake',
  'couch potato',
  'cat on roof',
  'message in bottle',
  'needle in haystack',
  'bullseye on target',
  'elephant in room',
  'frog on lilypad',
  'man on moon',
  'dog in space',
  'shark in pool',
  'snake in boot',
  'monkey on tree',
  'bird in cage',
  'fish out water',
  'ghost in house',
  'knight on horse',
  'wizard with wand',
  'pirate with parrot',
  'robot playing guitar',
  'cat riding skateboard',
  'bear eating honey',
  'cow jumping moon',
  'pig with wings',
  'chicken crossing road',
  'fox in snow',
  'owl on branch',
  'bee on flower',
  'spider on web',
  'squirrel with acorn',
  'penguin on iceberg',
  'crab on beach',
  'turtle on log',
  'duck in pond',
  'whale in ocean',
  'camel in desert',
  'tent in woods',
  'cabin in snow',
  'castle on cloud',
  'bridge over river',
  'boat in bottle',
  'train on tracks',
  'car in garage',
  'plane in clouds',
  'rocket to mars',
  'sun behind cloud',
  'rainbow after rain',
  'storm at sea',
  'campfire at night',
  'picnic in park',
  'party with balloons',
  'present under tree',
  'hat on snowman',
  'crown on frog',
  'glasses on dog',
  'cape on cat',
  'cherry on top',
  'fly in soup',
  'worm in apple',
  'mouse and cheese',
  'lock and key',
  'salt and pepper',
  'bread and butter',
  'milk and cookies',
  'bacon and eggs',
  'fish and chips',
  'mac and cheese',
  'ham and cheese',
  'bow and arrow',
  'sword and shield',
  'hammer and nail',
  'needle and thread',
  'cup and saucer',
  'fork and spoon',
  'pen and paper',
  'paint and brush',
  'drum and sticks',
  'bucket and spade',
  'king of jungle',
  'queen of hearts',
  'ace of spades',
  'statue of liberty',
  'tower of pisa',
  'wheel of fortune',
  'tick tack toe',
  'three blind mice',
];

export interface WordEntry {
  word: string;
  wordCount: 1 | 2 | 3;
}

function buildDeduplicatedWordBank(): WordEntry[] {
  const seen = new Set<string>();
  const entries: WordEntry[] = [];

  const addList = (list: string[], expectedMaxCount: number) => {
    for (const raw of list) {
      const cleaned = raw.trim().replace(/\s+/g, ' ');
      if (!cleaned) continue;
      const key = normalizeWord(cleaned);
      if (seen.has(key)) continue;
      const wc = countWordsInPhrase(cleaned);
      if (wc < 1 || wc > 3 || wc > expectedMaxCount) continue;
      seen.add(key);
      entries.push({ word: cleaned, wordCount: wc as 1 | 2 | 3 });
    }
  };

  addList(ONE_WORD_RAW, 1);
  addList(TWO_WORD_RAW, 2);
  addList(THREE_WORD_RAW, 3);

  return entries;
}

export const WORD_BANK: ReadonlyArray<WordEntry> = buildDeduplicatedWordBank();

export function getWordBankStats() {
  let one = 0;
  let two = 0;
  let three = 0;
  for (const entry of WORD_BANK) {
    if (entry.wordCount === 1) one++;
    else if (entry.wordCount === 2) two++;
    else three++;
  }
  return { total: WORD_BANK.length, one, two, three };
}

export function getEligibleWordPool(rules: RoomRules): string[] {
  const custom = rules.customWords
    .map((w) => w.trim().replace(/\s+/g, ' '))
    .filter((w) => w.length > 0);

  if (rules.customWordsOnly) {
    return Array.from(new Set(custom));
  }

  const builtIn = WORD_BANK.filter((entry) => entry.wordCount <= rules.maxWordCount).map(
    (entry) => entry.word,
  );

  if (custom.length === 0) return builtIn;

  // Merge custom words with built-in words (deduped case-insensitively)
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const w of [...custom, ...builtIn]) {
    const key = normalizeWord(w);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(w);
  }
  return merged;
}

export function pickWordChoices(
  rules: RoomRules,
  usedWords: Set<string>,
  randomFn: () => number = Math.random,
): string[] {
  const pool = getEligibleWordPool(rules);
  if (pool.length === 0) return [];

  let available = pool.filter((w) => !usedWords.has(normalizeWord(w)));
  if (available.length < rules.wordChoices) {
    // Reset cycle if the room has gone through the whole pool
    available = [...pool];
  }

  // If custom words are present alongside built-in words (customWordsOnly=false),
  // give a slight chance to surface custom words so players notice them!
  const customSet = new Set(rules.customWords.map((w) => normalizeWord(w)));
  const picks: string[] = [];
  const pickedKeys = new Set<string>();

  if (!rules.customWordsOnly && customSet.size > 0) {
    const unusedCustom = available.filter((w) => customSet.has(normalizeWord(w)));
    if (unusedCustom.length > 0 && randomFn() < 0.45) {
      const idx = Math.floor(randomFn() * unusedCustom.length);
      const chosen = unusedCustom[idx];
      picks.push(chosen);
      pickedKeys.add(normalizeWord(chosen));
    }
  }

  // Fisher-Yates style random picks from remaining available pool
  const remaining = available.filter((w) => !pickedKeys.has(normalizeWord(w)));
  while (picks.length < rules.wordChoices && remaining.length > 0) {
    const idx = Math.floor(randomFn() * remaining.length);
    const [chosen] = remaining.splice(idx, 1);
    picks.push(chosen);
  }

  return picks;
}
