import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  PhoneCall,
  Router,
  Server,
  ShieldCheck,
  Sliders,
  Terminal,
  Video,
} from 'lucide-react';

interface GuideStep {
  number: string;
  title: string;
  note?: string;
  command?: string;
  commandLabel?: string;
  bullets?: string[];
  successHint?: string;
}

interface GuidePart {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  icon: typeof Server;
  accent: string;
  targetTab?: string;
  targetLabel?: string;
  steps: GuideStep[];
}

const GUIDE_PARTS: GuidePart[] = [
  {
    id: 'install',
    badge: 'भाग १',
    title: 'सर्भर तयार गर्ने र इन्स्टलेसन',
    subtitle: 'Ubuntu 22.04 / 24.04 LTS मा एक कमान्डले पूरा ISP स्ट्याक इन्स्टल गर्नुहोस्।',
    icon: Server,
    accent: 'text-sky-700 bg-sky-50 border-sky-200',
    targetTab: 'docker-deploy',
    targetLabel: 'Docker UI Dashboard खोल्नुहोस्',
    steps: [
      {
        number: 'चरण १',
        title: 'Ubuntu अपडेट गर्नुहोस्',
        command: 'sudo apt update && sudo apt upgrade -y',
        commandLabel: 'Terminal',
      },
      {
        number: 'चरण २',
        title: 'प्रोजेक्ट फोल्डर /opt/optiroute मा राख्नुहोस्',
        note: 'ZIP वा Git बाट प्रोजेक्ट /opt/optiroute भित्र राख्नुहोस्। त्यहाँ install.sh, ubuntu-isp-stack.sh, server.ts र package.json देखिनुपर्छ।',
        command: 'cd /opt/optiroute\nls -la',
        commandLabel: 'Terminal',
      },
      {
        number: 'चरण ३',
        title: 'एक कमान्डले पूरा ISP स्ट्याक इन्स्टल गर्नुहोस्',
        note: 'आफ्नो डोमेन र अफिस LAN रेन्ज राख्नुहोस् (उदाहरण: 192.168.10.0/24 वा 10.0.0.0/8)।',
        command: 'sudo bash ubuntu-isp-stack.sh noc.yourisp.com.np 10.0.0.0/8',
        commandLabel: 'Terminal',
      },
      {
        number: 'चरण ४',
        title: 'अटो-बनेका पासवर्डहरू सुरक्षित हेर्नुहोस्',
        note: 'यहाँ RADIUS_DB_PASS, RADIUS_CLIENT_SECRET र SFTP_PASS सेभ भएको हुन्छ। कसैलाई नदेखाउनुहोस्।',
        command: 'sudo cat /opt/optiroute-stack/secrets/generated-credentials.env',
        commandLabel: 'Terminal',
      },
      {
        number: 'चरण ५',
        title: 'OptiRoute को .env फाइल सेट गर्नुहोस् र रिस्टार्ट गर्नुहोस्',
        note: 'Ctrl+O → Enter → Ctrl+X थिचेर nano सेभ गर्नुहोस्।',
        command: `sudo nano /opt/optiroute/.env

# यी लाइनहरू थप्नुहोस् / मिलाउनुहोस्:
ADMIN_USERNAME=admin
ADMIN_PASSWORD=तपाईंको_बलियो_पासवर्ड
TRUST_PROXY=true
ALLOW_PRIVATE_LAN_PROBES=true

RADIUS_HOST=127.0.0.1
RADIUS_AUTH_PORT=1812
RADIUS_ACCT_PORT=1813
MEDIAMTX_API_URL=http://127.0.0.1:9997
MEDIAMTX_HLS_URL=http://127.0.0.1:8888
GENIEACS_NBI_URL=http://127.0.0.1:7557`,
        commandLabel: '.env सेटिङ',
        successHint: 'सेभ गरेपछि सुरक्षित अनुमति दिनुहोस् र रिस्टार्ट गर्नुहोस्: sudo chmod 600 /opt/optiroute/.env && sudo pm2 restart optiroute --update-env',
      },
    ],
  },
  {
    id: 'services',
    badge: 'भाग २',
    title: 'सबै सर्भिस कसरी चलाउने र जाँच गर्ने?',
    subtitle: 'OptiRoute, Docker कन्टेनर, MediaMTX CCTV Watch Live र Firewall (UFW) को जाँच।',
    icon: Video,
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    targetTab: 'cctv-ftp',
    targetLabel: 'CCTV & Watch Live खोल्नुहोस्',
    steps: [
      {
        number: 'क',
        title: 'OptiRoute Console जाँच गर्नुहोस्',
        command: 'sudo pm2 status\ncurl -s http://127.0.0.1:3000/api/admin-auth/status',
        commandLabel: 'Terminal',
      },
      {
        number: 'ख',
        title: 'Docker कन्टेनरहरू (MediaMTX, CCTV SFTP, GenieACS, MongoDB)',
        note: 'सबै कन्टेनर "Up" देखिनुपर्छ। रिस्टार्ट गर्नुपरे तलको दोस्रो कमान्ड चलाउनुहोस्।',
        command: 'sudo docker ps\nsudo docker compose -f /opt/optiroute-stack/docker-compose.isp.yml restart',
        commandLabel: 'Terminal',
      },
      {
        number: 'ग',
        title: 'MediaMTX (CCTV RTSP → Browser Watch Live)',
        bullets: [
          'OptiRoute → CCTV, FTP & Watch Live → RTSP→Web बाट पाथ कपी गर्नुहोस्।',
          'sudo nano /opt/optiroute-stack/mediamtx/mediamtx.yml खोलेर पेस्ट गर्नुहोस्।',
          'तलको कमान्डले MediaMTX रिस्टार्ट गर्नुहोस्।',
          'Docker UI Dashboard → Live Ubuntu ISP Services → Check Live Services थिचेर HLS लिङ्क कपी गरी Watch Live भित्र पेस्ट गर्नुहोस्।',
        ],
        command: 'sudo docker compose -f /opt/optiroute-stack/docker-compose.isp.yml restart mediamtx',
        commandLabel: 'Terminal',
      },
      {
        number: 'घ',
        title: 'Firewall (UFW) अन गर्नुअघि SSH खुला पक्का गर्नुहोस्',
        command: 'sudo ufw status\nsudo ufw allow OpenSSH\nsudo ufw enable',
        commandLabel: 'Terminal',
      },
    ],
  },
  {
    id: 'freeradius',
    badge: 'भाग ३',
    title: 'FreeRADIUS सेटअप र MikroTik / BNG कनेक्सन',
    subtitle: 'SQL पासवर्ड राख्ने, टेस्ट युजर बनाउने, radtest गर्ने र MikroTik/BNG जोड्ने पूरा तरिका।',
    icon: Router,
    accent: 'text-amber-800 bg-amber-50 border-amber-200',
    targetTab: 'pppoe-nas',
    targetLabel: 'PPPoE & NAS खोल्नुहोस्',
    steps: [
      {
        number: 'चरण १',
        title: 'SQL पासवर्ड FreeRADIUS मा राख्नुहोस्',
        note: 'generated-credentials.env बाट RADIUS_DB_PASS कपी गरी तलका मानहरू मिलाउनुहोस्:',
        command: `sudo nano /etc/freeradius/3.0/mods-available/sql

driver = "rlm_sql_mysql"
dialect = "mysql"
server = "localhost"
port = 3306
login = "radius"
password = "<RADIUS_DB_PASS>"
radius_db = "radius"`,
        commandLabel: 'FreeRADIUS SQL',
      },
      {
        number: 'चरण २',
        title: 'FreeRADIUS रिस्टार्ट र टेस्ट युजर थप्नुहोस्',
        command: `sudo systemctl restart freeradius
sudo systemctl status freeradius
sudo mysql -u root radius`,
        commandLabel: 'Terminal',
      },
      {
        number: 'चरण ३',
        title: 'MariaDB भित्र टेस्ट युजर बनाउनुहोस्',
        command: `INSERT INTO radcheck (username, attribute, op, value)
VALUES ('testuser1', 'Cleartext-Password', ':=', 'TestPass123');

INSERT INTO radreply (username, attribute, op, value)
VALUES ('testuser1', 'Mikrotik-Rate-Limit', '=', '100M/100M');
EXIT;`,
        commandLabel: 'MySQL / MariaDB',
      },
      {
        number: 'चरण ४',
        title: 'लोकल टेस्ट (radtest)',
        command: 'radtest testuser1 TestPass123 127.0.0.1 0 <RADIUS_CLIENT_SECRET>',
        commandLabel: 'Terminal',
        successHint: 'आउटपुटमा Access-Accept आयो भने FreeRADIUS १००% चल्यो!',
      },
      {
        number: 'चरण ५',
        title: 'MikroTik (BNG / NAS) मा कनेक्ट गर्नुहोस्',
        note: 'WinBox वा SSH मा पेस्ट गर्नुहोस् (<UBUNTU_IP> = Ubuntu सर्भरको लोकल आईपी, <SECRET> = RADIUS_CLIENT_SECRET):',
        command: `/radius add service=ppp,hotspot,dhcp address=<UBUNTU_IP> secret=<SECRET> authentication-port=1812 accounting-port=1813 timeout=3000ms
/radius incoming set accept=yes port=3799
/ppp aaa set use-radius=yes accounting=yes interim-update=5m`,
        commandLabel: 'MikroTik CLI',
        successHint: 'अब testuser1 ले PPPoE डायल गर्दा FreeRADIUS बाट Login र 100M/100M स्पिड अटो लाग्छ!',
      },
    ],
  },
  {
    id: 'tr069',
    badge: 'भाग ४',
    title: 'TR-069 (GenieACS) ONT / राउटरमा हाल्ने',
    subtitle: 'SSH Tunnel बाट GenieACS खोलेर Huawei, ZTE, TP-Link, Tenda ONT/राउटर जोड्नुहोस्।',
    icon: Sliders,
    accent: 'text-indigo-700 bg-indigo-50 border-indigo-200',
    targetTab: 'tr069-acs',
    targetLabel: 'TR-069 / ACS खोल्नुहोस्',
    steps: [
      {
        number: 'चरण १',
        title: 'Windows PC बाट सुरक्षित SSH Tunnel बनाएर GenieACS UI खोल्नुहोस्',
        note: 'त्यसपछि ब्राउजरमा http://localhost:3001 खोल्नुहोस् र सुरुको Admin Wizard पूरा गर्नुहोस्।',
        command: 'ssh -L 3001:127.0.0.1:3001 root@<UBUNTU_IP>',
        commandLabel: 'Windows PowerShell / CMD',
      },
      {
        number: 'चरण २',
        title: 'ONT / राउटरमा TR-069 (CWMP) URL हाल्नुहोस्',
        note: 'कस्टमरको ONT को Web Admin → Application / Management → TR-069 / CWMP मा राख्नुहोस्:',
        bullets: [
          'Periodic Inform: Enable',
          'Inform Interval: 300 (सेकेन्ड)',
          'ACS URL: http://<UBUNTU_IP>:7547/',
          'ACS Username / Password: खाली वा GenieACS मा सेट गरेको क्रेडेन्सियल',
          'Connection Request Port: 7547 वा डिफल्ट राखी Save / Apply गर्नुहोस्।',
        ],
      },
      {
        number: 'चरण ३',
        title: 'OptiRoute भित्र ONT हेर्नुहोस् र रिबुट गर्नुहोस्',
        bullets: [
          '५–१० सेकेन्डमा ONT GenieACS मा Online देखिन्छ।',
          'OptiRoute → Docker UI Dashboard → Live Ubuntu ISP Services → Check Live Services थिच्नुहोस्।',
          'GenieACS (TR-069) कार्डमा ONT सूची र Reboot बटन तुरुन्तै चल्छ!',
        ],
      },
    ],
  },
  {
    id: 'ip-phone',
    badge: 'भाग ५',
    title: 'IP Phone (Asterisk PBX) जोड्न',
    subtitle: 'अफिस एक्सटेन्सन र ब्रान्च PBX कन्फिगरेसन Ubuntu मा लोड गर्ने।',
    icon: PhoneCall,
    accent: 'text-rose-700 bg-rose-50 border-rose-200',
    targetTab: 'ip-phone-branch',
    targetLabel: 'IP Phone & PBX खोल्नुहोस्',
    steps: [
      {
        number: 'चरण १',
        title: 'PBX फाइलहरू डाउनलोड र कपी गर्नुहोस्',
        note: 'OptiRoute → IP Phone & Branch PBX बाट pjsip.conf र extensions.conf डाउनलोड गरी Ubuntu को /etc/asterisk/ भित्र पेस्ट गर्नुहोस्।',
      },
      {
        number: 'चरण २',
        title: 'Asterisk रिलोड र जाँच गर्नुहोस्',
        command: 'sudo asterisk -rx "core reload"\nsudo asterisk -rx "pjsip show endpoints"',
        commandLabel: 'Terminal',
      },
      {
        number: 'चरण ३',
        title: 'IP Phone वा Softphone टेस्ट गर्नुहोस्',
        note: 'IP Phone वा Zoiper/MicroSIP मा <UBUNTU_IP>, एक्सटेन्सन र पासवर्ड राखेर कल टेस्ट गर्नुहोस्।',
      },
    ],
  },
];

interface UbuntuStepByStepGuideProps {
  onNavigateTab: (tab: string) => void;
}

export function UbuntuStepByStepGuide({ onNavigateTab }: UbuntuStepByStepGuideProps) {
  const [sectionOpen, setSectionOpen] = useState(true);
  const [activePartId, setActivePartId] = useState<string>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const visibleParts =
    activePartId === 'all'
      ? GUIDE_PARTS
      : GUIDE_PARTS.filter((part) => part.id === activePartId);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <section
      id="ubuntu-step-by-step-guide"
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden scroll-mt-20"
    >
      {/* Header Bar */}
      <button
        type="button"
        onClick={() => setSectionOpen((prev) => !prev)}
        className="w-full text-left px-5 py-4 md:px-6 md:py-5 bg-slate-900 text-white flex items-center justify-between gap-4 hover:bg-slate-800/95 transition-colors cursor-pointer"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0">
            <Terminal className="w-5 h-5 text-sky-300" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              Ubuntu Step-by-Step Guide (नेपाली) • UBUNTU_STEP_BY_STEP_NE.md
            </div>
            <h2 className="text-base md:text-lg font-semibold tracking-tight mt-0.5">
              इन्स्टलेसन, सर्भिस चलाउने, FreeRADIUS, TR-069 र IP Phone पूर्ण गाइड
            </h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              साधारण अपरेटरले पनि सानोभन्दा सानो चरण नछुटाई कमान्ड कपी गरेर सिधै Ubuntu सर्भरमा चलाउन सकिने पूरा प्रक्रिया।
            </p>
          </div>
        </div>
        {sectionOpen ? (
          <ChevronUp className="w-5 h-5 text-slate-300 shrink-0" />
        ) : (
          <ChevronDown className="w-5 h-5 text-slate-300 shrink-0" />
        )}
      </button>

      {sectionOpen && (
        <div className="p-5 md:p-6 space-y-5">
          {/* Quick Part Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActivePartId('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  activePartId === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                सबै ५ भाग
              </button>
              {GUIDE_PARTS.map((part) => (
                <button
                  key={part.id}
                  type="button"
                  onClick={() => setActivePartId(part.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                    activePartId === part.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {part.badge}: {part.title.split(' ')[0]}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md font-medium">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              कुनै पासवर्ड यहाँ हार्डकोड छैन — generated-credentials.env प्रयोग गर्नुहोस्
            </div>
          </div>

          {/* Guide Parts */}
          <div className="space-y-5">
            {visibleParts.map((part) => {
              const Icon = part.icon;
              return (
                <article
                  key={part.id}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/40"
                >
                  <div className="px-4 py-3.5 md:px-5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${part.accent}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-slate-500">
                          {part.badge}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {part.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {part.subtitle}
                        </p>
                      </div>
                    </div>

                    {part.targetTab && part.targetLabel && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab(part.targetTab!)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer shrink-0"
                      >
                        {part.targetLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="p-4 md:p-5 space-y-4">
                    {part.steps.map((step) => {
                      const copyKey = `${part.id}-${step.number}`;
                      const isCopied = copiedKey === copyKey;
                      return (
                        <div
                          key={copyKey}
                          className="bg-white border border-slate-200 rounded-lg p-3.5 md:p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                              {step.number}
                            </span>
                            <h4 className="text-xs md:text-sm font-semibold text-slate-900">
                              {step.title}
                            </h4>
                          </div>

                          {step.note && (
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {step.note}
                            </p>
                          )}

                          {step.bullets && (
                            <ul className="text-xs text-slate-700 list-disc pl-5 space-y-1 leading-relaxed">
                              {step.bullets.map((bullet, idx) => (
                                <li key={idx}>{bullet}</li>
                              ))}
                            </ul>
                          )}

                          {step.command && (
                            <div className="rounded-lg overflow-hidden border border-slate-800 bg-slate-950">
                              <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800">
                                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400">
                                  {step.commandLabel || 'Command'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(copyKey, step.command!)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-200 hover:text-white cursor-pointer"
                                >
                                  {isCopied ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-400" />
                                      <span className="text-emerald-400">Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      Copy
                                    </>
                                  )}
                                </button>
                              </div>
                              <pre className="p-3 text-xs font-mono text-emerald-200 overflow-x-auto leading-relaxed whitespace-pre">
                                {step.command}
                              </pre>
                            </div>
                          )}

                          {step.successHint && (
                            <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2 leading-relaxed">
                              <strong>जाँच / नतिजा:</strong> {step.successHint}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
