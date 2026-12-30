export interface EasyTabHint {
  shortNe: string;
  tip: string;
  keywords: string;
  nextLabel?: string;
  nextTab?: string;
}

export const EASY_TAB_HINTS: Record<string, EasyTabHint> = {
  dashboard: {
    shortNe: 'मुख्य सारांश र स्थिति',
    tip: 'सबै ग्राहक, बिलिङ, अनलाइन राउटर र अलर्टको एकै ठाउँको सारांश यहाँ हेर्नुहोस्। (Quick overview of customers, billing, and network health.)',
    keywords: 'home main summary kpi overview dashboard start',
    nextLabel: 'Add / View Customers',
    nextTab: 'subscribers',
  },
  portals: {
    shortNe: 'छुट्टाछुट्टै पोर्टल र लगइन डिजाइन',
    tip: 'प्रत्येक विभाग (ग्राहक, बिलिङ, NOC, फिल्ड, CCTV) को छुट्टै URL र लगइन पेजको रंग/लोगो यहाँबाट बदल्नुहोस्।',
    keywords: 'url login logo color theme branding portal hub',
    nextLabel: 'Admin Privileges',
    nextTab: 'admin',
  },
  noc: {
    shortNe: 'नेटवर्क निगरानी र अलर्ट',
    tip: 'कुन राउटर, OLT वा लिंक डाउन छ भनेर तुरुन्त हेर्ने मुख्य कन्ट्रोल रूम।',
    keywords: 'alert down status health noc monitor command',
    nextLabel: 'Check Signals',
    nextTab: 'monitoring',
  },
  'isp-launch': {
    shortNe: 'नयाँ ISP सुरु गर्ने चेकलिस्ट',
    tip: 'नयाँ ISP सुरु गर्दा वा एरिया विस्तार गर्दा चाहिने स्टेप-बाइ-स्टेप चेकलिस्ट र क्षमता योजना।',
    keywords: 'start new isp checklist plan fat capacity launch',
    nextLabel: 'Help Center',
    nextTab: 'help-center',
  },
  subscribers: {
    shortNe: 'ग्राहक, प्याकेज र बिल',
    tip: 'नयाँ ग्राहक थप्ने, इन्टरनेट स्पीड/प्याकेज छान्ने, बिल बनाउने र पेमेन्ट (eSewa/Khalti/Fonepay) अपडेट गर्ने ठाउँ।',
    keywords: 'customer user plan invoice bill payment esewa khalti renew',
    nextLabel: 'Client App View',
    nextTab: 'client-portal',
  },
  'client-portal': {
    shortNe: 'ग्राहक मोबाइल एप र सेल्फ-केयर',
    tip: 'ग्राहकले आफ्नो मोबाइलबाट फाइबर पावर, Wi-Fi, बिल र रिन्यूअल कसरी देख्छन् — यहाँ हेर्न र Android APK बनाउन सकिन्छ।',
    keywords: 'apk app mobile selfcare client wifi invoice renew',
    nextLabel: 'Portals & Login',
    nextTab: 'portals',
  },
  resellers: {
    shortNe: 'शाखा, रिसेलर र RADIUS रोल',
    tip: 'शाखा वा रिसेलर एकाउन्ट बनाउने, FreeRADIUS प्रयोगकर्ता र कसलाई कुन काम दिने भनेर सेट गर्ने ठाउँ।',
    keywords: 'branch reseller radius role staff access login',
    nextLabel: 'PPPoE Server',
    nextTab: 'pppoe-nas',
  },
  notifications: {
    shortNe: 'SMS, WhatsApp र इमेल सन्देश',
    tip: 'बिल म्याद सकिएको, आउटेज वा रिन्यूअलको SMS, WhatsApp र इमेल ग्राहकलाई पठाउने ठाउँ।',
    keywords: 'sms whatsapp email alert message notify template',
    nextLabel: 'Customers & Bills',
    nextTab: 'subscribers',
  },
  'pppoe-nas': {
    shortNe: 'PPPoE / DHCP इन्टरनेट लगइन',
    tip: 'ग्राहकलाई इन्टरनेट चलाउन username/password (PPPoE) वा DHCP lease दिने मुख्य सर्भर सेटिङ यहाँ हुन्छ।',
    keywords: 'pppoe dhcp ipoe nas radius login server internet',
    nextLabel: 'User Activity Logs',
    nextTab: 'user-logs',
  },
  'tr069-acs': {
    shortNe: 'Wi-Fi पासवर्ड र रिमोट रिबुट',
    tip: 'ग्राहकको घरमा नगई रिमोटबाटै Wi-Fi नाम/पासवर्ड बदल्ने, राउटर रिबुट गर्ने र सफ्टवेयर अपडेट गर्ने ठाउँ।',
    keywords: 'wifi password reboot router cpe genieacs tr069 acs',
    nextLabel: 'Fault Tickets',
    nextTab: 'tickets',
  },
  'ipam': {
    shortNe: 'IP एड्रेस र NAT योजना',
    tip: 'कुन एरियालाई कुन Private/Public IP र CGNAT Port block दिने भनेर सफा रूपमा बाँड्ने ठाउँ।',
    keywords: 'ip address subnet cgnat pool public private vlan',
    nextLabel: 'User Logs & NAT',
    nextTab: 'user-logs',
  },
  'network-pipeline': {
    shortNe: 'इन्टरनेट कसरी बग्छ (डायग्राम)',
    tip: 'Upstream → Core → BNG → OLT → ग्राहकको Wi-Fi सम्म इन्टरनेट कसरी पुग्छ भनेर सजिलो चित्रमा बुझ्नुहोस्।',
    keywords: 'diagram flow pipeline learn understand beginner',
    nextLabel: 'PDF Manual',
    nextTab: 'blueprint-pdf',
  },
  iptv: {
    shortNe: 'टिभी च्यानल र प्याकेज',
    tip: 'IPTV टिभी च्यानल, प्याकेज र सेट-टप बक्स (STB) व्यवस्थापन गर्ने ठाउँ।',
    keywords: 'tv channel iptv stb bouquet stream multicast',
  },
  'ip-phone-branch': {
    shortNe: 'अफिस आइपी फोन र एक्सटेन्सन',
    tip: 'अफिस र शाखाहरूबीच Intercom/SIP फोन एक्सटेन्सन नम्बर सेट गर्ने ठाउँ।',
    keywords: 'phone call sip pbx extension intercom branch voice',
  },
  monitoring: {
    shortNe: 'पिंग र फाइबर सिग्नल जाँच',
    tip: 'लिंकको Ping, Latency र ONT को फाइबर सिग्नल (-8 देखि -22 dBm राम्रो) यहाँ हेर्नुहोस्।',
    keywords: 'ping latency optical power dbm fiber signal loss down',
    nextLabel: 'Fiber Calculator',
    nextTab: 'tools',
  },
  'user-logs': {
    shortNe: 'कुन ग्राहकले के चलायो (लग)',
    tip: 'Graylog जस्तै — कुन PPPoE/DHCP/Static ग्राहकले कुन IP, Port र Website चलायो भनेर तुरुन्त खोज्नुहोस्।',
    keywords: 'graylog log nat dns history who used ip port compliance pppoe dhcp static',
    nextLabel: 'PPPoE Server',
    nextTab: 'pppoe-nas',
  },
  tickets: {
    shortNe: 'मर्मत टिकट र कम्प्लेन',
    tip: 'ग्राहकको नेट नचल्दा वा फाइबर काटिँदा टिकट खोलेर फिल्ड टिमलाई assign र ट्र्याक गर्नुहोस्।',
    keywords: 'ticket complaint fault repair assign support fiber cut',
    nextLabel: 'Staff Chat',
    nextTab: 'employee-chat',
  },
  'cctv-ftp': {
    shortNe: 'सीसीटीभी क्यामेरा र रेकर्डिङ',
    tip: 'अफिस/POP को CCTV क्यामेरा, Live View र FTP/SFTP रेकर्डिङ स्टोरेज यहाँ सेट हुन्छ।',
    keywords: 'cctv camera live video rtsp hls ftp sftp recording',
  },
  tools: {
    shortNe: 'फाइबर र स्पिटर क्यालकुलेटर',
    tip: 'फाइबर दूरी, स्पिटर लस (1:8/1:16/1:32) र सिग्नल अनुमान गर्ने सजिलो क्यालकुलेटर।',
    keywords: 'calculator splitter fiber loss dbm subnet tool',
  },
  inventory: {
    shortNe: 'राउटर, ONT र केबल स्टक',
    tip: 'गोदाममा कति वटा राउटर, ONT, SFP र फाइबर ड्रम बाँकी छन् र कसलाई दिइयो — यहाँ रेकर्ड राख्नुहोस्।',
    keywords: 'stock hardware router ont sfp drum store inventory',
  },
  employees: {
    shortNe: 'कर्मचारी, हाजिरी र तलब',
    tip: 'कर्मचारीको विवरण, शाखा, हाजिरी र नेपालको तलब (SSF/CIT/TDS सहित) व्यवस्थापन गर्नुहोस्।',
    keywords: 'staff employee salary payroll attendance hr ssf tds',
  },
  'employee-chat': {
    shortNe: 'टिम र शाखा च्याट',
    tip: 'NOC, बिलिङ र फिल्ड टिमबीच रियल-टाइम म्यासेज आदानप्रदान गर्ने ठाउँ।',
    keywords: 'chat message team branch talk support',
  },
  'help-center': {
    shortNe: 'सजिलो गाइड र प्रश्नोत्तर',
    tip: 'पहिलोपटक चलाउँदै हुनुहुन्छ? स्टेप-बाइ-स्टेप सुरु गर्ने सजिलो तरिका र FAQ यहाँ छन्।',
    keywords: 'help guide faq beginner learn how to start',
    nextLabel: 'Download PDF Manual',
    nextTab: 'blueprint-pdf',
  },
  'blueprint-pdf': {
    shortNe: 'PDF म्यानुअल डाउनलोड र प्रिन्ट',
    tip: 'Ubuntu/Windows install, .env सेटिङ, डायग्राम र Go-Live गाइडको 6-page PDF यहाँबाट डाउनलोड गर्नुहोस्।',
    keywords: 'pdf download manual guide print install diagram xampp',
    nextLabel: 'Install Video Guide',
    nextTab: 'install-video',
  },
  'install-video': {
    shortNe: 'इन्स्टल भिडियो गाइड',
    tip: 'सर्भर र सफ्टवेयर इन्स्टल गर्ने भिडियो/स्टेप ट्युटोरियल।',
    keywords: 'video tutorial install setup ubuntu windows',
  },
  backup: {
    shortNe: 'ब्याकअप र रिस्टोर',
    tip: 'सफ्टवेयर र सेटिङ सुरक्षित राख्न नियमित ब्याकअप डाउनलोड/सिंक गर्नुहोस्।',
    keywords: 'backup save restore drive cloud export sync',
  },
  'docker-deploy': {
    shortNe: 'सजिलो Docker सर्भर प्यानल',
    tip: 'Docker बाट सफ्टवेयर र अन्य सर्भिस एकै ठाउँमा चलाउने गाइड।',
    keywords: 'docker container deploy portainer server linux',
  },
  'api-reference': {
    shortNe: 'API र बाहिरी एप जडान',
    tip: 'मोबाइल एप वा अन्य सफ्टवेयरसँग जडान गर्न चाहिने API सूची।',
    keywords: 'api webhook developer connect integration json',
  },
  'voice-ai': {
    shortNe: 'बोलेर कमान्ड दिने सुविधा',
    tip: 'बटन खोज्नुको सट्टा बोलेरै कमान्ड वा खोज्नको लागि (GEMINI_API_KEY चाहिन्छ)।',
    keywords: 'voice ai mic speak command assistant',
  },
  simple: {
    shortNe: 'सजिलो GUI सेटअप (कोड बिना)',
    tip: 'कुनै CLI कमान्ड याद नराखी, बटन र फर्म थिचेरै राउटर/OLT/Switch सेटअप गर्नुहोस् — CLI आफैं बन्छ।',
    keywords: 'easy simple gui wizard beginner setup no cli',
    nextLabel: 'View CLI Output',
    nextTab: 'cli',
  },
  overview: {
    shortNe: 'डिभाइस र पोर्टको चित्र',
    tip: 'छानिएको OLT, Switch वा BNG को भौतिक पोर्ट र स्थिति यहाँ हेर्नुहोस्।',
    keywords: 'chassis faceplate ports overview hardware device',
  },
  bng: {
    shortNe: 'PPPoE/IPoE सेवा सेटिङ',
    tip: 'छानिएको BNG/राउटरमा ग्राहक इन्टरनेट सेवा (PPPoE/IPoE/Pools) यहाँ सेट गर्नुहोस्।',
    keywords: 'bng pppoe ipoe pool service router',
  },
  nat: {
    shortNe: 'Public/Private IP (NAT)',
    tip: 'धेरै ग्राहकलाई एउटै Public IP (CGNAT) बाट इन्टरनेट दिने नियम यहाँ सेट गर्नुहोस्।',
    keywords: 'nat cgnat public ip port forward router',
  },
  'mikrotik-split': {
    shortNe: 'MikroTik Split NAS र NAT',
    tip: 'धेरै ग्राहक हुँदा एउटा Router लाई NAS र अर्कोलाई NAT बनाएर लोड बाँड्ने सजिलो कन्फिग।',
    keywords: 'mikrotik split nas nat load balance router',
  },
  firewall: {
    shortNe: 'सुरक्षा नियम (Firewall)',
    tip: 'ह्याकिङ, स्प्याम र अनावश्यक ट्राफिक रोक्ने तयार फायरवाल नियमहरू।',
    keywords: 'firewall security block ddos protect rule',
  },
  vlans: {
    shortNe: 'VLAN नेटवर्क छुट्याउने',
    tip: 'PPPoE (100), DHCP (200), IPTV (300), VoIP (400), CCTV (500) जस्ता नेटवर्क यहाँबाट छुट्याउनुहोस्।',
    keywords: 'vlan qinq trunk tag untag network segment',
  },
  onts: {
    shortNe: 'ग्राहकको मोडेम (ONT)',
    tip: 'OLT मा जोडिएको ग्राहकको ONT/ONU मोडेम activate, edit वा signal जाँच गर्ने ठाउँ।',
    keywords: 'ont onu modem serial authorize pon olt fiber',
  },
  profiles: {
    shortNe: 'स्पीड प्रोफाइल (DBA)',
    tip: '50 Mbps, 100 Mbps, 200 Mbps जस्ता अपलोड/डाउनलोड स्पीड लिमिट यहाँ बनाउनुहोस्।',
    keywords: 'speed profile dba bandwidth mbps limit olt',
  },
  ports: {
    shortNe: 'स्विच पोर्ट र Uplink',
    tip: 'स्विचका प्रत्येक पोर्ट कुन VLAN वा Uplink मा जाने भनेर यहाँ सेट गर्नुहोस्।',
    keywords: 'switch port trunk access vlan uplink sfp',
  },
  cli: {
    shortNe: 'एडभान्स कमान्ड कन्सोल',
    tip: 'सजिलो GUI बाट बनेका कमान्ड हेर्ने वा सिधै CLI कमान्ड चलाउने ठाउँ (Basic प्रयोगकर्ताले नछुँदा पनि हुन्छ)।',
    keywords: 'cli terminal ssh command console expert advanced',
  },
  admin: {
    shortNe: 'पासवर्ड, 2FA र अधिकार',
    tip: 'नयाँ staff बनाउने, 2FA अन गर्ने, र कसलाई View/Add/Edit/Delete अधिकार दिने भनेर यहाँबाट सेट गर्नुहोस्।',
    keywords: 'admin password 2fa role privilege permission view add edit delete security',
  },
  manual: {
    shortNe: 'प्रयोग र इन्स्टल म्यानुअल',
    tip: 'सबै फिचर चलाउने र सर्भर इन्स्टल गर्ने विस्तृत गाइड।',
    keywords: 'manual guide install docs help server',
  },
};
