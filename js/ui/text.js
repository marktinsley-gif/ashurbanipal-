// Fixed words for the screen: the rules summary and the settings labels.

export const SETTING_LABELS = {
  eras: 'Eras',
  roundsPerEra: 'Rounds per era',
  dice: 'Dice rolled each turn (plus the shared die)',
  startingSilver: 'Starting silver',
  incomeAction: 'Silver for “take silver” instead of an action',
  priceMin: 'Lowest market price',
  priceMax: 'Highest market price',
  inflation: 'Rise in every price at the end of each era',
  buildSilver: 'Flat silver fee per building, levels 1–8 (0 = none)',
  output: 'Goods produced by a building, levels 1–8',
  buildingPoints: 'End-game points per building, levels 1–8 (types not listed below)',
  pointsByType: 'End-game points for particular buildings, levels 1–8',
  outputByType: 'Goods produced by particular buildings, levels 1–8',
  forgePoints: 'Points a forge scores each time it produces',
  lumberDoubleFrom: 'Level from which a lumber camp counts as two buildings for majorities',
  stablesFreeRoad: 'Stables levels that give a free road',
  copperTech: 'Copper mine levels that give a technology tile',
  rulers: 'Rulers drafted at the start (true or false)',
  leadersScoreLater: 'First two scoring regions are never a player’s home region (true or false)',
  homeMultiplier: 'Majority points multiplier in your ruler’s home region',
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
<h3>Goal</h3>
<p>Score the most points over 6 eras of 4 rounds. Points come from majorities in the regions scored each era, from other players using your connections, from your buildings and longest route at the end, and from some technology tiles.</p>
<h3>Rulers</h3>
<p>Before the game starts, each player chooses a ruler, starting with the last player and going backwards. Your ruler's <b>home region</b> scores <b>double majority points</b> for you whenever it is scored, and you get your ruler's power:</p>
<ul>
<li><b>Ashurbanipal of Assyria</b>, Assyria's armies: you win every tie for a majority, in any region, before connections are counted.</li>
<li><b>Shamash-shum-ukin of Babylonia</b>, Babylon's scribes: start with a building discount tile of your choice.</li>
<li><b>Psamtik I of Egypt</b>, Lord of the Nile: start with a level 1 farm in Memphis. Build river routes without the Phoenician pilots tile; each use of one of your river routes gives you 1 extra point.</li>
<li><b>Teumman of Elam</b>, Elamite raids: once per era, set the shared die you were handed to any number before you use it.</li>
<li><b>Baal I of Tyre</b>, Tyrian ships: build sea lanes without the Phoenician pilots tile; whenever someone uses one of your sea lanes you also take 2 silver.</li>
<li><b>Rusa II of Urartu</b>, Urartian smiths: Develop costs you no iron.</li>
</ul>
<h3>Your turn</h3>
<p>Roll 4 dice and add the <b>shared die</b> passed on by the player before you. Take <b>two actions</b>, each using two dice. The die left over is passed on as the next player's shared die.</p>
<ul>
<li><b>Build:</b> one die picks the building and the other the region.</li>
<li><b>Connect</b> or <b>Produce:</b> one die picks the region; the other die can show anything.</li>
<li><b>Develop:</b> the two dice name two building types; skip one level of each, or two levels of one type with a double. You may develop just one of them.</li>
<li>Or take silver with any two dice.</li>
</ul>
<table class="legend"><thead><tr><th>Die</th><th>Building</th><th>Region</th></tr></thead><tbody>
<tr><td>1</td><td>Forge (iron)</td><td>Egypt</td></tr>
<tr><td>2</td><td>Stables (horses)</td><td>Phoenicia</td></tr>
<tr><td>3</td><td>Farm (grain)</td><td>Urartu</td></tr>
<tr><td>4</td><td>Lumber camp (cedar)</td><td>Assyria</td></tr>
<tr><td>5</td><td>Copper mine (copper)</td><td>Babylonia</td></tr>
<tr><td>6</td><td>Weaving house (textiles)</td><td>Elam</td></tr>
</tbody></table>
<p class="muted small">Regions are numbered west to east across the map. Each die number pairs a region with the building that suits it least, so the only build that needs a double is a region's weakest one.</p>
<h3>Building</h3>
<p>Each building type is a column of 8 levels on your board, built in order. A building goes on an open spot in the chosen region that allows that type, and that you are <b>connected</b> to: a path of built connections from one of your buildings or from any capital (everyone starts with presence in all six capitals). You may have only <b>one building in each town</b>, and a spot that takes two types can only be used while the town has no open spot for that type alone (as in Brass). The connections don't have to be yours, but each one of someone else's that you use gives its owner 1 point (2 for a sea lane or river route).</p>
<p>Buildings cost the goods they need, bought at market price. Higher levels need more goods: 1 at levels 1–2, 2 at levels 3–4, then 3, 4, 5 and 6 at levels 5 to 8. You buy in any market (capital) you can trace a path of built connections to from the building spot, so you must be connected to at least one. The cost of a far market is the points you give to the owners of other players' connections along the way. Each good you buy raises its price there by 1, so buying 2 copper raises copper by 2. You pay the price from before the rise for all of them.</p>
<p><b>Each building has a job</b> (first guesses, all in the settings):</p>
<ul>
<li><b>Weaving house:</b> few points early, many late (0, 1, 2, 4, 8, 13, 19, 27).</li>
<li><b>Farm:</b> steady points from level 1 (2, 2, 3, 3, 3, 3, 3, 3).</li>
<li><b>Forge:</b> scores little at the end (0 to 3) but produces more (1 to 4), and scores 1 point each time it produces.</li>
<li><b>Lumber camp:</b> from level 6, each one counts as two buildings for majorities.</li>
<li><b>Stables:</b> stables at levels 2, 4, 6 and 8 each give a free road (normal connection rules, any region, no cost).</li>
<li><b>Copper mine:</b> levels 2, 4 and 6 each give a technology tile, without needing a row.</li>
</ul>
<p>Completing a <b>row</b> (the same level of all six buildings) lets you take any <b>technology tile</b> still available. There is one of each, so it's a race.</p>
<h3>Technology tiles</h3>
<ul>
<li><b>Dice:</b> once per turn set a die to any value; once per turn turn a die by 1; once per turn re-roll a die; or roll an extra die each turn (use 4 of 6, pass on 1 of the 2 left).</li>
<li><b>Points:</b> 5, 4, 3 or 2 points, scored when you take the tile.</li>
<li><b>Building discounts:</b> one per building type; that building needs one fewer good, so its level 1 and 2 buildings need none.</li>
<li><b>Production boosts:</b> one per good; +1 silver for each of that good your buildings sell.</li>
<li><b>Connections:</b> build a second connection in the other die's region when you connect (paid in full); build sea lanes and river routes; connections need one fewer good; or count one other player's connection as yours for longest route.</li>
</ul>
<h3>Develop</h3>
<p>Move up your board without building, as in Brass. Each level skipped costs <b>1 iron</b>, bought at the cheapest market your network reaches (with tolls as usual). A skipped level never goes on the map, so it gives no points, output, majority presence or perk (no free road, no copper tile), but it <b>counts towards completing a row</b>, so Develop can help you reach technology tiles sooner.</p>
<h3>Connect</h3>
<p>Build a connection touching the chosen region, from a place you are connected to. Roads cost silver and a horse. Sea lanes and river routes (along the Tigris, Euphrates, Nile and the rivers of Elam) cost silver and cedar, and need the Phoenician pilots tile.</p>
<h3>Produce</h3>
<p>Every building in the region produces, including other players'. Each owner sells their goods at that region's price <i>before</i> production. Then each good's price falls by the amount of it produced there (as in Clans of Caledonia).</p>
<p>Prices run from 1 to 15. There is no inflation (it can be switched back on under “Placeholder numbers”).</p>
<h3>Scoring</h3>
<p>At the end of each era two regions score for the most buildings there (connections break ties). An era's second region is the next era's first. The order is random, but the <b>first two regions are never a player's home region</b>, so nobody's home region scores before the end of era 2. The order is settled once everyone has a ruler, then shown on the table. At the end, every building scores by its type and level (see each building's job). Players also score by the length of their <b>longest route</b> of their own connections (roads, sea lanes and river routes, each counted once): 15, 10, 5 and 0 points for 1st to 4th. Tied players share the average of the places they cover, rounded down. You need at least one connection to score.</p>
<p class="muted">All numbers are placeholders: change them under “Placeholder numbers”.</p>`;
