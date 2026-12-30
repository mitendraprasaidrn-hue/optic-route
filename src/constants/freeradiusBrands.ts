export type RadiusVendorId =
  | 'mikrotik'
  | 'huawei'
  | 'juniper'
  | 'cisco'
  | 'nokia'
  | 'zte'
  | 'ubiquiti'
  | 'pfsense'
  | 'ruijie'
  | 'h3c'
  | 'generic';

export interface RadiusBrandProfile {
  id: RadiusVendorId;
  label: string;
  models: string;
  mode: 'rate' | 'policy' | 'either';
  inputLabel: string;
  placeholder: string;
  attributes: string;
  cliTemplate: string;
}

export const RADIUS_BRAND_PROFILES: RadiusBrandProfile[] = [
  {
    id: 'mikrotik',
    label: 'MikroTik',
    models: 'CCR / RouterOS v6 & v7',
    mode: 'rate',
    inputLabel: 'Rate Limit (Up/Down)',
    placeholder: '100M/100M',
    attributes: 'Mikrotik-Rate-Limit',
    cliTemplate: `/radius add service=ppp,hotspot,dhcp address=<UBUNTU_IP> secret=<RADIUS_SECRET> authentication-port=1812 accounting-port=1813 timeout=3000ms
/radius incoming set accept=yes port=3799
/ppp aaa set use-radius=yes accounting=yes interim-update=5m`,
  },
  {
    id: 'huawei',
    label: 'Huawei',
    models: 'ME60 / NE40E / VRP',
    mode: 'rate',
    inputLabel: 'Rate Limit (Up/Down)',
    placeholder: '100M/100M',
    attributes: 'Huawei-Input/Output-Peak-Rate (bps)',
    cliTemplate: `radius-server template OPTIROUTE
 radius-server authentication <UBUNTU_IP> 1812
 radius-server accounting <UBUNTU_IP> 1813
 radius-server shared-key cipher <RADIUS_SECRET>
 radius-server attribute translate
radius-server authorization <UBUNTU_IP> shared-key cipher <RADIUS_SECRET>
aaa
 authentication-scheme OPTI-AUTH
  authentication-mode radius
 accounting-scheme OPTI-ACCT
  accounting-mode radius
  accounting realtime 5`,
  },
  {
    id: 'juniper',
    label: 'Juniper',
    models: 'MX / ERX / JunOS BNG',
    mode: 'policy',
    inputLabel: 'QoS Policy Name',
    placeholder: 'POL-100M',
    attributes: 'ERX-Ingress/Egress-Policy-Name',
    cliTemplate: `set access radius-server <UBUNTU_IP> port 1812 accounting-port 1813 secret "<RADIUS_SECRET>"
set access radius-server <UBUNTU_IP> dynamic-request-port 3799
set access profile OPTIROUTE authentication-order radius
set access profile OPTIROUTE accounting order radius
set access profile OPTIROUTE accounting update-interval 10`,
  },
  {
    id: 'cisco',
    label: 'Cisco',
    models: 'ASR / IOS-XE / Catalyst BNG',
    mode: 'policy',
    inputLabel: 'QoS Policy Name',
    placeholder: 'POL-100M',
    attributes: 'Cisco-AVPair (sub-qos-policy-in/out)',
    cliTemplate: `aaa new-model
radius server OPTIROUTE
 address ipv4 <UBUNTU_IP> auth-port 1812 acct-port 1813
 key <RADIUS_SECRET>
aaa group server radius OPTI-RADIUS
 server name OPTIROUTE
aaa authentication ppp default group OPTI-RADIUS
aaa accounting network default start-stop group OPTI-RADIUS
aaa server radius dynamic-author
 client <UBUNTU_IP> server-key <RADIUS_SECRET>
 port 3799`,
  },
  {
    id: 'nokia',
    label: 'Nokia',
    models: '7750 SR / SR-OS BNG',
    mode: 'policy',
    inputLabel: 'SLA Profile Name',
    placeholder: 'SLA-100M',
    attributes: 'Alc-SLA-Prof-Str',
    cliTemplate: `configure subscriber-mgmt authentication-policy "OPTIROUTE" create
 radius-authentication-server
  server 1 address <UBUNTU_IP> secret "<RADIUS_SECRET>" port 1812
 radius-accounting-server
  server 1 address <UBUNTU_IP> secret "<RADIUS_SECRET>" port 1813
 include-radius-attribute user-name acct-session-id`,
  },
  {
    id: 'zte',
    label: 'ZTE',
    models: 'M6000 / ZXR10 BNG',
    mode: 'rate',
    inputLabel: 'Rate Limit (Up/Down)',
    placeholder: '100M/100M',
    attributes: 'ZTE-Rate-Ctrl-Scr-Up/Down (kbps)',
    cliTemplate: `radius-server host <UBUNTU_IP> auth-port 1812 acct-port 1813 key <RADIUS_SECRET>
radius-group OPTIROUTE
 server <UBUNTU_IP>
aaa-authentication-template 1
 aaa-authentication-type radius
 group OPTIROUTE`,
  },
  {
    id: 'ubiquiti',
    label: 'Ubiquiti',
    models: 'EdgeRouter / UISP / UniFi',
    mode: 'rate',
    inputLabel: 'Rate Limit (Up/Down)',
    placeholder: '100M/100M',
    attributes: 'WISPr-Bandwidth-Max-Up/Down (bps)',
    cliTemplate: `configure
set service pppoe-server authentication mode radius
set service pppoe-server authentication radius server <UBUNTU_IP> key <RADIUS_SECRET>
set service pppoe-server authentication radius server <UBUNTU_IP> port 1812
commit; save`,
  },
  {
    id: 'pfsense',
    label: 'pfSense / OPNsense',
    models: 'Captive Portal / PPPoE / CoovaChilli',
    mode: 'rate',
    inputLabel: 'Rate Limit (Up/Down)',
    placeholder: '100M/100M',
    attributes: 'WISPr-Bandwidth-Max-Up/Down (bps)',
    cliTemplate: `# Web GUI -> System -> User Manager -> Authentication Servers -> Add:
Type: RADIUS
Hostname: <UBUNTU_IP>
Shared Secret: <RADIUS_SECRET>
Authentication Port: 1812
Accounting Port: 1813
Services Offered: Authentication and Accounting`,
  },
  {
    id: 'ruijie',
    label: 'Ruijie / Reyee',
    models: 'RG-EG / RG-NBR / Campus',
    mode: 'rate',
    inputLabel: 'Rate Limit (Up/Down)',
    placeholder: '100M/100M',
    attributes: 'WISPr-Bandwidth-Max-Up/Down (bps)',
    cliTemplate: `radius-server host <UBUNTU_IP> auth-port 1812 acct-port 1813 key <RADIUS_SECRET>
aaa new-model
aaa group server radius OPTI-RADIUS
 server <UBUNTU_IP>
aaa accounting update periodic 5`,
  },
  {
    id: 'h3c',
    label: 'H3C / BDCOM / Raisecom',
    models: 'SR6600 / Comware / ISP Access',
    mode: 'either',
    inputLabel: 'Rate (100M/100M) or Filter-Id',
    placeholder: '100M/100M',
    attributes: 'WISPr-Bandwidth-Max-Up/Down or Filter-Id',
    cliTemplate: `radius scheme optiroute
 primary authentication <UBUNTU_IP> 1812
 primary accounting <UBUNTU_IP> 1813
 key authentication simple <RADIUS_SECRET>
 key accounting simple <RADIUS_SECRET>
 user-name-format without-domain`,
  },
  {
    id: 'generic',
    label: 'Generic / Any Brand',
    models: 'RFC 2865 / Standard RADIUS NAS',
    mode: 'either',
    inputLabel: 'Rate (100M/100M) or Policy',
    placeholder: '100M/100M or POL-100M',
    attributes: 'WISPr-Bandwidth-Max-Up/Down or Filter-Id',
    cliTemplate: `RADIUS Server: <UBUNTU_IP>
Auth Port: 1812/UDP
Acct Port: 1813/UDP
CoA / Disconnect Port: 3799/UDP
Shared Secret: <RADIUS_SECRET>`,
  },
];

export function getRadiusBrandProfile(id: string): RadiusBrandProfile {
  return RADIUS_BRAND_PROFILES.find((b) => b.id === id) || RADIUS_BRAND_PROFILES[RADIUS_BRAND_PROFILES.length - 1];
}
