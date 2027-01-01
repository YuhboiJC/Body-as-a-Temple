// name | serving | grams | kcal | protein | carbs | fat | tags
// Typical values rounded from public USDA data. Tags: m meat, f fish, d dairy, e egg, g gluten, n nuts, x not on the Biblio list
const RAW = `
Chicken breast, cooked|4 oz|113|187|35|0|4|m
Chicken thigh, cooked|4 oz|113|235|28|0|13|m
Rotisserie chicken|4 oz|113|215|28|0|11|m
Ground beef 90/10, cooked|4 oz|113|245|30|0|13|m
Ground beef 80/20, cooked|4 oz|113|290|28|0|19|m
Steak, sirloin|4 oz|113|240|31|0|12|m
Steak, ribeye|4 oz|113|310|28|0|22|m
Bison, ground|4 oz|113|200|28|0|10|m
Lamb, leg|4 oz|113|235|30|0|12|m
Venison|4 oz|113|180|34|0|4|m
Ground turkey, cooked|4 oz|113|230|31|0|12|m
Turkey breast, deli|2 oz|56|60|12|2|1|m
Beef jerky|1 oz|28|115|9|3|7|m
Pork chop|4 oz|113|235|30|0|12|mx
Bacon|2 slices|16|87|6|0|7|mx
Ham, deli|2 oz|56|70|10|2|3|mx
Salmon, cooked|4 oz|113|233|25|0|14|f
Tuna, canned in water|1 can|113|130|29|0|1|f
Sardines|1 can|92|190|23|0|11|f
Cod, cooked|4 oz|113|119|26|0|1|f
Tilapia, cooked|4 oz|113|145|30|0|3|f
Shrimp, cooked|4 oz|113|112|27|0|0|fx
Egg|1 large|50|72|6|0|5|e
Egg whites|1/2 cup|122|63|13|1|0|e
Scrambled eggs|2 eggs|120|200|13|2|15|ed
Tofu, firm|4 oz|113|160|17|3|10|
Tempeh|4 oz|113|218|23|9|12|
Whey protein|1 scoop|30|120|25|2|1|d
Plant protein|1 scoop|33|120|21|5|2|
Protein bar|1 bar|60|210|20|22|8|dn
Protein shake, ready to drink|1 bottle|325|160|30|4|3|d
Greek yogurt, plain nonfat|3/4 cup|170|100|17|6|1|d
Greek yogurt, plain whole|3/4 cup|170|165|15|7|9|d
Yogurt, fruit|1 container|150|140|6|22|3|d
Cottage cheese, low-fat|1/2 cup|113|92|12|5|3|d
Milk, whole|1 cup|244|149|8|12|8|d
Milk, 2%|1 cup|244|122|8|12|5|d
Almond milk, unsweetened|1 cup|240|35|1|1|3|n
Oat milk|1 cup|240|120|3|16|5|
Kefir|1 cup|243|140|9|11|8|d
Cheddar cheese|1 oz|28|114|7|1|9|d
Mozzarella|1 oz|28|85|6|1|6|d
Goat cheese|1 oz|28|75|5|0|6|d
Feta|1 oz|28|75|4|1|6|d
White rice, cooked|1 cup|158|205|4|45|0|
Brown rice, cooked|1 cup|195|216|5|45|2|
Quinoa, cooked|1 cup|185|222|8|39|4|
Oatmeal, cooked|1 cup|234|158|6|27|3|
Rolled oats, dry|1/2 cup|40|150|5|27|3|
Pasta, cooked|1 cup|140|220|8|43|1|g
Barley, cooked|1 cup|157|193|4|44|1|g
Sourdough bread|1 slice|40|108|4|21|1|g
Whole wheat bread|1 slice|32|81|4|14|1|g
White bread|1 slice|28|75|3|14|1|g
Ezekiel bread|1 slice|34|80|5|15|1|g
Bagel|1 medium|100|270|10|53|2|g
Tortilla, flour|1 medium|45|140|4|23|4|g
Tortilla, corn|1 small|24|52|1|11|1|
Pita|1 medium|60|165|5|33|1|g
Granola|1/2 cup|55|260|6|35|11|n
Cereal, bran flakes|1 cup|40|130|4|32|1|g
Crackers|5 crackers|16|80|1|10|4|g
Sweet potato, baked|1 medium|130|117|2|27|0|
Potato, baked|1 medium|173|161|4|37|0|
Mashed potatoes|1 cup|210|237|4|35|9|d
French fries|medium|117|365|4|48|17|
Corn|1 ear|90|88|3|19|1|
Lentils, cooked|1 cup|198|230|18|40|1|
Chickpeas, cooked|1/2 cup|82|134|7|22|2|
Black beans, cooked|1/2 cup|86|114|8|20|0|
Kidney beans, cooked|1/2 cup|88|112|8|20|0|
Hummus|2 tbsp|30|70|2|5|5|
Broccoli, cooked|1 cup|156|55|4|11|1|
Spinach, raw|2 cups|60|14|2|2|0|
Mixed salad greens|2 cups|85|18|1|3|0|
Kale, cooked|1 cup|118|43|3|7|1|
Green beans|1 cup|125|44|2|10|0|
Asparagus|1 cup|134|27|3|5|0|
Carrots|1 cup|122|50|1|12|0|
Zucchini, cooked|1 cup|180|27|2|5|1|
Cauliflower|1 cup|107|27|2|5|0|
Brussels sprouts|1 cup|156|56|4|11|1|
Bell pepper|1 medium|119|31|1|7|0|
Cucumber|1 cup|104|16|1|4|0|
Tomato|1 medium|123|22|1|5|0|
Onion|1/2 cup|80|32|1|7|0|
Mushrooms|1 cup|70|15|2|2|0|
Mixed vegetables|1 cup|150|90|4|18|1|
Banana|1 medium|118|105|1|27|0|
Apple|1 medium|182|95|0|25|0|
Orange|1 medium|131|62|1|15|0|
Blueberries|1 cup|148|84|1|21|0|
Strawberries|1 cup|152|49|1|12|0|
Grapes|1 cup|151|104|1|27|0|
Pineapple|1 cup|165|82|1|22|0|
Mango|1 cup|165|99|1|25|1|
Watermelon|1 cup|152|46|1|11|0|
Peach|1 medium|150|59|1|14|0|
Figs, fresh|2 medium|100|74|1|19|0|
Dates, Medjool|2 dates|48|133|1|36|0|
Pomegranate seeds|1/2 cup|87|72|1|16|1|
Raisins|1/4 cup|40|120|1|32|0|
Avocado|1/2 fruit|100|160|2|9|15|
Olive oil|1 tbsp|14|119|0|0|14|
Butter|1 tbsp|14|102|0|0|12|d
Coconut oil|1 tbsp|14|121|0|0|14|
Mayonnaise|1 tbsp|14|94|0|0|10|e
Ranch dressing|2 tbsp|30|129|0|2|13|de
Ketchup|1 tbsp|17|17|0|5|0|
Honey|1 tbsp|21|64|0|17|0|
Maple syrup|1 tbsp|20|52|0|13|0|
Jam|1 tbsp|20|56|0|14|0|
Peanut butter|2 tbsp|32|190|7|8|16|n
Almond butter|2 tbsp|32|196|7|6|18|n
Almonds|1 oz|28|164|6|6|14|n
Walnuts|1 oz|28|185|4|4|18|n
Cashews|1 oz|28|157|5|9|12|n
Peanuts|1 oz|28|161|7|5|14|n
Trail mix|1/4 cup|38|175|5|17|11|n
Chia seeds|1 tbsp|12|58|2|5|4|
Dark chocolate|1 oz|28|170|2|13|12|d
Coffee, black|1 cup|240|2|0|0|0|
Latte, whole milk|12 oz|360|180|10|15|9|d
Orange juice|1 cup|248|112|2|26|0|
Soda|12 oz can|355|140|0|39|0|x
Sports drink|12 oz|355|80|0|21|0|x
Pizza, cheese|1 slice|107|285|12|36|10|gd
Pizza, pepperoni|1 slice|111|313|13|36|13|gdmx
Cheeseburger|1 burger|150|400|21|33|20|gdm
Hamburger|1 burger|110|265|13|30|10|gm
Chicken nuggets|6 pieces|96|270|14|16|17|gm
Fried chicken sandwich|1 sandwich|185|450|28|42|19|gdm
Chicken burrito bowl|1 bowl|500|650|42|68|23|md
Burrito, beef and bean|1 burrito|230|480|22|58|18|gmd
Taco, beef|1 taco|100|190|10|15|10|md
Turkey sandwich|1 sandwich|200|350|24|38|11|gmd
Peanut butter and jelly|1 sandwich|100|380|13|50|16|gn
Chicken Caesar salad|1 bowl|300|440|33|14|28|mdfeg
Chicken noodle soup|1 cup|240|90|6|10|3|gme
Chili with beans|1 cup|250|290|20|25|12|m
Mac and cheese|1 cup|200|380|15|47|15|gd
Spaghetti with meat sauce|1 cup|250|330|17|40|11|gm
Sushi, salmon roll|8 pieces|200|300|13|42|8|f
Chicken stir-fry|1 cup|220|250|24|14|11|m
Pancakes|2 medium|76|175|5|22|7|gde
Waffle|1 medium|75|220|6|25|11|gde
Muffin, blueberry|1 medium|113|400|6|57|17|gde
Donut, glazed|1 donut|60|260|4|31|14|gde
Ice cream|1/2 cup|66|137|2|16|7|d
Cookie, chocolate chip|1 cookie|30|150|2|19|8|gde
Potato chips|1 oz|28|152|2|15|10|
Popcorn, air-popped|3 cups|24|93|3|19|1|
Pretzels|1 oz|28|108|3|23|1|g
Rice cake|1 cake|9|35|1|7|0|
`;
export const FOODS = RAW.trim().split('\n').map((l) => {
  const [name, serving, g, cal, p, c, f, tags = ''] = l.split('|');
  return { name, serving, grams: +g, cal: +cal, p: +p, c: +c, f: +f, tags };
});

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
// Every typed word must start a word in the name; names that begin with the query come first.
export function searchFoods(q, list = FOODS, limit = 12) {
  const words = norm(q).split(' ').filter(Boolean).map((w) => (w.length > 3 ? w.replace(/(es|s)$/, '') : w));
  if (!words.length) return [];
  return list.map((f) => {
    const n = norm(f.name), parts = n.split(' ');
    if (!words.every((w) => parts.some((x) => x.startsWith(w)))) return null;
    return { f, s: (n.startsWith(words[0]) ? 0 : 10) + parts.length };
  }).filter(Boolean).sort((a, b) => a.s - b.s).slice(0, limit).map((x) => x.f);
}

// The user's own foods, most used first, rebuilt from the log.
export function recentFoods(meals, limit = 12) {
  const map = new Map();
  meals.slice(-300).forEach((m, i) => {
    const k = m.name.trim().toLowerCase(), q = +m.qty || 1, old = map.get(k);
    map.set(k, { name: m.name, serving: m.serving || '1 serving', grams: m.grams || 0, cal: m.cal / q, p: m.prot / q, c: m.carb / q, f: m.fat / q, tags: m.tags || '', n: (old?.n || 0) + 1, last: i, mine: true });
  });
  return [...map.values()].sort((a, b) => b.n * 8 + b.last - (a.n * 8 + a.last)).slice(0, limit);
}

export const DIET_BLOCK = { none: '', pescatarian: 'm', vegetarian: 'mf', dairyfree: 'd', glutenfree: 'g' };
export const DIETS = [['none', 'No restrictions'], ['pescatarian', 'Pescatarian'], ['vegetarian', 'Vegetarian'], ['dairyfree', 'Dairy-free'], ['glutenfree', 'Gluten-free']];
const PICKS = new Set(['Chicken breast, cooked', 'Salmon, cooked', 'Tuna, canned in water', 'Ground turkey, cooked', 'Ground beef 90/10, cooked', 'Greek yogurt, plain nonfat', 'Cottage cheese, low-fat',
  'Egg', 'Lentils, cooked', 'Tofu, firm', 'Tempeh', 'Plant protein', 'Whey protein', 'Cod, cooked', 'Bison, ground', 'Venison', 'Sardines', 'Black beans, cooked']);
// Foods that close most of the protein gap without overshooting calories.
export function suggestFoods({ cal, prot }, { diet = 'none', faith } = {}, seed = 0) {
  if (prot < 12 || cal < 80) return [];
  const block = (DIET_BLOCK[diet] || '') + (faith ? 'x' : '');
  const ok = FOODS.filter((f) => PICKS.has(f.name) && ![...block].some((t) => f.tags.includes(t)) && f.cal <= cal);
  const ranked = ok.map((f, i) => ({ f, s: Math.abs(Math.min(prot, 35) - f.p) + ((i * 7 + seed * 5) % 11) })).sort((a, b) => a.s - b.s);
  return ranked.slice(0, 3).map((x) => x.f);
}

export const SLOTS = [['breakfast', 'Breakfast', 'sunrise'], ['lunch', 'Lunch', 'sun'], ['dinner', 'Dinner', 'moon'], ['snack', 'Snacks', 'apple']];
export const slotForTime = (d = new Date()) => { const h = new Date(d).getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 22 ? 'dinner' : 'snack'; };
export const slotOf = (m) => m.slot || slotForTime(m.ts);
