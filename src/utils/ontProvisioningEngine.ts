import {
  CliDialect,
  OntClientRouterDetails,
  OntRecord,
  OntWifiConfig,
} from '../types/network';

export interface OntBrandPreset {
  id: string;
  brand: string;
  oltDialect: CliDialect;
  defaultModel: string;
  models: string[];
  defaultLanIp: string;
  defaultWebUrl: string;
  defaultAdminUser: string;
  defaultTr069Support: boolean;
}

export const ONT_CLIENT_BRAND_PRESETS: OntBrandPreset[] = [
  {
    id: 'Huawei',
    brand: 'Huawei',
    oltDialect: 'huawei-olt',
    defaultModel: 'EG8145V5 (AC1200 Dual-Band)',
    models: [
      'EG8145V5 (AC1200 Dual-Band)',
      'EG8145X6 (Wi-Fi 6 AX3000)',
      'EG8145X6-10 (Wi-Fi 6)',
      'EG8141A5 (Single-Band)',
      'EG8245H5 (4GE + Voice + Wi-Fi)',
      'EG8247H5 (4GE + CATV + Wi-Fi)',
      'EG8247W5 (Dual-Band + CATV)',
      'EG8041V5 (4GE Bridge / Router)',
      'EG8010H (1GE Bridge)',
      'HG8145V5 (AC1200 Dual-Band)',
      'HG8145X6 (Wi-Fi 6)',
      'HG8245H5',
      'HG8245H',
      'HG8245Q2 (AC1200)',
      'HG8546M',
      'HG8310M (1GE Bridge)',
      'OptiXstar HN8145X6 (XGS-PON Wi-Fi 6)',
      'OptiXstar HN8255Ws (10G XGS-PON)',
      'OptiXstar EN8010Ts (XGS-PON Bridge)',
      'OptiXstar K662d (Wi-Fi 6 Mesh)',
    ],
    defaultLanIp: '192.168.100.1',
    defaultWebUrl: 'http://192.168.100.1',
    defaultAdminUser: 'telecomadmin',
    defaultTr069Support: true,
  },
  {
    id: 'ZTE',
    brand: 'ZTE',
    oltDialect: 'zte-olt',
    defaultModel: 'ZXHN F670L (AC1200 Dual-Band)',
    models: [
      'ZXHN F670L (AC1200 Dual-Band)',
      'ZXHN F670 (Dual-Band)',
      'ZXHN F660 (4GE + Voice + Wi-Fi)',
      'ZXHN F663NV3a',
      'ZXHN F680 (AC1900 Dual-Band)',
      'ZXHN F6600P (Wi-Fi 6 AX3000)',
      'ZXHN F6700P (Wi-Fi 6)',
      'ZXHN F8648P (XGS-PON Wi-Fi 6)',
      'ZXHN F601 (1GE Bridge)',
      'ZXHN F612 (2GE + Voice)',
      'ZXHN F620 / F625',
      'ZXHN H199A (Dual-Band Client Router)',
      'ZXHN H3600 (AX3000 Client Router)',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'FiberHome',
    brand: 'FiberHome',
    oltDialect: 'fiberhome-olt',
    defaultModel: 'HG6245D (AC1200 Dual-Band)',
    models: [
      'HG6245D (AC1200 Dual-Band)',
      'HG6145F (Wi-Fi 6 AX1800)',
      'HG6145F1 (Wi-Fi 6 AX3000)',
      'HG6145D2 (Dual-Band)',
      'HG6243C',
      'HG6244C',
      'HG6543C',
      'AN5506-04-FA',
      'AN5506-04-FG',
      'AN5506-02-FG',
      'AN5506-01-A (1GE Bridge)',
      'SR1041F (Wi-Fi 6 Client Router)',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'V-SOL',
    brand: 'V-SOL',
    oltDialect: 'vsol-olt',
    defaultModel: 'HG323DAC (AC1200 Dual-Band)',
    models: [
      'HG323DAC (AC1200 Dual-Band)',
      'HG325AX (AX3000 Wi-Fi 6)',
      'HG323AX15 (AX1500 Wi-Fi 6)',
      'HG323AX30 (AX3000 Wi-Fi 6)',
      'HG3610ACM (AC1200 Mesh)',
      'V2804RGW (4GE + Wi-Fi)',
      'V2804AX30 (4GE Wi-Fi 6)',
      'V2802RH (2-Port Router)',
      'V2802GWT (Dual-Band)',
      'V2801SG (1GE XPON Bridge)',
      'V2801Q (2.5GE Bridge)',
      'V2801F (1GE Bridge)',
      'V2902A (CATV XPON ONT)',
      'V2801D-1GT1',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'C-Data',
    brand: 'C-Data',
    oltDialect: 'vsol-olt',
    defaultModel: 'FD514GW-DG-R410 (AC1200)',
    models: [
      'FD514GW-DG-R410 (AC1200)',
      'FD514GX-X-R460 (Wi-Fi 6 AX1800)',
      'FD514GX-X-R560 (Wi-Fi 6 AX3000)',
      'FD604GW-DG (Dual-Band)',
      'FD512XW-R460 (XPON Wi-Fi 6)',
      'FD511G-X (1GE XPON Bridge)',
      'FD511G-X-F660',
      'FD504GW-X',
      'FD704GW-X',
      'FD600-511G-X',
      'FD502GW-DG',
      'FD512GX-X',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'BDCOM',
    brand: 'BDCOM',
    oltDialect: 'bdcom-olt',
    defaultModel: 'GP1704-2G-2W (Dual-Band)',
    models: [
      'GP1704-2G-2W (Dual-Band)',
      'GP1704-4G-2W-AC (AC1200)',
      'GP1704-4G-2W-AX (Wi-Fi 6)',
      'GP1702-1G (1GE Bridge)',
      'GP1702-2G (2GE Bridge)',
      'GP1705-2G',
      'P1501DT (1GE EPON Bridge)',
      'P1501C2 (EPON)',
      'P1702-4G-2W (EPON Wi-Fi)',
      'GP1708-4G-2W',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Nokia',
    brand: 'Nokia',
    oltDialect: 'nokia-sros',
    defaultModel: 'G-2425G-A (AC1200 Dual-Band)',
    models: [
      'G-2425G-A (AC1200 Dual-Band)',
      'G-2425G-B (Dual-Band)',
      'G-1425G-A (Dual-Band)',
      'G-1425G-B',
      'G-2426G-A (Wi-Fi 6 AX1800)',
      'G-2426G-B (Wi-Fi 6)',
      'XS-2426G-A (XGS-PON Wi-Fi 6)',
      'XS-2426G-B (XGS-PON Wi-Fi 6E)',
      'XS-010X-Q (10G XGS-PON Bridge)',
      'G-010G-Q (1GE Bridge)',
      'G-140W-C',
      'G-240W-C',
    ],
    defaultLanIp: '192.168.1.254',
    defaultWebUrl: 'http://192.168.1.254',
    defaultAdminUser: 'AdminGPON',
    defaultTr069Support: true,
  },
  {
    id: 'TP-Link / Omada',
    brand: 'TP-Link / Omada',
    oltDialect: 'vsol-olt',
    defaultModel: 'XC220-G3v (AC1200 GPON)',
    models: [
      'XC220-G3v (AC1200 GPON)',
      'XX230v (AX1800 Wi-Fi 6 GPON)',
      'XX530v (AX3000 Wi-Fi 6 GPON)',
      'XX830v (XGS-PON AX6000)',
      'XN020-G3v (GPON Wi-Fi)',
      'XZ000-G3 (1GE GPON Bridge)',
      'XZ000-G7 (2.5GE GPON Bridge)',
      'Archer C6 / C6U (AC1200 Client Router)',
      'Archer C64 / C80 (AC1900 Client Router)',
      'Archer AX10 / AX12 / AX1500 (Wi-Fi 6)',
      'Archer AX23 / AX53 / AX55 (AX3000)',
      'Archer AX73 (AX5400)',
      'EX141 / EX220 / EX510 (ISP Agile Wi-Fi 6)',
      'HX220 / HX510 (ISP Mesh Router)',
      'Deco X20 / X50 / X60 (Mesh System)',
      'Omada ER605 / ER7206 (VPN Client Router)',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Ubiquiti',
    brand: 'Ubiquiti',
    oltDialect: 'vsol-olt',
    defaultModel: 'UF-WiFi6 (UFiber WiFi 6)',
    models: [
      'UF-WiFi6 (UFiber WiFi 6)',
      'UF-WiFi (UFiber WiFi GPON)',
      'UF-Loco (Compact GPON Bridge)',
      'UF-Nano (GPON Bridge with LCD)',
      'UF-Instant (GPON SFP ONU)',
      'UF-AE (Active Ethernet)',
      'AirCube AC (ACB-AC)',
      'AirCube ISP (ACB-ISP)',
      'UniFi Express (UX Wi-Fi 6)',
      'UniFi Dream Router / Cloud Gateway Ultra',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'ubnt',
    defaultTr069Support: true,
  },
  {
    id: 'Syrotech',
    brand: 'Syrotech',
    oltDialect: 'vsol-olt',
    defaultModel: 'SY-GPON-2010-WADONT (AC1200)',
    models: [
      'SY-GPON-2010-WADONT (AC1200)',
      'SY-GPON-2010-WADONT-AX (Wi-Fi 6 AX1800)',
      'SY-GPON-2010-WADONT-AX3000 (Wi-Fi 6)',
      'SY-GPON-1110-WDONT (Single-Band)',
      'SY-GPON-1010-ONT (1GE Bridge)',
      'SY-GPON-2010-RONT (2GE + Voice)',
      'SY-GPON-4010-WADONT (4GE AC1200)',
      'SY-EPON-1010-ONT (1GE EPON)',
      'SY-EPON-2010-WADONT (EPON Dual-Band)',
      'SY-GPON-1000R-DONT (XPON 1GE)',
      'SY-GPON-2000R-WADONT (XPON AC1200)',
      'SY-GPON-2000-AXONT (XPON Wi-Fi 6)',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Genexis',
    brand: 'Genexis',
    oltDialect: 'vsol-olt',
    defaultModel: 'Earth-4222 (AC1200 Dual-Band)',
    models: [
      'Earth-4222 (AC1200 Dual-Band)',
      'Earth-4222R1',
      'Earth-1010 (1GE Bridge)',
      'Earth-1000R (1GE Bridge)',
      'Titanium-2122A',
      'Titanium-2422',
      'Platinum-4410 (Dual-Band)',
      'Platinum-4410-AX (Wi-Fi 6)',
      'FiberTwist-G2110C / P2110',
      'Pulse EX600 (Wi-Fi 6 Client Router)',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'MikroTik CPE',
    brand: 'MikroTik CPE',
    oltDialect: 'mikrotik-ros',
    defaultModel: 'hAP ax2 (Wi-Fi 6 AX1800)',
    models: [
      'hAP ax3 (Wi-Fi 6 AX1800 + 2.5G)',
      'hAP ax2 (Wi-Fi 6 AX1800)',
      'hAP ax lite (Wi-Fi 6 2.4G)',
      'hAP ac3 (AC1200)',
      'hAP ac2 (AC1200)',
      'hAP lite (RB941-2nD)',
      'RB4011iGS+5HacQ2HnD (10-Port Wi-Fi)',
      'L009UiGS-2HaxD-IN (8-Port Wi-Fi 6)',
      'cAP ax (Ceiling Wi-Fi 6)',
      'Chateau 5G ax / Chateau LTE12',
      'Audience (Tri-Band Mesh)',
      'hEX S (RB760iGS)',
      'hEX Refresh (E50UG)',
      'hEX (RB750Gr3)',
    ],
    defaultLanIp: '192.168.88.1',
    defaultWebUrl: 'http://192.168.88.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Cisco ONT / CPE',
    brand: 'Cisco ONT / CPE',
    oltDialect: 'cisco-ios',
    defaultModel: 'CGP-ONT-4PVW (Wi-Fi + 4GE + Voice)',
    models: [
      'CGP-ONT-4PVW (Wi-Fi + 4GE + Voice)',
      'CGP-ONT-4PVC (4GE + Voice + CATV)',
      'CGP-ONT-4P (4GE GPON ONT)',
      'CGP-ONT-1P (1GE Bridge ONT)',
      'ME 4600 ONT-4GE-2POTS-WiFi',
      'ME 4600 ONT-1GE (Bridge)',
      'Cisco ISR 1100 / C1111-8P CPE',
      'Cisco Catalyst 8200 / C8200L CPE',
      'Cisco RV340 / RV345 Client Router',
      'Cisco Meraki MX67 / MX68W',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Juniper ONT / CPE',
    brand: 'Juniper ONT / CPE',
    oltDialect: 'juniper-junos',
    defaultModel: 'Juniper Unified PON ONT-GPON-4GE-WiFi6',
    models: [
      'Juniper Unified PON ONT-GPON-4GE-WiFi6',
      'Juniper Unified PON ONT-XGS-10G (XGS-PON)',
      'Juniper Unified PON ONT-1GE (Bridge)',
      'Juniper SRX300 Client Edge Router',
      'Juniper SRX320 / SRX340 / SRX345 CPE',
      'Juniper NFX150 / NFX250 Branch CPE',
      'Juniper Mist AP45 / AP34 Wi-Fi 6E',
      'Juniper EX2300-C-12P Compact CPE',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'https://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Calix',
    brand: 'Calix',
    oltDialect: 'cisco-ios',
    defaultModel: 'GigaSpire BLAST u6.2 (Wi-Fi 6)',
    models: [
      'GigaSpire BLAST u6.2 (Wi-Fi 6)',
      'GigaSpire BLAST u6.1 (Wi-Fi 6)',
      'GigaSpire BLAST u4m (Mesh Satellite)',
      'GigaSpire GS4227E (XGS-PON Wi-Fi 6)',
      'GigaPoint 803G (1GE Bridge)',
      'GigaPoint 801Gv2 (1GE Bridge)',
      'GigaCenter 844G-1 / 844E-1',
      'GigaPro GP1100X (10G XGS-PON)',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'DASAN Zhone (DZS)',
    brand: 'DASAN Zhone (DZS)',
    oltDialect: 'cisco-ios',
    defaultModel: 'H660GM-A (AC1200 Dual-Band)',
    models: [
      'H660GM-A (AC1200 Dual-Band)',
      'H660GW (4GE + Voice + Wi-Fi)',
      'H665G (1GE Bridge)',
      'ZNID-GPON-2426A1 (Dual-Band)',
      'ZNID-GPON-2428A1',
      '5222XG (10G XGS-PON Bridge)',
      '5228XG (XGS-PON Wi-Fi 6)',
      'DZS AX1800 / AX3000 Mesh CPE',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Raisecom',
    brand: 'Raisecom',
    oltDialect: 'bdcom-olt',
    defaultModel: 'ISCOM HT803G-W (Dual-Band)',
    models: [
      'ISCOM HT803G-W (Dual-Band)',
      'ISCOM HT812G-W (Wi-Fi 6)',
      'ISCOM HT803G-U (1GE Bridge)',
      'ISCOM HT803G-1GE',
      'ISCOM HT803G-4GE-2V',
      'ISCOM HT803E (EPON)',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Tejas Networks',
    brand: 'Tejas Networks',
    oltDialect: 'vsol-olt',
    defaultModel: 'TJ2100N-14B (Dual-Band GPON)',
    models: [
      'TJ2100N-14B (Dual-Band GPON)',
      'TJ2100N-14C (Wi-Fi 6 AX1800)',
      'TJ2100N-14G (4GE + Voice)',
      'TJ2100N-11B (1GE Bridge)',
      'TJ2100N-10G (XGS-PON ONT)',
      'TJ2100N-MDU (8-Port MDU)',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Netlink / Optilink / Digisol',
    brand: 'Netlink / Optilink / Digisol',
    oltDialect: 'vsol-olt',
    defaultModel: 'Netlink HG323DAC (AC1200 Dual-Band)',
    models: [
      'Netlink HG323DAC (AC1200 Dual-Band)',
      'Netlink HG323AX15 (Wi-Fi 6 AX1500)',
      'Netlink HG323RGW (Single-Band)',
      'Netlink V2801SG (1GE XPON Bridge)',
      'Optilink OP-XONT 71210AC (AC1200)',
      'Optilink OP-XONT 71210AX (Wi-Fi 6)',
      'Optilink OP-XONT 71110N (Single-Band)',
      'Optilink OP-XONT 71000 (1GE Bridge)',
      'RicherLink RL821GWV-DGB (AC1200)',
      'RicherLink RL841GWV-AX (Wi-Fi 6)',
      'Digisol DG-GR6011 (AC1200 GPON)',
      'Digisol DG-GR1321 / DG-HR3400',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'Tenda / D-Link',
    brand: 'Tenda / D-Link',
    oltDialect: 'vsol-olt',
    defaultModel: 'Tenda HG9 (AC1200 GPON)',
    models: [
      'Tenda HG9 (AC1200 GPON)',
      'Tenda HG15 (AX1500 Wi-Fi 6 GPON)',
      'Tenda HG7 (Single-Band GPON)',
      'Tenda HG1 (1GE GPON Bridge)',
      'Tenda AC10 / AC8 (Client Router)',
      'Tenda TX2 Pro / TX12 Pro (Wi-Fi 6)',
      'D-Link DPN-FX3060V (AX3000 GPON)',
      'D-Link DPN-101G (1GE GPON Bridge)',
      'D-Link DIR-825 / DIR-842 (AC1200)',
      'D-Link R15 / M15 (AX1500 Eagle Pro)',
      'D-Link G403 / G416',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
  {
    id: 'ASUS / Mercusys / Ruijie',
    brand: 'ASUS / Mercusys / Ruijie',
    oltDialect: 'vsol-olt',
    defaultModel: 'ASUS RT-AX53U / RT-AX55 (AX1800)',
    models: [
      'ASUS RT-AX53U / RT-AX55 (AX1800)',
      'ASUS RT-AX58U / RT-AX3000',
      'ASUS RT-AC59U / RT-AC1200',
      'Mercusys MR30G (AC1200)',
      'Mercusys MR60X / MR70X / MR80X (Wi-Fi 6)',
      'Mercusys Halo H50G / H80X (Mesh)',
      'Ruijie Reyee RG-EW1200G Pro (AC1300)',
      'Ruijie Reyee RG-EW1800GX Pro (AX1800)',
      'Ruijie Reyee RG-EW3000GX Pro (AX3000)',
      'Ruijie Reyee RG-EG105G (Edge CPE)',
    ],
    defaultLanIp: '192.168.1.1',
    defaultWebUrl: 'http://192.168.1.1',
    defaultAdminUser: 'admin',
    defaultTr069Support: true,
  },
];

export type MultiBrandOltId =
  | 'huawei-olt'
  | 'cisco-olt'
  | 'juniper-olt'
  | 'zte-olt'
  | 'fiberhome-olt'
  | 'bdcom-olt'
  | 'vsol-olt'
  | 'cdata-olt'
  | 'syrotech-olt'
  | 'nokia-olt'
  | 'tplink-olt'
  | 'ubiquiti-olt'
  | 'calix-olt'
  | 'dasan-olt'
  | 'raisecom-olt'
  | 'tejas-olt'
  | 'mikrotik-cpe';

export interface MultiBrandOltProfile {
  id: MultiBrandOltId;
  brand: string;
  shortName: string;
  models: string;
  dialect: CliDialect;
  defaultFrame: number;
  saveCommand: string;
  fileExt: 'cfg' | 'rsc';
}

export const MULTI_BRAND_OLT_PROFILES: MultiBrandOltProfile[] = [
  {
    id: 'huawei-olt',
    brand: 'Huawei SmartAX',
    shortName: 'Huawei',
    models: 'MA5800-X2/X7/X15/X17 · EA5800 · MA5801 · MA5680T/5683T/5608T',
    dialect: 'huawei-olt',
    defaultFrame: 0,
    saveCommand: 'save',
    fileExt: 'cfg',
  },
  {
    id: 'cisco-olt',
    brand: 'Cisco Catalyst PON / ME 4600',
    shortName: 'Cisco',
    models: 'CGP-OLT-16T / 8T · ME 4620 / 4602 / 4601 · Tibit XGS-PON',
    dialect: 'cisco-ios',
    defaultFrame: 1,
    saveCommand: 'write memory',
    fileExt: 'cfg',
  },
  {
    id: 'juniper-olt',
    brand: 'Juniper Unified PON',
    shortName: 'Juniper',
    models: 'ACX7024 / ACX5448 / QFX5120 + Tibit XGS-PON · MX204/MX304',
    dialect: 'juniper-junos',
    defaultFrame: 0,
    saveCommand: 'commit and-quit',
    fileExt: 'cfg',
  },
  {
    id: 'zte-olt',
    brand: 'ZTE ZXA10',
    shortName: 'ZTE',
    models: 'C320 / C300 / C600 / C620 / C650',
    dialect: 'zte-olt',
    defaultFrame: 1,
    saveCommand: 'write',
    fileExt: 'cfg',
  },
  {
    id: 'fiberhome-olt',
    brand: 'FiberHome',
    shortName: 'FiberHome',
    models: 'AN5516-04 / AN5516-06 / AN6000-7 / 15',
    dialect: 'fiberhome-olt',
    defaultFrame: 0,
    saveCommand: 'save',
    fileExt: 'cfg',
  },
  {
    id: 'bdcom-olt',
    brand: 'BDCOM',
    shortName: 'BDCOM',
    models: 'GP3600-08B / 16B / P3310D EPON',
    dialect: 'bdcom-olt',
    defaultFrame: 0,
    saveCommand: 'write all',
    fileExt: 'cfg',
  },
  {
    id: 'vsol-olt',
    brand: 'V-SOL',
    shortName: 'V-SOL',
    models: 'V1600G1-B / V1600G2-B / V1600D4 / V3600G1',
    dialect: 'vsol-olt',
    defaultFrame: 0,
    saveCommand: 'write',
    fileExt: 'cfg',
  },
  {
    id: 'cdata-olt',
    brand: 'C-Data',
    shortName: 'C-Data',
    models: 'FD1608GS-R1 / FD1616GS-R1 / FD1708SN',
    dialect: 'vsol-olt',
    defaultFrame: 0,
    saveCommand: 'save',
    fileExt: 'cfg',
  },
  {
    id: 'syrotech-olt',
    brand: 'Syrotech',
    shortName: 'Syrotech',
    models: 'SY-GPON-4OLT / 8OLT / 16OLT / EPON',
    dialect: 'vsol-olt',
    defaultFrame: 0,
    saveCommand: 'write',
    fileExt: 'cfg',
  },
  {
    id: 'nokia-olt',
    brand: 'Nokia ISAM',
    shortName: 'Nokia',
    models: 'ISAM 7360 FX-8 / FX-16 / Lightspan DF-16GW',
    dialect: 'nokia-sros',
    defaultFrame: 1,
    saveCommand: 'admin save',
    fileExt: 'cfg',
  },
  {
    id: 'tplink-olt',
    brand: 'TP-Link DeltaStream',
    shortName: 'TP-Link',
    models: 'DS-P7001-08 / DS-P7001-04 GPON OLT',
    dialect: 'vsol-olt',
    defaultFrame: 0,
    saveCommand: 'copy running-config startup-config',
    fileExt: 'cfg',
  },
  {
    id: 'ubiquiti-olt',
    brand: 'Ubiquiti UFiber',
    shortName: 'Ubiquiti',
    models: 'UFiber OLT 4 / UFiber OLT 8',
    dialect: 'vsol-olt',
    defaultFrame: 0,
    saveCommand: 'commit && save',
    fileExt: 'cfg',
  },
  {
    id: 'calix-olt',
    brand: 'Calix AXOS',
    shortName: 'Calix',
    models: 'E7-2 / AXOS E9-2 GPON & XGS-PON',
    dialect: 'cisco-ios',
    defaultFrame: 1,
    saveCommand: 'commit',
    fileExt: 'cfg',
  },
  {
    id: 'dasan-olt',
    brand: 'DASAN Zhone (DZS)',
    shortName: 'DZS',
    models: 'V5824G / V5816G / MXK-F108 GPON',
    dialect: 'cisco-ios',
    defaultFrame: 0,
    saveCommand: 'write memory',
    fileExt: 'cfg',
  },
  {
    id: 'raisecom-olt',
    brand: 'Raisecom',
    shortName: 'Raisecom',
    models: 'ISCOM5508-GP / ISCOM6800 GPON',
    dialect: 'bdcom-olt',
    defaultFrame: 0,
    saveCommand: 'write startup-config',
    fileExt: 'cfg',
  },
  {
    id: 'tejas-olt',
    brand: 'Tejas Networks',
    shortName: 'Tejas',
    models: 'TJ1400-1 / TJ1400-7 GPON & XGS-PON',
    dialect: 'vsol-olt',
    defaultFrame: 1,
    saveCommand: 'write memory',
    fileExt: 'cfg',
  },
  {
    id: 'mikrotik-cpe',
    brand: 'MikroTik CPE',
    shortName: 'MikroTik',
    models: 'RouterOS v7 Client Router (Wi-Fi + PPPoE)',
    dialect: 'mikrotik-ros',
    defaultFrame: 0,
    saveCommand: '/system backup save name=cpe-cfg',
    fileExt: 'rsc',
  },
];

export function resolveDefaultOltBrandId(vendor: string, dialect: CliDialect): MultiBrandOltId {
  const v = vendor.toLowerCase();
  if (v.includes('huawei')) return 'huawei-olt';
  if (v.includes('cisco')) return 'cisco-olt';
  if (v.includes('juniper')) return 'juniper-olt';
  if (v.includes('zte')) return 'zte-olt';
  if (v.includes('fiberhome')) return 'fiberhome-olt';
  if (v.includes('bdcom')) return 'bdcom-olt';
  if (v.includes('c-data') || v.includes('cdata')) return 'cdata-olt';
  if (v.includes('syrotech')) return 'syrotech-olt';
  if (v.includes('nokia')) return 'nokia-olt';
  if (v.includes('tp-link') || v.includes('omada')) return 'tplink-olt';
  if (v.includes('ubiquiti')) return 'ubiquiti-olt';
  if (v.includes('calix')) return 'calix-olt';
  if (v.includes('dasan') || v.includes('dzs')) return 'dasan-olt';
  if (v.includes('raisecom')) return 'raisecom-olt';
  if (v.includes('tejas')) return 'tejas-olt';
  if (v.includes('v-sol') || v.includes('vsol')) return 'vsol-olt';
  if (v.includes('mikrotik')) return 'mikrotik-cpe';
  if (dialect === 'cisco-ios') return 'cisco-olt';
  if (dialect === 'juniper-junos') return 'juniper-olt';
  if (dialect === 'zte-olt') return 'zte-olt';
  if (dialect === 'fiberhome-olt') return 'fiberhome-olt';
  if (dialect === 'bdcom-olt') return 'bdcom-olt';
  if (dialect === 'nokia-sros') return 'nokia-olt';
  if (dialect === 'mikrotik-ros') return 'mikrotik-cpe';
  if (dialect === 'vsol-olt') return 'vsol-olt';
  return 'huawei-olt';
}

export const OLT_BRAND_CLI_OPTIONS: { dialect: CliDialect; label: string }[] = [
  { dialect: 'huawei-olt', label: 'Huawei SmartAX OLT (MA5800 / MA5683T)' },
  { dialect: 'zte-olt', label: 'ZTE ZXA10 OLT (C320 / C300 / C600)' },
  { dialect: 'fiberhome-olt', label: 'FiberHome OLT (AN5516 / AN6000)' },
  { dialect: 'bdcom-olt', label: 'BDCOM GPON/EPON (GP3600 / P3310)' },
  { dialect: 'vsol-olt', label: 'V-SOL / C-Data / Syrotech / TP-Link / Ubiquiti' },
  { dialect: 'nokia-sros', label: 'Nokia ISAM 7360 / Lightspan ONT' },
  { dialect: 'mikrotik-ros', label: 'MikroTik Client Router (RouterOS v7 Wi-Fi + PPPoE)' },
];

export function generateStrongWifiPassword(prefix = 'Opti'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let body = '';
  for (let i = 0; i < 8; i++) {
    body += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}#${body}`;
}

export function buildTr069CwmpParameters(params: {
  sn: string;
  serviceVlan: number;
  wifi: OntWifiConfig;
  clientRouter: OntClientRouterDetails;
}): string[] {
  const { sn, serviceVlan, wifi, clientRouter } = params;
  const lines: string[] = [
    `! === TR-069 / CWMP ACS Push (All Brands · SN: ${sn}) ===`,
    `! ACS Endpoint: ${clientRouter.tr069AcsUrl || 'http://acs.optiroute.local:7547/cwmp'}`,
  ];

  if (wifi.enabled24g && wifi.ssid24g.trim()) {
    lines.push(
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.Enable true`,
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.SSID "${wifi.ssid24g.trim()}"`,
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.PreSharedKey.1.KeyPassphrase "${wifi.password24g}"`,
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.Channel "${wifi.channel24g}"`,
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.BeaconType "${wifi.security24g === 'WPA2/WPA3-SAE' ? '11i-SAE' : '11i'}"`
    );
  }

  if (wifi.enabled5g && wifi.ssid5g.trim()) {
    lines.push(
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.5.Enable true`,
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.5.SSID "${wifi.ssid5g.trim()}"`,
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.5.PreSharedKey.1.KeyPassphrase "${wifi.password5g}"`,
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.5.Channel "${wifi.channel5g}"`,
      `cwmp set InternetGatewayDevice.LANDevice.1.WLANConfiguration.5.X_ChannelBandwidth "${wifi.bandwidth5g}"`
    );
  }

  if (clientRouter.wanMode === 'pppoe') {
    lines.push(
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1.Enable true`,
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1.Username "${clientRouter.pppoeUsername || 'user@isp'}"`,
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1.Password "${clientRouter.pppoePassword || '********'}"`,
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1.X_VLANID ${serviceVlan}`,
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1.NATEnabled ${clientRouter.natEnabled ? 'true' : 'false'}`
    );
  } else if (clientRouter.wanMode === 'dhcp') {
    lines.push(
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANIPConnection.1.AddressingType "DHCP"`,
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANIPConnection.1.X_VLANID ${serviceVlan}`,
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANIPConnection.1.NATEnabled ${clientRouter.natEnabled ? 'true' : 'false'}`
    );
  } else if (clientRouter.wanMode === 'static') {
    lines.push(
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANIPConnection.1.AddressingType "Static"`,
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANIPConnection.1.ExternalIPAddress "${clientRouter.staticIp || '100.64.10.20'}"`,
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANIPConnection.1.SubnetMask "${clientRouter.staticMask || '255.255.255.0'}"`,
      `cwmp set InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANIPConnection.1.DefaultGateway "${clientRouter.staticGateway || '100.64.10.1'}"`
    );
  }

  lines.push(
    `cwmp set InternetGatewayDevice.LANDevice.1.LANHostConfigManagement.IPInterface.1.IPInterfaceIPAddress "${clientRouter.lanGatewayIp}"`,
    `cwmp set InternetGatewayDevice.UserInterface.X_AdminUsername "${clientRouter.webAdminUser}"`,
    `cwmp set InternetGatewayDevice.UserInterface.X_AdminPassword "${clientRouter.webAdminPassword}"`,
    `cwmp set InternetGatewayDevice.UserInterface.RemoteAccess.Enable ${clientRouter.remoteMgmtEnabled ? 'true' : 'false'}`,
    `cwmp set InternetGatewayDevice.UserInterface.RemoteAccess.Port ${clientRouter.remoteMgmtPort}`
  );

  return lines;
}

export function buildOntWifiAndRouterPushCli(params: {
  dialect: CliDialect;
  frame: number;
  slot: number;
  port: number;
  ontId: number;
  sn: string;
  serviceVlan: number;
  wifi: OntWifiConfig;
  clientRouter: OntClientRouterDetails;
}): string[] {
  const { dialect, frame, slot, port, ontId, sn, serviceVlan, wifi, clientRouter } = params;
  const cmds: string[] = [];

  if (wifi.pushMethod === 'omci-cli' || wifi.pushMethod === 'both') {
    switch (dialect) {
      case 'huawei-olt': {
        cmds.push(
          `! === Huawei OMCI / TR-069 ONT Wi-Fi & Client Router Push ===`,
          `interface gpon ${frame}/${slot}`
        );
        if (clientRouter.wanMode === 'pppoe') {
          cmds.push(
            `ont ipconfig ${port} ${ontId} pppoe vlan ${serviceVlan} priority 0 user-account username "${clientRouter.pppoeUsername || 'user@isp'}" password "${clientRouter.pppoePassword || '********'}"`,
            `ont internet-config ${port} ${ontId} ip-index 0`,
            `ont wan-config ${port} ${ontId} ip-index 0 profile-id 1`
          );
        } else if (clientRouter.wanMode === 'dhcp') {
          cmds.push(
            `ont ipconfig ${port} ${ontId} dhcp vlan ${serviceVlan} priority 0`,
            `ont internet-config ${port} ${ontId} ip-index 0`
          );
        } else if (clientRouter.wanMode === 'static') {
          cmds.push(
            `ont ipconfig ${port} ${ontId} static ip-address ${clientRouter.staticIp || '100.64.10.20'} mask ${clientRouter.staticMask || '255.255.255.0'} gateway ${clientRouter.staticGateway || '100.64.10.1'} vlan ${serviceVlan}`
          );
        } else {
          cmds.push(`ont port native-vlan ${port} ${ontId} eth 1 vlan ${serviceVlan}`);
        }

        if (wifi.enabled24g && wifi.ssid24g.trim()) {
          cmds.push(
            `ont wlan ${port} ${ontId} ssid-index 1 band 2.4g enable ssid-name "${wifi.ssid24g.trim()}" auth-mode wpa2-psk encrypt-type aes key "${wifi.password24g}" channel ${wifi.channel24g.toLowerCase()}`
          );
        }
        if (wifi.enabled5g && wifi.ssid5g.trim()) {
          cmds.push(
            `ont wlan ${port} ${ontId} ssid-index 5 band 5g enable ssid-name "${wifi.ssid5g.trim()}" auth-mode wpa2-psk encrypt-type aes key "${wifi.password5g}" channel ${wifi.channel5g.toLowerCase()} bandwidth ${wifi.bandwidth5g}`
          );
        }
        cmds.push(
          `ont web-manage ${port} ${ontId} lan-ip ${clientRouter.lanGatewayIp} admin-user "${clientRouter.webAdminUser}" admin-password "${clientRouter.webAdminPassword}" wan-access ${clientRouter.remoteMgmtEnabled ? `enable port ${clientRouter.remoteMgmtPort}` : 'disable'}`,
          `quit`
        );
        break;
      }

      case 'zte-olt': {
        cmds.push(
          `! === ZTE ZXA10 pon-onu-mng Wi-Fi & Client Router Push ===`,
          `configure terminal`,
          `pon-onu-mng gpon-onu_${frame}/${slot}/${port}:${ontId}`
        );
        if (clientRouter.wanMode === 'pppoe') {
          cmds.push(
            `wan-ip 1 mode pppoe username "${clientRouter.pppoeUsername || 'user@isp'}" password "${clientRouter.pppoePassword || '********'}" vlan-profile VLAN_${serviceVlan} host 1`
          );
        } else if (clientRouter.wanMode === 'dhcp') {
          cmds.push(`wan-ip 1 mode dhcp vlan-profile VLAN_${serviceVlan} host 1`);
        } else if (clientRouter.wanMode === 'static') {
          cmds.push(
            `wan-ip 1 mode static ip ${clientRouter.staticIp || '100.64.10.20'} mask ${clientRouter.staticMask || '255.255.255.0'} gateway ${clientRouter.staticGateway || '100.64.10.1'} vlan-profile VLAN_${serviceVlan}`
          );
        } else {
          cmds.push(`vlan port eth_0/1 mode tag vlan ${serviceVlan}`);
        }
        if (wifi.enabled24g && wifi.ssid24g.trim()) {
          cmds.push(
            `wifi ssid 1 name "${wifi.ssid24g.trim()}" state enable band 2.4g channel ${wifi.channel24g.toLowerCase()}`,
            `wifi auth 1 mode wpa2-psk key "${wifi.password24g}"`
          );
        }
        if (wifi.enabled5g && wifi.ssid5g.trim()) {
          cmds.push(
            `wifi ssid 5 name "${wifi.ssid5g.trim()}" state enable band 5g channel ${wifi.channel5g.toLowerCase()}`,
            `wifi auth 5 mode wpa2-psk key "${wifi.password5g}"`
          );
        }
        cmds.push(
          `security-mgmt 1 state ${clientRouter.remoteMgmtEnabled ? 'enable' : 'disable'} mode forward protocol web port ${clientRouter.remoteMgmtPort}`,
          `dhcp-ip ethuni eth_0/1 gateway ${clientRouter.lanGatewayIp}`,
          `exit`
        );
        break;
      }

      case 'fiberhome-olt': {
        cmds.push(
          `! === FiberHome AN5516 / AN6000 Wi-Fi & Client Router Push ===`,
          `cd onu`
        );
        if (clientRouter.wanMode === 'pppoe') {
          cmds.push(
            `set onu_wan slot ${slot} pon ${port} onu ${ontId} index 1 mode pppoe vlan ${serviceVlan} user "${clientRouter.pppoeUsername || 'user@isp'}" pwd "${clientRouter.pppoePassword || '********'}" nat ${clientRouter.natEnabled ? 'enable' : 'disable'}`
          );
        } else if (clientRouter.wanMode === 'dhcp') {
          cmds.push(
            `set onu_wan slot ${slot} pon ${port} onu ${ontId} index 1 mode dhcp vlan ${serviceVlan} nat ${clientRouter.natEnabled ? 'enable' : 'disable'}`
          );
        }
        if (wifi.enabled24g && wifi.ssid24g.trim()) {
          cmds.push(
            `set onu_wifi slot ${slot} pon ${port} onu ${ontId} ssid_idx 1 band 2.4g enable ssid "${wifi.ssid24g.trim()}" encrypt wpa2psk key "${wifi.password24g}"`
          );
        }
        if (wifi.enabled5g && wifi.ssid5g.trim()) {
          cmds.push(
            `set onu_wifi slot ${slot} pon ${port} onu ${ontId} ssid_idx 5 band 5g enable ssid "${wifi.ssid5g.trim()}" encrypt wpa2psk key "${wifi.password5g}"`
          );
        }
        cmds.push(
          `set onu_web slot ${slot} pon ${port} onu ${ontId} lan_ip ${clientRouter.lanGatewayIp} admin_user "${clientRouter.webAdminUser}" admin_pwd "${clientRouter.webAdminPassword}" remote_http ${clientRouter.remoteMgmtEnabled ? 'enable' : 'disable'} port ${clientRouter.remoteMgmtPort}`
        );
        break;
      }

      case 'bdcom-olt': {
        cmds.push(
          `! === BDCOM GPON ONU Wi-Fi & Client Router Push ===`,
          `configure terminal`,
          `interface gpon ${frame}/${slot}:${ontId}`
        );
        if (clientRouter.wanMode === 'pppoe') {
          cmds.push(
            `gpon onu wan-connect 1 mode pppoe vlan ${serviceVlan} username "${clientRouter.pppoeUsername || 'user@isp'}" password "${clientRouter.pppoePassword || '********'}" nat ${clientRouter.natEnabled ? 'enable' : 'disable'}`
          );
        } else if (clientRouter.wanMode === 'dhcp') {
          cmds.push(`gpon onu wan-connect 1 mode dhcp vlan ${serviceVlan} nat enable`);
        }
        if (wifi.enabled24g && wifi.ssid24g.trim()) {
          cmds.push(
            `gpon onu wifi-ssid 1 band 2.4g ssid "${wifi.ssid24g.trim()}" wpa2-psk "${wifi.password24g}" enable`
          );
        }
        if (wifi.enabled5g && wifi.ssid5g.trim()) {
          cmds.push(
            `gpon onu wifi-ssid 5 band 5g ssid "${wifi.ssid5g.trim()}" wpa2-psk "${wifi.password5g}" enable`
          );
        }
        cmds.push(
          `gpon onu web-admin user "${clientRouter.webAdminUser}" password "${clientRouter.webAdminPassword}" lan-ip ${clientRouter.lanGatewayIp}`,
          `exit`
        );
        break;
      }

      case 'nokia-sros': {
        cmds.push(
          `! === Nokia ISAM / Lightspan ONT Wi-Fi & Client Router Push ===`,
          `configure equipment ont interface 1/1/${slot}/${port}/${ontId}`
        );
        if (clientRouter.wanMode === 'pppoe') {
          cmds.push(
            `configure bridge port 1/1/${slot}/${port}/${ontId}/14/1 vlan-id ${serviceVlan}`,
            `configure ont-rg-wan 1/1/${slot}/${port}/${ontId} pppoe username "${clientRouter.pppoeUsername || 'user@isp'}" password "${clientRouter.pppoePassword || '********'}"`
          );
        }
        if (wifi.enabled24g && wifi.ssid24g.trim()) {
          cmds.push(
            `configure ont-wifi 1/1/${slot}/${port}/${ontId} radio 2.4g ssid "${wifi.ssid24g.trim()}" passphrase "${wifi.password24g}" admin-state up`
          );
        }
        if (wifi.enabled5g && wifi.ssid5g.trim()) {
          cmds.push(
            `configure ont-wifi 1/1/${slot}/${port}/${ontId} radio 5g ssid "${wifi.ssid5g.trim()}" passphrase "${wifi.password5g}" width ${wifi.bandwidth5g} admin-state up`
          );
        }
        cmds.push(
          `configure ont-web-mgmt 1/1/${slot}/${port}/${ontId} lan-ip ${clientRouter.lanGatewayIp} user "${clientRouter.webAdminUser}" remote-http ${clientRouter.remoteMgmtEnabled ? 'enable' : 'disable'} port ${clientRouter.remoteMgmtPort}`
        );
        break;
      }

      case 'mikrotik-ros': {
        cmds.push(`# === MikroTik Client-Site Router (RouterOS v7 Wi-Fi 2.4G/5G + WAN) ===`);
        if (clientRouter.wanMode === 'pppoe') {
          cmds.push(
            `/interface vlan add name=wan-vlan${serviceVlan} vlan-id=${serviceVlan} interface=ether1`,
            `/interface pppoe-client add name=pppoe-isp interface=wan-vlan${serviceVlan} user="${clientRouter.pppoeUsername || 'user@isp'}" password="${clientRouter.pppoePassword || '********'}" add-default-route=yes use-peer-dns=yes disabled=no`
          );
        } else if (clientRouter.wanMode === 'dhcp') {
          cmds.push(
            `/interface vlan add name=wan-vlan${serviceVlan} vlan-id=${serviceVlan} interface=ether1`,
            `/ip dhcp-client add interface=wan-vlan${serviceVlan} disabled=no`
          );
        } else if (clientRouter.wanMode === 'static') {
          cmds.push(
            `/ip address add address=${clientRouter.staticIp || '100.64.10.20'}/24 interface=ether1`,
            `/ip route add dst-address=0.0.0.0/0 gateway=${clientRouter.staticGateway || '100.64.10.1'}`
          );
        }
        if (wifi.enabled24g && wifi.ssid24g.trim()) {
          cmds.push(
            `/interface wifi security add name=sec-24g authentication-types=wpa2-psk passphrase="${wifi.password24g}"`,
            `/interface wifi set wifi2 configuration.ssid="${wifi.ssid24g.trim()}" security=sec-24g disabled=no`
          );
        }
        if (wifi.enabled5g && wifi.ssid5g.trim()) {
          cmds.push(
            `/interface wifi security add name=sec-5g authentication-types=wpa2-psk passphrase="${wifi.password5g}"`,
            `/interface wifi set wifi1 configuration.ssid="${wifi.ssid5g.trim()}" security=sec-5g disabled=no`
          );
        }
        cmds.push(
          `/ip address set [find interface=bridge] address=${clientRouter.lanGatewayIp}/24`,
          `/user set [find name="${clientRouter.webAdminUser}"] password="${clientRouter.webAdminPassword}"`,
          `/ip service set www port=${clientRouter.remoteMgmtPort} disabled=${clientRouter.remoteMgmtEnabled ? 'no' : 'yes'}`
        );
        break;
      }

      default: {
        // V-SOL / C-Data / Syrotech / Genexis / TP-Link / Ubiquiti / Generic GPON OLT CLI
        cmds.push(
          `! === ${clientRouter.cpeBrand} / Multi-Brand GPON ONT Wi-Fi & Router Push ===`,
          `configure terminal`,
          `interface gpon ${frame}/${slot}`
        );
        if (clientRouter.wanMode === 'pppoe') {
          cmds.push(
            `ont wan ${port} ${ontId} index 1 mode pppoe vlan ${serviceVlan} user "${clientRouter.pppoeUsername || 'user@isp'}" password "${clientRouter.pppoePassword || '********'}" nat ${clientRouter.natEnabled ? 'enable' : 'disable'}`
          );
        } else if (clientRouter.wanMode === 'dhcp') {
          cmds.push(`ont wan ${port} ${ontId} index 1 mode dhcp vlan ${serviceVlan} nat enable`);
        } else if (clientRouter.wanMode === 'static') {
          cmds.push(
            `ont wan ${port} ${ontId} index 1 mode static ip ${clientRouter.staticIp || '100.64.10.20'} mask ${clientRouter.staticMask || '255.255.255.0'} gw ${clientRouter.staticGateway || '100.64.10.1'} vlan ${serviceVlan}`
          );
        }
        if (wifi.enabled24g && wifi.ssid24g.trim()) {
          cmds.push(
            `ont wifi ${port} ${ontId} band 2.4g ssid-index 1 enable ssid "${wifi.ssid24g.trim()}" security wpa2-psk key "${wifi.password24g}" channel ${wifi.channel24g.toLowerCase()}`
          );
        }
        if (wifi.enabled5g && wifi.ssid5g.trim()) {
          cmds.push(
            `ont wifi ${port} ${ontId} band 5g ssid-index 5 enable ssid "${wifi.ssid5g.trim()}" security wpa2-psk key "${wifi.password5g}" channel ${wifi.channel5g.toLowerCase()} width ${wifi.bandwidth5g}`
          );
        }
        cmds.push(
          `ont web-login ${port} ${ontId} lan-ip ${clientRouter.lanGatewayIp} admin "${clientRouter.webAdminUser}" password "${clientRouter.webAdminPassword}" remote-http ${clientRouter.remoteMgmtEnabled ? `enable port ${clientRouter.remoteMgmtPort}` : 'disable'}`,
          `exit`
        );
        break;
      }
    }
  }

  if (wifi.pushMethod === 'tr069-acs' || wifi.pushMethod === 'both') {
    cmds.push(...buildTr069CwmpParameters({ sn, serviceVlan, wifi, clientRouter }));
  }

  return cmds;
}

export function buildCustomerHandoverText(ont: OntRecord): string {
  const lines = [
    `=== OptiRoute Fiber Client Handover Card ===`,
    `Subscriber / Label : ${ont.description}`,
    `Customer Name      : ${ont.clientRouter?.customerName || '--'}`,
    `Phone / Account    : ${ont.clientRouter?.customerPhone || '--'}`,
    `Address            : ${ont.clientRouter?.installAddress || '--'}`,
    `PON Port / ONT ID  : ${ont.frame}/${ont.slot}/${ont.port} : ${ont.ontId}`,
    `ONT Serial (SN)    : ${ont.sn}`,
    `Service VLAN       : ${ont.serviceVlan ?? '--'} (GEM ${ont.gemPort})`,
    ``,
    `--- Wi-Fi 2.4 GHz & 5 GHz Details ---`,
    `2.4 GHz SSID       : ${ont.wifi?.enabled24g ? ont.wifi.ssid24g : 'Disabled'}`,
    `2.4 GHz Password   : ${ont.wifi?.enabled24g ? ont.wifi.password24g : '--'}`,
    `5 GHz SSID         : ${ont.wifi?.enabled5g ? ont.wifi.ssid5g : 'Disabled'}`,
    `5 GHz Password     : ${ont.wifi?.enabled5g ? ont.wifi.password5g : '--'}`,
    ``,
    `--- Client-Site Router Login & WAN ---`,
    `Router Brand/Model : ${ont.clientRouter?.cpeBrand || '--'} ${ont.clientRouter?.cpeModel || ont.model}`,
    `Router Web URL     : ${ont.clientRouter?.webLoginUrl || 'http://192.168.1.1'}`,
    `Router Web User    : ${ont.clientRouter?.webAdminUser || 'admin'}`,
    `Router Web Pass    : ${ont.clientRouter?.webAdminPassword || '--'}`,
    `WAN Mode           : ${(ont.clientRouter?.wanMode || 'bridge').toUpperCase()}`,
    ...(ont.clientRouter?.wanMode === 'pppoe'
      ? [
          `PPPoE Username     : ${ont.clientRouter.pppoeUsername || '--'}`,
          `PPPoE Password     : ${ont.clientRouter.pppoePassword || '--'}`,
        ]
      : []),
    `Remote Mgmt        : ${
      ont.clientRouter?.remoteMgmtEnabled
        ? `Enabled (Port ${ont.clientRouter.remoteMgmtPort})`
        : 'LAN Only'
    }`,
    `TR-069 ACS URL     : ${ont.clientRouter?.tr069AcsUrl || '--'}`,
  ];
  return lines.join('\n');
}

export interface MultiBrandOltProvisionInput {
  oltBrandId: MultiBrandOltId;
  frame: number;
  slot: number;
  port: number;
  ontId: number;
  sn: string;
  model: string;
  description: string;
  lineProfileId: number;
  srvProfileId: number;
  createServicePort: boolean;
  servicePortIdx: number;
  serviceVlan: number;
  gemPort: number;
  includeWifiAndRouter: boolean;
  wifi: OntWifiConfig;
  clientRouter: OntClientRouterDetails;
}

export function buildMultiBrandOltRegistrationCli(
  input: MultiBrandOltProvisionInput
): string[] {
  const {
    oltBrandId,
    frame,
    slot,
    port,
    ontId,
    sn,
    model,
    description,
    lineProfileId,
    srvProfileId,
    createServicePort,
    servicePortIdx,
    serviceVlan,
    gemPort,
  } = input;
  const cleanSn = sn.trim().toUpperCase();
  const safeDesc = description.trim() || `ONT-${ontId}`;
  const cleanModel = model.trim() || 'ONT';

  switch (oltBrandId) {
    case 'huawei-olt':
      return [
        `! === Huawei SmartAX OLT Registration & Service-Port ===`,
        `enable`,
        `config`,
        `interface gpon ${frame}/${slot}`,
        `ont add ${port} ${ontId} sn-auth "${cleanSn}" omci ont-lineprofile-id ${lineProfileId} ont-srvprofile-id ${srvProfileId} desc "${safeDesc}"`,
        `quit`,
        ...(createServicePort
          ? [
              `service-port ${servicePortIdx} vlan ${serviceVlan} gpon ${frame}/${slot}/${port} ont ${ontId} gemport ${gemPort} multi-service user-vlan ${serviceVlan} tag-transform translate`,
            ]
          : []),
      ];

    case 'zte-olt':
      return [
        `! === ZTE ZXA10 OLT Registration & Service-Port ===`,
        `configure terminal`,
        `interface gpon-olt_${frame}/${slot}/${port}`,
        `onu ${ontId} type ${cleanModel} sn ${cleanSn}`,
        `exit`,
        `interface gpon-onu_${frame}/${slot}/${port}:${ontId}`,
        `name "${safeDesc}"`,
        `tcont 1 profile TCONT_1G_MAX`,
        `gemport ${gemPort} tcont 1`,
        ...(createServicePort
          ? [`service-port ${gemPort} vport ${gemPort} user-vlan ${serviceVlan} vlan ${serviceVlan}`]
          : []),
        `exit`,
      ];

    case 'fiberhome-olt':
      return [
        `! === FiberHome AN5516 / AN6000 OLT Registration ===`,
        `cd onu`,
        `set whitelist phy_addr add ${cleanSn} slot ${slot} pon ${port} onu ${ontId} type ${cleanModel}`,
        `set onu_desc slot ${slot} pon ${port} onu ${ontId} desc "${safeDesc}"`,
        ...(createServicePort
          ? [`set onu_vlan slot ${slot} pon ${port} onu ${ontId} port 1 mode tag vlan ${serviceVlan}`]
          : []),
      ];

    case 'bdcom-olt':
      return [
        `! === BDCOM GP3600 / P3310 OLT Registration ===`,
        `enable`,
        `configure terminal`,
        `interface gpon ${frame}/${slot}`,
        `gpon bind-onu sn ${cleanSn} ${ontId}`,
        `exit`,
        `interface gpon ${frame}/${slot}:${ontId}`,
        `description "${safeDesc}"`,
        ...(createServicePort
          ? [`gpon onu uni 1 vlan-mode tag pvid ${serviceVlan}`]
          : []),
        `exit`,
      ];

    case 'vsol-olt':
      return [
        `! === V-SOL V1600G / V3600G OLT Registration ===`,
        `enable`,
        `configure terminal`,
        `interface gpon ${frame}/${slot}`,
        `ont add ${port} ${ontId} sn-auth "${cleanSn}" ont-lineprofile-id ${lineProfileId} ont-srvprofile-id ${srvProfileId} desc "${safeDesc}"`,
        ...(createServicePort
          ? [`ont port native-vlan ${port} ${ontId} eth 1 vlan ${serviceVlan}`]
          : []),
        `exit`,
      ];

    case 'cdata-olt':
      return [
        `! === C-Data FD1608 / FD1616 / FD1708 OLT Registration ===`,
        `enable`,
        `config`,
        `interface gpon ${frame}/${slot}`,
        `ont add ${port} ${ontId} sn-auth ${cleanSn} ont-lineprofile-id ${lineProfileId} ont-srvprofile-id ${srvProfileId}`,
        `ont description ${port} ${ontId} "${safeDesc}"`,
        `exit`,
        ...(createServicePort
          ? [
              `service-port ${servicePortIdx} vlan ${serviceVlan} gpon ${frame}/${slot} port ${port} ont ${ontId} gemport ${gemPort} multi-service user-vlan ${serviceVlan} tag-action transparent`,
            ]
          : []),
      ];

    case 'syrotech-olt':
      return [
        `! === Syrotech SY-GPON / SY-EPON OLT Registration ===`,
        `enable`,
        `configure terminal`,
        `interface gpon ${frame}/${slot}`,
        `onu add ${port} ${ontId} sn ${cleanSn} line-profile ${lineProfileId} srv-profile ${srvProfileId} desc "${safeDesc}"`,
        ...(createServicePort
          ? [
              `onu port-vlan ${port} ${ontId} eth 1 mode tag vlan ${serviceVlan}`,
              `service-port ${servicePortIdx} vlan ${serviceVlan} gpon ${frame}/${slot}/${port} onu ${ontId} gemport ${gemPort} user-vlan ${serviceVlan}`,
            ]
          : []),
        `exit`,
      ];

    case 'nokia-olt':
      return [
        `! === Nokia ISAM 7360 / Lightspan OLT Registration ===`,
        `configure equipment ont interface 1/1/${slot}/${port}/${ontId} sw-ver-pland auto desc1 "${safeDesc}" sernum ${cleanSn.slice(0, 4)}:${cleanSn.slice(4)}`,
        `configure equipment ont interface 1/1/${slot}/${port}/${ontId} admin-state up`,
        `configure equipment ont slot 1/1/${slot}/${port}/${ontId}/1 planned-card-type ethernet plndnumdataports 4 admin-state up`,
        ...(createServicePort
          ? [
              `configure bridge port 1/1/${slot}/${port}/${ontId}/1/1 max-unicast-mac 16`,
              `configure bridge port 1/1/${slot}/${port}/${ontId}/1/1 vlan-id ${serviceVlan} tag single-tagged`,
            ]
          : []),
      ];

    case 'tplink-olt':
      return [
        `! === TP-Link DeltaStream DS-P7001 OLT Registration ===`,
        `enable`,
        `configure`,
        `interface gpon ${frame}/${slot}`,
        `ont add ${port} ${ontId} sn-auth ${cleanSn} ont-lineprofile-id ${lineProfileId} ont-srvprofile-id ${srvProfileId} desc "${safeDesc}"`,
        `exit`,
        ...(createServicePort
          ? [
              `service-port ${servicePortIdx} vlan ${serviceVlan} gpon ${frame}/${slot}/${port} ont ${ontId} gemport ${gemPort} multi-service user-vlan ${serviceVlan} tag-action translate`,
            ]
          : []),
      ];

    case 'ubiquiti-olt':
      return [
        `# === Ubiquiti UFiber OLT 4 / 8 Registration ===`,
        `configure`,
        `set interfaces pon pon${port} onu ${cleanSn} name "${safeDesc}"`,
        `set interfaces pon pon${port} onu ${cleanSn} profile default-gpon`,
        ...(createServicePort
          ? [
              `set interfaces pon pon${port} onu ${cleanSn} mode router`,
              `set interfaces pon pon${port} onu ${cleanSn} vlan ${serviceVlan}`,
            ]
          : []),
        `commit`,
      ];

    case 'calix-olt':
      return [
        `! === Calix E7-2 / AXOS E9-2 OLT Provisioning ===`,
        `configure`,
        `ont ${ontId} profile "${cleanModel}" serial-number ${cleanSn} description "${safeDesc}"`,
        `ont-port ${ontId}/g1 admin-state enabled`,
        ...(createServicePort
          ? [
              `interface ethernet ${frame}/${slot}/gp${port} ont-service ${ontId} vlan ${serviceVlan} bw-profile LINE_${lineProfileId}`,
            ]
          : []),
        `commit`,
      ];

    case 'dasan-olt':
      return [
        `! === DASAN Zhone (DZS) V5824G / MXK-F OLT Registration ===`,
        `enable`,
        `configure terminal`,
        `gpon`,
        `gpon-olt ${slot}/${port}`,
        `onu add ${ontId} ${cleanSn}`,
        `onu description ${ontId} "${safeDesc}"`,
        `onu-profile ${ontId} LINE_${lineProfileId}`,
        ...(createServicePort
          ? [`onu vlan ${ontId} uni eth 1 tag ${serviceVlan}`]
          : []),
        `exit`,
        `exit`,
      ];

    case 'raisecom-olt':
      return [
        `! === Raisecom ISCOM5508-GP / ISCOM6800 OLT Registration ===`,
        `enable`,
        `config`,
        `interface gpon-olt ${slot}/${port}`,
        `create gpon-onu ${ontId} sn ${cleanSn} line-profile-id ${lineProfileId} service-profile-id ${srvProfileId}`,
        `exit`,
        `interface gpon-onu ${slot}/${port}/${ontId}`,
        `description "${safeDesc}"`,
        ...(createServicePort
          ? [`switchport trunk allowed vlan add ${serviceVlan}`]
          : []),
        `exit`,
      ];

    case 'tejas-olt':
      return [
        `! === Tejas Networks TJ1400 GPON OLT Registration ===`,
        `configure terminal`,
        `interface gpon ${frame}/${slot}/${port}`,
        `ont-add ${ontId} serial-no ${cleanSn} description "${safeDesc}" upstream-bw-profile ${lineProfileId}`,
        ...(createServicePort
          ? [
              `ont-service ${ontId} gem-port ${gemPort} vlan ${serviceVlan} tag-mode translate`,
            ]
          : []),
        `exit`,
      ];

    case 'cisco-olt':
      return [
        `! === Cisco Catalyst PON / ME 4600 GPON OLT Registration ===`,
        `enable`,
        `configure terminal`,
        `interface gpon ${frame}/${slot}/${port}`,
        `onu ${ontId} serial-number ${cleanSn} profile LINE_${lineProfileId}`,
        `onu ${ontId} description "${safeDesc}"`,
        ...(createServicePort
          ? [
              `onu ${ontId} service-port ${servicePortIdx} vlan ${serviceVlan} gemport ${gemPort} tag-action translate`,
            ]
          : []),
        `exit`,
      ];

    case 'juniper-olt':
      return [
        `# === Juniper Unified PON (ACX / QFX / Tibit XGS-PON) OLT Registration ===`,
        `configure`,
        `set interfaces pon-${frame}/${slot}/${port} onu ${ontId} serial-number ${cleanSn}`,
        `set interfaces pon-${frame}/${slot}/${port} onu ${ontId} description "${safeDesc}"`,
        `set interfaces pon-${frame}/${slot}/${port} onu ${ontId} line-profile LINE_${lineProfileId}`,
        ...(createServicePort
          ? [
              `set interfaces pon-${frame}/${slot}/${port} unit ${ontId} vlan-id ${serviceVlan}`,
              `set vlans VLAN_${serviceVlan} vlan-id ${serviceVlan}`,
            ]
          : []),
      ];

    case 'mikrotik-cpe':
      return [
        `# === MikroTik Optical / Client-Site Router Identity & Uplink VLAN ===`,
        `/system identity set name="${safeDesc.replace(/[^A-Za-z0-9_-]/g, '-')}"`,
        ...(createServicePort
          ? [
              `/interface vlan add name=isp-vlan${serviceVlan} vlan-id=${serviceVlan} interface=sfp-sfpplus1 comment="SN:${cleanSn}"`,
            ]
          : []),
      ];
  }
}

export function buildMultiBrandOltFullPushCli(
  input: MultiBrandOltProvisionInput
): string[] {
  const profile =
    MULTI_BRAND_OLT_PROFILES.find((p) => p.id === input.oltBrandId) ??
    MULTI_BRAND_OLT_PROFILES[0];

  const registerLines = buildMultiBrandOltRegistrationCli(input);
  const pushLines = input.includeWifiAndRouter
    ? buildOntWifiAndRouterPushCli({
        dialect: profile.dialect,
        frame: input.frame,
        slot: input.slot,
        port: input.port,
        ontId: input.ontId,
        sn: input.sn.trim().toUpperCase(),
        serviceVlan: input.serviceVlan,
        wifi: input.wifi,
        clientRouter: input.clientRouter,
      })
    : [];

  return [
    ...registerLines,
    ...pushLines,
    profile.fileExt === 'rsc'
      ? `# Save configuration: ${profile.saveCommand}`
      : `! Save OLT configuration: ${profile.saveCommand}`,
    profile.saveCommand,
  ];
}

export function buildAllOltBrandsBundle(
  baseInput: Omit<MultiBrandOltProvisionInput, 'oltBrandId' | 'frame'>
): string {
  const header = [
    '========================================================================',
    `OPTIROUTE CONSOLE — ALL ${MULTI_BRAND_OLT_PROFILES.length} MULTI-BRAND OLT + TR-069 PROVISIONING BUNDLE`,
    `ONT SN: ${baseInput.sn.trim().toUpperCase()} | Subscriber: ${baseInput.description}`,
    `2.4G SSID: ${baseInput.wifi.enabled24g ? baseInput.wifi.ssid24g : 'Disabled'} | 5G SSID: ${baseInput.wifi.enabled5g ? baseInput.wifi.ssid5g : 'Disabled'}`,
    `Client Router: ${baseInput.clientRouter.cpeBrand} ${baseInput.clientRouter.cpeModel} (${baseInput.clientRouter.wanMode.toUpperCase()})`,
    '========================================================================',
    '',
  ];

  const blocks = MULTI_BRAND_OLT_PROFILES.map((profile, idx) => {
    const cli = buildMultiBrandOltFullPushCli({
      ...baseInput,
      oltBrandId: profile.id,
      frame: profile.defaultFrame,
    });
    return [
      `[${String(idx + 1).padStart(2, '0')}/${MULTI_BRAND_OLT_PROFILES.length}] ${profile.brand.toUpperCase()} (${profile.models})`,
      '------------------------------------------------------------------------',
      ...cli,
      '',
    ].join('\n');
  });

  return [...header, ...blocks].join('\n');
}

