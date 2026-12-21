/* Retro Bowl College field switcher — team, bowl, championship and neutral fields.
 * Reads html5game/v2/lookup.csv (tab separated).
 * Normal team rows: 32 / team name / file.png
 * Competition rows: bowl:6002 / championship name / file.png
 * Rivalries: Florida-Georgia, Texas-Oklahoma and Army-Navy use their own atlas (style 2).
 * Generic neutral row: neutral / Neutral Site / _basic.png
 * Team colors are exclusively lookup.csv columns "color" and "color2".
 * No legacy helmet/shirt columns are read or required.
 * All files live in html5game/fields/ and must match the atlas size.
 */
(async () => {
  if (window.__RBCFieldSwitcherLoaded) {
    console.warn('[Field] Switcher is already installed.');
    return;
  }
  window.__RBCFieldSwitcherLoaded = true;

  // Export the debug command immediately, BEFORE lookup.csv and GameMaker's
  // GPU texture are ready. Early console calls wait until initialization.
  const bootstrap = { phase: 'loading', error: null, impl: null, resolve: null };
  bootstrap.ready = new Promise(resolve => { bootstrap.resolve = resolve; });
  window.__RBCFieldBootstrap = bootstrap;
  window.RBC27FieldStatus = () => ({
    phase: bootstrap.phase,
    error: bootstrap.error,
    version: 'standalone-weather-tiles-20261213'
  });
  window.forceBowlField = async (...args) => {
    if (bootstrap.phase === 'loading') {
      console.info('[Field] Loading field switcher; queued bowl preview until the game texture is ready.');
    }
    const ready = await bootstrap.ready;
    if (!ready || !bootstrap.impl) {
      console.error('[Field] Cannot preview bowl: field switcher did not initialize.',
        bootstrap.error || '');
      return false;
    }
    return bootstrap.impl(...args);
  };

  const ROOT = '/html5game/fields/';
  const PRO_ROOT = ROOT + 'pro/';
  const LOOKUP = '/html5game/v2/lookup.csv?v=cfpa-title-20261212';
  const CFPA_VENUE = 'bowl:990001'; // selection-only, not a real competition CID
  const OVERLAY_ROOT = ROOT + 'overlays/';
  const MUSIC_CITY_OVERLAY = 'musiccityendzones.png';
  const ROSE_BOWL_OVERLAY = 'rosebowlsidelines.png';
  const CFP_LOGO_OVERLAY = 'cfp.png';
  const CFP_QUARTER_FINAL_OVERLAY = 'qfinal.png';
  const CFP_SEMIFINAL_OVERLAYS = ['semifinal.png', 'sfinal.png'];
  const BOWL_ENDZONE_X_OFFSET = 1;
  const CFP_BADGE_LENGTH = 16;
  const CFP_BADGE_WIDTH = 24;
  const ENDZONE_ROOT = ROOT + 'endzones/';
  const HIGH_SCHOOL_ATLAS = 'Generic_HighSchool.png';
  // Stable legacy lookup filename -> standalone design. Generated from the
  // uploaded conference folders and the game's UID/team lookup; keep UID
  // and old atlas mappings intact for menus and compatibility fallback.
  const STANDALONE_FIELDS = Object.freeze({"251.png":"FBS/ACC/Boston College.png","253.png":"FBS/ACC/Clemson.png","254.png":"FBS/ACC/Duke.png","255.png":"FBS/ACC/Florida State.png","256.png":"FBS/ACC/Georgia Tech.png","257.png":"FBS/ACC/Louisville.png","258.png":"FBS/ACC/Miami.png","259.png":"FBS/ACC/NC State.png","260.png":"FBS/ACC/North Carolina.png","261.png":"FBS/ACC/Pitt.png","264.png":"FBS/ACC/Syracuse.png","265.png":"FBS/ACC/Virginia.png","266.png":"FBS/ACC/Virginia Tech.png","267.png":"FBS/ACC/Wake Forest.png","239.png":"FBS/B12/Cincinnati.png","East_Carolina.png":"FBS/AAC/East Carolina.png","241.png":"FBS/B12/Houston.png","168.png":"FBS/AAC/Memphis.png","169.png":"FBS/AAC/Navy.png","262.png":"FBS/ACC/SMU.png","176.png":"FBS/AAC/South Florida.png","172.png":"FBS/AAC/Temple.png","173.png":"FBS/AAC/Tulane.png","174.png":"FBS/AAC/Tulsa.png","248.png":"FBS/B12/UCF.png","237.png":"FBS/B12/Baylor.png","Iowa_State.png":"FBS/B12/Iowa State.png","243.png":"FBS/B12/Kansas.png","244.png":"FBS/B12/Kansas State.png","10.png":"FBS/SEC/Oklahoma.png","245.png":"FBS/B12/Oklahoma State.png","246.png":"FBS/B12/TCU.png","Texas.png":"FBS/SEC/Texas.png","247.png":"FBS/B12/Texas Tech.png","250.png":"FBS/B12/West Virginia.png","36.png":"FBS/B1G/Illinois.png","37.png":"FBS/B1G/Indiana.png","38.png":"FBS/B1G/Iowa.png","39.png":"FBS/B1G/Maryland.png","40.png":"FBS/B1G/Michigan.png","41.png":"FBS/B1G/Michigan St.png","42.png":"FBS/B1G/Minnesota.png","43.png":"FBS/B1G/Nebraska.png","44.png":"FBS/B1G/Northwestern.png","45.png":"FBS/B1G/Ohio State.png","47.png":"FBS/B1G/Penn State.png","48.png":"FBS/B1G/Purdue.png","49.png":"FBS/B1G/Rutgers.png","53.png":"FBS/B1G/Wisconsin.png","165.png":"FBS/AAC/Charlotte.png","191.png":"FBS/CUSA/FIU.png","167.png":"FBS/AAC/Florida Atlantic.png","207.png":"FBS/SBC/Louisiana Tech.png","208.png":"FBS/SBC/Marshall.png","195.png":"FBS/CUSA/Middle Tennessee.png","170.png":"FBS/AAC/North Texas.png","209.png":"FBS/SBC/Old Dominion.png","171.png":"FBS/AAC/Rice.png","211.png":"FBS/SBC/Southern Miss.png","175.png":"FBS/AAC/UAB.png","188.png":"FBS/MWC/UTEP.png","177.png":"FBS/AAC/UTSA.png","199.png":"FBS/CUSA/Western Kentucky.png","194.png":"FBS/CUSA/Liberty.png","164.png":"FBS/AAC/Army.png","238.png":"FBS/B12/BYU.png","197.png":"FBS/CUSA/New Mexico State.png","178.png":"FBS/IND/Notre Dame.png","179.png":"FBS/IND/UConn.png","225.png":"FBS/MAC/UMass.png","214.png":"FBS/MAC/Akron.png","215.png":"FBS/MAC/Ball State.png","216.png":"FBS/MAC/Bowling Green.png","217.png":"FBS/MAC/Buffalo.png","218.png":"FBS/MAC/Central Michigan.png","219.png":"FBS/MAC/Eastern Michigan.png","220.png":"FBS/MAC/Kent State.png","221.png":"FBS/MAC/Miami (OH).png","185.png":"FBS/MWC/Northern Illinois.png","222.png":"FBS/MAC/Ohio.png","224.png":"FBS/MAC/Toledo.png","226.png":"FBS/MAC/Western Michigan.png","180.png":"FBS/MWC/Air Force.png","227.png":"FBS/P12/Boise State.png","228.png":"FBS/P12/Colorado State.png","229.png":"FBS/P12/Fresno State.png","181.png":"FBS/MWC/Hawaii.png","183.png":"FBS/MWC/Nevada.png","184.png":"FBS/MWC/New Mexico.png","231.png":"FBS/P12/San Diego State.png","186.png":"FBS/MWC/San Jose State.png","187.png":"FBS/MWC/UNLV.png","233.png":"FBS/P12/Utah State.png","189.png":"FBS/MWC/Wyoming.png","235.png":"FBS/B12/Arizona.png","236.png":"FBS/B12/Arizona State.png","252.png":"FBS/ACC/California.png","240.png":"FBS/B12/Colorado.png","46.png":"FBS/B1G/Oregon.png","230.png":"FBS/P12/Oregon State.png","263.png":"FBS/ACC/Stanford.png","50.png":"FBS/B1G/UCLA.png","51.png":"FBS/B1G/USC.png","249.png":"FBS/B12/Utah.png","52.png":"FBS/B1G/Washington.png","234.png":"FBS/P12/Washington State.png","1.png":"FBS/SEC/Alabama.png","2.png":"FBS/SEC/Arkansas.png","3.png":"FBS/SEC/Auburn.png","4.png":"FBS/SEC/Florida.png","5.png":"FBS/SEC/Georgia.png","6.png":"FBS/SEC/Kentucky.png","7.png":"FBS/SEC/LSU.png","8.png":"FBS/SEC/Mississippi State.png","9.png":"FBS/SEC/Missouri.png","11.png":"FBS/SEC/Ole Miss.png","12.png":"FBS/SEC/South Carolina.png","13.png":"FBS/SEC/Tennessee.png","14.png":"FBS/SEC/Texas A&M.png","16.png":"FBS/SEC/Vanderbilt.png","200.png":"FBS/SBC/App State.png","201.png":"FBS/SBC/Arkansas State.png","202.png":"FBS/SBC/Coastal Carolina.png","203.png":"FBS/SBC/Georgia Southern.png","204.png":"FBS/SBC/Georgia State.png","206.png":"FBS/SBC/Louisiana.png","213.png":"FBS/SBC/UL Monroe.png","210.png":"FBS/SBC/South Alabama.png","232.png":"FBS/P12/Texas State.png","212.png":"FBS/SBC/Troy.png","205.png":"FBS/SBC/James Madison.png","131.png":"FCS/UAC/Austin Peay.png","132.png":"FCS/UAC/Central Arkansas.png","133.png":"FCS/UAC/Eastern Kentucky.png","192.png":"FBS/CUSA/Jacksonville State.png","193.png":"FBS/CUSA/Kennesaw State.png","134.png":"FCS/UAC/North Alabama.png","138.png":"FCS/BSKY/Cal Poly.png","139.png":"FCS/BSKY/Eastern Washington.png","140.png":"FCS/BSKY/Idaho.png","141.png":"FCS/BSKY/Idaho State.png","142.png":"FCS/BSKY/Montana.png","143.png":"FCS/BSKY/Montana State.png","144.png":"FCS/BSKY/Northern Arizona.png","145.png":"FCS/BSKY/Northern Colorado.png","146.png":"FCS/BSKY/Portland State.png","223.png":"FBS/MAC/Sacramento State.png","148.png":"FCS/BSKY/UC Davis.png","150.png":"FCS/BSKY/Weber State.png","151.png":"FCS/CAA/Bryant.png","152.png":"FCS/CAA/Campbell.png","88.png":"FCS/BSOV/Charleston Southern.png","90.png":"FCS/BSOV/Gardner-Webb.png","157.png":"FCS/CAA/North Carolina A&T.png","85.png":"FCS/NEC/Robert Morris.png","163.png":"FCS/CAA/Albany.png","190.png":"FBS/CUSA/Delaware.png","153.png":"FCS/CAA/Elon.png","154.png":"FCS/CAA/Hampton.png","155.png":"FCS/CAA/Maine.png","158.png":"FCS/CAA/New Hampshire.png","159.png":"FCS/CAA/Rhode Island.png","103.png":"FCS/PAT/Richmond.png","161.png":"FCS/CAA/Stony Brook.png","162.png":"FCS/CAA/Towson.png","104.png":"FCS/PAT/Villanova.png","105.png":"FCS/PAT/William & Mary.png","66.png":"FCS/IVY/Brown.png","67.png":"FCS/IVY/Columbia.png","68.png":"FCS/IVY/Cornell.png","69.png":"FCS/IVY/Dartmouth.png","70.png":"FCS/IVY/Harvard.png","71.png":"FCS/IVY/Penn.png","72.png":"FCS/IVY/Princeton.png","73.png":"FCS/IVY/Yale.png","74.png":"FCS/MEAC/Delaware St.png","75.png":"FCS/MEAC/Howard.png","76.png":"FCS/MEAC/Morgan St.png","78.png":"FCS/MEAC/Norfolk St.png","77.png":"FCS/MEAC/NC Central.png","79.png":"FCS/MEAC/South Carolina State.png","27.png":"FCS/MVFC/Illinois St.png","28.png":"FCS/MVFC/Indiana St.png","196.png":"FBS/CUSA/Missouri State.png","30.png":"FCS/MVFC/North Dakota.png","182.png":"FBS/MWC/North Dakota State.png","31.png":"FCS/MVFC/Northern Iowa.png","32.png":"FCS/MVFC/South Dakota.png","33.png":"FCS/MVFC/South Dakota State.png","34.png":"FCS/MVFC/Southern Illinois.png","95.png":"FCS/BSOV/Western Illinois.png","35.png":"FCS/MVFC/Youngstown State.png","80.png":"FCS/NEC/Central Connecticut.png","81.png":"FCS/NEC/Duquesne.png","82.png":"FCS/NEC/LIU.png","65.png":"FCS/IND/Merrimack.png","160.png":"FCS/CAA/Sacred Heart.png","_basic.png":"FCS/NEC/Saint Francis.png","86.png":"FCS/NEC/Stonehill.png","87.png":"FCS/NEC/Wagner.png","89.png":"FCS/BSOV/Eastern Illinois.png","91.png":"FCS/BSOV/Lindenwood.png","29.png":"FCS/MVFC/Murray State.png","92.png":"FCS/BSOV/Southeast Missouri State.png","Tennessee_State.png":"FCS/BSOV/Tennessee State.png","59.png":"FCS/SCON/Tennessee Tech.png","94.png":"FCS/BSOV/UT Martin.png","96.png":"FCS/PAT/Bucknell.png","97.png":"FCS/PAT/Colgate.png","98.png":"FCS/PAT/Fordham.png","99.png":"FCS/PAT/Georgetown.png","100.png":"FCS/PAT/Holy Cross.png","101.png":"FCS/PAT/Lafayette.png","102.png":"FCS/PAT/Lehigh.png","106.png":"FCS/PFL/Butler.png","107.png":"FCS/PFL/Davidson.png","108.png":"FCS/PFL/Dayton.png","109.png":"FCS/PFL/Drake.png","110.png":"FCS/PFL/Marist.png","111.png":"FCS/PFL/Morehead State.png","112.png":"FCS/PFL/Presbyterian.png","115.png":"FCS/PFL/St. Thomas.png","114.png":"FCS/PFL/San Diego.png","116.png":"FCS/PFL/Stetson.png","117.png":"FCS/PFL/Valparaiso.png","54.png":"FCS/SCON/Chattanooga.png","60.png":"FCS/SCON/The Citadel.png","55.png":"FCS/SCON/East Tennessee State.png","56.png":"FCS/SCON/Furman.png","57.png":"FCS/SCON/Mercer.png","58.png":"FCS/SCON/Samford.png","62.png":"FCS/SCON/Western Carolina.png","63.png":"FCS/SCON/Wofford.png","61.png":"FCS/SCON/VMI.png","18.png":"FCS/SLND/Houston Christian.png","19.png":"FCS/SLND/Incarnate Word.png","20.png":"FCS/SLND/Lamar.png","21.png":"FCS/SLND/McNeese.png","22.png":"FCS/SLND/Nicholls.png","23.png":"FCS/SLND/Northwestern State.png","24.png":"FCS/SLND/Southeastern Louisiana.png","17.png":"FCS/SLND/East Texas A&M.png","118.png":"FCS/SWAC/Alabama A&M.png","119.png":"FCS/SWAC/Alabama State.png","121.png":"FCS/SWAC/Bethune-Cookman.png","122.png":"FCS/SWAC/Florida A&M.png","124.png":"FCS/SWAC/Jackson State.png","125.png":"FCS/SWAC/Mississippi Valley State.png","120.png":"FCS/SWAC/Alcorn State.png","129.png":"FCS/SWAC/Arkansas-Pine Bluff.png","123.png":"FCS/SWAC/Grambling.png","126.png":"FCS/SWAC/Prairie View A&M.png","127.png":"FCS/SWAC/Southern.png","128.png":"FCS/SWAC/Texas Southern.png","130.png":"FCS/UAC/Abilene Christian.png","198.png":"FBS/CUSA/Sam Houston.png","147.png":"FCS/BSKY/Southern Utah.png","25.png":"FCS/SLND/Stephen F. Austin.png","135.png":"FCS/UAC/Tarleton State.png","149.png":"FCS/BSKY/Utah Tech.png","156.png":"FCS/CAA/Monmouth.png","83.png":"FCS/NEC/Mercyhurst.png","137.png":"FCS/UAC/West Georgia.png","84.png":"FCS/NEC/New Haven.png","26.png":"FCS/SLND/UT Rio Grande Valley.png","64.png":"FCS/IND/Chicago.png","136.png":"FCS/UAC/West Florida.png","natty.png":"Neutral and Postseason/natty.png","rosebowl.png":"Neutral and Postseason/rosebowl.png","sugar.png":"Neutral and Postseason/sugar.png","peach.png":"Neutral and Postseason/peach.png","orange.png":"Neutral and Postseason/orange.png","fiesta.png":"Neutral and Postseason/fiesta.png","cotton.png":"Neutral and Postseason/cotton.png","celebration.png":"Neutral and Postseason/celebration.png","citrusbowl.png":"Neutral and Postseason/citrusbowl.png","alamobowl.png":"Neutral and Postseason/alamobowl.png","gasparilla.png":"Neutral and Postseason/gasparilla.png","reliaquest.png":"Neutral and Postseason/reliaquest.png","holidaybowl.png":"Neutral and Postseason/holidaybowl.png","texasbowl.png":"Neutral and Postseason/texasbowl.png","lasvegas.png":"Neutral and Postseason/lasvegas.png","gatorbowl.png":"Neutral and Postseason/gatorbowl.png","duke.png":"Neutral and Postseason/duke.png","tony.png":"Neutral and Postseason/tony.png","musiccity.png":"Neutral and Postseason/musiccity.png","pinstripe.png":"Neutral and Postseason/pinstripe.png","liberty.png":"Neutral and Postseason/liberty.png","independence.png":"Neutral and Postseason/independence.png","curebowl.png":"Neutral and Postseason/curebowl.png","cactus.png":"Neutral and Postseason/cactus.png","military.png":"Neutral and Postseason/military.png","quicklane.png":"Neutral and Postseason/quicklane.png","armed.png":"Neutral and Postseason/armed.png","fenway.png":"Neutral and Postseason/fenway.png","hawaii.png":"Neutral and Postseason/hawaii.png","birmingham.png":"Neutral and Postseason/birmingham.png","first.png":"Neutral and Postseason/first.png","labowl.png":"Neutral and Postseason/labowl.png","newmexico.png":"Neutral and Postseason/newmexico.png","veteransbowl.png":"Neutral and Postseason/veteransbowl.png","lending.png":"Neutral and Postseason/lending.png","bahamas.png":"Neutral and Postseason/bahamas.png","potatobowl.png":"Neutral and Postseason/potatobowl.png","arizonabowl.png":"Neutral and Postseason/arizonabowl.png","myrtle.png":"Neutral and Postseason/myrtle.png","neworlean.png":"Neutral and Postseason/neworlean.png","bocaraton.png":"Neutral and Postseason/bocaraton.png","frisco.png":"Neutral and Postseason/frisco.png","68venture.png":"Neutral and Postseason/68venture.png","poptart.png":"Neutral and Postseason/poptart.png","rico.png":"Neutral and Postseason/rico.png","ponsettia.png":"Neutral and Postseason/ponsettia.png","bigten.png":"Neutral and Postseason/bigten.png","acc.png":"Neutral and Postseason/acc.png","big12.png":"Neutral and Postseason/big12.png","mac.png":"Neutral and Postseason/mac.png","sec.png":"Neutral and Postseason/sec.png","Army-Navy.png":"Rivalries/Army-Navy.png","florida_georgia.png":"Rivalries/florida_georgia.png","oklahoma_texas.png":"Rivalries/oklahoma_texas.png","d2/bluefield_state.png":"D2/CIAA/Bluefield State.png","d2/bowie_state.png":"D2/CIAA/Bowie State.png","d2/elizabeth_city_state.png":"D2/CIAA/Elizabeth City State.png","d2/fayetteville_state.png":"D2/CIAA/Fayetteville State.png","d2/johnson_c_smith.png":"D2/CIAA/Johnson C. Smith.png","d2/lincoln.png":"D2/CIAA/Lincoln (PA).png","d2/livingstone.png":"D2/CIAA/Livingstone.png","d2/bradshaw_field.png":"D2/CIAA/Shaw.png","d2/virginia_state.png":"D2/CIAA/Virginia State.png","d2/virginia_union.png":"D2/CIAA/Virginia Union.png","d2/winston_salem_state.png":"D2/CIAA/Winston-Salem State.png","d2/field_charleston.png":"D2/MEC/Charleston (WV).png","d2/field_concord.png":"D2/MEC/Concord.png","d2/field_fairmont.png":"D2/MEC/Fairmont State.png","d2/field_frostburg.png":"D2/MEC/Frostburg State.png","d2/field_glenville.png":"D2/MEC/Glenville State.png","d2/field_westliberty.png":"D2/MEC/West Liberty.png","d2/field_wvstate.png":"D2/MEC/West Virginia State.png","d2/field_wvwesleyan.png":"D2/MEC/West Virginia Wesleyan.png","d2/field_wheeling.png":"D2/MEC/Wheeling.png","d2/field_aic.png":"D2/NE10/American International.png","d2/field_assumption.png":"D2/NE10/Assumption.png","d2/field_bentley.png":"D2/NE10/Bentley.png","d2/field_franklinpierce.png":"D2/NE10/Franklin Pierce.png","d2/field_pace.png":"D2/NE10/Pace.png","d2/field_post.png":"D2/NE10/Post.png","d2/field_saintanselm.png":"D2/NE10/Saint Anselm.png","d2/field_southernct.png":"D2/NE10/Southern Connecticut.png","d2/field_bloomsburg.png":"D2/PSAC/Bloomsburg.png","d2/field_california.png":"D2/PSAC/California (PA).png","d2/field_clarion.png":"D2/PSAC/Clarion.png","d2/field_eaststroudsburg.png":"D2/PSAC/East Stroudsburg.png","d2/field_edinboro.png":"D2/PSAC/Edinboro.png","d2/field_gannon.png":"D2/PSAC/Gannon.png","d2/field_iup.png":"D2/PSAC/IUP.png","d2/field_kutztown.png":"D2/PSAC/Kutztown.png","d2/field_lockhaven.png":"D2/PSAC/Lock Haven.png","d2/field_millersville.png":"D2/PSAC/Millersville.png","d2/field_setonhill.png":"D2/PSAC/Seton Hill.png","d2/field_shepherd.png":"D2/PSAC/Shepherd.png","d2/field_shippensburg.png":"D2/PSAC/Shippensburg.png","d2/field_slipperyrock.png":"D2/PSAC/Slippery Rock.png","d2/field_westchester.png":"D2/PSAC/West Chester.png","d2/barton.png":"D2/CAR/Barton.png","d2/chowan.png":"D2/CAR/Chowan.png","d2/erskine.png":"D2/CAR/Erskine.png","d2/ferrum.png":"D2/CAR/Ferrum.png","d2/north_greenville.png":"D2/CAR/North Greenville.png","d2/shorter.png":"D2/CAR/Shorter.png","d2/unc_pembroke.png":"D2/CAR/UNC Pembroke.png","d2/field_anderson.png":"D2/SAC/Anderson (SC).png","d2/field_carsonnewman.png":"D2/SAC/Carson-Newman.png","d2/field_catawba.png":"D2/SAC/Catawba.png","d2/field_emoryhenry.png":"D2/SAC/Emory & Henry.png","d2/field_lenoirrhyne.png":"D2/SAC/Lenoir-Rhyne.png","d2/field_marshill.png":"D2/SAC/Mars Hill.png","d2/field_newberry.png":"D2/SAC/Newberry.png","d2/field_tusculum.png":"D2/SAC/Tusculum.png","d2/field_uvawise.png":"D2/SAC/UVA Wise.png","d2/field_wingate.png":"D2/SAC/Wingate.png","d2/field_albanystate.png":"D2/SIAC/Albany State.png","d2/field_allen.png":"D2/SIAC/Allen.png","d2/field_benedict.png":"D2/SIAC/Benedict.png","d2/field_centralstate.png":"D2/SIAC/Central State.png","d2/field_clarkatlanta.png":"D2/SIAC/Clark Atlanta.png","d2/field_edwardwaters.png":"D2/SIAC/Edward Waters.png","d2/field_fortvalleystate.png":"D2/SIAC/Fort Valley State.png","d2/field_kentuckystate.png":"D2/SIAC/Kentucky State.png","d2/field_lane.png":"D2/SIAC/Lane.png","d2/field_miles.png":"D2/SIAC/Miles.png","d2/field_morehouse.png":"D2/SIAC/Morehouse.png","d2/field_savannahstate.png":"D2/SIAC/Savannah State.png","d2/field_tuskegee.png":"D2/SIAC/Tuskegee.png","d2/field_deltastate.png":"D2/GSC/Delta State.png","d2/field_valdosta.png":"D2/GSC/Valdosta State.png","d2/field_westalabama.png":"D2/GSC/West Alabama.png","d2/field_davenport.png":"D2/GLIAC/Davenport.png","d2/field_ferrisstate.png":"D2/GLIAC/Ferris State.png","d2/field_grandvalley.png":"D2/GLIAC/Grand Valley State.png","d2/field_michigantech.png":"D2/GLIAC/Michigan Tech.png","d2/field_northernmichigan.png":"D2/GLIAC/Northern Michigan.png","d2/field_roosevelt_lakers.png":"D2/GLIAC/Roosevelt.png","d2/field_svsu.png":"D2/GLIAC/Saginaw Valley State.png","d2/Wayne state.Png":"D2/GLIAC/Wayne State (MI).png","d2/field_uindy.png":"D2/GLVC/Indianapolis.png","d2/field_lincoln.png":"D2/GLVC/Lincoln (MO).png","d2/field_mckendree.png":"D2/GLVC/McKendree.png","d2/field_missourist.png":"D2/GLVC/Missouri S&T.png","d2/field_quincy.png":"D2/GLVC/Quincy.png","d2/field_southwestbaptist.png":"D2/GLVC/Southwest Baptist.png","d2/field_truman.png":"D2/GLVC/Truman State.png","d2/field_upperiowa.png":"D2/GLVC/Upper Iowa.png","d2/field_jewell.png":"D2/GLVC/William Jewell.png","d2/field_ashland.png":"D2/GMAC/Ashland.png","d2/field_findlay.png":"D2/GMAC/Findlay.png","d2/field_hillsdale.png":"D2/GMAC/Hillsdale.png","d2/field_kentuckywesleyan.png":"D2/GMAC/Kentucky Wesleyan.png","d2/field_harvey.png":"D2/GMAC/Lake Erie.png","d2/field_northwood.png":"D2/GMAC/Northwood.png","d2/field_ohiodominican.png":"D2/GMAC/Ohio Dominican.png","d2/field_thomasmore.png":"D2/GMAC/Thomas More.png","d2/field_tiffin.png":"D2/GMAC/Tiffin.png","d2/field_walsh.png":"D2/GMAC/Walsh.png","d2/field_augustana.png":"D2/NSIC/Augustana (SD).png","d2/field_bemidjistate.png":"D2/NSIC/Bemidji State.png","d2/field_concordiastpaul.png":"D2/NSIC/Concordia-St. Paul.png","d2/field_jamestown.png":"D2/NSIC/Jamestown.png","d2/field_umary.png":"D2/NSIC/Mary.png","d2/field_minnesotaduluth.png":"D2/NSIC/Minnesota Duluth.png","d2/field_minnesotastate.png":"D2/NSIC/Minnesota State.png","d2/field_msumoorhead.png":"D2/NSIC/Minnesota State Moorhead.png","d2/field_minotstate.png":"D2/NSIC/Minot State.png","d2/field_northernstate.png":"D2/NSIC/Northern State.png","d2/field_siouxfalls.png":"D2/NSIC/Sioux Falls.png","d2/field_swmnstate.png":"D2/NSIC/Southwest Minnesota State.png","d2/field_waynestate.png":"D2/NSIC/Wayne State (NE).png","d2/field_winonastate.png":"D2/NSIC/Winona State.png","d2/field_arkansastech.png":"D2/GAC/Arkansas Tech.png","d2/field_arkansasmonticello.png":"D2/GAC/Arkansas-Monticello.png","d2/field_eastcentral.png":"D2/GAC/East Central.png","d2/field_harding.png":"D2/GAC/Harding.png","d2/field_henderson.png":"D2/GAC/Henderson State.png","d2/field_northwesternok.png":"D2/GAC/Northwestern Oklahoma State.png","d2/field_oklahomabaptist.png":"D2/GAC/Oklahoma Baptist.png","d2/field_ouachita.png":"D2/GAC/Ouachita Baptist.png","d2/field_southeastern.png":"D2/GAC/Southeastern Oklahoma State.png","d2/field_southernarkansas.png":"D2/GAC/Southern Arkansas.png","d2/field_southernnazarene.png":"D2/GAC/Southern Nazarene.png","d2/field_swosu.png":"D2/GAC/Southwestern Oklahoma State.png","d2/field_angelostate (2).png":"D2/LSC/Angelo State.png","d2/field_centralwashington.png":"D2/LSC/Central Washington.png","d2/field_easternnewmexico.png":"D2/LSC/Eastern New Mexico.png","d2/field_midwesternstate.png":"D2/LSC/Midwestern State.png","d2/field_sulross.png":"D2/LSC/Sul Ross State.png","d2/field_tamuk.png":"D2/LSC/Texas A&M-Kingsville.png","d2/UT_permian_basin.png":"D2/LSC/UT Permian Basin.png","d2/west_texas_am.png":"D2/LSC/West Texas A&M.png","d2/field_westernnewmexico.png":"D2/LSC/Western New Mexico.png","d2/field_westernoregon.png":"D2/LSC/Western Oregon.png","d2/field_centralmissouri.png":"D2/MIAA/Central Missouri.png","d2/field_centraloklahoma.png":"D2/MIAA/Central Oklahoma.png","d2/field_emporiastate.png":"D2/MIAA/Emporia State.png","d2/field_forthays.png":"D2/MIAA/Fort Hays State.png","d2/field_missourisouthern.png":"D2/MIAA/Missouri Southern.png","d2/field_missouriwestern.png":"D2/MIAA/Missouri Western.png","d2/field_nebraskakearney.png":"D2/MIAA/Nebraska-Kearney.png","d2/field_northwestmissouri.png":"D2/MIAA/Northwest Missouri State.png","d2/field_pittsburgstate.png":"D2/MIAA/Pittsburg State.png","d2/field_washburn.png":"D2/MIAA/Washburn.png","d2/field_adamsstate.png":"D2/RMAC/Adams State.png","d2/field_blackhills.png":"D2/RMAC/Black Hills State.png","d2/field_chadronstate.png":"D2/RMAC/Chadron State.png","d2/field_coloradomesa.png":"D2/RMAC/Colorado Mesa.png","d2/field_mines.png":"D2/RMAC/Colorado Mines.png","d2/field_csupueblo.png":"D2/RMAC/CSU Pueblo.png","d2/field_fortlewis.png":"D2/RMAC/Fort Lewis.png","d2/field_nmhighlands.png":"D2/RMAC/New Mexico Highlands.png","d2/field_sdmines.png":"D2/RMAC/South Dakota Mines.png","d2/field_westerncolorado.png":"D2/RMAC/Western Colorado.png","d2/northeastern_state.png":"D2/IND/Northeastern State.png","CFPA_National_TITLE.png":"Neutral and Postseason/CFPA_National_TITLE.png"});
  const FIELD_TILE_X = 1; // exported PNGs begin at x=1 in the native atlas
  let sharedBasePromise = null;
  const pendingTiles = new Map();
  const warmTiles = new Map(); // only the current uniform-screen matchup
  let genericTexture = null, genericGl = null;
  const CFP_NATIONAL_TITLES = new Set(['1000', '2000', '3000']);
  // Both FCS postseason showcases reuse the original stitched team-field
  // endzones, regardless of whether the engine marks the fixture as neutral.
  const FCS_STITCHED_BOWLS = new Set(['4000', '4001']);
  const ROSE_BOWL_CIDS = new Set(['1001', '2001', '3001']);
  // "cat" values qf and sf from v2/Competitions_CO.txt. The rotating
  // CFP host bowls differ in each of the three years.
  const CFP_QUARTER_FINAL_CIDS = new Set([
    '1001', '1002', '1004', '1006',
    '2001', '2003', '2005', '2006',
    '3001', '3002', '3003', '3005'
  ]);
  const CFP_SEMIFINAL_CIDS = new Set([
    '1003', '1005', '2002', '2004', '3004', '3006'
  ]);
  const CONFERENCE_LEADER_FIELD_CIDS = new Set([
    '6000', // AAC
    '6004', // CUSA
    '6006', // MWC
    '6007', // PAC-12
    '6009', // Sun Belt
    '7000', // SWAC
    '7100', // CIAA
    '7101', // PSAC
    '7102', // SIAC
    '7103'  // Conference Carolinas
  ]);
  const MAC_CHAMPIONSHIP_CID = '6005';
  // The six New Year's Six CFP venues in each tournament year.
  const CFP_NY6_BOWLS = new Set([
    '1001', '1002', '1003', '1004', '1005', '1006',
    '2001', '2002', '2003', '2004', '2005', '2006',
    '3001', '3002', '3003', '3004', '3005', '3006'
  ]);

  // Pixel bounds are inclusive (100px wide x 169px high).
  // Source: first regular field on each team's own 2048x2048 atlas.
  const LEFT_ENDZONE = { x: 52, y: 277, w: 100, h: 169 };
  const RIGHT_ENDZONE = { x: 1153, y: 277, w: 100, h: 169 };
  // Regular team-field variants (the paste positions used by the batch tool).
  const FIELD_ROWS = [244, 725, 966, 1207, 1689];
  const FIRST_FIELD_ROW = 244;
  // The championship/bowl field occupies a SEPARATE atlas region.
  const CHAMPIONSHIP_ENDZONE_Y = 1481; // spans y=1481..1649
  // This row starts 33px before the championship end zone, just like row 244.
  const CHAMPIONSHIP_FIELD_ROW = CHAMPIONSHIP_ENDZONE_Y - (LEFT_ENDZONE.y - FIRST_FIELD_ROW);
  const OVERLAY_FIELD_ROWS = [...FIELD_ROWS, CHAMPIONSHIP_FIELD_ROW];
  const FIELD_TILE_WIDTH = 1300;
  const FIELD_TILE_HEIGHT = 237;
  // Native spr_field_co frames: weather type 2 -> frame 1 (snow), weather
  // type 1 -> frame 2 (rain). Their texture-page entries use these rows.
  const WEATHER_TILE_ROWS = Object.freeze({
    'snow_overlay.png': 725,
    'rain_overlay.png': 1689
  });
  const weatherTilePromises = new Map();

  let resource, gl, texture;
  let activeKey = null;
  let pendingContext = null;
  let lastMatch = null;
  let latestRequest = 0;
  const cachedImages = new Map();
  const loadingImages = new Map();
  const methods = ['log', 'info', 'debug', 'warn'];
  const originals = {};
  const startupConsoleMessages = [];
  let handleConsoleMessage = null;
  for (const method of methods) {
    originals[method] = console[method];
    console[method] = function (...args) {
      originals[method].apply(this, args);
      // Buffer only actual matchup signals, not arbitrary verbose logs.
      // Slow startup can otherwise fill the old 500-message buffer first.
      const message = args.filter(arg => typeof arg === 'string').join(' ');
      if (!/\[Field\] Match CID:|\[Field\] Bowl CID:|Team\s+\d+\s*@\s*Team\s+\d+/i.test(message)) return;
      if (handleConsoleMessage) {
        handleConsoleMessage(args);
      } else {
        startupConsoleMessages.push(args.slice());
        if (startupConsoleMessages.length > 96) startupConsoleMessages.shift();
      }
    };
  }

  // Each decoded 2048x2048 field atlas can occupy ~16 MB of RAM.
  // Bound the LRU cache so a long dynasty does not retain every opponent's atlas.
  // Each 2048x2048 decoded atlas is ~16 MB, before GPU copies. Retaining five
  // backgrounds on phones causes memory pressure after switching matchups.
  // Keep just the active/next field on mobile; desktop retains its 5-slot LRU.
  const mobileMemoryBudget =
    /Android|iPhone|iPad|iPod/i.test(window.navigator?.userAgent || '') ||
    (/Macintosh/i.test(window.navigator?.userAgent || '') &&
      (window.navigator?.maxTouchPoints || 0) > 1);
  function tightBudget() { return mobileMemoryBudget; }
  function isPostseasonVenue(cid) {
    const n = Number(cid);
    return (n >= 1000 && n <= 4001) || (n >= 5000 && n <= 7000) || n === 4100 || n === 8000;
  }

  // Weather needs the physical host before the asynchronous atlas upload.
  // The fixture announcement precedes controller creation. Ignore unmatched
  // announcements so a previous game's neutral site can't leak into this one.
  window.RBC27ScheduledStadiumUid = (away, home) => {
    if (!lastMatch || Number(lastMatch.away) !== away || Number(lastMatch.home) !== home) return home;
    const context = lastMatch.context;
    const cid = String(context?.cid || '');
    if (CONFERENCE_LEADER_FIELD_CIDS.has(cid)) return conferenceHost(away, home);
    if (context?.neutral || context?.category === 'cc' || isPostseasonVenue(cid)) return null;
    if (!cid && files.has('rivalry:' + [away, home].sort((a, b) => a - b).join(':'))) return null;
    return home;
  };

  function conferenceHost(away, home) {
    const leader = window.RBC27ConferenceTitleTopSeedUid?.(String(away), String(home));
    return leader != null && files.has(String(leader)) ? String(leader) : String(home);
  }

  // Demo field assets are fetched only as encrypted RBCPK002 archives.
  // The client key deters casual saving; it is not a DRM or access-control secret.
  const demoFieldKey = crypto.subtle.importKey('raw', Uint8Array.from(atob("DeAt9KhgiGGNLllNaVXBKlEVEcJBAWcbA7bn8JHWNGA="), c => c.charCodeAt(0)), {name:'AES-GCM'}, false, ['decrypt']);
  const demoFieldPacks = {"Generic_HighSchool.png":{"path":"packs/b2f0d0e3f48863e8539a7f07ed91095fa3cfe52a87ec1b4dd87cacded48ed9c7.rbcpack","bytes":1044138,"mime":"image/png"},"_basic.png":{"path":"packs/4fc080b57ea9bcc6eb9b5aa31f41988b86ab856bf00dedee7fe04be8e4b6e787.rbcpack","bytes":1155089,"mime":"image/png"},"endzones/AFA_ez_bowl.png":{"path":"packs/d8ad350ac88a6a687cb9f6eb15a8e11a7837a1c2d9711aeb022161b82fdc2b9d.rbcpack","bytes":1635,"mime":"image/png"},"endzones/AKR_ez_bowl.png":{"path":"packs/2232f4227f8ef3eb7e19fbeffcc748c1e317720f9d3eda2203a8b01edcc41bd1.rbcpack","bytes":1652,"mime":"image/png"},"endzones/ALA_ez_bowl.png":{"path":"packs/3d482df7821393fe2ce406d332eb1918f10c490dd3fb1a0dd5d28efcbe7147e0.rbcpack","bytes":1779,"mime":"image/png"},"endzones/APP_ez_bowl.png":{"path":"packs/01e30c044d509f1a96b291960f39466892ee0668acc6ee35f48333a695dbc838.rbcpack","bytes":1336,"mime":"image/png"},"endzones/ARIZ_ez_bowl.png":{"path":"packs/cc02b4d3e5946b251ce46bb0d64de0bfd6ee254176de961734f11bf977a786c1.rbcpack","bytes":1615,"mime":"image/png"},"endzones/ARK_ez_bowl.png":{"path":"packs/7542790c30edc02045bf947def5c388b154a93cc64f9fbf5b697879a41489b5f.rbcpack","bytes":1769,"mime":"image/png"},"endzones/ARMY_ez_bowl.png":{"path":"packs/976e1f956b9f84e1da0bad722bd0490820e000d0549f59f2a17044e398ba74e2.rbcpack","bytes":1008,"mime":"image/png"},"endzones/ARST_ez_bowl.png":{"path":"packs/9afd7f07ab4cc84a0eea79db263dcdfc7bae21b8c3687fb93870d19e56f4508a.rbcpack","bytes":1896,"mime":"image/png"},"endzones/ASU_ez_bowl.png":{"path":"packs/0bfa6f181c5580ec67b119d6f2939369506d8ebfc83dd14009725a9da433b489.rbcpack","bytes":2010,"mime":"image/png"},"endzones/AUB_ez_bowl.png":{"path":"packs/2da986a71200be05aefb8d784f9f4b96f1488cc53f7b2303d136f2a6acd83581.rbcpack","bytes":1626,"mime":"image/png"},"endzones/BALL_ez_bowl.png":{"path":"packs/30e2f300ddcb3bc172a728bd169a8ec46c52a321f5c2c617c16599333b9932f2.rbcpack","bytes":1728,"mime":"image/png"},"endzones/BAY_ez_bowl.png":{"path":"packs/45280ffc175903d20571f3207ba70ac1238acc10b91f4856c54d8fc4c1ef4309.rbcpack","bytes":1375,"mime":"image/png"},"endzones/BC_ez_bowl.png":{"path":"packs/c07281614c21d8ddd3a2d23139822a47a938782b7a12d46dfd21687279e8ed7c.rbcpack","bytes":1862,"mime":"image/png"},"endzones/BGSU_ez_bowl.png":{"path":"packs/b77ed39f3b3067edff22e95cef50ae341505414c4c578e653de058a5e123ee54.rbcpack","bytes":1493,"mime":"image/png"},"endzones/BSU_ez_bowl.png":{"path":"packs/6211405eed532262eaee97f2d8af2b7663326979b649a420159b09b5817a746c.rbcpack","bytes":2140,"mime":"image/png"},"endzones/BUFF_ez_bowl.png":{"path":"packs/b160fd62f7f6b435f523c93fa4b47ccdf24fc25a8ea165c5c1ac993f592b450e.rbcpack","bytes":1489,"mime":"image/png"},"endzones/BYU_ez_bowl.png":{"path":"packs/5eaa5153995f1ffb531766c980f5a806ef7fc87bbda5c77a8e9c70946a109097.rbcpack","bytes":932,"mime":"image/png"},"endzones/CAL_ez_bowl.png":{"path":"packs/b0af35a79207d552c7b088f451869900b6d7f1213d9c81253b84ab7e3a4d8548.rbcpack","bytes":1302,"mime":"image/png"},"endzones/CCAR_ez_bowl.png":{"path":"packs/e4cb8c24e428b07edb5a27dce955a89834320b89cbade116f70065858e5bb2a8.rbcpack","bytes":1917,"mime":"image/png"},"endzones/CHAR_ez_bowl.png":{"path":"packs/4135ef088db0749e65492e0d1902daa7e9c263b2afadf7df76621b2d245e09a1.rbcpack","bytes":1601,"mime":"image/png"},"endzones/CIN_ez_bowl.png":{"path":"packs/b536290f075045e3d08fd56811be7fc17748f5280cd2f9b56087ff0ed6fbf29a.rbcpack","bytes":1438,"mime":"image/png"},"endzones/CLEM_ez_bowl.png":{"path":"packs/85732a17ce1e1df4afefb0a0fe2aaa3ee029a5cdae9e22904ab34ac2c1c3c017.rbcpack","bytes":1059,"mime":"image/png"},"endzones/CMU_ez_bowl.png":{"path":"packs/897c991bdf08e7d2402a86c317c00cd4779f2206c3897d40515e8d3ea0044e8c.rbcpack","bytes":1573,"mime":"image/png"},"endzones/COLO_ez_bowl.png":{"path":"packs/454e09a8d888e21d4a9391b0f29949235eee69008dd70a3900e189783615f89c.rbcpack","bytes":1023,"mime":"image/png"},"endzones/CONN_ez_bowl.png":{"path":"packs/aec6daf953ab842616af35c4d6db62f8995422037acaf3b83703db18a6b01f97.rbcpack","bytes":1853,"mime":"image/png"},"endzones/CSU_ez_bowl.png":{"path":"packs/30c2f4e720972702033df08e50f442fbf518451a94e29ffa6aa6cd6900135099.rbcpack","bytes":2492,"mime":"image/png"},"endzones/DEL_ez_bowl.png":{"path":"packs/eadf039fe8b881b5567e031c323b91ea6c5e9fa537fb606292025785d807d1b0.rbcpack","bytes":1472,"mime":"image/png"},"endzones/DUKE_ez_bowl.png":{"path":"packs/7bee8364aa249e0b5c32cc143ad33a5aff1dc3be0e1999c1fb686f82f3c0386f.rbcpack","bytes":904,"mime":"image/png"},"endzones/ECU_ez_bowl.png":{"path":"packs/d0883256b10bc3e64cd8f52af2598ffc9d10095025ae59dfcbee5e724edd1d24.rbcpack","bytes":2065,"mime":"image/png"},"endzones/EMU_ez_bowl.png":{"path":"packs/83713f6dfede5fdbe3cccbdb3d53d5e77c6a8fcd69ec5419daa387027b48c0b1.rbcpack","bytes":1445,"mime":"image/png"},"endzones/FAU_ez_bowl.png":{"path":"packs/89d7336e1810c1c61d4cb846892c01d273ebd7f0f0941c7e69a343d4238e1dfd.rbcpack","bytes":1554,"mime":"image/png"},"endzones/FIU_ez_bowl.png":{"path":"packs/48b009e3cb8ab5fb297126c4775d82bc0b42340524f3c4408652c2c84e759d3b.rbcpack","bytes":1508,"mime":"image/png"},"endzones/FLA_ez_bowl.png":{"path":"packs/8b8f34c06dc2b4f2f9eb9587adef97537d1a348f2fcb11e3c01617820ce17d22.rbcpack","bytes":1217,"mime":"image/png"},"endzones/FRES_ez_bowl.png":{"path":"packs/49eb930fb92778a2c613af56906bb119709c59c3b77dc2ae2e078a090cceb479.rbcpack","bytes":1794,"mime":"image/png"},"endzones/FSU_ez_bowl.png":{"path":"packs/e7b20368e257fd064ddeb954f720fdff917918f23885682c432c44d98f40e394.rbcpack","bytes":2470,"mime":"image/png"},"endzones/GASO_ez_bowl.png":{"path":"packs/ae935992b6cb892e94de61d6d1620f0a91d200d28c63e58247cfae58b691996c.rbcpack","bytes":1115,"mime":"image/png"},"endzones/GSU_ez_bowl.png":{"path":"packs/f6e1d0e4c71bff4be32c9071cceb46e27d404476d1b0fbbe48813e6538782d9a.rbcpack","bytes":1897,"mime":"image/png"},"endzones/GT_ez_bowl.png":{"path":"packs/741c31d00594f7de70c5e1980e6ee952fd8197029683134e69b450c18068db38.rbcpack","bytes":1690,"mime":"image/png"},"endzones/HAW_ez_bowl.png":{"path":"packs/98e4186777003db8af4bdd945a3599f4ef924ad5cc3957d3156b11cfd41fc6e9.rbcpack","bytes":1800,"mime":"image/png"},"endzones/HOU_ez_bowl.png":{"path":"packs/c7a6ed4b53fb1bbdefebb8aba22f127ec62f1e578c12448556216dc1db43a4ed.rbcpack","bytes":1510,"mime":"image/png"},"endzones/ILL_ez_bowl.png":{"path":"packs/523132f813d95ee766c13826817420e04a309bdf3f2b0fc611b319833030b511.rbcpack","bytes":1573,"mime":"image/png"},"endzones/IND_ez_bowl.png":{"path":"packs/5678725a5faa726034488ea2f715a9b001238532505b4fc4449e67df65921597.rbcpack","bytes":1488,"mime":"image/png"},"endzones/IOWA_ez_bowl.png":{"path":"packs/2c30c4393996d4b149cadcfd0526dbbdd43259e0b78f56422b79c05974a43c0f.rbcpack","bytes":1007,"mime":"image/png"},"endzones/ISU_ez_bowl.png":{"path":"packs/0c1beb0e4c1e3b5b95fda9984d00dc764e659e349cdfc29aa9e2ab4fbacd7486.rbcpack","bytes":1968,"mime":"image/png"},"endzones/JMU_ez_bowl.png":{"path":"packs/c661272a90778c964dca356955054992f8498dd2d18451255f3fb8b831f0cbfb.rbcpack","bytes":2427,"mime":"image/png"},"endzones/JVST_ez_bowl.png":{"path":"packs/a0bb9e541d17f66bf13e2ce1dc62c024c7b8572ecc7a9d5de7a56550d0dfac79.rbcpack","bytes":2229,"mime":"image/png"},"endzones/KENN_ez_bowl.png":{"path":"packs/3cdb95876ff5fb05d00d50b9288544ac853db42ac18d4e19c057f35d3255c5e4.rbcpack","bytes":1256,"mime":"image/png"},"endzones/KENT_ez_bowl.png":{"path":"packs/40db0808e0a63581261c287e6d677b50b9b1bf2ab227b82ee4a20292a6e7453f.rbcpack","bytes":1776,"mime":"image/png"},"endzones/KSU_ez_bowl.png":{"path":"packs/17d623bda350a81852546c4c914873805d47c6055e6573840dd6310f0b3a5171.rbcpack","bytes":1466,"mime":"image/png"},"endzones/KU_ez_bowl.png":{"path":"packs/6a9afe87a5899fa73673c40a078ac04c8f8adf4ebd2043de09c9b0d75af7d0fb.rbcpack","bytes":1074,"mime":"image/png"},"endzones/LIB_ez_bowl.png":{"path":"packs/06b5f42481bd4948bb9869a51ec3746390996f618daf8ab3ce0efc387d137ba7.rbcpack","bytes":1373,"mime":"image/png"},"endzones/LOU_ez_bowl.png":{"path":"packs/490c9af435d0e1dcc9b6cfc45804d33c3141d2b312fabb48ea0cbe242c023306.rbcpack","bytes":1495,"mime":"image/png"},"endzones/LSU_ez_bowl.png":{"path":"packs/8376d8feb8a6cc8dfc683795f1be13a9d467e98c8f41a31700ba5a7267c54752.rbcpack","bytes":751,"mime":"image/png"},"endzones/LT_ez_bowl.png":{"path":"packs/7853ec9e774861d0f2eef22f7398b03f1e6fa383ea60566da4fb4020f6bbaa5f.rbcpack","bytes":978,"mime":"image/png"},"endzones/MEM_ez_bowl.png":{"path":"packs/a48c46c4fa55f8f7d1ed9ebf4a0a5c3bdb7076b4f75b1489a44616da740f288c.rbcpack","bytes":930,"mime":"image/png"},"endzones/MIAOH_ez_bowl.png":{"path":"packs/e548bb4b3d373930142eb2576953376e06a3608376289279cc52aa48f681a634.rbcpack","bytes":1591,"mime":"image/png"},"endzones/MIA_ez_bowl.png":{"path":"packs/17d91269f7211d5b2dd7fbbe701fe00dd45bb1f65e6f4434ce42d0c80c1835cd.rbcpack","bytes":1162,"mime":"image/png"},"endzones/MICH_ez_bowl.png":{"path":"packs/bd5629b023ce2d87f7c0260df03a90a86250a6b3dc77d36d08d00b3698e43410.rbcpack","bytes":1496,"mime":"image/png"},"endzones/MINN_ez_bowl.png":{"path":"packs/6b7e17bd91104cad563fa4b28188a13fdb9de05d7d0df6bcedb2ecf3752b1a9d.rbcpack","bytes":1234,"mime":"image/png"},"endzones/MISS_ez_bowl.png":{"path":"packs/acb147b809fc6d294ae363de458a5c856c15ef9e3395f883fd13aca8c42ceb2e.rbcpack","bytes":1504,"mime":"image/png"},"endzones/MIZZ_ez_bowl.png":{"path":"packs/396a298a7339f4b804d75c123275d5a0a9e4cab1562ebe62bf5965941c07dce9.rbcpack","bytes":1373,"mime":"image/png"},"endzones/MOST_ez_bowl.png":{"path":"packs/1b07a00e7dc022d30c8386809e01044163f275b7d1df83f986c352a0d9dc2e38.rbcpack","bytes":1241,"mime":"image/png"},"endzones/MRSH_ez_bowl.png":{"path":"packs/21990ef6d0c397fe6a057c14d0eabe482121ba028a8c91e90f9c50b44b40de18.rbcpack","bytes":1625,"mime":"image/png"},"endzones/MSST_ez_bowl.png":{"path":"packs/8b2df93a379879f4d12f2dc83845369eafc93a0273975dd8ea3488935329c842.rbcpack","bytes":1752,"mime":"image/png"},"endzones/MSU_ez_bowl.png":{"path":"packs/29af0552722b080319a103386e8d2aadf2c63dba98456cbb5eb67fecea97e0a5.rbcpack","bytes":1865,"mime":"image/png"},"endzones/MTSU_ez_bowl.png":{"path":"packs/75e1b498d117d0359182cdbaac5de1d739d0de88d15dde56288203c9e3b6508d.rbcpack","bytes":1570,"mime":"image/png"},"endzones/NAVY_ez_bowl.png":{"path":"packs/e5e882e379dedbb19c5756b2ea5f5d308d65a6d67b611f470fe3e984719dae56.rbcpack","bytes":965,"mime":"image/png"},"endzones/NCST_ez_bowl.png":{"path":"packs/9c11922c0c92051ece523a160627bc1c2a79883b3056d58800c5bdcd839a65a0.rbcpack","bytes":1008,"mime":"image/png"},"endzones/NDSU_ez_bowl.png":{"path":"packs/05dc03d6115784bb9a1b9b11e04112d02a242c40334f1a9df508d6ce68c5abe8.rbcpack","bytes":1246,"mime":"image/png"},"endzones/ND_ez_bowl.png":{"path":"packs/1d47470c38ad1f8a773a54619170cad667500b1e2d1d99779c82c043f19b6420.rbcpack","bytes":1638,"mime":"image/png"},"endzones/NEB_ez_bowl.png":{"path":"packs/509bd5835646c23c0b80d8a8ee277146b317263ab2c5824b49aa2a3cfd6a10ed.rbcpack","bytes":1531,"mime":"image/png"},"endzones/NEV_ez_bowl.png":{"path":"packs/9c00404efc037c01a34be687f763871b2c33adf63ff365d41b0a4f4cf32d1f11.rbcpack","bytes":1646,"mime":"image/png"},"endzones/NIU_ez_bowl.png":{"path":"packs/c4f1ff8a4294393bb10b875409c85cb6d59b39046064c4eb32b37b284eec7ec7.rbcpack","bytes":1008,"mime":"image/png"},"endzones/NMSU_ez_bowl.png":{"path":"packs/592feb1e53a2024cba290ee410ddd1ebe418aeb00cbc26ffbd3d63de536306f9.rbcpack","bytes":1823,"mime":"image/png"},"endzones/NW_ez_bowl.png":{"path":"packs/9139bec7e89dc99a684ba60d7edaac639d57c70de380c1b5248ca54044dc9044.rbcpack","bytes":1583,"mime":"image/png"},"endzones/ODU_ez_bowl.png":{"path":"packs/b1e84c15d6011f250b8ba25a57f6334b3fa4c46f7e31495f4aebe1ad360e2731.rbcpack","bytes":1783,"mime":"image/png"},"endzones/OHIO_ez_bowl.png":{"path":"packs/1cf3a922f276df4e91cb7e9d145a5bf4d57bed4827ee09d3ebd3b06318e8d84c.rbcpack","bytes":817,"mime":"image/png"},"endzones/OKST_ez_bowl.png":{"path":"packs/c7db418eac3cedd1ca65701276dffbfdaf41783cf9cbaa233aca0980ff11d818.rbcpack","bytes":1623,"mime":"image/png"},"endzones/ORE_ez_bowl.png":{"path":"packs/44524620a0b7c1876353be8934480d988c0501a8dd6ccaea68dbdfe9fac37f82.rbcpack","bytes":1602,"mime":"image/png"},"endzones/ORST_ez_bowl.png":{"path":"packs/c71a4df89f7117691c0e2eeb5b71d1c1ed549600a05854e7b24cbf23320a76f9.rbcpack","bytes":1720,"mime":"image/png"},"endzones/OSU_ez_bowl.png":{"path":"packs/1ff71048745cd802d3ad3f655aeb20392afbe981a398dfcb333e41df47877789.rbcpack","bytes":893,"mime":"image/png"},"endzones/OU_ez_bowl.png":{"path":"packs/3100cbb22d3488f3b7e77602f12683a789e929cd179265465d2b89ae78d5fb23.rbcpack","bytes":1533,"mime":"image/png"},"endzones/PITT_ez_bowl.png":{"path":"packs/287a9bd1321a6aae86b847bb577656417f860c9352414f3f768482bdc4e34222.rbcpack","bytes":775,"mime":"image/png"},"endzones/PSU_ez_bowl.png":{"path":"packs/07ff8aade175f813392a63209ac19e2396744058b0000058ea6f3adb5baf44a9.rbcpack","bytes":1708,"mime":"image/png"},"endzones/PUR_ez_bowl.png":{"path":"packs/5efb1dcf1dbe990cfef269ba3d1b42baae451bddcf3c4951a79ce28937ea6475.rbcpack","bytes":771,"mime":"image/png"},"endzones/RICE_ez_bowl.png":{"path":"packs/a45d7082bfa407ce927f502bcd2040644cfeeba3dff84bd9f4002191011df2d7.rbcpack","bytes":965,"mime":"image/png"},"endzones/RUTG_ez_bowl.png":{"path":"packs/beec7bf9afaa0ff9359998fa0e1160b2ce478e00812fd6c197de162ff3373bde.rbcpack","bytes":1669,"mime":"image/png"},"endzones/SAC_ez_bowl.png":{"path":"packs/017392e77e4e63b88af338159019bd7f5ece2893fe105979f67ebadd977ab580.rbcpack","bytes":1458,"mime":"image/png"},"endzones/SC_ez_bowl.png":{"path":"packs/aa9b7858d6bb8c23b97a765c6972c55f8bec190a6b19cd5fa26bada748bd3cc0.rbcpack","bytes":1136,"mime":"image/png"},"endzones/SDSU_ez_bowl.png":{"path":"packs/92629c276d6a29401c26df6dfe47cdbc893c21dd17bbfca2bc13d9272e3789e8.rbcpack","bytes":1833,"mime":"image/png"},"endzones/SHSU_ez_bowl.png":{"path":"packs/cd4c6bae9d16b018e91cd2455d9c635a9fa438f5e187dd123216d7be88f9d0a2.rbcpack","bytes":1879,"mime":"image/png"},"endzones/SJSU_ez_bowl.png":{"path":"packs/c7cf0e7e51184a204f74f04f9887ad1de4c95d5e68345a037174ea035612278d.rbcpack","bytes":1583,"mime":"image/png"},"endzones/SMU_ez_bowl.png":{"path":"packs/ad135f3eb31ceb46771c64d13cd88e2cad5c423225e2394d1da4cfabe1035c69.rbcpack","bytes":1100,"mime":"image/png"},"endzones/STAN_ez_bowl.png":{"path":"packs/693f0800e625593ec370cc8e26ddf7295466a338497d42cf3a55618fe23d4b00.rbcpack","bytes":1315,"mime":"image/png"},"endzones/SYR_ez_bowl.png":{"path":"packs/3f773eb1ab0d94182ce818a6213e94eaea8b12c0d28e4abb92262da1f8c7a27d.rbcpack","bytes":1270,"mime":"image/png"},"endzones/TAMU_ez_bowl.png":{"path":"packs/f366c5a7724ce2e111d89743dcbaa554fe525a69f9b6ef4d3abe20ef831877b4.rbcpack","bytes":1313,"mime":"image/png"},"endzones/TCU_ez_bowl.png":{"path":"packs/087e1ab68e7840e9dd1c4acc38cdd8e2a98c76846a1020bba68342a543ba173d.rbcpack","bytes":1608,"mime":"image/png"},"endzones/TEM_ez_bowl.png":{"path":"packs/441a4be8b117f29dcf0e19aa61e5a4224c1e93974458510d20041274ae3d7a3b.rbcpack","bytes":1545,"mime":"image/png"},"endzones/TENN_ez_bowl.png":{"path":"packs/429efc757ecfda1b077a92ae4a8f79fd5ff77b1acbb30c00d7e664f5891864ab.rbcpack","bytes":1258,"mime":"image/png"},"endzones/TEX_ez_bowl.png":{"path":"packs/e9fd5045aeca3f418b7bb1d010e17d8c729d5fc79e3d044681b76a9e704e67b5.rbcpack","bytes":867,"mime":"image/png"},"endzones/TLSA_ez_bowl.png":{"path":"packs/7bfb0218fb706949862d25889c1cd20d79a93d8f00fea6ddbe57f4dd81465c8e.rbcpack","bytes":1512,"mime":"image/png"},"endzones/TOL_ez_bowl.png":{"path":"packs/2a4949f8ae89e931b58a916b296c5200eecc9c2b2ae50878251e9b0e9be287b5.rbcpack","bytes":1121,"mime":"image/png"},"endzones/TROY_ez_bowl.png":{"path":"packs/216d51963353ea920ac37a5bf13cb9b9654645c195ded16c1b1b408f48c0544c.rbcpack","bytes":907,"mime":"image/png"},"endzones/TTU_ez_bowl.png":{"path":"packs/e78118681b3add9f201c50cb95b064057adeab3b7e0a8c20bb68d40f44f0c8f1.rbcpack","bytes":1723,"mime":"image/png"},"endzones/TULN_ez_bowl.png":{"path":"packs/f985cbe3e68a8c611824c4644ab64935b5397e31a4781bbb375dcd33671b89c8.rbcpack","bytes":872,"mime":"image/png"},"endzones/TXST_ez_bowl.png":{"path":"packs/f6e3b75a0d022d1d1b9f753b38a102d2d5efe9a1b4ee4f204ae8d589658fd2dd.rbcpack","bytes":1683,"mime":"image/png"},"endzones/UAB_ez_bowl.png":{"path":"packs/f7bdd120b0ada7f31c0ac869347195ef3d84970f5276f8159d80f1b70407d5b8.rbcpack","bytes":973,"mime":"image/png"},"endzones/UCF_ez_bowl.png":{"path":"packs/d15ebde91e4c3f3ba9781cc46f069b4fa3bbbf8e3a47f5806b5fbde2cae98f1e.rbcpack","bytes":1155,"mime":"image/png"},"endzones/UCLA_ez_bowl.png":{"path":"packs/f4ea15079daae9041267145c7a6d9cb2c1789073bad96bb11053c13836e8185a.rbcpack","bytes":1148,"mime":"image/png"},"endzones/UGA_ez_bowl.png":{"path":"packs/f69d999d7b3c7ba4201ba44fbe93289e2c72738adb6fa238c3838f1ac65ffd32.rbcpack","bytes":1109,"mime":"image/png"},"endzones/UK_ez_bowl.png":{"path":"packs/6c592a8e9355a5b353858e7d94869b429554428e752f38f0be5e377b37822807.rbcpack","bytes":1133,"mime":"image/png"},"endzones/ULL_ez_bowl.png":{"path":"packs/8b260d8847364618e6bbba72db8ffa07a8cb0ee05500bb569d03ce709905a96b.rbcpack","bytes":1375,"mime":"image/png"},"endzones/ULM_ez_bowl.png":{"path":"packs/81617a463d7a830819950389f05020ac542d47c4ee4350ff8168ce4576660f72.rbcpack","bytes":1821,"mime":"image/png"},"endzones/UMASS_ez_bowl.png":{"path":"packs/d0911ceff26e8c04fc7fc7b27877a04ed5c11eee36778b9de7b8b43491085d84.rbcpack","bytes":1817,"mime":"image/png"},"endzones/UMD_ez_bowl.png":{"path":"packs/dfe80a692ed12bb5a93844597017762bbe0e43577a073494beba3a96ab66b111.rbcpack","bytes":1063,"mime":"image/png"},"endzones/UNC_ez_bowl.png":{"path":"packs/fbb7bb8faef434ddb80056d5ae66a03e7c1cdda95f6b64b6e91a582aa9509969.rbcpack","bytes":1249,"mime":"image/png"},"endzones/UNLV_ez_bowl.png":{"path":"packs/259609435a295ea1486eb41043221ce58b18148e481e6ad57e06c75d4f236bbe.rbcpack","bytes":1489,"mime":"image/png"},"endzones/UNM_ez_bowl.png":{"path":"packs/35b12c53a9f1caf93ae4061c5621cc55181471f1a268d534d649519cf3691c8d.rbcpack","bytes":1748,"mime":"image/png"},"endzones/UNT_ez_bowl.png":{"path":"packs/717adf543239eae32aeac7995f0ec5983dc894a61213c3f67f5ab51bf9549b7b.rbcpack","bytes":1889,"mime":"image/png"},"endzones/USA_ez_bowl.png":{"path":"packs/c2b9436823f903e371d70e717099fa015b30bdf9be8acf7aa156565adc38cd41.rbcpack","bytes":2051,"mime":"image/png"},"endzones/USC_ez_bowl.png":{"path":"packs/e1d6c96a70b8f17783011f1b3fb078c2f9370527689e6c9311c69ae0e6b200ac.rbcpack","bytes":749,"mime":"image/png"},"endzones/USF_ez_bowl.png":{"path":"packs/86282196c7ab85c5cef27dc08ce4c24d564631edf15d2274557d9630f1faf85c.rbcpack","bytes":1251,"mime":"image/png"},"endzones/USM_ez_bowl.png":{"path":"packs/7d749af4e8758e3d5f9825e2578f29feb83c9ba2cc821ffd9f76af93a0cae4fa.rbcpack","bytes":1601,"mime":"image/png"},"endzones/USU_ez_bowl.png":{"path":"packs/3cb4e92541bc5486e6110a4804caa2ed4c2147569bfddfcf91c921ef5c2ae9bb.rbcpack","bytes":1675,"mime":"image/png"},"endzones/UTAH_ez_bowl.png":{"path":"packs/34ae95e3979694b75217c7c28e84dfaab147380e80332b2c02ab1c8605569d86.rbcpack","bytes":897,"mime":"image/png"},"endzones/UTEP_ez_bowl.png":{"path":"packs/4007b5af7255c7dd8aad177fdfc3bad71c9de44339831245e0d52924f28ffed0.rbcpack","bytes":1090,"mime":"image/png"},"endzones/UTSA_ez_bowl.png":{"path":"packs/981ede9dac6a307b85288e8880b6b39c66be01d5af8ba4851ec696414cdde7d8.rbcpack","bytes":1095,"mime":"image/png"},"endzones/UVA_ez_bowl.png":{"path":"packs/7744fc8c367fbea5745870a8c47f3d948eeea6b38a7237066261a7dd21b76711.rbcpack","bytes":1585,"mime":"image/png"},"endzones/VAN_ez_bowl.png":{"path":"packs/b1c90aada0f82a064523e12354b0cb6d833282ad1bceab5be773cfe3b315c9aa.rbcpack","bytes":1532,"mime":"image/png"},"endzones/VT_ez_bowl.png":{"path":"packs/f661c2e2a4b34d478100a7370e6f99266ee6f8457377643d1929a947f27ffad2.rbcpack","bytes":1894,"mime":"image/png"},"endzones/WAKE_ez_bowl.png":{"path":"packs/4dfc7a790b8092991b6c9289f3745ab8d928816419485c1899cc481e51d5fc7a.rbcpack","bytes":1809,"mime":"image/png"},"endzones/WASH_ez_bowl.png":{"path":"packs/dd1b04b8333c7572b4e357980da85cd40d5c01e462b50c8bf1d94211fb33c635.rbcpack","bytes":2441,"mime":"image/png"},"endzones/WIS_ez_bowl.png":{"path":"packs/968da628d6cb9c9b236c386b59adaea213afef2772f35d495232b7df4b0dccad.rbcpack","bytes":1518,"mime":"image/png"},"endzones/WKU_ez_bowl.png":{"path":"packs/f728cc464d6c92ab2c6cc29b52b0a837961f9dfae2f9a5e47864cb0de4d3ddd6.rbcpack","bytes":777,"mime":"image/png"},"endzones/WMU_ez_bowl.png":{"path":"packs/bd8b8b3d417d38712be565ff4a3c68892709e9953d42c77befc74e0f364200b4.rbcpack","bytes":1909,"mime":"image/png"},"endzones/WSU_ez_bowl.png":{"path":"packs/bfcd8d7b2eb20c4becbbeb0e42ac6ab04c04186ba0b408611fdcb06e4ef3154f.rbcpack","bytes":2037,"mime":"image/png"},"endzones/WVU_ez_bowl.png":{"path":"packs/c73ae0e6faab146d8830ab4e0016fed9fcf3ae57699ea32d720b1aee47f343cb.rbcpack","bytes":2466,"mime":"image/png"},"endzones/WYO_ez_bowl.png":{"path":"packs/c83a995bb5777048dcd1f484036b982c0bb3062f5dd7283ede10590c17b0f56a.rbcpack","bytes":1069,"mime":"image/png"},"endzones/endzones.png":{"path":"packs/9e777bda138681019e6e7a18c2231813b976241f54b2affd7804765ff572da91.rbcpack","bytes":3005,"mime":"image/png"},"highschool/sc/Byrnes.png":{"path":"packs/d40f215a1d359e23a183fcfb044f2871f7f09c30821dc5b2f802ec82c404fecb.rbcpack","bytes":1075553,"mime":"image/png"},"overlays/cfp.png":{"path":"packs/8c3a5972691bea6881b9620eebc889bb190c3cd9eed1930f0c03451e675caaec.rbcpack","bytes":573,"mime":"image/png"},"overlays/musiccityendzones.png":{"path":"packs/f114ed94a77cc60b153171143f86c2a3de9c8b6eebaf847084bbcbb0b50e925e.rbcpack","bytes":3173,"mime":"image/png"},"overlays/rosebowlsidelines.png":{"path":"packs/fc75a0ffedcf93e9df72fe82246330e0a79cfd65ed5dd8c035456e3ef9060257.rbcpack","bytes":2315,"mime":"image/png"},"pro/Endzones/AFC/Baltimore_Ravens.png":{"path":"packs/a483b87bcb6dbb28670bf62ff67add11464c931266481441d40f0148b9081614.rbcpack","bytes":920,"mime":"image/png"},"pro/Endzones/AFC/Buffalo_Bills.png":{"path":"packs/0fe55786fd0885c4fe2c748d6191408a39ed5288fa8e7f075c72426206df8945.rbcpack","bytes":689,"mime":"image/png"},"pro/Endzones/AFC/Cincinnati_Bengals.png":{"path":"packs/1f206269edcdd2ce77b6027856ee75b3d8dec2ffaf6f9e90acee228b3a130493.rbcpack","bytes":1454,"mime":"image/png"},"pro/Endzones/AFC/Cleveland_Browns.png":{"path":"packs/9e1b35bed61a5f92b58f38e6334852aa76d92ebedf68a6b1c1f6f012773cef1a.rbcpack","bytes":696,"mime":"image/png"},"pro/Endzones/AFC/Denver_Broncos.png":{"path":"packs/f6ea13ceaf2108b87222251ed1603455146e7f42cd8db6e9a9212955ca92b6db.rbcpack","bytes":791,"mime":"image/png"},"pro/Endzones/AFC/Houston_Texans.png":{"path":"packs/f88e19b786da6a9e9ebf9f67de72783b8b3db9c9b874bbc86e50fee898d68970.rbcpack","bytes":798,"mime":"image/png"},"pro/Endzones/AFC/Indianapolis_Colts.png":{"path":"packs/9c9db13fff18220a31df1707ceea915821928fbac26fc3ba0e572e062f11a435.rbcpack","bytes":651,"mime":"image/png"},"pro/Endzones/AFC/Jacksonville_Jaguars.png":{"path":"packs/fd30a68df851730ea0331e1370f12949daad002c961bce9228fa771ce8632ff3.rbcpack","bytes":995,"mime":"image/png"},"pro/Endzones/AFC/Kansas_City_Chiefs.png":{"path":"packs/f3126966d4a851ef975e61530b8b7ab6d76eb646032a27da8bcec6e5dfee8a56.rbcpack","bytes":745,"mime":"image/png"},"pro/Endzones/AFC/Las_Vegas_Raiders.png":{"path":"packs/702939e7c3ea80e079d2970027222fe0a42dedc6ccb3f243d42dd5eec80f8464.rbcpack","bytes":797,"mime":"image/png"},"pro/Endzones/AFC/Los_Angeles_Chargers.png":{"path":"packs/e227774080296dbd8294201e47da385d119996d4b375748dbe352b7f36aa06fc.rbcpack","bytes":955,"mime":"image/png"},"pro/Endzones/AFC/Miami_Dolphins.png":{"path":"packs/dc49125c1eb1e3f6430d1471a81d0a88d1b3bb133fd3df87a46c55ab7040408b.rbcpack","bytes":1096,"mime":"image/png"},"pro/Endzones/AFC/New_England_Patriots.png":{"path":"packs/9b3e90fb6fbab26cb5a86df1d90a2832ad4f4761624ce4c553bcfb5ebe3439c8.rbcpack","bytes":806,"mime":"image/png"},"pro/Endzones/AFC/New_York_Jets.png":{"path":"packs/a72c0db3cde66c442628d04611e6e631da37514887ff006477cc4097cd8186db.rbcpack","bytes":828,"mime":"image/png"},"pro/Endzones/AFC/Pittsburgh_Steelers.png":{"path":"packs/ec01851528577ccb974523ee8b797142f18d38f35161c7ff52d830de1e041289.rbcpack","bytes":2711,"mime":"image/png"},"pro/Endzones/AFC/Tennessee_Titans.png":{"path":"packs/4c4979fe0782cbb430c6af286ee91bf7fa0cdca3953059a986c8a19502bc8d1d.rbcpack","bytes":922,"mime":"image/png"},"pro/Endzones/NFC/Arizona_Cardinals.png":{"path":"packs/656e6300b4d215c192f8db8a47868eb5c361547619a78b249f52d991c0f2625a.rbcpack","bytes":1073,"mime":"image/png"},"pro/Endzones/NFC/Atlanta_Falcons.png":{"path":"packs/cb214865dbdff14b75092f084c0eb1f256d6d2a53893f247c41a93e14fcc18b2.rbcpack","bytes":852,"mime":"image/png"},"pro/Endzones/NFC/Carolina_Panthers.png":{"path":"packs/c45b196243a1216ba795576a6cf03a49d088ee2eb02e07fd150f90de37f0145b.rbcpack","bytes":1182,"mime":"image/png"},"pro/Endzones/NFC/Chicago_Bears.png":{"path":"packs/60e78799bfa52ddf3fa189b0957b8d01fc6dd05db4caf26ee4a9b9dafb6526d8.rbcpack","bytes":707,"mime":"image/png"},"pro/Endzones/NFC/Dallas_Cowboys.png":{"path":"packs/05e02bb2c17691d47b3be75e47e1cab274f8a50816f27fe543ac4af6648ebce8.rbcpack","bytes":899,"mime":"image/png"},"pro/Endzones/NFC/Detroit_Lions.png":{"path":"packs/9790483ebe60592679e1ba44f6b8b5d6a959f51b00a3c51b2a6dfc2f55b2076f.rbcpack","bytes":802,"mime":"image/png"},"pro/Endzones/NFC/Green_Bay_Packers.png":{"path":"packs/0926b5ae50d03de738cf2791a45c65db67d87b59459f71a32cf5b4e7a1a0f1ae.rbcpack","bytes":718,"mime":"image/png"},"pro/Endzones/NFC/Los_Angeles_Rams.png":{"path":"packs/7d86a725cf2c5cffdd1671c821e21c2b3f52d11cbc945bf1cac08252fd78cf56.rbcpack","bytes":1318,"mime":"image/png"},"pro/Endzones/NFC/Minnesota_Vikings.png":{"path":"packs/f3e1d412b318c2de65933436e4b0e56a25153395d01fd5d9eb6459219b36e45c.rbcpack","bytes":904,"mime":"image/png"},"pro/Endzones/NFC/New_Orleans_Saints.png":{"path":"packs/07e3af3464ed7d65aeb149897d398dc0a73c10f7cc1c3d04b24eeb4b5d64b204.rbcpack","bytes":897,"mime":"image/png"},"pro/Endzones/NFC/New_York_Giants.png":{"path":"packs/051e54b4e0eae8a192c48c8ceb4ac1653e8d27d70747d6a0189fcaec7d17c2da.rbcpack","bytes":808,"mime":"image/png"},"pro/Endzones/NFC/Philadelphia_Eagles.png":{"path":"packs/7fba05977a52d09cd63e63622ec47c69a04a5b5b15b6520124b92d2a8ba795fe.rbcpack","bytes":844,"mime":"image/png"},"pro/Endzones/NFC/San_Francisco_49ers.png":{"path":"packs/b2d9c700be9b0b46d11a8f02dfbd4fdad8c1e370f8eb0ae1b17e2de86c96f288.rbcpack","bytes":1302,"mime":"image/png"},"pro/Endzones/NFC/Seattle_Seahawks.png":{"path":"packs/1d8daee5dfda7dd88b2e17024e9540ebbbb9f9b041551b869c02b1980b6941d7.rbcpack","bytes":968,"mime":"image/png"},"pro/Endzones/NFC/Tampa_Bay_Buccaneers.png":{"path":"packs/eb3f0c89c100961babfc6dbfbbdc958b3bb10a26fb051a49f6d35517d484a9c7.rbcpack","bytes":2121,"mime":"image/png"},"pro/Endzones/NFC/Washington_Commanders.png":{"path":"packs/d4ea63ea26f0bd8fbb56157542f7e169d81b571aeff4916e041154665c60268e.rbcpack","bytes":968,"mime":"image/png"},"pro/Fields/Arizona_Cardinals_Standard.png":{"path":"packs/4f4121dbc65cebae649c2210a9874307a0704db971b3d1f806c4d3cd1ec40cd7.rbcpack","bytes":46490,"mime":"image/png"},"pro/Fields/Atlanta_Falcons_Standard.png":{"path":"packs/444c61f4e6b637300e682a9c53b8bedb436776d7b90792044bb1dd3ba8a63c77.rbcpack","bytes":48586,"mime":"image/png"},"pro/Fields/Baltimore_Ravens_Standard.png":{"path":"packs/8c82123db230c2b02b367a84760a10929d0a9da3af2d6065e0f08ca13d4a5f48.rbcpack","bytes":49623,"mime":"image/png"},"pro/Fields/Buffalo_Bills_Standard.png":{"path":"packs/5da6be4ec1e91d300afe6312a165298ed3066585d0cc4d060b1accddcd258afb.rbcpack","bytes":49850,"mime":"image/png"},"pro/Fields/Carolina_Panthers_Standard.png":{"path":"packs/4e93c541c5ea7c3c36c1fa8c23229d5117630b25ba3ff21d3e28db4d78ea240d.rbcpack","bytes":47870,"mime":"image/png"},"pro/Fields/Chicago_Bears_Standard.png":{"path":"packs/baea4cee0eec4b46f0786e9eadeeafc6093a38dde7bf81e6331b1498bf152f75.rbcpack","bytes":48223,"mime":"image/png"},"pro/Fields/Cincinnati_Bengals_Standard.png":{"path":"packs/06a078c414008f7e09980d26975555abc806cb636fe1c65bbff353c033b18af9.rbcpack","bytes":51634,"mime":"image/png"},"pro/Fields/Cleveland_Browns_Standard.png":{"path":"packs/e798ca2d3de8574233bece2d95e4a8b56ddf887f49f28596c83ce3a16d9a2de5.rbcpack","bytes":49721,"mime":"image/png"},"pro/Fields/Dallas_Cowboys_Standard.png":{"path":"packs/919da7df56b276746143e6e574fa37b96cb96ebbe33f9086adcef6b51d05207a.rbcpack","bytes":47542,"mime":"image/png"},"pro/Fields/Denver_Broncos_Standard.png":{"path":"packs/8375632686f6708d06fb9c1e38aadad9057eaa6f8ff8f35b68910fd7f6ae1853.rbcpack","bytes":49548,"mime":"image/png"},"pro/Fields/Detroit_Lions_Standard.png":{"path":"packs/089fed77dfccb3fe65a472d365f3b51bdf3cfcb0d25d24b857d00af7f6007fde.rbcpack","bytes":48263,"mime":"image/png"},"pro/Fields/Green_Bay_Packers_Standard.png":{"path":"packs/e17aa0c3263a603897ab9a283dcae4140af6640bd11d982cf4424d12cecb35a3.rbcpack","bytes":47696,"mime":"image/png"},"pro/Fields/Houston_Texans_Standard.png":{"path":"packs/816b02f9a3c4970b4bb14a257e51502f5377a4bf352a558059354773fbec967a.rbcpack","bytes":46240,"mime":"image/png"},"pro/Fields/Indianapolis_Colts_Standard.png":{"path":"packs/7f5a41099a5d99cfeac21bd1e671faefb619d14a5c4cb2ddb9c223aead61160c.rbcpack","bytes":48431,"mime":"image/png"},"pro/Fields/Jacksonville_Jaguars_Standard.png":{"path":"packs/aa02a072afdbd6e768893fad3dccd11978d5cd2ce85ff0fb2f0f4b1befc1bd93.rbcpack","bytes":47293,"mime":"image/png"},"pro/Fields/Kansas_City_Chiefs_Standard.png":{"path":"packs/3184189c4d95c2f45f48b413d7a7372150194235e123d4c83b430488ac7ffba0.rbcpack","bytes":48017,"mime":"image/png"},"pro/Fields/Las_Vegas_Raiders_Standard.png":{"path":"packs/49ce2e05a6bc91f45213b0a72fc5af39361339b383d9b065ea1d442ab0a2b46c.rbcpack","bytes":48965,"mime":"image/png"},"pro/Fields/Los_Angeles_Chargers_Standard.png":{"path":"packs/a48723eb2df558d54909e2fba26dbd08fc15f636de069ab52aa28164c6e45ee0.rbcpack","bytes":48936,"mime":"image/png"},"pro/Fields/Los_Angeles_Rams_Standard.png":{"path":"packs/9159e061066f00e745b8358cff400d5608aa2c452d9303caedcc462e79345edf.rbcpack","bytes":35923,"mime":"image/png"},"pro/Fields/Miami_Dolphins_Standard.png":{"path":"packs/fce3e3b2b5d50a65a5bc20a2ffafea2f58eec5236a8247bf6ae7b88ab8269100.rbcpack","bytes":48378,"mime":"image/png"},"pro/Fields/Minnesota_Vikings_Standard.png":{"path":"packs/6dc81d70ba541a13f374ffa20c1a0772f6b1afa14c454bb522f2abebf2d03476.rbcpack","bytes":48544,"mime":"image/png"},"pro/Fields/New_England_Patriots_Standard.png":{"path":"packs/d452d760b1bf3cbd4b7036b2c7c261e41f4cb897a92e0664c17a36b72e062a08.rbcpack","bytes":47509,"mime":"image/png"},"pro/Fields/New_Orleans_Saints_Standard.png":{"path":"packs/db85d49f73735187a5da20f29f3aa98afbdbaf457ae7f12232b8361fdc4c062d.rbcpack","bytes":45788,"mime":"image/png"},"pro/Fields/New_York_Giants_Standard.png":{"path":"packs/6519eda3e8feda3c53cd43d9476269482beed240bb1ec59fba4b87c6bfa1e498.rbcpack","bytes":46625,"mime":"image/png"},"pro/Fields/New_York_Jets_Standard.png":{"path":"packs/7c6ee5f704e0c8335ef3f189a1b2a45bff8996132d82a459bdf4326819367193.rbcpack","bytes":45544,"mime":"image/png"},"pro/Fields/Philadelphia_Eagles_Standard.png":{"path":"packs/ae1e290a4dd66721498b4ba36f6a0682886f7102df25a3316e9e16df3a8e222f.rbcpack","bytes":45411,"mime":"image/png"},"pro/Fields/Pittsburgh_Steelers_Standard.png":{"path":"packs/29c75ec29dd378c0fa655ec208002e92609c45e4021fb9bd6e0bcea032e9bd6a.rbcpack","bytes":48959,"mime":"image/png"},"pro/Fields/San_Francisco_49ers_Standard.png":{"path":"packs/750b95dbbf722cea11c6d23010419839859d1b9deb4a40f585f6899ee1722dc4.rbcpack","bytes":51696,"mime":"image/png"},"pro/Fields/Seattle_Seahawks_Standard.png":{"path":"packs/ba38f7acc9548d26eb6e231e406df7a0c469933cf21bd66d70fcca8071d94ec3.rbcpack","bytes":47600,"mime":"image/png"},"pro/Fields/Tampa_Bay_Buccaneers_Standard.png":{"path":"packs/c5a70e6b9ac4eef61ae25619a52b637ac4c5ac282d77064c53cf6ceffb91edba.rbcpack","bytes":50740,"mime":"image/png"},"pro/Fields/Tennessee_Titans_Standard.png":{"path":"packs/236d38aadc5e5057bbcb2681f3f7a3dbbfa04b7b586089a88e9042ebac27b7b9.rbcpack","bytes":46614,"mime":"image/png"},"pro/Fields/Washington_Commanders_Standard.png":{"path":"packs/059a9f6a8a8fe6a69167d9dae585b4d10cc44567b90182807641d626ffa22241.rbcpack","bytes":48838,"mime":"image/png"},"pro/Fields/_Field.png":{"path":"packs/095ddee6bbe57480cf14901b279d0fa9fd6a7b18225aeb78ba008fb4b9e0752f.rbcpack","bytes":32796,"mime":"image/png"},"pro/Midfield/AFC.png":{"path":"packs/137d7ca068ef1ab52e28bc9c21c4d002a43c6f690b95d1b5d75b031de22acd8d.rbcpack","bytes":699,"mime":"image/png"},"pro/Midfield/NFC.png":{"path":"packs/169eddcc25b8a69d7891f0e609cf30ea15a9434b9ac2c5e264250e89577b76b8.rbcpack","bytes":760,"mime":"image/png"},"pro/Midfield/NFL.png":{"path":"packs/5f1706d967793150ad883b9e608e19f8411f464b8d0e308fe3a24082dc94cdc8.rbcpack","bytes":1090,"mime":"image/png"},"pro/NFL Logos/Arizona_Cardinals.png":{"path":"packs/6f02c26fbf1cd72d405034160c22fd3b95c716bea2aa718b7e6a829a3b28af3b.rbcpack","bytes":1183,"mime":"image/png"},"pro/NFL Logos/Atlanta_Falcons.png":{"path":"packs/b611b3f20b7664071af1b6c14d48d9318ccf43a928a82c1d10451a4645851da1.rbcpack","bytes":1351,"mime":"image/png"},"pro/NFL Logos/Baltimore_Ravens.png":{"path":"packs/b4683744f90029287e2addd5cb832e80481ac2747c3f73249256d3dce5fe9817.rbcpack","bytes":1237,"mime":"image/png"},"pro/NFL Logos/Buffalo_Bills.png":{"path":"packs/905c69a2d13d55c936f3b4fa0df0c7aafc44193dfd9bc00b7428fbb103dca3e0.rbcpack","bytes":788,"mime":"image/png"},"pro/NFL Logos/Carolina_Panthers.png":{"path":"packs/1d32a47a8a0b362ffe0cebce260a18f2a6bcb2de2ba9968f6593a1a0ecf7d584.rbcpack","bytes":947,"mime":"image/png"},"pro/NFL Logos/Chicago_Bears.png":{"path":"packs/39def5014170bb5dd33bb817d8c2806750c051bf26a277b54eb8bb87a133e67a.rbcpack","bytes":1632,"mime":"image/png"},"pro/NFL Logos/Cincinnati_Bengals.png":{"path":"packs/0e5aaa7f588b8353a62ea99eae85ba03839ba851488bcc8525ec64ea88a099a8.rbcpack","bytes":841,"mime":"image/png"},"pro/NFL Logos/Cleveland_Browns.png":{"path":"packs/0b3a275bf3f049dd836ac8c59154e15e164f335d2374cf7977c8643ba3cb30cc.rbcpack","bytes":1464,"mime":"image/png"},"pro/NFL Logos/Dallas_Cowboys.png":{"path":"packs/7a5909f0511f420afe8cb0b6d53054ac5ee15d1bc8e29122ee2fa28f9225c660.rbcpack","bytes":912,"mime":"image/png"},"pro/NFL Logos/Denver_Broncos.png":{"path":"packs/759fa1591d37f57040f0c2cc6a1689b70112dfe57315bb7051c5e9c61031b9ab.rbcpack","bytes":1069,"mime":"image/png"},"pro/NFL Logos/Detroit_Lions.png":{"path":"packs/88ce7caa431179ca906086a89764cb14d78d6883b5fc52c013fc146122dc1842.rbcpack","bytes":1289,"mime":"image/png"},"pro/NFL Logos/Green_Bay_Packers.png":{"path":"packs/20dcf03a29756a091dc2c0d469639391a908707f1ab812c328a151227539fee1.rbcpack","bytes":836,"mime":"image/png"},"pro/NFL Logos/Houston_Texans.png":{"path":"packs/eaa194c872ce4fdccb0a4d2c2d8a0e7f8f7301af9d396a89667263119068990f.rbcpack","bytes":1025,"mime":"image/png"},"pro/NFL Logos/Indianapolis_Colts.png":{"path":"packs/9579082566e6bbdef6090a2fe564bb42b1f9a6b5c9d304874de179e4b2ba86e4.rbcpack","bytes":804,"mime":"image/png"},"pro/NFL Logos/Jacksonville_Jaguars.png":{"path":"packs/5b7c7af8e612cdf50c6c43ba87f57ecea943c375bbd37d1c8e01d20d1077836d.rbcpack","bytes":1877,"mime":"image/png"},"pro/NFL Logos/Kansas_City_Chiefs.png":{"path":"packs/8aa1c6fbaeacb988f7ad18acdcd0e0dceb45833711e5d9fa0c714e660ebfca3b.rbcpack","bytes":1091,"mime":"image/png"},"pro/NFL Logos/Las_Vegas_Raiders.png":{"path":"packs/10f5cac5126a4d736e10ec8fe1a8bc14ce0e7f13b2ebab0854f7e0a4ad91632b.rbcpack","bytes":1412,"mime":"image/png"},"pro/NFL Logos/Los_Angeles_Chargers.png":{"path":"packs/6fcecb1ccdafdb03887b5d63273e9f7e681fb057ed94f87e7f647d648fbcb8a6.rbcpack","bytes":719,"mime":"image/png"},"pro/NFL Logos/Los_Angeles_Rams.png":{"path":"packs/43bb2c9d3445d376fda47f3e5f3c6a208cd051c5028da7ac1f4e2031e4b4ff74.rbcpack","bytes":995,"mime":"image/png"},"pro/NFL Logos/Miami_Dolphins.png":{"path":"packs/540010e1b9b05f72f0611387017f6d258679b1ffd8ee8bfbdf482b2effe090ae.rbcpack","bytes":1207,"mime":"image/png"},"pro/NFL Logos/Minnesota_Vikings.png":{"path":"packs/8427a8c11c1ad9988a8e2e10d63582f5aeeb4feb7f4fe1a1ecb1b2e295a0c60a.rbcpack","bytes":1553,"mime":"image/png"},"pro/NFL Logos/New_England_Patriots.png":{"path":"packs/10fb1ec73f71117e8374c02a5c8986687ad792c7dc9388f751bbcf096995810f.rbcpack","bytes":769,"mime":"image/png"},"pro/NFL Logos/New_Orleans_Saints.png":{"path":"packs/8c6f0fb5fb3264d386a0615aee89bf5cb66153d5b1a8ba5847553dd907f34431.rbcpack","bytes":1288,"mime":"image/png"},"pro/NFL Logos/New_York_Giants.png":{"path":"packs/222f76ac0f638f81660773979d82e85de429578696fc4ee610c5a3656370d2f8.rbcpack","bytes":752,"mime":"image/png"},"pro/NFL Logos/New_York_Jets.png":{"path":"packs/a8ce8533d1b153b71c3181168b7ef8e02f4510d16ac81ba178552fdc28487758.rbcpack","bytes":404,"mime":"image/png"},"pro/NFL Logos/Philadelphia_Eagles.png":{"path":"packs/ff32351224f5ddcabb9cdf4b972cb0ac895d686308ce526a0e2dc8c7aedd4332.rbcpack","bytes":1376,"mime":"image/png"},"pro/NFL Logos/Pittsburgh_Steelers.png":{"path":"packs/5ff734c8480111d57b464b604c911f65d307843990dcf7ac276d89ac555588ed.rbcpack","bytes":1365,"mime":"image/png"},"pro/NFL Logos/San_Francisco_49ers.png":{"path":"packs/555fafc59c4f0379dc9b6d2b59252c106739fb017f542347c489f2bc207c9fd1.rbcpack","bytes":998,"mime":"image/png"},"pro/NFL Logos/Seattle_Seahawks.png":{"path":"packs/6947f7ce797688f2605b59aaef9da3338c851f2f0fcc126fe5086e619fb09e0e.rbcpack","bytes":679,"mime":"image/png"},"pro/NFL Logos/Tampa_Bay_Buccaneers.png":{"path":"packs/1786516a586226fb85941fe3acc14249651e88c0788f640072a96a7aaf59f01d.rbcpack","bytes":1953,"mime":"image/png"},"pro/NFL Logos/Tennessee_Titans.png":{"path":"packs/c7e4b9de71a19c529caa2257a69f1ff9270c12924954d6fd4b6b749b76d8c257.rbcpack","bytes":1093,"mime":"image/png"},"pro/NFL Logos/Washington_Commanders.png":{"path":"packs/130c071088567b0105c902c5b983c3d13c05ef8d3ad986fbdaf2cb0c321ead7d.rbcpack","bytes":731,"mime":"image/png"},"pro/NFL Scorebugs/ESPN/Overlay.png":{"path":"packs/326458f455b5786c04fac40379f7377ba9dca39701004d3ec9eee3590acdbea7.rbcpack","bytes":40834,"mime":"image/png"},"pro/NFL Scorebugs/ESPN/awayarrow.png":{"path":"packs/cc7917922c80ee9d913c66b0f331b9da2d102f5703cecabf2db24d246786aa49.rbcpack","bytes":1056,"mime":"image/png"},"pro/NFL Scorebugs/ESPN/backing.png":{"path":"packs/946579327eec455b31ece79cf3598f641cc714248e56e650c9efbbe683a0118c.rbcpack","bytes":6884,"mime":"image/png"},"pro/NFL Scorebugs/ESPN/colors.png":{"path":"packs/2aa5f6fb6ce102168f84a6887f7901828e9c83884e108f9f5aa4eb50776b1c11.rbcpack","bytes":1933,"mime":"image/png"},"pro/NFL Scorebugs/ESPN/homearrow.png":{"path":"packs/43381203e44e06d718c36d86043e4a0ff0cc0d349c3592f731deb18dc520e9fd.rbcpack","bytes":1054,"mime":"image/png"},"pro/Playoff_Icons/AFC_Championship.png":{"path":"packs/43796cf54eccd8b28eb5a62c2a299f236eef8d6c668fe99332fff4756282088c.rbcpack","bytes":1742,"mime":"image/png"},"pro/Playoff_Icons/NFC_Championship.png":{"path":"packs/2c475c28dc1607915604f6a7b9e3159b3f6569959afadb5f1328ea5579cb7816.rbcpack","bytes":1716,"mime":"image/png"},"pro/Playoff_Icons/Playoffs.png":{"path":"packs/fc17e305b7dc0e3a58c7108cb3d15cac2d2b09133209f7537371a4023283807b.rbcpack","bytes":1226,"mime":"image/png"},"pro/Playoff_Icons/Super_Bowl.png":{"path":"packs/1a058e0bbcaca30f3237d9d4acbc4dbc8bcde32afdb35aa778ffc6858c613727.rbcpack","bytes":1277,"mime":"image/png"},"pro/Playoff_Icons/Wild_Card.png":{"path":"packs/796ff0587f1c9d29175e75eaf23f41c1e5b94e561ca69975127ea4e302b9b612.rbcpack","bytes":1214,"mime":"image/png"},"tiles/D2/CAR/Barton.png":{"path":"packs/a77056c164c3cbeb716d47c40da660960afc980d947710d1bfa5d2ebab1a634d.rbcpack","bytes":78944,"mime":"image/png"},"tiles/D2/CAR/Chowan.png":{"path":"packs/7ce8c2c07e3cfac1073ae8fb1752cbaa5a6ab3b7220d5d9b73c1854042f6cab6.rbcpack","bytes":195613,"mime":"image/png"},"tiles/D2/CAR/Erskine.png":{"path":"packs/49bacc5e03bb827ef37499ffb83d6a6807c7a1178056377cd0046ae0556079ae.rbcpack","bytes":153540,"mime":"image/png"},"tiles/D2/CAR/Ferrum.png":{"path":"packs/4870e05b187f1de7aaf564f26b6530dfc1fe120ba92f51ae3caf91710e59d462.rbcpack","bytes":90562,"mime":"image/png"},"tiles/D2/CAR/North Greenville.png":{"path":"packs/adb7b3bc52c68b1a48b56092d84ca6ef31ae1fff133fe277ff8fb791277df831.rbcpack","bytes":73621,"mime":"image/png"},"tiles/D2/CAR/Shorter.png":{"path":"packs/4164df41106ac08aff16028a94ec75caf07948457ee385912a0e3dab3a4516b5.rbcpack","bytes":185254,"mime":"image/png"},"tiles/D2/CAR/UNC Pembroke.png":{"path":"packs/325b98d66e41bd28f19faff9de0f034477b108dfe43d6785520bef5ef409517c.rbcpack","bytes":75651,"mime":"image/png"},"tiles/D2/CIAA/Bluefield State.png":{"path":"packs/68c2428777a7584c0102c9635e37973c25f164fe67b3fd9361eb2f783e9500d7.rbcpack","bytes":56875,"mime":"image/png"},"tiles/D2/CIAA/Bowie State.png":{"path":"packs/7a440b2c67f1d8b67d6ba8995795d9922ff587eeda1c78d048d3390f343b6282.rbcpack","bytes":73218,"mime":"image/png"},"tiles/D2/CIAA/Elizabeth City State.png":{"path":"packs/2581c88281e530618fb358e6ff55092e023d798951c494204f869a1e14aea5c5.rbcpack","bytes":58246,"mime":"image/png"},"tiles/D2/CIAA/Fayetteville State.png":{"path":"packs/9810f7dd292e502d979ab41ee243cfab8705c4a6e41ddf5afe07b49237546d42.rbcpack","bytes":48051,"mime":"image/png"},"tiles/D2/CIAA/Johnson C. Smith.png":{"path":"packs/ccb2e317c9f722ef5eca56770feaae4fda63c387661b8a6580b69368ba2e286c.rbcpack","bytes":76952,"mime":"image/png"},"tiles/D2/CIAA/Lincoln (PA).png":{"path":"packs/b51a65afef96e0022f57ee5b3ab9c77f1c0dad9c2e2ab817f15ede8a55363a84.rbcpack","bytes":75386,"mime":"image/png"},"tiles/D2/CIAA/Livingstone.png":{"path":"packs/f7b353c5fbe814e285929e39c2e06ded00f6a455cac46870b1c95c3056478316.rbcpack","bytes":100085,"mime":"image/png"},"tiles/D2/CIAA/Shaw.png":{"path":"packs/4d476f4e7cc76d666baac4cbea1381f347cfdf8c52425c0452cd240cd210d5e3.rbcpack","bytes":71016,"mime":"image/png"},"tiles/D2/CIAA/Virginia State.png":{"path":"packs/6c6ba417639d3d347ab0955ccfc331d72f9ae397f6749549726f3ff1dae331f1.rbcpack","bytes":77128,"mime":"image/png"},"tiles/D2/CIAA/Virginia Union.png":{"path":"packs/a6a719dd461f2d3e80093c3c1d4a95bf2000ca25de8a22e525555bb2467087ec.rbcpack","bytes":75600,"mime":"image/png"},"tiles/D2/CIAA/Winston-Salem State.png":{"path":"packs/5f7d5bac77bb4676404dbf2b6a9d82ca996471c6ea1c8e5d7031383d3d0d486c.rbcpack","bytes":58795,"mime":"image/png"},"tiles/D2/GAC/Arkansas Tech.png":{"path":"packs/7037ece46e3d4984708a9fb4082295c0c87f412fd3a3fe8a4d56372190258ac2.rbcpack","bytes":172373,"mime":"image/png"},"tiles/D2/GAC/Arkansas-Monticello.png":{"path":"packs/a7b49ea0d2531af7fcdf74a40bbec0cea5c15fccb0e3c1e066756f3968e3d561.rbcpack","bytes":177467,"mime":"image/png"},"tiles/D2/GAC/East Central.png":{"path":"packs/72287a20975275d83796e73238b8cca445b12f662d29f9de704a47fc8ad517e4.rbcpack","bytes":199987,"mime":"image/png"},"tiles/D2/GAC/Harding.png":{"path":"packs/4d8de521d88e0e7b45b1c9f983030013180ee6c5546f8963c52d608eb26e2aee.rbcpack","bytes":158167,"mime":"image/png"},"tiles/D2/GAC/Henderson State.png":{"path":"packs/d55123da2e551420a65e4b14edd20c25fc7054ceb1effdfcda79fdaae123a187.rbcpack","bytes":87520,"mime":"image/png"},"tiles/D2/GAC/Northwestern Oklahoma State.png":{"path":"packs/fb3d2aa2d11514fb5c0f89af4ab9b841c8a2738ad9a9d0a19508331f28577f5f.rbcpack","bytes":82616,"mime":"image/png"},"tiles/D2/GAC/Oklahoma Baptist.png":{"path":"packs/bda4d9d50f1a04d9555d80029f581faf9186398ce0ee9afea46ed8a856ef1338.rbcpack","bytes":198103,"mime":"image/png"},"tiles/D2/GAC/Ouachita Baptist.png":{"path":"packs/ee0c29989846a90030b90acf742a52bb6f78b65cf9bc434209d0067dcdaeb884.rbcpack","bytes":182537,"mime":"image/png"},"tiles/D2/GAC/Southeastern Oklahoma State.png":{"path":"packs/39a54e1e14e5db6f884779c3efd18079758b4bfa4b3e2816f4f9eb1cc238dcc7.rbcpack","bytes":153649,"mime":"image/png"},"tiles/D2/GAC/Southern Arkansas.png":{"path":"packs/d89ce156fe9214a2c81d41bd1441d0073a40b33d8da7a6b91889d09ba8b8568d.rbcpack","bytes":183528,"mime":"image/png"},"tiles/D2/GAC/Southern Nazarene.png":{"path":"packs/e9ba7b68c477241a56a26f992ba0c980e8c45eba3858d482e785e7418c72a098.rbcpack","bytes":88820,"mime":"image/png"},"tiles/D2/GAC/Southwestern Oklahoma State.png":{"path":"packs/c8f49ff5515834934e96bb5f9d6e491684148424fbba6ac879405219c5c5142d.rbcpack","bytes":79499,"mime":"image/png"},"tiles/D2/GLIAC/Davenport.png":{"path":"packs/d69a27776a8d01bc57d97ea78398dc9adab1d1c64ca9da57f25aef3c71502bc6.rbcpack","bytes":164693,"mime":"image/png"},"tiles/D2/GLIAC/Ferris State.png":{"path":"packs/ef0293fd5c2f96d37ed774090620c701839a2b318b6209218e8d718db3652be8.rbcpack","bytes":82955,"mime":"image/png"},"tiles/D2/GLIAC/Grand Valley State.png":{"path":"packs/33a4faf551d4c7152f089699cac1bd5f74c37ff49678d31fd1878a41339a5faa.rbcpack","bytes":74047,"mime":"image/png"},"tiles/D2/GLIAC/Michigan Tech.png":{"path":"packs/dff2d575310280bf0d2136f216b77e446e80637aff11b08c05a2e2f20445d01e.rbcpack","bytes":132210,"mime":"image/png"},"tiles/D2/GLIAC/Northern Michigan.png":{"path":"packs/ff18376dc4597c9621e0d6a5e7a87ab3ba6b3348448f594357f6638b1a836101.rbcpack","bytes":163430,"mime":"image/png"},"tiles/D2/GLIAC/Roosevelt.png":{"path":"packs/33a6fee07c21f733c5a32678d8b94fcf611689197b41a4201ffb2685e433ac11.rbcpack","bytes":141674,"mime":"image/png"},"tiles/D2/GLIAC/Saginaw Valley State.png":{"path":"packs/0760b15f7b116e739ca15709d91b39efd94ccea89241637d43327dbb09b5aea6.rbcpack","bytes":79868,"mime":"image/png"},"tiles/D2/GLIAC/Wayne State (MI).png":{"path":"packs/c12fc75967089e5a07467e336bdf736a177bf18e750f93e22f6f38c7fbcd6a1d.rbcpack","bytes":144954,"mime":"image/png"},"tiles/D2/GLVC/Indianapolis.png":{"path":"packs/6c20fcfe6052f3292e88e48c8bc26d787a64d12171a0dde2bec2fae4cec522a0.rbcpack","bytes":84328,"mime":"image/png"},"tiles/D2/GLVC/Lincoln (MO).png":{"path":"packs/692c43406a8746ef850f1e550ed91a9943382b99357cc610711fd4363fa56cb3.rbcpack","bytes":97060,"mime":"image/png"},"tiles/D2/GLVC/McKendree.png":{"path":"packs/0de4b8d498506bd8e57cda76a8c7cf480126047f9b2958523769c5a2b08ba05f.rbcpack","bytes":89343,"mime":"image/png"},"tiles/D2/GLVC/Missouri S&T.png":{"path":"packs/c3d0a4050009a66b1cae4252db3d065eaf7a0e971870388c0874db20bdc55a24.rbcpack","bytes":86717,"mime":"image/png"},"tiles/D2/GLVC/Quincy.png":{"path":"packs/1d77c0492d4c3622b0e89f8fcc48058634c579d405ad60760988d96786b9564b.rbcpack","bytes":88464,"mime":"image/png"},"tiles/D2/GLVC/Southwest Baptist.png":{"path":"packs/a7acf3be09d395575acb463e09f36e5aadab866fd7480fd5e76a7e42fce73db8.rbcpack","bytes":85078,"mime":"image/png"},"tiles/D2/GLVC/Truman State.png":{"path":"packs/728f68edb71625379697f17b40daaf1aca7cbdeb94b98a5752ce5bd40d2b6554.rbcpack","bytes":84683,"mime":"image/png"},"tiles/D2/GLVC/Upper Iowa.png":{"path":"packs/c029657d3674a9dd3fbf1531a495898b691c7aa798538727617feff0d0aaa546.rbcpack","bytes":83625,"mime":"image/png"},"tiles/D2/GLVC/William Jewell.png":{"path":"packs/76e5f6d9f97e9deeaa6fcf89f434dba0da4752cffad00c22e1e9b796e67665fb.rbcpack","bytes":83435,"mime":"image/png"},"tiles/D2/GMAC/Ashland.png":{"path":"packs/dd32946b496bafac5adff94f4c2461083e325abb6d29b2485c8eefb9e7779282.rbcpack","bytes":131517,"mime":"image/png"},"tiles/D2/GMAC/Findlay.png":{"path":"packs/c6d2699de61823bc9edb1b8c4d39b2130651f03f352a54b272392a5d13be45d9.rbcpack","bytes":64354,"mime":"image/png"},"tiles/D2/GMAC/Hillsdale.png":{"path":"packs/b7a5bd54bf65658842a2691a824a36efd1ab090dd088d3dccbdf8030e26cf839.rbcpack","bytes":64867,"mime":"image/png"},"tiles/D2/GMAC/Kentucky Wesleyan.png":{"path":"packs/a1ff61fc11bff516051247c4a98c38c497483a88bcc7d5eeae01117efd685852.rbcpack","bytes":157149,"mime":"image/png"},"tiles/D2/GMAC/Lake Erie.png":{"path":"packs/0e090ac38cefaef22f4784ab2833e5e327f004ced43005d043231ac8a052f096.rbcpack","bytes":138814,"mime":"image/png"},"tiles/D2/GMAC/Northwood.png":{"path":"packs/154436310525e8e4bea1f43e42fd9cd34fc24d6d71c2ee667d6eb30eaab27758.rbcpack","bytes":67368,"mime":"image/png"},"tiles/D2/GMAC/Ohio Dominican.png":{"path":"packs/256054b1a60f542d25a3c271e802d194ee6258018f2efbdc7ae5ced87f93de9a.rbcpack","bytes":164513,"mime":"image/png"},"tiles/D2/GMAC/Thomas More.png":{"path":"packs/5609f3a8cb6344b0e12ca71f0f11386261c3b1ac5e4476e928815f5de67d036b.rbcpack","bytes":87379,"mime":"image/png"},"tiles/D2/GMAC/Tiffin.png":{"path":"packs/4d3e08ade7b1259f3977de372d2975572bc063d4bf732d7cd7ff37077f6b9523.rbcpack","bytes":67355,"mime":"image/png"},"tiles/D2/GMAC/Walsh.png":{"path":"packs/706dd80b038f2c8bfad31775ef764da5655c58ecb83d45ab64fb7d4f9c0e81c0.rbcpack","bytes":84925,"mime":"image/png"},"tiles/D2/GSC/Delta State.png":{"path":"packs/5158e558fd1f77577dad25ea860e9d0cb7a2ec0860013c3022435a1f42fe0794.rbcpack","bytes":86306,"mime":"image/png"},"tiles/D2/GSC/Valdosta State.png":{"path":"packs/bd3b7b5052201d7177268cc8cc9276fe712f5fe0d813fdc3e14bdc42fe780ffc.rbcpack","bytes":82472,"mime":"image/png"},"tiles/D2/GSC/West Alabama.png":{"path":"packs/5eb4e4f818558e428a4fe42d14354a23bff36df2f17ad4376354d1fdb6a7ce83.rbcpack","bytes":144497,"mime":"image/png"},"tiles/D2/IND/Northeastern State.png":{"path":"packs/ef7c88f9a9309974060279ed1f254c877d194bc65cefae9da806a3eb0fa9a163.rbcpack","bytes":69375,"mime":"image/png"},"tiles/D2/LSC/Angelo State.png":{"path":"packs/f15540bd0f1a335f6fc8320269115f282fc672ba76d68a9c1fa38e5fddac1944.rbcpack","bytes":77594,"mime":"image/png"},"tiles/D2/LSC/Central Washington.png":{"path":"packs/04e62dd25af518617aaa44c9321af16f468ccf43b2c88c50131d12c6e4bcf737.rbcpack","bytes":88661,"mime":"image/png"},"tiles/D2/LSC/Eastern New Mexico.png":{"path":"packs/0b65d764c437b84e0ae75c195a4f1870cae9e21b98524ef27e5680f353b59a6a.rbcpack","bytes":86962,"mime":"image/png"},"tiles/D2/LSC/Midwestern State.png":{"path":"packs/96af863f55802373d399f89d9c8d39487b8a607a3cb49fb48ae5dbdf0cab4b95.rbcpack","bytes":81651,"mime":"image/png"},"tiles/D2/LSC/Sul Ross State.png":{"path":"packs/02f58505cfe0182e87657bb47cd968ab4ab097a81f6eb345c3a0befa30648d6e.rbcpack","bytes":82637,"mime":"image/png"},"tiles/D2/LSC/Texas A&M-Kingsville.png":{"path":"packs/8d599411853434f2cf24877405bde7b8d0a1f0038fdacfb468df6bb0d38e8a3d.rbcpack","bytes":86931,"mime":"image/png"},"tiles/D2/LSC/UT Permian Basin.png":{"path":"packs/b0b5189881384fb43a40ec2e9775147648f995fc7b8db99f411c5152a7feff7b.rbcpack","bytes":81719,"mime":"image/png"},"tiles/D2/LSC/West Texas A&M.png":{"path":"packs/befa0a64d62db617f369827c02462979d4dbc004c7d7c0ced7432e475f557549.rbcpack","bytes":34773,"mime":"image/png"},"tiles/D2/LSC/Western New Mexico.png":{"path":"packs/443b984205fa9a66d1efa1affdb4c0b3d36879c021e850778f05b9211baf9753.rbcpack","bytes":90985,"mime":"image/png"},"tiles/D2/LSC/Western Oregon.png":{"path":"packs/97d673ad01b64281f7101474e32ed7d27496bb778b202aad7d7d0f00341ea25e.rbcpack","bytes":82872,"mime":"image/png"},"tiles/D2/MEC/Charleston (WV).png":{"path":"packs/3f3c5441f5ad1315cd0378a446183397096b9be6ef4b8c610d87143b73058262.rbcpack","bytes":91357,"mime":"image/png"},"tiles/D2/MEC/Concord.png":{"path":"packs/23449088ce265e596c7d4bccc1deff838b76b92274706966f1434d57442be73f.rbcpack","bytes":80032,"mime":"image/png"},"tiles/D2/MEC/Fairmont State.png":{"path":"packs/25367b2ab7992bd11560cedc92ac150997dfae489d391732a278df0449b2465e.rbcpack","bytes":92310,"mime":"image/png"},"tiles/D2/MEC/Frostburg State.png":{"path":"packs/e27123dd613f9402bd12962287fa7ca0c7d041b7f6347fd98d2bba25780373e5.rbcpack","bytes":87407,"mime":"image/png"},"tiles/D2/MEC/Glenville State.png":{"path":"packs/3a3f2b3eb6992d316da1ef1ecfaecd93a0ec11dcdd357f1876fd45c46e5465b2.rbcpack","bytes":87029,"mime":"image/png"},"tiles/D2/MEC/West Liberty.png":{"path":"packs/fc05fa848b9df806c274c49af905a4b27ab27ccff5b12c9ce0914b681c443cd2.rbcpack","bytes":78209,"mime":"image/png"},"tiles/D2/MEC/West Virginia State.png":{"path":"packs/9478f89287876480a6e0b38e1dc86262e09076280aec246222b466893aca9459.rbcpack","bytes":88199,"mime":"image/png"},"tiles/D2/MEC/West Virginia Wesleyan.png":{"path":"packs/01cd5b0e32eacb0abb4e80dc765e8233071d31e5837ba29f970a241ce5a1c65c.rbcpack","bytes":83542,"mime":"image/png"},"tiles/D2/MEC/Wheeling.png":{"path":"packs/09a73f4266f45fa1b1fc5cc647d8ddd27193a283857e1a9c5ba52bd95d796421.rbcpack","bytes":84704,"mime":"image/png"},"tiles/D2/MIAA/Central Missouri.png":{"path":"packs/14dc661dc70963b45831c0d5f549ab44b2cae9cb7dd8411c06757b8d36d80651.rbcpack","bytes":78296,"mime":"image/png"},"tiles/D2/MIAA/Central Oklahoma.png":{"path":"packs/ab393baa5f8f5497b1d76da9f6c16961bfa352c7071daf05c8729fee0cfab030.rbcpack","bytes":144182,"mime":"image/png"},"tiles/D2/MIAA/Emporia State.png":{"path":"packs/d4e4686a69bdfdad6c8b0d691d627a6c03bc578dab1e82cb519af863356824c8.rbcpack","bytes":83093,"mime":"image/png"},"tiles/D2/MIAA/Fort Hays State.png":{"path":"packs/f24d59e0b4ae33194a23b25c53bae82050036ddd6c08f9994ec279a37831dd37.rbcpack","bytes":80888,"mime":"image/png"},"tiles/D2/MIAA/Missouri Southern.png":{"path":"packs/d74632a634c8599f2a3758a352956254d873c975aa3796c80a86a1d7cd6b7242.rbcpack","bytes":80633,"mime":"image/png"},"tiles/D2/MIAA/Missouri Western.png":{"path":"packs/303f3bfe4f9d151a42679dfbf9c7ce0287bbfc26e71c4a3f3d990212ccdac0e1.rbcpack","bytes":76782,"mime":"image/png"},"tiles/D2/MIAA/Nebraska-Kearney.png":{"path":"packs/af05e9eb8cfbae380040592330b051a94c26797f18c4d1790d5d30b9ab296ed1.rbcpack","bytes":77951,"mime":"image/png"},"tiles/D2/MIAA/Northwest Missouri State.png":{"path":"packs/b06d404e11ddb0c05861e10e20d9fa259ac07dea9c40d3cc89e3eab213baa042.rbcpack","bytes":139489,"mime":"image/png"},"tiles/D2/MIAA/Pittsburg State.png":{"path":"packs/ec201efd0b76dc7f171406b456c9ae1e0938c5542d73db0b967abe6cf3bafbc6.rbcpack","bytes":211825,"mime":"image/png"},"tiles/D2/MIAA/Washburn.png":{"path":"packs/68f613eb886af60d308c2f6710a43fc0a5791e47439f7df76043b06d896e0b14.rbcpack","bytes":84773,"mime":"image/png"},"tiles/D2/NE10/American International.png":{"path":"packs/7ddcdae18dafdc6380c00915a5e5f931bf5ff005f470ceacb73620f05d9a6545.rbcpack","bytes":89155,"mime":"image/png"},"tiles/D2/NE10/Assumption.png":{"path":"packs/3a6838ec8dcbd0b6442dde15e3a0459e9da6bd85dac454f53727270988f64735.rbcpack","bytes":83847,"mime":"image/png"},"tiles/D2/NE10/Bentley.png":{"path":"packs/6649c3a9525f2594f28d2b756ccd6cf233ca2d66806cb3df35f6b594ee1c3436.rbcpack","bytes":88739,"mime":"image/png"},"tiles/D2/NE10/Franklin Pierce.png":{"path":"packs/6857a675bf4aa7a550def4209d4d4a1c1756dee05c875d1eb0841468ae71b628.rbcpack","bytes":90469,"mime":"image/png"},"tiles/D2/NE10/Pace.png":{"path":"packs/3696ccbef87859285a4a3af26161b62d6cff761e4add77b73b3dd33bbf4476c0.rbcpack","bytes":90784,"mime":"image/png"},"tiles/D2/NE10/Post.png":{"path":"packs/e1a795fb7a8192c1e045b523cc884ec33b148807262fb266fd5c623a6a214815.rbcpack","bytes":83522,"mime":"image/png"},"tiles/D2/NE10/Saint Anselm.png":{"path":"packs/96a35793a58053ca58c45be04f539c6ee2d0b8fc0b1e227271a74a681d81a6da.rbcpack","bytes":89031,"mime":"image/png"},"tiles/D2/NE10/Southern Connecticut.png":{"path":"packs/2861080a6c9ea8887b15e940bd72486d97ecbcdcfe9307f2400cde74c3f48129.rbcpack","bytes":88738,"mime":"image/png"},"tiles/D2/NSIC/Augustana (SD).png":{"path":"packs/b6323b89becadc9a69bee7cb700b15e5e3a2691a906d9305964ee8f63bbcd01f.rbcpack","bytes":80516,"mime":"image/png"},"tiles/D2/NSIC/Bemidji State.png":{"path":"packs/dbefe0180c11edc0591f7ac685afdc9cd9384e4c1397827703d3b8ef16afb9c3.rbcpack","bytes":89022,"mime":"image/png"},"tiles/D2/NSIC/Concordia-St. Paul.png":{"path":"packs/581625435991a26476ca5b81edea1579562ecdcd22a598fa993bd89dba9dfdb6.rbcpack","bytes":87113,"mime":"image/png"},"tiles/D2/NSIC/Jamestown.png":{"path":"packs/17e78d29dadd97fba31f6940bd7dab30f69224eb1ca7aec3d371558f7f7c5827.rbcpack","bytes":85424,"mime":"image/png"},"tiles/D2/NSIC/Mary.png":{"path":"packs/25382df70e162044aa7adc2a5bdeaddeb63b4344ef18583f5699e1351232ff04.rbcpack","bytes":81757,"mime":"image/png"},"tiles/D2/NSIC/Minnesota Duluth.png":{"path":"packs/b758d83830b831c8c3bb3dd3530d679f502e0cc1881611c658137616e738a775.rbcpack","bytes":91355,"mime":"image/png"},"tiles/D2/NSIC/Minnesota State Moorhead.png":{"path":"packs/4d33d98356a696f155de86a96479be59909934ba27018008e15c7b34987568b2.rbcpack","bytes":85873,"mime":"image/png"},"tiles/D2/NSIC/Minnesota State.png":{"path":"packs/9bb64947e49c8a18b5ae93be22f7eb589f16142a4a22d6943ffa03bc536e7ae0.rbcpack","bytes":90739,"mime":"image/png"},"tiles/D2/NSIC/Minot State.png":{"path":"packs/914c490933d1940d8905cf25a865000677fd48e59423de315bba59c95c390eab.rbcpack","bytes":85480,"mime":"image/png"},"tiles/D2/NSIC/Northern State.png":{"path":"packs/69b64e23319a937762d704b9d3ad16d682c5319de63f6d6ab98c3b4c15fa9355.rbcpack","bytes":88591,"mime":"image/png"},"tiles/D2/NSIC/Sioux Falls.png":{"path":"packs/75dc5728680596e03d665872df20e95b957e95e5cb50c8352331f6ee43d79b17.rbcpack","bytes":80726,"mime":"image/png"},"tiles/D2/NSIC/Southwest Minnesota State.png":{"path":"packs/a39a7bbf0e9aa72177a77ad772f5cec375534954443a93148eda5895b9da37ea.rbcpack","bytes":81456,"mime":"image/png"},"tiles/D2/NSIC/Wayne State (NE).png":{"path":"packs/e72a0fd16c2c983725c3843b5a673fa5b58e0167e972a3ce82f2c49dbe5ba3e7.rbcpack","bytes":83674,"mime":"image/png"},"tiles/D2/NSIC/Winona State.png":{"path":"packs/cc2807b181c25bdb8e556acfe4e4a71a0ec39ae48fec2dd518c639c6a3e21f0c.rbcpack","bytes":86665,"mime":"image/png"},"tiles/D2/PSAC/Bloomsburg.png":{"path":"packs/094de3bc6458d2dae35313116c31bff172bdec53a57bec9d4c449a0b9d4d6b1f.rbcpack","bytes":81384,"mime":"image/png"},"tiles/D2/PSAC/California (PA).png":{"path":"packs/bbbe537c01bb74c03863dee4b42d234309f9cf6b8c3b2832ab921a147d40d4f9.rbcpack","bytes":85727,"mime":"image/png"},"tiles/D2/PSAC/Clarion.png":{"path":"packs/7e1854d74f82bd7045d8b5199509be4071f9829dfa1eca17adb2a27de006f06f.rbcpack","bytes":98285,"mime":"image/png"},"tiles/D2/PSAC/East Stroudsburg.png":{"path":"packs/069752a7ddb639970c353d924fbdc237f248371fc1b3d2e77609da09bc7bb3bf.rbcpack","bytes":87219,"mime":"image/png"},"tiles/D2/PSAC/Edinboro.png":{"path":"packs/dec000fda1c93bcd22ef6c23c2e7e56fdebed8b01c4a4784015923f5cd81ba6b.rbcpack","bytes":96576,"mime":"image/png"},"tiles/D2/PSAC/Gannon.png":{"path":"packs/1df124e3e3e674e580c28296b5506f50930d460b462af2ed737811f793a4d79f.rbcpack","bytes":108514,"mime":"image/png"},"tiles/D2/PSAC/IUP.png":{"path":"packs/0f9b4eab23c5bfad5bd8249d21d1069cf2b3173a1c2381c70aa8d21c4a78113f.rbcpack","bytes":80005,"mime":"image/png"},"tiles/D2/PSAC/Kutztown.png":{"path":"packs/e019a07a35ccd7434d2b816a30d9564cd2a9ec732b34139004b6f3ac8cee4e00.rbcpack","bytes":85650,"mime":"image/png"},"tiles/D2/PSAC/Lock Haven.png":{"path":"packs/cb555ffb251c89c6e59bfea47b3db8991f3efbfae8328ddcbd70963396bc821c.rbcpack","bytes":83439,"mime":"image/png"},"tiles/D2/PSAC/Millersville.png":{"path":"packs/92e1c169fa471d0fff07ddcde84d961a1d43009ce0ad8ede20266446630af18d.rbcpack","bytes":81213,"mime":"image/png"},"tiles/D2/PSAC/Seton Hill.png":{"path":"packs/dbd0064e8581bce9f3a931772ef7852723e827e59b718704c5c5269b90ccb7f1.rbcpack","bytes":91502,"mime":"image/png"},"tiles/D2/PSAC/Shepherd.png":{"path":"packs/3110df1cb2701bb487b193566f796f9ad859faa96f83cfdd5430733c57b0224a.rbcpack","bytes":84983,"mime":"image/png"},"tiles/D2/PSAC/Shippensburg.png":{"path":"packs/994cde15e2c793ba9d3308ea8f988f4019191440fca79be8999cbae6850e34dc.rbcpack","bytes":82278,"mime":"image/png"},"tiles/D2/PSAC/Slippery Rock.png":{"path":"packs/d73af5aa2e6f3fc68b9c0b7eea0c9b9ab08cfd062527c05a203e806e9113a2cf.rbcpack","bytes":91294,"mime":"image/png"},"tiles/D2/PSAC/West Chester.png":{"path":"packs/76be6c138c2e31b8956cd313ed013e7c2fef4cd94e128c894304fd6425212831.rbcpack","bytes":80491,"mime":"image/png"},"tiles/D2/RMAC/Adams State.png":{"path":"packs/edce65d8d976d08fa4edeafe46b921e5b6659096c8d0b8446739fdc69d2e8a23.rbcpack","bytes":89264,"mime":"image/png"},"tiles/D2/RMAC/Black Hills State.png":{"path":"packs/82921dc4e4abf42fd69f80fe32a0fd20fbaee0bfb505fb36fca9946a62355f96.rbcpack","bytes":84735,"mime":"image/png"},"tiles/D2/RMAC/CSU Pueblo.png":{"path":"packs/2735446720e2721d34b7a3123a859c1abf6c1656d9270eda9f80507e6fa0abd8.rbcpack","bytes":75820,"mime":"image/png"},"tiles/D2/RMAC/Chadron State.png":{"path":"packs/6d13abeaaec6b196c1b04393970e543a95d0e9db6bb8a6975cbadfd643025d60.rbcpack","bytes":88164,"mime":"image/png"},"tiles/D2/RMAC/Colorado Mesa.png":{"path":"packs/469c3bb5a5bf2fbb61f04f0d126f49988467c9c9394f988d3b7a3e4281e96704.rbcpack","bytes":83113,"mime":"image/png"},"tiles/D2/RMAC/Colorado Mines.png":{"path":"packs/f03575e99d4a7b022e65d23533dac472b5baa47c9b20a555b8620d04a094f104.rbcpack","bytes":85824,"mime":"image/png"},"tiles/D2/RMAC/Fort Lewis.png":{"path":"packs/ac75ca28d7d4912ca35998b525cf814ff06ac4c2381448613f3103be09424413.rbcpack","bytes":89661,"mime":"image/png"},"tiles/D2/RMAC/New Mexico Highlands.png":{"path":"packs/4533fb01dd80fb15249130ede07e2cff3a0be950b2f18779f7f2539a019fbc55.rbcpack","bytes":76540,"mime":"image/png"},"tiles/D2/RMAC/South Dakota Mines.png":{"path":"packs/5d35c870dedde134ed284224c88d681b042eaa1c2124da41c52b565f1627ea03.rbcpack","bytes":87871,"mime":"image/png"},"tiles/D2/RMAC/Western Colorado.png":{"path":"packs/3a4a8054bb0566b8b4f4f51997e0a002bb70b1e477a389096238593d9adcc308.rbcpack","bytes":88086,"mime":"image/png"},"tiles/D2/SAC/Anderson (SC).png":{"path":"packs/626b9222a3553fe01264563d0e12ebd715f4bcbc4bf60858310fe29170ac65a2.rbcpack","bytes":96040,"mime":"image/png"},"tiles/D2/SAC/Carson-Newman.png":{"path":"packs/6177f8871e5082609ab27b8b0de164cdb23a2cebce8c1015f33054ef135d3c10.rbcpack","bytes":83426,"mime":"image/png"},"tiles/D2/SAC/Catawba.png":{"path":"packs/9a0995ce806a321f24a5de1407ea528d1db1789e39a169a854f788c5f59281ce.rbcpack","bytes":87945,"mime":"image/png"},"tiles/D2/SAC/Emory & Henry.png":{"path":"packs/909f18836445458dd32e44cdd0934aa21581f549dd40a7de4c1f984a269753c1.rbcpack","bytes":94405,"mime":"image/png"},"tiles/D2/SAC/Lenoir-Rhyne.png":{"path":"packs/85ca96eb18b972be15d494ccc60fda9e8796a4c7b23e57a0858a38aec67e56fc.rbcpack","bytes":87092,"mime":"image/png"},"tiles/D2/SAC/Mars Hill.png":{"path":"packs/b21b80056878b340ab056172f9d5a3bfc37c0c6b1b998cb7bea8775f7b2735e3.rbcpack","bytes":97772,"mime":"image/png"},"tiles/D2/SAC/Newberry.png":{"path":"packs/1d3b5777f388aee8620bf78d249dcee962ddeb62068f16e07c2a935fd7d452c3.rbcpack","bytes":87081,"mime":"image/png"},"tiles/D2/SAC/Tusculum.png":{"path":"packs/b237b2b4676e8e85b28211b9b5543dba1fc0a6836b8551cd610ea2bfbe5a0d7a.rbcpack","bytes":92951,"mime":"image/png"},"tiles/D2/SAC/UVA Wise.png":{"path":"packs/7f651ac38eb6a7d710884090254e2c782b9a3843b03188a7d3232068fefcc36e.rbcpack","bytes":86926,"mime":"image/png"},"tiles/D2/SAC/Wingate.png":{"path":"packs/7f6580c1623b2544ae553fd38a3964e3418500ce4b62ba18e208a1595d5ecfaf.rbcpack","bytes":89725,"mime":"image/png"},"tiles/D2/SIAC/Albany State.png":{"path":"packs/6f354b92d6bb9e898b1389f763793f60ea9b8fe2dfa366a13dbb2ef758b2ad5d.rbcpack","bytes":96744,"mime":"image/png"},"tiles/D2/SIAC/Allen.png":{"path":"packs/12e758142dcfded276943ab9f83e5f0a75804ceb08350a6d2f0d33e75bd0aefc.rbcpack","bytes":101314,"mime":"image/png"},"tiles/D2/SIAC/Benedict.png":{"path":"packs/f6862530653d53d35eb9f41e778fdd6b14e18bfaca0fd9cef9b0a08c8c980b2f.rbcpack","bytes":98627,"mime":"image/png"},"tiles/D2/SIAC/Central State.png":{"path":"packs/fed306e2bd91e193a254e5ad900e66cc9482bc9728d16f82705073f796401dd9.rbcpack","bytes":92455,"mime":"image/png"},"tiles/D2/SIAC/Clark Atlanta.png":{"path":"packs/0e47a40f35282dea4c7414e28cf8b92305cd01030d44cb6160ddb1ba19e56917.rbcpack","bytes":102238,"mime":"image/png"},"tiles/D2/SIAC/Edward Waters.png":{"path":"packs/27d086d3335be897ea802bba03e29386b9a4d26d764bc6561840caeba3fb7f16.rbcpack","bytes":105682,"mime":"image/png"},"tiles/D2/SIAC/Fort Valley State.png":{"path":"packs/f5374d2a199d8e335121f81b097640190dc34ae8583daf5ef245c2aa468b3243.rbcpack","bytes":94411,"mime":"image/png"},"tiles/D2/SIAC/Kentucky State.png":{"path":"packs/0cc2a4504e311ebc313e99df67457f127d34ca608eb7f88b0df9658e0bd6ce14.rbcpack","bytes":94202,"mime":"image/png"},"tiles/D2/SIAC/Lane.png":{"path":"packs/8b736643facdf245d6ed67647df9c133f0b693ad1fa9430418e47d9d0ac8286a.rbcpack","bytes":101550,"mime":"image/png"},"tiles/D2/SIAC/Miles.png":{"path":"packs/5cd1fd58c1b08b1f66e06c78e88fc3d4b47ca3444f62dacf5600b025d6330213.rbcpack","bytes":100688,"mime":"image/png"},"tiles/D2/SIAC/Morehouse.png":{"path":"packs/770b0711c6344ea88b5d3eef52ca0eec85bf02671d92de56090028016dd91f83.rbcpack","bytes":96656,"mime":"image/png"},"tiles/D2/SIAC/Savannah State.png":{"path":"packs/65e6293040fe6716148fd3a120dadc24aa6b3e63f302ec5f1eba2abce1130212.rbcpack","bytes":95702,"mime":"image/png"},"tiles/D2/SIAC/Tuskegee.png":{"path":"packs/f526ff0fc6aa9ec67f26ed3acbcc4df89d6f1dcfe9822eeb89b4af4fcad24d8d.rbcpack","bytes":99863,"mime":"image/png"},"tiles/FBS/AAC/Army.png":{"path":"packs/79c3d106a41e02ff8f85c12ddb2bb41766ebf3f172fcd89e84fb8b3efb80d9d5.rbcpack","bytes":68081,"mime":"image/png"},"tiles/FBS/AAC/Charlotte.png":{"path":"packs/64c60e075bd49be63d6b5d9b8e126de16dac62cc82635e4e058f256e0c0750dd.rbcpack","bytes":59482,"mime":"image/png"},"tiles/FBS/AAC/East Carolina.png":{"path":"packs/7e437c76b13a88949fd756f0825a8df7a9aed205a1eb2113afc12b990117cf46.rbcpack","bytes":63919,"mime":"image/png"},"tiles/FBS/AAC/Florida Atlantic.png":{"path":"packs/bb2331344fe9249e30edcbfbfca61d269a6de440ebe473d3a2b1132f187e2a6c.rbcpack","bytes":64857,"mime":"image/png"},"tiles/FBS/AAC/Memphis.png":{"path":"packs/8375e7bc26bbac0e6dbeec2736d1148d578f99ace061954610f3d4e7fff2327f.rbcpack","bytes":61285,"mime":"image/png"},"tiles/FBS/AAC/Navy.png":{"path":"packs/be261e5f2d6078f8bb48a7ad07cc0151221a3d14dc9587424c0643e29901d1f2.rbcpack","bytes":65176,"mime":"image/png"},"tiles/FBS/AAC/North Texas.png":{"path":"packs/8e684c3ca20e481690cfb7e351c5b69f0c85dc0ef12e7af3ce842364679e6f21.rbcpack","bytes":61137,"mime":"image/png"},"tiles/FBS/AAC/Rice.png":{"path":"packs/e67641d9e2b9d856ee9190b1c316296ea2efc4a35b43f2fb631f6f5efc5f89f6.rbcpack","bytes":59528,"mime":"image/png"},"tiles/FBS/AAC/South Florida.png":{"path":"packs/6aa6396025048b95543da7a281b90c4ad77f238345bd11370d2df7c5e956c282.rbcpack","bytes":58927,"mime":"image/png"},"tiles/FBS/AAC/Temple.png":{"path":"packs/97c55425da6b733866f79f0c430a4cea2d6910f187fece8b7aea833a47318156.rbcpack","bytes":54085,"mime":"image/png"},"tiles/FBS/AAC/Tulane.png":{"path":"packs/fc3b55cdc416e442ecaf4d6ce49a3224b1cc87ab91ba986bcd371560dce8a3d0.rbcpack","bytes":63452,"mime":"image/png"},"tiles/FBS/AAC/Tulsa.png":{"path":"packs/8ee6a5c4f56645b931dc015f43eeeb37c3d8c5795c016355774489e36326307a.rbcpack","bytes":66123,"mime":"image/png"},"tiles/FBS/AAC/UAB.png":{"path":"packs/494ca8b30ceb96f8afb89fd4be28e882a324bd9cfc23802e2b085961a59498c4.rbcpack","bytes":59077,"mime":"image/png"},"tiles/FBS/AAC/UTSA.png":{"path":"packs/4d640e65cce84300732f1804cf847a8c1e9825f0f1ddfddb5fb0881a2409a7ad.rbcpack","bytes":62234,"mime":"image/png"},"tiles/FBS/ACC/Boston College.png":{"path":"packs/f068fc671746b7f2484dc1b6c9b6e7d95e36851ba69d1718117fdbd1d51e871a.rbcpack","bytes":65996,"mime":"image/png"},"tiles/FBS/ACC/California.png":{"path":"packs/1aa1cf41c767a83888394fabb05624c3181e183b568b6f6d728c46cb22cb5336.rbcpack","bytes":49695,"mime":"image/png"},"tiles/FBS/ACC/Clemson.png":{"path":"packs/8f754290dcb786b125334048e4de9f1f575f05e2a576fd9e71adb017bf06402d.rbcpack","bytes":54911,"mime":"image/png"},"tiles/FBS/ACC/Duke.png":{"path":"packs/d90d334f21f6fcc4f17a4c5df6a37f66823876908b0e8dbabf4012c3aa177128.rbcpack","bytes":59833,"mime":"image/png"},"tiles/FBS/ACC/Florida State.png":{"path":"packs/29cf5917f1c29ed42f60c276c10604947b369b08da98a29cc9dbe209519edd47.rbcpack","bytes":55837,"mime":"image/png"},"tiles/FBS/ACC/Georgia Tech.png":{"path":"packs/368f9cbf968a11d35398975af5ae9af4627d4bddf31b288c9f1a2ef24b2b07bd.rbcpack","bytes":54973,"mime":"image/png"},"tiles/FBS/ACC/Louisville.png":{"path":"packs/a96ed3bead847401e44b3a7ef2fa89c9bb900699fb0a845dab73850c900ec0f2.rbcpack","bytes":58890,"mime":"image/png"},"tiles/FBS/ACC/Miami.png":{"path":"packs/58f7af2c4c9899b0010cfb58ca7d26b552e09fe32817e351e9cc6ba5eadb5e39.rbcpack","bytes":59792,"mime":"image/png"},"tiles/FBS/ACC/NC State.png":{"path":"packs/63a8cf9b61ce5a7c00152c7d3f5e49fb9ba7e657ffc6a2b9dbe0ad2d0b198611.rbcpack","bytes":51593,"mime":"image/png"},"tiles/FBS/ACC/North Carolina.png":{"path":"packs/f7c8b02e9c1c0ad25a71464fdf57a7b8de307434f8894a2815a4c75d97a9eeb4.rbcpack","bytes":61253,"mime":"image/png"},"tiles/FBS/ACC/Pitt.png":{"path":"packs/153c58650c469eb1c0a110ce3bfa3a294a1c9df68f8296c707b5b8bc9cf0f091.rbcpack","bytes":48471,"mime":"image/png"},"tiles/FBS/ACC/SMU.png":{"path":"packs/9cdf0bf16838844a6a1d951395a9be30379aab8b13dc2d57eb5950e4098162cc.rbcpack","bytes":58013,"mime":"image/png"},"tiles/FBS/ACC/Stanford.png":{"path":"packs/6263dbe509a41b9774146affae7d363bd9ab956303e90564836c3876ebaf22f1.rbcpack","bytes":47534,"mime":"image/png"},"tiles/FBS/ACC/Syracuse.png":{"path":"packs/cb727288833cb5a30309ae9375c9105eec94109db91547214e87b2a3f96c9214.rbcpack","bytes":62155,"mime":"image/png"},"tiles/FBS/ACC/Virginia Tech.png":{"path":"packs/3105a0ff3139177f194136ad078c53a5e60ed4964ab159415599b86762ff60f7.rbcpack","bytes":62712,"mime":"image/png"},"tiles/FBS/ACC/Virginia.png":{"path":"packs/c34cd315d944c7c75a24a75fd996be0cbdfc3e1bc3dab360194a90c4d7551959.rbcpack","bytes":54895,"mime":"image/png"},"tiles/FBS/ACC/Wake Forest.png":{"path":"packs/97528e404ce90e6e4556e4cfbe332801bc5f7d5a1942cd36a2bd958c000470fd.rbcpack","bytes":45416,"mime":"image/png"},"tiles/FBS/B12/Arizona State.png":{"path":"packs/9c7f22bbd1a8dfbeda2c08aff9bed1ded28ca4190989e1bb7d9202de2045954f.rbcpack","bytes":63611,"mime":"image/png"},"tiles/FBS/B12/Arizona.png":{"path":"packs/7c82dac9b644df7f6d44f09f850d7ab643f0f037a52fb1f985a0d7763d0e4e99.rbcpack","bytes":65766,"mime":"image/png"},"tiles/FBS/B12/BYU.png":{"path":"packs/42cce3f77bc5615870d23c9d78b0c729e167b6943205bb63764e547c5c9a4c6b.rbcpack","bytes":52597,"mime":"image/png"},"tiles/FBS/B12/Baylor.png":{"path":"packs/096d7e6f4b1c73f523f2698cb5c0d0ff5ceb422e5928107dcefc78728329dd40.rbcpack","bytes":159295,"mime":"image/png"},"tiles/FBS/B12/Cincinnati.png":{"path":"packs/b7c2a8079fef9a32b8dc46d751a9733cec63601305e0e678c0517e6451e3c1da.rbcpack","bytes":61202,"mime":"image/png"},"tiles/FBS/B12/Colorado.png":{"path":"packs/924cc6bf6e086125e1a818ad9f0a3d439c61b8db54e4364ac7c7addaab7cbd7a.rbcpack","bytes":248291,"mime":"image/png"},"tiles/FBS/B12/Houston.png":{"path":"packs/c20d06291b0c3ad1e294952379cc2b02ba9238128f0cb99cb09b3780411ee2ce.rbcpack","bytes":53191,"mime":"image/png"},"tiles/FBS/B12/Iowa State.png":{"path":"packs/361bac2ab43a212e000fa4b1fb6b56686e2096fe7c6dc5f998c374bcbe682659.rbcpack","bytes":53331,"mime":"image/png"},"tiles/FBS/B12/Kansas State.png":{"path":"packs/3b89b62d8c1369989729573c3fcf7240e53cd822267864ce215440b6e3c5e034.rbcpack","bytes":151689,"mime":"image/png"},"tiles/FBS/B12/Kansas.png":{"path":"packs/3bc64a6565eded43cd47b2fd563d08301593d05864418d4db3556d129116e66b.rbcpack","bytes":78059,"mime":"image/png"},"tiles/FBS/B12/Oklahoma State.png":{"path":"packs/65ab2a69553325875bd557ba3eebaa7d21e59f30b1a8eca0227443b5d33dcc37.rbcpack","bytes":32917,"mime":"image/png"},"tiles/FBS/B12/TCU.png":{"path":"packs/3ca981b9b9c0000fac65801f66011bf6defec4ebeaa12ba5518d5c5ccc98e187.rbcpack","bytes":267722,"mime":"image/png"},"tiles/FBS/B12/Texas Tech.png":{"path":"packs/9cdc69b1845159d505bb37741af1415008359ad25fbe74353820944d5127c692.rbcpack","bytes":54056,"mime":"image/png"},"tiles/FBS/B12/UCF.png":{"path":"packs/577c504af3e9b875026606aeb01d73a7dd7f7abd31c7f2e9a215275e08f0c855.rbcpack","bytes":59148,"mime":"image/png"},"tiles/FBS/B12/Utah.png":{"path":"packs/19abfc30137d452c7843693b957cdc6c4a541fa224b1328bbfd1cb930c1ca20b.rbcpack","bytes":51760,"mime":"image/png"},"tiles/FBS/B12/West Virginia.png":{"path":"packs/f10f3ec1084b8f8d4667b53eac1a3add880304f87451e2c9ab1206d5fd2af244.rbcpack","bytes":47815,"mime":"image/png"},"tiles/FBS/B1G/Illinois.png":{"path":"packs/148956b0bfc876f030b056429c713db49202ede6fc57a1f045de50536676b233.rbcpack","bytes":73965,"mime":"image/png"},"tiles/FBS/B1G/Indiana.png":{"path":"packs/4ab986e1dbcf4e74d3e6d74fa3ee1fd8313ac42cec2fc73e6e6d698bf01d2967.rbcpack","bytes":57775,"mime":"image/png"},"tiles/FBS/B1G/Iowa.png":{"path":"packs/0a8a3c83b176050e489383b180bb16b05fdcf2c720888cbf3b107eab103abaa6.rbcpack","bytes":65266,"mime":"image/png"},"tiles/FBS/B1G/Maryland.png":{"path":"packs/9ff09b1aa82de659742484334db7677b7e2aed0edb3bf6001b4855e10a2e9c60.rbcpack","bytes":71207,"mime":"image/png"},"tiles/FBS/B1G/Michigan St.png":{"path":"packs/e0c23ff7acfb505760842648f441cead3e60086235218e31e568d7c3df8cfcf6.rbcpack","bytes":69301,"mime":"image/png"},"tiles/FBS/B1G/Michigan.png":{"path":"packs/27838c5045f66ab72fce5def162b2535f11261843de893f1dd01ba0031b13e9c.rbcpack","bytes":76734,"mime":"image/png"},"tiles/FBS/B1G/Minnesota.png":{"path":"packs/89a5c84b2f75d0d4f6a17ac94afc20f8596285c3e6d3492e4124075a476ff2f4.rbcpack","bytes":61575,"mime":"image/png"},"tiles/FBS/B1G/Nebraska.png":{"path":"packs/da963b84ea6d7d36ea01e2c9c0c404e3f728302b6d022747131f05498fbcbe59.rbcpack","bytes":237654,"mime":"image/png"},"tiles/FBS/B1G/Northwestern.png":{"path":"packs/e18a6494c9c7e1b14be4773b62ede79c834f00ed59212405b2127b5f2b9c7245.rbcpack","bytes":66491,"mime":"image/png"},"tiles/FBS/B1G/Ohio State.png":{"path":"packs/d62aee70b8ba0895bfb0b207c2f52207cb3f6af309de43db1f44ceaf5d69653f.rbcpack","bytes":69421,"mime":"image/png"},"tiles/FBS/B1G/Oregon.png":{"path":"packs/ce9b0b2a68e1a01b5dff4189e804411c0f1b6e4e5d72ce805fdf8a2c1c7e5c47.rbcpack","bytes":70938,"mime":"image/png"},"tiles/FBS/B1G/Penn State.png":{"path":"packs/a9ede7640e1a4d96f4d0f2738b9a38d36a4673e676c57a1d55cf680a27fee7a6.rbcpack","bytes":52467,"mime":"image/png"},"tiles/FBS/B1G/Purdue.png":{"path":"packs/ade1a5ef8dcfb56f4367f48b3bad267fdf0c747d5439f9459ac25039f2548faa.rbcpack","bytes":65390,"mime":"image/png"},"tiles/FBS/B1G/Rutgers.png":{"path":"packs/dbe0f93bbef2eb6e892cb356a75f21ff8bae192a86784a7acaa16cb1bf37837f.rbcpack","bytes":64611,"mime":"image/png"},"tiles/FBS/B1G/UCLA.png":{"path":"packs/09eeb799eb448e259492ce9eb121d734fde3d76adda4e3b65abc79347e72994a.rbcpack","bytes":59394,"mime":"image/png"},"tiles/FBS/B1G/USC.png":{"path":"packs/a60118501824230f3b3b401074fa4bc5f262a5d628c4b31fef5eef0d3dc52c1e.rbcpack","bytes":54483,"mime":"image/png"},"tiles/FBS/B1G/Washington.png":{"path":"packs/f685b8e5e11e977256b2cb69400adfe72955cde71a17697f5495014382acffb4.rbcpack","bytes":46736,"mime":"image/png"},"tiles/FBS/B1G/Wisconsin.png":{"path":"packs/b913d87258bdedba6467341b45c2e763eadb25739e815ecc201edeb60c649b2f.rbcpack","bytes":46390,"mime":"image/png"},"tiles/FBS/CUSA/Delaware.png":{"path":"packs/244cc69b036555e29b247db74b8c04cbd5a041716df7c44a04d509dba6a0812a.rbcpack","bytes":51760,"mime":"image/png"},"tiles/FBS/CUSA/FIU.png":{"path":"packs/f6355a83c167d2e0a2065d3a52a7e92837fa238d2b059f97711cb19349a09e36.rbcpack","bytes":46295,"mime":"image/png"},"tiles/FBS/CUSA/Jacksonville State.png":{"path":"packs/3b3dfadd73b7e0bb491615102f54b82030bf132fca34c7f591de33fdb4471ea9.rbcpack","bytes":64245,"mime":"image/png"},"tiles/FBS/CUSA/Kennesaw State.png":{"path":"packs/1baf12512bb6ad2a42ad4379b69b9b57db5bb918cf162b6fbd452f227f433e11.rbcpack","bytes":50463,"mime":"image/png"},"tiles/FBS/CUSA/Liberty.png":{"path":"packs/c32dad2e2649786fd5e57d4ce0c2ccc7a932703f3b4db05838f0e984e02c2f3a.rbcpack","bytes":52805,"mime":"image/png"},"tiles/FBS/CUSA/Middle Tennessee.png":{"path":"packs/f5fa27698122252d3b597f4402ba7d8df1f05d34c0b3e1efe70b125cefa4c472.rbcpack","bytes":57624,"mime":"image/png"},"tiles/FBS/CUSA/Missouri State.png":{"path":"packs/4fdb2d3dc4d4a15ebd57d75900628ba1bf06e53e1f348c0f21b69d486d6f37d3.rbcpack","bytes":45754,"mime":"image/png"},"tiles/FBS/CUSA/New Mexico State.png":{"path":"packs/4095aad2ceb159ddff9cc1fe34ab2189eb64af114f7da6ca9d7ec9ec9cda1cd3.rbcpack","bytes":48719,"mime":"image/png"},"tiles/FBS/CUSA/Sam Houston.png":{"path":"packs/589a4803705bcd7e1fe6dfe36c4ad4a7619f625bcede1ca948f574950494a2a7.rbcpack","bytes":59723,"mime":"image/png"},"tiles/FBS/CUSA/Western Kentucky.png":{"path":"packs/0cf82b07f98918e2596d469875612599eddf288b55c0899ea69b1c4b06c8bf98.rbcpack","bytes":78674,"mime":"image/png"},"tiles/FBS/IND/Notre Dame.png":{"path":"packs/ba2ec2a88a9d78fbf97871e203ed872ebe83cdb4bac54258f1633087006b7eeb.rbcpack","bytes":50409,"mime":"image/png"},"tiles/FBS/IND/UConn.png":{"path":"packs/f6a8c647c6bedb81144ecf26d5e43a905b7cb87ce819bb4070ec640ceab41050.rbcpack","bytes":61102,"mime":"image/png"},"tiles/FBS/MAC/Akron.png":{"path":"packs/08a7a3ded2be25442db6ff2265253df4b21c736e865ed0d1ce5e54ecba397601.rbcpack","bytes":60620,"mime":"image/png"},"tiles/FBS/MAC/Ball State.png":{"path":"packs/25ae52e756376e927c8689f7b97f381b341efd478ea2df87d4191b0faf579599.rbcpack","bytes":66672,"mime":"image/png"},"tiles/FBS/MAC/Bowling Green.png":{"path":"packs/5222e72d54c565032589c52c694609741642cd8c64a2c320d469216ea21a4188.rbcpack","bytes":60181,"mime":"image/png"},"tiles/FBS/MAC/Buffalo.png":{"path":"packs/c3cfcaa4e6a549fa73a03eb605f89ee5c00914818bbf4a4906f0e9be8cdce4b3.rbcpack","bytes":75843,"mime":"image/png"},"tiles/FBS/MAC/Central Michigan.png":{"path":"packs/3668a5df86d43d97ef8dd2d61e946c2686190d3ec85a1e12a1f027fb857d2efe.rbcpack","bytes":70805,"mime":"image/png"},"tiles/FBS/MAC/Eastern Michigan.png":{"path":"packs/379f812a1dbf399c3207ee8de3c92c593b6eaa86120f5912f98b00e46d52e487.rbcpack","bytes":61176,"mime":"image/png"},"tiles/FBS/MAC/Kent State.png":{"path":"packs/143dc97c8057d8bc6875d209239b423f671c9c109abef812df349faab55e282e.rbcpack","bytes":113942,"mime":"image/png"},"tiles/FBS/MAC/Miami (OH).png":{"path":"packs/f0b4f789b0b57898657a868ff87b5222ac7a467d457d6e1d594a46dfb061c26e.rbcpack","bytes":63354,"mime":"image/png"},"tiles/FBS/MAC/Ohio.png":{"path":"packs/7fecb9a3b668b15fad6564168c0b4d778a8e990c8d87e489791524f9c30e7def.rbcpack","bytes":63436,"mime":"image/png"},"tiles/FBS/MAC/Sacramento State.png":{"path":"packs/23fd1845ae6d71f054edd52a7d41036a6b6448de09369a82c2afca7e607ac443.rbcpack","bytes":54413,"mime":"image/png"},"tiles/FBS/MAC/Toledo.png":{"path":"packs/4552b44bb98f3e727cf5401b65c7977b74efe247e2c8bbb391cecaf3bb079e62.rbcpack","bytes":29628,"mime":"image/png"},"tiles/FBS/MAC/UMass.png":{"path":"packs/feb4e2cb1378e979eae829c722e8331c5ab0d0b6beabe11bc8f00859569dcfd7.rbcpack","bytes":63815,"mime":"image/png"},"tiles/FBS/MAC/Western Michigan.png":{"path":"packs/9f912825b4982651434166fc033320386cbe2d13dbdc3132f4888549fbee9b37.rbcpack","bytes":64428,"mime":"image/png"},"tiles/FBS/MWC/Air Force.png":{"path":"packs/a6bd3c072e5193a2c323df256c3ddab789c13b8ec1fd84181cadff54593458a6.rbcpack","bytes":56832,"mime":"image/png"},"tiles/FBS/MWC/Hawaii.png":{"path":"packs/5e6e356c5d479f50ac7d749460de58e7a63915ff35a1582be5e696773695c608.rbcpack","bytes":54327,"mime":"image/png"},"tiles/FBS/MWC/Nevada.png":{"path":"packs/5434757cf52f1a6d8e2173dbeec0f468c4933f93417fac2b37a2d85358855b8f.rbcpack","bytes":54797,"mime":"image/png"},"tiles/FBS/MWC/New Mexico.png":{"path":"packs/ff419ed8458e0945d17e0983ef8d0a4a5eea87f4cb5d2ca757c1356ebf56d7c8.rbcpack","bytes":53356,"mime":"image/png"},"tiles/FBS/MWC/North Dakota State.png":{"path":"packs/60d131001c3955b0dcb269aee138b35a314173cf44263f16f3dd9cf5eb36cb83.rbcpack","bytes":52241,"mime":"image/png"},"tiles/FBS/MWC/Northern Illinois.png":{"path":"packs/92586e69b5f0985e884f6ec4074faf18a3f4c8b38bded14151d5d17491aa5bcb.rbcpack","bytes":52373,"mime":"image/png"},"tiles/FBS/MWC/San Jose State.png":{"path":"packs/af4551b173500c9e1740cc4f97f4f4d26cdf00ca09e131a0672939ba6520ee21.rbcpack","bytes":56379,"mime":"image/png"},"tiles/FBS/MWC/UNLV.png":{"path":"packs/a3989014eb8c6bd65cb2e53a410a2b52deb6315e22bef203cd0390909d5246fb.rbcpack","bytes":47903,"mime":"image/png"},"tiles/FBS/MWC/UTEP.png":{"path":"packs/4d5982dc04ea853109e217c811b4488e3ded07e7c4aa8fd9f2da3b0ed3e012f9.rbcpack","bytes":60294,"mime":"image/png"},"tiles/FBS/MWC/Wyoming.png":{"path":"packs/7ce112e19f24c0b836054f1821123a3bb998e4d8a47f3bbbbfda8a9fe2256a8e.rbcpack","bytes":55010,"mime":"image/png"},"tiles/FBS/P12/Boise State.png":{"path":"packs/59b28bd6787d21c354fb807690dfd8f158a5073b21bf27c0cf883bf44384e6f5.rbcpack","bytes":59549,"mime":"image/png"},"tiles/FBS/P12/Colorado State.png":{"path":"packs/58c8b241616730d98c78260fb778233dfc60dbd74cc459987666ed51a20c46e7.rbcpack","bytes":57453,"mime":"image/png"},"tiles/FBS/P12/Fresno State.png":{"path":"packs/4325984c410894087e2f8668938c827e366dced4b4a83783b2d0284093caaa04.rbcpack","bytes":60670,"mime":"image/png"},"tiles/FBS/P12/Oregon State.png":{"path":"packs/6096c231d215ba111051d625e80cf5c2f58dd0453c85779664c29b04c8da7d6b.rbcpack","bytes":204195,"mime":"image/png"},"tiles/FBS/P12/San Diego State.png":{"path":"packs/772341b7e23237e6912f423cdcfb7175da28df9473694adcd01f88523c848d25.rbcpack","bytes":113220,"mime":"image/png"},"tiles/FBS/P12/Texas State.png":{"path":"packs/37b0d8970406d5a6b8bfd95ad5bccdfce76f82a35f39179a3b599991e4e57034.rbcpack","bytes":53724,"mime":"image/png"},"tiles/FBS/P12/Utah State.png":{"path":"packs/dedbb968408c3b5243af60558603c926599ad6aa65758d8c6d6b9dc726c83e81.rbcpack","bytes":65214,"mime":"image/png"},"tiles/FBS/P12/Washington State.png":{"path":"packs/26f23ed5af2c7e6466136e8b7f74bb488bf2d61f625a9bb1df9a272517e9e0d2.rbcpack","bytes":63948,"mime":"image/png"},"tiles/FBS/SBC/App State.png":{"path":"packs/2594587aad6f1cac712dcc0fc24d4eac117e90c4aca6583f63c5bec64f210624.rbcpack","bytes":54964,"mime":"image/png"},"tiles/FBS/SBC/Arkansas State.png":{"path":"packs/1a4506ab9569d31b340750546da539e59cd6212f95401a9ff076dd69909ba59b.rbcpack","bytes":61277,"mime":"image/png"},"tiles/FBS/SBC/Coastal Carolina.png":{"path":"packs/fe1172135a4656b80b8d3972ac03a93abe5edfe9dc159d3e29a529f33685e7eb.rbcpack","bytes":51434,"mime":"image/png"},"tiles/FBS/SBC/Georgia Southern.png":{"path":"packs/dee1564860d4f7dc2b781f96bba0272bbcc090ba0a28b5b4dc61306d40c54537.rbcpack","bytes":41414,"mime":"image/png"},"tiles/FBS/SBC/Georgia State.png":{"path":"packs/4a5891a3504356d4183f81b5e59ff2c1dba33223f1efe14fb64f49e7617b3735.rbcpack","bytes":54366,"mime":"image/png"},"tiles/FBS/SBC/James Madison.png":{"path":"packs/0170a5cd421056e9e02247cc639a0bbaf46d04bb866748706ae7c6655fecd82d.rbcpack","bytes":55270,"mime":"image/png"},"tiles/FBS/SBC/Louisiana Tech.png":{"path":"packs/8021985fc9565f859a6f24f6e0fa4b089af5bef325bc106f790565513e02480d.rbcpack","bytes":64507,"mime":"image/png"},"tiles/FBS/SBC/Louisiana.png":{"path":"packs/8957b98cb4efeb52196bb4b7e0dcb5c7c5b5a3bd0b65fa2b95dcdeaee1c5c2c5.rbcpack","bytes":81908,"mime":"image/png"},"tiles/FBS/SBC/Marshall.png":{"path":"packs/0e0e6166a9e8540f75c696fa759d52e15f5712d85227e5d02b95672107c337a6.rbcpack","bytes":63260,"mime":"image/png"},"tiles/FBS/SBC/Old Dominion.png":{"path":"packs/583185fe90591cdbb2570bdda0948f268b41b16b9e5e08a16a73112455388af6.rbcpack","bytes":61932,"mime":"image/png"},"tiles/FBS/SBC/South Alabama.png":{"path":"packs/caefb2e8b101a46cab53736f480019faec56e96aaa3c34989b9d3fcf5989b232.rbcpack","bytes":63790,"mime":"image/png"},"tiles/FBS/SBC/Southern Miss.png":{"path":"packs/6f9b262c97a900d4badf0232bfc30cc741c6e7eac046c497048bc2cb1291fdf6.rbcpack","bytes":62113,"mime":"image/png"},"tiles/FBS/SBC/Troy.png":{"path":"packs/a55221031fa6d80c3ade6df4f14eddf49eb6444030607b7e218025d65a199b68.rbcpack","bytes":57397,"mime":"image/png"},"tiles/FBS/SBC/UL Monroe.png":{"path":"packs/98f543e96e77111016caa7fcc24f145456402b14d716457be1fba6f23c58d7d0.rbcpack","bytes":62309,"mime":"image/png"},"tiles/FBS/SEC/Alabama.png":{"path":"packs/fb0ae45f87cab168588c9d5e74ffb215a4ba4004104b545cfb6d19d29ef5a735.rbcpack","bytes":57938,"mime":"image/png"},"tiles/FBS/SEC/Arkansas.png":{"path":"packs/06dc8d29c49f85210b2895b0f82ffb96d35d0fc8dea9797a758eb90e6ac4610f.rbcpack","bytes":63739,"mime":"image/png"},"tiles/FBS/SEC/Auburn.png":{"path":"packs/8b312d95a573c499385aacec65a812f13b94afe8a97d2a70d4d425a736ab594b.rbcpack","bytes":71834,"mime":"image/png"},"tiles/FBS/SEC/Florida.png":{"path":"packs/9f805ec985fbd7f7c7e84c9655a5eefab210994f7417173cb6c8543be8f54a46.rbcpack","bytes":63175,"mime":"image/png"},"tiles/FBS/SEC/Georgia.png":{"path":"packs/239413a0f1f029f9916d7d6694cd8569a32d763562f7c016995f2d000a7b7967.rbcpack","bytes":55422,"mime":"image/png"},"tiles/FBS/SEC/Kentucky.png":{"path":"packs/5f4a7ff0ac27b69d43e86eb302820142fd982cc326849c6bc976b89571a92d8c.rbcpack","bytes":61602,"mime":"image/png"},"tiles/FBS/SEC/LSU.png":{"path":"packs/99a1d2e5eb1906eba908389ac036406c7f773c31b176d8ba5e9ab24d454fc96f.rbcpack","bytes":65714,"mime":"image/png"},"tiles/FBS/SEC/Mississippi State.png":{"path":"packs/31b43899ecd280c25cd491e5e617beaa7ea6a534ee966cef502dc41e0e3eb6d0.rbcpack","bytes":60945,"mime":"image/png"},"tiles/FBS/SEC/Missouri.png":{"path":"packs/87f2a9eca6460145308de8c7207a90f7d3c5e6f610c34ae5b945b57ecbac0e43.rbcpack","bytes":61435,"mime":"image/png"},"tiles/FBS/SEC/Oklahoma.png":{"path":"packs/56162f02471a0469b6247b2ebb03de48a0c21a51b59ea241f51aec65ee68bed2.rbcpack","bytes":270357,"mime":"image/png"},"tiles/FBS/SEC/Ole Miss.png":{"path":"packs/1ad2ba367488a6b79c3a77dfcadae3c45321b6aedb09f0ee86bd2bc5a90438ae.rbcpack","bytes":72176,"mime":"image/png"},"tiles/FBS/SEC/South Carolina.png":{"path":"packs/38686b7a128a9153d77844ddb14019697cac3943fd9b567e6f45b13b37f725e7.rbcpack","bytes":62406,"mime":"image/png"},"tiles/FBS/SEC/Tennessee.png":{"path":"packs/989aa6a24c554fddbe8ac1159dad6cacf2b8a5efa979c9f72533c4f33db0f320.rbcpack","bytes":69310,"mime":"image/png"},"tiles/FBS/SEC/Texas A&M.png":{"path":"packs/9a68dca800d5e2339d5be7a7bf94bf07fb2e23596dd61f018bd8408f57fa5433.rbcpack","bytes":71008,"mime":"image/png"},"tiles/FBS/SEC/Texas.png":{"path":"packs/8b84ad5599f05fb0642871b1a236f571a9dfb53c8f3eb0b7cc8fdbf17d4d417e.rbcpack","bytes":41762,"mime":"image/png"},"tiles/FBS/SEC/Vanderbilt.png":{"path":"packs/fa63377e8f1b21d54023cf83a836fed77c22c9ecaaddf2d682a9ae7e890b0b57.rbcpack","bytes":70979,"mime":"image/png"},"tiles/FCS/BSKY/Cal Poly.png":{"path":"packs/f43826fccae070e7e1725fdb4d8d29766c911b8577fc888a3e778c16a2cf1a47.rbcpack","bytes":60611,"mime":"image/png"},"tiles/FCS/BSKY/Eastern Washington.png":{"path":"packs/4d8af02548e85f67c20947d31663c84c80d6319a4e73803d87b9962ad96794c3.rbcpack","bytes":41295,"mime":"image/png"},"tiles/FCS/BSKY/Idaho State.png":{"path":"packs/e6a5736d55d84653b1a42aceb3060fab64ccfd470f38fbfabdacfc6560e95dd7.rbcpack","bytes":60907,"mime":"image/png"},"tiles/FCS/BSKY/Idaho.png":{"path":"packs/287fa6df0ad15d69d4d3257fe908a90d15afde207a1687016e625c76093af7e0.rbcpack","bytes":70830,"mime":"image/png"},"tiles/FCS/BSKY/Montana State.png":{"path":"packs/980848e3316c70e0515579b0f0b2c940118f7100cef4d0e220a9c4b5c6716dba.rbcpack","bytes":68791,"mime":"image/png"},"tiles/FCS/BSKY/Montana.png":{"path":"packs/130645f653edc62bfccd51bd30fbc55a8931bf8474081fb885b8f6e295facfdc.rbcpack","bytes":67128,"mime":"image/png"},"tiles/FCS/BSKY/Northern Arizona.png":{"path":"packs/4425d99117a6ed7372e738b5813fbd52de193fabb57df55efd7f1af79424af8a.rbcpack","bytes":59451,"mime":"image/png"},"tiles/FCS/BSKY/Northern Colorado.png":{"path":"packs/f8d1057dec33a910296e99eb47ca8375e2d859686f0027ee4b15d0ba17f92b43.rbcpack","bytes":58656,"mime":"image/png"},"tiles/FCS/BSKY/Portland State.png":{"path":"packs/112c7d02c0a53eb7b1c01addfdd3110f13002dd7a88e140e1abb9883933bd2c8.rbcpack","bytes":61724,"mime":"image/png"},"tiles/FCS/BSKY/Southern Utah.png":{"path":"packs/53dba66161c35290907e66eac37064c435be369ed86a00256a8d26775c043b00.rbcpack","bytes":59980,"mime":"image/png"},"tiles/FCS/BSKY/UC Davis.png":{"path":"packs/1c6fab3776e059698aeb16de9a38934ec61f0092a2e213f57d6e13be251cf545.rbcpack","bytes":60607,"mime":"image/png"},"tiles/FCS/BSKY/Utah Tech.png":{"path":"packs/76fd710da6009477698fe154e930eb3f8636c9fd816c9dc70739e990d4dd40aa.rbcpack","bytes":58846,"mime":"image/png"},"tiles/FCS/BSKY/Weber State.png":{"path":"packs/68e7be504f597177b8786190a043a8703e0a5ac183dc4018e822c6301e472530.rbcpack","bytes":61522,"mime":"image/png"},"tiles/FCS/BSOV/Charleston Southern.png":{"path":"packs/ad913e0fcbf157bfb7a93d48c3d94ee1185074d25fc78cf4d0263ae3cec7d9be.rbcpack","bytes":60607,"mime":"image/png"},"tiles/FCS/BSOV/Eastern Illinois.png":{"path":"packs/5e23ad6d336488eac54defcec9e69f7772dfa88a49f2e7de676825bc1fcdb48f.rbcpack","bytes":60621,"mime":"image/png"},"tiles/FCS/BSOV/Gardner-Webb.png":{"path":"packs/150ac255ea7264a4e82b3a12abe30e2f6d815d8fe2c50aad5dc7b7fde9c0682b.rbcpack","bytes":65532,"mime":"image/png"},"tiles/FCS/BSOV/Lindenwood.png":{"path":"packs/650d25d841ddb707fec8b5d858dd85b088a809fcccd1d8ed0b9c6e94c36baabb.rbcpack","bytes":61745,"mime":"image/png"},"tiles/FCS/BSOV/Southeast Missouri State.png":{"path":"packs/e82bf6640ee3733a6887409b1bdea78f5a0cecc925d7162854c13c30565e92b8.rbcpack","bytes":63210,"mime":"image/png"},"tiles/FCS/BSOV/Tennessee State.png":{"path":"packs/943cc329a8e50b5278c92166cc74637f8b4384f14c5659344af8d5035abacc5f.rbcpack","bytes":45097,"mime":"image/png"},"tiles/FCS/BSOV/UT Martin.png":{"path":"packs/3170adfdd9cdd0f4561f99d30d78d5714784c1e02425e2930a7765986a02cbda.rbcpack","bytes":60710,"mime":"image/png"},"tiles/FCS/BSOV/Western Illinois.png":{"path":"packs/7f0a0c2435504033f83690cd020e57b165cbfe6592d4ee01cfa77a1c93fd2f85.rbcpack","bytes":61466,"mime":"image/png"},"tiles/FCS/CAA/Albany.png":{"path":"packs/ab4cac50e530c6262e039e07ccabd1fca808b174b2e188c2b2ba543c768875c9.rbcpack","bytes":60355,"mime":"image/png"},"tiles/FCS/CAA/Bryant.png":{"path":"packs/f9290f1dee1680bce1d3fbccfca6652f72e5db4775cbf72f0f8afc3ebdf759f5.rbcpack","bytes":70867,"mime":"image/png"},"tiles/FCS/CAA/Campbell.png":{"path":"packs/af15b8833401bfe9a1f4f02b28b82680cb0085c281807dfbb865dde0e1a4b612.rbcpack","bytes":59674,"mime":"image/png"},"tiles/FCS/CAA/Elon.png":{"path":"packs/5097ae66cc523858e4fa6e38aebd6b7e9201570baf4279f10de59ca325a0f469.rbcpack","bytes":63320,"mime":"image/png"},"tiles/FCS/CAA/Hampton.png":{"path":"packs/bf93b93aec57e0c0299d3739e555da7ba85134f9c04a4cf107b0731c7fe18737.rbcpack","bytes":58921,"mime":"image/png"},"tiles/FCS/CAA/Maine.png":{"path":"packs/cf31968bd5c302e20023deba08295fbd7c5acef8b7c671724a35089172e24a52.rbcpack","bytes":61303,"mime":"image/png"},"tiles/FCS/CAA/Monmouth.png":{"path":"packs/b4d67576b0687efabce62fbfbfe389119b817ae2b402612125c0e5654eef9f7a.rbcpack","bytes":65053,"mime":"image/png"},"tiles/FCS/CAA/New Hampshire.png":{"path":"packs/e3cf1f8767d8899283400ece66aad455057e86debb2b36e70a07844498f46a05.rbcpack","bytes":66258,"mime":"image/png"},"tiles/FCS/CAA/North Carolina A&T.png":{"path":"packs/8ccbf65a0adbb5bd44b4388de4ea51d5cab2826a919ce180bb0cc7dc427ab9ba.rbcpack","bytes":62518,"mime":"image/png"},"tiles/FCS/CAA/Rhode Island.png":{"path":"packs/97247f3f8f2b1ee17a6f35ffacbe6b6efe32a00feb05c82e5a58631da3dcc513.rbcpack","bytes":60702,"mime":"image/png"},"tiles/FCS/CAA/Sacred Heart.png":{"path":"packs/d11c94b7f7319b156874e193868a6d9eb6805fb96bdc412b690db5bb21e50f60.rbcpack","bytes":59669,"mime":"image/png"},"tiles/FCS/CAA/Stony Brook.png":{"path":"packs/b9bfafe3ab68b09b2c387c1b9ea51af88ad8f002cdd1d0f49a060779a43d50a0.rbcpack","bytes":59591,"mime":"image/png"},"tiles/FCS/CAA/Towson.png":{"path":"packs/91bdc8dda9dfcb5496011b1ae132608f1efe67be2bbffc4d1255a8e9b099daa3.rbcpack","bytes":61916,"mime":"image/png"},"tiles/FCS/IND/Chicago.png":{"path":"packs/3e5e51e7424b2514c89aa136b714c907782f5db1a804fccb8b5bbef27f1440eb.rbcpack","bytes":60069,"mime":"image/png"},"tiles/FCS/IND/Merrimack.png":{"path":"packs/f9f1e873ab4ef85ef1bf5fb4508e649641a133a4377e2e93f9353bf1e066359a.rbcpack","bytes":66369,"mime":"image/png"},"tiles/FCS/IVY/Brown.png":{"path":"packs/7da59f81bd08f612f1f5d9d426bda5eccfff185896d462370c9d998e27e58606.rbcpack","bytes":61359,"mime":"image/png"},"tiles/FCS/IVY/Columbia.png":{"path":"packs/f75392d920e5c44a4a6a4c0ddb9a98ad73af5c80a337adad74734d0b4f71d36f.rbcpack","bytes":59602,"mime":"image/png"},"tiles/FCS/IVY/Cornell.png":{"path":"packs/7a318d87028b0a0f538bc2f314db13fb8e0d7f52567007b4712f0aeeaf571ace.rbcpack","bytes":58510,"mime":"image/png"},"tiles/FCS/IVY/Dartmouth.png":{"path":"packs/5cb343c70e28197fb5e9e6e160c2ea7115c0fe6cee3133a7a77c5b9715791e5a.rbcpack","bytes":60504,"mime":"image/png"},"tiles/FCS/IVY/Harvard.png":{"path":"packs/2803d77565b6db835d990158f779f814210fcef232b022b6ddd0811205b094aa.rbcpack","bytes":63085,"mime":"image/png"},"tiles/FCS/IVY/Penn.png":{"path":"packs/823ba762d3ecd554cea70af32512c9b443a2309d264b128fdc0a8db5afb59de4.rbcpack","bytes":58173,"mime":"image/png"},"tiles/FCS/IVY/Princeton.png":{"path":"packs/2d3b90320c877f4f2c29dc82f4bec23f6c920a628ac0d4a89f52955f46d76f46.rbcpack","bytes":81528,"mime":"image/png"},"tiles/FCS/IVY/Yale.png":{"path":"packs/7f75cfb648ba5f6dabfbcf8b939c164a7820342ba657376fa43427e3f90eccbe.rbcpack","bytes":58070,"mime":"image/png"},"tiles/FCS/MEAC/Delaware St.png":{"path":"packs/da3203c69afbca9c48e38dadf95b0afdf39af29bd4c84523b1154406e2406392.rbcpack","bytes":67224,"mime":"image/png"},"tiles/FCS/MEAC/Howard.png":{"path":"packs/cfbd1c7139f1058727bebdb10a0c9d42c12bb22fc5b4679fcfeb8eacd6e9f3cb.rbcpack","bytes":62350,"mime":"image/png"},"tiles/FCS/MEAC/Morgan St.png":{"path":"packs/ef37e1e08a63f5750e9077afc788076b1bcd6a673f5208247076b5de1b8d135c.rbcpack","bytes":60335,"mime":"image/png"},"tiles/FCS/MEAC/NC Central.png":{"path":"packs/5ce1a652dd88fff450855f9a189dabeb982f8d94d4134b7078222fb88f203851.rbcpack","bytes":61422,"mime":"image/png"},"tiles/FCS/MEAC/Norfolk St.png":{"path":"packs/f8cf15e5437a1f2fb64039dc79d88e99f703aed787744d78ee40857d859a369f.rbcpack","bytes":59906,"mime":"image/png"},"tiles/FCS/MEAC/South Carolina State.png":{"path":"packs/42f05f0b8b0d8f156c2cf2369ef8a46d12f2585a2d9f42933fac7bacedb33424.rbcpack","bytes":65701,"mime":"image/png"},"tiles/FCS/MVFC/Illinois St.png":{"path":"packs/60e4395851b158c8ebb502ca2b3857c15483f2acbf3c2fc439616641e055440e.rbcpack","bytes":32671,"mime":"image/png"},"tiles/FCS/MVFC/Indiana St.png":{"path":"packs/016978f7065c173d29d3d38db339191efeba3cd3210e56b75aac624cb13e7f01.rbcpack","bytes":60017,"mime":"image/png"},"tiles/FCS/MVFC/Murray State.png":{"path":"packs/6cea7d4c45604bd1e7164435299e2a0f9fc7b83baa56a5d3af765a297eee3eb4.rbcpack","bytes":81593,"mime":"image/png"},"tiles/FCS/MVFC/North Dakota.png":{"path":"packs/11e56c41b68e383fee5f98238a869c90b5ba9b93b90868d5299692a1c29692a4.rbcpack","bytes":61749,"mime":"image/png"},"tiles/FCS/MVFC/Northern Iowa.png":{"path":"packs/26f2c1cf8faa573b940300d1dd512c669dbbe5054b1743dd129b5483543302be.rbcpack","bytes":71174,"mime":"image/png"},"tiles/FCS/MVFC/South Dakota State.png":{"path":"packs/a465b7cc165d4c50b46dec1b0085c37919817317405db7301700b7eb290a3b1a.rbcpack","bytes":59364,"mime":"image/png"},"tiles/FCS/MVFC/South Dakota.png":{"path":"packs/3c60cbd39375069d47130eb280dbf0012e91885e2833f39c25499580c8d346a2.rbcpack","bytes":58634,"mime":"image/png"},"tiles/FCS/MVFC/Southern Illinois.png":{"path":"packs/b355f416b9bf4cbc45404c0d2bfc59e9a6c4caf6c5013d7b0f5569b44f3eee42.rbcpack","bytes":61581,"mime":"image/png"},"tiles/FCS/MVFC/Youngstown State.png":{"path":"packs/e68b7001a52283b5cdecd0fa0cf8535f9b790ea9a46d626321d0577607e0bb05.rbcpack","bytes":59397,"mime":"image/png"},"tiles/FCS/NEC/Central Connecticut.png":{"path":"packs/feb2f27336d4c07fe2a7130d74b7fd79bccf9048dc30a48ee69cfd37951e2c8f.rbcpack","bytes":59666,"mime":"image/png"},"tiles/FCS/NEC/Duquesne.png":{"path":"packs/134c1f3860aa5ac42c1352f9a360630d00d16f092c64dab9353e35f3008edb04.rbcpack","bytes":64098,"mime":"image/png"},"tiles/FCS/NEC/LIU.png":{"path":"packs/4211689504bb7d59e72f5b1a90e79f1c2b674b1b113b83f094d92fe1f033da2a.rbcpack","bytes":66559,"mime":"image/png"},"tiles/FCS/NEC/Mercyhurst.png":{"path":"packs/672fdfe47c05711d0cd33554fffbc64f8e10fd6beb3e9e116b1aef304bcfc492.rbcpack","bytes":60019,"mime":"image/png"},"tiles/FCS/NEC/New Haven.png":{"path":"packs/68cb1ce924b427c0973f6d2990f626e6e49874974709e2ad716ed2b88e1f60e1.rbcpack","bytes":31249,"mime":"image/png"},"tiles/FCS/NEC/Robert Morris.png":{"path":"packs/1ced26c67ccaa846869ef01cc5d3ab3c1c14e294a2c09d34ca1b465f42f9f8e4.rbcpack","bytes":60649,"mime":"image/png"},"tiles/FCS/NEC/Saint Francis.png":{"path":"packs/86d36991557f878830a376555ae195239afd3511301473cf53530a511b3f4c29.rbcpack","bytes":111984,"mime":"image/png"},"tiles/FCS/NEC/Stonehill.png":{"path":"packs/eeb418d4a15f6e432c7da47e52045b0dcc708380e62f3980cdee1e5cb7a6009a.rbcpack","bytes":59087,"mime":"image/png"},"tiles/FCS/NEC/Wagner.png":{"path":"packs/b6901f48a1870fd340cceb5e6734292d5769fc014f33b3cabf642c23bec48bfa.rbcpack","bytes":62315,"mime":"image/png"},"tiles/FCS/PAT/Bucknell.png":{"path":"packs/8e0701fec1844ea91bfb9233cfe38b1b1c9c99b47f598377fd1a831f155ca6e9.rbcpack","bytes":60979,"mime":"image/png"},"tiles/FCS/PAT/Colgate.png":{"path":"packs/553e95c53497f45b5b6ea89bd816a56d983ab12122ab3a8f0b7aaca8d4e15d80.rbcpack","bytes":152692,"mime":"image/png"},"tiles/FCS/PAT/Fordham.png":{"path":"packs/a8d9aa3537bb4e41561e595016051c5a5e64cbfc4663bfdbb37b413b211d853c.rbcpack","bytes":61593,"mime":"image/png"},"tiles/FCS/PAT/Georgetown.png":{"path":"packs/af00e27c315c3cd03687543b0fa60182f1a790c34070b9e3e155f1f37fcc7332.rbcpack","bytes":64732,"mime":"image/png"},"tiles/FCS/PAT/Holy Cross.png":{"path":"packs/d8d93d637d2bc25c16e5c7d563024a37b2b87ccc31d8f6da619357f55a8a12b8.rbcpack","bytes":63450,"mime":"image/png"},"tiles/FCS/PAT/Lafayette.png":{"path":"packs/e7a7bfd87a8d3f53644f1d04cc64a927a26ca89cad2cef8d864d08a2065bf6df.rbcpack","bytes":61691,"mime":"image/png"},"tiles/FCS/PAT/Lehigh.png":{"path":"packs/f454811d261f548d83938c7be0ad8c41cd9d3f7da20b3bb64d4c80e5745c76b2.rbcpack","bytes":62783,"mime":"image/png"},"tiles/FCS/PAT/Richmond.png":{"path":"packs/bd3e239c6d210b17f7b52e631a48b226946860e256dd7bf2be5375a5a472cf8d.rbcpack","bytes":65618,"mime":"image/png"},"tiles/FCS/PAT/Villanova.png":{"path":"packs/8e3850d286038b6baf30ee0922ced2ea8b9140446ea5dda04019eac879769b74.rbcpack","bytes":64719,"mime":"image/png"},"tiles/FCS/PAT/William & Mary.png":{"path":"packs/66d25214a57720c6db037ce8610ade621804b08f43a9f75fe1ee8ad551617f82.rbcpack","bytes":60196,"mime":"image/png"},"tiles/FCS/PFL/Butler.png":{"path":"packs/e36d42a8d525eb616497e7fe32c4f1e49b6ff8157b60a1ab01164fe5a7fc5ffd.rbcpack","bytes":61678,"mime":"image/png"},"tiles/FCS/PFL/Davidson.png":{"path":"packs/36e91d1a4b607539dd136c877214eea7dba4dbfc59d34ba4092cc98b6ce642e6.rbcpack","bytes":63486,"mime":"image/png"},"tiles/FCS/PFL/Dayton.png":{"path":"packs/0cddbcb0a3b6c3e52fe29436f49077c0ce3790c6559d63fa9aac5b2a08aaebf8.rbcpack","bytes":60720,"mime":"image/png"},"tiles/FCS/PFL/Drake.png":{"path":"packs/dfc6e407eb2cda2c1443ed97297375bcab344b5f9220649a0ff3207938110ffb.rbcpack","bytes":59723,"mime":"image/png"},"tiles/FCS/PFL/Marist.png":{"path":"packs/5f554900694e444b44d028f065fab6705693211bb7c3bed784d54712144cec0f.rbcpack","bytes":62146,"mime":"image/png"},"tiles/FCS/PFL/Morehead State.png":{"path":"packs/f9321fe4dc472c8d68fb6f6bd54ef198b371ec876a7f8a6b29286df997327026.rbcpack","bytes":58354,"mime":"image/png"},"tiles/FCS/PFL/Presbyterian.png":{"path":"packs/b6e53a93d7b79c4a9da3add663786113af6af794b76d273779cccba55052b23c.rbcpack","bytes":63452,"mime":"image/png"},"tiles/FCS/PFL/San Diego.png":{"path":"packs/e3bdc33de4f5c7e532dd4fcf6fc94a38b89adaa7026512012d7c155fd8ea27ca.rbcpack","bytes":58251,"mime":"image/png"},"tiles/FCS/PFL/St. Thomas.png":{"path":"packs/30145fe7a4ace8b68dbd41857240c5e875256d8812907f26a806dd9d9793f108.rbcpack","bytes":58105,"mime":"image/png"},"tiles/FCS/PFL/Stetson.png":{"path":"packs/cfe61ef915ff541a2ffd070687f4a2808bed0eda16cbab200d879812a00e8be1.rbcpack","bytes":60460,"mime":"image/png"},"tiles/FCS/PFL/Valparaiso.png":{"path":"packs/bf5952a51cce990089078970e399eab095549907b81f6d070d8b5567eec8b0c8.rbcpack","bytes":59734,"mime":"image/png"},"tiles/FCS/SCON/Chattanooga.png":{"path":"packs/b48350d1211f485dfc08187dfb303fc32475741a6712c075c9396ae464742eb3.rbcpack","bytes":61094,"mime":"image/png"},"tiles/FCS/SCON/East Tennessee State.png":{"path":"packs/6d97adccf447ad9c79d9167c2f78869c0595d4c73b5407c44aecf7fb8bb9c6fc.rbcpack","bytes":62869,"mime":"image/png"},"tiles/FCS/SCON/Furman.png":{"path":"packs/4996206c14cebeb072879b0e8fff6a9be57468e3d4e497af6869db269fc945fa.rbcpack","bytes":62132,"mime":"image/png"},"tiles/FCS/SCON/Mercer.png":{"path":"packs/bbc14dbe9bb05fb13d0c19e60ad751276ab55b76a6fd640c50362abfb58f4bfa.rbcpack","bytes":66632,"mime":"image/png"},"tiles/FCS/SCON/Samford.png":{"path":"packs/1156293b45724cf0c384279b831658111e9dad33778eb4950bffadb86f431027.rbcpack","bytes":45049,"mime":"image/png"},"tiles/FCS/SCON/Tennessee Tech.png":{"path":"packs/96c9b384987f6192cbac8f2b0be756192b062b3caf38612a84c3efa76ad98aa4.rbcpack","bytes":48892,"mime":"image/png"},"tiles/FCS/SCON/The Citadel.png":{"path":"packs/45cb2e0020c88e02d8ca2d0793fb74af2b9917c1b104c7ad58003e97afced641.rbcpack","bytes":47148,"mime":"image/png"},"tiles/FCS/SCON/VMI.png":{"path":"packs/b84695a21fa8b0e4f6eac6d8c33a746bcec8f1dc024e792c73ba650d38d21c8a.rbcpack","bytes":58588,"mime":"image/png"},"tiles/FCS/SCON/Western Carolina.png":{"path":"packs/5a7fdfdedfeff3868c056e84491731c643afe0138af1de859b1a976287f4e6be.rbcpack","bytes":48629,"mime":"image/png"},"tiles/FCS/SCON/Wofford.png":{"path":"packs/c8ca18a5f3cc7ef77a68ddb7e615bb9868df8ff7e4299fd178fcc00980e9eec6.rbcpack","bytes":62743,"mime":"image/png"},"tiles/FCS/SLND/East Texas A&M.png":{"path":"packs/2a35bdfb64dd324ad7d7b02f07e7a5b914a234aaaca83ea7dd746e290e21fbc8.rbcpack","bytes":57340,"mime":"image/png"},"tiles/FCS/SLND/Houston Christian.png":{"path":"packs/5e6e3c48c828e67c1f7b41041b3580ab7a7daf4119c902e13dee04605453c8f5.rbcpack","bytes":65087,"mime":"image/png"},"tiles/FCS/SLND/Incarnate Word.png":{"path":"packs/90aa9758b0fc8bb9713dff861623d38a73cf2080149a492736912666b2190373.rbcpack","bytes":64345,"mime":"image/png"},"tiles/FCS/SLND/Lamar.png":{"path":"packs/ca1147b1b76ebdee27eb5fc79bd33e62e54956cf510fc06df888a12eba6585fe.rbcpack","bytes":61107,"mime":"image/png"},"tiles/FCS/SLND/McNeese.png":{"path":"packs/d4d1fbcf56d79357f209879ae6485bb2569f85e7a1e6a4f89c6e03fbbbd8dfd9.rbcpack","bytes":59809,"mime":"image/png"},"tiles/FCS/SLND/Nicholls.png":{"path":"packs/d9fa65207cfc7cd1dd2fc65fcd8d0eb84cb8e44055af2624d39cb8f90aa0fece.rbcpack","bytes":60067,"mime":"image/png"},"tiles/FCS/SLND/Northwestern State.png":{"path":"packs/38ff1e5e09b1529231bfb12f41678a7262e9a1f520f7965a47e74b557ed5e1ce.rbcpack","bytes":56474,"mime":"image/png"},"tiles/FCS/SLND/Southeastern Louisiana.png":{"path":"packs/63654b0378d008272495e0fe1c0fbbc44d718f2ddcd979ffe6d6c1248aea31bb.rbcpack","bytes":60233,"mime":"image/png"},"tiles/FCS/SLND/Stephen F. Austin.png":{"path":"packs/98c2f20e4f22fc0ef39b72fc942dac4701b26e2cefc87e49a4f81d79938e3e79.rbcpack","bytes":59302,"mime":"image/png"},"tiles/FCS/SLND/UT Rio Grande Valley.png":{"path":"packs/ee6c176f32a989743fc59eadfe2417e72774649919b606a5cc9a76cd8e340a91.rbcpack","bytes":58871,"mime":"image/png"},"tiles/FCS/SWAC/Alabama A&M.png":{"path":"packs/a7ae9401f0216609d93196124d115efdba43d1e8862db72c1a5d18c0998d42d9.rbcpack","bytes":59533,"mime":"image/png"},"tiles/FCS/SWAC/Alabama State.png":{"path":"packs/ba8123a4a87391e99bb48e452e6b370ca3c3f5948f0ee3ec892f66eaedebd022.rbcpack","bytes":59879,"mime":"image/png"},"tiles/FCS/SWAC/Alcorn State.png":{"path":"packs/63bc94b467bb167b3d77f1bc0cf841dc8b63d89f700c21018b7a2aaeaf52a119.rbcpack","bytes":62767,"mime":"image/png"},"tiles/FCS/SWAC/Arkansas-Pine Bluff.png":{"path":"packs/4641dfe385af9a52a25ef3fb0047a80706a36f5023f4e6f4076269703beb3c05.rbcpack","bytes":59646,"mime":"image/png"},"tiles/FCS/SWAC/Bethune-Cookman.png":{"path":"packs/cba23f88522dba1c3fe9a972fb70e09a0537264acad2a31b25e5b8371bb3ab66.rbcpack","bytes":65118,"mime":"image/png"},"tiles/FCS/SWAC/Florida A&M.png":{"path":"packs/469a520f302945c73213c14b42cf65859b6b411ae9a671cb6ec95e08179831fc.rbcpack","bytes":61763,"mime":"image/png"},"tiles/FCS/SWAC/Grambling.png":{"path":"packs/5604d8785cfbd4a0bb9dd5283596caa31415fd4718b197e725192175a86ff0bc.rbcpack","bytes":60482,"mime":"image/png"},"tiles/FCS/SWAC/Jackson State.png":{"path":"packs/f3c0a87b2805d7f21552f37d9e823ea61ead1baa51e3689bfbb45c2f5e4d6da5.rbcpack","bytes":62497,"mime":"image/png"},"tiles/FCS/SWAC/Mississippi Valley State.png":{"path":"packs/a60e3d91463b8986ff0d20d278425a2dab4ad1a9d4696a93b44406b69527a562.rbcpack","bytes":61334,"mime":"image/png"},"tiles/FCS/SWAC/Prairie View A&M.png":{"path":"packs/d472287f9ba2c9d051c021ace1dcaa077ea70cc4e51288c2bc7c47dcffa4dcd0.rbcpack","bytes":60719,"mime":"image/png"},"tiles/FCS/SWAC/Southern.png":{"path":"packs/438047e95936691127016d8a7e691bbab91287ece8188ea19a0b5039b48b9a43.rbcpack","bytes":69208,"mime":"image/png"},"tiles/FCS/SWAC/Texas Southern.png":{"path":"packs/5de48495415e3f637110114e7462d85be36aa0f62c4eab6c963cb9ba4eaa3fbe.rbcpack","bytes":61565,"mime":"image/png"},"tiles/FCS/UAC/Abilene Christian.png":{"path":"packs/a0f26f6114e068952146de4fc6c531fd56a3721c0eb88828ca840ec130eb88b1.rbcpack","bytes":60657,"mime":"image/png"},"tiles/FCS/UAC/Austin Peay.png":{"path":"packs/5f1a70e82ea343a8d176414246d3df9b926495fd8f280c79f960d79961c64626.rbcpack","bytes":62274,"mime":"image/png"},"tiles/FCS/UAC/Central Arkansas.png":{"path":"packs/b7c39e1ba2705f40934b2b0c4682095b8f2b5a4b1dfbada0296f4bb6c561b3d0.rbcpack","bytes":59562,"mime":"image/png"},"tiles/FCS/UAC/Eastern Kentucky.png":{"path":"packs/164452c80f01622496852a6b132a56855792984f3e982e0d2f96a12bccf0523f.rbcpack","bytes":62570,"mime":"image/png"},"tiles/FCS/UAC/North Alabama.png":{"path":"packs/41e343fae5ced34b6da02b3c63126e8561bf8e916ba2212fada9ba8020971343.rbcpack","bytes":59516,"mime":"image/png"},"tiles/FCS/UAC/Tarleton State.png":{"path":"packs/feec7d379ba03f11a15578b4de5c6e10e6a1394048a3b698aafc3d0acb49d553.rbcpack","bytes":60178,"mime":"image/png"},"tiles/FCS/UAC/West Florida.png":{"path":"packs/6decb5a1636ef8a121b9e4b0fafc7f0c9d645d49823af52ce1505e8ccf66c7b4.rbcpack","bytes":60034,"mime":"image/png"},"tiles/FCS/UAC/West Georgia.png":{"path":"packs/882a4b0b4bd9a7553e4d1387576832229d620c8bb6810693980fabd94b0e57f3.rbcpack","bytes":62483,"mime":"image/png"},"tiles/High School/AL/Central (Phenix City).png":{"path":"packs/5589125f0d51e0cac713bf2bc3133a442a0f2f17249c7f2aa5c2ea2913ce0392.rbcpack","bytes":75314,"mime":"image/png"},"tiles/High School/MI/Catholic Central.png":{"path":"packs/9e720831de2ff6708cd73f5b72ed0a0ea92f0784158a2dba9150c5081fd036d5.rbcpack","bytes":102288,"mime":"image/png"},"tiles/High School/MI/Detroit Country Day.png":{"path":"packs/b51a59ebfef3b9b3639c6322554e528c97581ff48c24542c0d0df478031f2f41.rbcpack","bytes":138050,"mime":"image/png"},"tiles/High School/MI/Divine Child.png":{"path":"packs/d7a8d100283021cfe4ceb23b8811cf0c6e2da168915abcf290e328f5124b54f4.rbcpack","bytes":84008,"mime":"image/png"},"tiles/High School/MI/Grand Ledge.png":{"path":"packs/cbf89ab5241e9977b97c29bd844358f2889d4ef3003c1ce0f3e8e9530ae8b0ee.rbcpack","bytes":102961,"mime":"image/png"},"tiles/High School/SC/Byrnes.png":{"path":"packs/cf068dda246b783bbd4db5bb68170d2cf8b8ae40471ba18815b7900543724d82.rbcpack","bytes":30370,"mime":"image/png"},"tiles/High School/SC/Dorman.png":{"path":"packs/fbdf3ea7fff0b711e824f58974d240ac420148e4877bdf40a73cb666e8382eff.rbcpack","bytes":65462,"mime":"image/png"},"tiles/High School/SC/Gaffney.png":{"path":"packs/ff7221d1da2e4f04527d0ceb81e72f14dfde2073776bfdaea3054ad5bb3f0340.rbcpack","bytes":65803,"mime":"image/png"},"tiles/High School/TX/Coronado.png":{"path":"packs/6f9aa5e1df9a87aa73cbabde5ecce28a099d2c5ad24d22478820b08e4bb5e2bb.rbcpack","bytes":97957,"mime":"image/png"},"tiles/High School/TX/Franklin.png":{"path":"packs/df2bf138c6475a154c3bf1532dd975e834a8648483fafdcb2cd5f330e74cc493.rbcpack","bytes":88010,"mime":"image/png"},"tiles/High School/TX/Soccoro_ISD.png":{"path":"packs/d8aedc05216f1654a659716476fa41de8fdba8dc5b1674300f0ddac1fd4f9023.rbcpack","bytes":92935,"mime":"image/png"},"tiles/Neutral and Postseason/68venture.png":{"path":"packs/9892a21ec4e292209568bafd55bb4a5be53dc92f8ab7a8572b11daaee96d0349.rbcpack","bytes":54187,"mime":"image/png"},"tiles/Neutral and Postseason/CFPA_National_TITLE.png":{"path":"packs/722eb52fb3f1b5554f09d0fe3fea997f11c9f69d2c99d881aaac61660735bfbf.rbcpack","bytes":53904,"mime":"image/png"},"tiles/Neutral and Postseason/acc.png":{"path":"packs/f7007daec8340d6e4636c0b51243aee443806ebc98beba542e9b0158b89fa98d.rbcpack","bytes":61884,"mime":"image/png"},"tiles/Neutral and Postseason/alamobowl.png":{"path":"packs/67b0501ad0e434327a9e1e316a4bc2efa0bcfdedc8fcab9bd5bf85ca9eafe907.rbcpack","bytes":56737,"mime":"image/png"},"tiles/Neutral and Postseason/arizonabowl.png":{"path":"packs/de42095b936459c5f5210856a511c26d22da1b775dc57181a1fce88d7b27bc8c.rbcpack","bytes":60831,"mime":"image/png"},"tiles/Neutral and Postseason/armed.png":{"path":"packs/4e5deed9e16dfd7185c6960ffce02ad6f672560f5903fa26fda315644691ae66.rbcpack","bytes":57032,"mime":"image/png"},"tiles/Neutral and Postseason/bahamas.png":{"path":"packs/fca2f3d79dbaf053d3e4f7d3471e9cd6ff683d41f7a28998c30512b3894c1d14.rbcpack","bytes":60223,"mime":"image/png"},"tiles/Neutral and Postseason/big12.png":{"path":"packs/a6dce060c3159b85349d28e37b7d294293a02d7ec42cbd4f1a3f1cc83c50f26a.rbcpack","bytes":43989,"mime":"image/png"},"tiles/Neutral and Postseason/bigten.png":{"path":"packs/c83155136d9b41ae3b258b722c03def0735e6ff094ce919f51ad00ebfd3aa6dd.rbcpack","bytes":59383,"mime":"image/png"},"tiles/Neutral and Postseason/birmingham.png":{"path":"packs/f70433772edf3ea23c10d4d4f266a35543e99f9dbefb245bdfe3f7fcfe6e23fc.rbcpack","bytes":58460,"mime":"image/png"},"tiles/Neutral and Postseason/bocaraton.png":{"path":"packs/9bd1c77c4e6a6224db085e480dfa051b272bdf45bc9368adace47cb1ee77ff36.rbcpack","bytes":62754,"mime":"image/png"},"tiles/Neutral and Postseason/cactus.png":{"path":"packs/8178474ebb6df434d2db930400808417dfa29e79ce606a46158bf5d95fe0a1fe.rbcpack","bytes":56650,"mime":"image/png"},"tiles/Neutral and Postseason/celebration.png":{"path":"packs/46b0627e9d356949cc32e4ff73071e5b63b791fa832242183322df16d0dd7a4f.rbcpack","bytes":77577,"mime":"image/png"},"tiles/Neutral and Postseason/citrusbowl.png":{"path":"packs/96e772039a14903d0bd1546923ee9035f52979013c6ca0a736532f806e5e48bc.rbcpack","bytes":60374,"mime":"image/png"},"tiles/Neutral and Postseason/cotton.png":{"path":"packs/bdc534f7d9f0c5f74971deebe5b34ead6e98f4acd12719b3cfd2c2b5e6daa182.rbcpack","bytes":62443,"mime":"image/png"},"tiles/Neutral and Postseason/curebowl.png":{"path":"packs/ff901704c11c05451d74a22c90bc531c26f9cc4c701a650b147e0c175185631c.rbcpack","bytes":66597,"mime":"image/png"},"tiles/Neutral and Postseason/duke.png":{"path":"packs/9803194cc5fc60e19080783889094b551174667e7c0f407fdbfed459c62b6269.rbcpack","bytes":55815,"mime":"image/png"},"tiles/Neutral and Postseason/fenway.png":{"path":"packs/deb3116e62e7cec5a3416dc05b39967d7aaa388a5be48b916d363ebd6c9631ee.rbcpack","bytes":55865,"mime":"image/png"},"tiles/Neutral and Postseason/fiesta.png":{"path":"packs/5ad76c5e0433bf99d38482dd19ed6d0e4ede50e2778e354ae6799b118dd9acdf.rbcpack","bytes":70488,"mime":"image/png"},"tiles/Neutral and Postseason/first.png":{"path":"packs/4da06859f259eb6a37139f46d76e490b57ac8ed5fead1c51f5fe46c59fc24a43.rbcpack","bytes":76603,"mime":"image/png"},"tiles/Neutral and Postseason/frisco.png":{"path":"packs/09bc37691484164ea3dccd927f32c7679bc249b04595896e0ae779fb0c873772.rbcpack","bytes":57853,"mime":"image/png"},"tiles/Neutral and Postseason/gasparilla.png":{"path":"packs/608896c2e1b2e5408e14dc88e5065e22785917963622fd79727debfbaeda08f2.rbcpack","bytes":68176,"mime":"image/png"},"tiles/Neutral and Postseason/gatorbowl.png":{"path":"packs/828af9b18b3051ada748aa01292a261745a791e47f76a76aee27b00ef781b55c.rbcpack","bytes":61715,"mime":"image/png"},"tiles/Neutral and Postseason/hawaii.png":{"path":"packs/065200549fae054860365e2f4ce21bc9583163e4e99153303e695766cc7dfcda.rbcpack","bytes":58007,"mime":"image/png"},"tiles/Neutral and Postseason/holidaybowl.png":{"path":"packs/ff762d72113b0614cc19e8181f0583df4a322d11ada604c2a65d929cd93cbf72.rbcpack","bytes":64028,"mime":"image/png"},"tiles/Neutral and Postseason/independence.png":{"path":"packs/45ecadeb752f0d57c2b355d323a05a58cf419d98d63558c29adaf36120f12e1a.rbcpack","bytes":63361,"mime":"image/png"},"tiles/Neutral and Postseason/labowl.png":{"path":"packs/bea6cd75546869837a7ac157719fbd349d2bd7c4bb18ebe8b754a10551dca464.rbcpack","bytes":64250,"mime":"image/png"},"tiles/Neutral and Postseason/lasvegas.png":{"path":"packs/648b193a0cb60350d9aa9d5fe4bacc611c1a161b8c68ff3a1485cfbed2dd8dce.rbcpack","bytes":61187,"mime":"image/png"},"tiles/Neutral and Postseason/lending.png":{"path":"packs/79fad6e51eb42f387ee1ef4c44cff6794134713a579034a908bc7e989eecabd1.rbcpack","bytes":76011,"mime":"image/png"},"tiles/Neutral and Postseason/liberty.png":{"path":"packs/d4fa6bdce15bf60dacc6d75f378509d159b0535dda55c68fa835daad5633f99b.rbcpack","bytes":57558,"mime":"image/png"},"tiles/Neutral and Postseason/mac.png":{"path":"packs/209b3c511ba56b6a511192e28d80f9a89bfbbe7e0b859ed9f374d566e43bab9b.rbcpack","bytes":45802,"mime":"image/png"},"tiles/Neutral and Postseason/military.png":{"path":"packs/930478ee361fed3f5824e82a843cabfa9650f975dc125e40f0e9aa5bba9491bb.rbcpack","bytes":54920,"mime":"image/png"},"tiles/Neutral and Postseason/musiccity.png":{"path":"packs/0d3db9dad18c046f9882a603b24c9e7cb41b273b14562c813762aa4b10e1c39a.rbcpack","bytes":45745,"mime":"image/png"},"tiles/Neutral and Postseason/myrtle.png":{"path":"packs/ce6193c71ba1874f36c5c052165273fa67e9a9d3e874de93f7fa6dacabf931ba.rbcpack","bytes":52515,"mime":"image/png"},"tiles/Neutral and Postseason/natty.png":{"path":"packs/1b6556cc4592bf0d2240ff01fd2db947b5e6066ec576e222e531b6854ee945a2.rbcpack","bytes":43635,"mime":"image/png"},"tiles/Neutral and Postseason/newmexico.png":{"path":"packs/d6c66d00d0aa704cda8bc9b3baaff0686d73e5c4892acc9999d1b2352f69be40.rbcpack","bytes":54698,"mime":"image/png"},"tiles/Neutral and Postseason/neworlean.png":{"path":"packs/b9c28e5532a8db575d16281b98c15f99b26e15bfad94b83d25dcf91ecc3e3570.rbcpack","bytes":55432,"mime":"image/png"},"tiles/Neutral and Postseason/orange.png":{"path":"packs/15f2e7f26543fa303e3dab3cd0adf801a6f4f6975625f2570259cb7ad02090cc.rbcpack","bytes":72479,"mime":"image/png"},"tiles/Neutral and Postseason/peach.png":{"path":"packs/bebe5479b75c36d3b00d30b08a6f6652a557a3ab59847cfd9c51e2595b8f9010.rbcpack","bytes":73384,"mime":"image/png"},"tiles/Neutral and Postseason/pinstripe.png":{"path":"packs/4e76ba8991a66973b3223de1c5e2962426469375181b82675ba19fb67630cdb4.rbcpack","bytes":84583,"mime":"image/png"},"tiles/Neutral and Postseason/ponsettia.png":{"path":"packs/047719128a9115e048b998dba6633f155592af2a0377a3099121f2cf69c30b35.rbcpack","bytes":54333,"mime":"image/png"},"tiles/Neutral and Postseason/poptart.png":{"path":"packs/9e80b2fc67baa54f41d3d4895a5df3181f3a02012b7af2276544424d4f0b961b.rbcpack","bytes":53774,"mime":"image/png"},"tiles/Neutral and Postseason/potatobowl.png":{"path":"packs/16f0b7e81f8c65d84fffb8c73980fb41e161ed2657d39af0f36f9c4b3df65415.rbcpack","bytes":49858,"mime":"image/png"},"tiles/Neutral and Postseason/quicklane.png":{"path":"packs/504cfb13d0c64ba0d687ddf25bdf124e70eb4536d36d6f8f60dba55f326e0301.rbcpack","bytes":74524,"mime":"image/png"},"tiles/Neutral and Postseason/reliaquest.png":{"path":"packs/95a270875930a4df830bac2bca87b92fb5a2db12283efda80f52de12f21d5f10.rbcpack","bytes":60930,"mime":"image/png"},"tiles/Neutral and Postseason/rico.png":{"path":"packs/d5e9f612b15c57dd92b0535355c29b740a12fbd1d231916fc0bc4e8ded6387db.rbcpack","bytes":61171,"mime":"image/png"},"tiles/Neutral and Postseason/rosebowl.png":{"path":"packs/29247fe7224e03e584cc6b07c43e06016a8ebe76f4f59a10dc069103fd15f34d.rbcpack","bytes":44346,"mime":"image/png"},"tiles/Neutral and Postseason/sec.png":{"path":"packs/97d3085233fec9360704d3afdcf3f877debe9f29442c966f19e4b09b94101db9.rbcpack","bytes":59403,"mime":"image/png"},"tiles/Neutral and Postseason/sugar.png":{"path":"packs/f847f9575cca37e45e3584a2b2d15d81ee127f36229cf27701fec01f67b937a1.rbcpack","bytes":58251,"mime":"image/png"},"tiles/Neutral and Postseason/texasbowl.png":{"path":"packs/fa5e8db9074a18252f687181ada24523327326341943c1851606881ed3eafa4e.rbcpack","bytes":61244,"mime":"image/png"},"tiles/Neutral and Postseason/tony.png":{"path":"packs/480bbe261e05961c77a9218f16d2b50fc230269f56db3114b734bab49cf8becf.rbcpack","bytes":62621,"mime":"image/png"},"tiles/Neutral and Postseason/veteransbowl.png":{"path":"packs/38341bd3c09bc759f6a9c836461ce5746b6b66bcd0525ac32f8df392ca5bcd5e.rbcpack","bytes":66931,"mime":"image/png"},"tiles/Rivalries/Army-Navy.png":{"path":"packs/1db78f0ebac3e8e0cd15450bbcfc6628ee9dbd33cdc6708dd74e8dc166728428.rbcpack","bytes":61486,"mime":"image/png"},"tiles/Rivalries/florida_georgia.png":{"path":"packs/f8e7df9f131ae47ea92c313b501d3a7dea89cb62e9a24951ce5298f34ca10cc6.rbcpack","bytes":51067,"mime":"image/png"},"tiles/Rivalries/oklahoma_texas.png":{"path":"packs/cb47c941ef03c9d5130704915c772375645cb524e79dadb6af3378ccf3ebfdbc.rbcpack","bytes":57750,"mime":"image/png"},"tiles/rain_overlay.png":{"path":"packs/b139dd89e39c2b7e622f6ef83b12189b4e374d892775509f992433b3d2004f99.rbcpack","bytes":84390,"mime":"image/png"},"tiles/snow_overlay.png":{"path":"packs/696b6acb7ae832ad950f8a4fd477bafb8bb1c860d24dc8cd295a68d351507b9d.rbcpack","bytes":77721,"mime":"image/png"}};
  async function decodeDemoField(url, retry = false) {
    const pathname = new URL(url, window.location.href).pathname;
    if (!pathname.startsWith(ROOT)) throw new Error('Invalid demo field URL');
    const file = decodeURIComponent(pathname.slice(ROOT.length));
    if (!Object.prototype.hasOwnProperty.call(demoFieldPacks, file)) throw new Error('Missing field pack: ' + file);
    const pack = demoFieldPacks[file];
    const response = await fetch(ROOT + pack.path, {cache: retry ? 'reload' : 'default'});
    if (!response.ok) throw new Error('Field pack unavailable: ' + file);
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length !== pack.bytes || bytes.length < 36 ||
        new TextDecoder().decode(bytes.subarray(0,8)) !== 'RBCPK002')
      throw new Error('Invalid field pack: ' + file);
    const imageBytes = await crypto.subtle.decrypt({
      name:'AES-GCM', iv:bytes.subarray(8,20), additionalData:new TextEncoder().encode(file), tagLength:128
    }, await demoFieldKey, bytes.subarray(20));
    return new Blob([imageBytes], {type:pack.mime});
  }
  async function loadPackedFieldImage(image, url, retry = false) {
    const blob = await decodeDemoField(url, retry);
    const objectURL = URL.createObjectURL(blob);
    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('Packed field image decode failed: ' + url));
        image.src = objectURL;
        if (image.complete) {
          if (image.naturalWidth) resolve();
          else reject(new Error('Packed field image decode failed: ' + url));
        }
      });
      if (typeof image.decode === 'function') {
        try { await image.decode(); }
        catch (error) { if (!image.naturalWidth) throw error; }
      }
    } finally {
      image.onload = image.onerror = null;
      URL.revokeObjectURL(objectURL);
    }
  }
  function imageUrl(file) {
    // Permit D2 and state-scoped high-school atlases, not arbitrary directories.
    const parts = (typeof file === 'string' ? file : '').split('/');
    if (parts[0] === 'tiles') {
      const flatTile = parts.length === 2 && /^[A-Za-z0-9][A-Za-z0-9 _.-]*\.png$/i.test(parts[1]);
      if ((!flatTile && parts.length < 3) || parts.length > 4 ||
          parts.some(part => !part || part === '.' || part === '..' || part.includes('\\')))
        throw new Error('Invalid standalone field filename: ' + file);
      return ROOT + parts.map(encodeURIComponent).join('/');
    }
    const highSchool = parts.length === 3 && parts[0] === 'highschool' && /^[a-z]{2}$/.test(parts[1]);
    if (!file || (!highSchool && (parts.length > 2 ||
        (parts.length === 2 && parts[0] !== 'd2'))) ||
        parts.some(part => !part || part === '.' || part === '..' || part.includes('\\'))) {
      throw new Error('Invalid field filename: ' + file);
    }
    return ROOT + parts.map(encodeURIComponent).join('/');
  }

  // Start each request without a fixed time limit: slow mobile downloads
  // must not be mistaken for a missing asset. Retry transient network failures.
  async function downloadFieldAtlas(file) {
    const url = imageUrl(file);
    let lastError;
    for (let attempt = 0; attempt < 2; attempt++) {
      const image = new Image();
      try {
        await loadPackedFieldImage(image, url, attempt !== 0);
        // Pre-game requests may finish before GameMaker creates its GPU atlas.
        // Field replacements are 2048-square; validate without blocking on GL.
        const standalone = file.startsWith('tiles/');
        const expectedWidth = standalone ? FIELD_TILE_WIDTH : (resource?._C_1 || 2048);
        const expectedHeight = standalone ? FIELD_TILE_HEIGHT : (resource?._D_1 || 2048);
        if (image.naturalWidth !== expectedWidth ||
            image.naturalHeight !== expectedHeight)
          throw new Error(file + ' must be ' + expectedWidth + 'x' + expectedHeight);
        return image;
      } catch (error) {
        lastError = error;
        if (attempt === 0) console.warn('[Field] Retrying asset ' + file, error);
      }
    }
    throw lastError;
  }

  // Pending downloads are separate from decoded LRU images. Evicting a
  // pending Promise used to restart the same 2048px download on a later call.
  // Only the two shared, small overlays are retained, never composed
  // school/weather field images. Failed loads can retry on a later matchup.
  function loadWeatherTiles() {
    return Promise.all(Object.entries(WEATHER_TILE_ROWS).map(([file, row]) => {
      let pending = weatherTilePromises.get(file);
      if (!pending) {
        pending = downloadFieldAtlas('tiles/' + file).catch(error => {
          weatherTilePromises.delete(file);
          console.warn('[Field] Weather overlay unavailable: ' + file, error);
          return null;
        });
        weatherTilePromises.set(file, pending);
      }
      return pending.then(image => ({row, image}));
    }));
  }
  function sharedGenericAtlas() {
    if (!sharedBasePromise) {
      sharedBasePromise = downloadFieldAtlas('_basic.png').catch(error => {
        sharedBasePromise = null;
        throw error;
      });
    }
    return sharedBasePromise;
  }
  // Standalone images are not kept in the decoded atlas LRU. Share concurrent
  // requests and hand the current prewarm result to the next match once.
  function fetchAtlas(file, warm = false) {
    if (file === '_basic.png') return sharedGenericAtlas();
    const directTile = /^tiles\/(?:High School\/[A-Z]{2}\/)?[A-Za-z0-9][A-Za-z0-9 _().-]*\.png$/i.test(file);
    if (!directTile && !Object.prototype.hasOwnProperty.call(STANDALONE_FIELDS, file)) {
      // Generic and legacy high-school atlases remain supported; new custom
      // fields use the same standalone tile pipeline as college and venue art.
      if (file === HIGH_SCHOOL_ATLAS || /^highschool\/[a-z]{2}\//.test(file))
        return fetchLegacyAtlas(file);
      return Promise.reject(new Error('[Field] No standalone field mapping: ' + file));
    }
    if (warmTiles.has(file)) {
      const ready = warmTiles.get(file);
      if (!warm) warmTiles.delete(file);
      return ready;
    }
    let pending = pendingTiles.get(file);
    if (!pending) {
      pending = Promise.all([sharedGenericAtlas(),
        downloadFieldAtlas(directTile ? file : 'tiles/' + STANDALONE_FIELDS[file])])
        .then(([base, tile]) => ({base, tile}))
        .catch(error => {
          // The individual legacy atlases no longer ship. Let the match's
          // venue fallback choose the shared generic field; don't request a
          // deleted asset or report a failed tile as a successful prewarm.
          console.warn('[Field] Standalone field unavailable: ' + file, error);
          throw error;
        })
        .finally(() => {
          if (pendingTiles.get(file) === pending) pendingTiles.delete(file);
        });
      pendingTiles.set(file, pending);
    }
    if (warm) warmTiles.set(file, pending);
    return pending;
  }
  function fetchLegacyAtlas(file) {
    if (cachedImages.has(file)) {
      const image = cachedImages.get(file);
      cachedImages.delete(file);
      cachedImages.set(file, image);
      return Promise.resolve(image);
    }
    if (loadingImages.has(file)) return loadingImages.get(file);
    const loading = downloadFieldAtlas(file).then(image => {
      if (loadingImages.get(file) === loading) loadingImages.delete(file);
      cachedImages.delete(file);
      cachedImages.set(file, image);
      while (cachedImages.size > (tightBudget() ? 1 : 3))
        cachedImages.delete(cachedImages.keys().next().value);
      return image;
    }, error => {
      if (loadingImages.get(file) === loading) loadingImages.delete(file);
      throw error;
    });
    loadingImages.set(file, loading);
    return loading;
  }

  // An overlay is a 1300x237 transparent image, not a 2048x2048 atlas.
  let musicCityOverlayPromise;
  function fetchMusicCityOverlay() {
    if (!musicCityOverlayPromise) {
      musicCityOverlayPromise = (async () => {
        const image = new Image();
        const url = OVERLAY_ROOT + encodeURIComponent(MUSIC_CITY_OVERLAY);
        await loadPackedFieldImage(image, url);
        if (image.naturalWidth !== 1300 || image.naturalHeight !== 237) {
          throw new Error('Music City overlay must be 1300x237 pixels');
        }
        return image;
      })().catch(error => {
        musicCityOverlayPromise = null;
        throw error;
      });
    }
    return musicCityOverlayPromise;
  }

  // Lazy-load small bowl assets, independently of the expensive 2048px atlas cache.
  const bowlImages = new Map();
  function maxBowlImages() { return mobileMemoryBudget ? 6 : 12; }
  function loadBowlImage(url, expectedWidth, expectedHeight) {
    if (!bowlImages.has(url)) {
      const promise = (async () => {
        const image = new Image();
        await loadPackedFieldImage(image, url);
        if (expectedWidth && image.naturalWidth !== expectedWidth ||
            expectedHeight && image.naturalHeight !== expectedHeight) {
          throw new Error('Unexpected image dimensions: ' + url);
        }
        return image;
      })().catch(error => {
        bowlImages.delete(url);
        throw error;
      });
      bowlImages.set(url, promise);
    }
    const promise = bowlImages.get(url);
    bowlImages.delete(url);
    bowlImages.set(url, promise);
    while (bowlImages.size > maxBowlImages()) {
      bowlImages.delete(bowlImages.keys().next().value);
    }
    return promise;
  }
  function loadBowlOverlay(name, width, height) {
    return loadBowlImage(OVERLAY_ROOT + encodeURIComponent(name), width, height);
  }

  // Home games use the host's full field. The Super Bowl gets NFL midfield art.
  // Other neutral games keep the generic atlas and its original crop.
  async function franchiseTile(venue) {
    const {home,away,neutral,midfield} = venue;
    if (!neutral) return loadBowlImage(PRO_ROOT+'Fields/'+home.name+'_Standard.png',
      FIELD_TILE_WIDTH,FIELD_TILE_HEIGHT);
    const endzone = team => loadBowlImage(PRO_ROOT+'Endzones/'+team.conference+'/'+team.name+'.png',
      LEFT_ENDZONE.w,LEFT_ENDZONE.h);
    const [turf,left,right,logo] = await Promise.all([
      midfield ? loadBowlImage(PRO_ROOT+'Fields/_Field.png',FIELD_TILE_WIDTH,FIELD_TILE_HEIGHT)
               : fetchAtlas(HIGH_SCHOOL_ATLAS),
      endzone(home),endzone(away),
      midfield ? loadBowlImage(PRO_ROOT+'Midfield/'+midfield+'.png',96,96).catch(error => {
        console.warn('[Field] Missing championship logo',error);
        return null;
      }) : null
    ]);
    const tile = document.createElement('canvas');
    tile.width = FIELD_TILE_WIDTH;
    tile.height = FIELD_TILE_HEIGHT;
    const ctx = tile.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (midfield) ctx.drawImage(turf,0,0);
    else ctx.drawImage(turf,FIELD_TILE_X,FIRST_FIELD_ROW,tile.width,tile.height,0,0,tile.width,tile.height);
    // _Field.png has goal lines at x=150 and 1150, one pixel left of the atlas crop.
    const leftX = midfield ? 50 : LEFT_ENDZONE.x-FIELD_TILE_X;
    const rightX = midfield ? 1151 : RIGHT_ENDZONE.x-FIELD_TILE_X;
    // Both neutral templates have college hashes. Move each three-row strip
    // inward and extend the adjoining turf to it, before drawing the logo.
    // This only edits the new tile, never the shared high school atlas.
    const [top,bottom] = window.RBC27FranchiseMatch.hashRows;
    const topGap = top - 85, bottomGap = 146 - bottom;
    const x = leftX + LEFT_ENDZONE.w;
    const strip = (src,dest,h) => ctx.drawImage(tile,x,src,1000,h,x,dest,1000,h);
    strip(85,top,3);
    strip(146,bottom,3);
    strip(85-topGap,85,topGap);
    strip(149,bottom+3,bottomGap);
    // Both files face right. Rotate the home wordmark 180 degrees, not a mirror.
    ctx.save();
    ctx.translate(leftX+LEFT_ENDZONE.w,LEFT_ENDZONE.y-FIRST_FIELD_ROW+LEFT_ENDZONE.h);
    ctx.rotate(Math.PI);
    ctx.drawImage(left,0,0);
    ctx.restore();
    ctx.drawImage(right,rightX,RIGHT_ENDZONE.y-FIRST_FIELD_ROW);
    if (logo) {
      const x = tile.width/2;
      const y = LEFT_ENDZONE.y+LEFT_ENDZONE.h/2-FIRST_FIELD_ROW;
      ctx.drawImage(logo,Math.floor(x-logo.naturalWidth/2),Math.floor(y-logo.naturalHeight/2));
    }
    return tile;
  }
  window.RBC27FranchiseArt = {
    tile:franchiseTile,
    badge:icon=>loadBowlImage(PRO_ROOT+'Playoff_Icons/'+icon+'.png'),
    logo:stem=>loadBowlImage(PRO_ROOT+'NFL%20Logos/'+encodeURIComponent(stem)+'.png',96,96),
    scorebug:part=>loadBowlImage(PRO_ROOT+'NFL%20Scorebugs/ESPN/'+encodeURIComponent(part),1078,115)
  };

  // The runner can replace its atlas/GL context during long loading
  // transitions. Never upload into a stale GPU texture handle.
  function refreshGpuAtlas() {
    const nextResource = typeof _F4 !== 'undefined' ? _F4?.[2]?._N8 : undefined;
    const canvas = document.querySelector('canvas');
    const nextGl = canvas && (canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl'));
    const nextTexture = nextResource?._ck1;
    if (!nextResource?.Image || !nextResource._C_1 || !nextResource._D_1 ||
        !nextGl || !nextTexture || !nextGl.isTexture(nextTexture)) return false;
    resource = nextResource;
    gl = nextGl;
    texture = nextTexture;
    return true;
  }

  // Compose weather from the completed clear design, including venue
  // endzones. Upload only the two native weather slots, not a second atlas.
  function uploadWeatherTiles(source, layers) {
    if (!layers || !layers.some(layer => layer.image)) return;
    const canvas = document.createElement('canvas');
    canvas.width = FIELD_TILE_WIDTH;
    canvas.height = FIELD_TILE_HEIGHT;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    try {
      for (const {row, image} of layers) {
        if (!image) continue;
        ctx.clearRect(0, 0, FIELD_TILE_WIDTH, FIELD_TILE_HEIGHT);
        if (source.tile) ctx.drawImage(source.tile, 0, 0);
        else ctx.drawImage(source, FIELD_TILE_X, FIRST_FIELD_ROW,
          FIELD_TILE_WIDTH, FIELD_TILE_HEIGHT, 0, 0, FIELD_TILE_WIDTH, FIELD_TILE_HEIGHT);
        ctx.drawImage(image, 0, 0);
        // The shared snow art clears lanes over college hashes. Remap just
        // the snow between the numbers, leaving the pro turf and logos fixed.
        if (source.proRows && row === WEATHER_TILE_ROWS['snow_overlay.png']) {
          const [top,bottom] = source.proRows;
          // Preserve the five-row cleared strips around each mark.
          const bands = [70,84,89,145,150,164];
          const targets = [70,top-1,top+4,bottom-1,bottom+4,164];
          ctx.drawImage(source.tile,151,70,999,94,151,70,999,94);
          for (let i = 0; i < bands.length-1; i++) {
            ctx.drawImage(image,151,bands[i],999,bands[i+1]-bands[i],
              151,targets[i],999,targets[i+1]-targets[i]);
          }
        }
        gl.texSubImage2D(gl.TEXTURE_2D, 0, FIELD_TILE_X, row, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      }
    } finally {
      canvas.width = canvas.height = 1;
    }
  }
  // Only change the pixels. Preserve GameMaker's WebGL state.
  function uploadAtlas(source, weatherLayers) {
    if (!refreshGpuAtlas())
      throw new Error('GameMaker field texture unavailable during upload');
    const binding = gl.getParameter(gl.TEXTURE_BINDING_2D);
    const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
    const premultiply = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    const alignment = gl.getParameter(gl.UNPACK_ALIGNMENT);
    try {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      const wasGeneric = genericTexture === texture && genericGl === gl;
      genericTexture = genericGl = null;
      if (source.tile) {
        // Initialize the shared non-field pixels once per GPU texture.
        if (!wasGeneric)
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.base);
        // The game can choose any of these slots (including postseason).
        // Every slot gets the same exported design; engine weather remains.
        for (const row of OVERLAY_FIELD_ROWS)
          gl.texSubImage2D(gl.TEXTURE_2D, 0, FIELD_TILE_X, row, gl.RGBA, gl.UNSIGNED_BYTE, source.tile);
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      }
      uploadWeatherTiles(source, weatherLayers);
      const error = gl.getError();
      if (error !== gl.NO_ERROR) throw new Error('WebGL error ' + error);
      if (source.tile) { genericTexture = texture; genericGl = gl; }
      if (tightBudget()) cachedImages.clear();
    } finally {
      gl.bindTexture(gl.TEXTURE_2D, binding);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, alignment);
    }
  }

  // Load TSV mapping before GameMaker texture becomes available.
  const response = await fetch(LOOKUP);
  if (!response.ok) throw new Error('[Field] Could not load ' + LOOKUP);
  const lines = (await response.text()).replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const headers = lines.shift().split('\t').map(s => s.trim().toLowerCase());
  const uidCol = headers.indexOf('uid');
  const fileCol = headers.indexOf('file');
  if (uidCol < 0 || fileCol < 0) throw new Error('[Field] lookup.csv needs uid and file columns');
  const styleCol = headers.indexOf('style');
  const endzoneCol = headers.indexOf('endzone');
  const colorCol = headers.indexOf('color');
  const color2Col = headers.indexOf('color2');
  if (colorCol < 0 || color2Col < 0) {
    throw new Error('[Field] lookup.csv needs color and color2 columns');
  }
  const rows = new Map(lines.map(line => line.split('\t'))
    .filter(row => row[uidCol]?.trim())
    .map(row => [row[uidCol].trim(), row]));
  const files = new Map(Array.from(rows, ([uid, row]) => [uid, row[fileCol]?.trim()])
    .filter(([, file]) => Boolean(file)));
  // Prewarm the artwork actually needed by this fixture. Regular home
  // matches use one atlas, while bowls warm the venue and their much smaller
  // endzone/round overlays instead of two unrelated 2048px team atlases.
  // All requests share the same bounded caches used during live play.
  let lastPregameSignature = '';
  let lastPregamePromise = Promise.resolve([]);
  let original = null, atlasWidth = 0, atlasHeight = 0;
  let preparedAtlas = null;
  let compositionBuffer = null;
  let previewBuffer = null;
  // Explicit exhibition choices take priority over automatic rivalries.
  // Keep competition IDs local to the art renderer, not the game schedule.
  function exhibitionArtChoice(context) {
    if (context?.previewBowl) return null;
    const explicit = context && Object.prototype.hasOwnProperty.call(context,'onlineVenue');
    const online = window.RBC27H2HGameplay?.active;
    if (!explicit && !online && (context?.cid || typeof window.RBC27ExhibitionVenue !== 'function')) return null;
    const value = explicit ? context.onlineVenue : null;
    const picked = explicit ? (value && value !== 'home' ? {uid:value,neutral:!/^\d+$/.test(String(value))} : null) : window.RBC27ExhibitionVenue?.();
    const key = picked && String(picked.uid);
    return key && files.has(key) ? {key, neutral: !!picked.neutral,
      cid: key.startsWith('bowl:') ? key.slice(5) : ''} : null;
  }
  // Rivalry venues have finished regular-season field tiles, unlike the bowl
  // atlases whose ordinary tiles can contain a placeholder school.
  function usesExhibitionPostseasonSlot(picked) {
    return Boolean(picked?.neutral && picked.key !== CFPA_VENUE && picked.key !== 'bowl:8000' &&
      picked.key !== 'rivalry:50:96' && picked.key !== 'rivalry:61:64' &&
      picked.key !== 'rivalry:141:142');
  }
  window.RBC27PreloadMatchArt = function (awayUid, homeUid, context) {
    const away = String(awayUid ?? '').trim();
    const home = String(homeUid ?? '').trim();
    if (!/^\d+$/.test(away) || !/^\d+$/.test(home)) return Promise.resolve([]);
    // Both college and high-school fields share the same weather overlays.
    void loadWeatherTiles();
    const proVenue = window.RBC27FranchiseMatch?.field(away,home);
    if (proVenue) return Promise.allSettled([sharedGenericAtlas(),franchiseTile(proVenue)]);
    const hs = window.RBC27HighSchools?.fieldTeam(home);
    if (hs && window.RBC27HighSchoolFields) {
      const key = 'hs-prewarm|' + window.RBC27HighSchoolFields.signature(hs);
      if (lastPregameSignature === key) return lastPregamePromise;
      lastPregameSignature = key;
      warmTiles.clear();
      preparedAtlas = null;
      releaseCompositionBuffers();
      const art = window.RBC27HighSchoolFields;
      const generated = () => Promise.allSettled([fetchAtlas(HIGH_SCHOOL_ATLAS),art.ready()]);
      lastPregamePromise = art.replacement(hs).then(async file => {
        if (file) {
          try { await fetchAtlas(file,true); return [{status:'fulfilled'}]; }
          catch (error) { console.warn('[Field] High-school replacement prewarm failed',error); }
        }
        return (await generated()).map(r =>
          r.status === 'fulfilled' ? {status:'fulfilled'} : {status:'rejected',reason:String(r.reason)});
      });
      return lastPregamePromise;
    }
    const picked = exhibitionArtChoice(context);
    if(context?.onlineVenue && context.onlineVenue !== 'home' && !picked)
      return Promise.reject(new Error('[Field] Unknown online venue '+context.onlineVenue));
    const cid = picked?.cid || (context?.cid == null ? '' : String(context.cid));
    const category = context?.category || '';
    const neutral = picked ? picked.neutral : Boolean(context?.neutral);
    const rivalryPair = [Number(away), Number(home)].sort((a, b) => a - b);
    const rivalry = 'rivalry:' + rivalryPair.join(':');
    const rivalryKey = !picked && !cid && files.has(rivalry) ? rivalry : null;
    const isFcsStitched = FCS_STITCHED_BOWLS.has(cid);
    const hostedTitle = !picked && CONFERENCE_LEADER_FIELD_CIDS.has(cid);
    const isConferenceField = hostedTitle || (!picked && cid === MAC_CHAMPIONSHIP_CID);
    const isVenue = picked ? picked.neutral : neutral || category === 'cc' || isPostseasonVenue(cid) || Boolean(rivalryKey) ||
      isFcsStitched || isConferenceField;
    const venue = picked?.key || (cid && isVenue && 'bowl:' + cid !== CFPA_VENUE && files.has('bowl:' + cid) ?
      'bowl:' + cid : rivalryKey);
    const style = isFcsStitched ? 1 : venue && !/^\d+$/.test(venue) ? lookupStyle(venue) : 1;
    const leader = hostedTitle &&
      typeof window.RBC27ConferenceTitleTopSeedUid === 'function' ?
      window.RBC27ConferenceTitleTopSeedUid(away, home) : null;
    const seedFile = leader != null ? files.get(String(leader)) : null;
    const baseFile = hostedTitle ? (seedFile || files.get(home)) :
      (venue && files.get(venue)) ||
      (isVenue && files.get('neutral')) || files.get(home);
    const isCfpa = picked?.key === CFPA_VENUE;
    const isFbsBowl = isCfpa || (cid && ((Number(cid) >= 1000 && Number(cid) < 4000) ||
      (Number(cid) >= 5000 && Number(cid) < 6000)));
    const key = [away, home, cid, category, neutral, venue || '',
      seedFile || '', ...(usesExhibitionPostseasonSlot(picked) ? ['exhibition-postseason'] : [])].join('|');
    if (key === lastPregameSignature) return lastPregamePromise;
    lastPregameSignature = key;
      warmTiles.clear();
    preparedAtlas = null;
    releaseCompositionBuffers();
    const names = [baseFile];
    // Only stitched venues require the home/away 2048px atlas endzones.
    if (isVenue && !isConferenceField && style !== 2 && style !== 3 &&
        !isFbsBowl) names.push(files.get(home), files.get(away));
    const unique = Array.from(new Set(names.filter(Boolean)));
    const tasks = unique.map(file => fetchAtlas(file, true));
    const extras = new Map();
    function preloadExtra(name, promise) {
      extras.set(name, tasks.length);
      tasks.push(promise);
    }
    if (isVenue && isFbsBowl && (style === 1 || style === 4)) {
      if (ROSE_BOWL_CIDS.has(cid))
        preloadExtra('rose', loadBowlOverlay(ROSE_BOWL_OVERLAY, 1300, 237));
      if (isCfpa || CFP_NY6_BOWLS.has(cid) || CFP_NATIONAL_TITLES.has(cid))
        preloadExtra('cfp', loadBowlOverlay(CFP_LOGO_OVERLAY, 30, 40));
      if (CFP_QUARTER_FINAL_CIDS.has(cid) || CFP_SEMIFINAL_CIDS.has(cid))
        preloadExtra('round', loadCfpRoundOverlay(cid));
      preloadExtra('homeEndzone', fetchTeamBowlEndzone(home, 'home'));
      preloadExtra('awayEndzone', fetchTeamBowlEndzone(away, 'away'));
    } else if (isVenue && style === 3) {
      preloadExtra('musicCity', fetchMusicCityOverlay());
    }
    lastPregamePromise = Promise.allSettled(tasks).then(results => {
      const ready = results.filter(result => result.status === 'fulfilled').length;
      console.info('[Field] Pregame art ready', ready, '/', tasks.length,
        'for', away, '@', home);
      // Build complex fields on the uniform screen, not on the kickoff frame.
      // All three source atlases are still available in these settled results,
      // even when the mobile 2-entry LRU has already evicted one.
      if (!tightBudget() && key === lastPregameSignature && original &&
          isVenue && !isConferenceField && style !== 2 &&
          results.length && results.every(result => result.status === 'fulfilled')) {
        const images = new Map(unique.map((file, index) => [file, results[index].value]));
        const base = images.get(baseFile);
        const extra = name => extras.has(name) ? results[extras.get(name)].value : null;
        try {
          let prepared = null;
          if (style === 3) {
            prepared = createMusicCityAtlas(base, extra('musicCity'), home, away);
          } else if (isFbsBowl && (style === 1 || style === 4)) {
            const nationalTitle = CFP_NATIONAL_TITLES.has(cid);
            const showCfpLogo = isCfpa || nationalTitle || CFP_NY6_BOWLS.has(cid);
            prepared = createBowlAtlas(base, extra('rose'), extra('round'),
              extra('homeEndzone'), extra('awayEndzone'), extra('cfp'),
              home, away, nationalTitle, showCfpLogo, isCfpa);
          } else if (!isFbsBowl) {
            prepared = createNeutralAtlas(base,
              images.get(files.get(home)) || null,
              images.get(files.get(away)) || null);
          }
          if (prepared) {
            const fieldUid = hostedTitle ?
              (leader != null && files.has(String(leader)) ? String(leader) : home) : null;
            const backgroundKey = fieldUid ||
              (venue && files.has(venue) ? venue :
                isVenue && files.has('neutral') ? 'neutral' : home);
            const signature = [away, home, cid, isVenue, backgroundKey, style,
              ...(usesExhibitionPostseasonSlot(picked) ? ['exhibition-postseason'] : []), 'normal'].join('|');
            if (key === lastPregameSignature && activeKey !== signature)
              preparedAtlas = { signature, canvas: prepared };
          }
        } catch (error) {
          console.warn('[Field] Pregame composition deferred to match load:', error);
        }
      }
      // Returning full allSettled results pinned up to three 16 MB images
      // for the entire uniform-screen lifetime. Expose only light statuses.
      return results.map(result => result.status === 'fulfilled' ?
        { status: 'fulfilled' } :
        { status: 'rejected', reason: String(result.reason) });
    });
    return lastPregamePromise;
  };
  window.RBC27FieldPreloadStatus = () => ({
    matchup: lastPregameSignature, cached: cachedImages.size,
    loading: loadingImages.size,
    prepared: preparedAtlas?.signature || null, active: activeKey
  });
  // Hold online loading screens until the correct native stadium texture
  // has actually completed its GPU upload, not just its image download.
  window.RBC27FieldMatchReady = (awayUid,homeUid,venue) => {
    const away=String(awayUid),home=String(homeUid);
    return !!lastMatch && String(lastMatch.away)===away &&
      String(lastMatch.home)===home &&
      String(activeKey||"").startsWith(away+"|"+home+"|") &&
      String(activeKey).endsWith("|normal") &&
      (!venue || venue==="home" || String(activeKey).split("|")[4]===String(venue));
  };
  // Exhibition normally announces the teams through the GameMaker console.
  // Online's H/H initialization can omit that announcement: explicitly apply
  // the known matchup once the real match room is live instead of waiting
  // indefinitely for a log line that never arrives.
  window.RBC27EnsureOnlineMatchField = async (awayUid,homeUid,venue) => {
    const away=String(awayUid),home=String(homeUid);
    if (!/^\d+$/.test(away) || !/^\d+$/.test(home) ||
        !files.has(away) || !files.has(home)) {
      throw new Error('[Field] Online match has invalid team field mapping '+away+' @ '+home);
    }
    if(window.RBC27FieldMatchReady(away,home,venue))return true;
    // Keep a matching native log's context; H/H league games use a regular
    // host stadium when the engine did not announce any neutral-site CID.
    const context=venue && venue !== 'home' ? {onlineVenue:venue} :
      lastMatch && String(lastMatch.away)===away &&
      String(lastMatch.home)===home ? lastMatch.context : {onlineVenue:'home'};
    lastMatch={away,home,context,retries:0};
    const request=++latestRequest;
    await applyMatch(away,home,context,request);
    return window.RBC27FieldMatchReady(away,home,venue);
  };


  // Empty style retains legacy neutral behavior (style 1). Style 2 skips
  // all endzone replacement; 3 uses Music City masks; 4 currently equals 1.
  function lookupStyle(key) {
    const value = styleCol >= 0 ? rows.get(key)?.[styleCol]?.trim() : '';
    return /^[1-4]$/.test(value || '') ? Number(value) : 1;
  }

  function parseColor(value) {
    const code = (value || '').trim().replace(/^[$#]/, '');
    return /^[a-f0-9]{6}$/i.test(code) ? '#' + code.toUpperCase() : null;
  }

  // Team-specific colors for special overlays: color = magenta mask,
  // color2 = green mask. These are always read from lookup.csv.
  function teamColors(uid) {
    const row = rows.get(uid);
    const primary = row ? parseColor(row[colorCol]) : null;
    const secondary = row ? parseColor(row[color2Col]) : null;
    if (!primary || !secondary) {
      console.warn('[Field] Missing color/color2 for UID ' + uid +
        '; using white for missing values.');
    }
    return { primary: primary || '#FFFFFF', secondary: secondary || '#FFFFFF' };
  }

  function bowlEndzoneName(uid) {
    const value = endzoneCol >= 0 ? rows.get(uid)?.[endzoneCol]?.trim() : '';
    return /^[A-Z0-9]+_ez_bowl\.png$/.test(value || '') ? value : null;
  }

  async function fetchTeamBowlEndzone(uid, role) {
    const file = bowlEndzoneName(uid);
    if (!file) {
      console.warn('[Field] No bowl endzone asset for ' + role + ' UID ' + uid);
      return null;
    }
    try {
      return await loadBowlImage(ENDZONE_ROOT + encodeURIComponent(file), null, 40);
    } catch (error) {
      console.warn('[Field] Failed bowl endzone ' + file + ':', error);
      return null;
    }
  }

  // Keep matchup messages buffered throughout slow GameMaker boot. A
  // 30-second deadline previously disabled all field changes permanently.
  let nextProgressLog = Date.now() + 30000;
  while (!refreshGpuAtlas()) {
    if (Date.now() >= nextProgressLog) {
      originals.info.call(console, '[Field] Still waiting for GameMaker atlas; field switching remains queued.');
      nextProgressLog = Date.now() + 30000;
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  console.log('[Field] GameMaker field texture is ready.');

  // GameMaker keeps the decoded atlas Image for the whole session, and
  // texSubImage2D only changes the GPU copy. Draw from that Image instead of
  // holding a second 2048x2048 canvas copy (~16 MB on phones).
  original = resource.Image;
  atlasWidth = resource._C_1;
  atlasHeight = resource._D_1;

  // A single reusable composition canvas avoids allocating a new 16 MB
  // backing store (and later garbage-collecting it) on each field change.
  // The preview has its own canvas so drawing a preview never overwrites
  // the source atlas while it is being copied.
  function releaseCompositionBuffers() {
    if (preparedAtlas) return;
    if (compositionBuffer) {
      compositionBuffer.width = compositionBuffer.height = 1;
      compositionBuffer = null;
    }
    if (previewBuffer) {
      previewBuffer.width = previewBuffer.height = 1;
      previewBuffer = null;
    }
  }
  function reusableAtlas(preview = false) {
    // Every new composition reuses the pixels, invalidating any earlier
    // pregame result that pointed at this buffer.
    if (!preview) preparedAtlas = null;
    let canvas = preview ? previewBuffer : compositionBuffer;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = atlasWidth;
      canvas.height = atlasHeight;
      if (preview) previewBuffer = canvas;
      else compositionBuffer = canvas;
    }
    return canvas;
  }
  function resetAtlas(canvas, background) {
    const ctx = canvas.getContext('2d');
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 'copy' replaces transparent pixels as well, preventing old masks and
    // art from surviving into the new field's transparent regions.
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(background.tile ? background.base : background, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    if (background.tile) {
      ctx.imageSmoothingEnabled = false;
      for (const row of OVERLAY_FIELD_ROWS) {
        ctx.clearRect(FIELD_TILE_X, row, FIELD_TILE_WIDTH, FIELD_TILE_HEIGHT);
        ctx.drawImage(background.tile, FIELD_TILE_X, row);
      }
    }
    return ctx;
  }

  // The home team supplies the LEFT slot and the away team the RIGHT slot.
  // Keep source and destination rows aligned for the five team-field variants.
  // Separately copy the REGULAR field artwork to the bowl/championship slot:
  // that slot is located at y=1481 rather than within the five regular rows.
  function overlayEndzone(targetCtx, sourceImage, rect) {
    if (sourceImage.tile) {
      // Standalone school designs are field 1, cropped at x=1.
      for (const row of OVERLAY_FIELD_ROWS) {
        targetCtx.drawImage(sourceImage.tile,
          rect.x - FIELD_TILE_X, rect.y - FIRST_FIELD_ROW, rect.w, rect.h,
          rect.x, rect.y + row - FIRST_FIELD_ROW, rect.w, rect.h);
      }
      return;
    }
    for (const row of FIELD_ROWS) {
      const y = rect.y + row - FIRST_FIELD_ROW;
      targetCtx.drawImage(
        sourceImage, rect.x, y, rect.w, rect.h,
        rect.x, y, rect.w, rect.h
      );
    }

    // Source: x=52/1153, y=277..445 on the team's normal field.
    // Destination: same x, y=1481..1649 on the neutral championship field.
    targetCtx.drawImage(
      sourceImage, rect.x, rect.y, rect.w, rect.h,
      rect.x, CHAMPIONSHIP_ENDZONE_Y, rect.w, rect.h
    );
  }

  function createNeutralAtlas(background, homeImage, awayImage) {
    const composed = reusableAtlas();
    const ctx = resetAtlas(composed, background);
    if (homeImage) overlayEndzone(ctx, homeImage, LEFT_ENDZONE);
    if (awayImage) overlayEndzone(ctx, awayImage, RIGHT_ENDZONE);
    return composed;
  }

  // Recolor exact magenta with lookup color and exact green with lookup color2.
  // The left half belongs to the
  // home team, the right half to the away team. All other pixels stay clear.
  function createMusicCityAtlas(background, overlayImage, homeUid, awayUid) {
    const composed = reusableAtlas();
    const ctx = resetAtlas(composed, background);

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = overlayImage.naturalWidth;
    maskCanvas.height = overlayImage.naturalHeight;
    const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    maskCtx.drawImage(overlayImage, 0, 0);
    const pixels = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
    const home = teamColors(homeUid);
    const away = teamColors(awayUid);
    function rgb(hex) {
      return [parseInt(hex.slice(1, 3), 16),
              parseInt(hex.slice(3, 5), 16),
              parseInt(hex.slice(5, 7), 16)];
    }
    const palettes = [
      { pink: rgb(home.primary), green: rgb(home.secondary) },
      { pink: rgb(away.primary), green: rgb(away.secondary) }
    ];
    const data = pixels.data;
    for (let y = 0; y < maskCanvas.height; y++) {
      for (let x = 0; x < maskCanvas.width; x++) {
        const i = (y * maskCanvas.width + x) * 4;
        if (!data[i + 3]) continue;
        const pink = data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 255;
        const green = data[i] === 0 && data[i + 1] === 255 && data[i + 2] === 0;
        if (!pink && !green) continue;
        const color = palettes[x < maskCanvas.width / 2 ? 0 : 1][pink ? 'pink' : 'green'];
        data[i] = color[0];
        data[i + 1] = color[1];
        data[i + 2] = color[2];
      }
    }
    maskCtx.putImageData(pixels, 0, 0);
    // Keep all atlas field variants coherent, including the separate bowl
    // field at y=1448 whose endzones start at y=1481.
    for (const y of OVERLAY_FIELD_ROWS) ctx.drawImage(maskCanvas, 0, y);
    return composed;
  }

  // New bowl overlays have opaque green #17C823 for HOME and magenta #BA07AA
  // for AWAY. Unlike Music City these are NOT secondary team colors.
  function colorizeBowlMask(image, homeUid, awayUid) {
    const tile = document.createElement('canvas');
    tile.width = image.naturalWidth;
    tile.height = image.naturalHeight;
    const context = tile.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, tile.width, tile.height);
    const home = teamColors(homeUid).primary;
    const away = teamColors(awayUid).primary;
    const rgb = hex => [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16)
    ];
    const homeRgb = rgb(home);
    const awayRgb = rgb(away);
    for (let i = 0; i < pixels.data.length; i += 4) {
      if (pixels.data[i + 3] === 0) continue;
      const r = pixels.data[i], g = pixels.data[i + 1], b = pixels.data[i + 2];
      const target = r === 23 && g === 200 && b === 35 ? homeRgb :
        r === 186 && g === 7 && b === 170 ? awayRgb : null;
      if (!target) continue;
      pixels.data[i] = target[0];
      pixels.data[i + 1] = target[1];
      pixels.data[i + 2] = target[2];
      pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    return tile;
  }


  // Shrink long team lettering without discarding whole source columns.
  // High-quality sampling retains thin borders; snap back to the original
  // opaque palette to avoid translucent/blurred intermediate colors.
  const bowlLogoRasterCache = new WeakMap();
  function rasterizeBowlLogo(image, targetLength, targetWidth, direction) {
    const length = Math.max(1, Math.round(targetLength));
    const width = Math.max(1, Math.round(targetWidth));
    const cacheKey = length + ':' + width + ':' + direction;
    let imageCache = bowlLogoRasterCache.get(image);
    if (!imageCache) {
      imageCache = new Map();
      bowlLogoRasterCache.set(image, imageCache);
    }
    if (imageCache.has(cacheKey)) return imageCache.get(cacheKey);

    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = image.naturalWidth;
    sourceCanvas.height = image.naturalHeight;
    const originalCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    originalCtx.imageSmoothingEnabled = false;
    originalCtx.drawImage(image, 0, 0);
    const sourcePixels = originalCtx.getImageData(
      0, 0, sourceCanvas.width, sourceCanvas.height).data;
    const palette = new Map();
    for (let i = 0; i < sourcePixels.length; i += 4) {
      if (sourcePixels[i + 3] < 16) continue;
      const color = (sourcePixels[i] << 16) |
        (sourcePixels[i + 1] << 8) | sourcePixels[i + 2];
      if (!palette.has(color)) palette.set(color, [
        sourcePixels[i], sourcePixels[i + 1], sourcePixels[i + 2]
      ]);
    }
    const colors = [...palette.values()];

    // Resize before rotating. This also keeps the lettering around 40px
    // across the endzone instead of reducing it to a skinny 12-16px strip.
    const reduced = document.createElement('canvas');
    reduced.width = length;
    reduced.height = width;
    const reducedCtx = reduced.getContext('2d', { willReadFrequently: true });
    reducedCtx.imageSmoothingEnabled = true;
    reducedCtx.imageSmoothingQuality = 'high';
    reducedCtx.drawImage(image, 0, 0, length, width);
    const reducedPixels = reducedCtx.getImageData(0, 0, length, width);
    const pixels = reducedPixels.data;
    for (let p = 0; p < pixels.length; p += 4) {
      if (pixels[p + 3] < 24 || colors.length === 0) {
        pixels[p + 3] = 0;
        continue;
      }
      let chosen = colors[0];
      let nearest = Infinity;
      for (const rgb of colors) {
        const dr = pixels[p] - rgb[0];
        const dg = pixels[p + 1] - rgb[1];
        const db = pixels[p + 2] - rgb[2];
        const distance = dr * dr + dg * dg + db * db;
        if (distance < nearest) {
          nearest = distance;
          chosen = rgb;
        }
      }
      pixels[p] = chosen[0];
      pixels[p + 1] = chosen[1];
      pixels[p + 2] = chosen[2];
      pixels[p + 3] = 255;
    }

    // Rotate by addressing pixels directly, not by a fractional canvas
    // transform that can remove another outline column.
    const rotated = document.createElement('canvas');
    rotated.width = width;
    rotated.height = length;
    const rotatedCtx = rotated.getContext('2d', { willReadFrequently: true });
    const rotatedPixels = rotatedCtx.getImageData(0, 0, width, length);
    for (let x = 0; x < length; ++x) {
      for (let y = 0; y < width; ++y) {
        const from = (y * length + x) * 4;
        const rx = direction > 0 ? width - 1 - y : y;
        const ry = direction > 0 ? x : length - 1 - x;
        const to = (ry * width + rx) * 4;
        for (let channel = 0; channel < 4; ++channel) {
          rotatedPixels.data[to + channel] = pixels[from + channel];
        }
      }
    }
    rotatedCtx.putImageData(rotatedPixels, 0, 0);
    imageCache.set(cacheKey, rotated);
    return rotated;
  }

  function stampBowlEndzone(ctx, rect, image, cfpLogo, showCfpLogo, direction) {
    const edge = 3;
    const gap = 4;
    const cfpLength = showCfpLogo && cfpLogo ? CFP_BADGE_LENGTH : 0;
    const teamLength = image ? Math.max(1, rect.h - 2 * edge -
      cfpLength - (cfpLength ? gap : 0)) : 0;
    const total = teamLength + cfpLength + (image && cfpLength ? gap : 0);
    let y = Math.round(rect.y + (rect.h - total) / 2);
    const centerX = rect.x + Math.floor(rect.w / 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    if (image) {
      const logo = rasterizeBowlLogo(image, teamLength,
        Math.min(image.naturalHeight, rect.w - 2 * edge), direction);
      ctx.drawImage(logo, Math.round(centerX - logo.width / 2), y);
      y += teamLength + (cfpLength ? gap : 0);
    }
    if (cfpLength) {
      const badge = rasterizeBowlLogo(cfpLogo, cfpLength,
        Math.min(CFP_BADGE_WIDTH, rect.w - 2 * edge), direction);
      ctx.drawImage(badge, Math.round(centerX - badge.width / 2), y);
    }
    ctx.restore();
  }


  // FBS bowl field atlases now contain the home/away placeholder colors
  // DIRECTLY in their own endzone pixels, so each venue retains its native
  // endzone outline instead of receiving a fixed-size mask.
  // Only visit the six field tile regions; leave unrelated atlas sprites alone.
  function recolorBowlFieldPixels(ctx, homeUid, awayUid, blackEndzones = false) {
    const primaryRgb = hex => [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16)
    ];
    // The CFP title uses the SAME exact-mask recolor as other FBS bowls,
    // but maps both team placeholders to black. Preserve the atlas art,
    // markings and venue-specific endzone shapes around those pixels.
    const homeRgb = blackEndzones ? [0, 0, 0] : primaryRgb(teamColors(homeUid).primary);
    const awayRgb = blackEndzones ? [0, 0, 0] : primaryRgb(teamColors(awayUid).primary);
    for (const fieldRow of OVERLAY_FIELD_ROWS) {
      const tile = ctx.getImageData(0, fieldRow, FIELD_TILE_WIDTH, FIELD_TILE_HEIGHT);
      const pixels = tile.data;
      let changed = false;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] === 0) continue;
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        const color = r === 23 && g === 200 && b === 35 ? homeRgb :
          r === 186 && g === 7 && b === 170 ? awayRgb : null;
        if (!color) continue;
        pixels[i] = color[0];
        pixels[i + 1] = color[1];
        pixels[i + 2] = color[2];
        changed = true;
      }
      if (changed) ctx.putImageData(tile, 0, fieldRow);
    }
  }


  // The CFP's separate quarterfinal/semifinal artwork is painted into the
  // atlas, not rendered as a screen overlay. Missing optional art does not
  // replace the venue with a fallback or hide the normal team endzones.
  async function loadCfpRoundOverlay(cid) {
    const key = String(cid);
    const names = CFP_QUARTER_FINAL_CIDS.has(key) ?
      [CFP_QUARTER_FINAL_OVERLAY] :
      CFP_SEMIFINAL_CIDS.has(key) ? CFP_SEMIFINAL_OVERLAYS : [];
    for (const name of names) {
      let image;
      try {
        image = await loadBowlOverlay(name);
      } catch (error) {
        continue;
      }
      const tile = image.naturalWidth === FIELD_TILE_WIDTH &&
        image.naturalHeight === FIELD_TILE_HEIGHT;
      const atlas = image.naturalWidth === atlasWidth &&
        image.naturalHeight === atlasHeight;
      if (!tile && !atlas) {
        console.warn('[Field] CFP round overlay ' + name +
          ' must be 1300x237 (field tile) or ' +
          atlasWidth + 'x' + atlasHeight + ' (full atlas)');
        return null;
      }
      return image;
    }
    if (names.length) console.warn('[Field] No CFP round overlay for CID ' + cid +
      '; add html5game/fields/overlays/' + names[0]);
    return null;
  }

  function createBowlAtlas(background, roseImage, roundImage, homeImage,
                           awayImage, cfpImage, homeUid, awayUid, isNationalTitle,
                           showCfpLogo, regularCfpa = false) {
    const composed = reusableAtlas();
    const ctx = resetAtlas(composed, background);
    ctx.imageSmoothingEnabled = false;
    // Recolor only the colored placeholder pixels already in the venue atlas.
    // For CFP title games both placeholders become black, preserving the
    // original endzone geometry instead of painting a rectangular block.
    if (!regularCfpa) recolorBowlFieldPixels(ctx, homeUid, awayUid, isNationalTitle);
    const rose = roseImage ? colorizeBowlMask(roseImage, homeUid, awayUid) : null;
    const roundIsAtlas = Boolean(roundImage && roundImage.naturalWidth === atlasWidth &&
      roundImage.naturalHeight === atlasHeight);
    if (roundIsAtlas) ctx.drawImage(roundImage, 0, 0);
    for (const fieldRow of (regularCfpa ? FIELD_ROWS : OVERLAY_FIELD_ROWS)) {
      if (rose) ctx.drawImage(rose, BOWL_ENDZONE_X_OFFSET, fieldRow);
      if (roundImage && !roundIsAtlas) ctx.drawImage(roundImage, 0, fieldRow);
      for (const [rect, image, direction] of [
        [LEFT_ENDZONE, homeImage, -1], [RIGHT_ENDZONE, awayImage, 1]
      ]) {
        const actual = {
          x: rect.x + BOWL_ENDZONE_X_OFFSET,
          y: rect.y + fieldRow - FIRST_FIELD_ROW,
          w: rect.w, h: rect.h
        };
        // CFPA ships blank grass endzones rather than the FBS exact-color masks.
        // Fill only their interior; keep the custom sidelines and field markings.
        if (regularCfpa) {
          ctx.fillStyle = teamColors(direction === -1 ? homeUid : awayUid).primary;
          ctx.fillRect(actual.x, actual.y, actual.w - 1, actual.h);
        }
        stampBowlEndzone(ctx, actual, image, cfpImage, showCfpLogo, direction);
      }
    }
    return composed;
  }

  // Exhibition uses the ordinary field sprites even when a neutral venue is
  // selected. Copy the completed postseason tile into every regular slot so
  // the venue's placeholder school art never appears, in any field condition.
  // The console bowl preview uses this same display transformation.
  function makeBowlPreviewAtlas(source) {
    if (source.tile) return source; // already stamped into every native slot
    const preview = reusableAtlas(true);
    const ctx = resetAtlas(preview, source);
    ctx.imageSmoothingEnabled = false;
    for (const row of FIELD_ROWS) {
      ctx.drawImage(source,
        0, CHAMPIONSHIP_FIELD_ROW, FIELD_TILE_WIDTH, FIELD_TILE_HEIGHT,
        0, row, FIELD_TILE_WIDTH, FIELD_TILE_HEIGHT);
    }
    return preview;
  }

  async function loadMapped(file, key, request, weatherLayers) {
    try {
      const img = await fetchAtlas(file);
      if (request !== latestRequest) return null;
      uploadAtlas(img, weatherLayers);
      activeKey = key;
      console.log(`[Field] ${key} → ${file}`);
      return true;
    } catch (error) {
      console.error(`[Field] Failed to load ${file}`, error);
      return false;
    }
  }

  async function applyMatch(awayUid, homeUid, context, request) {
    // Pro fixtures use temporary exhibition teams. Resolve their art before
    // the school fallback and discard late results after exit or a new match.
    const franchise = window.RBC27FranchiseMatch;
    const venue = franchise?.field(awayUid,homeUid);
    if (venue) {
      const key = 'pro|'+awayUid+'|'+homeUid+'|'+venue.neutral+'|'+(venue.midfield || '');
      if (activeKey === key) return;
      const current = () => request === latestRequest && franchise.field(awayUid,homeUid) === venue;
      try {
        const [base,tile,weather] = await Promise.all([
          sharedGenericAtlas(),franchiseTile(venue),loadWeatherTiles()
        ]);
        if (!current()) return;
        uploadAtlas({base,tile,proRows:franchise.hashRows},weather);
        activeKey = key;
        return;
      } catch (error) {
        if (!current()) return;
        console.warn('[Field] Franchise artwork unavailable, using generated field',error);
      }
    }
    // High schools use the home team's mapped standalone tile or legacy atlas; otherwise
    // generate the home school's endzones and midfield on the shared atlas.
    if (window.RBC27HighSchools && window.RBC27HighSchools.active()) {
      const team = window.RBC27HighSchools.fieldTeam(homeUid);
      const art = window.RBC27HighSchoolFields;
      const key = String(awayUid)+'|'+String(homeUid)+'|hs|'+(team && art?art.signature(team):'generic')+'|normal';
      preparedAtlas = null;
      const weatherLayers = await loadWeatherTiles();
      if (request !== latestRequest) return;
      try {
        if (!team || !art) throw new Error('High school team or field module unavailable');
        const file = await art.replacement(team);
        if (request !== latestRequest) return;
        if (file) {
          const customKey = key+'|'+file;
          if (activeKey === customKey) return;
          const loaded = await loadMapped(file,customKey,request,weatherLayers);
          if (request !== latestRequest || loaded) return;
          console.warn('[Field] High-school replacement failed; generating '+team.name);
        }
        if (activeKey === key) return;
        const [base] = await Promise.all([fetchAtlas(HIGH_SCHOOL_ATLAS),art.ready()]);
        if (request !== latestRequest) return;
        const composed = reusableAtlas();
        const ctx = resetAtlas(composed,base);
        // Bowl-style geometry, preserving the existing surrounding atlas art.
        art.decorate(ctx,team,{left:LEFT_ENDZONE,right:RIGHT_ENDZONE,
          firstRow:FIRST_FIELD_ROW,bowlRow:CHAMPIONSHIP_FIELD_ROW,rows:OVERLAY_FIELD_ROWS});
        uploadAtlas(composed, weatherLayers);
        activeKey = key;
        console.info('[Field] Generated high school field for '+team.name);
      } catch (error) {
        if (request !== latestRequest) return;
        console.warn('[Field] High school field generation failed; using generic field',error);
        const loaded = await loadMapped(HIGH_SCHOOL_ATLAS,key+'|fallback',request,weatherLayers);
        if (loaded === false && request === latestRequest && original) {
          uploadAtlas(original, weatherLayers);activeKey=key+'|fallback';
        }
      } finally {
        if (request === latestRequest) releaseCompositionBuffers();
      }
      return;
    }
    const picked = exhibitionArtChoice(context);
    const cid = picked?.cid || context?.cid || null;
    const category = context?.category || '';
    const neutral = picked ? picked.neutral : Boolean(context?.neutral);
    const previewBowl = Boolean(context?.previewBowl);
    const exhibitionPostseason = usesExhibitionPostseasonSlot(picked);
    const displayAtlas = source => (previewBowl || exhibitionPostseason) ? makeBowlPreviewAtlas(source) : source;

    // Regular-season neutral-site rivalry overrides, regardless of home/away
    // order. A real bowl/championship CID takes priority over rivalry artwork.
    const rivalryPair = [Number(awayUid), Number(homeUid)].sort((a, b) => a - b);
    const possibleRivalryKey = `rivalry:${rivalryPair[0]}:${rivalryPair[1]}`;
    // A user-selected venue is resolved by the same rule as pregame warming.
    const venueKey = picked?.key || null;
    const rivalryKey = !venueKey && !cid && files.has(possibleRivalryKey) ? possibleRivalryKey : null;

    const isFcsStitchedBowl = FCS_STITCHED_BOWLS.has(String(cid));
    const isSeededConferenceTitle = !picked && CONFERENCE_LEADER_FIELD_CIDS.has(String(cid));
    const isMacChampionship = !picked && String(cid) === MAC_CHAMPIONSHIP_CID;
    const useUnalteredConferenceField = isSeededConferenceTitle || isMacChampionship;
    const isVenueGame = picked ? picked.neutral : neutral || category === 'cc' || isPostseasonVenue(cid) || Boolean(rivalryKey) ||
      isFcsStitchedBowl || useUnalteredConferenceField;
    const competitionKey = cid && isVenueGame && `bowl:${cid}` !== CFPA_VENUE ? `bowl:${cid}` : null;
    const preferredKey = venueKey || competitionKey || rivalryKey;
    const style = isFcsStitchedBowl ? 1 : preferredKey && !/^\d+$/.test(preferredKey) ? lookupStyle(preferredKey) : 1;
    const specificFile = preferredKey ? files.get(preferredKey) : null;
    // Conference championship teams are not always shown in seed order.
    // Look up the top team from live league standings when available.
    const fieldUid = isSeededConferenceTitle ? conferenceHost(awayUid, homeUid) : null;
    const backgroundKey = venueKey || fieldUid ||
      (specificFile ? preferredKey :
        isVenueGame && files.has('neutral') ? 'neutral' : homeUid);
    const signature = [awayUid, homeUid, cid || '', isVenueGame, backgroundKey, style,
      ...(exhibitionPostseason ? ['exhibition-postseason'] : []), previewBowl ? 'preview' : 'normal'].join('|');
    if (signature === activeKey) { warmTiles.clear(); return; }
    const weatherLayers = await loadWeatherTiles();
    if (request !== latestRequest) return;
    const uploadMatchAtlas = source => uploadAtlas(source, weatherLayers);

    // The uniform screen may already have built the exact venue atlas.
    // One GPU upload replaces three downloads and a CPU recolor/stitch pass.
    if (!previewBowl && preparedAtlas?.signature === signature) {
      try {
        uploadMatchAtlas(displayAtlas(preparedAtlas.canvas));
        preparedAtlas = null;
        releaseCompositionBuffers();
        activeKey = signature;
        warmTiles.clear();
        console.info('[Field] Applied precomposed pregame field for', awayUid, '@', homeUid);
        return;
      } catch (error) {
        console.warn('[Field] Pregame atlas upload deferred; retrying normal path:', error);
      }
    }

    preparedAtlas = null;
    try {
      let background;
      let usedKey = null;
      let usedFile = null;
      // A missing or broken specific venue texture must not break the match.
      // For neutral games, prefer the shared neutral background over the
      // home-team field, so both custom endzones remain at a neutral venue.
      const candidates = [venueKey, fieldUid, preferredKey, isVenueGame ? 'neutral' : null, homeUid]
        .filter((key, i, list) => key && files.has(key) && list.indexOf(key) === i);
      for (const key of candidates) {
        const file = files.get(key);
        try {
          background = await fetchAtlas(file);
          usedKey = key;
          usedFile = file;
          break;
        } catch (error) {
          console.warn(`[Field] Venue texture ${key} (${file}) unavailable; trying next option.`, error);
        }
      }
      if (!background) {
        background = original;
        usedKey = 'original';
        usedFile = 'original GameMaker atlas';
      }
      if (request !== latestRequest) return;

      if (!isVenueGame) {
        uploadMatchAtlas(displayAtlas(background));
        activeKey = signature;
        console.log(`[Field] Home field ${homeUid} → ${usedFile}`);
        return;
      }

      if (useUnalteredConferenceField) {
        // MAC's built-in endzones and the six top-seed-hosted conference
        // championship fields stay completely untouched: no team endzone
        // sprites, copying, overlays or recoloring.
        uploadMatchAtlas(displayAtlas(background));
        activeKey = signature;
        console.log('[Field] Conference title ' + cid + ': field ' + usedFile +
          (isSeededConferenceTitle ? ' (standings #1 team ' + fieldUid + ')' :
            ' (MAC championship artwork)') + ', no endzone overlays');
        return;
      }

      if (style === 2) {
        // Venue artwork already contains the complete end zones.
        uploadMatchAtlas(displayAtlas(background));
        activeKey = signature;
        console.log(`[Field] Venue ${preferredKey || 'neutral'}: ${usedFile}, style 2 (unmodified endzones)`);
        return;
      }

      if (style === 3) {
        try {
          const overlay = await fetchMusicCityOverlay();
          if (request !== latestRequest) return;
          const composed = createMusicCityAtlas(background, overlay, homeUid, awayUid);
          uploadMatchAtlas(displayAtlas(composed));
          activeKey = signature;
          console.log(`[Field] Venue CID ${cid || 'none'}: ${usedFile}, style 3 (Music City team-color overlay), home ${homeUid}, away ${awayUid}`);
        } catch (error) {
          if (request !== latestRequest) return;
          console.error('[Field] Music City overlay unavailable, showing original venue texture:', error);
          uploadMatchAtlas(displayAtlas(background));
          activeKey = signature;
        }
        return;
      }

      // All FBS bowls use their dedicated 40px artwork, not stitched atlases.
      // CFP NY6 venues show both logos with team-colored endzones; only the
      // CFP national title game uses black endzones.
      // FCS Championship 4000 and Celebration Bowl 4001 both stay on the
      // original stitched-team-atlas system below.
      const bowlNumber = Number(cid);
      const isCfpa = picked?.key === CFPA_VENUE;
    const isFbsBowl = isCfpa || (cid && ((bowlNumber >= 1000 && bowlNumber < 4000) ||
        (bowlNumber >= 5000 && bowlNumber < 6000)));
      if (isFbsBowl && (style === 1 || style === 4)) {
        const nationalTitle = CFP_NATIONAL_TITLES.has(String(cid));
        const isRose = ROSE_BOWL_CIDS.has(String(cid));
        const showCfpLogo = isCfpa || nationalTitle || CFP_NY6_BOWLS.has(String(cid));
        try {
          const [roseImage, roundImage, cfpImage, homeImage, awayImage] = await Promise.all([
            isRose ? loadBowlOverlay(ROSE_BOWL_OVERLAY, 1300, 237) : Promise.resolve(null),
            loadCfpRoundOverlay(cid),
            showCfpLogo ? loadBowlOverlay(CFP_LOGO_OVERLAY, 30, 40) : Promise.resolve(null),
            fetchTeamBowlEndzone(homeUid, 'home'),
            fetchTeamBowlEndzone(awayUid, 'away')
          ]);
          if (request !== latestRequest) return;
          const composed = createBowlAtlas(background, roseImage, roundImage, homeImage,
            awayImage, cfpImage, homeUid, awayUid, nationalTitle, showCfpLogo, isCfpa);
          uploadMatchAtlas(displayAtlas(composed));
          activeKey = signature;
          console.log('[Field] FBS bowl CID ' + cid + ': ' + usedFile +
            ', team endzone assets, ' + (nationalTitle ? 'black CFP national title' :
              isRose ? 'Rose Bowl sideline overlay and field recolor' : 'field texture recolored directly') +
            (roundImage ? ', CFP round overlay baked in' : ''));
        } catch (error) {
          if (request !== latestRequest) return;
          console.error('[Field] FBS bowl artwork unavailable; showing venue background:', error);
          uploadMatchAtlas(displayAtlas(background));
          activeKey = signature;
        }
        return;
      }

      // FCS championship / Celebration Bowl and other neutral-site games
      // retain the original copy-from-team-field compositor.
      const loadEndzone = async (uid, role) => {
        const teamFile = files.get(uid);
        if (!teamFile) {
          console.warn(`[Field] No ${role} team texture for UID ${uid}; leaving base endzone.`);
          return null;
        }
        try {
          return await fetchAtlas(teamFile);
        } catch (error) {
          console.warn(`[Field] ${role} endzone unavailable for UID ${uid}:`, error);
          return null;
        }
      };
      const [homeImage, awayImage] = await Promise.all([
        loadEndzone(homeUid, 'home'), loadEndzone(awayUid, 'away')
      ]);
      if (request !== latestRequest) return;

      const composed = createNeutralAtlas(background, homeImage, awayImage);
      uploadMatchAtlas(displayAtlas(composed));
      activeKey = signature;
      console.log(`[Field] Neutral CID ${cid || 'none'}: ${usedKey} (${usedFile}), ` +
        `home endzone UID ${homeUid} (${homeImage ? files.get(homeUid) : 'unavailable'}), ` +
        `away endzone UID ${awayUid} (${awayImage ? files.get(awayUid) : 'unavailable'}), ` +
        `style ${style}, championship endzones at y=${CHAMPIONSHIP_ENDZONE_Y}`);
    } catch (error) {
      if (request !== latestRequest) return;
      console.error('[Field] Match atlas failed; scheduling recovery.', error);
      activeKey = null;
      // Preserve the intended field if WebGL temporarily disappears or an
      // asset upload is interrupted. A newer matchup cancels this retry.
      if (lastMatch) {
        const current = lastMatch;
        current.retries++;
        // Do not give up after three failures: slow devices can temporarily
        // lose their WebGL atlas during scene transitions. Only the latest
        // matchup may retry, and back off to avoid hammering bad assets.
        const retryDelay = Math.min(15000, 1200 * Math.min(current.retries, 10));
        setTimeout(() => {
          if (request !== latestRequest || lastMatch !== current) return;
          const next = ++latestRequest;
          void applyMatch(current.away,current.home,current.context,next);
        }, retryDelay);
      }
    } finally {
      // GPU upload copies the pixels synchronously; no full-size scratch
      // canvases need to survive the match. Never clear a newer prewarm.
      if (request === latestRequest) {
        warmTiles.clear();
        releaseCompositionBuffers();
      }
    }
  }

  // Process messages captured before GameMaker finished initializing.
  handleConsoleMessage = function (args) {
    const message = args.filter(arg => typeof arg === 'string').join(' ');
    const matchContext = message.match(/\[Field\] Match CID:\s*(\d+|none);\s*Neutral:\s*(true|false);\s*Category:\s*([^\s;]*)/i);
    if (matchContext) {
      pendingContext = {
        cid: matchContext[1].toLowerCase() === 'none' ? null : matchContext[1],
        neutral: matchContext[2].toLowerCase() === 'true',
        category: matchContext[3].toLowerCase()
      };
      return;
    }
    const oldBowl = message.match(/\[Field\] Bowl CID:\s*(\d+|none)\b/i);
    if (oldBowl) {
      if (!pendingContext) pendingContext = {
        cid: oldBowl[1].toLowerCase() === 'none' ? null : oldBowl[1],
        neutral: oldBowl[1].toLowerCase() !== 'none',
        category: 'b'
      };
      return;
    }
    const match = message.match(/Team\s+(\d+)\s*@\s*Team\s+(\d+)/i);
    if (!match) return;
    const context = pendingContext;
    pendingContext = null;
    lastMatch = {away:match[1],home:match[2],context:context,retries:0};
    const request = ++latestRequest;
    void applyMatch(match[1], match[2], context, request);
  };
  for (const args of startupConsoleMessages) handleConsoleMessage(args);
  startupConsoleMessages.length = 0;

  // In any live regular-season game, force a bowl preview in the visible
  // field sprite without advancing the schedule or changing game state.
  // Example: await window.forceBowlField(1000, 141, 142)
  // Arguments are bowl CID, away team UID, home team UID.
  bootstrap.impl = async (cid, awayUid, homeUid) => {
    const id = String(cid ?? '').trim();
    const away = String(awayUid ?? '').trim();
    const home = String(homeUid ?? '').trim();
    if (!/^\d+$/.test(id) || !rows.has('bowl:' + id) ||
        !/^\d+$/.test(away) || !/^\d+$/.test(home) ||
        !rows.has(away) || !rows.has(home)) {
      console.error('[Field] Invalid bowl/team IDs; example: forceBowlField(1000, 141, 142)');
      return false;
    }
    pendingContext = null;
    const context = { cid: id, neutral: true, category: 'b', previewBowl: true };
    lastMatch = {away:away,home:home,context:context,retries:0};
    const request = ++latestRequest;
    await applyMatch(away, home,context,request);
    const success = request === latestRequest && Boolean(activeKey?.endsWith('|preview'));
    if (success) console.info('[Field] Bowl preview active for CID ' + id +
      '. Restore with restoreOriginalFieldAtlas().');
    return success;
  };

  window.restoreOriginalFieldAtlas = () => {
    ++latestRequest;
    pendingContext = null;
    lastMatch = null;
    activeKey = null;
    preparedAtlas = null;
    lastPregameSignature = '';
    releaseCompositionBuffers();
    cachedImages.clear();
    warmTiles.clear();
    bowlImages.clear();
    uploadAtlas(original);
    console.log('[Field] Original atlas restored');
  };

  // A context restoration or runner atlas recreation invalidates earlier
  // pixel uploads. Check sparsely (not each frame) and reapply only on change.
  setInterval(() => {
    if (!lastMatch) return;
    const oldTexture = texture, oldGl = gl;
    if (!refreshGpuAtlas()) return;
    if (texture !== oldTexture || gl !== oldGl) {
      const current = lastMatch;
      current.retries = 0;
      activeKey = null;
      const request = ++latestRequest;
      void applyMatch(current.away,current.home,current.context,request);
    }
  }, 2000);

  bootstrap.phase = 'ready';
  bootstrap.resolve(true);
  console.log(`[Field] Watching matchup messages; ${files.size} file mappings loaded.`);
})().catch(error => {
  const state = window.__RBCFieldBootstrap;
  if (state) {
    state.phase = 'error';
    state.error = error instanceof Error ? error.message : String(error);
    state.resolve(false);
  }
  // A failed initialization must not permanently block a corrected reload.
  window.__RBCFieldSwitcherLoaded = false;
  console.error('[Field] Field switcher initialization failed:', error);
});
