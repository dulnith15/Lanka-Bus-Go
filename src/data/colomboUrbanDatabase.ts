import {
  ColomboInstitution,
  ColomboRouteInstitutionLink,
  ColomboUrbanRoute,
  InstitutionCategory,
  InstitutionPlacement,
  InstitutionVerification,
  InstitutionWithRouteMatches
} from '../types/colomboUrban';

export const COLOMBO_INSTITUTIONS: Record<string, ColomboInstitution> = {
  // --- HOSPITALS ---
  durdans_hospital: {
    id: 'durdans_hospital',
    nameSi: 'දර්ඩන්ස් රෝහල',
    nameEn: 'Durdans Hospital',
    category: 'HOSPITAL',
    areaEn: 'Kollupitiya (Colombo 03)',
    areaSi: 'කොල්ලුපිටිය',
    searchQuery: 'Durdans Hospital, Alfred Place, Colombo 03, Sri Lanka'
  },
  panadura_base_hospital: {
    id: 'panadura_base_hospital',
    nameSi: 'පානදුර මූලික රෝහල',
    nameEn: 'Panadura Base Hospital',
    category: 'HOSPITAL',
    areaEn: 'Panadura',
    areaSi: 'පානදුර',
    searchQuery: 'Base Hospital Panadura, Panadura, Sri Lanka'
  },
  medihelp_mount_lavinia: {
    id: 'medihelp_mount_lavinia',
    nameSi: 'Medihelp Hospital – ගල්කිස්ස',
    nameEn: 'Medihelp Hospital – Mount Lavinia',
    category: 'HOSPITAL',
    areaEn: 'Mount Lavinia',
    areaSi: 'ගල්කිස්ස',
    searchQuery: 'Medihelp Hospitals Mount Lavinia, Galle Road, Dehiwala-Mount Lavinia, Sri Lanka'
  },
  royal_hospital_wellawatte: {
    id: 'royal_hospital_wellawatte',
    nameSi: 'Royal Hospital – වැල්ලවත්ත',
    nameEn: 'Royal Hospital – Wellawatte',
    category: 'HOSPITAL',
    areaEn: 'Wellawatte (Colombo 06)',
    areaSi: 'වැල්ලවත්ත',
    searchQuery: 'Royal Hospital, W.A. Silva Mawatha, Wellawatte, Colombo 06, Sri Lanka'
  },
  nawaloka_hospital: {
    id: 'nawaloka_hospital',
    nameSi: 'නවලෝක රෝහල',
    nameEn: 'Nawaloka Hospital',
    category: 'HOSPITAL',
    areaEn: 'Colombo 02',
    areaSi: 'කොළඹ 02',
    searchQuery: 'Nawaloka Hospitals PLC, Deshamanya H K Dharmadasa Mawatha, Colombo 02, Sri Lanka'
  },
  national_blood_transfusion: {
    id: 'national_blood_transfusion',
    nameSi: 'ජාතික රුධිර පාරවිලයන මධ්‍යස්ථානය',
    nameEn: 'National Blood Transfusion Service (NBTS)',
    category: 'HOSPITAL',
    areaEn: 'Narahenpita (Colombo 05)',
    areaSi: 'නාරාහේන්පිට',
    searchQuery: 'National Blood Transfusion Service Sri Lanka, Narahenpita, Colombo 05, Sri Lanka',
    keywords: ['blood bank', 'nbts', 'රුධිර']
  },
  lanka_hospitals: {
    id: 'lanka_hospitals',
    nameSi: 'ලංකා රෝහල',
    nameEn: 'Lanka Hospitals',
    category: 'HOSPITAL',
    areaEn: 'Narahenpita (Colombo 05)',
    areaSi: 'නාරාහේන්පිට',
    searchQuery: 'The Lanka Hospitals Corporation PLC, Elvitigala Mawatha, Colombo 05, Sri Lanka'
  },
  asiri_surgical_hospital: {
    id: 'asiri_surgical_hospital',
    nameSi: 'ආසිරි ශල්‍ය රෝහල (Asiri Surgical)',
    nameEn: 'Asiri Surgical Hospital',
    category: 'HOSPITAL',
    areaEn: 'Narahenpita (Colombo 05)',
    areaSi: 'නාරාහේන්පිට',
    searchQuery: 'Asiri Surgical Hospital, Kirimandala Mawatha, Colombo 05, Sri Lanka',
    keywords: ['asiri', 'ආසිරි']
  },
  asiri_hospital_kirula: {
    id: 'asiri_hospital_kirula',
    nameSi: 'ආසිරි රෝහල (Asiri Hospital)',
    nameEn: 'Asiri Medical Hospital',
    category: 'HOSPITAL',
    areaEn: 'Narahenpita / Kirula Road',
    areaSi: 'නාරාහේන්පිට / කිරුළ පාර',
    searchQuery: 'Asiri Medical Hospital, Kirula Road, Colombo 05, Sri Lanka',
    keywords: ['asiri', 'ආසිරි']
  },
  park_hospital: {
    id: 'park_hospital',
    nameSi: 'Park Hospital',
    nameEn: 'Park Hospital',
    category: 'HOSPITAL',
    areaEn: 'Narahenpita (Colombo 05)',
    areaSi: 'නාරාහේන්පිට',
    searchQuery: 'Park Hospitals, Park Road, Colombo 05, Sri Lanka'
  },
  national_hospital_sl: {
    id: 'national_hospital_sl',
    nameSi: 'කොළඹ ජාතික රෝහල',
    nameEn: 'National Hospital of Sri Lanka',
    category: 'HOSPITAL',
    areaEn: 'Colombo 10 (Regent Street / Borella)',
    areaSi: 'කොළඹ 10',
    searchQuery: 'National Hospital of Sri Lanka, Regent Street, Colombo 10, Sri Lanka',
    keywords: ['general hospital', 'nhsl', 'ජාතික රෝහල']
  },
  national_eye_hospital: {
    id: 'national_eye_hospital',
    nameSi: 'ජාතික අක්ෂි රෝහල',
    nameEn: 'National Eye Hospital Colombo',
    category: 'HOSPITAL',
    areaEn: 'Deans Road / Town Hall (Colombo 10)',
    areaSi: 'කොළඹ 10',
    searchQuery: 'National Eye Hospital Sri Lanka, Deans Road, Colombo 10, Sri Lanka',
    keywords: ['eye hospital', 'අක්ෂි රෝහල']
  },
  vision_care_ward_place: {
    id: 'vision_care_ward_place',
    nameSi: 'Vision Care',
    nameEn: 'Vision Care Opticals (Ward Place)',
    category: 'HOSPITAL',
    areaEn: 'Ward Place / Town Hall',
    areaSi: 'වෝඩ් පෙදෙස',
    searchQuery: 'Vision Care Head Office, Ward Place, Colombo 07, Sri Lanka'
  },
  golden_key_hospital: {
    id: 'golden_key_hospital',
    nameSi: 'ගෝල්ඩන් කී අක්ෂි හා කන් නාසා රෝහල',
    nameEn: 'Golden Key Eye & ENT Hospital',
    category: 'HOSPITAL',
    areaEn: 'Rajagiriya / Cotta Road',
    areaSi: 'රාජගිරිය',
    searchQuery: 'Golden Key Eye and ENT Hospital, Cotta Road, Rajagiriya, Sri Lanka'
  },
  national_ayurveda_hospital: {
    id: 'national_ayurveda_hospital',
    nameSi: 'ජාතික ආයුර්වේද ශික්ෂණ රෝහල (බොරැල්ල)',
    nameEn: 'National Ayurveda Teaching Hospital – Borella',
    category: 'HOSPITAL',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'National Ayurveda Teaching Hospital, Borella, Colombo 08, Sri Lanka',
    keywords: ['ayurveda', 'ආයුර්වේද']
  },
  lady_ridgeway_hospital: {
    id: 'lady_ridgeway_hospital',
    nameSi: 'ළමා රෝහල (Lady Ridgeway)',
    nameEn: 'Lady Ridgeway Hospital for Children',
    category: 'HOSPITAL',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Lady Ridgeway Hospital for Children, Dr Danister De Silva Mawatha, Colombo 08, Sri Lanka',
    keywords: ['lrh', 'children hospital', 'ළමා රෝහල']
  },
  castle_street_hospital: {
    id: 'castle_street_hospital',
    nameSi: 'කාසල් වීදිය කාන්තා රෝහල',
    nameEn: 'Castle Street Hospital for Women',
    category: 'HOSPITAL',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Castle Street Hospital for Women, Colombo 08, Sri Lanka'
  },
  de_soysa_hospital: {
    id: 'de_soysa_hospital',
    nameSi: 'ද සොයිසා කාන්තා රෝහල',
    nameEn: 'De Soysa Hospital for Women',
    category: 'HOSPITAL',
    areaEn: 'Maradana / Borella (Colombo 08)',
    areaSi: 'කොළඹ 08',
    searchQuery: 'De Soysa Maternity Hospital, Kynsey Road, Colombo 08, Sri Lanka'
  },
  medical_research_institute: {
    id: 'medical_research_institute',
    nameSi: 'වෛද්‍ය පර්යේෂණ ආයතනය (MRI)',
    nameEn: 'Medical Research Institute (MRI)',
    category: 'HOSPITAL',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Medical Research Institute of Sri Lanka, Dr Danister De Silva Mawatha, Colombo 08, Sri Lanka'
  },
  nimh_angoda: {
    id: 'nimh_angoda',
    nameSi: 'ජාතික මානසික සෞඛ්‍ය විද්‍යායතනය (NIMH – අංගොඩ)',
    nameEn: 'National Institute of Mental Health (NIMH) – Angoda',
    category: 'HOSPITAL',
    areaEn: 'Angoda / Mulleriyawa',
    areaSi: 'අංගොඩ',
    searchQuery: 'National Institute of Mental Health, Angoda, Mulleriyawa New Town, Sri Lanka'
  },
  idh_hospital: {
    id: 'idh_hospital',
    nameSi: 'ජාතික බෝවන රෝග විද්‍යායතනය (IDH)',
    nameEn: 'National Institute of Infectious Diseases (IDH)',
    category: 'HOSPITAL',
    areaEn: 'Angoda / Gothatuwa',
    areaSi: 'අංගොඩ / ගොතටුව',
    searchQuery: 'National Institute of Infectious Diseases IDH, Mulleriyawa New Town, Sri Lanka'
  },
  sri_jayewardenepura_hospital: {
    id: 'sri_jayewardenepura_hospital',
    nameSi: 'ශ්‍රී ජයවර්ධනපුර මහ රෝහල',
    nameEn: 'Sri Jayewardenepura General Hospital',
    category: 'HOSPITAL',
    areaEn: 'Thalapathpitiya / Nugegoda',
    areaSi: 'තලපත්පිටිය',
    searchQuery: 'Sri Jayewardenepura General Hospital, Thalapathpitiya, Nugegoda, Sri Lanka'
  },
  colombo_south_kalubowila: {
    id: 'colombo_south_kalubowila',
    nameSi: 'කළුබෝවිල ශික්ෂණ රෝහල',
    nameEn: 'Colombo South Teaching Hospital – Kalubowila',
    category: 'HOSPITAL',
    areaEn: 'Kalubowila / Dehiwala',
    areaSi: 'කළුබෝවිල',
    searchQuery: 'Colombo South Teaching Hospital Kalubowila, Dehiwala, Sri Lanka'
  },
  oruwala_hospital: {
    id: 'oruwala_hospital',
    nameSi: 'ඔරුවල රෝහල (අතුරුගිරිය)',
    nameEn: 'Oruwala Hospital (Athurugiriya)',
    category: 'HOSPITAL',
    areaEn: 'Oruwala / Athurugiriya',
    areaSi: 'ඔරුවල / අතුරුගිරිය',
    searchQuery: 'Divisional Hospital Athurugiriya Oruwala, Athurugiriya, Sri Lanka'
  },
  neville_fernando_hospital: {
    id: 'neville_fernando_hospital',
    nameSi: 'නෙවිල් ප්‍රනාන්දු ශික්ෂණ රෝහල',
    nameEn: 'Dr. Neville Fernando Teaching Hospital',
    category: 'HOSPITAL',
    areaEn: 'Malabe',
    areaSi: 'මාලඹේ',
    searchQuery: 'Dr Neville Fernando Teaching Hospital, Millennium Drive, Malabe, Sri Lanka'
  },
  hemas_hospital_thalawathugoda: {
    id: 'hemas_hospital_thalawathugoda',
    nameSi: 'හේමාස් රෝහල – තලවතුගොඩ',
    nameEn: 'Hemas Hospital – Thalawathugoda',
    category: 'HOSPITAL',
    areaEn: 'Thalawathugoda',
    areaSi: 'තලවතුගොඩ',
    searchQuery: 'Hemas Hospital Thalawathugoda, Pannipitiya Road, Thalawathugoda, Sri Lanka'
  },
  arora_hospital_borella: {
    id: 'arora_hospital_borella',
    nameSi: 'Arora Hospital – බොරැල්ල',
    nameEn: 'Arora Hospital – Borella',
    category: 'HOSPITAL',
    areaEn: 'Borella',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Borella, Colombo 08, Sri Lanka'
  },
  dental_institute_ward_place: {
    id: 'dental_institute_ward_place',
    nameSi: 'දන්ත වෛද්‍ය ආයතනය (වෝඩ් පෙදෙස)',
    nameEn: 'National Dental Institute – Ward Place',
    category: 'HOSPITAL',
    areaEn: 'Ward Place (Colombo 07)',
    areaSi: 'වෝඩ් පෙදෙස',
    searchQuery: 'Dental Institute, Ward Place, Colombo 07, Sri Lanka'
  },
  meegoda_ayurveda_hospital: {
    id: 'meegoda_ayurveda_hospital',
    nameSi: 'මීගොඩ ආයුර්වේද රෝහල',
    nameEn: 'Meegoda Ayurveda Hospital',
    category: 'HOSPITAL',
    areaEn: 'Meegoda',
    areaSi: 'මීගොඩ',
    searchQuery: 'Ayurveda Hospital Meegoda, High Level Road, Meegoda, Sri Lanka'
  },

  // --- SCHOOLS ---
  st_peters_college: {
    id: 'st_peters_college',
    nameSi: 'සාන්ත පීතර විද්‍යාලය',
    nameEn: "St. Peter's College",
    category: 'SCHOOL',
    areaEn: 'Bambalapitiya (Colombo 04)',
    areaSi: 'බම්බලපිටිය',
    searchQuery: "St. Peter's College, Galle Road, Colombo 04, Sri Lanka"
  },
  visakha_vidyalaya: {
    id: 'visakha_vidyalaya',
    nameSi: 'විශාඛා විද්‍යාලය',
    nameEn: 'Visakha Vidyalaya',
    category: 'SCHOOL',
    areaEn: 'Bambalapitiya (Colombo 04/05)',
    areaSi: 'වජිර පාර / බම්බලපිටිය',
    searchQuery: 'Visakha Vidyalaya, Vajira Road, Colombo 04, Sri Lanka'
  },
  st_pauls_milagiriya: {
    id: 'st_pauls_milagiriya',
    nameSi: 'සාන්ත පාවුලු බාලිකා විද්‍යාලය',
    nameEn: "St. Paul's Girls' School, Milagiriya",
    category: 'SCHOOL',
    areaEn: 'Milagiriya / Bambalapitiya',
    areaSi: 'මිලාගිරිය',
    searchQuery: "St Paul's Girls School Milagiriya, Galle Road, Colombo 04, Sri Lanka"
  },
  holy_family_convent: {
    id: 'holy_family_convent',
    nameSi: 'ශුද්ධ වූ පවුලේ කන්‍යාරාමය (Holy Family Convent)',
    nameEn: 'Holy Family Convent, Bambalapitiya',
    category: 'SCHOOL',
    areaEn: 'Bambalapitiya (Colombo 04)',
    areaSi: 'බම්බලපිටිය',
    searchQuery: 'Holy Family Convent, Retreat Road, Colombo 04, Sri Lanka'
  },
  colombo_hindu_college: {
    id: 'colombo_hindu_college',
    nameSi: 'Colombo Hindu College',
    nameEn: 'Hindu College Ratmalana / Colombo',
    category: 'SCHOOL',
    areaEn: 'Ratmalana / Bambalapitiya',
    areaSi: 'රත්මලාන / බම්බලපිටිය',
    searchQuery: 'Colombo Hindu College, Galle Road, Ratmalana, Sri Lanka'
  },
  muslim_ladies_college: {
    id: 'muslim_ladies_college',
    nameSi: 'Muslim Ladies’ College',
    nameEn: "Muslim Ladies' College",
    category: 'SCHOOL',
    areaEn: 'Bambalapitiya (Colombo 04)',
    areaSi: 'බම්බලපිටිය',
    searchQuery: "Muslim Ladies' College, Kensinghton Gardens, Colombo 04, Sri Lanka"
  },
  mahanama_college: {
    id: 'mahanama_college',
    nameSi: 'මහානාම විද්‍යාලය',
    nameEn: 'Mahanama College',
    category: 'SCHOOL',
    areaEn: 'Kollupitiya (Colombo 03)',
    areaSi: 'කොල්ලුපිටිය',
    searchQuery: 'Mahanama College, Galle Road, Colombo 03, Sri Lanka'
  },
  defence_services_college: {
    id: 'defence_services_college',
    nameSi: 'Defence Services College',
    nameEn: 'Defence Services College Colombo',
    category: 'SCHOOL',
    areaEn: 'Slave Island (Colombo 02)',
    areaSi: 'කොම්පඤ්ඤවීදිය',
    searchQuery: 'Defence Services College, Malay Street, Colombo 02, Sri Lanka'
  },
  zahira_college: {
    id: 'zahira_college',
    nameSi: 'සහිරා විද්‍යාලය',
    nameEn: 'Zahira College Colombo',
    category: 'SCHOOL',
    areaEn: 'Maradana (Colombo 10)',
    areaSi: 'මරදාන',
    searchQuery: 'Zahira College, Orabi Pasha Mawatha, Colombo 10, Sri Lanka'
  },
  ananda_college: {
    id: 'ananda_college',
    nameSi: 'ආනන්ද විද්‍යාලය',
    nameEn: 'Ananda College Colombo',
    category: 'SCHOOL',
    areaEn: 'Maradana (Colombo 10)',
    areaSi: 'මරදාන',
    searchQuery: 'Ananda College, Maradana Road, Colombo 10, Sri Lanka'
  },
  nalanda_college: {
    id: 'nalanda_college',
    nameSi: 'නාලන්ද විද්‍යාලය',
    nameEn: 'Nalanda College Colombo',
    category: 'SCHOOL',
    areaEn: 'Campbell Place (Colombo 10)',
    areaSi: 'කොළඹ 10',
    searchQuery: 'Nalanda College, Sri Dhamma Mawatha, Colombo 10, Sri Lanka'
  },
  ds_senanayake_college: {
    id: 'ds_senanayake_college',
    nameSi: 'ඩී. එස්. සේනානායක විද්‍යාලය',
    nameEn: 'D. S. Senanayake College',
    category: 'SCHOOL',
    areaEn: 'Gregory Road / Borella (Colombo 07)',
    areaSi: 'කොළඹ 07',
    searchQuery: 'D. S. Senanayake College, Gregorys Road, Colombo 07, Sri Lanka'
  },
  isipathana_college: {
    id: 'isipathana_college',
    nameSi: 'ඉසිපතන විද්‍යාලය',
    nameEn: 'Isipathana College',
    category: 'SCHOOL',
    areaEn: 'Havelock Town / Park Road (Colombo 05)',
    areaSi: 'හැව්ලොක් ටවුන්',
    searchQuery: 'Isipathana College, Park Road, Colombo 05, Sri Lanka'
  },
  carey_college: {
    id: 'carey_college',
    nameSi: 'කේරි විද්‍යාලය (Carey College)',
    nameEn: 'Carey College Colombo',
    category: 'SCHOOL',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Carey College, Kynsey Road, Colombo 08, Sri Lanka'
  },
  devi_balika_vidyalaya: {
    id: 'devi_balika_vidyalaya',
    nameSi: 'දේවි බාලිකා විද්‍යාලය',
    nameEn: 'Devi Balika Vidyalaya',
    category: 'SCHOOL',
    areaEn: 'Borella / Castle Street (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Devi Balika Vidyalaya, Model Farm Road, Colombo 08, Sri Lanka'
  },
  cww_kannangara_vidyalaya: {
    id: 'cww_kannangara_vidyalaya',
    nameSi: 'සී. ඩබ්. ඩබ්. කන්නන්ගර විද්‍යාලය',
    nameEn: 'C.W.W. Kannangara Vidyalaya',
    category: 'SCHOOL',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'C.W.W. Kannangara Vidyalaya, Borella, Colombo 08, Sri Lanka'
  },
  gothatuwa_maha_vidyalaya: {
    id: 'gothatuwa_maha_vidyalaya',
    nameSi: 'ගොතටුව මහා විද්‍යාලය',
    nameEn: 'Gothatuwa Maha Vidyalaya',
    category: 'SCHOOL',
    areaEn: 'Gothatuwa',
    areaSi: 'ගොතටුව',
    searchQuery: 'Gothatuwa Maha Vidyalaya, Gothatuwa New Town, Sri Lanka'
  },
  st_benedicts_college: {
    id: 'st_benedicts_college',
    nameSi: 'සාන්ත බෙනඩික්ට් විද්‍යාලය',
    nameEn: "St. Benedict's College",
    category: 'SCHOOL',
    areaEn: 'Kotahena (Colombo 13)',
    areaSi: 'කොටහේන',
    searchQuery: "St. Benedict's College, Kotahena, Colombo 13, Sri Lanka"
  },
  good_shepherd_convent: {
    id: 'good_shepherd_convent',
    nameSi: 'Good Shepherd Convent',
    nameEn: 'Good Shepherd Convent, Kotahena',
    category: 'SCHOOL',
    areaEn: 'Kotahena (Colombo 13)',
    areaSi: 'කොටහේන',
    searchQuery: 'Good Shepherd Convent, Kotahena, Colombo 13, Sri Lanka'
  },
  st_thomas_mount_lavinia: {
    id: 'st_thomas_mount_lavinia',
    nameSi: 'සාන්ත තෝමස් විද්‍යාලය (ගල්කිස්ස)',
    nameEn: "S. Thomas' College, Mount Lavinia",
    category: 'SCHOOL',
    areaEn: 'Mount Lavinia',
    areaSi: 'ගල්කිස්ස',
    searchQuery: "S. Thomas' College, Hotel Road, Dehiwala-Mount Lavinia, Sri Lanka"
  },
  rathnavali_balika_borella: {
    id: 'rathnavali_balika_borella',
    nameSi: 'රත්නාවලී බාලිකා විද්‍යාලය',
    nameEn: 'Rathnavali Balika Vidyalaya – Borella',
    category: 'SCHOOL',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Rathnavali Balika Vidyalaya, Borella, Colombo 08, Sri Lanka'
  },
  dharmapala_pannipitiya: {
    id: 'dharmapala_pannipitiya',
    nameSi: 'ධර්මපාල විද්‍යාලය – පන්නිපිටිය',
    nameEn: 'Dharmapala Vidyalaya – Pannipitiya',
    category: 'SCHOOL',
    areaEn: 'Pannipitiya',
    areaSi: 'පන්නිපිටිය',
    searchQuery: 'Dharmapala Vidyalaya, High Level Road, Pannipitiya, Sri Lanka'
  },
  presidents_college_maharagama: {
    id: 'presidents_college_maharagama',
    nameSi: 'ජනාධිපති විද්‍යාලය – මහරගම',
    nameEn: "President's College – Maharagama",
    category: 'SCHOOL',
    areaEn: 'Maharagama',
    areaSi: 'මහරගම',
    searchQuery: "President's College, Maharagama, Sri Lanka"
  },
  gateway_college_rajagiriya: {
    id: 'gateway_college_rajagiriya',
    nameSi: 'Gateway College – රාජගිරිය',
    nameEn: 'Gateway College – Rajagiriya',
    category: 'SCHOOL',
    areaEn: 'Rajagiriya',
    areaSi: 'රාජගිරිය',
    searchQuery: 'Gateway College Colombo, Koswatte Road, Rajagiriya, Sri Lanka'
  },
  overseas_school_colombo: {
    id: 'overseas_school_colombo',
    nameSi: 'Overseas School of Colombo – පැලවත්ත',
    nameEn: 'The Overseas School of Colombo – Pelawatta',
    category: 'SCHOOL',
    areaEn: 'Pelawatta / Battaramulla',
    areaSi: 'පැලවත්ත',
    searchQuery: 'The Overseas School of Colombo, Pelawatta, Battaramulla, Sri Lanka'
  },
  wesley_college_borella: {
    id: 'wesley_college_borella',
    nameSi: 'වෙස්ලි විද්‍යාලය – බොරැල්ල',
    nameEn: 'Wesley College – Borella',
    category: 'SCHOOL',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Wesley College, Karlsruhe Gardens, Colombo 08, Sri Lanka'
  },
  buddhist_ladies_college: {
    id: 'buddhist_ladies_college',
    nameSi: 'බෞද්ධ කාන්තා විද්‍යාලය (Buddhist Ladies College)',
    nameEn: "Buddhist Ladies' College",
    category: 'SCHOOL',
    areaEn: 'Kollupitiya / Town Hall (Colombo 07)',
    areaSi: 'කොල්ලුපිටිය / කොළඹ 07',
    searchQuery: "Buddhist Ladies' College, Anagarika Dharmapala Mawatha, Colombo 07, Sri Lanka"
  },
  sri_subhuthi_national_school: {
    id: 'sri_subhuthi_national_school',
    nameSi: 'ශ්‍රී සුභූති ජාතික පාසල',
    nameEn: 'Sri Subhuthi National School (Battaramulla)',
    category: 'SCHOOL',
    areaEn: 'Battaramulla',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Sri Subhuthi National School, Battaramulla, Sri Lanka'
  },
  thalangama_ceylon_church_school: {
    id: 'thalangama_ceylon_church_school',
    nameSi: 'තලංගම සිලෝන් චර්ච් විද්‍යාලය',
    nameEn: 'Thalangama Ceylon Church School',
    category: 'SCHOOL',
    areaEn: 'Thalangama / Battaramulla',
    areaSi: 'තලංගම',
    searchQuery: 'Thalangama, Battaramulla, Sri Lanka'
  },
  malabe_boys_school: {
    id: 'malabe_boys_school',
    nameSi: 'මාලඹේ පිරිමි විද්‍යාලය',
    nameEn: "Malabe Boys' Model School",
    category: 'SCHOOL',
    areaEn: 'Malabe',
    areaSi: 'මාලඹේ',
    searchQuery: 'Boys Model School Malabe, Malabe, Sri Lanka'
  },
  hokandara_maha_vidyalaya: {
    id: 'hokandara_maha_vidyalaya',
    nameSi: 'හෝකන්දර මහා විද්‍යාලය',
    nameEn: 'Hokandara Maha Vidyalaya',
    category: 'SCHOOL',
    areaEn: 'Hokandara',
    areaSi: 'හෝකන්දර',
    searchQuery: 'Hokandara Vidyaraja Maha Vidyalaya, Hokandara, Sri Lanka'
  },
  mahinda_rajapaksa_vidyalaya: {
    id: 'mahinda_rajapaksa_vidyalaya',
    nameSi: 'මහින්ද රාජපක්ෂ විද්‍යාලය',
    nameEn: 'Mahinda Rajapaksa Vidyalaya (Homagama)',
    category: 'SCHOOL',
    areaEn: 'Homagama / Pitipana',
    areaSi: 'හෝමාගම / පිටිපන',
    searchQuery: 'Mahinda Rajapaksa Vidyalaya, Pitipana, Homagama, Sri Lanka'
  },
  meegoda_maha_vidyalaya: {
    id: 'meegoda_maha_vidyalaya',
    nameSi: 'මීගොඩ මහා විද්‍යාලය',
    nameEn: 'Meegoda Maha Vidyalaya',
    category: 'SCHOOL',
    areaEn: 'Meegoda',
    areaSi: 'මීගොඩ',
    searchQuery: 'Meegoda Maha Vidyalaya, Meegoda, Sri Lanka'
  },

  // --- UNIVERSITIES & INSTITUTES ---
  iit_city_campus: {
    id: 'iit_city_campus',
    nameSi: 'IIT City Campus',
    nameEn: 'IIT City Campus',
    category: 'UNIVERSITY',
    areaEn: 'Bambalapitiya / Wellawatte',
    areaSi: 'බම්බලපිටිය / වැල්ලවත්ත',
    searchQuery: 'Informatics Institute of Technology IIT City Campus, Ramakrishna Road, Colombo 06, Sri Lanka'
  },
  university_of_colombo: {
    id: 'university_of_colombo',
    nameSi: 'කොළඹ විශ්වවිද්‍යාලය',
    nameEn: 'University of Colombo',
    category: 'UNIVERSITY',
    areaEn: 'Reid Avenue / Cinnamon Gardens (Colombo 03/07)',
    areaSi: 'කොළඹ 07',
    searchQuery: 'University of Colombo, Kumaratunga Munidasa Mawatha, Colombo 03, Sri Lanka'
  },
  faculty_of_medicine_uoc: {
    id: 'faculty_of_medicine_uoc',
    nameSi: 'කොළඹ විශ්වවිද්‍යාලයීය වෛද්‍ය පීඨය',
    nameEn: 'Faculty of Medicine, University of Colombo',
    category: 'UNIVERSITY',
    areaEn: 'Kynsey Road (Colombo 08)',
    areaSi: 'කින්සි පාර / බොරැල්ල',
    searchQuery: 'Faculty of Medicine University of Colombo, Kynsey Road, Colombo 08, Sri Lanka'
  },
  cipm_head_office: {
    id: 'cipm_head_office',
    nameSi: 'CIPM ප්‍රධාන කාර්යාලය',
    nameEn: 'CIPM Sri Lanka Head Office',
    category: 'UNIVERSITY',
    areaEn: 'Narahenpita (Colombo 05)',
    areaSi: 'නාරාහේන්පිට',
    searchQuery: 'Chartered Institute of Personnel Management CIPM Sri Lanka, Vijaya Kumaratunga Mawatha, Colombo 05, Sri Lanka'
  },
  sliit_malabe: {
    id: 'sliit_malabe',
    nameSi: 'SLIIT විශ්වවිද්‍යාලය (මාලඹේ)',
    nameEn: 'SLIIT Campus – Malabe',
    category: 'UNIVERSITY',
    areaEn: 'Malabe',
    areaSi: 'මාලඹේ',
    searchQuery: 'SLIIT Malabe Campus, New Kandy Road, Malabe, Sri Lanka'
  },
  cinec_malabe: {
    id: 'cinec_malabe',
    nameSi: 'CINEC Campus (මාලඹේ)',
    nameEn: 'CINEC Campus – Malabe',
    category: 'UNIVERSITY',
    areaEn: 'Malabe',
    areaSi: 'මාලඹේ',
    searchQuery: 'CINEC Campus, Millennium Drive, Malabe, Sri Lanka'
  },
  aquinas_college: {
    id: 'aquinas_college',
    nameSi: 'ඇක්වයිනාස් උසස් අධ්‍යාපන ආයතනය (Aquinas)',
    nameEn: 'Aquinas College of Higher Studies',
    category: 'UNIVERSITY',
    areaEn: 'Maradana / Borella (Colombo 08)',
    areaSi: 'මරදාන / බොරැල්ල',
    searchQuery: 'Aquinas College of Higher Studies, Gnanartha Pradeepa Mawatha, Colombo 08, Sri Lanka'
  },
  open_university_nawala: {
    id: 'open_university_nawala',
    nameSi: 'ශ්‍රී ලංකා විවෘත විශ්වවිද්‍යාලය (නාවල)',
    nameEn: 'Open University of Sri Lanka (Nawala)',
    category: 'UNIVERSITY',
    areaEn: 'Nawala / Nugegoda',
    areaSi: 'නාවල',
    searchQuery: 'The Open University of Sri Lanka, Nawala, Nugegoda, Sri Lanka'
  },
  nisd_rajagiriya: {
    id: 'nisd_rajagiriya',
    nameSi: 'ජාතික සමාජ සංවර්ධන ආයතනය (NISD)',
    nameEn: 'National Institute of Social Development (NISD)',
    category: 'UNIVERSITY',
    areaEn: 'Rajagiriya / Seeduwa',
    areaSi: 'රාජගිරිය',
    searchQuery: 'National Institute of Social Development, Nawala Road, Rajagiriya, Sri Lanka'
  },
  naita_rajagiriya: {
    id: 'naita_rajagiriya',
    nameSi: 'NAITA (වෘත්තීය හා කාර්මික පුහුණු අධිකාරිය)',
    nameEn: 'NAITA Head Office (Rajagiriya)',
    category: 'UNIVERSITY',
    areaEn: 'Welikada / Rajagiriya',
    areaSi: 'රාජගිරිය',
    searchQuery: 'National Apprentice and Industrial Training Authority NAITA, Rajagiriya, Sri Lanka'
  },
  nils_battaramulla: {
    id: 'nils_battaramulla',
    nameSi: 'ජාතික කම්කරු අධ්‍යයන ආයතනය (NILS)',
    nameEn: 'National Institute of Labour Studies (NILS)',
    category: 'UNIVERSITY',
    areaEn: 'Narahenpita / Battaramulla',
    areaSi: 'නාරාහේන්පිට / බත්තරමුල්ල',
    searchQuery: 'National Institute of Labour Studies, Colombo, Sri Lanka'
  },

  // --- GOVERNMENT & PUBLIC DEPARTMENTS ---
  rmv_narahenpita: {
    id: 'rmv_narahenpita',
    nameSi: 'මෝටර් රථ ප්‍රවාහන දෙපාර්තමේන්තුව (RMV – නාරාහේන්පිට)',
    nameEn: 'Department of Motor Traffic (RMV – Narahenpita)',
    category: 'GOVERNMENT',
    areaEn: 'Narahenpita (Colombo 05)',
    areaSi: 'නාරාහේන්පිට',
    searchQuery: 'Department of Motor Traffic, Elvitigala Mawatha, Narahenpita, Colombo 05, Sri Lanka',
    keywords: ['rmv', 'dmt', 'licensing', 'මෝටර් රථ']
  },
  rmv_werahera: {
    id: 'rmv_werahera',
    nameSi: 'මෝටර් රථ ප්‍රවාහන දෙපාර්තමේන්තුව – වේරහැර (RMV)',
    nameEn: 'Department of Motor Traffic – Werahera (RMV)',
    category: 'GOVERNMENT',
    areaEn: 'Werahera / Boralesgamuwa',
    areaSi: 'වේරහැර',
    searchQuery: 'Department of Motor Traffic Werahera, Boralesgamuwa, Sri Lanka',
    keywords: ['rmv', 'werahera', 'driving license', 'වේරහැර']
  },
  ntb_ntc_narahenpita: {
    id: 'ntb_ntc_narahenpita',
    nameSi: 'ජාතික ප්‍රවාහන මණ්ඩලය / කොමිෂන් සභාව (NTB / NTC)',
    nameEn: 'National Transport Commission / Board (NTC / NTB)',
    category: 'GOVERNMENT',
    areaEn: 'Narahenpita (Colombo 05)',
    areaSi: 'නාරාහේන්පිට',
    searchQuery: 'National Transport Commission, Elvitigala Mawatha, Colombo 05, Sri Lanka'
  },
  colombo_district_secretariat: {
    id: 'colombo_district_secretariat',
    nameSi: 'කොළඹ දිස්ත්‍රික් ලේකම් කාර්යාලය (කච්චේරිය)',
    nameEn: 'Colombo District Secretariat (Narahenpita)',
    category: 'GOVERNMENT',
    areaEn: 'Narahenpita (Colombo 05)',
    areaSi: 'නාරාහේන්පිට',
    searchQuery: 'Colombo District Secretariat, Narahenpita, Colombo 05, Sri Lanka'
  },
  attorney_general_dept: {
    id: 'attorney_general_dept',
    nameSi: 'නීතිපති දෙපාර්තමේන්තුව',
    nameEn: "Attorney General's Department",
    category: 'GOVERNMENT',
    areaEn: 'Hulftsdorp / Colombo 12',
    areaSi: 'අලුත්කඩේ / කොළඹ 12',
    searchQuery: "Attorney General's Department, Hulftsdorp Street, Colombo 12, Sri Lanka"
  },
  slfi_colombo: {
    id: 'slfi_colombo',
    nameSi: 'ශ්‍රී ලංකා පදනම් ආයතනය (SLFI)',
    nameEn: 'Sri Lanka Foundation Institute (SLFI)',
    category: 'GOVERNMENT',
    areaEn: 'Independence Square (Colombo 07)',
    areaSi: 'නිදහස් චතුරස්‍රය / කොළඹ 07',
    searchQuery: 'Sri Lanka Foundation Institute, Independence Square, Colombo 07, Sri Lanka'
  },
  dept_govt_printing: {
    id: 'dept_govt_printing',
    nameSi: 'රජයේ මුද්‍රණ දෙපාර්තමේන්තුව',
    nameEn: 'Department of Government Printing',
    category: 'GOVERNMENT',
    areaEn: 'Dematagoda / Borella (Colombo 08)',
    areaSi: 'බොරැල්ල / දෙමටගොඩ',
    searchQuery: 'Department of Government Printing, Dr Danister De Silva Mawatha, Colombo 08, Sri Lanka'
  },
  ciaboc_colombo: {
    id: 'ciaboc_colombo',
    nameSi: 'අල්ලස් හෝ දූෂණ විමර්ශන කොමිෂන් සභාව (CIABOC)',
    nameEn: 'Commission to Investigate Allegations of Bribery or Corruption (CIABOC)',
    category: 'GOVERNMENT',
    areaEn: 'Malalasekera Mawatha / Narahenpita',
    areaSi: 'කොළඹ 07 / නාරාහේන්පිට',
    searchQuery: 'CIABOC, Malalasekera Mawatha, Colombo 07, Sri Lanka'
  },
  colombo_municipal_council: {
    id: 'colombo_municipal_council',
    nameSi: 'කොළඹ මහ නගර සභාව (Town Hall)',
    nameEn: 'Colombo Municipal Council (Town Hall)',
    category: 'GOVERNMENT',
    areaEn: 'Town Hall (Colombo 07)',
    areaSi: 'ටවුන් හෝල් / කොළඹ 07',
    searchQuery: 'Colombo Municipal Council Town Hall, Dr C.W.W. Kannangara Mawatha, Colombo 07, Sri Lanka'
  },
  dept_govt_information: {
    id: 'dept_govt_information',
    nameSi: 'රජයේ ප්‍රවෘත්ති දෙපාර්තමේන්තුව',
    nameEn: 'Department of Government Information',
    category: 'GOVERNMENT',
    areaEn: 'Narahenpita / Polhengoda',
    areaSi: 'නාරාහේන්පිට / පොල්හේන්ගොඩ',
    searchQuery: 'Department of Government Information, Kirulapone Avenue, Colombo 05, Sri Lanka'
  },
  land_commissioner_dept: {
    id: 'land_commissioner_dept',
    nameSi: 'ඉඩම් කොමසාරිස් දෙපාර්තමේන්තුව',
    nameEn: "Land Commissioner General's Department",
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla / Narahenpita',
    areaSi: 'මිහිකත මැදුර / නාරාහේන්පිට',
    searchQuery: "Land Commissioner General's Department, Colombo, Sri Lanka"
  },
  kirulapone_police: {
    id: 'kirulapone_police',
    nameSi: 'කිරුළපන පොලිස් ස්ථානය',
    nameEn: 'Kirulapone Police Station',
    category: 'GOVERNMENT',
    areaEn: 'Kirulapone (Colombo 05)',
    areaSi: 'කිරුළපන',
    searchQuery: 'Kirulapone Police Station, High Level Road, Colombo 05, Sri Lanka'
  },
  colombo_magistrates_court: {
    id: 'colombo_magistrates_court',
    nameSi: 'කොළඹ මහේස්ත්‍රාත් අධිකරණය',
    nameEn: "Colombo Magistrate's Court",
    category: 'GOVERNMENT',
    areaEn: 'Hulftsdorp (Colombo 12)',
    areaSi: 'අලුත්කඩේ',
    searchQuery: "Chief Magistrate's Court, Hulftsdorp, Colombo 12, Sri Lanka"
  },
  kolonnawa_divisional_sec: {
    id: 'kolonnawa_divisional_sec',
    nameSi: 'කොළොන්නාව ප්‍රාදේශීය ලේකම් කාර්යාලය',
    nameEn: 'Kolonnawa Divisional Secretariat',
    category: 'GOVERNMENT',
    areaEn: 'Kolonnawa / Wellampitiya',
    areaSi: 'කොළොන්නාව',
    searchQuery: 'Divisional Secretariat Kolonnawa, Wellampitiya, Sri Lanka'
  },
  kolonnawa_urban_council: {
    id: 'kolonnawa_urban_council',
    nameSi: 'කොළොන්නාව නගර සභාව',
    nameEn: 'Kolonnawa Urban Council',
    category: 'GOVERNMENT',
    areaEn: 'Kolonnawa',
    areaSi: 'කොළොන්නාව',
    searchQuery: 'Kolonnawa Urban Council, Wellampitiya, Sri Lanka'
  },
  dematagoda_police: {
    id: 'dematagoda_police',
    nameSi: 'දෙමටගොඩ පොලිස් ස්ථානය',
    nameEn: 'Dematagoda Police Station',
    category: 'GOVERNMENT',
    areaEn: 'Dematagoda (Colombo 09)',
    areaSi: 'දෙමටගොඩ',
    searchQuery: 'Dematagoda Police Station, Dematagoda, Colombo 09, Sri Lanka'
  },
  orugodawatta_customs: {
    id: 'orugodawatta_customs',
    nameSi: 'ඔරුගොඩවත්ත රේගු අංගනය',
    nameEn: 'Orugodawatta Customs Yard',
    category: 'GOVERNMENT',
    areaEn: 'Orugodawatta',
    areaSi: 'ඔරුගොඩවත්ත',
    searchQuery: 'Sri Lanka Customs Examination Yard Orugodawatta, Wellampitiya, Sri Lanka'
  },
  grandpass_police: {
    id: 'grandpass_police',
    nameSi: 'ග්‍රෑන්ඩ්පාස් පොලිස් ස්ථානය',
    nameEn: 'Grandpass Police Station',
    category: 'GOVERNMENT',
    areaEn: 'Grandpass (Colombo 14)',
    areaSi: 'ග්‍රෑන්ඩ්පාස්',
    searchQuery: 'Grandpass Police Station, Grandpass Road, Colombo 14, Sri Lanka'
  },
  ministry_of_buddhasasana: {
    id: 'ministry_of_buddhasasana',
    nameSi: 'බුද්ධශාසන, ආගමික හා සංස්කෘතික කටයුතු අමාත්‍යාංශය',
    nameEn: 'Ministry of Buddhasasana, Religious and Cultural Affairs',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla / Sethsiripaya',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Ministry of Buddhasasana Religious and Cultural Affairs, Battaramulla, Sri Lanka'
  },
  kotte_municipal_council: {
    id: 'kotte_municipal_council',
    nameSi: 'ශ්‍රී ජයවර්ධනපුර කෝට්ටේ මහ නගර සභාව',
    nameEn: 'Sri Jayawardenepura Kotte Municipal Council',
    category: 'GOVERNMENT',
    areaEn: 'Rajagiriya / Kotte',
    areaSi: 'රාජගිරිය / කෝට්ටේ',
    searchQuery: 'Sri Jayawardenepura Kotte Municipal Council, Rajagiriya, Sri Lanka'
  },
  sethsiripaya: {
    id: 'sethsiripaya',
    nameSi: 'සෙත්සිරිපාය පරිපාලන සංකීර්ණය',
    nameEn: 'Sethsiripaya Administrative Complex',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Sethsiripaya Stage I & II, Battaramulla, Sri Lanka'
  },
  rupavahini_corp: {
    id: 'rupavahini_corp',
    nameSi: 'ශ්‍රී ලංකා රූපවාහිනී සංස්ථාව',
    nameEn: 'Sri Lanka Rupavahini Corporation',
    category: 'GOVERNMENT',
    areaEn: 'Independence Square (Colombo 07)',
    areaSi: 'කොළඹ 07',
    searchQuery: 'Sri Lanka Rupavahini Corporation, Independence Square, Colombo 07, Sri Lanka'
  },
  national_film_corp: {
    id: 'national_film_corp',
    nameSi: 'ජාතික චිත්‍රපට සංස්ථාව',
    nameEn: 'National Film Corporation of Sri Lanka',
    category: 'GOVERNMENT',
    areaEn: 'Bauddhaloka Mawatha (Colombo 07)',
    areaSi: 'බෞද්ධාලෝක මාවත',
    searchQuery: 'National Film Corporation of Sri Lanka, Bauddhaloka Mawatha, Colombo 07, Sri Lanka'
  },
  dept_of_irrigation: {
    id: 'dept_of_irrigation',
    nameSi: 'වාරිමාර්ග දෙපාර්තමේන්තුව',
    nameEn: 'Department of Irrigation',
    category: 'GOVERNMENT',
    areaEn: 'Bauddhaloka Mawatha (Colombo 07)',
    areaSi: 'බෞද්ධාලෝක මාවත',
    searchQuery: 'Department of Irrigation Sri Lanka, Bauddhaloka Mawatha, Colombo 07, Sri Lanka'
  },
  dept_of_examinations: {
    id: 'dept_of_examinations',
    nameSi: 'ශ්‍රී ලංකා විභාග දෙපාර්තමේන්තුව',
    nameEn: 'Department of Examinations Sri Lanka',
    category: 'GOVERNMENT',
    areaEn: 'Pelawatta / Battaramulla',
    areaSi: 'පැලවත්ත',
    searchQuery: 'Department of Examinations Sri Lanka, Pelawatta, Battaramulla, Sri Lanka'
  },
  suhurupaya_immigration: {
    id: 'suhurupaya_immigration',
    nameSi: 'ආගමන හා විගමන දෙපාර්තමේන්තුව (සුහුරුපාය)',
    nameEn: 'Department of Immigration & Emigration (Suhurupaya)',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Department of Immigration and Emigration Suhurupaya, Battaramulla, Sri Lanka',
    keywords: ['passport', 'visa', 'පාස්පෝට්', 'සුහුරුපාය']
  },
  suhurupaya_drp: {
    id: 'suhurupaya_drp',
    nameSi: 'පුද්ගලයින් ලියාපදිංචි කිරීමේ දෙපාර්තමේන්තුව (සුහුරුපාය)',
    nameEn: 'Department for Registration of Persons (Suhurupaya)',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Department for Registration of Persons Suhurupaya, Battaramulla, Sri Lanka',
    keywords: ['nic', 'identity card', 'හැඳුනුම්පත']
  },
  isurupaya_education: {
    id: 'isurupaya_education',
    nameSi: 'අධ්‍යාපන අමාත්‍යාංශය (ඉසුරුපාය)',
    nameEn: 'Ministry of Education (Isurupaya)',
    category: 'GOVERNMENT',
    areaEn: 'Pelawatta / Battaramulla',
    areaSi: 'ඉසුරුපාය / පැලවත්ත',
    searchQuery: 'Ministry of Education Isurupaya, Pelawatta, Battaramulla, Sri Lanka'
  },
  dept_social_services: {
    id: 'dept_social_services',
    nameSi: 'සමාජ සේවා දෙපාර්තමේන්තුව',
    nameEn: 'Department of Social Services',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla (Sethsiripaya)',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Department of Social Services Sethsiripaya, Battaramulla, Sri Lanka'
  },
  national_secretariat_disabilities: {
    id: 'national_secretariat_disabilities',
    nameSi: 'ආබාධ සහිත තැනැත්තන් සඳහා වූ ජාතික මහලේකම් කාර්යාලය',
    nameEn: 'National Secretariat for Persons with Disabilities',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla (Sethsiripaya)',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'National Secretariat for Persons with Disabilities, Battaramulla, Sri Lanka'
  },
  dept_samurdhi_development: {
    id: 'dept_samurdhi_development',
    nameSi: 'සමෘද්ධි සංවර්ධන දෙපාර්තමේන්තුව',
    nameEn: 'Department of Samurdhi Development',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla (Sethsiripaya)',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Department of Samurdhi Development Sethsiripaya, Battaramulla, Sri Lanka'
  },
  dept_manpower_employment: {
    id: 'dept_manpower_employment',
    nameSi: 'මිනිස්බල හා රැකීරක්ෂා දෙපාර්තමේන්තුව',
    nameEn: 'Department of Manpower and Employment',
    category: 'GOVERNMENT',
    areaEn: 'Narahenpita / Battaramulla',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Department of Manpower and Employment, Battaramulla, Sri Lanka'
  },
  ministry_environment_sobadam: {
    id: 'ministry_environment_sobadam',
    nameSi: 'පරිසර අමාත්‍යාංශය (සොබාදම් පියස)',
    nameEn: 'Ministry of Environment (Sobadam Piyasa)',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla (Robert Gunawardena Mw)',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Ministry of Environment Sobadam Piyasa, Battaramulla, Sri Lanka'
  },
  ministry_agriculture_govijana: {
    id: 'ministry_agriculture_govijana',
    nameSi: 'කෘෂිකර්ම අමාත්‍යාංශය (ගොවිජන මන්දිරය)',
    nameEn: 'Ministry of Agriculture (Govijana Mandiraya)',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Ministry of Agriculture Govijana Mandiraya, Battaramulla, Sri Lanka'
  },
  dept_official_languages: {
    id: 'dept_official_languages',
    nameSi: 'රාජ්‍ය භාෂා දෙපාර්තමේන්තුව (රාජගිරිය)',
    nameEn: 'Department of Official Languages – Rajagiriya',
    category: 'GOVERNMENT',
    areaEn: 'Rajagiriya',
    areaSi: 'රාජගිරිය',
    searchQuery: 'Department of Official Languages, Rajagiriya, Sri Lanka'
  },
  excise_department_rajagiriya: {
    id: 'excise_department_rajagiriya',
    nameSi: 'සුරාබදු දෙපාර්තමේන්තුව (රාජගිරිය)',
    nameEn: 'Excise Department of Sri Lanka – Rajagiriya',
    category: 'GOVERNMENT',
    areaEn: 'Rajagiriya',
    areaSi: 'රාජගිරිය',
    searchQuery: 'Excise Department of Sri Lanka, Rajagiriya, Sri Lanka'
  },
  social_security_board_rajagiriya: {
    id: 'social_security_board_rajagiriya',
    nameSi: 'ශ්‍රී ලංකා සමාජ ආරක්ෂණ මණ්ඩලය (රාජගිරිය)',
    nameEn: 'Sri Lanka Social Security Board – Rajagiriya',
    category: 'GOVERNMENT',
    areaEn: 'Rajagiriya',
    areaSi: 'රාජගිරිය',
    searchQuery: 'Sri Lanka Social Security Board, Rajagiriya, Sri Lanka'
  },
  slbfe_koswatta: {
    id: 'slbfe_koswatta',
    nameSi: 'ශ්‍රී ලංකා විදේශ සේවා නියුක්ති කාර්යාංශය (SLBFE)',
    nameEn: 'Sri Lanka Bureau of Foreign Employment (SLBFE)',
    category: 'GOVERNMENT',
    areaEn: 'Koswatta / Battaramulla',
    areaSi: 'කොස්වත්ත / බත්තරමුල්ල',
    searchQuery: 'Sri Lanka Bureau of Foreign Employment SLBFE, Denzil Kobbekaduwa Mawatha, Battaramulla, Sri Lanka',
    keywords: ['slbfe', 'foreign employment', 'විදේශ සේවා']
  },
  wp_dept_of_education: {
    id: 'wp_dept_of_education',
    nameSi: 'බස්නාහිර පළාත් අධ්‍යාපන දෙපාර්තමේන්තුව',
    nameEn: 'Western Province Department of Education',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Provincial Department of Education Western Province, Battaramulla, Sri Lanka'
  },
  parliament_sri_lanka: {
    id: 'parliament_sri_lanka',
    nameSi: 'ශ්‍රී ලංකා පාර්ලිමේන්තු සංකීර්ණය',
    nameEn: 'Parliament Complex of Sri Lanka',
    category: 'GOVERNMENT',
    areaEn: 'Sri Jayawardenepura Kotte',
    areaSi: 'ශ්‍රී ජයවර්ධනපුර කෝට්ටේ',
    searchQuery: 'Parliament of Sri Lanka, Sri Jayawardenepura Kotte, Sri Lanka'
  },
  wp_road_passenger_authority: {
    id: 'wp_road_passenger_authority',
    nameSi: 'බස්නාහිර පළාත් මාර්ගස්ථ මගී ප්‍රවාහන අධිකාරිය',
    nameEn: 'Road Passenger Transport Authority (Western Province)',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla / Pelawatta',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Western Province Road Passenger Transport Authority, Battaramulla, Sri Lanka'
  },
  wp_governors_office: {
    id: 'wp_governors_office',
    nameSi: 'බස්නාහිර පළාත් ආණ්ඩුකාර කාර්යාලය',
    nameEn: "Office of the Governor – Western Province",
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla / Independence Square',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Western Provincial Council Office Complex, Battaramulla, Sri Lanka'
  },
  korean_eps_center: {
    id: 'korean_eps_center',
    nameSi: 'කොරියානු විභාග මධ්‍යස්ථානය (SLBFE EPS)',
    nameEn: 'Korean Language Examination Center (SLBFE EPS)',
    category: 'GOVERNMENT',
    areaEn: 'Pannipitiya / Battaramulla',
    areaSi: 'පන්නිපිටිය / බත්තරමුල්ල',
    searchQuery: 'SLBFE Korean Training Center, Pannipitiya, Sri Lanka'
  },
  uda_battaramulla: {
    id: 'uda_battaramulla',
    nameSi: 'නාගරික සංවර්ධන අධිකාරිය (UDA)',
    nameEn: 'Urban Development Authority (UDA)',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla (Sethsiripaya)',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Urban Development Authority UDA, Sethsiripaya, Battaramulla, Sri Lanka'
  },
  kotte_zonal_education: {
    id: 'kotte_zonal_education',
    nameSi: 'ශ්‍රී ජයවර්ධනපුර කලාප අධ්‍යාපන කාර්යාලය',
    nameEn: 'Sri Jayawardenepura Zonal Education Office',
    category: 'GOVERNMENT',
    areaEn: 'Battaramulla',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Zonal Education Office Sri Jayawardenepura, Battaramulla, Sri Lanka'
  },
  kaduwela_divisional_sec: {
    id: 'kaduwela_divisional_sec',
    nameSi: 'කඩුවෙල ප්‍රාදේශීය ලේකම් කාර්යාලය',
    nameEn: 'Kaduwela Divisional Secretariat',
    category: 'GOVERNMENT',
    areaEn: 'Kaduwela / Battaramulla',
    areaSi: 'කඩුවෙල',
    searchQuery: 'Kaduwela Divisional Secretariat, Kaduwela, Sri Lanka'
  },
  kaduwela_moh: {
    id: 'kaduwela_moh',
    nameSi: 'කඩුවෙල සෞඛ්‍ය වෛද්‍ය නිලධාරී කාර්යාලය (MOH)',
    nameEn: 'Kaduwela MOH Office',
    category: 'GOVERNMENT',
    areaEn: 'Kaduwela',
    areaSi: 'කඩුවෙල',
    searchQuery: 'MOH Office Kaduwela, Kaduwela, Sri Lanka'
  },
  slsi_colombo: {
    id: 'slsi_colombo',
    nameSi: 'ශ්‍රී ලංකා ප්‍රමිති ආයතනය (SLSI)',
    nameEn: 'Sri Lanka Standards Institution (SLSI)',
    category: 'GOVERNMENT',
    areaEn: 'Victoria Place / Narahenpita',
    areaSi: 'කොළඹ 08',
    searchQuery: 'Sri Lanka Standards Institution SLSI, Victoria Place, Colombo 08, Sri Lanka'
  },

  // --- BANKS & INSURANCE ---
  sampath_bank_ho: {
    id: 'sampath_bank_ho',
    nameSi: 'සම්පත් බැංකු ප්‍රධාන කාර්යාලය',
    nameEn: 'Sampath Bank Head Office',
    category: 'BANK',
    areaEn: 'Sir James Peiris Mw (Colombo 02)',
    areaSi: 'කොළඹ 02',
    searchQuery: 'Sampath Bank Head Office, Sir James Peiris Mawatha, Colombo 02, Sri Lanka'
  },
  ndb_bank_ho: {
    id: 'ndb_bank_ho',
    nameSi: 'NDB බැංකු ප්‍රධාන කාර්යාලය',
    nameEn: 'NDB Bank Head Office',
    category: 'BANK',
    areaEn: 'Nawam Mawatha (Colombo 02)',
    areaSi: 'නවම් මාවත / කොළඹ 02',
    searchQuery: 'NDB Bank Head Office, Nawam Mawatha, Colombo 02, Sri Lanka'
  },
  hnb_tower: {
    id: 'hnb_tower',
    nameSi: 'HNB Tower',
    nameEn: 'HNB Towers (Hatton National Bank Head Office)',
    category: 'BANK',
    areaEn: 'T.B. Jayah Mawatha (Colombo 10)',
    areaSi: 'කොළඹ 10',
    searchQuery: 'HNB Towers, T. B. Jayah Mawatha, Colombo 10, Sri Lanka'
  },
  peoples_insurance_ho: {
    id: 'peoples_insurance_ho',
    nameSi: 'Peoples Insurance ප්‍රධාන කාර්යාලය',
    nameEn: "People's Insurance Head Office",
    category: 'BANK',
    areaEn: 'Havelock Road / Colombo 05',
    areaSi: 'හැව්ලොක් පාර / කොළඹ 05',
    searchQuery: "People's Insurance PLC Head Office, Havelock Road, Colombo 05, Sri Lanka"
  },
  slic_head_office: {
    id: 'slic_head_office',
    nameSi: 'ශ්‍රී ලංකා රක්ෂණ සංස්ථා ප්‍රධාන කාර්යාලය (SLIC)',
    nameEn: 'Sri Lanka Insurance Corporation Head Office',
    category: 'BANK',
    areaEn: 'Vauxhall Street (Colombo 02)',
    areaSi: 'වොක්ෂෝල් වීදිය / කොළඹ 02',
    searchQuery: 'Sri Lanka Insurance Corporation Head Office, Vauxhall Street, Colombo 02, Sri Lanka'
  },
  peoples_bank_ho: {
    id: 'peoples_bank_ho',
    nameSi: 'මහජන බැංකු ප්‍රධාන කාර්යාලය',
    nameEn: "People's Bank Head Office",
    category: 'BANK',
    areaEn: 'Sir Chittampalam A. Gardiner Mw (Colombo 02)',
    areaSi: 'කොළඹ 02',
    searchQuery: "People's Bank Head Office, Sir Chittampalam A Gardiner Mawatha, Colombo 02, Sri Lanka"
  },

  // --- RAILWAY STATIONS & TRANSPORT HUBS ---
  maradana_railway: {
    id: 'maradana_railway',
    nameSi: 'මරදාන දුම්රිය ස්ථානය',
    nameEn: 'Maradana Railway Station',
    category: 'RAILWAY',
    areaEn: 'Maradana (Colombo 10)',
    areaSi: 'මරදාන',
    searchQuery: 'Maradana Railway Station, Maradana, Colombo 10, Sri Lanka'
  },
  narahenpita_railway: {
    id: 'narahenpita_railway',
    nameSi: 'නාරාහේන්පිට දුම්රිය ස්ථානය',
    nameEn: 'Narahenpita Railway Station',
    category: 'RAILWAY',
    areaEn: 'Narahenpita (Colombo 05)',
    areaSi: 'නාරාහේන්පිට',
    searchQuery: 'Narahenpita Railway Station, Narahenpita, Colombo 05, Sri Lanka'
  },
  dematagoda_railway: {
    id: 'dematagoda_railway',
    nameSi: 'දෙමටගොඩ දුම්රිය ස්ථානය',
    nameEn: 'Dematagoda Railway Station',
    category: 'RAILWAY',
    areaEn: 'Dematagoda (Colombo 09)',
    areaSi: 'දෙමටගොඩ',
    searchQuery: 'Dematagoda Railway Station, Dematagoda, Colombo 09, Sri Lanka'
  },
  colombo_fort_railway: {
    id: 'colombo_fort_railway',
    nameSi: 'කොළඹ කොටුව දුම්රිය ස්ථානය',
    nameEn: 'Colombo Fort Railway Station',
    category: 'RAILWAY',
    areaEn: 'Colombo Fort (Colombo 01)',
    areaSi: 'කොළඹ කොටුව',
    searchQuery: 'Colombo Fort Railway Station, Olcott Mawatha, Colombo 01, Sri Lanka'
  },
  pettah_central_bus_stand: {
    id: 'pettah_central_bus_stand',
    nameSi: 'පිටකොටුව මධ්‍යම බස් නැවතුම්පොළ',
    nameEn: 'Pettah Central Bus Stand',
    category: 'RAILWAY',
    areaEn: 'Pettah (Colombo 11)',
    areaSi: 'පිටකොටුව',
    searchQuery: 'Central Bus Stand Pettah, Bastian Mawatha, Colombo 11, Sri Lanka'
  },

  // --- RELIGIOUS SITES ---
  gangaramaya_temple: {
    id: 'gangaramaya_temple',
    nameSi: 'ගංගාරාම විහාරය',
    nameEn: 'Gangaramaya Temple',
    category: 'RELIGIOUS',
    areaEn: 'Hunupitiya (Colombo 02)',
    areaSi: 'හුණුපිටිය / කොළඹ 02',
    searchQuery: 'Gangaramaya Temple, Sri Jinarathana Road, Colombo 02, Sri Lanka'
  },
  seema_malaka: {
    id: 'seema_malaka',
    nameSi: 'සීමාමාලකය (බේරේ වැව)',
    nameEn: 'Seema Malaka (Beira Lake)',
    category: 'RELIGIOUS',
    areaEn: 'Sir James Peiris Mw (Colombo 02)',
    areaSi: 'කොළඹ 02',
    searchQuery: 'Seema Malaka Temple, Sir James Peiris Mawatha, Colombo 02, Sri Lanka'
  },
  st_anthonys_kochchikade: {
    id: 'st_anthonys_kochchikade',
    nameSi: 'කොච්චිකඩේ සාන්ත අන්තෝනි දේවස්ථානය',
    nameEn: "St. Anthony's Shrine, Kochchikade",
    category: 'RELIGIOUS',
    areaEn: 'Kochchikade (Colombo 13)',
    areaSi: 'කොච්චිකඩේ',
    searchQuery: "St. Anthony's Shrine Kochchikade, Colombo 13, Sri Lanka"
  },
  st_james_church_modara: {
    id: 'st_james_church_modara',
    nameSi: 'මෝදර සාන්ත ජේම්ස් දේවස්ථානය',
    nameEn: "St. James' Church, Modara",
    category: 'RELIGIOUS',
    areaEn: 'Modara (Colombo 15)',
    areaSi: 'මෝදර',
    searchQuery: "St. James' Church, Modara Street, Colombo 15, Sri Lanka"
  },
  kelaniya_raja_maha_vihara: {
    id: 'kelaniya_raja_maha_vihara',
    nameSi: 'කැලණිය රජමහා විහාරය',
    nameEn: 'Kelaniya Raja Maha Vihara',
    category: 'RELIGIOUS',
    areaEn: 'Kelaniya',
    areaSi: 'කැලණිය',
    searchQuery: 'Kelaniya Raja Maha Vihara, Kelaniya, Sri Lanka'
  },
  bellanwila_temple: {
    id: 'bellanwila_temple',
    nameSi: 'බෙල්ලන්විල රජමහා විහාරය',
    nameEn: 'Bellanwila Rajamaha Viharaya',
    category: 'RELIGIOUS',
    areaEn: 'Bellanwila / Boralesgamuwa',
    areaSi: 'බෙල්ලන්විල',
    searchQuery: 'Bellanwila Rajamaha Viharaya, Bellanwila, Boralesgamuwa, Sri Lanka'
  },

  // --- MALLS & COMMERCIAL ---
  majestic_city: {
    id: 'majestic_city',
    nameSi: 'Majestic City',
    nameEn: 'Majestic City Shopping Mall',
    category: 'MALL',
    areaEn: 'Bambalapitiya (Colombo 04)',
    areaSi: 'බම්බලපිටිය',
    searchQuery: 'Majestic City, Station Road, Bambalapitiya, Colombo 04, Sri Lanka'
  },
  unity_plaza: {
    id: 'unity_plaza',
    nameSi: 'Unity Plaza',
    nameEn: 'Unity Plaza',
    category: 'MALL',
    areaEn: 'Bambalapitiya (Colombo 04)',
    areaSi: 'බම්බලපිටිය',
    searchQuery: 'Unity Plaza, Galle Road, Colombo 04, Sri Lanka'
  },
  crescat_boulevard: {
    id: 'crescat_boulevard',
    nameSi: 'Crescat Boulevard',
    nameEn: 'Crescat Boulevard',
    category: 'MALL',
    areaEn: 'Kollupitiya (Colombo 03)',
    areaSi: 'කොල්ලුපිටිය',
    searchQuery: 'Crescat Boulevard, Galle Road, Colombo 03, Sri Lanka'
  },
  liberty_plaza: {
    id: 'liberty_plaza',
    nameSi: 'ලිබර්ටි ප්ලාසා (Liberty Plaza)',
    nameEn: 'Liberty Plaza',
    category: 'MALL',
    areaEn: 'Kollupitiya (Colombo 03)',
    areaSi: 'කොල්ලුපිටිය',
    searchQuery: 'Liberty Plaza, R. A. De Mel Mawatha, Colombo 03, Sri Lanka'
  },
  fashion_bug_borella: {
    id: 'fashion_bug_borella',
    nameSi: 'Fashion Bug – බොරැල්ල',
    nameEn: 'Fashion Bug – Borella',
    category: 'MALL',
    areaEn: 'Borella',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Borella Junction, Colombo 08, Sri Lanka'
  },
  meegoda_economic_centre: {
    id: 'meegoda_economic_centre',
    nameSi: 'මීගොඩ ආර්ථික මධ්‍යස්ථානය',
    nameEn: 'Meegoda Dedicated Economic Centre',
    category: 'MALL',
    areaEn: 'Meegoda',
    areaSi: 'මීගොඩ',
    searchQuery: 'Meegoda Dedicated Economic Centre, High Level Road, Meegoda, Sri Lanka'
  },

  // --- PARKS, STADIUMS & ZOO ---
  police_park: {
    id: 'police_park',
    nameSi: 'පොලිස් පාර්ක් (Police Park)',
    nameEn: 'Police Park Grounds',
    category: 'PARK',
    areaEn: 'Havelock Town / Thimbirigasyaya',
    areaSi: 'තිඹිරිගස්යාය',
    searchQuery: 'Police Park, Thimbirigasyaya Road, Colombo 05, Sri Lanka'
  },
  viharamahadevi_park: {
    id: 'viharamahadevi_park',
    nameSi: 'විහාරමහාදේවි උද්‍යානය',
    nameEn: 'Viharamahadevi Park',
    category: 'PARK',
    areaEn: 'Cinnamon Gardens (Colombo 07)',
    areaSi: 'කොළඹ 07',
    searchQuery: 'Viharamahadevi Park, Colombo 07, Sri Lanka'
  },
  independence_square: {
    id: 'independence_square',
    nameSi: 'නිදහස් චතුරස්‍රය',
    nameEn: 'Independence Square',
    category: 'PARK',
    areaEn: 'Cinnamon Gardens (Colombo 07)',
    areaSi: 'කොළඹ 07',
    searchQuery: 'Independence Square, Colombo 07, Sri Lanka'
  },
  colombo_racecourse: {
    id: 'colombo_racecourse',
    nameSi: 'කොළඹ රේස්කෝස් පිටිය',
    nameEn: 'Colombo Racecourse',
    category: 'PARK',
    areaEn: 'Reid Avenue (Colombo 07)',
    areaSi: 'රීඩ් මාවත / කොළඹ 07',
    searchQuery: 'Colombo Racecourse, Reid Avenue, Colombo 07, Sri Lanka'
  },
  dehiwala_zoo: {
    id: 'dehiwala_zoo',
    nameSi: 'දෙහිවල ජාතික සත්වෝද්‍යානය',
    nameEn: 'Dehiwala National Zoological Gardens',
    category: 'PARK',
    areaEn: 'Dehiwala',
    areaSi: 'දෙහිවල',
    searchQuery: 'National Zoological Gardens of Sri Lanka, Anagarika Dharmapala Mawatha, Dehiwala, Sri Lanka'
  },
  mount_lavinia_beach: {
    id: 'mount_lavinia_beach',
    nameSi: 'ගල්කිස්ස වෙරළ තීරය',
    nameEn: 'Mount Lavinia Beach',
    category: 'PARK',
    areaEn: 'Mount Lavinia',
    areaSi: 'ගල්කිස්ස',
    searchQuery: 'Mount Lavinia Beach, Dehiwala-Mount Lavinia, Sri Lanka'
  },
  diyatha_uyana: {
    id: 'diyatha_uyana',
    nameSi: 'දියත උයන',
    nameEn: 'Diyatha Uyana',
    category: 'PARK',
    areaEn: 'Battaramulla / Polduwa',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Diyatha Uyana, Battaramulla, Sri Lanka'
  },
  buddhadasa_stadium: {
    id: 'buddhadasa_stadium',
    nameSi: 'ජී. එච්. බුද්ධදාස ක්‍රීඩාංගණය',
    nameEn: 'G. H. Buddhadasa Stadium',
    category: 'PARK',
    areaEn: 'Pelawatta / Battaramulla',
    areaSi: 'පැලවත්ත',
    searchQuery: 'Buddhadasa Ground, Pelawatta, Battaramulla, Sri Lanka'
  },
  campbell_park: {
    id: 'campbell_park',
    nameSi: 'කැම්බල් උද්‍යානය',
    nameEn: 'Campbell Park',
    category: 'PARK',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'Campbell Park, Borella, Colombo 08, Sri Lanka'
  },

  // --- LANDMARKS, HOTELS & OTHERS ---
  galle_face_hotel: {
    id: 'galle_face_hotel',
    nameSi: 'Galle Face Hotel',
    nameEn: 'Galle Face Hotel',
    category: 'LANDMARK',
    areaEn: 'Galle Face (Colombo 03)',
    areaSi: 'ගාලු මුවදොර',
    searchQuery: 'Galle Face Hotel, Galle Road, Colombo 03, Sri Lanka'
  },
  kingsbury_hotel: {
    id: 'kingsbury_hotel',
    nameSi: 'Kingsbury Hotel',
    nameEn: 'The Kingsbury Hotel Colombo',
    category: 'LANDMARK',
    areaEn: 'Colombo 01 (Janadhipathi Mw)',
    areaSi: 'කොළඹ 01',
    searchQuery: 'The Kingsbury Colombo, Janadhipathi Mawatha, Colombo 01, Sri Lanka'
  },
  ymba_borella: {
    id: 'ymba_borella',
    nameSi: 'YMBA – බොරැල්ල',
    nameEn: 'YMBA Borella',
    category: 'LANDMARK',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'YMBA Borella, Dr N.M. Perera Mawatha, Colombo 08, Sri Lanka'
  },
  lotus_tower: {
    id: 'lotus_tower',
    nameSi: 'නෙළුම් කුලුන (Lotus Tower)',
    nameEn: 'Colombo Lotus Tower',
    category: 'LANDMARK',
    areaEn: 'D. R. Wijewardena Mawatha (Colombo 10)',
    areaSi: 'කොළඹ 10',
    searchQuery: 'Colombo Lotus Tower, D. R. Wijewardena Mawatha, Colombo 10, Sri Lanka'
  },
  orion_city_dematagoda: {
    id: 'orion_city_dematagoda',
    nameSi: 'Orion City – දෙමටගොඩ',
    nameEn: 'Orion City IT Park – Dematagoda',
    category: 'LANDMARK',
    areaEn: 'Dematagoda (Colombo 09)',
    areaSi: 'දෙමටගොඩ',
    searchQuery: 'Orion City, Dr Danister De Silva Mawatha, Colombo 09, Sri Lanka'
  },
  colombo_public_library: {
    id: 'colombo_public_library',
    nameSi: 'කොළඹ මහජන පුස්තකාලය',
    nameEn: 'Colombo Public Library',
    category: 'LANDMARK',
    areaEn: 'Viharamahadevi Park / Town Hall',
    areaSi: 'කොළඹ 07',
    searchQuery: 'Colombo Public Library, Sir Marcus Fernando Mawatha, Colombo 07, Sri Lanka'
  },
  colombo_wtc: {
    id: 'colombo_wtc',
    nameSi: 'ලෝක වෙළඳ මධ්‍යස්ථානය (World Trade Center)',
    nameEn: 'Colombo World Trade Center',
    category: 'LANDMARK',
    areaEn: 'Echelon Square (Colombo 01)',
    areaSi: 'කොළඹ 01',
    searchQuery: 'World Trade Center Colombo, Echelon Square, Colombo 01, Sri Lanka'
  },
  port_of_colombo: {
    id: 'port_of_colombo',
    nameSi: 'කොළඹ වරාය',
    nameEn: 'Port of Colombo',
    category: 'LANDMARK',
    areaEn: 'Colombo 01 / Kochchikade',
    areaSi: 'කොළඹ 01',
    searchQuery: 'Sri Lanka Ports Authority, Chaithya Road, Colombo 01, Sri Lanka'
  },
  colombo_national_museum: {
    id: 'colombo_national_museum',
    nameSi: 'කොළඹ ජාතික කෞතුකාගාරය',
    nameEn: 'National Museum of Colombo',
    category: 'LANDMARK',
    areaEn: 'Sir Marcus Fernando Mw (Colombo 07)',
    areaSi: 'කොළඹ 07',
    searchQuery: 'National Museum of Colombo, Sir Marcus Fernando Mawatha, Colombo 07, Sri Lanka'
  },
  independence_memorial_hall: {
    id: 'independence_memorial_hall',
    nameSi: 'නිදහස් අනුස්මරණ ශාලාව',
    nameEn: 'Independence Memorial Hall',
    category: 'LANDMARK',
    areaEn: 'Independence Square (Colombo 07)',
    areaSi: 'කොළඹ 07',
    searchQuery: 'Independence Memorial Hall, Independence Square, Colombo 07, Sri Lanka'
  },
  waters_edge: {
    id: 'waters_edge',
    nameSi: 'Waters Edge',
    nameEn: 'Waters Edge Hotel',
    category: 'LANDMARK',
    areaEn: 'Battaramulla / Ethul Kotte',
    areaSi: 'බත්තරමුල්ල',
    searchQuery: 'Waters Edge, Polduwa Road, Battaramulla, Sri Lanka'
  },
  elphinstone_theatre: {
    id: 'elphinstone_theatre',
    nameSi: 'එල්ෆින්ස්ටන් රඟහල',
    nameEn: 'Elphinstone Theatre',
    category: 'LANDMARK',
    areaEn: 'Maradana (Colombo 10)',
    areaSi: 'මරදාන',
    searchQuery: 'Elphinstone Theatre, S. Mahinda Himi Mawatha, Colombo 10, Sri Lanka'
  },
  nelum_pokuna_theatre: {
    id: 'nelum_pokuna_theatre',
    nameSi: 'නෙළුම් පොකුණ රඟහල',
    nameEn: 'Nelum Pokuna Mahinda Rajapaksa Theatre',
    category: 'LANDMARK',
    areaEn: 'Ananda Coomaraswamy Mw (Colombo 07)',
    areaSi: 'කොළඹ 07',
    searchQuery: 'Nelum Pokuna Theatre, Ananda Coomaraswamy Mawatha, Colombo 07, Sri Lanka'
  },
  kanatte_cemetery: {
    id: 'kanatte_cemetery',
    nameSi: 'බොරැල්ල පොදු සුසාන භූමිය (කනත්ත)',
    nameEn: 'Borella General Cemetery (Kanatte)',
    category: 'LANDMARK',
    areaEn: 'Borella (Colombo 08)',
    areaSi: 'බොරැල්ල',
    searchQuery: 'General Cemetery Borella Kanatte, Borella, Colombo 08, Sri Lanka'
  },
  malabe_town: {
    id: 'malabe_town',
    nameSi: 'මාලඹේ නගරය',
    nameEn: 'Malabe Town Junction',
    category: 'LANDMARK',
    areaEn: 'Malabe',
    areaSi: 'මාලඹේ',
    searchQuery: 'Malabe Clock Tower Junction, Malabe, Sri Lanka'
  },
  lake_house: {
    id: 'lake_house',
    nameSi: 'ලේක් හවුස් (Lake House)',
    nameEn: 'Lake House (ANCL)',
    category: 'LANDMARK',
    areaEn: 'D. R. Wijewardena Mawatha (Colombo 10)',
    areaSi: 'කොළඹ 10',
    searchQuery: 'Lake House Building, D. R. Wijewardena Mawatha, Colombo 10, Sri Lanka'
  },
  bmich_colombo: {
    id: 'bmich_colombo',
    nameSi: 'බණ්ඩාරනායක අනුස්මරණ ජාත්‍යන්තර සම්මන්ත්‍රණ ශාලාව (BMICH)',
    nameEn: 'BMICH (Bandaranaike Memorial International Conference Hall)',
    category: 'LANDMARK',
    areaEn: 'Bauddhaloka Mawatha (Colombo 07)',
    areaSi: 'බෞද්ධාලෝක මාවත',
    searchQuery: 'BMICH Bandaranaike Memorial International Conference Hall, Bauddhaloka Mawatha, Colombo 07, Sri Lanka'
  }
};

function link(
  institutionId: string,
  placement: InstitutionPlacement = 'ON_ROUTE',
  verification: InstitutionVerification = 'VERIFIED_CORRIDOR',
  noteSi?: string,
  noteEn?: string
): ColomboRouteInstitutionLink {
  return { institutionId, placement, verification, noteSi, noteEn };
}

const SHARED_120_122_162_LINKS = (
  verification: InstitutionVerification = 'VERIFIED_CORRIDOR',
  noteSi?: string,
  noteEn?: string
): ColomboRouteInstitutionLink[] => [
  link('lotus_tower', 'ON_ROUTE', verification, noteSi, noteEn),
  link('hnb_tower', 'ON_ROUTE', verification, noteSi, noteEn),
  link('slfi_colombo', 'ON_ROUTE', verification, noteSi, noteEn),
  link('university_of_colombo', 'ON_ROUTE', verification, noteSi, noteEn),
  link('peoples_insurance_ho', 'ON_ROUTE', verification, noteSi, noteEn),
  link('police_park', 'ON_ROUTE', verification, noteSi, noteEn),
  link('visakha_vidyalaya', 'ON_ROUTE', verification, noteSi, noteEn),
  link('isipathana_college', 'ON_ROUTE', verification, noteSi, noteEn),
  link('national_eye_hospital', 'ON_ROUTE', verification, noteSi, noteEn),
  link('national_hospital_sl', 'ON_ROUTE', verification, noteSi, noteEn),
  link('vision_care_ward_place', 'ON_ROUTE', verification, noteSi, noteEn),
  link('rmv_werahera', 'ON_ROUTE', verification, noteSi, noteEn)
];

export const COLOMBO_URBAN_ROUTES: ColomboUrbanRoute[] = [
  {
    id: 'CU_100',
    routeNumber: '100',
    originSi: 'පානදුර',
    originEn: 'Panadura',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'පානදුර → මොරටුව → රත්මලාන → ගල්කිස්ස → දෙහිවල → වැල්ලවත්ත → බම්බලපිටිය → කොල්ලුපිටිය → ගාලු මුවදොර → පිටකොටුව',
    corridorSummaryEn: 'Panadura → Moratuwa → Ratmalana → Mount Lavinia → Dehiwala → Wellawatte → Bambalapitiya → Kollupitiya → Galle Face → Pettah',
    originPlaceQuery: 'Panadura Bus Stand, Panadura, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Moratuwa Bus Stand, Galle Road, Moratuwa, Sri Lanka',
      'Dehiwala Junction, Galle Road, Dehiwala, Sri Lanka',
      'Bambalapitiya Junction, Galle Road, Colombo 04, Sri Lanka',
      'Galle Face Green, Colombo 03, Sri Lanka'
    ],
    institutions: [
      link('durdans_hospital'),
      link('st_peters_college'),
      link('visakha_vidyalaya'),
      link('st_pauls_milagiriya'),
      link('panadura_base_hospital'),
      link('medihelp_mount_lavinia'),
      link('royal_hospital_wellawatte'),
      link('holy_family_convent'),
      link('colombo_hindu_college'),
      link('muslim_ladies_college'),
      link('mahanama_college'),
      link('iit_city_campus'),
      link('majestic_city'),
      link('unity_plaza'),
      link('galle_face_hotel'),
      link('crescat_boulevard'),
      link('kingsbury_hotel')
    ]
  },
  {
    id: 'CU_101',
    routeNumber: '101',
    originSi: 'මොරටුව',
    originEn: 'Moratuwa',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'මොරටුව → රත්මලාන → ගල්කිස්ස → දෙහිවල → වැල්ලවත්ත → බම්බලපිටිය → කොල්ලුපිටිය → කොම්පඤ්ඤවීදිය → පිටකොටුව',
    corridorSummaryEn: 'Moratuwa → Ratmalana → Mount Lavinia → Dehiwala → Wellawatte → Bambalapitiya → Kollupitiya → Slave Island → Pettah',
    originPlaceQuery: 'Moratuwa Bus Stand, Moratuwa, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Wellawatte Junction, Galle Road, Colombo 06, Sri Lanka',
      'Kollupitiya Junction, Galle Road, Colombo 03, Sri Lanka',
      'Nawaloka Hospital, Colombo 02, Sri Lanka'
    ],
    institutions: [
      link('defence_services_college'),
      link('nawaloka_hospital'),
      link('sampath_bank_ho'),
      link('gangaramaya_temple'),
      link('ndb_bank_ho')
    ]
  },
  {
    id: 'CU_103',
    routeNumber: '103',
    variantLabel: '103 A',
    originSi: 'නාරාහේන්පිට',
    originEn: 'Narahenpita',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'නාරාහේන්පිට → බොරැල්ල → පුංචි බොරැල්ල → මරදාන → ටෙක්නිකල් හන්දිය → පිටකොටුව',
    corridorSummaryEn: 'Narahenpita → Borella → Punchi Borella → Maradana → Technical Junction → Pettah',
    originPlaceQuery: 'Narahenpita Junction, Elvitigala Mawatha, Colombo 05, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Borella Junction, Colombo 08, Sri Lanka',
      'Maradana Railway Station, Colombo 10, Sri Lanka'
    ],
    institutions: [
      link('maradana_railway'),
      link('zahira_college'),
      link('ananda_college'),
      link('nalanda_college'),
      link('ymba_borella'),
      link('rmv_narahenpita'),
      link('national_blood_transfusion'),
      link('ntb_ntc_narahenpita'),
      link('lanka_hospitals'),
      link('asiri_surgical_hospital'),
      link('national_hospital_sl'),
      link('national_eye_hospital'),
      link('colombo_district_secretariat'),
      link('attorney_general_dept'),
      link('narahenpita_railway'),
      link('ds_senanayake_college')
    ]
  },
  {
    id: 'CU_120',
    routeNumber: '120',
    originSi: 'හොරණ',
    originEn: 'Horana',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'හොරණ → කැස්බෑව → පිළියන්දල → වේරහැර → කොහුවල → හැව්ලොක් ටවුන් → තුම්මුල්ල → ටවුන් හෝල් → පිටකොටුව',
    corridorSummaryEn: 'Horana → Kesbewa → Piliyandala → Werahera → Kohuwala → Havelock Town → Thummulla → Town Hall → Pettah',
    originPlaceQuery: 'Horana Bus Stand, Horana, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Piliyandala Bus Stand, Piliyandala, Sri Lanka',
      'Kohuwala Junction, Nugegoda, Sri Lanka',
      'Thummulla Junction, Colombo 03, Sri Lanka',
      'Town Hall, Colombo 07, Sri Lanka'
    ],
    institutions: SHARED_120_122_162_LINKS('VERIFIED_CORRIDOR')
  },
  {
    id: 'CU_122',
    routeNumber: '122',
    originSi: 'රත්නපුර / ඇඹිලිපිටිය',
    originEn: 'Ratnapura / Embilipitiya',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'කොළඹ නාගරික කලාපය (120 / 122 / 162 පොදු කොළඹ ආයතන ලැයිස්තුව)',
    corridorSummaryEn: 'Colombo Urban Corridor (Shared Colombo institution corridor with 120 / 162)',
    originPlaceQuery: 'High Level Road, Kottawa, Pannipitiya, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Maharagama Town, High Level Road, Maharagama, Sri Lanka',
      'Nugegoda Junction, High Level Road, Nugegoda, Sri Lanka',
      'Thummulla Junction, Colombo 03, Sri Lanka',
      'Town Hall, Colombo 07, Sri Lanka'
    ],
    needsFullRouteVerification: true,
    verificationNoteSi: '122 රූට් එකේ සම්පූර්ණ නාගරික නැවතුම් විස්තර Google Maps මඟින් තහවුරු කරගත යුතුය.',
    verificationNoteEn: 'Complete Colombo urban stops for Route 122 require final Google Maps verification.',
    institutions: SHARED_120_122_162_LINKS(
      'NEEDS_MAP_VERIFICATION',
      '120 / 122 / 162 පොදු ලැයිස්තුවෙන් ඇතුළත් කර ඇත — 122 මාර්ගය සිතියමෙන් තහවුරු කළ යුතුය.',
      'Included via shared 120 / 122 / 162 corridor dataset; verify exact 122 stop alignment on map.'
    )
  },
  {
    id: 'CU_135',
    routeNumber: '135',
    originSi: 'කොහුවල',
    originEn: 'Kohuwala',
    destinationSi: 'කැලණිය',
    destinationEn: 'Kelaniya',
    corridorSummarySi: 'කොහුවල → නාරාහේන්පිට → බොරැල්ල → දෙමටගොඩ → ඔරුගොඩවත්ත → පෑලියගොඩ → කැලණිය',
    corridorSummaryEn: 'Kohuwala → Narahenpita → Borella → Dematagoda → Orugodawatta → Peliyagoda → Kelaniya',
    originPlaceQuery: 'Kohuwala Junction, Nugegoda, Sri Lanka',
    destinationPlaceQuery: 'Kelaniya Temple Junction, Kelaniya, Sri Lanka',
    waypointQueries: [
      'Narahenpita Junction, Colombo 05, Sri Lanka',
      'Borella Junction, Colombo 08, Sri Lanka',
      'Dematagoda Junction, Colombo 09, Sri Lanka',
      'Peliyagoda Junction, Peliyagoda, Sri Lanka'
    ],
    institutions: [
      link('orion_city_dematagoda'),
      link('dematagoda_railway'),
      link('dept_govt_printing'),
      link('ymba_borella'),
      link('ciaboc_colombo'),
      link('rmv_narahenpita'),
      link('asiri_hospital_kirula'),
      link('national_blood_transfusion')
    ]
  },
  {
    id: 'CU_138',
    routeNumber: '138',
    originSi: 'හෝමාගම',
    originEn: 'Homagama',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'හෝමාගම → කොට්ටාව → මහරගම → නුගේගොඩ → කිරුළපන → හැව්ලොක් ටවුන් → තුම්මුල්ල → ටවුන් හෝල් → පිටකොටුව',
    corridorSummaryEn: 'Homagama → Kottawa → Maharagama → Nugegoda → Kirulapone → Havelock Town → Thummulla → Town Hall → Pettah',
    originPlaceQuery: 'Homagama Bus Stand, Homagama, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Maharagama Town, Sri Lanka',
      'Nugegoda Junction, Sri Lanka',
      'Thummulla Junction, Colombo 03, Sri Lanka',
      'Town Hall, Colombo 07, Sri Lanka'
    ],
    institutions: [
      link('slic_head_office'),
      link('peoples_bank_ho'),
      link('colombo_municipal_council'),
      link('colombo_public_library'),
      link('slfi_colombo'),
      link('university_of_colombo'),
      link('peoples_insurance_ho'),
      link('police_park'),
      link('visakha_vidyalaya'),
      link('isipathana_college')
    ]
  },
  {
    id: 'CU_141',
    routeNumber: '141',
    originSi: 'වැල්ලවත්ත',
    originEn: 'Wellawatte',
    destinationSi: 'නාරාහේන්පිට',
    destinationEn: 'Narahenpita',
    corridorSummarySi: 'වැල්ලවත්ත → කිරුළපන → නාරාහේන්පිට',
    corridorSummaryEn: 'Wellawatte → Kirulapone → Narahenpita',
    originPlaceQuery: 'Wellawatte Junction, Galle Road, Colombo 06, Sri Lanka',
    destinationPlaceQuery: 'Narahenpita Junction, Elvitigala Mawatha, Colombo 05, Sri Lanka',
    waypointQueries: ['Kirulapone Junction, High Level Road, Colombo 05, Sri Lanka'],
    institutions: [
      link('asiri_hospital_kirula'),
      link('cipm_head_office'),
      link('dept_govt_information'),
      link('land_commissioner_dept'),
      link('park_hospital'),
      link('ntb_ntc_narahenpita'),
      link('kirulapone_police'),
      link('isipathana_college')
    ]
  },
  {
    id: 'CU_144',
    routeNumber: '144',
    originSi: 'රාජගිරිය',
    originEn: 'Rajagiriya',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'රාජගිරිය → බොරැල්ල → පුංචි බොරැල්ල → මරදාන → පිටකොටුව',
    corridorSummaryEn: 'Rajagiriya → Borella → Punchi Borella → Maradana → Pettah',
    originPlaceQuery: 'Rajagiriya Junction, Rajagiriya, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Borella Junction, Colombo 08, Sri Lanka',
      'Maradana Railway Station, Colombo 10, Sri Lanka'
    ],
    verificationNoteSi: '1–8 තහවුරු කළ 103/144 කලාපය; 9–18 යෝජිත ස්ථාන සිතියමෙන් තහවුරු කළ යුතුය.',
    verificationNoteEn: 'Items 1–8 are confirmed corridor institutions; items 9–18 are suggested additions requiring map verification.',
    institutions: [
      link('ymba_borella'),
      link('maradana_railway'),
      link('zahira_college'),
      link('ananda_college'),
      link('nalanda_college'),
      link('national_blood_transfusion'),
      link('national_hospital_sl'),
      link('national_eye_hospital'),
      link('golden_key_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('national_ayurveda_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('lady_ridgeway_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('castle_street_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('de_soysa_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('carey_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('devi_balika_vidyalaya', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('cww_kannangara_vidyalaya', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_magistrates_court', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('medical_research_institute', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION')
    ]
  },
  {
    id: 'CU_145',
    routeNumber: '145',
    originSi: 'ගංගාරාමය / සීමාමාලකය',
    originEn: 'Gangaramaya / Seema Malaka',
    destinationSi: 'මට්ටක්කුලිය',
    destinationEn: 'Mattakkuliya',
    corridorSummarySi: 'ගංගාරාමය → කොම්පඤ්ඤවීදිය → කොළඹ කොටුව → පිටකොටුව → කොච්චිකඩේ → මෝදර → මට්ටක්කුලිය',
    corridorSummaryEn: 'Gangaramaya → Slave Island → Colombo Fort → Pettah → Kochchikade → Modara → Mattakkuliya',
    originPlaceQuery: 'Seema Malaka, Sir James Peiris Mawatha, Colombo 02, Sri Lanka',
    destinationPlaceQuery: 'Mattakkuliya Junction, Colombo 15, Sri Lanka',
    waypointQueries: [
      'Colombo Fort Railway Station, Colombo 01, Sri Lanka',
      "St. Anthony's Shrine Kochchikade, Colombo 13, Sri Lanka",
      'Modara Junction, Colombo 15, Sri Lanka'
    ],
    institutions: [
      link('st_anthonys_kochchikade'),
      link('gangaramaya_temple'),
      link('nawaloka_hospital'),
      link('colombo_wtc'),
      link('port_of_colombo'),
      link('colombo_fort_railway'),
      link('st_james_church_modara')
    ]
  },
  {
    id: 'CU_150',
    routeNumber: '150',
    originSi: 'කැලණිය',
    originEn: 'Kelaniya',
    destinationSi: 'සීමාමාලකය',
    destinationEn: 'Seema Malaka',
    corridorSummarySi: 'කැලණිය → පෑලියගොඩ → දෙමටගොඩ → බොරැල්ල → ටවුන් හෝල් → සීමාමාලකය',
    corridorSummaryEn: 'Kelaniya → Peliyagoda → Dematagoda → Borella → Town Hall → Seema Malaka',
    originPlaceQuery: 'Kelaniya Raja Maha Vihara, Kelaniya, Sri Lanka',
    destinationPlaceQuery: 'Seema Malaka, Colombo 02, Sri Lanka',
    waypointQueries: [
      'Dematagoda Junction, Colombo 09, Sri Lanka',
      'Borella Junction, Colombo 08, Sri Lanka',
      'Town Hall, Colombo 07, Sri Lanka'
    ],
    verificationNoteSi: '150 රූට් සඳහා යෝජිත ස්ථාන සිතියම මඟින් අවසන් තහවුරු කිරීම සිදු කළ යුතුය.',
    verificationNoteEn: 'All 9 institutions are suggested corridor stops requiring final Google Maps verification.',
    institutions: [
      link('kelaniya_raja_maha_vihara', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('gangaramaya_temple', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('seema_malaka', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('nimh_angoda', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('national_ayurveda_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_municipal_council', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_public_library', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('viharamahadevi_park', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_national_museum', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION')
    ]
  },
  {
    id: 'CU_152',
    routeNumber: '152',
    originSi: 'ගොතටුව නව නගරය',
    originEn: 'Gothatuwa New Town',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'ගොතටුව නව නගරය → IDH → කොළොන්නාව → දෙමටගොඩ → ඔරුගොඩවත්ත → ග්‍රෑන්ඩ්පාස් → පිටකොටුව',
    corridorSummaryEn: 'Gothatuwa New Town → IDH → Kolonnawa → Dematagoda → Orugodawatta → Grandpass → Pettah',
    originPlaceQuery: 'Gothatuwa New Town, Mulleriyawa, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'IDH Hospital, Mulleriyawa New Town, Sri Lanka',
      'Kolonnawa Junction, Wellampitiya, Sri Lanka',
      'Dematagoda Railway Station, Colombo 09, Sri Lanka',
      'Orugodawatta Junction, Colombo 09, Sri Lanka'
    ],
    institutions: [
      link('idh_hospital'),
      link('gothatuwa_maha_vidyalaya'),
      link('kolonnawa_divisional_sec'),
      link('kolonnawa_urban_council'),
      link('dematagoda_railway'),
      link('dematagoda_police'),
      link('orugodawatta_customs'),
      link('grandpass_police'),
      link('port_of_colombo'),
      link('pettah_central_bus_stand')
    ]
  },
  {
    id: 'CU_153',
    routeNumber: '153',
    originSi: 'බොරැල්ල',
    originEn: 'Borella',
    destinationSi: 'ශ්‍රී ජයවර්ධනපුර මහ රෝහල',
    destinationEn: 'Sri Jayewardenepura General Hospital',
    corridorSummarySi: 'බොරැල්ල → රාජගිරිය → බත්තරමුල්ල → තලපත්පිටිය → ජයවර්ධනපුර රෝහල',
    corridorSummaryEn: 'Borella → Rajagiriya → Battaramulla → Thalapathpitiya → Sri Jayewardenepura General Hospital',
    originPlaceQuery: 'Borella Junction, Colombo 08, Sri Lanka',
    destinationPlaceQuery: 'Sri Jayewardenepura General Hospital, Thalapathpitiya, Nugegoda, Sri Lanka',
    waypointQueries: [
      'Rajagiriya Junction, Rajagiriya, Sri Lanka',
      'Sethsiripaya, Battaramulla, Sri Lanka'
    ],
    institutions: [
      link('sri_jayewardenepura_hospital'),
      link('golden_key_hospital'),
      link('national_ayurveda_hospital'),
      link('ministry_of_buddhasasana'),
      link('kotte_municipal_council'),
      link('sethsiripaya')
    ]
  },
  {
    id: 'CU_154',
    routeNumber: '154',
    originSi: 'කිරිබත්ගොඩ',
    originEn: 'Kiribathgoda',
    destinationSi: 'අඟුලාන',
    destinationEn: 'Angulana',
    corridorSummarySi: 'කිරිබත්ගොඩ → කැලණිය → දෙමටගොඩ → බොරැල්ල → ටවුන් හෝල් → බෞද්ධාලෝක මාවත → බම්බලපිටිය → ගල්කිස්ස → අඟුලාන',
    corridorSummaryEn: 'Kiribathgoda → Kelaniya → Dematagoda → Borella → Town Hall → Bauddhaloka Mw → Bambalapitiya → Mount Lavinia → Angulana',
    originPlaceQuery: 'Kiribathgoda Bus Stand, Kiribathgoda, Sri Lanka',
    destinationPlaceQuery: 'Angulana Junction, Dehiwala-Mount Lavinia, Sri Lanka',
    waypointQueries: [
      'Borella Junction, Colombo 08, Sri Lanka',
      'BMICH, Bauddhaloka Mawatha, Colombo 07, Sri Lanka',
      'Bambalapitiya Junction, Colombo 04, Sri Lanka',
      'Mount Lavinia Junction, Galle Road, Sri Lanka'
    ],
    institutions: [
      link('ds_senanayake_college'),
      link('bmich_colombo'),
      link('slfi_colombo'),
      link('rupavahini_corp'),
      link('national_film_corp'),
      link('dept_of_irrigation'),
      link('university_of_colombo'),
      link('peoples_insurance_ho'),
      link('lady_ridgeway_hospital'),
      link('national_hospital_sl'),
      link('independence_memorial_hall'),
      link('independence_square'),
      link('colombo_racecourse')
    ]
  },
  {
    id: 'CU_155',
    routeNumber: '155',
    originSi: 'මට්ටක්කුලිය',
    originEn: 'Mattakkuliya',
    destinationSi: 'සොයිසාපුර',
    destinationEn: 'Soysapura',
    corridorSummarySi: 'මට්ටක්කුලිය → කොටහේන → පිටකොටුව → මරදාන → ටවුන් හෝල් → බම්බලපිටිය → දෙහිවල → ගල්කිස්ස → සොයිසාපුර',
    corridorSummaryEn: 'Mattakkuliya → Kotahena → Pettah → Maradana → Town Hall → Bambalapitiya → Dehiwala → Mount Lavinia → Soysapura',
    originPlaceQuery: 'Mattakkuliya Junction, Colombo 15, Sri Lanka',
    destinationPlaceQuery: 'Soysapura Flats Junction, Galle Road, Moratuwa, Sri Lanka',
    waypointQueries: [
      'Kotahena Junction, Colombo 13, Sri Lanka',
      'Town Hall, Colombo 07, Sri Lanka',
      'Bambalapitiya Junction, Colombo 04, Sri Lanka',
      'Dehiwala Junction, Dehiwala, Sri Lanka'
    ],
    verificationNoteSi: '155 රූට් සඳහා යෝජිත ස්ථාන 20 සිතියම මඟින් පරීක්ෂා කළ යුතුය.',
    verificationNoteEn: 'All 20 institutions are suggested corridor stops requiring map verification.',
    institutions: [
      link('st_benedicts_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('good_shepherd_convent', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('university_of_colombo', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('faculty_of_medicine_uoc', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('st_peters_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('st_thomas_mount_lavinia', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('national_hospital_sl', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('de_soysa_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('lady_ridgeway_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_south_kalubowila', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_municipal_council', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('dept_of_examinations', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('national_eye_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_district_secretariat', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_national_museum', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('viharamahadevi_park', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_racecourse', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('independence_square', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('dehiwala_zoo', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('mount_lavinia_beach', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION')
    ]
  },
  {
    id: 'CU_162',
    routeNumber: '162',
    originSi: 'බණ්ඩාරගම',
    originEn: 'Bandaragama',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'බණ්ඩාරගම → කැස්බෑව → බොරලැස්ගමුව → බෙල්ලන්විල → කොහුවල → තුම්මුල්ල → ටවුන් හෝල් → පිටකොටුව',
    corridorSummaryEn: 'Bandaragama → Kesbewa → Boralesgamuwa → Bellanwila → Kohuwala → Thummulla → Town Hall → Pettah',
    originPlaceQuery: 'Bandaragama Bus Stand, Bandaragama, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Boralesgamuwa Junction, Boralesgamuwa, Sri Lanka',
      'Kohuwala Junction, Nugegoda, Sri Lanka',
      'Town Hall, Colombo 07, Sri Lanka'
    ],
    institutions: [
      ...SHARED_120_122_162_LINKS('VERIFIED_CORRIDOR'),
      link('colombo_municipal_council'),
      link('colombo_public_library'),
      link('viharamahadevi_park'),
      link('bellanwila_temple')
    ]
  },
  {
    id: 'CU_163',
    routeNumber: '163',
    originSi: 'දෙහිවල',
    originEn: 'Dehiwala',
    destinationSi: 'විදේශ සේවා නියුක්ති කාර්යාංශය (SLBFE)',
    destinationEn: 'SLBFE (Battaramulla / Koswatta)',
    corridorSummarySi: 'දෙහිවල → කළුබෝවිල → කොහුවල → නුගේගොඩ → රාජගිරිය → බත්තරමුල්ල → කොස්වත්ත (SLBFE)',
    corridorSummaryEn: 'Dehiwala → Kalubowila → Kohuwala → Nugegoda → Rajagiriya → Battaramulla → Koswatta (SLBFE)',
    originPlaceQuery: 'Dehiwala Junction, Dehiwala, Sri Lanka',
    destinationPlaceQuery: 'Sri Lanka Bureau of Foreign Employment, Battaramulla, Sri Lanka',
    waypointQueries: [
      'Colombo South Teaching Hospital Kalubowila, Sri Lanka',
      'Nugegoda Junction, Nugegoda, Sri Lanka',
      'Rajagiriya Junction, Rajagiriya, Sri Lanka',
      'Sethsiripaya, Battaramulla, Sri Lanka'
    ],
    institutions: [
      link('suhurupaya_immigration'),
      link('suhurupaya_drp'),
      link('isurupaya_education'),
      link('sethsiripaya'),
      link('dept_social_services'),
      link('national_secretariat_disabilities'),
      link('dept_samurdhi_development'),
      link('dept_manpower_employment'),
      link('ministry_environment_sobadam'),
      link('ministry_agriculture_govijana'),
      link('dept_official_languages'),
      link('excise_department_rajagiriya'),
      link('social_security_board_rajagiriya'),
      link('nisd_rajagiriya'),
      link('colombo_south_kalubowila'),
      link('diyatha_uyana'),
      link('buddhadasa_stadium'),
      link('slbfe_koswatta')
    ]
  },
  {
    id: 'CU_164',
    routeNumber: '164',
    originSi: 'සල්මල් උයන',
    originEn: 'Salmal Uyana',
    destinationSi: 'ටවුන් හෝල්',
    destinationEn: 'Town Hall',
    corridorSummarySi: 'සල්මල් උයන → අංගොඩ → කොළොන්නාව → දෙමටගොඩ → බොරැල්ල → වෝඩ් පෙදෙස → ටවුන් හෝල්',
    corridorSummaryEn: 'Salmal Uyana → Angoda → Kolonnawa → Dematagoda → Borella → Ward Place → Town Hall',
    originPlaceQuery: 'Salmal Uyana, Mulleriyawa, Sri Lanka',
    destinationPlaceQuery: 'Town Hall, Colombo 07, Sri Lanka',
    waypointQueries: [
      'Kolonnawa Junction, Wellampitiya, Sri Lanka',
      'Dematagoda Railway Station, Colombo 09, Sri Lanka',
      'Borella Junction, Colombo 08, Sri Lanka'
    ],
    verificationNoteSi: 'තහවුරු කළ ආයතන 4ක් සහ යෝජිත ස්ථාන 6ක් ඇතුළත් වේ.',
    verificationNoteEn: 'Includes 4 confirmed stops and 6 suggested stops pending map verification.',
    institutions: [
      link('nimh_angoda', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('kolonnawa_divisional_sec', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('dematagoda_railway', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('carey_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('ds_senanayake_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('devi_balika_vidyalaya', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('lady_ridgeway_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('national_hospital_sl', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('viharamahadevi_park', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_municipal_council', 'ON_ROUTE', 'VERIFIED_CORRIDOR')
    ]
  },
  {
    id: 'CU_170',
    routeNumber: '170',
    originSi: 'අතුරුගිරිය',
    originEn: 'Athurugiriya',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'අතුරුගිරිය → මාලඹේ → බත්තරමුල්ල → රාජගිරිය → බොරැල්ල → මරදාන → පිටකොටුව',
    corridorSummaryEn: 'Athurugiriya → Malabe → Battaramulla → Rajagiriya → Borella → Maradana → Pettah',
    originPlaceQuery: 'Athurugiriya Bus Stand, Athurugiriya, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Malabe Junction, Malabe, Sri Lanka',
      'Battaramulla Junction, Battaramulla, Sri Lanka',
      'Rajagiriya Junction, Rajagiriya, Sri Lanka',
      'Borella Junction, Colombo 08, Sri Lanka'
    ],
    institutions: [
      link('sliit_malabe', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('suhurupaya_immigration', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('isurupaya_education', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('oruwala_hospital', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('diyatha_uyana', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('colombo_fort_railway', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('pettah_central_bus_stand', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('sethsiripaya', 'NEARBY', 'VERIFIED_CORRIDOR', 'බත්තරමුල්ල ප්‍රධාන පාරට ආසන්නයි', 'Walking distance from Battaramulla'),
      link('wp_dept_of_education', 'NEARBY', 'VERIFIED_CORRIDOR', 'බත්තරමුල්ලට ආසන්නයි', 'Nearby Battaramulla hub'),
      link('suhurupaya_drp', 'NEARBY', 'VERIFIED_CORRIDOR', 'සුහුරුපාය පරිශ්‍රය ආසන්නයේ', 'Within Suhurupaya precinct'),
      link('neville_fernando_hospital', 'NEARBY', 'VERIFIED_CORRIDOR', 'මාලඹේ නගරයට ආසන්නයි', 'Short access from Malabe'),
      link('parliament_sri_lanka', 'NEARBY', 'VERIFIED_CORRIDOR', 'දියත උයන / පාර්ලිමේන්තු පාරට ආසන්නයි', 'Near Diyatha Uyana / Parliament Rd'),
      link('waters_edge', 'NEARBY', 'VERIFIED_CORRIDOR', 'දියත උයන අසල', 'Near Diyatha Uyana')
    ]
  },
  {
    id: 'CU_171',
    routeNumber: '171',
    originSi: 'පැලවත්ත',
    originEn: 'Pelawatta',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'පැලවත්ත → බත්තරමුල්ල → රාජගිරිය → බොරැල්ල → මරදාන → පිටකොටුව',
    corridorSummaryEn: 'Pelawatta → Battaramulla → Rajagiriya → Borella → Maradana → Pettah',
    originPlaceQuery: 'Pelawatta Junction, Battaramulla, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Battaramulla Junction, Battaramulla, Sri Lanka',
      'Rajagiriya Junction, Rajagiriya, Sri Lanka',
      'Borella Junction, Colombo 08, Sri Lanka',
      'Maradana Railway Station, Colombo 10, Sri Lanka'
    ],
    verificationNoteSi: '171 රූට් එකේ සමහර නැවතුම් ස්ථාන සිතියමෙන් තවදුරටත් තහවුරු කළ යුතුය.',
    verificationNoteEn: 'Several stops listed for Route 171 require further verification on Google Maps.',
    institutions: [
      link('ananda_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('zahira_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('aquinas_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('rathnavali_balika_borella', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('faculty_of_medicine_uoc', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('lady_ridgeway_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('national_ayurveda_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('national_hospital_sl', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('suhurupaya_immigration', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('sethsiripaya', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('wp_road_passenger_authority', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('slbfe_koswatta', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('wp_governors_office', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('nils_battaramulla', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('diyatha_uyana', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('elphinstone_theatre', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('maradana_railway', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_fort_railway', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('buddhadasa_stadium', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('fashion_bug_borella', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION')
    ]
  },
  {
    id: 'CU_174',
    routeNumber: '174',
    originSi: 'බොරැල්ල',
    originEn: 'Borella',
    destinationSi: 'කොට්ටාව',
    destinationEn: 'Kottawa',
    corridorSummarySi: 'බොරැල්ල → රාජගිරිය → බත්තරමුල්ල → පැලවත්ත → තලවතුගොඩ → පන්නිපිටිය → කොට්ටාව',
    corridorSummaryEn: 'Borella → Rajagiriya → Battaramulla → Pelawatta → Thalawathugoda → Pannipitiya → Kottawa',
    originPlaceQuery: 'Borella Junction, Colombo 08, Sri Lanka',
    destinationPlaceQuery: 'Kottawa Bus Stand, Kottawa, Pannipitiya, Sri Lanka',
    waypointQueries: [
      'Rajagiriya Junction, Rajagiriya, Sri Lanka',
      'Pelawatta Junction, Battaramulla, Sri Lanka',
      'Thalawathugoda Junction, Thalawathugoda, Sri Lanka',
      'Pannipitiya Junction, Pannipitiya, Sri Lanka'
    ],
    institutions: [
      link('dharmapala_pannipitiya'),
      link('presidents_college_maharagama'),
      link('gateway_college_rajagiriya'),
      link('overseas_school_colombo'),
      link('devi_balika_vidyalaya'),
      link('cww_kannangara_vidyalaya'),
      link('carey_college'),
      link('wesley_college_borella'),
      link('hemas_hospital_thalawathugoda'),
      link('sri_jayewardenepura_hospital'),
      link('national_ayurveda_hospital'),
      link('arora_hospital_borella'),
      link('dept_of_examinations'),
      link('suhurupaya_immigration'),
      link('sethsiripaya'),
      link('naita_rajagiriya'),
      link('korean_eps_center')
    ]
  },
  {
    id: 'CU_175',
    routeNumber: '175',
    originSi: 'කොහිලවත්ත',
    originEn: 'Kohilawatta',
    destinationSi: 'කොල්ලුපිටිය',
    destinationEn: 'Kollupitiya',
    corridorSummarySi: 'කොහිලවත්ත → වැල්ලම්පිටිය → දෙමටගොඩ → බොරැල්ල → වෝඩ් පෙදෙස → ටවුන් හෝල් → කොල්ලුපිටිය',
    corridorSummaryEn: 'Kohilawatta → Wellampitiya → Dematagoda → Borella → Ward Place → Town Hall → Kollupitiya',
    originPlaceQuery: 'Kohilawatta Junction, Wellampitiya, Sri Lanka',
    destinationPlaceQuery: 'Kollupitiya Junction, Galle Road, Colombo 03, Sri Lanka',
    waypointQueries: [
      'Wellampitiya Junction, Wellampitiya, Sri Lanka',
      'Borella Junction, Colombo 08, Sri Lanka',
      'Town Hall, Colombo 07, Sri Lanka'
    ],
    verificationNoteSi: '175 රූට් එකේ මාර්ගය මත (On-Route) සහ අවට (Nearby) ස්ථාන සිතියමෙන් අවසන් තහවුරු කිරීම සිදු කළ යුතුය.',
    verificationNoteEn: 'Proposed On-Route & Nearby classification for Route 175 pending final Google Maps verification.',
    institutions: [
      link('national_ayurveda_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('national_hospital_sl', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('national_eye_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('carey_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('buddhist_ladies_college', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('colombo_municipal_council', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('dental_institute_ward_place', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('ds_senanayake_college', 'NEARBY', 'NEEDS_MAP_VERIFICATION', 'මාර්ගයට ආසන්න අවට ස්ථානයකි', 'Nearby walking distance'),
      link('devi_balika_vidyalaya', 'NEARBY', 'NEEDS_MAP_VERIFICATION', 'බොරැල්ල අවට', 'Nearby Borella'),
      link('lady_ridgeway_hospital', 'NEARBY', 'NEEDS_MAP_VERIFICATION', 'බොරැල්ල අවට', 'Nearby Borella'),
      link('castle_street_hospital', 'NEARBY', 'NEEDS_MAP_VERIFICATION', 'බොරැල්ල අවට', 'Nearby Borella'),
      link('viharamahadevi_park', 'NEARBY', 'NEEDS_MAP_VERIFICATION', 'ටවුන් හෝල් අවට', 'Nearby Town Hall'),
      link('colombo_public_library', 'NEARBY', 'NEEDS_MAP_VERIFICATION', 'ටවුන් හෝල් අවට', 'Nearby Town Hall'),
      link('colombo_national_museum', 'NEARBY', 'NEEDS_MAP_VERIFICATION', 'විහාරමහාදේවි උද්‍යානය අවට', 'Nearby Museum precinct'),
      link('liberty_plaza', 'NEARBY', 'NEEDS_MAP_VERIFICATION', 'කොල්ලුපිටිය අවට', 'Nearby Kollupitiya'),
      link('seema_malaka', 'NEARBY', 'NEEDS_MAP_VERIFICATION', 'ගංගාරාමය අවට', 'Nearby Gangaramaya')
    ]
  },
  {
    id: 'CU_176',
    routeNumber: '176',
    originSi: 'කරගම්පිටිය',
    originEn: 'Karagampitiya',
    destinationSi: 'හෙට්ටියාවත්ත',
    destinationEn: 'Hettiyawatta',
    corridorSummarySi: 'කරගම්පිටිය → දෙහිවල සත්වෝද්‍යානය → කළුබෝවිල → කොහුවල → නුගේගොඩ → නාවල → බොරැල්ල → මරදාන → හෙට්ටියාවත්ත',
    corridorSummaryEn: 'Karagampitiya → Dehiwala Zoo → Kalubowila → Kohuwala → Nugegoda → Nawala → Borella → Maradana → Hettiyawatta',
    originPlaceQuery: 'Karagampitiya Junction, Dehiwala, Sri Lanka',
    destinationPlaceQuery: 'Hettiyawatta Junction, Colombo 13, Sri Lanka',
    waypointQueries: [
      'National Zoological Gardens, Dehiwala, Sri Lanka',
      'Nugegoda Junction, Nugegoda, Sri Lanka',
      'Nawala Junction, Nawala, Sri Lanka',
      'Borella Junction, Colombo 08, Sri Lanka',
      'Maradana Railway Station, Colombo 10, Sri Lanka'
    ],
    institutions: [
      link('zahira_college'),
      link('ananda_college'),
      link('nalanda_college'),
      link('open_university_nawala'),
      link('maradana_railway'),
      link('ymba_borella'),
      link('colombo_south_kalubowila'),
      link('dehiwala_zoo')
    ]
  },
  {
    id: 'CU_177',
    routeNumber: '177',
    originSi: 'කඩුවෙල',
    originEn: 'Kaduwela',
    destinationSi: 'කොල්ලුපිටිය',
    destinationEn: 'Kollupitiya',
    corridorSummarySi: 'කඩුවෙල → මාලඹේ → කොස්වත්ත → බත්තරමුල්ල → රාජගිරිය → බොරැල්ල → ටවුන් හෝල් → කොල්ලුපිටිය',
    corridorSummaryEn: 'Kaduwela → Malabe → Koswatta → Battaramulla → Rajagiriya → Borella → Town Hall → Kollupitiya',
    originPlaceQuery: 'Kaduwela Bus Stand, Kaduwela, Sri Lanka',
    destinationPlaceQuery: 'Kollupitiya Junction, Galle Road, Colombo 03, Sri Lanka',
    waypointQueries: [
      'Malabe Junction, Malabe, Sri Lanka',
      'Battaramulla Junction, Battaramulla, Sri Lanka',
      'Rajagiriya Junction, Rajagiriya, Sri Lanka',
      'Borella Junction, Colombo 08, Sri Lanka',
      'Town Hall, Colombo 07, Sri Lanka'
    ],
    institutions: [
      link('sliit_malabe', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('cinec_malabe', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('naita_rajagiriya', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('suhurupaya_immigration', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('sethsiripaya', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('uda_battaramulla', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('isurupaya_education', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('diyatha_uyana', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('nelum_pokuna_theatre', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('suhurupaya_drp', 'NEARBY', 'VERIFIED_CORRIDOR', 'සුහුරුපාය පරිශ්‍රය ආසන්නයේ', 'Within Suhurupaya precinct'),
      link('wp_dept_of_education', 'NEARBY', 'VERIFIED_CORRIDOR', 'බත්තරමුල්ලට ආසන්නයි', 'Nearby Battaramulla'),
      link('kotte_zonal_education', 'NEARBY', 'VERIFIED_CORRIDOR', 'බත්තරමුල්ලට ආසන්නයි', 'Nearby Battaramulla'),
      link('kaduwela_divisional_sec', 'NEARBY', 'VERIFIED_CORRIDOR', 'කඩුවෙල නගරයට ආසන්නයි', 'Near Kaduwela town'),
      link('kaduwela_moh', 'NEARBY', 'VERIFIED_CORRIDOR', 'කඩුවෙල නගරයට ආසන්නයි', 'Near Kaduwela town'),
      link('neville_fernando_hospital', 'NEARBY', 'VERIFIED_CORRIDOR', 'මාලඹේ නගරයට ආසන්නයි', 'Near Malabe'),
      link('sri_subhuthi_national_school', 'NEARBY', 'VERIFIED_CORRIDOR', 'බත්තරමුල්ලට ආසන්නයි', 'Near Battaramulla'),
      link('thalangama_ceylon_church_school', 'NEARBY', 'VERIFIED_CORRIDOR', 'තලංගම අවට', 'Near Thalangama'),
      link('devi_balika_vidyalaya', 'NEARBY', 'VERIFIED_CORRIDOR', 'බොරැල්ල මංසන්ධියට ආසන්නයි', 'Near Borella Junction')
    ]
  },
  {
    id: 'CU_178',
    routeNumber: '178',
    originSi: 'නාරාහේන්පිට',
    originEn: 'Narahenpita',
    destinationSi: 'මට්ටක්කුලිය',
    destinationEn: 'Mattakkuliya',
    corridorSummarySi: 'නාරාහේන්පිට → බොරැල්ල → දෙමටගොඩ → ඔරුගොඩවත්ත → ග්‍රෑන්ඩ්පාස් → මට්ටක්කුලිය',
    corridorSummaryEn: 'Narahenpita → Borella → Dematagoda → Orugodawatta → Grandpass → Mattakkuliya',
    originPlaceQuery: 'Narahenpita Junction, Colombo 05, Sri Lanka',
    destinationPlaceQuery: 'Mattakkuliya Junction, Colombo 15, Sri Lanka',
    waypointQueries: [
      'Borella Junction, Colombo 08, Sri Lanka',
      'Dematagoda Junction, Colombo 09, Sri Lanka',
      'Grandpass Junction, Colombo 14, Sri Lanka'
    ],
    verificationNoteSi: '1–7 තහවුරු කළ නාරාහේන්පිට–බොරැල්ල කලාපය; 8–12 යෝජිත ස්ථාන සිතියමෙන් තහවුරු කළ යුතුය.',
    verificationNoteEn: 'Items 1–7 confirmed Narahenpita–Borella corridor; items 8–12 suggested for map verification.',
    institutions: [
      link('zahira_college'),
      link('ananda_college'),
      link('nalanda_college'),
      link('ymba_borella'),
      link('national_blood_transfusion'),
      link('national_hospital_sl'),
      link('national_eye_hospital'),
      link('dematagoda_railway', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('kanatte_cemetery', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('campbell_park', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('dematagoda_police', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('slsi_colombo', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION')
    ]
  },
  {
    id: 'CU_190',
    routeNumber: '190',
    originSi: 'මීගොඩ',
    originEn: 'Meegoda',
    destinationSi: 'පිටකොටුව',
    destinationEn: 'Pettah',
    corridorSummarySi: 'මීගොඩ → ගොඩගම → අතුරුගිරිය → මාලඹේ → බත්තරමුල්ල → රාජගිරිය → බොරැල්ල → ටවුන් හෝල් → ලේක් හවුස් → පිටකොටුව',
    corridorSummaryEn: 'Meegoda → Godagama → Athurugiriya → Malabe → Battaramulla → Rajagiriya → Borella → Town Hall → Lake House → Pettah',
    originPlaceQuery: 'Meegoda Dedicated Economic Centre, Meegoda, Sri Lanka',
    destinationPlaceQuery: 'Central Bus Stand Pettah, Colombo 11, Sri Lanka',
    waypointQueries: [
      'Athurugiriya Bus Stand, Athurugiriya, Sri Lanka',
      'Malabe Junction, Malabe, Sri Lanka',
      'Battaramulla Junction, Battaramulla, Sri Lanka',
      'Rajagiriya Junction, Rajagiriya, Sri Lanka',
      'Borella Junction, Colombo 08, Sri Lanka'
    ],
    verificationNoteSi: '190 රූට් සඳහා යෝජිත ස්ථාන සිතියම මඟින් අවසන් තහවුරු කිරීම සිදු කළ යුතුය.',
    verificationNoteEn: 'Selected Route 190 stops include suggested landmarks requiring map confirmation.',
    institutions: [
      link('malabe_boys_school', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('sri_subhuthi_national_school', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('hokandara_maha_vidyalaya', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('mahinda_rajapaksa_vidyalaya', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('meegoda_maha_vidyalaya', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('sliit_malabe', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('national_hospital_sl', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('national_ayurveda_hospital', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('meegoda_ayurveda_hospital', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('suhurupaya_immigration', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('sethsiripaya', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('uda_battaramulla', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('meegoda_economic_centre', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('diyatha_uyana', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('waters_edge', 'ON_ROUTE', 'NEEDS_MAP_VERIFICATION'),
      link('malabe_town', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('colombo_municipal_council', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('national_eye_hospital', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('lake_house', 'ON_ROUTE', 'VERIFIED_CORRIDOR'),
      link('pettah_central_bus_stand', 'ON_ROUTE', 'VERIFIED_CORRIDOR')
    ]
  }
];

export const CATEGORY_LABELS: Record<
  InstitutionCategory | 'ALL',
  { en: string; si: string; colorHex: string }
> = {
  ALL: { en: 'All', si: 'සියලුම', colorHex: '#2EE59D' },
  HOSPITAL: { en: 'Hospitals', si: 'රෝහල්', colorHex: '#F43F5E' },
  SCHOOL: { en: 'Schools', si: 'පාසල්', colorHex: '#3B82F6' },
  UNIVERSITY: { en: 'Universities & Institutes', si: 'විශ්වවිද්‍යාල', colorHex: '#8B5CF6' },
  GOVERNMENT: { en: 'Government Offices', si: 'රජයේ ආයතන', colorHex: '#F59E0B' },
  BANK: { en: 'Banks & Insurance', si: 'බැංකු / රක්ෂණ', colorHex: '#10B981' },
  RAILWAY: { en: 'Rail & Bus Terminals', si: 'දුම්රිය / බස් ස්ථාන', colorHex: '#06B6D4' },
  RELIGIOUS: { en: 'Religious Places', si: 'ආගමික ස්ථාන', colorHex: '#EAB308' },
  MALL: { en: 'Malls & Markets', si: 'වෙළඳ මධ්‍යස්ථාන', colorHex: '#EC4899' },
  PARK: { en: 'Parks & Grounds', si: 'උද්‍යාන / ක්‍රීඩාංගණ', colorHex: '#22C55E' },
  LANDMARK: { en: 'Landmarks & Hotels', si: 'ප්‍රසිද්ධ ස්ථාන', colorHex: '#14B8A6' }
};

export function getInstitutionsForRoute(route: ColomboUrbanRoute): Array<{
  institution: ColomboInstitution;
  link: ColomboRouteInstitutionLink;
}> {
  const seen = new Set<string>();
  const items: Array<{ institution: ColomboInstitution; link: ColomboRouteInstitutionLink }> = [];
  for (const l of route.institutions) {
    if (seen.has(l.institutionId)) continue;
    const inst = COLOMBO_INSTITUTIONS[l.institutionId];
    if (!inst) continue;
    seen.add(l.institutionId);
    items.push({ institution: inst, link: l });
  }
  return items;
}

export function getRoutesForInstitution(institutionId: string): Array<{
  route: ColomboUrbanRoute;
  link: ColomboRouteInstitutionLink;
}> {
  const matches: Array<{ route: ColomboUrbanRoute; link: ColomboRouteInstitutionLink }> = [];
  for (const route of COLOMBO_URBAN_ROUTES) {
    const found = route.institutions.find((l) => l.institutionId === institutionId);
    if (found) {
      matches.push({ route, link: found });
    }
  }
  return matches;
}

export function searchColomboUrbanInstitutions(
  query: string,
  categoryFilter: InstitutionCategory | 'ALL' = 'ALL'
): InstitutionWithRouteMatches[] {
  const trimmed = query.trim().toLowerCase();
  const normalized = trimmed.replace(/[\s\-_.'’]+/g, '');

  const results: InstitutionWithRouteMatches[] = [];
  for (const inst of Object.values(COLOMBO_INSTITUTIONS)) {
    if (categoryFilter !== 'ALL' && inst.category !== categoryFilter) continue;

    if (trimmed) {
      const haystacks = [
        inst.nameEn,
        inst.nameSi,
        inst.areaEn,
        inst.areaSi,
        inst.searchQuery,
        ...(inst.keywords || [])
      ];
      const matched = haystacks.some((h) => {
        const lower = h.toLowerCase();
        const norm = lower.replace(/[\s\-_.'’]+/g, '');
        return lower.includes(trimmed) || (normalized.length > 0 && norm.includes(normalized));
      });
      if (!matched) continue;
    }

    const routes = getRoutesForInstitution(inst.id);
    if (routes.length > 0) {
      results.push({ institution: inst, routes });
    }
  }

  return results.sort((a, b) => {
    if (b.routes.length !== a.routes.length) return b.routes.length - a.routes.length;
    return a.institution.nameEn.localeCompare(b.institution.nameEn);
  });
}

export function searchColomboUrbanRoutes(query: string): ColomboUrbanRoute[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return COLOMBO_URBAN_ROUTES;
  return COLOMBO_URBAN_ROUTES.filter((r) => {
    const inHeader =
      r.routeNumber.toLowerCase().includes(trimmed) ||
      (r.variantLabel && r.variantLabel.toLowerCase().includes(trimmed)) ||
      r.originEn.toLowerCase().includes(trimmed) ||
      r.originSi.includes(query.trim()) ||
      r.destinationEn.toLowerCase().includes(trimmed) ||
      r.destinationSi.includes(query.trim()) ||
      r.corridorSummaryEn.toLowerCase().includes(trimmed) ||
      r.corridorSummarySi.includes(query.trim());
    if (inHeader) return true;
    return r.institutions.some((l) => {
      const inst = COLOMBO_INSTITUTIONS[l.institutionId];
      if (!inst) return false;
      return (
        inst.nameEn.toLowerCase().includes(trimmed) ||
        inst.nameSi.includes(query.trim()) ||
        inst.areaEn.toLowerCase().includes(trimmed)
      );
    });
  });
}
