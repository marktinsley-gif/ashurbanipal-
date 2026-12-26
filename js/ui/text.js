// Fixed words for the screen: the rules summary and the settings labels.

export const SETTING_LABELS = {
  eras: 'Eras',
  roundsPerEra: 'Rounds per era',
  dice: 'Dice rolled each turn (plus the shared die)',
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

export const RULES_HTML = `
<h3>The game in brief</h3>
<p>You are one of the great rulers of the Near East around 650 BC. Over six eras you build farms, workshops, mines and stables in real towns across six regions, link them with roads, sea lanes and river routes, and trade in each region's market. The player with the most points at the end wins. Points come from:</p>
<ul>
<li><b>Majorities:</b> having the most buildings in the regions scored at the end of each era.</li>
<li><b>Buildings:</b> every building scores as soon as you build it, by its type and level.</li>
<li><b>Connections:</b> other players give you points whenever they use your roads, sea lanes and river routes, and the longest routes score at the end.</li>
<li><b>Technology tiles:</b> some give points, and the rest make your other actions stronger.</li>
</ul>

<h3>How the game runs</h3>
<p><b>Setup.</b> Each player chooses a ruler, starting with the last player in turn order and going backwards (see Rulers, below). Everyone starts with 20 silver (Psamtik and Baal 28) and is already present in all six capitals, which hold the markets.</p>
<p><b>Eras and rounds.</b> The game lasts 6 eras of 3 rounds. In each round every player takes one turn, in order. At the end of each era two regions score majorities. The full scoring order is shown on the table from the first turn.</p>
<p><b>Your board.</b> You have six building types, each a column of 8 levels that you climb one level at a time, starting at level 1. Completing a <b>row</b> (the same level in all six columns) earns a technology tile.</p>

<h3>Your turn</h3>
<p>Roll 4 dice and add the <b>shared die</b> handed on by the player before you. Take <b>two actions</b>, each using two of the dice. Of the dice you don't use, you choose one to hand on as the next player's shared die.</p>
<p>Every die number stands for both a building type and a region:</p>
<table class="legend"><thead><tr><th>Die</th><th>Building</th><th>Region</th></tr></thead><tbody>
<tr><td>1</td><td>Forge (iron)</td><td>Egypt</td></tr>
<tr><td>2</td><td>Stables (horses)</td><td>Phoenicia</td></tr>
<tr><td>3</td><td>Farm (grain)</td><td>Urartu</td></tr>
<tr><td>4</td><td>Lumber camp (cedar)</td><td>Assyria</td></tr>
<tr><td>5</td><td>Copper mine (copper)</td><td>Babylonia</td></tr>
<tr><td>6</td><td>Weaving house (textiles)</td><td>Elam</td></tr>
</tbody></table>
<p class="muted small">Regions are numbered west to east across the map. Each number pairs a region with the building that suits it least, so the only build that needs a double is a region's weakest one.</p>
<p>The actions, each explained below:</p>
<ul>
<li><b>Build:</b> one die picks the building type, the other the region.</li>
<li><b>Connect:</b> one die picks the region; the other can show anything.</li>
<li><b>Produce:</b> one die picks the region; the other can show anything.</li>
<li><b>Develop:</b> the two dice name two building types to move up your board without building.</li>
<li><b>Take 4 silver</b> with any two dice.</li>
</ul>

<h3>Connections and tolls</h3>
<p>Most actions need you to be <b>connected</b> to a place: there must be a path of built connections to it from one of your buildings or from any capital. The connections on the path don't have to be yours, but each of another player's that you use gives its owner a <b>toll</b>: 1 point for a road, 2 for a sea lane or river route.</p>

<h3>Markets</h3>
<p>Each region's capital has a market with its own price for each of the six goods, from 1 to 15 silver.</p>
<ul>
<li><b>Buying:</b> when you need goods, you buy them in any market you are connected to from where you are building. Each good you buy raises its price there by 1, but you pay the price from before the rise for everything you buy at once.</li>
<li><b>Selling:</b> goods are sold only by producing (see Produce). Production lowers prices.</li>
</ul>
<p>So prices go up as players build and down as they produce. A far market can be cheaper, but the tolls you pay to reach it count too.</p>

<h3>Build</h3>
<p>Place your next building of that type, one level above the last, on an open spot for it in the chosen region that you are connected to. You may have only <b>one building in each town</b>. A spot that takes two building types can only be used while the town has no open spot for that type alone.</p>
<p>Buildings cost goods, bought at market prices. Higher levels need more: 1 good at levels 1–2, 2 at levels 3–4, then 3, 4, 5 and 6 at levels 5 to 8. Each building needs two kinds of goods, taken in turn (first, second, first and so on). A building scores its points as soon as you build it, and each type also has a job:</p>
<table class="legend"><thead><tr><th>Building</th><th>Goods</th><th>Points, levels 1–8</th><th>Job</th></tr></thead><tbody>
<tr><td>Weaving house</td><td>grain, cedar</td><td><b>0, 0, 0, 1, 5, 11, 19, 28</b></td><td>Worth nothing at first, then far more than anything else.</td></tr>
<tr><td>Farm</td><td>copper, textiles</td><td>2, 3, 4, 4, 5, 6, 8, 10</td><td>Steady points from level 1.</td></tr>
<tr><td>Forge</td><td>cedar, copper</td><td>0, 0, 1, 2, 3, 5, 7, 9</td><td>Produces more (1 to 4 iron) and scores 1 point each time it produces.</td></tr>
<tr><td>Lumber camp</td><td>copper, grain</td><td>0, 1, 2, 3, 4, 6, 8, 10</td><td>From level 6, counts as two buildings for majorities.</td></tr>
<tr><td>Stables</td><td>grain, textiles</td><td>0, 1, 2, 3, 4, 6, 8, 10</td><td>Levels 2, 4, 6 and 8 each give a free road to any region you can connect to.</td></tr>
<tr><td>Copper mine</td><td>cedar, textiles</td><td>0, 1, 2, 3, 4, 6, 8, 10</td><td>Levels 2, 4 and 6 each give a technology tile, without needing a row.</td></tr>
</tbody></table>

<h3>Connect</h3>
<p>Build a connection touching the chosen region, from a place you are connected to. A <b>road</b> costs 2 silver and a horse. A <b>sea lane</b> or <b>river route</b> (along the Tigris, Euphrates, Nile and the rivers of Elam) costs 3 silver and cedar, and needs the Phoenician pilots tile. Other players pay you tolls whenever they use your connections.</p>

<h3>Produce</h3>
<p>Every building in the chosen region produces, including other players'. Each owner sells their goods at that region's price <i>before</i> production. Then the price of each good falls by the amount of it produced there.</p>

<h3>Develop</h3>
<p>Move up your board without building: skip one level of each of the two building types on your dice, or two levels of one type with a double. You may develop just one of them. Each level skipped costs <b>1 iron</b>, bought at the cheapest market you are connected to. A skipped level never goes on the map, so it gives no points, output, majority presence or job (no free road, no copper tile), but it <b>counts towards completing a row</b>.</p>

<h3>Technology tiles</h3>
<p>Completing a row lets you take any technology tile still available. There is one of each, so it's a race.</p>
<ul>
<li><b>Dice:</b> once per turn set a die to any value; once per turn turn a die by 1; once per turn re-roll a die; or roll an extra die each turn.</li>
<li><b>Points:</b> 5, 4, 3 or 2 points, scored when you take the tile.</li>
<li><b>Building discounts:</b> one per building type; that building needs one fewer good, so its level 1 and 2 buildings need none.</li>
<li><b>Production boosts:</b> one per good; +1 silver for each of that good your buildings sell.</li>
<li><b>Connections:</b> build a second connection in the other die's region when you connect (paid in full); build sea lanes and river routes (Phoenician pilots); connections need one fewer good; or count one other player's connection as yours for longest route.</li>
</ul>

<h3>End of era scoring</h3>
<p>At the end of each era two regions score. In each, the players with the most buildings there win points: 8, 4, 2 and 0 in the era's first region, and 4, 2, 0 and 0 in its second. You need at least one building in a region to score there. Ashurbanipal wins every tie. Other ties are broken by the number of your connections touching the region; players still tied share the points of their places, rounded down. Each player's ruler's <b>home region</b> scores double for them, except Ashurbanipal's.</p>
<p>An era's second region is the next era's first. The order is random, except that the first two regions are never a player's home region, so nobody's home scores before the end of era 2.</p>

<h3>End of game scoring</h3>
<p>Buildings have already scored when they were built, so only one thing is left after the sixth era's scoring:</p>
<ul>
<li><b>Longest route:</b> players score for the length of their longest route of their own connections, each counted once: 15, 10, 5 and 0 points for 1st to 4th. Tied players share the average of their places, rounded down. You need at least one connection to score.</li>
</ul>
<p>The player with the most points wins.</p>

<h3>Rulers</h3>
<p>Each player is one of six rulers, chosen at the start. Your ruler's home region scores double majority points for you (except Ashurbanipal), and you get your ruler's power:</p>
<ul>
<li><b>Ashurbanipal of Assyria</b>, Assyria's armies: you win every tie for a majority, in any region, before connections are counted. Your home region does not score double, since your armies count everywhere.</li>
<li><b>Shamash-shum-ukin of Babylonia</b>, Babylon's scribes: start with a building discount tile of your choice.</li>
<li><b>Psamtik I of Egypt</b>, Lord of the Nile: start with 28 silver and a level 1 farm in Memphis. Build river routes without the Phoenician pilots tile; each use of one of your river routes gives you 1 extra point.</li>
<li><b>Teumman of Elam</b>, Elamite raids: once per era, set the shared die you were handed to any number before you use it.</li>
<li><b>Baal I of Phoenicia</b>, king of Tyre, Tyrian ships: start with 28 silver. Build sea lanes without the Phoenician pilots tile; whenever someone uses one of your sea lanes you also take 2 silver.</li>
<li><b>Rusa II of Urartu</b>, Urartian smiths: Develop costs you no iron.</li>
</ul>
<p class="muted">All numbers are placeholders: change them under “Placeholder numbers”. Inflation is off but can be switched back on there.</p>`;
