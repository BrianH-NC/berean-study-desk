// Original, Scripture-indexed starter catalogue. Primary readings are not exhaustive.
// Absolute reign dates and associated geography are derived from the existing Atlas.
import {EVENTS} from '../atlas/history.js'
const split=(s)=>s?s.split(';').map(x=>x.trim()).filter(Boolean):[]
const people=`abraham|Abraham|Patriarch|Patriarchs|patriarchs|Abram|Genesis 12:1–9;Genesis 15;Genesis 17;Genesis 22:1–19|God calls Abram to leave his homeland and promises offspring and blessing; his faith is tested in the narrative.|Covenant;Faith;Promise
sarah|Sarah|Matriarch|Patriarchs|patriarchs|Sarai|Genesis 17:15–21;Genesis 18:9–15;Genesis 21:1–7;Genesis 23|Wife of Abraham and mother of Isaac; the birth narrative emphasizes God's promise despite human impossibility.|Promise;Faith;Motherhood
isaac|Isaac|Patriarch|Patriarchs|patriarchs||Genesis 21:1–7;Genesis 22:1–19;Genesis 24;Genesis 26|Son of Abraham and Sarah, husband of Rebekah; receives the covenant promise.|Covenant;Promise
rebekah|Rebekah|Matriarch|Patriarchs|patriarchs|Rebecca|Genesis 24;Genesis 25:19–34;Genesis 27|Wife of Isaac and mother of Jacob and Esau; her decisions shape the family narrative.|Family;Promise
jacob|Jacob|Patriarch|Patriarchs|patriarchs|Israel|Genesis 28:10–22;Genesis 32:22–32;Genesis 35:9–15;Genesis 49|Son of Isaac, renamed Israel; his sons become the ancestors of the tribes of Israel.|Covenant;Grace;Family
esau|Esau|Patriarch|Edom|patriarchs|Edom|Genesis 25:19–34;Genesis 27;Genesis 33|Twin brother of Jacob; the narrative traces conflict and reconciliation.|Family;Inheritance
joseph-patriarch|Joseph|Patriarch|Israel and Egypt|patriarchs||Genesis 37;Genesis 39–41;Genesis 45;Genesis 50:15–21|Jacob's son is sold into Egypt, rises to authority and provides for his family during famine.|Providence;Forgiveness;Suffering
judah-patriarch|Judah|Patriarch|Patriarchs|patriarchs||Genesis 38;Genesis 44:18–34;Genesis 49:8–12|Son of Jacob; his plea for Benjamin and Jacob's blessing are significant in the family history.|Repentance;Kingship
moses|Moses|Prophet and lawgiver|Israel|exodus||Exodus 3;Exodus 12;Exodus 19–20;Deuteronomy 34|God calls Moses to lead Israel out of Egypt and through the wilderness; he mediates covenant instruction.|Deliverance;Covenant;Law
aaron|Aaron|Priest|Israel|exodus||Exodus 4:10–17;Exodus 28;Exodus 32;Numbers 20:22–29|Brother of Moses and first high priest in Israel's wilderness narrative.|Priesthood;Worship;Failure
miriam|Miriam|Prophetess|Israel|exodus||Exodus 15:20–21;Numbers 12;Numbers 20:1|Sister of Moses and Aaron; leads women in celebration after the sea crossing.|Worship;Leadership
joshua|Joshua|Leader|Israel|conquest|Hoshea|Numbers 13:8–16;Joshua 1;Joshua 3–4;Joshua 24|Succeeds Moses and leads Israel into the land; calls the people to covenant faithfulness.|Leadership;Covenant
caleb|Caleb|Leader|Israel|conquest||Numbers 13:30;Numbers 14:6–9;Joshua 14:6–15|Spies out the land and urges trust in the Lord; later requests Hebron.|Faith;Perseverance
deborah|Deborah|Judge and prophetess|Israel|conquest||Judges 4–5|Judges Israel and summons Barak; the narrative and song describe deliverance from Sisera.|Deliverance;Leadership
barak|Barak|Military leader|Israel|conquest||Judges 4–5;Hebrews 11:32|Leads the forces called out through Deborah's prophetic instruction.|Faith;Deliverance
gideon|Gideon|Judge|Israel|conquest|Jerubbaal|Judges 6–8|Called to deliver Israel from Midian; later makes an ephod that becomes a snare.|Deliverance;Weakness;Idolatry
samson|Samson|Judge|Israel|conquest||Judges 13–16|A Nazirite judge whose strength and failures are narrated in Israel's conflict with the Philistines.|Consecration;Sin;Deliverance
ruth|Ruth|Matriarch|Moab and Israel|conquest||Ruth 1–4;Matthew 1:5|Moabite widow who clings to Naomi; marries Boaz and becomes an ancestor of David.|Loyalty;Providence;Redemption
naomi|Naomi|Matriarch|Israel|conquest||Ruth 1–4|Returns to Bethlehem with Ruth after loss; the narrative moves from bereavement to restored family.|Suffering;Providence
boaz|Boaz|Landowner|Israel|conquest||Ruth 2–4;Matthew 1:5|Acts as a kinsman-redeemer in the story of Ruth and Naomi.|Redemption;Kindness
samuel|Samuel|Prophet and judge|Israel|united||1 Samuel 3;1 Samuel 7–8;1 Samuel 15–16|Serves as prophet and judge and anoints Saul and David during Israel's transition to monarchy.|Prophecy;Obedience;Kingship
hannah|Hannah|Mother of Samuel|Israel|conquest||1 Samuel 1–2|Prays for a child, dedicates Samuel to the Lord, and offers a song of thanksgiving.|Prayer;Worship
jonathan|Jonathan|Prince|Israel|united||1 Samuel 14;1 Samuel 18:1–4;1 Samuel 20;1 Samuel 31|Son of Saul and covenant friend of David.|Friendship;Faith;Loyalty
bathsheba|Bathsheba|Queen mother|Judah|united||2 Samuel 11–12;1 Kings 1:11–31;1 Kings 2:13–25|Wife of Uriah, later wife of David and mother of Solomon; appears in the succession narrative.|Power;Family;Kingship
nathan|Nathan|Prophet|Israel|united||2 Samuel 7;2 Samuel 12:1–15;1 Kings 1:11–45|Communicates God's covenant promise to David and confronts David over his sin.|Covenant;Prophetic correction
absalom|Absalom|Prince|Israel|united||2 Samuel 13–19|Son of David who rebels against his father.|Family;Rebellion;Kingship
elijah|Elijah|Prophet|Israel|divided||1 Kings 17–19;1 Kings 21;2 Kings 1–2|Confronts Baal worship and speaks God's word during the Omride period.|Worship;Prophecy;Faith
elisha|Elisha|Prophet|Israel|divided||2 Kings 2–8;2 Kings 13:14–21|Succeeds Elijah; his ministry includes acts of deliverance and prophetic instruction.|Prophecy;Mercy
jezebel|Jezebel|Queen|Israel|divided||1 Kings 16:29–33;1 Kings 18–19;1 Kings 21;2 Kings 9:30–37|Wife of Ahab who promotes Baal worship and opposes the Lord's prophets.|Idolatry;Power;Judgment
isaiah|Isaiah|Prophet|Judah|assyrian||Isaiah 1;Isaiah 6;Isaiah 36–39;Isaiah 53|Prophet whose book addresses Judah, judgment, holiness and promised restoration.|Holiness;Judgment;Hope
jeremiah|Jeremiah|Prophet|Judah|exile||Jeremiah 1;Jeremiah 7;Jeremiah 31:31–34;Jeremiah 36–39|Called to speak during Judah's final decades and the fall of Jerusalem; announces judgment and new-covenant hope.|Judgment;Covenant;Hope
ezekiel|Ezekiel|Priest and prophet|Exiles|exile||Ezekiel 1–3;Ezekiel 34;Ezekiel 36–37;Ezekiel 40–48|Receives visions in exile and proclaims judgment, restoration and God's presence.|Glory;Restoration;Hope
daniel|Daniel|Exile and prophet|Babylon and Persia|exile||Daniel 1–2;Daniel 6–7;Daniel 9|Serves in foreign royal courts, remains faithful and receives visions concerning kingdoms and God's rule.|Sovereignty;Faithfulness
hosea|Hosea|Prophet|Israel|divided||Hosea 1–3;Hosea 11;Hosea 14|Proclaims judgment and God's covenant love in the context of Israel's unfaithfulness.|Covenant;Mercy
amos|Amos|Prophet|Israel|divided||Amos 1:1;Amos 5;Amos 7;Amos 9|Proclaims judgment against injustice and empty worship, with a concluding restoration promise.|Justice;Worship
micah|Micah|Prophet|Judah|assyrian||Micah 1:1;Micah 4–6;Micah 7|Addresses sin, judgment and future hope in Judah and Israel.|Justice;Mercy;Hope
jonah|Jonah|Prophet|Israel|divided||2 Kings 14:25;Jonah 1–4|Sent to Nineveh; the narrative confronts his resistance and emphasizes God's compassion.|Mercy;Repentance;Mission
ezra|Ezra|Priest and scribe|Restored Judah|exile||Ezra 7–10;Nehemiah 8|Leads returnees and teaches the law in the restored community.|Scripture;Worship;Reform
nehemiah|Nehemiah|Governor|Restored Judah|exile||Nehemiah 1–6;Nehemiah 8–9;Nehemiah 13|Leads the rebuilding of Jerusalem's wall and pursues covenant reforms.|Prayer;Leadership;Reform
esther|Esther|Queen|Persia|exile|Hadassah|Esther 2;Esther 4–8|Jewish queen in the Persian court who intercedes for her people during a threatened destruction.|Providence;Courage
mordecai|Mordecai|Court official|Persia|exile||Esther 2–4;Esther 6–10|Relative and guardian of Esther; his actions are central to the deliverance narrative.|Providence;Courage
job|Job|Wisdom figure|Land of Uz|patriarchs||Job 1–2;Job 19:23–27;Job 38–42|Endures suffering and questions raised in the wisdom dialogue; absolute historical dating is not asserted.|Suffering;Wisdom;Sovereignty
john-baptist|John the Baptist|Prophet|Judea|christ|John|Luke 1;Matthew 3;John 1:19–34;Matthew 11:2–19|Prepares the way for Jesus and calls for repentance.|Repentance;Witness
mary-mother|Mary|Mother of Jesus|Galilee|christ||Luke 1:26–56;Luke 2:1–52;John 19:25–27;Acts 1:14|Receives the announcement of Jesus' birth and responds in faith; is present at the cross.|Faith;Incarnation
joseph-husband|Joseph|Husband of Mary|Galilee|christ||Matthew 1:18–25;Matthew 2;Luke 2:1–52|Husband of Mary who protects the child Jesus and his family.|Obedience;Family
jesus|Jesus Christ|Messiah and Lord|Israel|christ|Jesus;Christ|Matthew 1;Matthew 5–7;John 1:1–18;Luke 23–24;John 20|The Gospels witness to Jesus' incarnation, teaching, works, death and resurrection; the New Testament identifies him as Lord and Messiah.|Incarnation;Redemption;Resurrection
mary-magdalene|Mary Magdalene|Disciple|Galilee|christ||Luke 8:1–3;John 19:25;John 20:1–18|Follower of Jesus and witness to his death and resurrection.|Discipleship;Witness
peter|Peter|Apostle|Early Church|church|Simon Peter;Cephas;Simon|Matthew 16:13–23;Luke 22:54–62;John 21:15–19;Acts 2;1 Peter 1|Called from fishing, confesses Jesus, denies him and is restored; prominent in Acts.|Discipleship;Restoration;Witness
andrew|Andrew|Apostle|Galilee|christ||John 1:35–42;Matthew 4:18–22;John 6:8–9|Brother of Simon Peter and an early disciple of Jesus.|Witness;Discipleship
john-apostle|John|Apostle|Early Church|church|John son of Zebedee|Matthew 4:21–22;Mark 3:17;Acts 3–4|Son of Zebedee and brother of James; prominent with Peter in the early church narrative.|Witness;Discipleship
james-zebedee|James|Apostle|Early Church|church|James son of Zebedee|Matthew 4:21–22;Mark 5:37;Acts 12:1–2|Brother of John and one of the Twelve; killed under Herod in Acts.|Discipleship;Witness
james-brother|James|Leader of the Jerusalem church|Early Church|church|James brother of Jesus|Galatians 1:19;Acts 15:13–21;Acts 21:18;James 1|Identified as the Lord's brother and a leader in the Jerusalem church; James's epistle is traditionally associated with him.|Wisdom;Faith;Church
thomas|Thomas|Apostle|Galilee|christ|Didymus|John 11:16;John 14:5–6;John 20:24–29|One of the Twelve; confesses the risen Jesus after an encounter recorded in John.|Faith;Resurrection
matthew|Matthew|Apostle|Galilee|christ|Levi|Matthew 9:9–13;Matthew 10:3;Mark 2:14–17|Tax collector called by Jesus; traditionally associated with the first Gospel.|Grace;Discipleship
judas-iscariot|Judas Iscariot|Apostle|Judea|christ|Judas|Matthew 26:14–16;Matthew 26:47–50;Matthew 27:3–10|One of the Twelve who betrays Jesus.|Betrayal;Sin
paul|Paul|Apostle|Early Church|church|Saul of Tarsus;Saul|Acts 9:1–31;Acts 13–14;Acts 17;Acts 20;Acts 27–28;Galatians 1:11–24|Former persecutor commissioned to proclaim Christ; his mission and letters are central to the early church.|Grace;Mission;Justification
barnabas|Barnabas|Missionary|Early Church|church|Joseph|Acts 4:36–37;Acts 9:26–27;Acts 11:19–26;Acts 13–15|Encourages and supports the early church, participates in mission with Paul.|Encouragement;Mission
timothy|Timothy|Ministry fellow worker|Early Church|church||Acts 16:1–5;Philippians 2:19–24;1 Timothy 4;2 Timothy 1|Joins Paul on mission; the pastoral letters address his ministry and faithfulness.|Discipleship;Ministry
lydia|Lydia|Believer and host|Early Church|church||Acts 16:11–15;Acts 16:40|Receives Paul's message in Philippi and opens her household to fellow believers.|Hospitality;Faith
priscilla|Priscilla|Ministry fellow worker|Early Church|church|Prisca|Acts 18:1–3;Acts 18:24–26;Romans 16:3–5|With Aquila, serves the church and instructs Apollos more accurately.|Teaching;Hospitality
aquila|Aquila|Ministry fellow worker|Early Church|church||Acts 18:1–3;Acts 18:24–26;Romans 16:3–5|Husband of Priscilla and fellow worker of Paul.|Teaching;Hospitality
stephen|Stephen|Early church servant|Early Church|church||Acts 6–7|Chosen among the seven; bears witness before the council and is killed.|Witness;Suffering
philip-evangelist|Philip|Evangelist|Early Church|church|Philip the evangelist|Acts 6:5;Acts 8;Acts 21:8–9|One of the seven; proclaims Christ in Samaria and to an Ethiopian official.|Mission;Witness
philip-apostle|Philip|Apostle|Galilee|christ||John 1:43–46;John 6:5–7;John 14:8–9|One of the Twelve, called by Jesus.|Discipleship;Witness
pilate|Pontius Pilate|Roman governor|Judea|christ|Pilate|Luke 23:1–25;John 18:28–19:22|Roman governor before whom Jesus is tried; an ancient inscription names him in office.|Justice;Power;Passion`
const base=people.split('\n').map(line=>{const [id,name,role,nation,period,aliases,refs,bio,themes]=line.split('|');return {id,name,role,nation,periods:[period],testament:['christ','church'].includes(period)?'NT':'OT',aliases:split(aliases),refs:split(refs),bio,themes:split(themes)}})
const kingAliases={'judah-uzziah':['Azariah'],'judah-joash':['Jehoash'],'judah-jehoram':['Joram'],'judah-abijah':['Abijam'],'judah-jehoahaz':['Shallum'],'judah-jehoiakim':['Eliakim'],'judah-jehoiachin':['Jeconiah','Coniah'],'judah-zedekiah':['Mattaniah'],'israel-jehoash':['Joash'],'israel-joram':['Jehoram'],'israel-jeroboam-i':['Jeroboam'],'israel-jeroboam-ii':['Jeroboam']}
const kingThemes={'judah-manasseh':['Idolatry','Judgment','Repentance','Mercy'],'judah-hezekiah':['Faith','Worship','Reform'],'judah-josiah':['Scripture','Covenant','Reform'],'judah-uzziah':['Pride','Holiness','Leadership'],'judah-ahaz':['Idolatry','Trust'],'united-monarchy-david':['Covenant','Kingship','Repentance'],'united-monarchy-solomon':['Wisdom','Worship','Idolatry'],'israel-ahab':['Idolatry','Prophetic correction'],'judah-athaliah':['Power','Covenant']}
const kings=EVENTS.filter(e=>['United Monarchy','Judah','Israel'].includes(e.track)&&e.id.startsWith(e.track.toLowerCase().replaceAll(' ','-')+'-')).map(e=>({id:e.id,name:e.name,role:e.name==='Athaliah'?'Queen ruler':'King',nation:e.track==='United Monarchy'?'United Israel':e.track,testament:'OT',periods:e.periods,aliases:kingAliases[e.id]||[],refs:e.refs,bio:e.description,themes:kingThemes[e.id]||['Kingship','Covenant'],atlasId:e.id}))
export const CHARACTERS=[...base,...kings]
export const PORTRAIT_SHEETS=[
 ['abraham','sarah','moses','joshua','deborah','ruth','samuel','united-monarchy-saul','united-monarchy-david','united-monarchy-solomon','elijah','elisha','judah-hezekiah','judah-manasseh','judah-josiah','esther'],
 ['daniel','ezra','nehemiah','jeremiah','isaiah','ezekiel','jonah','job','john-baptist','mary-mother','joseph-husband','mary-magdalene','peter','john-apostle','paul','timothy'],
 ['judah-rehoboam','judah-abijah','judah-asa','judah-jehoshaphat','judah-jehoram','judah-ahaziah','judah-athaliah','judah-joash','judah-amaziah','judah-uzziah','judah-jotham','judah-ahaz','judah-amon','judah-jehoiakim','judah-jehoiachin','judah-zedekiah']
]
const relations=`abraham|sarah|spouse|Genesis 17:15–21
abraham|isaac|parent|Genesis 21:1–7
sarah|isaac|parent|Genesis 21:1–7
isaac|rebekah|spouse|Genesis 24:67
isaac|jacob|parent|Genesis 25:19–26
isaac|esau|parent|Genesis 25:19–26
rebekah|jacob|parent|Genesis 25:19–26
rebekah|esau|parent|Genesis 25:19–26
jacob|joseph-patriarch|parent|Genesis 30:22–24
jacob|judah-patriarch|parent|Genesis 29:35
moses|aaron|sibling|Exodus 4:14
aaron|miriam|sibling|Exodus 15:20
moses|miriam|sibling|Numbers 12:1
moses|joshua|mentor|Deuteronomy 31:7–8
deborah|barak|associate|Judges 4:6–10
ruth|naomi|in-law|Ruth 1:14–17
ruth|boaz|spouse|Ruth 4:13–17
hannah|samuel|parent|1 Samuel 1:20
samuel|united-monarchy-saul|anointed|1 Samuel 10:1
samuel|united-monarchy-david|anointed|1 Samuel 16:13
united-monarchy-saul|jonathan|parent|1 Samuel 14:49
jonathan|united-monarchy-david|friend|1 Samuel 18:1–4
united-monarchy-david|bathsheba|spouse|2 Samuel 12:24
united-monarchy-david|united-monarchy-solomon|parent|2 Samuel 12:24
bathsheba|united-monarchy-solomon|parent|2 Samuel 12:24
united-monarchy-david|absalom|parent|2 Samuel 3:3
nathan|united-monarchy-david|prophetic correction|2 Samuel 12:1–15
united-monarchy-solomon|judah-rehoboam|parent|1 Kings 11:43
judah-rehoboam|judah-abijah|parent|1 Kings 14:31
judah-abijah|judah-asa|parent|1 Kings 15:8
judah-asa|judah-jehoshaphat|parent|1 Kings 15:24
judah-jehoshaphat|judah-jehoram|parent|2 Chronicles 21:1
judah-jehoram|judah-ahaziah|parent|2 Chronicles 22:1
judah-athaliah|judah-ahaziah|parent|2 Chronicles 22:2
judah-ahaziah|judah-joash|parent|2 Kings 11:2
judah-joash|judah-amaziah|parent|2 Kings 14:1
judah-amaziah|judah-uzziah|parent|2 Chronicles 26:1
judah-uzziah|judah-jotham|parent|2 Kings 15:32–33
judah-jotham|judah-ahaz|parent|2 Kings 16:1
judah-ahaz|judah-hezekiah|parent|2 Kings 18:1
judah-hezekiah|judah-manasseh|parent|2 Kings 20:21
judah-manasseh|judah-amon|parent|2 Kings 21:18–19
judah-amon|judah-josiah|parent|2 Kings 21:26
judah-josiah|judah-jehoahaz|parent|2 Kings 23:30
judah-josiah|judah-jehoiakim|parent|2 Kings 23:34
judah-jehoiakim|judah-jehoiachin|parent|2 Kings 24:6
judah-josiah|judah-zedekiah|parent|1 Chronicles 3:15
israel-jeroboam-i|israel-nadab|parent|1 Kings 15:25
israel-baasha|israel-elah|parent|1 Kings 16:8
israel-omri|israel-ahab|parent|1 Kings 16:29
israel-ahab|jezebel|spouse|1 Kings 16:31
israel-ahab|israel-ahaziah|parent|1 Kings 22:51
israel-ahab|israel-joram|parent|2 Kings 3:1
israel-jehu|israel-jehoahaz|parent|2 Kings 13:1
israel-jehoahaz|israel-jehoash|parent|2 Kings 13:10
israel-jehoash|israel-jeroboam-ii|parent|2 Kings 14:23
israel-jeroboam-ii|israel-zechariah|parent|2 Kings 14:29
israel-menahem|israel-pekahiah|parent|2 Kings 15:23
elijah|elisha|mentor|2 Kings 2:1–15
elijah|israel-ahab|prophetic correction|1 Kings 21:17–24
elijah|jezebel|opponent|1 Kings 19:1–2
isaiah|judah-hezekiah|prophetic counsel|Isaiah 37:5–7
jeremiah|judah-jehoiakim|prophetic correction|Jeremiah 36
mordecai|esther|guardian|Esther 2:7
mary-mother|joseph-husband|spouse|Matthew 1:18–25
mary-mother|jesus|parent|Luke 2:6–7
joseph-husband|jesus|legal father|Matthew 1:20–25
john-baptist|jesus|forerunner|John 1:19–34
jesus|peter|teacher|Matthew 4:18–20
jesus|andrew|teacher|Matthew 4:18–20
jesus|john-apostle|teacher|Matthew 4:21–22
jesus|james-zebedee|teacher|Matthew 4:21–22
jesus|mary-magdalene|teacher|Luke 8:1–3
jesus|thomas|teacher|John 20:24–29
jesus|matthew|teacher|Matthew 9:9–13
jesus|judas-iscariot|teacher|Matthew 10:1–4
jesus|philip-apostle|teacher|John 1:43
peter|andrew|sibling|Matthew 4:18
john-apostle|james-zebedee|sibling|Matthew 4:21
peter|john-apostle|associate|Acts 3:1
paul|barnabas|associate|Acts 13:2–3
paul|timothy|mentor|Acts 16:1–5
paul|lydia|associate|Acts 16:14–15
paul|priscilla|associate|Acts 18:1–3
priscilla|aquila|spouse|Acts 18:2
paul|aquila|associate|Acts 18:1–3
paul|stephen|opponent|Acts 7:58;Acts 8:1
peter|james-brother|associate|Acts 15:6–21
pilate|jesus|trial|John 18:28–19:22`
export const RELATIONSHIPS=relations.split('\n').map(line=>{const [from,to,kind,ref]=line.split('|');return {from,to,kind,refs:split(ref),certainty:'explicit'}})
export const LIFE_EVENTS={
 'judah-manasseh':[['Accession and rebellion','2 Kings 21:1–9'],['Prophetic warning','2 Kings 21:10–15'],['Captivity, humiliation and prayer','2 Chronicles 33:10–13'],['Return and restoration efforts','2 Chronicles 33:14–17'],['Death and succession','2 Chronicles 33:18–20']],
 'judah-hezekiah':[['Renewal of temple worship','2 Chronicles 29'],['Passover','2 Chronicles 30'],['Assyrian crisis','2 Kings 18–19'],['Illness and pride','2 Kings 20;2 Chronicles 32:24–26']],
 'judah-josiah':[['Accession','2 Chronicles 34:1–3'],['Law discovered','2 Kings 22'],['Covenant renewal','2 Kings 23:1–25'],['Final campaign','2 Chronicles 35:20–27']],
 'united-monarchy-david':[['Anointed','1 Samuel 16:1–13'],['King over Israel','2 Samuel 5'],['Divine covenant promise','2 Samuel 7'],['Sin and confrontation','2 Samuel 11–12'],['Absalom’s rebellion','2 Samuel 15–18']],
 paul:[['Encounter and commission','Acts 9:1–31'],['First mission','Acts 13–14'],['Jerusalem council','Acts 15'],['Further missionary journeys','Acts 16–21'],['Voyage to Rome','Acts 27–28']],
 peter:[['Called to follow Jesus','Matthew 4:18–20'],['Confession of Jesus','Matthew 16:13–20'],['Denial','Luke 22:54–62'],['Restored','John 21:15–19'],['Pentecost witness','Acts 2']],
 'jesus':[['Birth narratives','Matthew 1–2;Luke 1–2'],['Public ministry','Matthew 4:12–25'],['Teaching','Matthew 5–7'],['Death','Luke 23'],['Resurrection','Luke 24']],
 esther:[['Becomes queen','Esther 2'],['Threat to her people','Esther 3–4'],['Intercession','Esther 5–8']]
}
