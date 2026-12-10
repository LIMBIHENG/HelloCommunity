// Rebuild api/_seed.json: keep still-upcoming events, add fresh KL events gathered 9 Dec 2026.
const fs = require('fs');
const path = process.argv[2];
const old = JSON.parse(fs.readFileSync(path, 'utf8'));
const now = new Date('2026-12-09T00:00:00Z');
const keep = old.filter(e => new Date(e.end || e.start) > now);
const V = {
  'KL Sentral': [3.1340, 101.6865], 'Bukit Bintang': [3.1466, 101.7108], 'Bandar Utama': [3.1502, 101.6153],
  'KLCC': [3.1527, 101.7134], 'MITEC': [3.1797, 101.6624], 'klpac': [3.1834, 101.6907],
  'UM Experimental Theatre': [3.1222, 101.6570], 'MVEC': [3.1180, 101.6773], 'DFP': [3.1579, 101.7118],
  'Stadium Nasional': [3.0546, 101.6913], 'Unifi Arena': [3.0539, 101.6900], 'IAMM': [3.1418, 101.6898],
  'ISN': [3.0568, 101.6884], 'Connexion Nexus': [3.1110, 101.6655], 'Zepp KL': [3.1414, 101.7046],
  'Low Yat': [3.1444, 101.7105], 'Kuchai Lama': [3.0905, 101.6886], 'Bukit Damansara': [3.1490, 101.6620],
  'Royal Selangor Club': [3.1488, 101.6935], 'Pavilion Bukit Jalil': [3.0515, 101.6705], 'Lot 10': [3.1468, 101.7121],
  'Bukit Kiara': [3.1450, 101.6280], 'Stadium Merdeka': [3.1395, 101.7005], 'Ruma': [3.1560, 101.7085],
  'TTDI': [3.1416, 101.6297], null: null
};
const R = [
  ['n8n Kuala Lumpur: Workshop - Build Your First AI Automation in 2 Hours','2026-12-09',null,null,'Bandar Utama','Bandar Utama','technology',0,'https://luma.com/n8n-nsqy'],
  ['ASICS Running Club Malaysia','2026-12-09',null,null,'Institut Sukan Negara, Bukit Jalil','ISN','sports',null,'https://www.eventbrite.com/e/asics-running-club-malaysia-tickets-1979511686742'],
  ['MIDA National Investment Summit 2026','2026-12-09','2026-12-10',null,'Kuala Lumpur Convention Centre','KLCC','community',null,'https://www.mida.gov.my/media-and-events/events/'],
  ['Sambal Warisan Fest 2026','2026-12-09','2026-12-13',null,'Low Yat, Bukit Bintang','Low Yat','community',null,'https://www.malaysia.travel/events/sambal-warisan-fest-2026'],
  ['Malcolm Todd: Do That Again Tour','2026-12-09','2026-12-10',null,'Zepp KL','Zepp KL','arts',null,'https://www.livenation.my/event/malcolm-todd-do-that-again-tour-kuala-lumpur-tickets-edp1696772'],
  ['[Alibaba Cloud x QwenWork] The AI Builder\'s CXO Session','2026-12-10',null,null,'Kuala Lumpur Sentral','KL Sentral','technology',0,'https://luma.com/lv9wqvrn'],
  ['Top Tech Summit & Innovation Awards by Malaysiakini & Digital News Asia','2026-12-10',null,'08:00','Connexion Conference & Event Centre, Nexus Bangsar South','Connexion Nexus','technology',288,'https://www.ticket2u.com.my/event/52738/top-tech-summit-innovation-awards-by-malaysiakini-digital-news-asia'],
  ['AirAsia HYROX Kuala Lumpur','2026-12-10','2026-12-13',null,'MITEC','MITEC','sports',null,'https://hyrox.com/event/hyrox-kuala-lumpur/'],
  ['Oh My Pet Expo','2026-12-10','2026-12-13',null,'Mid Valley Exhibition Centre (MVEC)','MVEC','community',null,'https://www.mvec.com.my/event-calendar-mvec-kl'],
  ['BETWEEN WORLDS: A Mixed Bill of Dance','2026-12-11',null,null,'Experimental Theatre, Universiti Malaya','UM Experimental Theatre','arts',0,'https://www.cloudjoi.com/shows/7951-between-worlds-a-mixed-bill-of-dance'],
  ['The Nutcracker ASEAN Tour 2026','2026-12-11',null,null,'Plenary Hall, Kuala Lumpur Convention Centre','KLCC','arts',188,'https://www.aurum-entertainment.com/'],
  ['Malaysia Consumer Expo (MYCE) 2026','2026-12-11','2026-12-13',null,'MITEC','MITEC','community',null,'https://myce.xplore2u.com/'],
  ['Home Alone in Concert','2026-12-12',null,null,'Dewan Filharmonik Petronas','DFP','arts',null,'https://www.mpo.com.my/season-2026/home-alone-in-concert'],
  ['BTS WORLD TOUR \'ARIRANG\' IN KUALA LUMPUR','2026-12-12','2026-12-13',null,'TM Stadium Nasional, Bukit Jalil','Stadium Nasional','arts',null,'https://www.livenation.my/event/bts-world-tour-arirang-in-kuala-lumpur-kuala-lumpur-tickets-edp1675786'],
  ['Dancebox December 2026','2026-12-12',null,null,'klpac Pentas 2','klpac','arts',20,'https://www.cloudjoi.com/shows/7787-dancebox-december-2026'],
  ['F*ck AI, I Used to Be Good at Math','2026-12-13',null,null,'Bukit Bintang','Bukit Bintang','technology',null,'https://luma.com/spc4flwx'],
  ['Build Your Own Instruments & Effects with AI — A den-kit Workshop in Kuala Lumpur','2026-12-13',null,null,'Kuchai Lama','Kuchai Lama','technology',0,'https://luma.com/ezyn3dnm'],
  ['At-Taqwa Unity Fund Run 2026','2026-12-13',null,null,'Masjid At-Taqwa, Taman Tun Dr. Ismail','TTDI','sports',null,'https://checkpointspot.asia/event/at-taqwa-unity-fund-run-2026'],
  ['Curious Minds - IAMM School Holiday Fun at the Museum!','2026-12-14',null,null,'Islamic Arts Museum Malaysia','IAMM','education',null,'https://iamm.org.my/educations/curious-minds-iamm-school-holiday-fun-at-the-museum'],
  ['Wayang Kulit Experience - School Holiday Programme 2026','2026-12-15',null,null,'Islamic Arts Museum Malaysia','IAMM','arts',null,'https://iamm.org.my/educations/wayang-kulit-experience-school-holiday-programme-2026'],
  ['WORDS IN ACTION: 3-Day Public Speaking Bootcamp','2026-12-16','2026-12-18',null,'klpac Studio','klpac','education',300,'https://www.cloudjoi.com/shows/7714-words-in-action-3-day-public-speaking-bootcamp'],
  ['RAIL ASIA SOCIAL','2026-12-17',null,null,'Bukit Damansara','Bukit Damansara','community',0,'https://luma.com/rg53v46e'],
  ['AWS re:Invent re:Cap Meetup ~ December 2026 Special Edition','2026-12-17',null,'19:00','Amazon Web Services (AWS-KUL15), Kuala Lumpur',null,'technology',null,'https://www.meetup.com/awsugmy/events/317671384/'],
  ['History of Synthesizers with Izzy Musa','2026-12-18',null,null,'Swee Lee Flagship, Lot 10','Lot 10','arts',null,'https://www.eventbrite.com/e/history-of-synthesizers-with-izzy-musa-tickets-2004109400165'],
  ['In Frequency: Digital Transformation and Leadership at PwC','2026-12-18',null,null,'Kuala Lumpur Sentral','KL Sentral','technology',0,'https://luma.com/zz9tvhhg'],
  ['Aquatic Expo 2026','2026-12-18','2026-12-20',null,'Pavilion Bukit Jalil','Pavilion Bukit Jalil','community',null,'https://petexpomalaysia.com/'],
  ['TAKHTA MAHASARI','2026-12-18','2026-12-20',null,'Pentas 1, klpac','klpac','arts',50,'https://www.cloudjoi.com/shows/7769-takhta-mahasari'],
  ['169 Years of KL: A Circular Walk Royal Selangor Club-Botanical Gardens-Old KL','2026-12-19',null,'08:30','Royal Selangor Club','Royal Selangor Club','sports',null,'https://www.meetup.com/happy-hikers-kuala-lumpur/events/317711671/'],
  ['Market Your Product with ChatGPT','2026-12-19',null,null,'Kuala Lumpur (see listing)',null,'technology',0,'https://luma.com/apjvk0i6'],
  ['Comic Fiesta 2026 Night Jam','2026-12-20',null,null,'Plenary Hall, KLCC','KLCC','arts',100,'https://www.ticket2u.com.my/event/53078/comic-fiesta-2026-night-jam'],
  ['Bukit Kiara Ultra Challenge 2027','2027-01-02','2027-01-03',null,'Bukit Kiara Park','Bukit Kiara','sports',null,'https://checkpointspot.asia/event/bukit-kiara-ultra-2027'],
  ['Acting for Everyone! With Tung Jit Yang','2027-01-09',null,'10:00','Studio, klpac','klpac','arts',700,'https://www.cloudjoi.com/shows/7985-acting-for-everyone-with-tung-jit-yang'],
  ['Year End HR Compliance Seminar','2027-01-12',null,null,'Kuala Lumpur Sentral','KL Sentral','education',0,'https://luma.com/jru0kxsn'],
  ['Info-Tech Academy Malaysia - Gen AI Workshop','2027-01-13',null,null,'Kuala Lumpur Sentral','KL Sentral','technology',0,'https://luma.com/xg0ahqr4'],
  ['From Fixing PCs to AI & Blockchain at 70: An Evening with Dr. Liew VK','2027-01-13',null,null,'Kuala Lumpur (see listing)',null,'technology',0,'https://luma.com/aic-kul-20270113'],
  ['Westlife 25: The Anniversary World Tour','2027-01-13','2027-01-14',null,'Unifi Arena, Bukit Jalil','Unifi Arena','arts',null,'https://www.livenation.my/event/westlife-25-the-anniversary-world-tour-kuala-lumpur-tickets-edp1686551'],
  ['Tonight with the 3 Tenors','2027-01-15','2027-01-17',null,'Pentas 1, klpac','klpac','arts',80,'https://www.cloudjoi.com/shows/7879-tonight-with-the-3-tenors'],
  ['BEATLES GO BAROQUE: HELLO AGAIN','2027-01-17',null,null,'Dewan Filharmonik Petronas','DFP','arts',null,'https://myticket.asia/events/beatles-go-baroque-hello-again/'],
  ['The AI Payoff: Who\'s in Control - and How Much Value Are You Losing?','2027-01-20',null,null,'The Ruma Hotel and Residences, Kuala Lumpur','Ruma','technology',null,'https://www.eventbrite.sg/e/the-ai-payoff-whos-in-control-and-how-much-value-are-you-losing-tickets-2005118072130'],
  ['PETRONAS Malaysia Open 2027','2027-01-21','2027-01-31',null,'Unifi Arena, Bukit Jalil','Unifi Arena','sports',20,'https://www.ticket2u.com.my/event/53151/petronas-malaysia-open-2027'],
  ['Nu Fest 2027','2027-01-30',null,null,'Stadium Merdeka','Stadium Merdeka','arts',88,'https://ilassotickets.com/eventdetails.aspx?eid=tkyl8jGnGQs='],
];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const myt = (d, t) => new Date(`${d}T${t}:00+08:00`).toISOString().replace('.000Z', 'Z');
const fresh = R.map(([title, sd, ed, time, venue, vk, cat, price, url]) => {
  const c = vk ? V[vk] : null;
  if (vk && !c) throw new Error('missing venue ' + vk);
  const host = new URL(url).hostname.replace(/^www\./, '');
  return {
    id: 'kl-' + sd.replace(/-/g, '') + '-' + slug(title),
    title, source: 'LOCAL_ADMIN', sourceUrl: url, organizer: `Listed on ${host}`,
    description: `${title} in Kuala Lumpur.${time ? '' : ' Start time not published in the listing; check the event page.'}`,
    start: myt(sd, time || '10:00'),
    end: ed ? myt(ed, '22:00') : myt(sd, time ? String(Math.min(23, +time.slice(0, 2) + 3)).padStart(2, '0') + time.slice(2) : '13:00'),
    zone: 'Asia/Kuala_Lumpur', venue, address: `${venue}, Kuala Lumpur, Malaysia`,
    latitude: c ? c[0] : null, longitude: c ? c[1] : null, locationVerified: Boolean(c),
    category: cat, price, currency: 'MYR', registrationUrl: url,
    retrievedAt: '2026-12-09T03:50:00Z', cancelled: false
  };
});
const ids = new Set(); const out = [];
for (const e of [...fresh, ...keep]) { if (!ids.has(e.id)) { ids.add(e.id); out.push(e); } }
fs.writeFileSync(path, JSON.stringify(out, null, 2) + '\n');
console.log('kept', keep.length, 'added', fresh.length, 'total', out.length);
