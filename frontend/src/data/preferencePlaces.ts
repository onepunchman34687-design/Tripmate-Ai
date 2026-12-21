export type PreferencePlace = {
  name: string
  location: string
  states: string[]
  category: string
}

export const PREFERENCE_CATEGORIES = [
  'Wildlife',
  'Mountain & Snow',
  'Museums, Science & Unique Attractions',
  'Amusement & Theme Parks',
  'Historical & Architectural',
  'Desert & Unique Landscapes',
  'Adventure & Extreme Activities',
  'Nature, Waterfalls & Forests',
  'Aquariums & Marine Life',
] as const

const P = (name: string, location: string, states: string[], category: string): PreferencePlace => ({
  name,
  location,
  states,
  category,
})

export const PREFERENCE_PLACES: PreferencePlace[] = [
  // Wildlife
  P('Jim Corbett National Park', 'Uttarakhand', ['Uttarakhand'], 'Wildlife'),
  P('Kaziranga National Park', 'Assam', ['Assam'], 'Wildlife'),
  P('Ranthambore National Park', 'Rajasthan', ['Rajasthan'], 'Wildlife'),
  P('Bandhavgarh National Park', 'Madhya Pradesh', ['Madhya Pradesh'], 'Wildlife'),
  P('Gir National Park', 'Gujarat', ['Gujarat'], 'Wildlife'),
  P('Nagarhole National Park', 'Karnataka', ['Karnataka'], 'Wildlife'),
  P('Bandipur National Park', 'Karnataka', ['Karnataka'], 'Wildlife'),
  P('Tadoba-Andhari Tiger Reserve', 'Maharashtra', ['Maharashtra'], 'Wildlife'),
  P('Kanha National Park', 'Madhya Pradesh', ['Madhya Pradesh'], 'Wildlife'),
  P('Periyar National Park', 'Kerala', ['Kerala'], 'Wildlife'),
  P('Hemis National Park', 'Ladakh', ['Ladakh'], 'Wildlife'),
  P('Sundarbans National Park', 'West Bengal', ['West Bengal'], 'Wildlife'),
  P('Pench National Park', 'Madhya Pradesh / Maharashtra', ['Madhya Pradesh', 'Maharashtra'], 'Wildlife'),
  P('Satpura National Park', 'Madhya Pradesh', ['Madhya Pradesh'], 'Wildlife'),
  P('Manas National Park', 'Assam', ['Assam'], 'Wildlife'),
  P('Dudhwa National Park', 'Uttar Pradesh', ['Uttar Pradesh'], 'Wildlife'),
  P('Bhadra Wildlife Sanctuary', 'Karnataka', ['Karnataka'], 'Wildlife'),
  P('Kali Tiger Reserve', 'Karnataka', ['Karnataka'], 'Wildlife'),
  P('Panna National Park', 'Madhya Pradesh', ['Madhya Pradesh'], 'Wildlife'),
  P('Sariska Tiger Reserve', 'Rajasthan', ['Rajasthan'], 'Wildlife'),
  P('Namdapha National Park', 'Arunachal Pradesh', ['Arunachal Pradesh'], 'Wildlife'),
  P('Nameri National Park', 'Assam', ['Assam'], 'Wildlife'),
  P('Valmiki National Park', 'Bihar', ['Bihar'], 'Wildlife'),
  P('Similipal National Park', 'Odisha', ['Odisha'], 'Wildlife'),
  P('Mudumalai National Park', 'Tamil Nadu', ['Tamil Nadu'], 'Wildlife'),

  // Mountain & Snow
  P('Gulmarg', 'Jammu and Kashmir', ['Jammu and Kashmir'], 'Mountain & Snow'),
  P('Auli', 'Uttarakhand', ['Uttarakhand'], 'Mountain & Snow'),
  P('Manali', 'Himachal Pradesh', ['Himachal Pradesh'], 'Mountain & Snow'),
  P('Spiti Valley', 'Himachal Pradesh', ['Himachal Pradesh'], 'Mountain & Snow'),
  P('Leh', 'Ladakh', ['Ladakh'], 'Mountain & Snow'),
  P('Sonamarg', 'Jammu and Kashmir', ['Jammu and Kashmir'], 'Mountain & Snow'),
  P('Tawang', 'Arunachal Pradesh', ['Arunachal Pradesh'], 'Mountain & Snow'),
  P('Yumthang Valley', 'Sikkim', ['Sikkim'], 'Mountain & Snow'),

  // Museums, Science & Unique Attractions
  P('Visvesvaraya Industrial and Technological Museum', 'Bengaluru, Karnataka', ['Karnataka'], 'Museums, Science & Unique Attractions'),
  P('National Science Centre', 'New Delhi', ['Delhi'], 'Museums, Science & Unique Attractions'),
  P('Indian Museum', 'Kolkata, West Bengal', ['West Bengal'], 'Museums, Science & Unique Attractions'),
  P('Salar Jung Museum', 'Hyderabad, Telangana', ['Telangana'], 'Museums, Science & Unique Attractions'),
  P('Birla Industrial and Technological Museum', 'Kolkata, West Bengal', ['West Bengal'], 'Museums, Science & Unique Attractions'),
  P('Sudha Cars Museum', 'Hyderabad, Telangana', ['Telangana'], 'Museums, Science & Unique Attractions'),
  P('Indian Space Research Organisation Space Exhibition Centre', 'Bengaluru, Karnataka', ['Karnataka'], 'Museums, Science & Unique Attractions'),
  P('National Rail Museum', 'New Delhi', ['Delhi'], 'Museums, Science & Unique Attractions'),

  // Amusement & Theme Parks
  P('Wonderla', 'Bengaluru, Karnataka', ['Karnataka'], 'Amusement & Theme Parks'),
  P('Imagicaa', 'Khopoli, Maharashtra', ['Maharashtra'], 'Amusement & Theme Parks'),
  P('Ramoji Film City', 'Hyderabad, Telangana', ['Telangana'], 'Amusement & Theme Parks'),
  P('Wonderla', 'Kochi, Kerala', ['Kerala'], 'Amusement & Theme Parks'),
  P('Wonderla', 'Hyderabad, Telangana', ['Telangana'], 'Amusement & Theme Parks'),
  P('Nicco Park', 'Kolkata, West Bengal', ['West Bengal'], 'Amusement & Theme Parks'),
  P('MGM Dizzee World', 'Chennai, Tamil Nadu', ['Tamil Nadu'], 'Amusement & Theme Parks'),
  P('Worlds of Wonder', 'Noida, Uttar Pradesh', ['Uttar Pradesh'], 'Amusement & Theme Parks'),

  // Historical & Architectural
  P('Taj Mahal', 'Agra, Uttar Pradesh', ['Uttar Pradesh'], 'Historical & Architectural'),
  P('Hampi', 'Karnataka', ['Karnataka'], 'Historical & Architectural'),
  P('Ajanta Caves', 'Maharashtra', ['Maharashtra'], 'Historical & Architectural'),
  P('Ellora Caves', 'Maharashtra', ['Maharashtra'], 'Historical & Architectural'),
  P('Hawa Mahal', 'Jaipur, Rajasthan', ['Rajasthan'], 'Historical & Architectural'),
  P('Konark Sun Temple', 'Odisha', ['Odisha'], 'Historical & Architectural'),
  P('Red Fort', 'Delhi', ['Delhi'], 'Historical & Architectural'),
  P('Mysore Palace', 'Karnataka', ['Karnataka'], 'Historical & Architectural'),
  P('Gol Gumbaz', 'Vijayapura, Karnataka', ['Karnataka'], 'Historical & Architectural'),

  // Desert & Unique Landscapes
  P('Rann of Kutch', 'Gujarat', ['Gujarat'], 'Desert & Unique Landscapes'),
  P('Thar Desert', 'Rajasthan', ['Rajasthan'], 'Desert & Unique Landscapes'),
  P('Jaisalmer Sand Dunes', 'Rajasthan', ['Rajasthan'], 'Desert & Unique Landscapes'),
  P('Valley of Flowers', 'Uttarakhand', ['Uttarakhand'], 'Desert & Unique Landscapes'),
  P('Lonar Crater Lake', 'Maharashtra', ['Maharashtra'], 'Desert & Unique Landscapes'),
  P('Living Root Bridges', 'Meghalaya', ['Meghalaya'], 'Desert & Unique Landscapes'),
  P('Barren Island Volcano', 'Andaman Islands', ['Andaman and Nicobar Islands'], 'Desert & Unique Landscapes'),
  P('Marble Rocks', 'Jabalpur, Madhya Pradesh', ['Madhya Pradesh'], 'Desert & Unique Landscapes'),

  // Adventure & Extreme Activities
  P('River Rafting', 'Rishikesh, Uttarakhand', ['Uttarakhand'], 'Adventure & Extreme Activities'),
  P('Paragliding', 'Bir Billing, Himachal Pradesh', ['Himachal Pradesh'], 'Adventure & Extreme Activities'),
  P('Scuba Diving', 'Netrani Island, Karnataka', ['Karnataka'], 'Adventure & Extreme Activities'),
  P('Bungee Jumping', 'Rishikesh, Uttarakhand', ['Uttarakhand'], 'Adventure & Extreme Activities'),
  P('Skydiving', 'Mysuru, Karnataka', ['Karnataka'], 'Adventure & Extreme Activities'),
  P('Trekking', 'Western Ghats, Karnataka', ['Karnataka'], 'Adventure & Extreme Activities'),
  P('Caving', 'Meghalaya', ['Meghalaya'], 'Adventure & Extreme Activities'),
  P('Dune Bashing', 'Jaisalmer, Rajasthan', ['Rajasthan'], 'Adventure & Extreme Activities'),
  P('Skiing', 'Gulmarg, Jammu and Kashmir', ['Jammu and Kashmir'], 'Adventure & Extreme Activities'),
  P('Surfing', 'Kovalam, Kerala', ['Kerala'], 'Adventure & Extreme Activities'),

  // Nature, Waterfalls & Forests
  P('Jog Falls', 'Karnataka', ['Karnataka'], 'Nature, Waterfalls & Forests'),
  P('Dudhsagar Falls', 'Goa', ['Goa'], 'Nature, Waterfalls & Forests'),
  P('Athirappilly Falls', 'Kerala', ['Kerala'], 'Nature, Waterfalls & Forests'),
  P('Nohkalikai Falls', 'Meghalaya', ['Meghalaya'], 'Nature, Waterfalls & Forests'),
  P('Cherrapunji', 'Meghalaya', ['Meghalaya'], 'Nature, Waterfalls & Forests'),
  P('Munnar', 'Kerala', ['Kerala'], 'Nature, Waterfalls & Forests'),
  P('Coorg', 'Karnataka', ['Karnataka'], 'Nature, Waterfalls & Forests'),
  P('Wayanad', 'Kerala', ['Kerala'], 'Nature, Waterfalls & Forests'),
  P('Dandeli', 'Karnataka', ['Karnataka'], 'Nature, Waterfalls & Forests'),
  P('Valley of Flowers', 'Uttarakhand', ['Uttarakhand'], 'Nature, Waterfalls & Forests'),

  // Aquariums & Marine Life
  P('Taraporewala Aquarium', 'Mumbai, Maharashtra', ['Maharashtra'], 'Aquariums & Marine Life'),
  P('Matsyadarshini Aquarium', 'Visakhapatnam, Andhra Pradesh', ['Andhra Pradesh'], 'Aquariums & Marine Life'),
  P('Marine Aquarium and Regional Centre', 'Digha, West Bengal', ['West Bengal'], 'Aquariums & Marine Life'),
  P('Samudrika Marine Museum', 'Port Blair, Andaman', ['Andaman and Nicobar Islands'], 'Aquariums & Marine Life'),
  P('Marine Aquarium', 'Trivandrum, Kerala', ['Kerala'], 'Aquariums & Marine Life'),
  P('BARC Aquarium', 'Mumbai, Maharashtra', ['Maharashtra'], 'Aquariums & Marine Life'),
]
