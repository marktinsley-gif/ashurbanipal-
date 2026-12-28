// Fixed words for the screen: the rules summary and the settings labels.

export const SETTING_LABELS = {
  eras: 'Eras',
  roundsPerEra: 'Rounds per era',
  dice: 'Dice rolled for each turn (plus the shared die)',
  startingSilver: 'Starting silver',
  tyreSilver: 'Starting silver for Baal of Tyre',
  egyptSilver: 'Starting silver for Psamtik of Egypt',
  incomeAction: 'Silver for “take silver” instead of an action',
  priceMin: 'Lowest market price',
  priceMax: 'Highest market price',
  inflation: 'Rise in every price at the end of each era',
  buildSilver: 'Flat silver fee per building, levels 1–8 (0 = none)',
  output: 'Goods produced by a building, levels 1–8',
  buildingPoints: 'Points for building, levels 1–8 (types not listed below)',
  pointsByType: 'Points for building particular types, levels 1–8',
  outputByType: 'Goods produced by particular buildings, levels 1–8',
  forgePoints: 'Points a forge scores each time it produces',
  lumberDoubleFrom: 'Level from which a lumber camp counts as two buildings for majorities',
  stablesFreeRoad: 'Stables levels that give a free road',
  copperTech: 'Copper mine levels that give a technology tile',
  rulers: 'Rulers drafted at the start (true or false)',
  leadersScoreLater: 'First two scoring regions are never a player’s home region (true or false)',
  homeMultiplier: 'Majority points multiplier in your ruler’s home region',
  sellConnected: 'Producing sells at any connected market (owner chooses), not just the region’s own',
  holdBack: 'Players who would pay tolls may keep goods back when a region produces (true or false)',
  assyriaHomeMultiplier: 'Majority points multiplier in Assyria for Ashurbanipal',
  homeEveryEra: 'Home region also scores for you every era (true or false; test option)',
  develop: 'Develop action on (true or false)',
  developRows: 'Skipped levels count towards rows (true or false)',
  silverPerPoint: 'Leftover silver per end-game point (0 = off)',
  buildGoods: 'Number of goods a building needs, levels 1–8',
  recipes: 'Goods each building needs, taken in order and repeated as needed',
  longestRoute: 'End-game points for 1st–4th longest route of your own connections',
  landCost: 'Road cost',
  seaCost: 'Sea lane and river route cost',
  tollLand: 'Points to the owner when someone uses their road',
  tollSea: 'Points to the owner when someone uses their sea lane or river route',
  primaryPoints: 'Era scoring, first region: points for 1st–4th',
  secondaryPoints: 'Era scoring, second region: points for 1st–4th',
};

// Each [[name]] is a picture drawn by js/ui/rules.js.
export const RULES_HTML = `<h3>The game in brief</h3>
<p>You are one of the great rulers of the Near East around 650 BC. Over six eras you build farms, workshops, mines and stables in towns across six regions, link them with roads, sea lanes and river routes, and trade in each region's market. The player with the most points at the end wins. Points come from:</p>
<ul>
<li><b>Majorities:</b> having the most buildings in the regions scored at the end of each era.</li>
<li><b>Buildings:</b> every building scores as soon as you build it, by its type and level.</li>
<li><b>Connections:</b> other players give you points whenever they use your roads, sea lanes and river routes, and the longest routes score at the end.</li>
<li><b>Technology tiles:</b> some give points or silver, and the rest make your other actions stronger.</li>
</ul>

<h3>Regions, goods and dice</h3>
<p>There are six regions and six goods. Each good is made by its own type of building. Each die number stands for one region and one type of building:</p>
[[dice]]
<p>You use dice in pairs. When you build, one die picks the building and the other picks the region, and you choose which is which. For example, a 3 and a 5 can mean either of these:</p>
[[pair]]
<p>Other actions read their two dice more simply, as the next section shows.</p>
<p class="muted small">Regions are numbered west to east across the map. Each number pairs a region with the building that suits it least, so the only build that needs a double is a region's weakest one.</p>

[[turn]]

<h3>How the game runs</h3>
[[eras]]
<p><b>Setup.</b> Shuffle the order of play. Each player chooses a ruler, starting with the last player in turn order and going backwards (see Rulers, below). Everyone starts with 20 silver, except for two rulers: Psamtik of Egypt and Baal of Phoenicia start with 28. Every player is already present in all six capitals, which hold the markets. Finally, everyone rolls their own dice for their first turn and leaves them in view.</p>
<p><b>Eras, rounds and actions.</b> The game lasts 6 eras, and each era has 3 rounds. In each round every player takes one turn, in order, and each turn is two actions. So you take 18 turns, or 36 actions, in the whole game. At the end of each era two regions score majorities. The full scoring order is shown on the table from the first turn.</p>
<p><b>Your board.</b> You have six building types, each a column of 8 levels that you climb one level at a time, starting at level 1. Completing a <b>row</b> (the same level in all six columns) earns a technology tile.</p>
[[row]]

<h3>Connections and tolls</h3>
<p>Most actions need you to be <b>connected</b> to a place: there must be a path of built connections to it from one of your buildings or from any capital. The connections on the path don't have to be yours, but each of another player's that you use gives its owner a <b>toll</b>: 1 point for a road, 2 for a sea lane or river route.</p>
[[toll]]

<h3>Markets</h3>
<p>Each region's capital has a market with its own price for each of the six goods, from 1 to 15 silver.</p>
<ul>
<li><b>Buying:</b> when you need goods, you buy them in any market you are connected to from where you are building. Each good you buy raises its price there by 1, but you pay the price from before the rise for everything you buy at once.</li>
<li><b>Selling:</b> goods are sold only by producing (see Produce), in any market the building is connected to. Production lowers prices.</li>
</ul>
[[buying]]
<p>So prices go up as players build and down as they produce. A far market can be cheaper, but the tolls you pay to reach it count too.</p>

<h3>Build</h3>
<p>Place your next building of that type, one level above the last, on an open spot for it in the chosen region that you are connected to. You may have only <b>one building in each town</b>. A spot that takes two building types can only be used while the town has no open spot for that type alone.</p>
<p>Buildings cost goods, bought at market prices. Higher levels need more: 1 good at levels 1–2, 2 at levels 3–4, then 3, 4, 5 and 6 at levels 5 to 8. Each building needs two kinds of goods, taken in turn (first, second, first and so on). A building scores its points as soon as you build it, and each type also has a job:</p>
[[buildings]]

<h3>Connect</h3>
<p>Build a connection touching the chosen region, from a place you are connected to. A <b>road</b> costs 2 silver and 1 horse. A <b>sea lane</b> or <b>river route</b> (along the Tigris, Euphrates, Nile and the rivers of Elam) costs 3 silver and just 1 cedar, and needs the Phoenician pilots tile. The price is the same however long the connection is. Other players pay you tolls whenever they use your connections.</p>
[[connections]]

<h3>Produce</h3>
<p>Every building in the chosen region produces, including other players'. Each building's goods sell in a market its owner can reach from the building's town along built connections. If a building can reach more than one, its owner chooses where, paying tolls as usual (the region's own market is suggested first). You pay for each connection once per production, however many goods or buildings use it.</p>
<p><b>Keeping goods back:</b> if every market a building can reach would mean paying tolls, you may choose not to sell its goods. You get no silver for them, pay no tolls, and they don't lower the price. A forge kept back doesn't score its point. You're only asked when you have a choice.</p>
<p>Everyone is paid at the prices from <i>before</i> production. Once everyone has sold, the price of each good falls in each market by the amount sold there.</p>
[[produce]]

<h3>Develop</h3>
<p>Skip early levels on your board, so that you reach the stronger ones sooner. Each of your two dice names a building type, and the regions on them don't matter. You skip the <b>next level</b> of each type, so the building you place after that is one level higher.</p>
[[develop]]
<ul>
<li><b>Two different dice:</b> skip one level of both types, or of just one of them.</li>
<li><b>A double:</b> skip one or two levels of that type.</li>
<li><b>Cost:</b> 1 iron for each level you skip, bought in whichever of the six markets has the cheapest iron. You don't need a connection to it, so no roads are used and there are no tolls. The price of iron there then rises by 1 for each iron you bought.</li>
<li><b>What you give up:</b> a skipped level never goes on the map. It scores no points, makes no goods, doesn't count for majorities, and gives no free road or technology tile of its own.</li>
<li><b>What you keep:</b> it still counts towards completing a row.</li>
</ul>

<h3>Technology tiles</h3>
<p>Completing a row of buildings lets you take any technology tile still available. There is one of each, so it's a race.</p>
[[tiles]]

<h3>End of era scoring</h3>
<p>At the end of each era two regions score. In each, the players with the most buildings there win points: 12, 6, 3 and 0 in the era's first region, and 6, 3, 0 and 0 in its second. You need at least one building in a region to score there.</p>
[[majority]]
<ul>
<li><b>Ties:</b> the tied player with more connections touching the region comes first. Players who are still tied share the points of their places, rounded down.</li>
<li><b>Home region:</b> when your ruler's home region scores, your points there are doubled.</li>
</ul>
<p><b>The exception is Ashurbanipal</b>, in two ways:</p>
<ul>
<li>Ashurbanipal wins every tie, in any region, before connections are counted.</li>
<li>Ashurbanipal's home region, Assyria, does not score double.</li>
</ul>
<p>An era's second region is the next era's first. The order is random, except that the first two regions are never a player's home region, so nobody's home scores before the end of era 2.</p>

<h3>End of game scoring</h3>
<p>Buildings have already scored when they were built, so only one thing is left after the sixth era's scoring:</p>
<ul>
<li><b>Longest route:</b> players score for the length of their longest route of their own connections, each counted once: 15, 10, 5 and 0 points for 1st to 4th. Tied players share the average of their places, rounded down. You need at least one connection to score.</li>
</ul>
[[route]]
<p>The player with the most points wins.</p>

<h3>Rulers</h3>
<p>Each player is one of six rulers, chosen at the start. Your ruler's home region scores double majority points for you (except Ashurbanipal), and you get your ruler's power:</p>
[[rulers]]`;
