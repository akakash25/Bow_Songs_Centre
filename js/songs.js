/**
 * Bow's Song Centre — Tracklist Catalog (66 Tamil Tracks)
 * Each track points directly to ./music/<encoded-filename> (preserving exact case).
 */
const AUDIO_BASE_URL = './music/';

const RAW_SONGS = [
  { id: 1, title: 'Neethanae', artist: 'A. R. Rahman, Shreya Ghoshal', movie: 'Mersal', genre: 'Melody', file: 'neethane neethane.mp3' },
  { id: 2, title: 'Unakaaga', artist: 'Sreekanth Hariharan, Madhura Dhara Talluri', movie: 'Bigil', genre: 'Melody', file: 'unakaaga.mp3' },
  { id: 3, title: 'Yedi', artist: 'Dhanush, Jonita Gandhi', movie: 'Nilavuku En Mel Ennadi Kobam', genre: 'Vibe', file: 'yedi.mp3' },
  { id: 4, title: 'So Baby', artist: 'Anirudh Ravichander, Ananthakrrishnan', movie: 'Doctor', genre: 'Pop', file: 'so baby.mp3' },
  { id: 5, title: 'Othayadi Paathayila', artist: 'Senthil Ganesh', movie: 'Kanaa', genre: 'Folk', file: 'othayadi paathaiyila.mp3' },
  { id: 6, title: 'Senjitaley', artist: 'Anirudh Ravichander', movie: 'Remo', genre: 'Pop', file: 'senjitaaleyy.mp3' },
  { id: 7, title: 'Sirikkadhey', artist: 'Anirudh Ravichander, Arjun Kanungo, Srinidhi Venkatesh', movie: 'Remo', genre: 'Pop', file: 'sirikaatheyy.mp3' },
  { id: 8, title: 'Oorum Blood', artist: 'Sai Abhyankkar, Bhumika, Deepthi Suresh, Paal Dabba', movie: 'Dude', genre: 'Vibe', file: 'oorum blood.mp3' },
  { id: 9, title: 'Nallaru Po', artist: 'Sai Abhyankkar, Tippu, Mohit Chauhan', movie: 'Dude', genre: 'Vibe', file: 'nallaru po.mp3' },
  { id: 10, title: 'Vazhithunaiye', artist: 'Sid Sriram, Sanjana Kalmanje', movie: 'Dragon', genre: 'Romantic', file: 'vazhithunaiye.mp3' },
  { id: 11, title: 'Aval', artist: 'Pradeep Kumar, Priya Hemesh', movie: 'Manithan', genre: 'Soulful', file: 'aval.mp3' },
  { id: 12, title: 'Oxygen', artist: 'Hiphop Tamizha, Sudharshan Ashok', movie: 'Kavan', genre: 'Pop', file: 'oxygen.mp3' },
  { id: 13, title: 'Theethiriyaai', artist: 'Sid Sriram', movie: 'Brahmastra', genre: 'Romantic', file: 'theethiriyai.mp3' },
  { id: 14, title: 'Kaadhal Aasai', artist: 'Yuvan Shankar Raja, Sooraj Santhosh', movie: 'Anjaan', genre: 'Romantic', file: 'kaadhal aasai.mp3' },
  { id: 15, title: 'Thoovaanam', artist: 'Vishal Dadlani, Sunitha Sarathy', movie: 'Romeo Juliet', genre: 'Pop', file: 'thoovaanam.mp3' },
  { id: 16, title: 'Urugi Urugi', artist: 'Anand Aravindakshan', movie: 'Joe', genre: 'Soulful', file: 'urugi urugi.mp3' },
  { id: 17, title: 'Ek Do Teen Chaar', artist: 'Need verification', movie: 'Anjaan', genre: 'Vibe', file: 'ek tho theen chaar.mp3' },
  { id: 18, title: 'Hey Amigo', artist: 'Leslie Lewis, Jonita Gandhi', movie: 'Kaappaan', genre: 'Vibe', file: 'hey amigo.mp3' },
  { id: 19, title: 'Aagasatha', artist: 'Pradeep Kumar', movie: 'Cuckoo', genre: 'Soulful', file: 'aagasatha.mp3' },
  { id: 20, title: 'Kannana Kanne', artist: 'Sean Roldan', movie: 'Naanum Rowdy Dhaan', genre: 'Melody', file: 'kannana kanne.mp3' },
  { id: 21, title: 'Kannazhaga', artist: 'Dhanush, Shruti Haasan', movie: '3', genre: 'Romantic', file: 'Kannazhaga.mp3' },
  { id: 22, title: 'Kannukulla', artist: 'Sai Abhyankkar, Jonita Gandhi', movie: 'Dude', genre: 'Vibe', file: 'Kannukulla.mp3' },
  { id: 23, title: 'Kaathirundhaai Anbe', artist: 'Vijay Yesudas, Chinmayi', movie: 'Naveena Saraswathi Sabatham', genre: 'Melody', file: 'kaathirundhaai anbae.mp3' },
  { id: 24, title: 'Koodamela Koodavechi', artist: 'V. V. Prasanna, Vandana Srinivasan', movie: 'Rummy', genre: 'Folk', file: 'koodamela koodavechii.mp3' },
  { id: 25, title: 'Aandipatti', artist: 'Senthildass, Surmukhi', movie: 'Dharmadurai', genre: 'Folk', file: 'aandipatti.mp3' },
  { id: 26, title: 'Aathadi Aathadi', artist: 'Bhavatharini, Tippu, Dhanush, Abhay Jodhpurkar', movie: 'Anegan', genre: 'Folk', file: 'aathadi aathadi.mp3' },
  { id: 27, title: 'Enthaara Enthaara', artist: 'Shadab Faridi, Chinmayi', movie: 'Thirumanam Enum Nikkah', genre: 'Melody', file: 'enthaara enthaara.mp3' },
  { id: 28, title: 'En Jeevan', artist: 'Hariharan, Saindhavi, Vaikom Vijayalakshmi', movie: 'Theri', genre: 'Melody', file: 'en jeevan.mp3' },
  { id: 29, title: 'Konji Pesida Venaam', artist: 'K. S. Chithra, Sriram Parthasarathy', movie: 'Sethupathi', genre: 'Romantic', file: 'konjii pesida vaenaam.mp3' },
  { id: 30, title: 'Neeyum Naanum Anbe', artist: 'Raghu Dixit, Sathyaprakash', movie: 'Imaikkaa Nodigal', genre: 'Soulful', file: 'neeyum naanum anbeyy.mp3' },
  { id: 31, title: 'Onavita Yaarum Yenakilla', artist: 'Need verification', movie: 'Seena Raja', genre: 'Melody', file: 'onavita yaarum yenakila.mp3' },
  { id: 32, title: 'Mailaanji', artist: 'Pradeep Kumar, Shreya Ghoshal', movie: 'Namma Veettu Pillai', genre: 'Melody', file: 'mailaanjiii.mp3' },
  { id: 33, title: 'Yaanji', artist: 'Anirudh Ravichander, Shakthisree Gopalan', movie: 'Vikram Vedha', genre: 'Pop', file: 'yaanjiii.mp3' },
  { id: 34, title: 'Kadhaippomaa', artist: 'Sid Sriram', movie: 'Oh My Kadavule', genre: 'Romantic', file: 'kadhaippomaa.mp3' },
  { id: 35, title: 'Nilayo', artist: 'Haricharan', movie: 'Bairavaa', genre: 'Melody', file: 'nilayo.mp3' },
  { id: 36, title: 'Azhagiya Soodaana Poove', artist: 'Vijay', movie: 'Bairavaa', genre: 'Vibe', file: 'azhagiya soodaana poove.mp3' },
  { id: 37, title: 'Po Indru Neeyaaga', artist: 'Dhanush, Anirudh Ravichander', movie: 'Velaiilla Pattadhari', genre: 'Soulful', file: 'po indru neeyaaga.mp3' },
  { id: 38, title: 'Kaadhalai Solla Mudiyaatha', artist: 'Yazin Nizar, Shashaa Tirupati', movie: 'Galatta Kalyanam', genre: 'Romantic', file: 'kaadhalai solla mudiyaatha.mp3' },
  { id: 39, title: 'Kannala Kannala', artist: 'Kaushik Krish, Padmalatha', movie: 'Thani Oruvan', genre: 'Romantic', file: 'kannala kannala.mp3' },
  { id: 40, title: 'Oh Oh', artist: 'Dhanush, Nikhita Gandhi', movie: 'Thangamagan', genre: 'Pop', file: 'oh oh.mp3' },
  { id: 41, title: 'Enna Solla', artist: 'Anirudh Ravichander', movie: 'Thangamagan', genre: 'Romantic', file: 'ennna sollla.mp3' },
  { id: 42, title: 'High On Love', artist: 'Sid Sriram', movie: 'Pyaar Prema Kaadhal', genre: 'Romantic', file: 'high on love.mp3' },
  { id: 43, title: 'Kaadhal Kan Kattudhe', artist: 'Anirudh Ravichander, Shashaa Tirupati', movie: 'Kaaki Sattai', genre: 'Romantic', file: 'kaadhal kan katudhe.mp3' },
  { id: 44, title: 'Paakatha Paakatha', artist: 'Vijay Yesudas, A. V. Pooja', movie: 'Varuthapadatha Valibar Sangam', genre: 'Folk', file: 'paaakathe paakaatha.mp3' },
  { id: 45, title: 'Un Mela Oru Kannu', artist: 'Jithin Raj', movie: 'Rajinimurugan', genre: 'Folk', file: 'un mela oru kannu.mp3' },
  { id: 46, title: 'Yendi Yendi', artist: 'Ilaiyaraaja, S. P. Balasubrahmanyam', movie: 'Puli', genre: 'Melody', file: 'yendi yendi.mp3' },
  { id: 47, title: 'Kannukulle', artist: 'Need verification', movie: 'Sita Ramam', genre: 'Melody', file: 'kannukullle.mp3' },
  { id: 48, title: 'Vaa Senthazhini', artist: 'Sid Sriram', movie: 'Adiyae', genre: 'Romantic', file: 'vaa sendhazhiniii.mp3' },
  { id: 49, title: 'Rathinamo', artist: 'Saurav Srisan, Tanisha Gnanavel', movie: 'Independent Single', genre: 'Indie', file: 'rathinamo.mp3' },
  { id: 50, title: 'Pavazha Malli', artist: 'Sai Abhyankkar, Shruti Haasan', movie: 'Independent Single', genre: 'Indie', file: 'pavazha malli.mp3' },
  { id: 51, title: 'Yaayum', artist: 'Naresh Iyer, Rita', movie: 'Sagaa', genre: 'Melody', file: 'yaayum.mp3' },
  { id: 52, title: 'Nee Paartha Vizhigal', artist: 'Vijay Yesudas, Swetha Mohan', movie: '3', genre: 'Soulful', file: 'nee paartha vizhigal.mp3' },
  { id: 53, title: 'Asku Laska', artist: 'Vijay Prakash, Chinmayi, Suvi', movie: 'Nanban', genre: 'Pop', file: 'aska laska.mp3' },
  { id: 54, title: 'Anbil Avan', artist: 'Devan Ekambaram, Chinmayi', movie: 'Vinnaithaandi Varuvaayaa', genre: 'Melody', file: 'anbil avan.mp3' },
  { id: 55, title: 'Annul Maelae', artist: 'Sudha Raghunathan', movie: 'Vaaranam Aayiram', genre: 'Melody', file: 'annul maele.mp3' },
  { id: 56, title: 'Nee Kavithaigala', artist: 'Pradeep Kumar', movie: 'Maragatha Naanayam', genre: 'Soulful', file: 'nee kavidhaigala.mp3' },
  { id: 57, title: 'Kaadhal Kadhai', artist: 'Manoj Krishna, Sushmitha Narasimhan', movie: 'With Love', genre: 'Indie', file: 'kaadhal kadhai.mp3' },
  { id: 58, title: 'Enai Polave', artist: 'Sublahshini', movie: 'With Love', genre: 'Indie', file: 'enai polave.mp3' },
  { id: 59, title: 'Yendi Vittu Pona', artist: 'Silambarasan TR', movie: 'Dragon', genre: 'Soulful', file: 'yendi vitu pona.mp3' },
  { id: 60, title: 'Oru Kan Jaadai', artist: 'Yuvan Shankar Raja, Benny Dayal, Shweta Pandit', movie: 'Anjaan', genre: 'Vibe', file: 'oru kan jaadai.mp3' },
  { id: 61, title: 'Naan Un', artist: 'Sathyaprakash, Shashaa Tirupati', movie: '24', genre: 'Melody', file: 'naan un.mp3' },
  { id: 62, title: 'Nee Nenacha', artist: 'Sid Sriram', movie: 'Mr. Local', genre: 'Romantic', file: 'nee nenacha.mp3' },
  { id: 63, title: 'Neethaanada', artist: 'K. Sivaangi', movie: 'Enna Solla Pogirai', genre: 'Melody', file: 'neethaanada.mp3' },
  { id: 64, title: 'Vizhi Moodi', artist: 'Karthik', movie: 'Ayan', genre: 'Romantic', file: 'vizhi moodi.mp3' },
  { id: 65, title: 'Thuli Thuli', artist: 'Haricharan, Tanvi Shah', movie: 'Paiyaa', genre: 'Vibe', file: 'thuli thuli.mp3' },
  { id: 66, title: 'Klesa Kadhaala', artist: 'Need verification', movie: 'Dada', genre: 'Soulful', file: 'klesa kadhaala.mp3' },
  { id: 67, title: 'Oxygen (Special Cover)', artist: 'AK AKASH (Creator Special)', movie: 'Bow’s Special Feature', genre: 'Special', file: 'Oxygen.mp4', special: true },
  { id: 68, title: 'Kadhal En Kaviye (Special Cover)', artist: 'AK AKASH (Creator Special)', movie: 'Bow’s Special Feature', genre: 'Special', file: 'Kadhal en kaviye.mp4', special: true }
];

const ART_PALETTES = [
  ['#ec4899', '#f43f5e'],
  ['#f472b6', '#c084fc'],
  ['#db2777', '#fb7185'],
  ['#e879f9', '#f43f5e'],
  ['#fb7185', '#f59e0b'],
  ['#a855f7', '#ec4899'],
  ['#be185d', '#f472b6'],
  ['#f43f5e', '#fb923c']
];

const SONGS = RAW_SONGS.map((track, idx) => {
  const pal = ART_PALETTES[idx % ART_PALETTES.length];
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    movie: track.movie,
    album: track.movie,
    genre: track.genre,
    file: track.file,
    src: AUDIO_BASE_URL + encodeURIComponent(track.file),
    special: Boolean(track.special),
    gradient: `linear-gradient(135deg, ${pal[0]}, ${pal[1]})`,
    accent: pal[0]
  };
});
