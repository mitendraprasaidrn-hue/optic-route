import {
  BngServiceProfile,
  CliDialect,
  CliMode,
  DbaProfile,
  NatRuleRecord,
  NetworkDevice,
  OntRecord,
  SwitchPort,
  VlanEntry,
} from '../types/network';

export function getCliPrompt(device: NetworkDevice, mode: CliMode): string {
  switch (device.cliDialect) {
    case 'huawei-olt':
      if (mode === 'user') return `${device.hostname}>`;
      if (mode === 'enable') return `${device.hostname}#`;
      return `${device.hostname}(config)#`;
    case 'huawei-vrp':
      return mode === 'config' ? `[${device.hostname}]` : `<${device.hostname}>`;
    case 'zte-olt':
    case 'bdcom-olt':
    case 'vsol-olt':
    case 'cisco-ios':
      if (mode === 'user') return `${device.hostname}>`;
      if (mode === 'enable') return `${device.hostname}#`;
      return `${device.hostname}(config)#`;
    case 'fiberhome-olt':
      return mode === 'config' ? `Admin\\config#` : `Admin#`;
    case 'mikrotik-ros':
      return `[${device.username}@${device.hostname}] >`;
    case 'juniper-junos':
      return mode === 'config'
        ? `${device.username}@${device.hostname}#`
        : `${device.username}@${device.hostname}>`;
    case 'nokia-sros':
      return mode === 'config'
        ? `*A:${device.hostname}>config#`
        : `A:${device.hostname}#`;
  }
}

export function formatTimestamp(): string {
  return new Date().toTimeString().slice(0, 8);
}

export function getQuickCommands(device: NetworkDevice): string[] {
  if (device.type === 'bng') {
    switch (device.cliDialect) {
      case 'juniper-junos':
        return [
          'show version',
          'show subscribers summary',
          'show services nat pool detail',
          'show access address-assignment pool',
          'show configuration',
          'commit',
        ];
      case 'huawei-vrp':
        return [
          'display version',
          'display access-user summary',
          'display nat instance',
          'display ip pool',
          'display current-configuration',
          'save',
        ];
      case 'mikrotik-ros':
        return [
          '/system resource print',
          '/ppp active print',
          '/ip firewall nat print',
          '/ip pool print',
          '/export',
        ];
      case 'nokia-sros':
        return [
          'show version',
          'show service active-subscribers',
          'show service nat',
          'admin display-config',
          'admin save',
        ];
      default:
        return [
          'show version',
          'show subscriber session all',
          'show ip nat translations',
          'show ip local pool',
          'show running-config',
          'write memory',
        ];
    }
  }

  switch (device.cliDialect) {
    case 'huawei-olt':
      return [
        'display board 0',
        'display vlan all',
        'display ont autofind all',
        'display ont info 0 all',
        'save',
      ];
    case 'zte-olt':
      return [
        'show card',
        'show vlan',
        'show gpon onu uncfg',
        'show gpon onu state',
        'write',
      ];
    case 'fiberhome-olt':
      return [
        'show card',
        'show vlan',
        'show discovery',
        'show onu all',
        'save',
      ];
    case 'bdcom-olt':
      return [
        'show version',
        'show vlan',
        'show gpon inactive-onu',
        'show gpon active-onu',
        'write all',
      ];
    case 'vsol-olt':
      return [
        'show version',
        'show vlan all',
        'show ont autofind all',
        'show ont info all',
        'write',
      ];
    case 'huawei-vrp':
      return [
        'display version',
        'display vlan',
        'display interface brief',
        'display nat instance',
        'display current-configuration',
        'save',
      ];
    case 'cisco-ios':
      return [
        'show version',
        'show vlan brief',
        'show interfaces status',
        'show ip nat translations',
        'show running-config',
        'write memory',
      ];
    case 'mikrotik-ros':
      return [
        '/system resource print',
        '/interface bridge vlan print',
        '/interface ethernet print',
        '/ip firewall nat print',
        '/export',
      ];
    case 'juniper-junos':
      return [
        'show version',
        'show vlans',
        'show interfaces terse',
        'show services nat pool detail',
        'show configuration',
        'commit',
      ];
    case 'nokia-sros':
      return [
        'show version',
        'show port',
        'show service active-subscribers',
        'show service nat',
        'admin save',
      ];
  }
}

export function getSaveCommand(device: NetworkDevice): {
  command: string;
  output: string;
} {
  switch (device.cliDialect) {
    case 'huawei-olt':
      return {
        command: 'save',
        output: 'Save configuration successfully to flash:/hw_olt.cfg',
      };
    case 'huawei-vrp':
      return {
        command: 'save',
        output: 'Save configuration successfully to flash:/vrpcfg.zip',
      };
    case 'zte-olt':
    case 'vsol-olt':
      return {
        command: 'write',
        output: 'Building configuration...\n[OK] Startup configuration saved.',
      };
    case 'bdcom-olt':
      return {
        command: 'write all',
        output: 'Saving current configuration to flash:/startup-config...\n[OK]',
      };
    case 'fiberhome-olt':
      return {
        command: 'save',
        output: 'Configuration committed to NVRAM successfully.',
      };
    case 'cisco-ios':
      return {
        command: 'write memory',
        output: 'Building configuration...\n[OK] Saved to nvram:startup-config',
      };
    case 'mikrotik-ros':
      return {
        command: '/system backup save name=optiroute-cfg',
        output: 'Configuration backup saved to optiroute-cfg.backup',
      };
    case 'juniper-junos':
      return {
        command: 'commit',
        output: 'commit complete',
      };
    case 'nokia-sros':
      return {
        command: 'admin save',
        output: 'Writing configuration to cf3:/config.cfg\nCompleted.',
      };
  }
}

export function buildVlanCreateCli(device: NetworkDevice, vlan: VlanEntry): string[] {
  switch (device.cliDialect) {
    case 'huawei-olt': {
      const cmds = ['enable', 'config', `vlan ${vlan.id} ${vlan.type}`];
      if (vlan.description) {
        cmds.push(`vlan desc ${vlan.id} description "${vlan.description}"`);
      }
      vlan.taggedPorts.forEach((port) => {
        const segs = port.split('/');
        if (segs.length === 3) {
          cmds.push(`port vlan ${vlan.id} ${segs[0]}/${segs[1]} ${segs[2]}`);
        }
      });
      return cmds;
    }
    case 'zte-olt': {
      const cmds = ['configure terminal', `vlan ${vlan.id}`, `name ${vlan.name}`, 'exit'];
      vlan.taggedPorts.forEach((port) => {
        cmds.push(`interface gei_${port}`, `switchport vlan ${vlan.id} tag`, 'exit');
      });
      return cmds;
    }
    case 'fiberhome-olt': {
      const cmds = ['cd vlan', `add vlan ${vlan.id} name ${vlan.name}`];
      vlan.taggedPorts.forEach((port) => {
        cmds.push(`set vlan ${vlan.id} uplink ${port} tag`);
      });
      return cmds;
    }
    case 'bdcom-olt':
    case 'vsol-olt': {
      const cmds = ['enable', 'configure terminal', `vlan ${vlan.id}`, `name ${vlan.name}`, 'exit'];
      vlan.taggedPorts.forEach((port) => {
        cmds.push(`interface gigabitEthernet ${port}`, `switchport trunk vlan-allowed add ${vlan.id}`, 'exit');
      });
      return cmds;
    }
    case 'huawei-vrp': {
      const cmds = ['system-view', `vlan ${vlan.id}`, `name ${vlan.name}`];
      if (vlan.description) cmds.push(`description ${vlan.description}`);
      cmds.push('quit');
      return cmds;
    }
    case 'cisco-ios':
      return ['configure terminal', `vlan ${vlan.id}`, `name ${vlan.name}`, 'exit'];
    case 'mikrotik-ros':
      return [
        `/interface bridge vlan add bridge=bridge1 vlan-ids=${vlan.id} tagged=${vlan.taggedPorts.join(',') || 'sfp-sfpplus1'} comment="${vlan.name}"`,
      ];
    case 'juniper-junos':
      return [
        'configure',
        `set vlans ${vlan.name} vlan-id ${vlan.id}`,
        ...(vlan.description ? [`set vlans ${vlan.name} description "${vlan.description}"`] : []),
        'commit',
      ];
    case 'nokia-sros':
      return [
        `configure service vpls ${vlan.id} create`,
        `description "${vlan.name}${vlan.description ? ` - ${vlan.description}` : ''}"`,
        'no shutdown',
        'exit all',
      ];
  }
}

export function buildVlanDeleteCli(device: NetworkDevice, vlan: VlanEntry): string[] {
  switch (device.cliDialect) {
    case 'huawei-olt':
      return ['enable', 'config', `undo vlan ${vlan.id}`];
    case 'huawei-vrp':
      return ['system-view', `undo vlan ${vlan.id}`, 'quit'];
    case 'fiberhome-olt':
      return ['cd vlan', `del vlan ${vlan.id}`];
    case 'mikrotik-ros':
      return [`/interface bridge vlan remove [find vlan-ids=${vlan.id}]`];
    case 'juniper-junos':
      return ['configure', `delete vlans ${vlan.name}`, 'commit'];
    case 'nokia-sros':
      return [`configure service vpls ${vlan.id} shutdown`, `configure service no vpls ${vlan.id}`];
    default:
      return ['configure terminal', `no vlan ${vlan.id}`, 'exit'];
  }
}

export function buildVlanPortToggleCli(
  device: NetworkDevice,
  vlanId: number,
  portName: string,
  added: boolean
): string[] {
  switch (device.cliDialect) {
    case 'huawei-olt': {
      const segs = portName.split('/');
      return [
        'enable',
        'config',
        added
          ? `port vlan ${vlanId} ${segs[0]}/${segs[1]} ${segs[2]}`
          : `undo port vlan ${vlanId} ${segs[0]}/${segs[1]} ${segs[2]}`,
      ];
    }
    case 'huawei-vrp':
      return [
        'system-view',
        `interface ${portName.replace('XGE', 'XGigabitEthernet').replace('GE', 'GigabitEthernet')}`,
        added
          ? `port trunk allow-pass vlan ${vlanId}`
          : `undo port trunk allow-pass vlan ${vlanId}`,
        'quit',
      ];
    case 'zte-olt':
      return [
        'configure terminal',
        `interface gei_${portName}`,
        added ? `switchport vlan ${vlanId} tag` : `no switchport vlan ${vlanId}`,
        'exit',
      ];
    case 'fiberhome-olt':
      return [
        'cd vlan',
        added
          ? `set vlan ${vlanId} uplink ${portName} tag`
          : `del vlan ${vlanId} uplink ${portName}`,
      ];
    case 'mikrotik-ros':
      return [
        `/interface bridge vlan set [find vlan-ids=${vlanId}] ${added ? 'tagged' : 'untagged'}=${portName}`,
      ];
    case 'juniper-junos':
      return [
        'configure',
        added
          ? `set interfaces ${portName} unit 0 family ethernet-switching vlan members ${vlanId}`
          : `delete interfaces ${portName} unit 0 family ethernet-switching vlan members ${vlanId}`,
        'commit',
      ];
    case 'nokia-sros':
      return [
        `configure service vpls ${vlanId}`,
        added ? `sap ${portName}:${vlanId} create` : `no sap ${portName}:${vlanId}`,
        'exit all',
      ];
    default:
      return [
        'configure terminal',
        `interface ${portName}`,
        added
          ? `switchport trunk allowed vlan add ${vlanId}`
          : `switchport trunk allowed vlan remove ${vlanId}`,
        'exit',
      ];
  }
}

export function buildBngServiceCreateCliForDialect(
  dialect: CliDialect,
  bng: BngServiceProfile
): string[] {
  const safeName = bng.name.replace(/[^A-Za-z0-9_-]/g, '_');
  const poolName = bng.ipPoolName.replace(/[^A-Za-z0-9_-]/g, '_');
  const cidrHost = bng.ipPoolCidr.split('/')[0] || '100.64.10.0';
  const rangeStart = cidrHost.replace(/\.\d+$/, '.2');
  const rangeEnd = cidrHost.replace(/\.\d+$/, '.254');

  switch (dialect) {
    case 'juniper-junos': {
      const cmds = [
        'configure',
        `set access profile RADIUS_${safeName} authentication-order radius`,
        `set access profile RADIUS_${safeName} radius authentication-server ${bng.radiusServerIp} port ${bng.radiusAuthPort}`,
        `set access profile RADIUS_${safeName} accounting-order radius`,
        `set access address-assignment pool ${poolName} family inet network ${bng.ipPoolCidr}`,
        `set access address-assignment pool ${poolName} family inet range R1 low ${rangeStart} high ${rangeEnd}`,
        `set access address-assignment pool ${poolName} family inet dhcp-attributes router ${bng.gatewayIp}`,
        `set access address-assignment pool ${poolName} family inet dhcp-attributes name-server ${bng.dnsPrimary}`,
        `set class-of-service traffic-control-profiles TCP_${safeName} shaping-rate ${bng.downMbps}m`,
      ];
      if (bng.accessType === 'pppoe') {
        cmds.push(
          `set dynamic-profiles DYN_${safeName} interfaces pp0 unit "$junos-interface-unit" ppp-options chap`,
          `set dynamic-profiles DYN_${safeName} interfaces pp0 unit "$junos-interface-unit" family inet unnumbered-address lo0.0`,
          `set dynamic-profiles DYN_${safeName} class-of-service interfaces pp0 unit "$junos-interface-unit" output-traffic-control-profile TCP_${safeName}`,
          `set interfaces ${bng.accessInterface} flexible-vlan-tagging`,
          bng.vlanMode === 'qinq-dual'
            ? `set interfaces ${bng.accessInterface} auto-configure stacked-vlan-ranges dynamic-profile DYN_${safeName} accept pppoe ranges ${bng.sVlan}-${bng.sVlan},${bng.cVlanRange || 'any'}`
            : `set interfaces ${bng.accessInterface} auto-configure vlan-ranges dynamic-profile DYN_${safeName} accept pppoe ranges ${bng.sVlan}-${bng.sVlan}`
        );
      } else {
        cmds.push(
          `set dynamic-profiles DYN_${safeName} interfaces demux0 unit "$junos-interface-unit" demux-options underlying-interface "$junos-underlying-interface"`,
          `set dynamic-profiles DYN_${safeName} interfaces demux0 unit "$junos-interface-unit" family inet unnumbered-address lo0.0`,
          `set system services dhcp-local-server group IPOE_${safeName} dynamic-profile DYN_${safeName}`,
          `set system services dhcp-local-server group IPOE_${safeName} interface ${bng.accessInterface}.${bng.sVlan}`
        );
      }
      cmds.push('commit');
      return cmds;
    }

    case 'huawei-vrp':
    case 'huawei-olt': {
      const cmds = [
        'system-view',
        `radius-server group RD_${safeName}`,
        ` radius-server authentication ${bng.radiusServerIp} ${bng.radiusAuthPort}`,
        'quit',
        `ip pool ${poolName} bas local`,
        ` gateway ${bng.gatewayIp} 255.255.255.0`,
        ` section 0 ${rangeStart} ${rangeEnd}`,
        ` dns-server ${bng.dnsPrimary} ${bng.dnsSecondary}`,
        'quit',
        `qos-profile QOS_${safeName}`,
        ` car cir ${bng.downMbps * 1000} outbound`,
        ` car cir ${bng.upMbps * 1000} inbound`,
        'quit',
        `aaa`,
        ` domain ${safeName.toLowerCase()}`,
        `  radius-server group RD_${safeName}`,
        `  ip-pool ${poolName}`,
        `  qos-profile QOS_${safeName} inbound`,
        `  qos-profile QOS_${safeName} outbound`,
        ' quit',
        'quit',
        `interface ${bng.accessInterface}.${bng.sVlan}`,
        bng.vlanMode === 'qinq-dual'
          ? ` user-vlan ${bng.cVlanRange || '1 4094'} qinq ${bng.sVlan}`
          : ` user-vlan ${bng.sVlan}`,
        ' bas',
        bng.accessType === 'pppoe'
          ? '  access-type layer2-subscriber default-domain authentication ' + safeName.toLowerCase()
          : '  access-type layer2-subscriber default-domain authentication ' + safeName.toLowerCase() + ' dhcp-trigger',
        ' quit',
        'quit',
        'commit',
      ];
      return cmds;
    }

    case 'mikrotik-ros': {
      const cmds = [
        `/ip pool add name=${poolName} ranges=${rangeStart}-${rangeEnd}`,
        `/radius add service=${bng.accessType === 'pppoe' ? 'ppp' : 'dhcp'} address=${bng.radiusServerIp} authentication-port=${bng.radiusAuthPort} comment="${safeName}"`,
      ];
      if (bng.accessType === 'pppoe') {
        cmds.push(
          `/ppp profile add name=PROF_${safeName} local-address=${bng.gatewayIp} remote-address=${poolName} dns-server=${bng.dnsPrimary},${bng.dnsSecondary} rate-limit=${bng.upMbps}M/${bng.downMbps}M`,
          `/interface vlan add name=vlan${bng.sVlan}_${safeName} vlan-id=${bng.sVlan} interface=${bng.accessInterface}`,
          `/interface pppoe-server server add service-name=${safeName} interface=vlan${bng.sVlan}_${safeName} default-profile=PROF_${safeName} disabled=${bng.enabled ? 'no' : 'yes'}`
        );
      } else {
        cmds.push(
          `/interface vlan add name=vlan${bng.sVlan}_${safeName} vlan-id=${bng.sVlan} interface=${bng.accessInterface}`,
          `/ip address add address=${bng.gatewayIp}/24 interface=vlan${bng.sVlan}_${safeName}`,
          `/ip dhcp-server network add address=${bng.ipPoolCidr} gateway=${bng.gatewayIp} dns-server=${bng.dnsPrimary},${bng.dnsSecondary}`,
          `/ip dhcp-server add name=DHCP_${safeName} interface=vlan${bng.sVlan}_${safeName} address-pool=${poolName} use-radius=yes disabled=${bng.enabled ? 'no' : 'yes'}`
        );
      }
      return cmds;
    }

    case 'nokia-sros': {
      return [
        `configure subscriber-mgmt`,
        ` authentication-policy "AUTH_${safeName}" create`,
        `  radius-authentication-policy "RD_${bng.radiusServerIp}"`,
        ` exit`,
        ` sla-profile "SLA_${safeName}" create`,
        `  ingress qos-rate ${bng.upMbps}000`,
        `  egress qos-rate ${bng.downMbps}000`,
        ` exit`,
        ` sub-profile "SUB_${safeName}" create`,
        `  radius-accounting-policy "ACCT_${safeName}"`,
        ` exit`,
        `configure router dhcp local-dhcp-server "SRV_${safeName}" create`,
        ` pool "${poolName}" create subnet ${bng.ipPoolCidr} address-range ${rangeStart} ${rangeEnd}`,
        ` options default-router ${bng.gatewayIp} dns-server ${bng.dnsPrimary}`,
        `configure service vprn 100 subscriber-interface "SUB_IF_${safeName}" create`,
        ` group-interface "GRP_${safeName}" create`,
        bng.accessType === 'pppoe'
          ? `  pppoe policy "PPPOE_${safeName}" no shutdown`
          : `  dhcp server "SRV_${safeName}" no shutdown`,
        `  sap ${bng.accessInterface}:${bng.sVlan}.${bng.vlanMode === 'qinq-dual' ? '*' : '0'} create`,
        `admin save`,
      ];
    }

    default: {
      // Cisco IOS-XE / ASR / ZTE M6000 / Arista / Omada / Generic BNG
      const cmds = [
        'configure terminal',
        'aaa new-model',
        `radius server RD_${safeName}`,
        ` address ipv4 ${bng.radiusServerIp} auth-port ${bng.radiusAuthPort}`,
        'exit',
        `ip local pool ${poolName} ${rangeStart} ${rangeEnd}`,
        `policy-map QOS_${safeName}`,
        ` class class-default`,
        `  shape average ${bng.downMbps * 1000000}`,
        'exit',
      ];
      if (bng.accessType === 'pppoe') {
        cmds.push(
          `bba-group pppoe BNG_${safeName}`,
          ` virtual-template 10`,
          'exit',
          `interface Virtual-Template10`,
          ` ip unnumbered Loopback0`,
          ` peer default ip address pool ${poolName}`,
          ` ppp authentication chap`,
          ` service-policy output QOS_${safeName}`,
          'exit',
          `interface ${bng.accessInterface}.${bng.sVlan}`,
          bng.vlanMode === 'qinq-dual'
            ? ` encapsulation dot1Q ${bng.sVlan} second-dot1q ${bng.cVlanRange || 'any'}`
            : ` encapsulation dot1Q ${bng.sVlan}`,
          ` pppoe enable group BNG_${safeName}`,
          'exit'
        );
      } else {
        cmds.push(
          `ip dhcp pool ${poolName}`,
          ` network ${bng.ipPoolCidr}`,
          ` default-router ${bng.gatewayIp}`,
          ` dns-server ${bng.dnsPrimary} ${bng.dnsSecondary}`,
          'exit',
          `interface ${bng.accessInterface}.${bng.sVlan}`,
          ` encapsulation dot1Q ${bng.sVlan}`,
          ` ip address ${bng.gatewayIp} 255.255.255.0`,
          ` service-policy output QOS_${safeName}`,
          'exit'
        );
      }
      return cmds;
    }
  }
}

export function buildBngServiceCreateCli(
  device: NetworkDevice,
  bng: BngServiceProfile
): string[] {
  return buildBngServiceCreateCliForDialect(device.cliDialect, bng);
}

export function buildBngServiceDeleteCli(
  device: NetworkDevice,
  bng: BngServiceProfile
): string[] {
  const safeName = bng.name.replace(/[^A-Za-z0-9_-]/g, '_');
  const poolName = bng.ipPoolName.replace(/[^A-Za-z0-9_-]/g, '_');
  switch (device.cliDialect) {
    case 'juniper-junos':
      return [
        'configure',
        `delete dynamic-profiles DYN_${safeName}`,
        `delete access profile RADIUS_${safeName}`,
        `delete access address-assignment pool ${poolName}`,
        'commit',
      ];
    case 'huawei-vrp':
    case 'huawei-olt':
      return [
        'system-view',
        `undo interface ${bng.accessInterface}.${bng.sVlan}`,
        `undo ip pool ${poolName}`,
        `undo radius-server group RD_${safeName}`,
        'commit',
      ];
    case 'mikrotik-ros':
      return [
        bng.accessType === 'pppoe'
          ? `/interface pppoe-server server remove [find service-name="${safeName}"]`
          : `/ip dhcp-server remove [find name="DHCP_${safeName}"]`,
        `/ip pool remove [find name="${poolName}"]`,
      ];
    case 'nokia-sros':
      return [
        `configure service vprn 100 subscriber-interface "SUB_IF_${safeName}" shutdown`,
        `configure service vprn 100 no subscriber-interface "SUB_IF_${safeName}"`,
        'admin save',
      ];
    default:
      return [
        'configure terminal',
        `no interface ${bng.accessInterface}.${bng.sVlan}`,
        `no ip local pool ${poolName}`,
        'exit',
      ];
  }
}

export function buildNatRuleCreateCliForDialect(
  dialect: CliDialect,
  nat: NatRuleRecord
): string[] {
  const safeName = nat.name.replace(/[^A-Za-z0-9_-]/g, '_');
  const translatedIp = nat.translatedPool.split('/')[0] || nat.translatedPool;
  const proto = nat.protocol && nat.protocol !== 'any' ? nat.protocol : 'tcp';

  switch (dialect) {
    case 'juniper-junos': {
      if (nat.natType === 'cgnat') {
        const cmds = [
          'configure',
          `set services nat pool POOL_${safeName} address ${nat.translatedPool}`,
          `set services nat pool POOL_${safeName} port automatic random-allocation`,
          `set services nat pool POOL_${safeName} port block-allocation block-size ${nat.portsPerSubscriber || 1024}`,
          `set services nat rule RULE_${safeName} match-direction input`,
          `set services nat rule RULE_${safeName} term T1 from source-address ${nat.sourceCidr}`,
          `set services nat rule RULE_${safeName} term T1 then translated source-pool POOL_${safeName}`,
          `set services nat rule RULE_${safeName} term T1 then translated translation-type napt-44`,
          `set services service-set SS_${safeName} nat-rules RULE_${safeName}`,
          `set services service-set SS_${safeName} interface-service service-interface ${nat.insideInterface}`,
        ];
        if (nat.loggingEnabled) {
          cmds.push(
            `set services service-set SS_${safeName} syslog host 10.10.0.60 services any`,
            `set services nat rule RULE_${safeName} term T1 then translated mapping-type endpoint-independent`
          );
        }
        cmds.push('commit');
        return cmds;
      }
      if (nat.natType === 'pat-masquerade') {
        return [
          'configure',
          `set security nat source rule-set RS_${safeName} from interface ${nat.insideInterface}`,
          `set security nat source rule-set RS_${safeName} to interface ${nat.outsideInterface}`,
          `set security nat source rule-set RS_${safeName} rule ${safeName} match source-address ${nat.sourceCidr}`,
          `set security nat source rule-set RS_${safeName} rule ${safeName} then source-nat interface`,
          'commit',
        ];
      }
      if (nat.natType === 'static-1to1') {
        return [
          'configure',
          `set security nat static rule-set STATIC_${safeName} from interface ${nat.outsideInterface}`,
          `set security nat static rule-set STATIC_${safeName} rule ${safeName} match destination-address ${nat.translatedPool}`,
          `set security nat static rule-set STATIC_${safeName} rule ${safeName} then static-nat prefix ${nat.sourceCidr}`,
          'commit',
        ];
      }
      // dnat-port-forward
      return [
        'configure',
        `set security nat destination pool DST_${safeName} address ${nat.sourceCidr} port ${nat.internalPort || 80}`,
        `set security nat destination rule-set DNAT_${safeName} from interface ${nat.outsideInterface}`,
        `set security nat destination rule-set DNAT_${safeName} rule ${safeName} match destination-address ${nat.translatedPool}`,
        `set security nat destination rule-set DNAT_${safeName} rule ${safeName} match destination-port ${nat.externalPort || 80}`,
        `set security nat destination rule-set DNAT_${safeName} rule ${safeName} then destination-nat pool DST_${safeName}`,
        'commit',
      ];
    }

    case 'huawei-vrp':
    case 'huawei-olt': {
      if (nat.natType === 'cgnat') {
        const cmds = [
          'system-view',
          `nat instance ${safeName} id 1`,
          ` nat address-group AG_${safeName} group-id 1 ${translatedIp} mask 28`,
          ` nat outbound any address-group AG_${safeName}`,
          ` port-range ${nat.portsPerSubscriber || 1024}`,
        ];
        if (nat.loggingEnabled) {
          cmds.push(' nat log session enable', ' nat log host 10.10.0.60 514');
        }
        cmds.push(
          'quit',
          `acl name ACL_${safeName} basic`,
          ` rule permit source ${nat.sourceCidr}`,
          'quit',
          `interface ${nat.outsideInterface}`,
          ` nat bind instance ${safeName}`,
          'quit',
          'commit'
        );
        return cmds;
      }
      if (nat.natType === 'pat-masquerade') {
        return [
          'system-view',
          `acl name ACL_${safeName} basic`,
          ` rule 5 permit source ${nat.sourceCidr}`,
          'quit',
          `interface ${nat.outsideInterface}`,
          ` nat outbound ACL_${safeName}`,
          'quit',
        ];
      }
      if (nat.natType === 'static-1to1') {
        return [
          'system-view',
          `interface ${nat.outsideInterface}`,
          ` nat static global ${translatedIp} inside ${nat.sourceCidr.split('/')[0]}`,
          'quit',
        ];
      }
      return [
        'system-view',
        `interface ${nat.outsideInterface}`,
        ` nat server protocol ${proto} global ${translatedIp} ${nat.externalPort || 80} inside ${nat.sourceCidr.split('/')[0]} ${nat.internalPort || 80}`,
        'quit',
      ];
    }

    case 'mikrotik-ros': {
      if (nat.natType === 'cgnat') {
        return [
          `/ip firewall nat add chain=srcnat src-address=${nat.sourceCidr} out-interface=${nat.outsideInterface} action=src-nat to-addresses=${nat.translatedPool} log=${nat.loggingEnabled ? 'yes' : 'no'} log-prefix="CGNAT_${safeName}" comment="${safeName} (${nat.portsPerSubscriber || 1024} ports/sub)"`,
        ];
      }
      if (nat.natType === 'pat-masquerade') {
        return [
          `/ip firewall nat add chain=srcnat src-address=${nat.sourceCidr} out-interface=${nat.outsideInterface} action=masquerade comment="${safeName}"`,
        ];
      }
      if (nat.natType === 'static-1to1') {
        return [
          `/ip firewall nat add chain=srcnat src-address=${nat.sourceCidr} out-interface=${nat.outsideInterface} action=netmap to-addresses=${nat.translatedPool} comment="${safeName}-OUT"`,
          `/ip firewall nat add chain=dstnat dst-address=${nat.translatedPool} in-interface=${nat.outsideInterface} action=netmap to-addresses=${nat.sourceCidr} comment="${safeName}-IN"`,
        ];
      }
      return [
        `/ip firewall nat add chain=dstnat in-interface=${nat.outsideInterface} protocol=${proto} dst-port=${nat.externalPort || 80} action=dst-nat to-addresses=${nat.sourceCidr.split('/')[0]} to-ports=${nat.internalPort || 80} comment="${safeName}"`,
      ];
    }

    case 'nokia-sros': {
      return [
        `configure service vprn 100 nat`,
        ` outside pool "POOL_${safeName}" nat-group 1 type ${nat.natType === 'cgnat' ? 'large-scale' : 'l2-aware'} create`,
        `  address-range ${translatedIp} ${translatedIp} create`,
        nat.natType === 'cgnat'
          ? `  port-reservation blocks ${nat.portsPerSubscriber || 1024}`
          : `  mode auto`,
        `  no shutdown`,
        `configure service nat nat-policy "POL_${safeName}" create`,
        ` pool "POOL_${safeName}"`,
        ...(nat.loggingEnabled ? [` session-logs destination "SYSLOG_CGNAT"`] : []),
        'admin save',
      ];
    }

    default: {
      // Cisco IOS / IOS-XE / ASR / Arista / ZTE / Omada / Generic NAT
      if (nat.natType === 'cgnat') {
        const cmds = [
          'configure terminal',
          `ip access-list standard ACL_${safeName}`,
          ` permit ${nat.sourceCidr}`,
          'exit',
          `ip nat pool POOL_${safeName} ${translatedIp} ${translatedIp} prefix-length 28`,
          `ip nat inside source list ACL_${safeName} pool POOL_${safeName} overload`,
          `interface ${nat.insideInterface}`,
          ' ip nat inside',
          'exit',
          `interface ${nat.outsideInterface}`,
          ' ip nat outside',
          'exit',
        ];
        if (nat.loggingEnabled) {
          cmds.push('ip nat log translations syslog');
        }
        return cmds;
      }
      if (nat.natType === 'pat-masquerade') {
        return [
          'configure terminal',
          `ip access-list standard ACL_${safeName}`,
          ` permit ${nat.sourceCidr}`,
          'exit',
          `ip nat inside source list ACL_${safeName} interface ${nat.outsideInterface} overload`,
          `interface ${nat.insideInterface}`,
          ' ip nat inside',
          'exit',
          `interface ${nat.outsideInterface}`,
          ' ip nat outside',
          'exit',
        ];
      }
      if (nat.natType === 'static-1to1') {
        return [
          'configure terminal',
          `ip nat inside source static ${nat.sourceCidr.split('/')[0]} ${translatedIp}`,
          'exit',
        ];
      }
      return [
        'configure terminal',
        `ip nat inside source static ${proto} ${nat.sourceCidr.split('/')[0]} ${nat.internalPort || 80} ${translatedIp} ${nat.externalPort || 80}`,
        'exit',
      ];
    }
  }
}

export function buildNatRuleCreateCli(
  device: NetworkDevice,
  nat: NatRuleRecord
): string[] {
  return buildNatRuleCreateCliForDialect(device.cliDialect, nat);
}

export function buildNatRuleDeleteCli(
  device: NetworkDevice,
  nat: NatRuleRecord
): string[] {
  const safeName = nat.name.replace(/[^A-Za-z0-9_-]/g, '_');
  switch (device.cliDialect) {
    case 'juniper-junos':
      return [
        'configure',
        nat.natType === 'cgnat'
          ? `delete services nat rule RULE_${safeName}`
          : nat.natType === 'pat-masquerade'
            ? `delete security nat source rule-set RS_${safeName}`
            : nat.natType === 'static-1to1'
              ? `delete security nat static rule-set STATIC_${safeName}`
              : `delete security nat destination rule-set DNAT_${safeName}`,
        'commit',
      ];
    case 'huawei-vrp':
    case 'huawei-olt':
      return [
        'system-view',
        nat.natType === 'cgnat'
          ? `undo nat instance ${safeName}`
          : `undo acl name ACL_${safeName}`,
        'quit',
      ];
    case 'mikrotik-ros':
      return [`/ip firewall nat remove [find comment~"${safeName}"]`];
    case 'nokia-sros':
      return [`configure service nat no nat-policy "POL_${safeName}"`, 'admin save'];
    default:
      return [
        'configure terminal',
        `no ip access-list standard ACL_${safeName}`,
        `no ip nat pool POOL_${safeName}`,
        'exit',
      ];
  }
}

export function buildOntRegisterCli(
  device: NetworkDevice,
  params: {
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
  }
): string[] {
  const {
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
  } = params;
  const cleanSn = sn.trim().toUpperCase();

  switch (device.cliDialect) {
    case 'zte-olt':
      return [
        'configure terminal',
        `interface gpon-olt_${frame}/${slot}/${port}`,
        `onu ${ontId} type ${model || 'ZTE-F660'} sn ${cleanSn}`,
        'exit',
        `interface gpon-onu_${frame}/${slot}/${port}:${ontId}`,
        `name "${description}"`,
        `tcont 1 profile TCONT_1G_MAX`,
        `gemport ${gemPort} tcont 1`,
        ...(createServicePort
          ? [`service-port ${gemPort} vport ${gemPort} user-vlan ${serviceVlan} vlan ${serviceVlan}`]
          : []),
        'exit',
      ];
    case 'fiberhome-olt':
      return [
        'cd onu',
        `set whitelist phy_addr add ${cleanSn} slot ${slot} pon ${port} onu ${ontId} type ${model}`,
        ...(createServicePort
          ? [
              `set onu_vlan slot ${slot} pon ${port} onu ${ontId} port 1 mode tag vlan ${serviceVlan}`,
            ]
          : []),
      ];
    case 'bdcom-olt':
      return [
        'enable',
        'configure terminal',
        `interface gpon ${frame}/${slot}`,
        `gpon bind-onu sn ${cleanSn} ${ontId}`,
        'exit',
        `interface gpon ${frame}/${slot}:${ontId}`,
        `description "${description}"`,
        ...(createServicePort
          ? [`gpon onu uni 1 vlan-mode tag pvid ${serviceVlan}`]
          : []),
        'exit',
      ];
    case 'vsol-olt':
      return [
        'configure terminal',
        `interface gpon ${frame}/${slot}`,
        `ont add ${port} ${ontId} sn-auth "${cleanSn}" ont-lineprofile-id ${lineProfileId} ont-srvprofile-id ${srvProfileId} desc "${description}"`,
        ...(createServicePort
          ? [`ont port native-vlan ${port} ${ontId} eth 1 vlan ${serviceVlan}`]
          : []),
        'exit',
      ];
    default:
      return [
        'enable',
        'config',
        `interface gpon ${frame}/${slot}`,
        `ont add ${port} ${ontId} sn-auth "${cleanSn}" omci ont-lineprofile-id ${lineProfileId} ont-srvprofile-id ${srvProfileId} desc "${description}"`,
        'quit',
        ...(createServicePort
          ? [
              `service-port ${servicePortIdx} vlan ${serviceVlan} gpon ${frame}/${slot}/${port} ont ${ontId} gemport ${gemPort} multi-service user-vlan ${serviceVlan} tag-transform translate`,
            ]
          : []),
      ];
  }
}

export function buildOntDeleteCli(device: NetworkDevice, ont: OntRecord): string[] {
  switch (device.cliDialect) {
    case 'zte-olt':
      return [
        'configure terminal',
        `interface gpon-olt_${ont.frame}/${ont.slot}/${ont.port}`,
        `no onu ${ont.ontId}`,
        'exit',
      ];
    case 'fiberhome-olt':
      return ['cd onu', `set whitelist phy_addr delete ${ont.sn}`];
    case 'bdcom-olt':
      return [
        'configure terminal',
        `interface gpon ${ont.frame}/${ont.slot}`,
        `no gpon bind-onu sequence ${ont.ontId}`,
        'exit',
      ];
    default:
      return [
        'enable',
        'config',
        `undo service-port port ${ont.frame}/${ont.slot}/${ont.port} ont ${ont.ontId}`,
        `interface gpon ${ont.frame}/${ont.slot}`,
        `ont delete ${ont.port} ${ont.ontId}`,
        'quit',
      ];
  }
}

export function buildOntResetCli(device: NetworkDevice, ont: OntRecord): string[] {
  switch (device.cliDialect) {
    case 'zte-olt':
      return [
        'configure terminal',
        `pon-onu-mng gpon-onu_${ont.frame}/${ont.slot}/${ont.port}:${ont.ontId}`,
        'reboot',
        'exit',
      ];
    case 'fiberhome-olt':
      return ['cd onu', `reboot onu slot ${ont.slot} pon ${ont.port} onu ${ont.ontId}`];
    case 'bdcom-olt':
      return [`gpon reset-onu interface gpon ${ont.frame}/${ont.slot}:${ont.ontId}`];
    default:
      return [
        'enable',
        'config',
        `interface gpon ${ont.frame}/${ont.slot}`,
        `ont reset ${ont.port} ${ont.ontId}`,
        'quit',
      ];
  }
}

export function buildDbaProfileCli(device: NetworkDevice, profile: DbaProfile): string[] {
  if (device.cliDialect === 'zte-olt') {
    let params = `type ${profile.type}`;
    if (profile.type === 1) params += ` fixed ${profile.fixKbps}`;
    else if (profile.type === 2) params += ` assured ${profile.assureKbps}`;
    else if (profile.type === 3) params += ` assured ${profile.assureKbps} maximum ${profile.maxKbps}`;
    else if (profile.type === 4) params += ` maximum ${profile.maxKbps}`;
    else params += ` fixed ${profile.fixKbps} assured ${profile.assureKbps} maximum ${profile.maxKbps}`;
    return ['configure terminal', 'gpon', `profile tcont ${profile.name} ${params}`, 'exit'];
  }

  let cmd = `dba-profile add profile-id ${profile.id} profile-name "${profile.name}" type${profile.type}`;
  if (profile.type === 1) cmd += ` fix ${profile.fixKbps}`;
  else if (profile.type === 2) cmd += ` assure ${profile.assureKbps}`;
  else if (profile.type === 3) cmd += ` assure ${profile.assureKbps} max ${profile.maxKbps}`;
  else if (profile.type === 4) cmd += ` max ${profile.maxKbps}`;
  else cmd += ` fix ${profile.fixKbps} assure ${profile.assureKbps} max ${profile.maxKbps}`;

  return device.cliDialect === 'huawei-olt'
    ? ['enable', 'config', cmd]
    : ['configure terminal', cmd, 'exit'];
}

export function buildSwitchPortCli(device: NetworkDevice, port: SwitchPort): string[] {
  if (device.cliDialect === 'huawei-vrp') {
    const cmds = ['system-view', `interface ${port.name}`];
    cmds.push(port.description ? `description ${port.description}` : 'undo description');
    cmds.push(port.adminUp ? 'undo shutdown' : 'shutdown');
    cmds.push(`port link-type ${port.linkType}`);
    if (port.linkType === 'access') {
      cmds.push(`port default vlan ${port.pvid}`);
    } else if (port.linkType === 'trunk') {
      cmds.push(`port trunk pvid vlan ${port.pvid}`);
      if (port.allowedVlans.length > 0) {
        cmds.push(`port trunk allow-pass vlan ${port.allowedVlans.join(' ')}`);
      }
    } else {
      cmds.push(`port hybrid pvid vlan ${port.pvid}`);
      if (port.allowedVlans.length > 0) {
        cmds.push(`port hybrid tagged vlan ${port.allowedVlans.join(' ')}`);
      }
    }
    cmds.push(port.stpEdge ? 'stp edged-port enable' : 'undo stp edged-port');
    if (port.slotGroup === 'GE') {
      cmds.push(port.poeEnabled ? 'poe enable' : 'undo poe enable');
    }
    cmds.push('quit');
    return cmds;
  }

  if (device.cliDialect === 'mikrotik-ros') {
    return [
      `/interface ethernet set [find default-name=${port.name}] disabled=${port.adminUp ? 'no' : 'yes'} comment="${port.description}"`,
      `/interface bridge port set [find interface=${port.name}] pvid=${port.pvid} edge=${port.stpEdge ? 'yes' : 'no'}`,
      ...(port.slotGroup === 'GE'
        ? [`/interface ethernet poe set ${port.name} poe-out=${port.poeEnabled ? 'auto-on' : 'off'}`]
        : []),
    ];
  }

  if (device.cliDialect === 'juniper-junos') {
    return [
      'configure',
      `set interfaces ${port.name} description "${port.description}"`,
      port.adminUp
        ? `delete interfaces ${port.name} disable`
        : `set interfaces ${port.name} disable`,
      `set interfaces ${port.name} unit 0 family ethernet-switching interface-mode ${port.linkType === 'access' ? 'access' : 'trunk'}`,
      port.linkType === 'access'
        ? `set interfaces ${port.name} unit 0 family ethernet-switching vlan members ${port.pvid}`
        : `set interfaces ${port.name} unit 0 family ethernet-switching vlan members [ ${port.allowedVlans.join(' ')} ]`,
      'commit',
    ];
  }

  if (device.cliDialect === 'nokia-sros') {
    return [
      `configure port ${port.name}`,
      ` description "${port.description}"`,
      ` ethernet mode ${port.linkType === 'access' ? 'access' : 'network'}`,
      port.adminUp ? ' no shutdown' : ' shutdown',
      'exit all',
    ];
  }

  const cmds = ['configure terminal', `interface ${port.name}`];
  cmds.push(port.description ? `description ${port.description}` : 'no description');
  cmds.push(port.adminUp ? 'no shutdown' : 'shutdown');
  if (port.linkType === 'access') {
    cmds.push('switchport mode access', `switchport access vlan ${port.pvid}`);
  } else {
    cmds.push(
      'switchport mode trunk',
      `switchport trunk native vlan ${port.pvid}`,
      `switchport trunk allowed vlan ${port.allowedVlans.join(',')}`
    );
  }
  cmds.push(port.stpEdge ? 'spanning-tree portfast' : 'no spanning-tree portfast');
  if (port.slotGroup === 'GE') {
    cmds.push(port.poeEnabled ? 'power inline auto' : 'power inline never');
  }
  cmds.push('exit');
  return cmds;
}

export function generateRunningConfig(device: NetworkDevice): string {
  const header = [
    `! ${device.vendor} ${device.model}`,
    `! Software: ${device.softwareVersion}`,
    `! Dialect: ${device.cliDialect} | Generated by OptiRoute Console`,
    `!`,
  ];

  const bngBlocks = (device.bngServices ?? []).flatMap((b) =>
    buildBngServiceCreateCli(device, b)
  );
  const natBlocks = (device.natRules ?? []).flatMap((n) =>
    buildNatRuleCreateCli(device, n)
  );

  if (device.type === 'olt') {
    const vlanBlocks = device.vlans.flatMap((v) => buildVlanCreateCli(device, v));
    const dbaBlocks = device.dbaProfiles.flatMap((d) => buildDbaProfileCli(device, d));
    const ontBlocks = device.onts.flatMap((o) =>
      buildOntRegisterCli(device, {
        frame: o.frame,
        slot: o.slot,
        port: o.port,
        ontId: o.ontId,
        sn: o.sn,
        model: o.model,
        description: o.description,
        lineProfileId: o.lineProfileId,
        srvProfileId: o.srvProfileId,
        createServicePort: o.serviceVlan !== null,
        servicePortIdx: o.ontId + 10,
        serviceVlan: o.serviceVlan ?? 100,
        gemPort: o.gemPort,
      })
    );
    return [
      ...header,
      device.cliDialect === 'huawei-olt' ? `sysname ${device.hostname}` : `hostname ${device.hostname}`,
      `!`,
      ...vlanBlocks,
      `!`,
      ...dbaBlocks,
      `!`,
      ...ontBlocks,
      ...(bngBlocks.length ? ['!', '! BNG Services', ...bngBlocks] : []),
      ...(natBlocks.length ? ['!', '! NAT / CGNAT Rules', ...natBlocks] : []),
      `!`,
      `end`,
    ].join('\n');
  }

  const vlanBlocks = device.vlans.flatMap((v) => buildVlanCreateCli(device, v));
  const portBlocks = device.switchPorts.flatMap((p) => buildSwitchPortCli(device, p));
  return [
    ...header,
    device.cliDialect === 'huawei-vrp'
      ? `sysname ${device.hostname}`
      : device.cliDialect === 'mikrotik-ros'
        ? `/system identity set name=${device.hostname}`
        : device.cliDialect === 'juniper-junos'
          ? `set system host-name ${device.hostname}`
          : `hostname ${device.hostname}`,
    `!`,
    ...vlanBlocks,
    ...(bngBlocks.length ? ['!', '! BNG Subscriber Services', ...bngBlocks] : []),
    ...(natBlocks.length ? ['!', '! NAT / CGNAT Rules', ...natBlocks] : []),
    ...(device.type === 'switch' ? ['!', ...portBlocks] : []),
    `!`,
    `end`,
  ].join('\n');
}

export interface CliExecutionResult {
  output: string;
  nextMode: CliMode;
  isError?: boolean;
  updatedDevice?: NetworkDevice;
  clearTerminal?: boolean;
}

export function executeCliCommand(
  rawInput: string,
  device: NetworkDevice,
  currentMode: CliMode
): CliExecutionResult {
  const input = rawInput.trim();
  const lower = input.toLowerCase();

  if (!input) {
    return { output: '', nextMode: currentMode };
  }

  if (lower === 'clear' || lower === 'cls') {
    return { output: '', nextMode: currentMode, clearTerminal: true };
  }

  if (lower === 'help' || lower === '?') {
    const quick = getQuickCommands(device).map((c) => `  ${c}`);
    return {
      output: [
        `${device.vendor} ${device.model} (${device.cliDialect}) CLI Help:`,
        ...quick,
        '  enable / config / configure terminal / system-view / quit / exit',
        '  vlan <id> [smart]                 Create a VLAN in configuration mode',
        '  show subscribers / show services nat / display nat instance',
        '  hostname <name> / sysname <name>  Update device CLI hostname',
        '  clear                             Clear terminal screen',
      ].join('\n'),
      nextMode: currentMode,
    };
  }

  // Privilege & config view transitions
  if (lower === 'enable') {
    return { output: '', nextMode: 'enable' };
  }
  if (
    lower === 'config' ||
    lower === 'configure' ||
    lower === 'configure terminal' ||
    lower === 'conf t' ||
    lower === 'system-view' ||
    lower === 'sys'
  ) {
    return {
      output:
        device.cliDialect === 'huawei-vrp'
          ? 'Enter system view, return user view with Ctrl+Z or return.'
          : 'Enter configuration commands, one per line. End with exit/quit.',
      nextMode: 'config',
    };
  }
  if (lower === 'quit' || lower === 'exit' || lower === 'exit all') {
    if (currentMode === 'config') return { output: '', nextMode: 'enable' };
    return { output: '', nextMode: 'user' };
  }
  if (lower === 'return' || lower === 'end') {
    return { output: '', nextMode: 'enable' };
  }

  // Save / Write / Commit
  if (
    lower === 'save' ||
    lower === 'write' ||
    lower === 'wr' ||
    lower === 'write memory' ||
    lower === 'write all' ||
    lower === 'commit' ||
    lower === 'admin save' ||
    lower.startsWith('/system backup save')
  ) {
    const saved = getSaveCommand(device);
    return {
      output: saved.output,
      nextMode: currentMode,
      updatedDevice: { ...device, unsavedChanges: 0 },
    };
  }

  // Version / System resource
  if (
    lower === 'display version' ||
    lower === 'dis ver' ||
    lower === 'show version' ||
    lower === 'sh ver' ||
    lower === '/system resource print'
  ) {
    return {
      output: [
        `Vendor           : ${device.vendor}`,
        `Product Model    : ${device.model}`,
        `Device Role      : ${device.type.toUpperCase()}`,
        `Hostname         : ${device.hostname}`,
        `Software Version : ${device.softwareVersion}`,
        `CLI Dialect      : ${device.cliDialect}`,
        `Management IP    : ${device.ipAddress} (${device.protocol}:${device.port})`,
        `System Uptime    : ${device.uptime}`,
      ].join('\n'),
      nextMode: currentMode,
    };
  }

  // Running configuration
  if (
    lower.startsWith('display current-config') ||
    lower === 'dis cu' ||
    lower === 'dis cur' ||
    lower.startsWith('show running-config') ||
    lower === 'sh run' ||
    lower === 'show configuration' ||
    lower === 'admin display-config' ||
    lower === '/export'
  ) {
    return {
      output: generateRunningConfig(device),
      nextMode: currentMode,
    };
  }

  // BNG Subscribers & Address Pools across Juniper / Huawei / Cisco / MikroTik / Nokia
  if (
    lower.includes('subscriber') ||
    lower.includes('access-user') ||
    lower.includes('/ppp active') ||
    lower.includes('ip pool') ||
    lower.includes('local pool') ||
    lower.includes('address-assignment')
  ) {
    const services = device.bngServices ?? [];
    if (services.length === 0) {
      return {
        output: 'No BNG subscriber profiles configured yet. Open BNG Services in the GUI to add PPPoE or IPoE profiles.',
        nextMode: currentMode,
      };
    }
    const header = 'Service Profile          Type       Interface   S-VLAN  Pool CIDR         Speed (D/U)  Subs  State';
    const sep = '---------------------------------------------------------------------------------------------------';
    const rows = services.map(
      (s) =>
        `${s.name.slice(0, 23).padEnd(24)} ${s.accessType.padEnd(10)} ${s.accessInterface.padEnd(11)} ${String(s.sVlan).padEnd(7)} ${s.ipPoolCidr.padEnd(17)} ${`${s.downMbps}/${s.upMbps}M`.padEnd(12)} ${String(s.activeSubscribers).padEnd(5)} ${s.enabled ? 'Active' : 'Disabled'}`
    );
    const totalSubs = services.reduce((sum, s) => sum + (s.enabled ? s.activeSubscribers : 0), 0);
    return {
      output: [header, sep, ...rows, `\nTotal Active BNG Subscribers: ${totalSubs}`].join('\n'),
      nextMode: currentMode,
    };
  }

  // NAT / CGNAT Pools & Translations across all brands
  if (
    lower.includes('nat') ||
    lower.includes('cgnat')
  ) {
    const rules = device.natRules ?? [];
    if (rules.length === 0) {
      return {
        output: 'No NAT / CGNAT rules configured yet. Open NAT & CGNAT in the GUI to create NAT rules.',
        nextMode: currentMode,
      };
    }
    const header = 'Rule Name                 Type              Source CIDR        Translated Pool    Outside IF   State';
    const sep = '------------------------------------------------------------------------------------------------------';
    const rows = rules.map(
      (n) =>
        `${n.name.slice(0, 24).padEnd(25)} ${n.natType.padEnd(17)} ${n.sourceCidr.padEnd(18)} ${n.translatedPool.padEnd(18)} ${n.outsideInterface.padEnd(12)} ${n.enabled ? 'Active' : 'Disabled'}`
    );
    return {
      output: [header, sep, ...rows, `\nTotal NAT Rules: ${rules.length}`].join('\n'),
      nextMode: currentMode,
    };
  }

  // VLAN display across dialects
  if (
    lower.startsWith('display vlan') ||
    lower.startsWith('dis vlan') ||
    lower.startsWith('show vlan') ||
    lower === 'sh vlan' ||
    lower === '/interface bridge vlan print'
  ) {
    const header = 'VLAN ID   Type       Name                 Tagged Ports';
    const sep = '--------------------------------------------------------------------';
    const rows = device.vlans.map(
      (v) =>
        `${String(v.id).padEnd(9)} ${v.type.padEnd(10)} ${v.name.slice(0, 19).padEnd(20)} ${v.taggedPorts.join(', ') || '-'}`
    );
    return {
      output: [header, sep, ...rows, `\nTotal VLANs: ${device.vlans.length}`].join('\n'),
      nextMode: currentMode,
    };
  }

  // OLT Commands across Huawei / ZTE / FiberHome / BDCOM / V-SOL
  if (device.type === 'olt') {
    if (
      lower.startsWith('display board') ||
      lower.startsWith('dis board') ||
      lower.startsWith('show card')
    ) {
      const header = 'SlotID  BoardName   Role      Status    Ports  CPU%  Temp(C)';
      const sep = '------------------------------------------------------------';
      const rows = device.boards.map(
        (b) =>
          `${String(b.slot).padEnd(7)} ${b.boardName.padEnd(11)} ${b.role.padEnd(9)} ${b.status.padEnd(9)} ${String(b.ports).padEnd(6)} ${String(b.cpuPercent ?? '-').padEnd(5)} ${b.tempC ?? '-'}`
      );
      return { output: [header, sep, ...rows].join('\n'), nextMode: currentMode };
    }

    if (
      lower.includes('autofind') ||
      lower.includes('uncfg') ||
      lower.includes('discovery') ||
      lower.includes('inactive-onu')
    ) {
      if (device.autofindOnts.length === 0) {
        return { output: 'No unregistered GPON/EPON ONTs found.', nextMode: currentMode };
      }
      const lines = device.autofindOnts.flatMap((af, idx) => [
        `  ----------------------------------------------------------------`,
        `  Number         : ${idx + 1}`,
        `  Port (F/S/P)   : ${af.frame}/${af.slot}/${af.port}`,
        `  ONT/ONU SN     : ${af.sn} (${af.vendorId})`,
        `  Equipment ID   : ${af.equipmentId}`,
        `  Firmware       : ${af.softwareVersion}`,
        `  Discovered     : ${af.discoveredAt}`,
      ]);
      lines.push(`  ----------------------------------------------------------------`);
      lines.push(`  Total discovered ONTs: ${device.autofindOnts.length}`);
      return { output: lines.join('\n'), nextMode: currentMode };
    }

    if (
      lower.includes('ont info') ||
      lower.includes('onu state') ||
      lower.includes('show onu') ||
      lower.includes('active-onu')
    ) {
      const header = 'F/S/P   ONT-ID  SN                 Model      RunState  Rx(dBm)   Description';
      const sep = '------------------------------------------------------------------------------------';
      const rows = device.onts.map(
        (o) =>
          `${`${o.frame}/${o.slot}/${o.port}`.padEnd(7)} ${String(o.ontId).padEnd(7)} ${o.sn.padEnd(18)} ${o.model.padEnd(10)} ${o.status.padEnd(9)} ${(o.rxPowerDbm !== null ? o.rxPowerDbm.toFixed(2) : '--').padEnd(9)} ${o.description}`
      );
      return { output: [header, sep, ...rows, `\nTotal ONTs: ${device.onts.length}`].join('\n'), nextMode: currentMode };
    }

    if (lower.includes('service-port')) {
      const header = 'INDEX  VLAN  F/S/P   ONT  GEM  USER-VLAN  TRANSFORM   STATE';
      const sep = '--------------------------------------------------------------';
      const rows = device.servicePorts.map(
        (s) =>
          `${String(s.index).padEnd(6)} ${String(s.vlanId).padEnd(5)} ${s.fsp.padEnd(7)} ${String(s.ontId).padEnd(4)} ${String(s.gemPort).padEnd(4)} ${String(s.userVlan).padEnd(10)} ${s.tagTransform.padEnd(11)} ${s.state}`
      );
      return { output: [header, sep, ...rows].join('\n'), nextMode: currentMode };
    }
  } else {
    // Switch / BNG interface briefs
    if (
      lower.startsWith('display interface') ||
      lower.startsWith('dis int') ||
      lower.startsWith('show interface') ||
      lower.startsWith('sh int') ||
      lower === 'show port' ||
      lower === '/interface ethernet print'
    ) {
      const header = 'Interface     Admin  Link   Speed  Mode     PVID  Description';
      const sep = '--------------------------------------------------------------------------';
      const rows = device.switchPorts.map(
        (p) =>
          `${p.shortName.padEnd(13)} ${(p.adminUp ? 'Up' : 'Down').padEnd(6)} ${(p.linkUp ? 'Up' : 'Down').padEnd(6)} ${p.speed.padEnd(6)} ${p.linkType.padEnd(8)} ${String(p.pvid).padEnd(5)} ${p.description}`
      );
      return { output: [header, sep, ...rows].join('\n'), nextMode: currentMode };
    }
  }

  // Create VLAN directly via CLI
  const vlanMatch = lower.match(/^vlan\s+(\d+)(?:\s+(smart|standard|mux|super))?$/);
  if (vlanMatch) {
    if (currentMode !== 'config') {
      return {
        output: '% Enter configuration mode first ("config", "configure terminal", or "system-view").',
        nextMode: currentMode,
        isError: true,
      };
    }
    const id = Number(vlanMatch[1]);
    const type: VlanEntry['type'] =
      device.type === 'olt'
        ? ((vlanMatch[2] as VlanEntry['type']) || 'smart')
        : 'common';
    if (id < 1 || id > 4094) {
      return { output: '% Error: VLAN ID must be between 1 and 4094.', nextMode: currentMode, isError: true };
    }
    if (device.vlans.some((v) => v.id === id)) {
      return { output: `Info: VLAN ${id} already exists.`, nextMode: currentMode };
    }
    const newVlan: VlanEntry = {
      id,
      name: `VLAN_${id}`,
      type,
      description: `Created via ${device.vendor} CLI`,
      taggedPorts: [],
      untaggedPorts: [],
    };
    return {
      output: `VLAN ${id} (${type}) created successfully.`,
      nextMode: currentMode,
      updatedDevice: {
        ...device,
        unsavedChanges: device.unsavedChanges + 1,
        vlans: [...device.vlans, newVlan].sort((a, b) => a.id - b.id),
      },
    };
  }

  // Hostname / Sysname change
  const hostMatch = input.match(/^(?:sysname|hostname)\s+([A-Za-z0-9_-]{2,32})$/i);
  if (hostMatch) {
    const newHostname = hostMatch[1];
    return {
      output: `Hostname updated to ${newHostname}.`,
      nextMode: currentMode,
      updatedDevice: {
        ...device,
        hostname: newHostname,
        unsavedChanges: device.unsavedChanges + 1,
      },
    };
  }

  return {
    output: `% Unrecognized command "${input}". Type "help" to list supported ${device.vendor} CLI commands.`,
    nextMode: currentMode,
    isError: true,
  };
}
