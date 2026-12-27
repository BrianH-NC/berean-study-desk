// Curated starter atlas. Dates are approximate and explicitly sourced; no
// single proposed regnal chronology is represented as the biblical text.
export const SOURCES={
  kings:{title:'The Land and the Bible, chart adapted from E. R. Thiele (1983), Appendix B',url:'https://www.bibleplaces.com/wp-content/uploads/2015/08/The-Land-and-the-Bible.pdf#page=98'},
  kingsOverview:{title:'First and Second Kings — Oxford Bibliographies',url:'https://doi.org/10.1093/obo/9780195393361-0071'},
  chronology:{title:'Guide to the Kings and Prophets — Bible Gateway',url:'https://www.biblegateway.com/learn/topics-themes/explainers/kings-prophets-israel-judah/'},
  nearEast:{title:'Eastern Mediterranean and Syria, 1000 BC–AD 1 — Metropolitan Museum of Art',url:'https://artistproject.metmuseum.org/toah/ht/04/wae.html'},
  bible:{title:'Biblical narrative — see linked Scripture',url:null},
  mesha:{title:'Mesha Stele, AO 5066 — Louvre',url:'https://collections.louvre.fr/en/ark:/53355/cl010120339'},
  dan:{title:'Tel Dan Stele — Jewish Museum exhibition',url:'https://thejewishmuseum.org/exhibitions/tel-dan-stele/'},
  prism:{title:'The Annals of Sennacherib — University of Chicago ISAC',url:'https://isac.uchicago.edu/publications/annals-sennacherib'},
  lachish:{title:'Discover the Arab World — British Museum, Lachish relief',url:'https://www.britishmuseum.org/sites/default/files/2019-09/Arab_World_Resource_Web.pdf#page=27'},
  cyrus:{title:'Cyrus Cylinder, BM 90920 — University of Oxford',url:'https://www.cabinet.ox.ac.uk/node/2361'},
  scrolls:{title:'Digital Dead Sea Scrolls — Israel Museum',url:'https://dss.collections.imj.org.il/'},
  pilate:{title:'Latin dedication naming Pontius Pilate — Israel Museum',url:'https://www.imj.org.il/en/node/6580989'},
}
export const PERIODS=[
 {id:'all',name:'All periods',start:-2000,end:100,region:'wide'},
 {id:'patriarchs',name:'Patriarchs',start:null,end:null,region:'east'},
 {id:'exodus',name:'Exodus & wilderness',start:null,end:null,region:'south'},
 {id:'conquest',name:'Conquest & Judges',start:null,end:null,region:'levant'},
 {id:'united',name:'United Monarchy',start:-1050,end:-931,region:'levant'},
 {id:'divided',name:'Divided Kingdom',start:-931,end:-586,region:'levant'},
 {id:'assyrian',name:'Assyrian era',start:-745,end:-609,region:'east'},
 {id:'exile',name:'Exile & Restoration',start:-609,end:-400,region:'east'},
 {id:'second',name:'Second Temple era',start:-516,end:70,region:'levant'},
 {id:'christ',name:'Life of Christ',start:-10,end:40,region:'levant'},
 {id:'church',name:'Early Church',start:30,end:100,region:'wide'},
]
export const TRACKS=['Biblical narrative','United Monarchy','Judah','Israel','Prophets','Regional powers','Events','Early Church']
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const kings=(data,track,places)=>data.trim().split('\n').map(line=>{
 const [name,start,end,refs,description,alternative]=line.split('|')
 return {id:slug(track+'-'+name),name,track,periods:track==='United Monarchy'?['united']:['divided',...(Number(end)<=732&&Number(start)>=609?['assyrian']:[]),...(track==='Judah'&&Number(end)<=609?['exile']:[])],start:-Number(start),end:-Number(end),certainty:'approximate',refs:refs.split(';'),places,description,alternative:alternative||'',sources:['kings','kingsOverview']}
})
export const EVENTS=[
 ...kings(`Saul|1050|1010|1 Samuel 8–31|First king of Israel; the chronology of the early monarchy is approximate.
David|1010|970|2 Samuel 1–24;1 Chronicles 11–29|Established Jerusalem as the royal capital.
Solomon|970|931|1 Kings 1–11;2 Chronicles 1–9|Reign associated with the building of the first temple.`,'United Monarchy',['jerusalem','hebron','gibeon']),
 ...kings(`Rehoboam|931|913|1 Kings 12–14;2 Chronicles 10–12|Solomon's son; the kingdom divided during his reign.
Abijah|913|910|1 Kings 15:1–8;2 Chronicles 13|Son of Rehoboam; conflict with northern Israel.
Asa|910|869|1 Kings 15:9–24;2 Chronicles 14–16|Reformed worship and contended with Baasha.
Jehoshaphat|872|848|1 Kings 22:41–50;2 Chronicles 17–20|Reformed judicial administration and allied with Israel.
Jehoram|848|841|2 Kings 8:16–24;2 Chronicles 21|Son of Jehoshaphat.
Ahaziah|841|841|2 Kings 8:25–29;2 Kings 9:27–29;2 Chronicles 22|Brief reign; distinguish him from the Israelite king of the same name.
Athaliah|841|835|2 Kings 11;2 Chronicles 22–23|Seized royal authority; Joash survived.
Joash|835|796|2 Kings 11–12;2 Chronicles 23–24|Became king as a child and repaired the temple.|Also called Jehoash.
Amaziah|796|767|2 Kings 14:1–22;2 Chronicles 25|Son of Joash; conflict with Israel.
Uzziah|791|739|2 Kings 15:1–7;2 Chronicles 26|Long reign associated with prosperity, pride and exclusion.|Also Azariah; proposed co-regencies account for overlapping dates.
Jotham|750|731|2 Kings 15:32–38;2 Chronicles 27|Son of Uzziah; governed during his father's exclusion.|Alternative dating in source: 751–736 BC.
Ahaz|735|715|2 Kings 16;2 Chronicles 28;Isaiah 7|Judah became dependent on Assyria.|Alternative dating in source: 743–728 BC.
Hezekiah|715|686|2 Kings 18–20;2 Chronicles 29–32;Isaiah 36–39|Renewed worship; Sennacherib's campaign occurred in 701 BC.|Alternative dating in source: 728–696 BC.
Manasseh|696|642|2 Kings 21:1–18;2 Chronicles 33:1–20|Hezekiah's son; Kings records his wickedness, Chronicles also his humiliation and return.|The overlap with Hezekiah reflects a proposed co-regency.
Amon|642|640|2 Kings 21:19–26;2 Chronicles 33:21–25|Son of Manasseh.
Josiah|640|609|2 Kings 22–23;2 Chronicles 34–35|Reformed worship following discovery of the book of the law.
Jehoahaz|609|609|2 Kings 23:31–34;2 Chronicles 36:1–4|Brief reign before removal by Pharaoh Necho.
Jehoiakim|609|598|2 Kings 23:34–24:7;2 Chronicles 36:5–8;Jeremiah 36|Reigned during the increasing influence of Babylon.
Jehoiachin|598|597|2 Kings 24:8–17;2 Chronicles 36:9–10|Brief reign followed by exile to Babylon.
Zedekiah|597|586|2 Kings 24:18–25:21;2 Chronicles 36:11–21|Judah's final king before Jerusalem and the temple fell.`,'Judah',['jerusalem']),
 ...kings(`Jeroboam I|931|910|1 Kings 12–14|First king of northern Israel; sanctuaries at Bethel and Dan.
Nadab|910|909|1 Kings 15:25–31|Son of Jeroboam I.
Baasha|909|886|1 Kings 15:32–16:7|Established a new dynasty.
Elah|886|885|1 Kings 16:8–14|Son of Baasha.
Zimri|885|885|1 Kings 16:15–20|Reigned for seven days.
Tibni|885|880|1 Kings 16:21–22|Contested Omri's claim; chronology modeled as overlapping.
Omri|885|874|1 Kings 16:21–28|Established Samaria as his capital.
Ahab|874|853|1 Kings 16:29–22:40|Son of Omri; Elijah's prophetic ministry is prominent in the narrative.
Ahaziah|853|852|1 Kings 22:51–53;2 Kings 1|Son of Ahab; distinct from Ahaziah of Judah.
Joram|852|841|2 Kings 3;2 Kings 9|Son of Ahab.|Also Jehoram.
Jehu|841|814|2 Kings 9–10|Established a new dynasty; Assyrian evidence records tribute.
Jehoahaz|814|798|2 Kings 13:1–9|Reigned during pressure from Aram.
Jehoash|798|782|2 Kings 13:10–25;2 Kings 14:8–16|Son of Jehoahaz; distinguish from Joash of Judah.|Also Joash.
Jeroboam II|793|753|2 Kings 14:23–29;Amos 1:1;Hosea 1:1|Territorial expansion; prophetic books identify his reign.|Includes proposed overlap with Jehoash.
Zechariah|753|752|2 Kings 15:8–12|Last king of Jehu's dynasty.
Shallum|752|752|2 Kings 15:13–15|Brief reign.
Menahem|752|742|2 Kings 15:16–22|Paid tribute to Assyria.
Pekahiah|742|740|2 Kings 15:23–26|Son of Menahem.
Pekah|752|732|2 Kings 15:27–31;Isaiah 7|Reign conventionally includes an earlier competing authority.|Sole rule after Pekahiah is placed around 740 BC.
Hoshea|732|722|2 Kings 17|Last king of northern Israel; fall of Samaria is conventionally dated 722/721 BC.`,'Israel',['samaria']),
]
function event(id,name,track,periods,start,end,certainty,refs,places,description,sources=['bible'],alternative=''){
 return {id,name,track,periods:periods.split(','),start,end,certainty,refs:refs.split(';').filter(Boolean),places:places.split(',').filter(Boolean),description,sources,alternative}
}
EVENTS.push(
 event('abraham','Call of Abraham','Biblical narrative','patriarchs',null,null,'relative','Genesis 11:27–12:9','ur-of-the-chaldeans,haran,shechem','The narrative traces the family from Ur through Haran to Canaan; absolute dating is not asserted.'),
 event('jacob','Jacob at Bethel','Biblical narrative','patriarchs',null,null,'relative','Genesis 28:10–22','bethel','Jacob encounters God on the way to Haran.'),
 event('joseph','Jacob’s family in Egypt','Biblical narrative','patriarchs',null,null,'relative','Genesis 46–47','egypt','The family settles in Egypt; the biblical account supplies the relative narrative order.'),
 event('exodus','Exodus from Egypt','Biblical narrative','exodus',null,null,'relative','Exodus 1–14','egypt,nile','Proposed absolute dates and route reconstructions differ.'),
 event('sinai-covenant','Covenant at Sinai','Biblical narrative','exodus',null,null,'relative','Exodus 19–20;Exodus 24','mount-sinai','The traditional mountain location is a hypothesis, not a verified itinerary.'),
 event('wilderness','Wilderness journeys','Biblical narrative','exodus',null,null,'relative','Numbers 13–14;Numbers 20;Numbers 33','kadesh-barnea,mount-seir','Many camp identifications remain uncertain.'),
 event('jordan-crossing','Crossing the Jordan','Biblical narrative','conquest',null,null,'relative','Joshua 3–4','jordan-river,jericho','Placed in the biblical narrative without asserting absolute dating.'),
 event('covenant-shechem','Covenant at Shechem','Biblical narrative','conquest',null,null,'relative','Joshua 24','shechem','Joshua gathers the tribes to renew their covenant commitments.'),
 event('judges','Period of the Judges','Biblical narrative','conquest',null,null,'relative','Judges 2;Judges 4;Judges 6–8;Judges 13–16','hazor,gaza','The chronology and overlap of the judges remain debated.'),
 event('division','Division of the kingdom','Events','divided',-931,-931,'approximate','1 Kings 12;2 Chronicles 10','shechem,jerusalem,bethel','The kingdom divided after Solomon.',['kingsOverview','kings']),
 event('elijah','Elijah','Prophets','divided',-875,-850,'approximate','1 Kings 17–19;2 Kings 1–2','mount-carmel,samaria','Approximate ministry window in the narratives of Ahab and Ahaziah.',['chronology'],'Ministry window, not lifespan.'),
 event('elisha','Elisha','Prophets','divided',-850,-800,'approximate','2 Kings 2–8;2 Kings 13:14–21','samaria,jericho','Approximate ministry window through the reigns of several northern kings.',['chronology'],'Ministry window, not lifespan.'),
 event('amos','Amos','Prophets','divided',-760,-750,'approximate','Amos 1:1;Amos 7','bethel,samaria','Amos identifies the reigns of Uzziah and Jeroboam II.',['chronology'],'Broad ministry estimate.'),
 event('hosea','Hosea','Prophets','divided,assyrian',-755,-725,'approximate','Hosea 1:1','samaria,jezreel','The superscription places his ministry within the overlapping reigns of Israel and Judah.',['chronology']),
 event('isaiah','Isaiah','Prophets','divided,assyrian',-740,-680,'approximate','Isaiah 1:1;Isaiah 6;Isaiah 36–39','jerusalem','The superscription identifies Uzziah, Jotham, Ahaz and Hezekiah.',['chronology']),
 event('micah','Micah','Prophets','divided,assyrian',-735,-700,'approximate','Micah 1:1','jerusalem,samaria','The superscription connects Micah with Jotham, Ahaz and Hezekiah.',['chronology']),
 event('joel','Joel','Prophets','divided,exile',null,null,'relative','Joel 1–3','jerusalem','No uncontested absolute date for Joel is proposed here.'),
 event('jeremiah','Jeremiah','Prophets','divided,exile',-627,-586,'approximate','Jeremiah 1:1–3;Jeremiah 39–44','jerusalem,egypt','The prophetic ministry spans Judah’s closing decades and continues beyond Jerusalem’s fall.',['chronology'],'Shown window ends at the fall; ministry continued afterward.'),
 event('ezekiel','Ezekiel','Prophets','exile',-593,-571,'approximate','Ezekiel 1:1–3;Ezekiel 29:17','babylon','Dated visions are situated among the exiles in Babylonia.',['chronology']),
 event('assyrian-era','Neo-Assyrian power','Regional powers','divided,assyrian',-911,-609,'approximate','2 Kings 15–19;Isaiah 10','nineveh,damascus,carchemish','Assyrian expansion shaped the political world of Israel and Judah.',['nearEast']),
 event('neo-babylonian','Neo-Babylonian power','Regional powers','divided,exile',-626,-539,'approximate','2 Kings 24–25;Daniel 1','babylon','Babylonia replaced Assyria as the dominant regional power.',['nearEast']),
 event('persian','Persian period','Regional powers','exile,second',-539,-332,'approximate','Ezra 1;Esther 1;Nehemiah 1','babylon,susa,jerusalem','Persian rule provides the context of restoration.',['nearEast']),
 event('mesha-revolt','Mesha and Moab','Events','divided',-850,-830,'approximate','2 Kings 3','dibon,moab,samaria','Mesha’s inscription offers a distinct Moabite royal perspective.',['mesha'],'Dates of the inscription and biblical events are not equivalent.'),
 event('samaria-fall','Fall of Samaria','Events','divided,assyrian',-722,-721,'anchored','2 Kings 17;2 Kings 18:9–12','samaria,nineveh','Often dated 722/721 BC; the northern kingdom ceased as an independent monarchy.',['kingsOverview','kings']),
 event('hezekiah-campaign','Sennacherib’s Judah campaign','Events','divided,assyrian',-701,-701,'anchored','2 Kings 18–19;2 Chronicles 32;Isaiah 36–37','lachish,jerusalem,nineveh','Assyrian inscriptions and biblical accounts provide distinct perspectives.',['prism','lachish']),
 event('jerusalem-fall','Fall of Jerusalem','Events','divided,exile',-586,-586,'anchored','2 Kings 25;2 Chronicles 36:17–21','jerusalem,babylon','Conventionally dated 587/586 BC; the first temple was destroyed.',['kingsOverview','kings'],'Some chronologies use 587 BC.'),
 event('cyrus-babylon','Cyrus captures Babylon','Events','exile',-539,-539,'anchored','Daniel 5;Ezra 1','babylon,susa','The Persian conquest forms the context of the restoration account.',['cyrus']),
 event('return','Return and temple rebuilding','Events','exile,second',-538,-516,'approximate','Ezra 1–6','babylon,jerusalem','Return and restoration unfolded in stages.',['nearEast']),
 event('second-temple','Second Temple era','Regional powers','second',-516,70,'approximate','Ezra 6;Haggai 1–2;John 2:13–22','jerusalem','The period spans multiple political regimes and ends with the Roman destruction of the temple.',['nearEast']),
 event('birth-jesus','Birth of Jesus','Biblical narrative','christ',null,null,'relative','Matthew 1–2;Luke 1–2','bethlehem-judah,nazareth','Absolute birth year is debated; the Gospel narrative supplies the geographical connections.'),
 event('galilee-ministry','Galilean ministry','Biblical narrative','christ',null,null,'relative','Matthew 4:12–25;Mark 1;John 2','capernaum,sea-of-galilee,nazareth,cana','The Gospels describe teaching, healing and calling disciples in Galilee.'),
 event('pilate-tenure','Pontius Pilate in Judea','Regional powers','christ',26,36,'anchored','Luke 3:1;John 18–19','caesarea-maritima,jerusalem','The surviving dedication names Pilate; the museum dates his tenure 26–36 AD.',['pilate']),
 event('passion','Death and resurrection of Jesus','Biblical narrative','christ',null,null,'relative','Matthew 26–28;Mark 14–16;Luke 22–24;John 18–20','jerusalem,mount-of-olives','The Gospels describe the events; exact calendar proposals differ.'),
 event('pentecost','Pentecost','Early Church','church',null,null,'relative','Acts 2','jerusalem','The mission begins in Jerusalem at Pentecost.'),
 event('paul-first','Paul’s first missionary journey','Early Church','church',null,null,'relative','Acts 13–14','antioch-syria,seleucia,salamis,paphos,perga,antioch-pisidia,iconium,lystra,derbe','The itinerary follows named stops in Acts; absolute dating is not asserted here.'),
 event('paul-second','Paul’s second missionary journey','Early Church','church',null,null,'relative','Acts 15:36–18:22','antioch-syria,tarsus,derbe,lystra,troas,philippi,thessalonica,berea,athens,corinth,ephesus,caesarea-maritima','Named stops from the Acts narrative; connecting lines are schematic.'),
 event('paul-third','Paul’s third missionary journey','Early Church','church',null,null,'relative','Acts 18:23–21:17','antioch-syria,ephesus,troas,miletus,tyre,caesarea-maritima,jerusalem','Selected named stops in Acts; itinerary lines are not reconstructed roads.'),
 event('paul-rome','Paul’s voyage to Rome','Early Church','church',null,null,'relative','Acts 27–28','caesarea-maritima,sidon,fair-havens,malta,syracuse,rome','Selected named stations of the voyage; no exact course is asserted.'),
)
export const ROUTES=[
 {id:'abraham',name:'Abraham: Ur to Canaan',period:'patriarchs',places:['ur-of-the-chaldeans','haran','shechem'],refs:['Genesis 11:31','Genesis 12:4–7'],note:'Selected narrative locations only; Ur has competing identifications.'},
 {id:'paul-first',name:'Paul: first journey',period:'church',places:['antioch-syria','seleucia','salamis','paphos','perga','antioch-pisidia','iconium','lystra','derbe','lystra','iconium','antioch-pisidia','perga','antioch-syria'],refs:['Acts 13–14']},
 {id:'paul-second',name:'Paul: second journey',period:'church',places:['antioch-syria','tarsus','derbe','lystra','troas','philippi','thessalonica','berea','athens','corinth','ephesus','caesarea-maritima','antioch-syria'],refs:['Acts 15:36–18:22']},
 {id:'paul-third',name:'Paul: third journey (selected stops)',period:'church',places:['antioch-syria','ephesus','troas','miletus','tyre','caesarea-maritima','jerusalem'],refs:['Acts 18:23–21:17']},
 {id:'paul-rome',name:'Paul: voyage to Rome',period:'church',places:['caesarea-maritima','sidon','fair-havens','malta','syracuse','rome'],refs:['Acts 27–28']},
]
export const ARTIFACTS=[
 {id:'mesha-stele',name:'Mesha Stele',kind:'Inscription',periods:['divided'],date:'9th century BC (museum: c. 830–805 BC)',certainty:'documented',place:'dibon',refs:['2 Kings 3','Numbers 21:29'],description:'Moabite royal inscription that celebrates King Mesha’s successes and his god Chemosh.',interpretation:'Compare its perspective with Kings. The relationship between the episodes and damaged lines warrants caution.',sources:['mesha'],catalog:'Louvre · AO 5066'},
 {id:'tel-dan',name:'Tel Dan Stele',kind:'Inscription',periods:['divided'],date:'9th century BC',certainty:'documented',place:'dan',refs:['2 Samuel 7:12–16','2 Kings 8–9'],description:'Fragmentary Aramaic victory inscription, widely read as containing a reference to the House of David.',interpretation:'The fragments attest an ancient dynastic designation; reconstruction of the complete text and its historical context requires care.',sources:['dan'],catalog:'Israel Antiquities Authority · 1996-125, 1993-3162'},
 {id:'sennacherib-prism',name:'Sennacherib Prism',kind:'Royal annals',periods:['divided','assyrian'],date:'c. 689 BC (describes campaign of 701 BC)',certainty:'documented',place:'nineveh',refs:['2 Kings 18–19','2 Chronicles 32','Isaiah 36–37'],description:'Six-sided prism recording royal campaigns, including the campaign in Judah and Hezekiah.',interpretation:'Assyrian annals and the biblical narrative interpret the campaign from different perspectives. The prism does not independently establish every element of either narrative.',sources:['prism'],catalog:'University of Chicago ISAC · A2793'},
 {id:'lachish-reliefs',name:'Lachish reliefs',kind:'Palace relief',periods:['divided','assyrian'],date:'c. 700–681 BC',certainty:'documented',place:'lachish',refs:['2 Kings 18:13–17','2 Chronicles 32:9','Isaiah 36:1–2'],description:'Assyrian palace reliefs commemorating the campaign at Lachish; made for the palace at Nineveh.',interpretation:'The geographic marker denotes the depicted site, not the object’s findspot. Royal art is a selective account.',sources:['lachish'],catalog:'British Museum · Southwest Palace, Nineveh'},
 {id:'cyrus-cylinder',name:'Cyrus Cylinder',kind:'Royal inscription',periods:['exile'],date:'After 539 BC',certainty:'documented',place:'babylon',refs:['Ezra 1:1–4','2 Chronicles 36:22–23'],description:'Clay foundation cylinder commemorating Cyrus’s conquest of Babylon and his policies.',interpretation:'Provides context for Persian restoration policies. It does not name Judah or reproduce the decree in Ezra.',sources:['cyrus'],catalog:'British Museum · BM 90920'},
 {id:'great-isaiah-scroll',name:'Great Isaiah Scroll',kind:'Manuscript',periods:['second'],date:'Second Temple period',certainty:'documented',place:null,refs:['Isaiah 1','Isaiah 53'],description:'A near-complete ancient manuscript of Isaiah discovered among the Dead Sea Scrolls at Qumran.',interpretation:'A primary witness for textual history. Compare individual readings rather than assuming that every reading agrees with a later edition.',sources:['scrolls'],catalog:'Israel Museum · 1QIsaᵃ',location:'Qumran; catalogued separately from biblical place pins'},
 {id:'pilate-inscription',name:'Pilate inscription',kind:'Inscription',periods:['christ','second'],date:'AD 26–36 (tenure of Pontius Pilate)',certainty:'documented',place:'caesarea-maritima',refs:['Luke 3:1','John 18–19'],description:'Latin dedicatory stone bearing the name of Pontius Pilate, discovered at Caesarea Maritima.',interpretation:'Material evidence for the Roman official named in the Gospels; the inscription is not an account of the trial of Jesus.',sources:['pilate'],catalog:'Israel Museum · Caesarea dedication'},
]
