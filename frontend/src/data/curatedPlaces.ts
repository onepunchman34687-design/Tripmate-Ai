import type { CuratedPlace } from '../components/DestinationExplorer'

export type CuratedStateGroup = { state: string; places: CuratedPlace[] }

const P = (name: string, region: string, type: string, _image: string, days: string, nearby: string[]): CuratedPlace => ({ name, region, state: region.split(',')[0].trim(), type, image: `https://picsum.photos/seed/${encodeURIComponent(name)}/600/400`, days, nearby })

export const CURATED_GROUPS: CuratedStateGroup[] = [
  { state: 'Andhra Pradesh', places: [
    P('Visakhapatnam','Andhra Pradesh, India','Coast & hills','','2–3 days',['Kailasagiri','Borra Caves','Araku Valley']),
    P('Tirupati','Andhra Pradesh, India','Spiritual & heritage','','2 days',['Sri Venkateswara Temple','Talakona Waterfalls','Chandragiri Fort']),
    P('Vijayawada','Andhra Pradesh, India','City & river','','1–2 days',['Kanaka Durga Temple','Undavalli Caves','Prakasam Barrage']),
  ]},
  { state: 'Arunachal Pradesh', places: [
    P('Tawang','Arunachal Pradesh, India','Mountains & monasteries','','3–4 days',['Tawang Monastery','Sela Pass','Madhuri Lake']),
    P('Ziro','Arunachal Pradesh, India','Valley & culture','','2–3 days',['Ziro Valley','Meghna Cave Temple','Talley Valley Wildlife Sanctuary']),
    P('Itanagar','Arunachal Pradesh, India','Capital & culture','','1–2 days',['Ita Fort','Ganga Lake','Namdapha National Park']),
  ]},
  { state: 'Assam', places: [
    P('Guwahati','Assam, India','City & river','','2 days',['Kamakhya Temple','Umananda Island','Pobitora Wildlife Sanctuary']),
    P('Kaziranga','Assam, India','Wildlife & nature','','2–3 days',['Kaziranga National Park','Kakochang Waterfalls','Majuli Island']),
    P('Majuli','Assam, India','River island & culture','','2 days',['Satras of Majuli','Mishing Village','Kamalabari Satra']),
  ]},
  { state: 'Bihar', places: [
    P('Bodh Gaya','Bihar, India','Spiritual heritage','','2 days',['Mahabodhi Temple','Great Buddha Statue','Dungeshwari Cave Temples']),
    P('Nalanda','Bihar, India','History & heritage','','1–2 days',['Nalanda University Ruins','Nalanda Archaeological Museum','Rajgir']),
    P('Patna','Bihar, India','City & history','','1–2 days',['Golghar','Takht Sri Patna Sahib','Bihar Museum']),
  ]},
  { state: 'Chhattisgarh', places: [
    P('Raipur','Chhattisgarh, India','City & culture','','1–2 days',['Nandan Van Zoo','Purkhouti Muktangan','Barnawapara Wildlife Sanctuary']),
    P('Jagdalpur','Chhattisgarh, India','Waterfalls & nature','','2–3 days',['Chitrakote Falls','Kanger Valley National Park','Tirathgarh Falls']),
    P('Sirpur','Chhattisgarh, India','Heritage & temples','','1 day',['Laxman Temple','Buddha Vihara','Barnawapara Sanctuary']),
  ]},
  { state: 'Goa', places: [
    P('Panaji','Goa, India','City & culture','','2 days',['Fontainhas','Miramar Beach','Dona Paula']),
    P('Calangute','Goa, India','Beach & leisure','','2–3 days',['Baga Beach','Fort Aguada','Anjuna Beach']),
    P('Old Goa','Goa, India','Heritage & churches','','1 day',['Basilica of Bom Jesus','Se Cathedral','Church of St. Cajetan']),
  ]},
  { state: 'Gujarat', places: [
    P('Ahmedabad','Gujarat, India','Heritage & city','','2 days',['Sabarmati Ashram','Adalaj Stepwell','Kankaria Lake']),
    P('Dwarka','Gujarat, India','Spiritual & coast','','2 days',['Dwarkadhish Temple','Bet Dwarka','Rukmini Devi Temple']),
    P('Kutch','Gujarat, India','Desert & culture','','2–3 days',['White Rann of Kutch','Kalo Dungar','Bhuj']),
  ]},
  { state: 'Haryana', places: [
    P('Gurugram','Haryana, India','City & leisure','','1–2 days',['Sultanpur Bird Sanctuary','Kingdom of Dreams','Cyber Hub']),
    P('Kurukshetra','Haryana, India','Spiritual & history','','1 day',['Brahma Sarovar','Jyotisar','Kurukshetra Panorama & Science Centre']),
    P('Panchkula','Haryana, India','Hills & gardens','','1–2 days',['Morni Hills','Pinjore Gardens','Cactus Garden']),
  ]},
  { state: 'Himachal Pradesh', places: [
    P('Shimla','Himachal Pradesh, India','Hills & heritage','','2–3 days',['The Ridge','Kufri','Jakhoo Temple']),
    P('Manali','Himachal Pradesh, India','Mountains & adventure','','4–6 days',['Solang Valley','Hadimba Temple','Rohtang Pass']),
    P('Dharamshala','Himachal Pradesh, India','Mountains & culture','','2–3 days',['McLeod Ganj','Triund Trek','Namgyal Monastery']),
  ]},
  { state: 'Jharkhand', places: [
    P('Ranchi','Jharkhand, India','Waterfalls & city','','2 days',['Hundru Falls','Jonha Falls','Rock Garden']),
    P('Deoghar','Jharkhand, India','Spiritual & heritage','','1–2 days',['Baidyanath Temple','Naulakha Temple','Trikuta Hills']),
    P('Jamshedpur','Jharkhand, India','City & nature','','1–2 days',['Jubilee Park','Dimna Lake','Dalma Wildlife Sanctuary']),
  ]},
  { state: 'Karnataka', places: [
    P('Bengaluru','Karnataka, India','City & gardens','','2 days',['Lalbagh','Bangalore Palace','Nandi Hills']),
    P('Mysuru','Karnataka, India','Heritage & palaces','','2 days',['Mysore Palace','Chamundi Hills','Brindavan Gardens']),
    P('Hampi','Karnataka, India','Ruins & heritage','','2–3 days',['Virupaksha Temple','Vittala Temple','Matanga Hill']),
  ]},
  { state: 'Kerala', places: [
    P('Munnar','Kerala, India','Hills & tea gardens','','2–3 days',['Eravikulam National Park','Tea Museum','Mattupetty Dam']),
    P('Alleppey','Kerala, India','Backwaters & houseboats','','1–2 days',['Alleppey Backwaters','Marari Beach','Ambalappuzha Temple']),
    P('Kochi','Kerala, India','Coast & heritage','','2 days',['Fort Kochi','Mattancherry Palace','Cherai Beach']),
  ]},
  { state: 'Madhya Pradesh', places: [
    P('Bhopal','Madhya Pradesh, India','Lakes & heritage','','2 days',['Upper Lake','Sanchi Stupa','Bhimbetka Rock Shelters']),
    P('Khajuraho','Madhya Pradesh, India','Temples & heritage','','1–2 days',['Khajuraho Temples','Panna National Park','Raneh Falls']),
    P('Ujjain','Madhya Pradesh, India','Spiritual & heritage','','1–2 days',['Mahakaleshwar Temple','Ram Ghat','Kal Bhairav Temple']),
  ]},
  { state: 'Maharashtra', places: [
    P('Mumbai','Maharashtra, India','City & coast','','2–3 days',['Gateway of India','Marine Drive','Elephanta Caves']),
    P('Pune','Maharashtra, India','City & heritage','','2 days',['Shaniwar Wada','Sinhagad Fort','Aga Khan Palace']),
    P('Aurangabad','Maharashtra, India','Heritage & caves','','2–3 days',['Ajanta Caves','Ellora Caves','Bibi Ka Maqbara']),
  ]},
  { state: 'Manipur', places: [
    P('Imphal','Manipur, India','Culture & history','','2 days',['Kangla Fort','Loktak Lake','IMA Market']),
    P('Moirang','Manipur, India','Lake & history','','1–2 days',['Loktak Lake','INA Memorial','Keibul Lamjao National Park']),
    P('Ukhrul','Manipur, India','Hills & nature','','2 days',['Shirui Hills','Khangkhui Cave','Nillai Tea Estate']),
  ]},
  { state: 'Meghalaya', places: [
    P('Shillong','Meghalaya, India','Hills & music','','2–3 days',['Umiam Lake','Elephant Falls','Shillong Peak']),
    P('Cherrapunji','Meghalaya, India','Waterfalls & nature','','2 days',['Nohkalikai Falls','Living Root Bridges','Mawsmai Cave']),
    P('Dawki','Meghalaya, India','River & nature','','1–2 days',['Umngot River','Mawlynnong Village','Shnongpdeng']),
  ]},
  { state: 'Mizoram', places: [
    P('Aizawl','Mizoram, India','Hills & culture','','2 days',['Durtlang Hills','Mizoram State Museum','Solomon\'s Temple']),
    P('Champhai','Mizoram, India','Valley & views','','2 days',['Rih Dil','Murlen National Park','Lengteng Wildlife Sanctuary']),
    P('Lunglei','Mizoram, India','Hills & nature','','1–2 days',['Khawnglung Wildlife Sanctuary','Saikuti Hall','Zobawk Sports Academy View']),
  ]},
  { state: 'Nagaland', places: [
    P('Kohima','Nagaland, India','History & culture','','2 days',['Kohima War Cemetery','Kisama Heritage Village','Dzukou Valley']),
    P('Dimapur','Nagaland, India','City & history','','1–2 days',['Kachari Ruins','Triple Falls','Diezephe Craft Village']),
    P('Mokokchung','Nagaland, India','Culture & villages','','2 days',['Longkhum Village','Ungma Village','Chuchuyimlang Village']),
  ]},
  { state: 'Odisha', places: [
    P('Bhubaneswar','Odisha, India','Temples & heritage','','2 days',['Lingaraj Temple','Udayagiri Caves','Nandankanan Zoological Park']),
    P('Puri','Odisha, India','Spiritual & beach','','2 days',['Jagannath Temple','Puri Beach','Konark Sun Temple']),
    P('Konark','Odisha, India','Heritage & coast','','1 day',['Konark Sun Temple','Chandrabhaga Beach','ASI Museum']),
  ]},
  { state: 'Punjab', places: [
    P('Amritsar','Punjab, India','Spiritual & heritage','','2 days',['Golden Temple','Jallianwala Bagh','Wagah Border']),
    P('Chandigarh','Punjab, India','City & gardens','','1–2 days',['Rock Garden','Sukhna Lake','Rose Garden']),
    P('Patiala','Punjab, India','Heritage & culture','','1–2 days',['Qila Mubarak','Sheesh Mahal','Baradari Gardens']),
  ]},
  { state: 'Rajasthan', places: [
    P('Jaipur','Rajasthan, India','Culture & heritage','','3–4 days',['Amber Fort','Hawa Mahal','City Palace','Jantar Mantar']),
    P('Udaipur','Rajasthan, India','Lakes & culture','','2–3 days',['City Palace','Lake Pichola','Saheliyon Ki Bari']),
    P('Jaisalmer','Rajasthan, India','Desert & forts','','2–3 days',['Jaisalmer Fort','Sam Sand Dunes','Patwon Ki Haveli']),
  ]},
  { state: 'Sikkim', places: [
    P('Gangtok','Sikkim, India','Mountains & monasteries','','2–3 days',['MG Marg','Rumtek Monastery','Tsomgo Lake']),
    P('Pelling','Sikkim, India','Views & heritage','','2 days',['Pemayangtse Monastery','Rabdentse Ruins','Khecheopalri Lake']),
    P('Lachung','Sikkim, India','Valley & snow','','2–3 days',['Yumthang Valley','Zero Point','Lachung Monastery']),
  ]},
  { state: 'Tamil Nadu', places: [
    P('Chennai','Tamil Nadu, India','City & coast','','2 days',['Marina Beach','Kapaleeshwarar Temple','Fort St. George']),
    P('Madurai','Tamil Nadu, India','Temples & heritage','','1–2 days',['Meenakshi Amman Temple','Thirumalai Nayakkar Palace','Gandhi Memorial Museum']),
    P('Ooty','Tamil Nadu, India','Hills & nature','','2–3 days',['Ooty Botanical Gardens','Ooty Lake','Doddabetta Peak']),
  ]},
  { state: 'Telangana', places: [
    P('Hyderabad','Telangana, India','City & heritage','','2–3 days',['Charminar','Golconda Fort','Hussain Sagar Lake']),
    P('Warangal','Telangana, India','Temples & forts','','1–2 days',['Warangal Fort','Thousand Pillar Temple','Ramappa Temple']),
    P('Nagarjuna Sagar','Telangana, India','Dam & nature','','1 day',['Nagarjuna Sagar Dam','Ethipothala Falls','Nagarjunakonda Museum']),
  ]},
  { state: 'Tripura', places: [
    P('Agartala','Tripura, India','Palaces & culture','','1–2 days',['Ujjayanta Palace','Neermahal','Tripura Sundari Temple']),
    P('Unakoti','Tripura, India','Heritage & rock carvings','','1 day',['Unakoti Rock Carvings','Unakoti Eco Park','Kailashahar']),
    P('Jampui Hills','Tripura, India','Hills & nature','','1–2 days',['Jampui Hills Viewpoint','Vanghmun Village','Eden Tourist Lodge Area']),
  ]},
  { state: 'Uttar Pradesh', places: [
    P('Agra','Uttar Pradesh, India','Heritage & monuments','','1–2 days',['Taj Mahal','Agra Fort','Mehtab Bagh']),
    P('Varanasi','Uttar Pradesh, India','Spiritual & river','','2–3 days',['Kashi Vishwanath Temple','Dashashwamedh Ghat','Sarnath']),
    P('Lucknow','Uttar Pradesh, India','Culture & food','','2 days',['Bara Imambara','Rumi Darwaza','Hazratganj']),
  ]},
  { state: 'Uttarakhand', places: [
    P('Rishikesh','Uttarakhand, India','River & spiritual','','2–3 days',['Laxman Jhula','Triveni Ghat','Neer Garh Waterfall']),
    P('Nainital','Uttarakhand, India','Lake & hills','','2–3 days',['Naini Lake','Naina Devi Temple','Snow View Point']),
    P('Mussoorie','Uttarakhand, India','Hills & views','','2–3 days',['Kempty Falls','Gun Hill','Mall Road']),
  ]},
  { state: 'West Bengal', places: [
    P('Kolkata','West Bengal, India','City & culture','','2–3 days',['Victoria Memorial','Howrah Bridge','Dakshineswar Kali Temple']),
    P('Darjeeling','West Bengal, India','Hills & tea','','2–3 days',['Tiger Hill','Batasia Loop','Darjeeling Himalayan Railway']),
    P('Sundarbans','West Bengal, India','Wildlife & nature','','2 days',['Sundarbans National Park','Sajnekhali Watch Tower','Dobanki Watch Tower']),
  ]},
  { state: 'Andaman and Nicobar Islands', places: [
    P('Port Blair','Andaman and Nicobar Islands, India','Islands & history','','2–3 days',['Cellular Jail','Corbyn\'s Cove Beach','Ross Island']),
    P('Havelock Island','Andaman and Nicobar Islands, India','Beach & water','','2–3 days',['Radhanagar Beach','Elephant Beach','Kalapathar Beach']),
    P('Neil Island','Andaman and Nicobar Islands, India','Quiet island','','1–2 days',['Laxmanpur Beach','Bharatpur Beach','Natural Bridge']),
  ]},
  { state: 'Chandigarh', places: [
    P('Chandigarh','Chandigarh, India','City & gardens','','1–2 days',['Rock Garden','Sukhna Lake','Capitol Complex']),
    P('Sector 17 & Rose Garden','Chandigarh, India','Garden & leisure','','Half day',['Sector 17 Plaza','Government Museum and Art Gallery','Shanti Kunj']),
    P('Leisure Valley','Chandigarh, India','City & leisure','','1 day',['Leisure Valley','Butterfly Park','Terraced Garden']),
  ]},
  { state: 'Dadra and Nagar Haveli and Daman and Diu', places: [
    P('Daman','Dadra and Nagar Haveli and Daman and Diu, India','Coast & heritage','','1–2 days',['Devka Beach','Jampore Beach','Moti Daman Fort']),
    P('Diu','Dadra and Nagar Haveli and Daman and Diu, India','Island & forts','','2 days',['Diu Fort','Naida Caves','Nagoa Beach']),
    P('Silvassa','Dadra and Nagar Haveli and Daman and Diu, India','Nature & culture','','1–2 days',['Vanganga Lake Garden','Tribal Cultural Museum','Dudhni Lake']),
  ]},
  { state: 'Delhi', places: [
    P('Old Delhi','Delhi, India','Heritage & food','','1–2 days',['Red Fort','Jama Masjid','Chandni Chowk']),
    P('New Delhi','Delhi, India','Monuments & city','','2 days',['India Gate','Humayun\'s Tomb','Qutub Minar']),
    P('South Delhi','Delhi, India','Parks & heritage','','1–2 days',['Lotus Temple','Hauz Khas Village','Lodhi Garden']),
  ]},
  { state: 'Jammu and Kashmir', places: [
    P('Srinagar','Jammu and Kashmir, India','Lakes & gardens','','3–4 days',['Dal Lake','Mughal Gardens','Shankaracharya Temple']),
    P('Gulmarg','Jammu and Kashmir, India','Mountains & snow','','2 days',['Gulmarg Gondola','Apharwat Peak','Strawberry Valley']),
    P('Pahalgam','Jammu and Kashmir, India','Valley & nature','','2–3 days',['Betaab Valley','Aru Valley','Lidder River']),
  ]},
  { state: 'Ladakh', places: [
    P('Leh','Ladakh, India','Mountains & culture','','3–4 days',['Leh Palace','Shanti Stupa','Magnetic Hill']),
    P('Nubra Valley','Ladakh, India','Desert & valley','','2 days',['Diskit Monastery','Hunder Sand Dunes','Turtuk Village']),
    P('Pangong Lake','Ladakh, India','Lake & mountains','','1–2 days',['Pangong Tso','Chang La Pass','Hemis Monastery']),
  ]},
  { state: 'Lakshadweep', places: [
    P('Agatti Island','Lakshadweep, India','Island & lagoon','','2–3 days',['Agatti Lagoon','Bangaram Island','Kalpitti Island']),
    P('Kavaratti','Lakshadweep, India','Island & culture','','2 days',['Kavaratti Lagoon','Ujra Mosque','Marine Aquarium']),
    P('Minicoy Island','Lakshadweep, India','Island & lighthouse','','2 days',['Minicoy Lighthouse','Thundi Beach','Juma Mosque']),
  ]},
  { state: 'Puducherry', places: [
    P('Puducherry','Puducherry, India','Coast & heritage','','2–3 days',['Promenade Beach','Auroville','French Quarter']),
    P('Auroville','Puducherry, India','Culture & calm','','1 day',['Matrimandir Viewpoint','Auroville Beach','Serenity Beach']),
    P('Paradise Beach','Puducherry, India','Beach & nature','','Half day',['Chunnambar Boat House','Paradise Beach','Ousteri Lake']),
  ]},
]

export const CURATED_PLACES: CuratedPlace[] = CURATED_GROUPS.flatMap(group => group.places)
export const CURATED_STATE_NAMES = CURATED_GROUPS.map(group => group.state)
