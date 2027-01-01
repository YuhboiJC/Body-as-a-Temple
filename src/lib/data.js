import { DAYS } from './content.js';

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const WD_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const MEAL_GUIDE = [
  { title: 'Pre-workout shake — 6:00–6:20 AM', tag: '~120 kcal · muscle protection',
    body: 'Before morning training only. Minimal insulin impact — pure muscle protection during the fast.',
    items: ['1 scoop grass-fed whey isolate in 8–10 oz water only', '~25g protein, ~1g carbs. No fruit, no oats.',
      "Brands: Naked Whey, Promix, or Ancient Nutrition (Jordan Rubin's brand)"] },
  { title: 'Meal 1 — 1:00 PM (Break-Fast)', tag: '~900–1,100 kcal',
    body: 'Your largest meal. Biblio Diet emphasis: grass-fed meats, organic whole foods, olive oil, vegetables. Break your fast with what God designed.',
    items: ['6 oz grass-fed beef, lamb, bison, or wild-caught fish (salmon, sardines)', '1–1.5 cups white rice, sweet potato, lentils, barley, or chickpeas',
      'Unlimited roasted or raw vegetables — broccoli, leafy greens, zucchini, garlic', '1 tbsp extra virgin olive oil · ½ avocado for healthy fats',
      'Optional: small piece of whole grain sourdough (properly fermented)'] },
  { title: 'Meal 2 — 3:00–3:30 PM', tag: '~700–900 kcal',
    body: 'Slightly lighter. Can be whole food or Warrior Shake + food. Biblio emphasis: raw dairy, eggs, fruits, honey.',
    items: ['Warrior Shake: grass-fed whey isolate + banana + blueberries + rolled oats + almond butter + almond milk',
      'Or: 4–6 whole eggs + side salad + avocado', 'Or: Raw grass-fed Greek yogurt + berries + raw local honey + walnuts',
      'Or: Sardines or tuna (clean fish) + avocado + whole grain bread', 'Or: Lamb or chicken + roasted vegetables + figs or pomegranate on the side'] },
];

export const AVOID = ['Processed seed oils', 'Artificial sweeteners', 'Refined sugar', 'Ultra-processed snacks', 'Commercial fast food',
  'Mystery "natural flavors"', 'Pork / shellfish', 'Alcohol', 'Factory-farmed meat', 'Pasteurized factory dairy'];

export const JOSH_PLAN = {
  name: 'Body as Temple Split',
  rhythm: 'Bodyweight + dumbbell strength at 7:00–8:30 AM · Zone 2 cardio in the evening (7:00–8:00 PM) · Eating window 1–5 PM · Sabbath rest Sunday',
  cardio: '30–45 min brisk walk, light jog, stationary bike, or jump rope. Keep heart rate at 120–140 BPM. This burns fat without spiking cortisol or competing with muscle recovery. Do this after your 5 PM window closes. On rest days: 20 min easy walk minimum.',
  days: DAYS.map((d, i) => ({ ...d, rest: i === 3 || i === 6, exs: d.exs.map((e) => [...e]) })),
};

// ── Personalized plan builder ──
const LIB = {
  bodyweight: {
    push: [['Push-up', 'Push-up'], ['Pike push-up', 'Pike push-up'], ['Decline push-up', 'Decline push-up'], ['Chair dip', 'Chair / bench dip'], ['Diamond push-up', 'Diamond push-up']],
    pull: [['Inverted row (table/bar)', 'Inverted row'], ['Pull-up or towel row', 'Pull-up'], ['Superman hold', 'Superman hold'], ['Reverse snow angel', 'Reverse snow angel'], ['Doorframe curl', 'Doorframe curl']],
    legs: [['Bodyweight squat', 'Squat'], ['Bulgarian split squat', 'Split squat'], ['Reverse lunge', 'Lunge'], ['Glute bridge', 'Glute bridge'], ['Single-leg calf raise', 'Calf raise'], ['Wall sit', 'Wall sit']],
    core: [['Plank', 'Plank'], ['Hollow body hold', 'Hollow hold'], ['Mountain climber', 'Mountain climber'], ['Dead bug', 'Dead bug']],
    power: [['Burpee', 'Burpee'], ['Jump squat', 'Jump squat'], ['High knees', 'High knees']],
  },
  dumbbells: {
    push: [['DB floor/bench press', 'Press'], ['DB overhead press', 'OHP'], ['DB fly', 'Fly'], ['DB lateral raise', 'Lateral raise'], ['DB overhead tricep ext.', 'Tricep ext'], ['Push-up', 'Push-up']],
    pull: [['DB bent-over row', 'Row'], ['DB single-arm row', 'SA row'], ['DB rear delt fly', 'Rear delt'], ['DB curl', 'Curl'], ['Hammer curl', 'Hammer curl'], ['Pull-up or inverted row', 'Pull-up']],
    legs: [['DB goblet squat', 'Goblet squat'], ['DB Romanian deadlift', 'RDL'], ['Bulgarian split squat', 'Split squat'], ['DB walking lunge', 'Lunge'], ['DB calf raise', 'Calf raise'], ['DB hip thrust', 'Hip thrust']],
    core: [['Plank', 'Plank'], ['DB Russian twist', 'Twist'], ['Hollow body hold', 'Hollow hold'], ['DB farmer carry', 'Carry']],
    power: [['DB thruster', 'Thruster'], ['Burpee', 'Burpee'], ['DB swing', 'Swing']],
  },
  gym: {
    push: [['Barbell bench press', 'Bench'], ['Incline DB press', 'Incline'], ['Seated overhead press', 'OHP'], ['Cable fly', 'Fly'], ['Lateral raise', 'Lateral'], ['Cable tricep pushdown', 'Pushdown']],
    pull: [['Pull-up / lat pulldown', 'Pulldown'], ['Barbell row', 'Row'], ['Seated cable row', 'Cable row'], ['Face pull', 'Face pull'], ['EZ-bar curl', 'Curl'], ['Hammer curl', 'Hammer']],
    legs: [['Back squat', 'Squat'], ['Romanian deadlift', 'RDL'], ['Leg press', 'Leg press'], ['Walking lunge', 'Lunge'], ['Leg curl', 'Leg curl'], ['Standing calf raise', 'Calf']],
    core: [['Cable crunch', 'Crunch'], ['Hanging knee raise', 'Knee raise'], ['Plank', 'Plank'], ['Pallof press', 'Pallof']],
    power: [['Kettlebell swing', 'Swing'], ['Box jump', 'Box jump'], ['Sled push or bike sprint', 'Sprint']],
  },
};

const DOSE = {
  muscle: { sets: '4', reps: '8–12', rest: '75s' },
  strength: { sets: '5', reps: '4–6', rest: '120s' },
  fatloss: { sets: '3', reps: '12–15', rest: '40s' },
  general: { sets: '3', reps: '10–12', rest: '60s' },
};
const LEVEL_SETS = { beginner: -1, intermediate: 0, advanced: 1 };

const SPLITS = {
  2: [['Full Body A', ['push', 'pull', 'legs', 'core']], ['Full Body B', ['legs', 'push', 'pull', 'power']]],
  3: [['Full Body A', ['push', 'pull', 'legs', 'core']], ['Full Body B', ['legs', 'pull', 'push', 'power']], ['Full Body C', ['pull', 'legs', 'push', 'core']]],
  4: [['Upper Body', ['push', 'pull', 'push', 'pull']], ['Lower Body & Core', ['legs', 'legs', 'legs', 'core']], ['Upper Body (Volume)', ['pull', 'push', 'pull', 'push']], ['Lower Body & Power', ['legs', 'legs', 'power', 'core']]],
  5: [['Push — Chest, Shoulders, Triceps', ['push', 'push', 'push', 'push']], ['Pull — Back & Biceps', ['pull', 'pull', 'pull', 'pull']], ['Legs', ['legs', 'legs', 'legs', 'legs', 'core']], ['Upper Body', ['push', 'pull', 'push', 'pull']], ['Full Body Athletic', ['power', 'legs', 'push', 'pull', 'core']]],
  6: [['Push', ['push', 'push', 'push', 'push']], ['Pull', ['pull', 'pull', 'pull', 'pull']], ['Legs', ['legs', 'legs', 'legs', 'core']], ['Push (Volume)', ['push', 'push', 'push', 'core']], ['Pull (Volume)', ['pull', 'pull', 'pull', 'pull']], ['Legs & Power', ['legs', 'power', 'legs', 'core']]],
};
const SCHEDULE = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
const GOAL_LABEL = { muscle: 'Build Muscle', strength: 'Get Stronger', fatloss: 'Lose Fat', general: 'Stay Fit' };

// Movements to leave out when something needs protecting.
const AVOID_RE = {
  knees: /squat|lunge|jump|burpee|wall sit|leg press|thruster|high knees|sprint/i,
  back: /deadlift|bent-over|barbell row|swing|good morning|russian|back squat|thruster/i,
  shoulders: /overhead|pike|dip|lateral raise|upright|fly|thruster|burpee/i,
};
const SAFE_LEGS = { knees: [['Glute bridge', 'Glute bridge'], ['Side-lying leg raise', 'Leg raise'], ['Standing calf raise', 'Calf'], ['Single-leg glute bridge', 'SL bridge']] };

export function buildPlan({ goal = 'general', equipment = 'dumbbells', days = 4, level = 'intermediate', minutes = 45, avoid = [], sabbath = 'sun' }) {
  const lib = Object.fromEntries(Object.entries(LIB[equipment] || LIB.dumbbells).map(([cat, list]) => {
    let out = list.filter(([n]) => !avoid.some((a) => AVOID_RE[a]?.test(n)));
    if (cat === 'legs' && avoid.includes('knees')) out = [...out, ...SAFE_LEGS.knees.filter(([n]) => !out.some((x) => x[0] === n))];
    if (!out.length) out = LIB.bodyweight.core;
    return [cat, out];
  }));
  const dose = DOSE[goal] || DOSE.general;
  const setCount = String(Math.max(2, parseInt(dose.sets) + (LEVEL_SETS[level] || 0)));
  const maxEx = minutes <= 30 ? 5 : minutes <= 45 ? 6 : 8;
  const split = SPLITS[days] || SPLITS[4];
  const used = {};
  const pick = (cat) => {
    const list = lib[cat];
    const i = (used[cat] = (used[cat] ?? -1) + 1);
    return list[i % list.length][0];
  };
  const isTime = (n) => /plank|hold|wall sit|carry|climber|high knees/i.test(n);
  const restDay = sabbath === 'sat' ? 5 : 6;
  const trainDays = (SCHEDULE[days] || SCHEDULE[4]).map((d) => (sabbath === 'sat' ? (d + 6) % 7 : d));
  let si = 0;
  const out = WEEKDAYS.map((wd, i) => {
    if (!trainDays.includes(i)) {
      return { name: `${wd} — ${i === restDay ? 'Sabbath Rest' : 'Active Recovery'}`, focus: 'Rest · Walk + Stretch', rest: true,
        exs: [['Easy walk 20–30 min', '—', '—', '—'], ['Hip flexor stretch', '2', '45s each', '—'], ['Thoracic rotation', '2', '10 each side', '—'], ["Child's pose", '2', '45s', '—']] };
    }
    const [title, cats] = split[si++ % split.length];
    const seq = [...cats, 'core', 'push', 'pull', 'legs'].slice(0, maxEx);
    const exs = [...new Set(seq.map(pick))].map((n) => [n, isTime(n) ? '3' : setCount, isTime(n) ? '30–45s' : dose.reps, isTime(n) ? '30s' : dose.rest]);
    if (goal === 'fatloss') exs.push([avoid.length ? 'Finisher: brisk incline walk or bike intervals' : 'Finisher: burpee / jump rope intervals', '4', '30s on', '30s']);
    return { name: `${wd} — ${title}`, focus: `${GOAL_LABEL[goal]} · ${equipment === 'gym' ? 'Gym' : equipment === 'bodyweight' ? 'Bodyweight' : 'Bodyweight + Dumbbells'}`, rest: false, exs };
  });
  return {
    name: `${GOAL_LABEL[goal]} · ${days}-Day ${level[0].toUpperCase() + level.slice(1)}`,
    rhythm: `${days} training days per week · ~${minutes} min sessions · ${goal === 'fatloss' ? 'Add 20–30 min Zone 2 cardio daily' : 'Zone 2 cardio 2–3× per week'}`,
    cardio: goal === 'fatloss'
      ? '20–40 min Zone 2 daily (brisk walk, incline treadmill, bike). Keep heart rate at a conversational pace — about 60–70% of max.'
      : '20–30 min Zone 2 cardio 2–3× per week for heart health and recovery. Walk at least 20 minutes on rest days.',
    days: out,
  };
}

// ── Video creators ──
export const CREATORS = [
  { name: 'Igor Voitenko', query: 'NEXT Workout Igor Voitenko', site: 'https://igorvoitenko.com/', channel: 'https://www.youtube.com/results?search_query=NEXT+Workout+Igor+Voitenko',
    programs: [['5 Weeks Program', 'http://igorvoitenko.com/5weeks'], ['Abs Challenge', 'http://igorvoitenko.com/abs-challenge-2021'],
      ['From 0 to 100', 'http://igorvoitenko.com/from0to100'], ['GetFit Program', 'http://igorvoitenko.com/getfit-programm'], ['Free Programs', 'https://igorvoitenko.com/']] },
  { name: 'Caroline Girvan', query: 'Caroline Girvan dumbbell workout' },
  { name: 'Jeff Nippard', query: 'Jeff Nippard workout' },
  { name: 'Athlean-X', query: 'Athlean-X workout' },
  { name: 'Heather Robertson', query: 'Heather Robertson workout' },
  { name: 'Sydney Cummings', query: 'Sydney Cummings Houdyshell workout' },
  { name: 'Yoga With Adriene', query: 'Yoga With Adriene' },
  { name: 'Chloe Ting', query: 'Chloe Ting workout' },
];
export const QUICK_SEARCHES = ['20 min full body dumbbell', 'Bodyweight home workout', 'Abs workout', 'Zone 2 cardio walk', 'Mobility stretch routine', 'Calisthenics beginner', 'HIIT fat burn', 'Leg day dumbbells'];

// ── Grocery helpers ──
export const GROCERY_CATS = ['Produce', 'Meat & Fish', 'Dairy & Eggs', 'Grains & Bread', 'Pantry', 'Frozen', 'Other'];
const CAT_WORDS = [
  ['Meat & Fish', /beef|steak|chicken|turkey|lamb|bison|venison|salmon|tuna|sardine|fish|cod|shrimp|ground|jerky|meat/],
  ['Dairy & Eggs', /egg|milk|yogurt|cheese|butter|kefir|cream|ghee|whey/],
  ['Produce', /apple|banana|berr|blueberr|strawberr|avocado|spinach|kale|lettuce|greens|broccoli|zucchini|pepper|onion|garlic|potato|carrot|tomato|cucumber|lemon|lime|fig|date|pomegranate|herb|cilantro|parsley|basil|mushroom|celery|leek|squash|asparagus|cabbage|fruit|veg/],
  ['Grains & Bread', /rice|oat|bread|sourdough|tortilla|pasta|quinoa|barley|flour|wrap|bagel/],
  ['Frozen', /frozen|ice/],
  ['Pantry', /oil|honey|salt|pepper flakes|spice|cumin|paprika|sauce|vinegar|almond butter|peanut butter|nut|almond|walnut|seed|lentil|bean|chickpea|broth|stock|can|protein powder|maple|syrup|coffee|tea|mustard|seasoning/],
];
export function guessCat(name = '') {
  const n = name.toLowerCase();
  for (const [c, re] of CAT_WORDS) if (re.test(n)) return c;
  return 'Other';
}

export const STARTER_RECIPES = [
  { name: 'Grass-fed Beef & Sweet Potato Bowls', servings: 4, mins: 40, tags: ['meal prep', 'high protein'], cal: 620, p: 45, c: 55, f: 22,
    ingredients: ['2 lb grass-fed ground beef', '4 sweet potatoes', '2 heads broccoli', '2 avocados', 'Extra virgin olive oil', 'Garlic', 'Sea salt'],
    steps: 'Cube sweet potatoes, toss in olive oil + salt, roast 25 min at 425°F. Brown beef with garlic. Roast broccoli for the last 12 minutes. Divide into 4 containers; add avocado the day you eat.' },
  { name: 'Lemon Herb Salmon & Rice', servings: 3, mins: 30, tags: ['omega-3'], cal: 560, p: 40, c: 50, f: 20,
    ingredients: ['1.5 lb wild-caught salmon', '2 cups white rice', '1 lb asparagus', '2 lemons', 'Fresh parsley', 'Extra virgin olive oil'],
    steps: 'Cook rice. Season salmon with lemon, parsley, olive oil; bake 12–14 min at 400°F alongside asparagus. Portion into 3 containers.' },
  { name: 'Warrior Shake', servings: 1, mins: 5, tags: ['shake'], cal: 540, p: 54, c: 60, f: 14,
    ingredients: ['1 scoop grass-fed whey isolate', '1 banana', '1/2 cup blueberries', '1/3 cup rolled oats', '1 tbsp almond butter', '12 oz almond milk'],
    steps: 'Blend everything until smooth.' },
];

export const ENCOURAGE = [
  'Every rep is an act of stewardship.', 'Small, faithful steps add up.', 'Progress, not perfection.',
  "You don't have to be extreme — just consistent.", 'Strength grows when you keep going.', 'Today is a fresh start.',
];
