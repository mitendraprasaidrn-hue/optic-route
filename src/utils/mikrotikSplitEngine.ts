import { MikroTikNasNode, MikroTikNatNode } from '../types/network';

export const DEFAULT_MIKROTIK_NAT_NODES: MikroTikNatNode[] = [
  {
    id: 'mt-nat-edge-01',
    name: 'MT-NAT-EDGE-01',
    wanInterface: 'sfp28-1',
    wanGateway: '203.0.113.1',
    publicPoolCidr: '203.0.113.16/28',
    transitInterface: 'sfp28-2',
    transitLocalIp: '172.16.100.1/30',
    natEngine: 'deterministic-cgnat',
    portsPerSubscriber: 1024,
    syslogServerIp: '10.10.0.60',
    syslogEnabled: true,
    conntrackMaxEntries: 1048576,
    routingMode: 'ospf',
    enabled: true,
  },
  {
    id: 'mt-nat-corp-02',
    name: 'MT-NAT-CORP-02',
    wanInterface: 'sfp-sfpplus1',
    wanGateway: '198.51.100.1',
    publicPoolCidr: '198.51.100.32/27',
    transitInterface: 'sfp-sfpplus2',
    transitLocalIp: '172.16.200.1/30',
    natEngine: 'multi-wan-pcc',
    secondaryWanInterface: 'sfp-sfpplus3',
    secondaryWanGateway: '192.0.2.1',
    portsPerSubscriber: 2048,
    syslogServerIp: '10.10.0.60',
    syslogEnabled: false,
    conntrackMaxEntries: 524288,
    routingMode: 'static',
    enabled: true,
  },
];

export const DEFAULT_MIKROTIK_NAS_NODES: MikroTikNasNode[] = [
  {
    id: 'mt-nas-north-01',
    name: 'MT-NAS-NORTH-01',
    nasIdentifier: 'NAS-NORTH-PPPOE-01',
    loopbackIp: '10.255.0.11',
    serviceMode: 'pppoe',
    accessInterface: 'sfp-sfpplus1',
    subscriberVlan: 100,
    subscriberPoolName: 'POOL_NAS1_NORTH',
    subscriberPoolCidr: '100.64.10.0/22',
    subscriberGateway: '100.64.10.1',
    dnsPrimary: '8.8.8.8',
    dnsSecondary: '1.1.1.1',
    radiusServerIp: '10.10.0.50',
    radiusAuthPort: 1812,
    radiusAcctPort: 1813,
    coaPort: 3799,
    transitInterface: 'sfp-sfpplus2',
    transitLocalIp: '172.16.100.2/30',
    transitPeerIp: '172.16.100.1',
    routingMode: 'ospf',
    targetNatId: 'mt-nat-edge-01',
    defaultRateLimit: '100M/100M',
    enabled: true,
  },
  {
    id: 'mt-nas-south-02',
    name: 'MT-NAS-SOUTH-02',
    nasIdentifier: 'NAS-SOUTH-IPOE-02',
    loopbackIp: '10.255.0.12',
    serviceMode: 'ipoe-dhcp',
    accessInterface: 'sfp-sfpplus1',
    subscriberVlan: 200,
    subscriberPoolName: 'POOL_NAS2_SOUTH',
    subscriberPoolCidr: '100.64.20.0/22',
    subscriberGateway: '100.64.20.1',
    dnsPrimary: '1.1.1.1',
    dnsSecondary: '9.9.9.9',
    radiusServerIp: '10.10.0.50',
    radiusAuthPort: 1812,
    radiusAcctPort: 1813,
    coaPort: 3799,
    transitInterface: 'sfp-sfpplus2',
    transitLocalIp: '172.16.101.2/30',
    transitPeerIp: '172.16.101.1',
    routingMode: 'ospf',
    targetNatId: 'mt-nat-edge-01',
    defaultRateLimit: '200M/200M',
    enabled: true,
  },
  {
    id: 'mt-nas-corp-03',
    name: 'MT-NAS-CORP-03',
    nasIdentifier: 'NAS-CORP-HOTSPOT-03',
    loopbackIp: '10.255.0.13',
    serviceMode: 'hotspot',
    accessInterface: 'sfp-sfpplus1',
    subscriberVlan: 300,
    subscriberPoolName: 'POOL_NAS3_CORP',
    subscriberPoolCidr: '100.64.30.0/24',
    subscriberGateway: '100.64.30.1',
    dnsPrimary: '8.8.8.8',
    dnsSecondary: '1.1.1.1',
    radiusServerIp: '10.10.0.50',
    radiusAuthPort: 1812,
    radiusAcctPort: 1813,
    coaPort: 3799,
    transitInterface: 'sfp-sfpplus2',
    transitLocalIp: '172.16.200.2/30',
    transitPeerIp: '172.16.200.1',
    routingMode: 'static',
    targetNatId: 'mt-nat-corp-02',
    defaultRateLimit: '300M/300M',
    enabled: true,
  },
];

function stripCidr(ipOrCidr: string): string {
  return ipOrCidr.split('/')[0].trim();
}

function cidrToRange(cidr: string): { start: string; end: string } {
  const base = stripCidr(cidr) || '100.64.10.0';
  const parts = base.split('.');
  if (parts.length !== 4) {
    return { start: '100.64.10.2', end: '100.64.10.254' };
  }
  const mask = Number(cidr.split('/')[1] || 24);
  const thirdOctet = Number(parts[2]) || 0;
  const extraBlock = mask <= 22 ? 3 : mask === 23 ? 1 : 0;
  return {
    start: `${parts[0]}.${parts[1]}.${thirdOctet}.2`,
    end: `${parts[0]}.${parts[1]}.${Math.min(255, thirdOctet + extraBlock)}.254`,
  };
}

function incrementLastOctet(ip: string, delta: number): string {
  const parts = stripCidr(ip).split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return ip;
  const next = Math.min(254, Math.max(1, parts[3] + delta));
  return `${parts[0]}.${parts[1]}.${parts[2]}.${next}`;
}

export function buildMikroTikNasScript(
  nas: MikroTikNasNode,
  linkedNat: MikroTikNatNode | undefined
): string[] {
  const safeName = nas.name.replace(/[^A-Za-z0-9_-]/g, '-');
  const safePool = nas.subscriberPoolName.replace(/[^A-Za-z0-9_-]/g, '_');
  const range = cidrToRange(nas.subscriberPoolCidr);
  const vlanIfName = `vlan${nas.subscriberVlan}-sub`;

  const lines: string[] = [
    `# ====================================================================`,
    `# MikroTik Dedicated NAS Router Script — ${safeName}`,
    `# Role: Subscriber Termination ONLY (NO NAT on this NAS router)`,
    `# Assigned Separate NAT Router: ${linkedNat ? `${linkedNat.name} (${nas.transitPeerIp})` : nas.transitPeerIp}`,
    `# ====================================================================`,
    `/system identity set name="${safeName}"`,
    ``,
    `# 1. Loopback interface for stable RADIUS NAS-IP & Routing Router-ID`,
    `/interface bridge add name=lo-nas protocol-mode=none comment="NAS Loopback"`,
    `/ip address add address=${stripCidr(nas.loopbackIp)}/32 interface=lo-nas`,
    ``,
    `# 2. Transit Uplink Interface facing separate MikroTik NAT Router`,
    `/ip address add address=${nas.transitLocalIp} interface=${nas.transitInterface} comment="Transit-to-${linkedNat?.name ?? 'NAT-Router'}"`,
    ``,
    `# 3. Subscriber VLAN & IP Pool (${nas.subscriberPoolCidr})`,
    `/interface vlan add name=${vlanIfName} vlan-id=${nas.subscriberVlan} interface=${nas.accessInterface} comment="Subscriber-Access"`,
    `/ip pool add name=${safePool} ranges=${range.start}-${range.end}`,
    ``,
    `# 4. RADIUS AAA & CoA / Disconnect Configuration`,
    `/radius add service=${nas.serviceMode === 'pppoe' ? 'ppp' : nas.serviceMode === 'hotspot' ? 'hotspot' : 'dhcp'} address=${nas.radiusServerIp} authentication-port=${nas.radiusAuthPort} accounting-port=${nas.radiusAcctPort} src-address=${stripCidr(nas.loopbackIp)} secret="<YOUR_RADIUS_SECRET>" timeout=3s comment="NAS-ID:${nas.nasIdentifier}"`,
    `/radius incoming set accept=yes port=${nas.coaPort}`,
  ];

  lines.push('');

  if (nas.serviceMode === 'pppoe') {
    lines.push(
      `# 5. PPPoE BNG / NAS Server (RADIUS Authenticated)`,
      `/ppp aaa set use-radius=yes accounting=yes interim-update=5m`,
      `/ppp profile add name=PROF_${safeName} local-address=${nas.subscriberGateway} remote-address=${safePool} dns-server=${nas.dnsPrimary},${nas.dnsSecondary} rate-limit=${nas.defaultRateLimit} only-one=yes change-tcp-mss=yes`,
      `/interface pppoe-server server add service-name="${nas.nasIdentifier}" interface=${vlanIfName} default-profile=PROF_${safeName} authentication=pap,chap,mschap2 one-session-per-host=yes disabled=${nas.enabled ? 'no' : 'yes'}`
    );
  } else if (nas.serviceMode === 'ipoe-dhcp') {
    lines.push(
      `# 5. IPoE / DHCP Subscriber Server (RADIUS Authenticated)`,
      `/ip address add address=${nas.subscriberGateway}/24 interface=${vlanIfName} comment="IPoE-Gateway"`,
      `/ip dhcp-server network add address=${nas.subscriberPoolCidr} gateway=${nas.subscriberGateway} dns-server=${nas.dnsPrimary},${nas.dnsSecondary}`,
      `/ip dhcp-server add name=DHCP_${safeName} interface=${vlanIfName} address-pool=${safePool} lease-time=1h use-radius=yes disabled=${nas.enabled ? 'no' : 'yes'}`
    );
  } else {
    lines.push(
      `# 5. Hotspot Subscriber Gateway (RADIUS Authenticated)`,
      `/ip address add address=${nas.subscriberGateway}/24 interface=${vlanIfName} comment="Hotspot-Gateway"`,
      `/ip hotspot profile add name=HS_PROF_${safeName} hotspot-address=${nas.subscriberGateway} dns-name="login.isp.local" use-radius=yes radius-interim-update=5m`,
      `/ip hotspot user profile add name=HS_USER_${safeName} rate-limit=${nas.defaultRateLimit} address-pool=${safePool}`,
      `/ip hotspot add name=HS_${safeName} interface=${vlanIfName} address-pool=${safePool} profile=HS_PROF_${safeName} disabled=${nas.enabled ? 'no' : 'yes'}`
    );
  }

  lines.push('');
  lines.push(`# 6. Routing to Separate NAT Router (${nas.routingMode.toUpperCase()})`);
  if (nas.routingMode === 'static') {
    lines.push(
      `/ip route add dst-address=0.0.0.0/0 gateway=${stripCidr(nas.transitPeerIp)} comment="Default-Route-to-${linkedNat?.name ?? 'NAT-Router'}"`
    );
  } else if (nas.routingMode === 'ospf') {
    lines.push(
      `/routing ospf instance add name=ospf-nas version=2 router-id=${stripCidr(nas.loopbackIp)} redistribute=connected`,
      `/routing ospf area add name=backbone area-id=0.0.0.0 instance=ospf-nas`,
      `/routing ospf interface-template add area=backbone interfaces=${nas.transitInterface} type=ptp comment="To-NAT-Router"`,
      `/routing ospf interface-template add area=backbone interfaces=lo-nas passive`
    );
  } else {
    lines.push(
      `/routing bgp template set default as=65101 router-id=${stripCidr(nas.loopbackIp)}`,
      `/routing bgp connection add name=bgp-to-nat local.role=ebgp remote.address=${stripCidr(nas.transitPeerIp)} remote.as=65100 output.redistribute=connected`
    );
  }

  lines.push(
    ``,
    `# 7. Ensure NO NAT runs on this NAS Router (Offloaded to ${linkedNat?.name ?? 'Separate NAT Box'})`,
    `/ip firewall nat remove [find comment~"OFFLOAD_CLEANUP"]`,
    `/ip route add dst-address=${nas.subscriberPoolCidr} type=blackhole distance=250 comment="Summarize-Subscriber-Pool"`
  );

  return lines;
}

export function buildMikroTikNatScript(
  nat: MikroTikNatNode,
  assignedNasList: MikroTikNasNode[]
): string[] {
  const safeName = nat.name.replace(/[^A-Za-z0-9_-]/g, '-');
  const publicBase = stripCidr(nat.publicPoolCidr) || '203.0.113.16';
  const ports = nat.portsPerSubscriber || 1024;
  const activeNasList = assignedNasList.filter((n) => n.enabled);

  const lines: string[] = [
    `# ====================================================================`,
    `# MikroTik Dedicated NAT / CGNAT Router Script — ${safeName}`,
    `# Engine: ${nat.natEngine.toUpperCase()} | Public Pool: ${nat.publicPoolCidr}`,
    `# Serving ${activeNasList.length} Separate NAS Router(s): ${activeNasList.map((n) => n.name).join(', ') || 'None assigned yet'}`,
    `# ====================================================================`,
    `/system identity set name="${safeName}"`,
    ``,
    `# 1. Connection Tracking & High-Throughput NAT Tuning`,
    `/ip firewall connection tracking set enabled=yes max-entries=${nat.conntrackMaxEntries} tcp-established-timeout=1h udp-timeout=30s`,
    ``,
    `# 2. WAN Uplink & Public Pool Loop-Prevention Blackhole`,
    `/ip route add dst-address=0.0.0.0/0 gateway=${stripCidr(nat.wanGateway)} comment="Primary-ISP-WAN"`,
    `/ip route add dst-address=${nat.publicPoolCidr} type=blackhole comment="Prevent-Public-Pool-Routing-Loop"`,
  ];

  if (nat.natEngine === 'multi-wan-pcc' && nat.secondaryWanInterface && nat.secondaryWanGateway) {
    lines.push(
      `/routing table add name=to_WAN1 fib`,
      `/routing table add name=to_WAN2 fib`,
      `/ip route add dst-address=0.0.0.0/0 gateway=${stripCidr(nat.wanGateway)} routing-table=to_WAN1 check-gateway=ping`,
      `/ip route add dst-address=0.0.0.0/0 gateway=${stripCidr(nat.secondaryWanGateway)} routing-table=to_WAN2 check-gateway=ping`
    );
  }

  lines.push(
    ``,
    `# 3. Transit Interface(s) & Return Routes back to Separate NAS Routers`,
    `/ip address add address=${nat.transitLocalIp} interface=${nat.transitInterface} comment="Primary-NAS-Transit"`
  );

  if (nat.routingMode === 'ospf') {
    lines.push(
      `/routing ospf instance add name=ospf-nat version=2 router-id=${stripCidr(nat.transitLocalIp)} originate-default=if-installed`,
      `/routing ospf area add name=backbone area-id=0.0.0.0 instance=ospf-nat`,
      `/routing ospf interface-template add area=backbone interfaces=${nat.transitInterface} type=ptp`
    );
  } else if (nat.routingMode === 'bgp') {
    lines.push(`/routing bgp template set default as=65100 router-id=${stripCidr(nat.transitLocalIp)}`);
  }

  activeNasList.forEach((nas, idx) => {
    const nasNextHop = stripCidr(nas.transitLocalIp);
    if (idx > 0) {
      lines.push(
        `/ip address add address=${stripCidr(nas.transitPeerIp)}/30 interface=${nat.transitInterface} comment="Transit-for-${nas.name}"`
      );
    }
    if (nat.routingMode === 'static') {
      lines.push(
        `/ip route add dst-address=${nas.subscriberPoolCidr} gateway=${nasNextHop} comment="Return-Route-${nas.name}"`,
        `/ip route add dst-address=${stripCidr(nas.loopbackIp)}/32 gateway=${nasNextHop} comment="Loopback-${nas.name}"`
      );
    } else if (nat.routingMode === 'bgp') {
      lines.push(
        `/routing bgp connection add name=bgp-${nas.name} local.role=ebgp remote.address=${nasNextHop} remote.as=${65101 + idx} output.default-originate=if-installed`
      );
    }
  });

  if (nat.syslogEnabled && nat.syslogServerIp.trim()) {
    lines.push(
      ``,
      `# 4. CGNAT Compliance Syslog Destination`,
      `/system logging action add name=cgnat-syslog target=remote remote=${stripCidr(nat.syslogServerIp)} remote-port=514 bsd-syslog=yes`,
      `/system logging add topics=firewall,info action=cgnat-syslog prefix="CGNAT_${safeName}"`
    );
  }

  lines.push(``, `# 5. Dedicated NAT Rules (${nat.natEngine.toUpperCase()})`);

  if (activeNasList.length === 0) {
    lines.push(
      `/ip firewall nat add chain=srcnat src-address=100.64.0.0/16 out-interface=${nat.wanInterface} action=src-nat to-addresses=${nat.publicPoolCidr} comment="Fallback-CGNAT-Pool"`
    );
  } else {
    activeNasList.forEach((nas, idx) => {
      const publicIpForNas = incrementLastOctet(publicBase, idx + 1);
      const chainName = `CGNAT_${nas.name.replace(/[^A-Za-z0-9_]/g, '_')}`;

      if (nat.natEngine === 'deterministic-cgnat') {
        const block1End = 1024 + ports - 1;
        const block2Start = block1End + 1;
        const block2End = Math.min(65535, block2Start + ports - 1);
        lines.push(
          `# Deterministic CGNAT Jump Chain for ${nas.name} (${nas.subscriberPoolCidr} -> ${publicIpForNas}, ${ports} ports/sub)`,
          `/ip firewall nat add chain=srcnat src-address=${nas.subscriberPoolCidr} out-interface=${nat.wanInterface} action=jump jump-target=${chainName} comment="Jump-${nas.name}"`,
          `/ip firewall nat add chain=${chainName} protocol=tcp src-address=${nas.subscriberPoolCidr} action=src-nat to-addresses=${publicIpForNas} to-ports=1024-${block1End} log=${nat.syslogEnabled ? 'yes' : 'no'} log-prefix="${chainName}"`,
          `/ip firewall nat add chain=${chainName} protocol=udp src-address=${nas.subscriberPoolCidr} action=src-nat to-addresses=${publicIpForNas} to-ports=${block2Start}-${block2End}`,
          `/ip firewall nat add chain=${chainName} src-address=${nas.subscriberPoolCidr} action=src-nat to-addresses=${publicIpForNas} comment="ICMP-Other-${nas.name}"`
        );
      } else if (nat.natEngine === 'src-nat-pool') {
        lines.push(
          `/ip firewall nat add chain=srcnat src-address=${nas.subscriberPoolCidr} out-interface=${nat.wanInterface} action=src-nat to-addresses=${nat.publicPoolCidr} log=${nat.syslogEnabled ? 'yes' : 'no'} log-prefix="SRCNAT_${nas.name}" comment="Pool-NAT-${nas.name}"`
        );
      } else if (nat.natEngine === 'netmap-1to1') {
        lines.push(
          `/ip firewall nat add chain=srcnat src-address=${nas.subscriberPoolCidr} out-interface=${nat.wanInterface} action=netmap to-addresses=${nat.publicPoolCidr} comment="1to1-OUT-${nas.name}"`,
          `/ip firewall nat add chain=dstnat dst-address=${nat.publicPoolCidr} in-interface=${nat.wanInterface} action=netmap to-addresses=${nas.subscriberPoolCidr} comment="1to1-IN-${nas.name}"`
        );
      } else {
        // multi-wan-pcc
        lines.push(
          `/ip firewall mangle add chain=prerouting src-address=${nas.subscriberPoolCidr} dst-address-type=!local per-connection-classifier=both-addresses-and-ports:2/0 action=mark-routing new-routing-mark=to_WAN1 passthrough=yes comment="PCC-WAN1-${nas.name}"`,
          `/ip firewall mangle add chain=prerouting src-address=${nas.subscriberPoolCidr} dst-address-type=!local per-connection-classifier=both-addresses-and-ports:2/1 action=mark-routing new-routing-mark=to_WAN2 passthrough=yes comment="PCC-WAN2-${nas.name}"`,
          `/ip firewall nat add chain=srcnat src-address=${nas.subscriberPoolCidr} out-interface=${nat.wanInterface} action=masquerade comment="WAN1-NAT-${nas.name}"`,
          ...(nat.secondaryWanInterface
            ? [
                `/ip firewall nat add chain=srcnat src-address=${nas.subscriberPoolCidr} out-interface=${nat.secondaryWanInterface} action=masquerade comment="WAN2-NAT-${nas.name}"`,
              ]
            : [])
        );
      }
    });
  }

  return lines;
}
