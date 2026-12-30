import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FolderOpen,
  HardDrive,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Terminal,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import { ResellerBranchRecord } from '../types/ispHub';
import { downloadTextFile } from '../data/initialIspData';

interface BrandPreset {
  brand: string;
  mainPath: string;
  subPath: string;
  onvifPort: number;
  rtspPort: number;
}

const CAMERA_BRAND_PRESETS: BrandPreset[] = [
  { brand: 'Hikvision', mainPath: '/Streaming/Channels/101', subPath: '/Streaming/Channels/102', onvifPort: 80, rtspPort: 554 },
  { brand: 'Dahua', mainPath: '/cam/realmonitor?channel=1&subtype=0', subPath: '/cam/realmonitor?channel=1&subtype=1', onvifPort: 80, rtspPort: 554 },
  { brand: 'Uniview (UNV)', mainPath: '/unicast/c1/s0/live', subPath: '/unicast/c1/s1/live', onvifPort: 80, rtspPort: 554 },
  { brand: 'CP Plus', mainPath: '/cam/realmonitor?channel=1&subtype=0', subPath: '/cam/realmonitor?channel=1&subtype=1', onvifPort: 80, rtspPort: 554 },
  { brand: 'Axis', mainPath: '/axis-media/media.amp', subPath: '/axis-media/media.amp?resolution=640x360', onvifPort: 80, rtspPort: 554 },
  { brand: 'Hanwha Wisenet', mainPath: '/profile2/media.smp', subPath: '/profile3/media.smp', onvifPort: 80, rtspPort: 554 },
  { brand: 'Bosch', mainPath: '/rtsp_tunnel?h26x=4', subPath: '/rtsp_tunnel?h26x=4&line=2', onvifPort: 80, rtspPort: 554 },
  { brand: 'Reolink', mainPath: '/h264Preview_01_main', subPath: '/h264Preview_01_sub', onvifPort: 8000, rtspPort: 554 },
  { brand: 'TP-Link VIGI / Tapo', mainPath: '/stream1', subPath: '/stream2', onvifPort: 2020, rtspPort: 554 },
  { brand: 'Ezviz', mainPath: '/h264/ch1/main/av_stream', subPath: '/h264/ch1/sub/av_stream', onvifPort: 80, rtspPort: 554 },
  { brand: 'Imou', mainPath: '/cam/realmonitor?channel=1&subtype=0', subPath: '/cam/realmonitor?channel=1&subtype=1', onvifPort: 80, rtspPort: 554 },
  { brand: 'Tiandy', mainPath: '/1/1', subPath: '/1/2', onvifPort: 80, rtspPort: 554 },
  { brand: 'Ubiquiti UniFi Protect', mainPath: '/s0', subPath: '/s1', onvifPort: 7447, rtspPort: 7447 },
  { brand: 'Amcrest', mainPath: '/cam/realmonitor?channel=1&subtype=0', subPath: '/cam/realmonitor?channel=1&subtype=1', onvifPort: 80, rtspPort: 554 },
  { brand: 'Provision-ISR', mainPath: '/profile1', subPath: '/profile2', onvifPort: 80, rtspPort: 554 },
  { brand: 'Generic ONVIF', mainPath: '/live/stream1', subPath: '/live/stream2', onvifPort: 80, rtspPort: 554 },
];

interface FtpServerConfig {
  protocol: 'SFTP' | 'FTPS' | 'FTP';
  host: string;
  port: number;
  username: string;
  basePath: string;
  passiveMode: boolean;
  retentionDays: number;
  cctvVlanId: number;
  hlsGatewayBase: string;
}

interface CctvCameraRecord {
  id: string;
  name: string;
  brand: string;
  model: string;
  branchName: string;
  location: string;
  ip: string;
  rtspPort: number;
  onvifPort: number;
  username: string;
  mainPath: string;
  subPath: string;
  webStreamUrl: string;
  ftpEnabled: boolean;
  recordingMode: 'Continuous' | 'Motion' | 'Scheduled';
  status: 'Online' | 'FTP Active' | 'Pending Check' | 'Offline';
}

interface ProbeResult {
  ok: boolean;
  reachable: boolean;
  cloudLimited?: boolean;
  latencyMs: number;
  status?: number;
  contentType?: string;
  banner?: string;
  message: string;
}

const FTP_CFG_KEY = 'optiroute_cctv_ftp_cfg_v1';
const CAM_LIST_KEY = 'optiroute_cctv_cameras_v1';

const DEFAULT_FTP_CFG: FtpServerConfig = {
  protocol: 'SFTP',
  host: '10.60.0.20',
  port: 22,
  username: 'cctv-upload',
  basePath: '/recordings/{branch}/{camera}/{date}/',
  passiveMode: true,
  retentionDays: 30,
  cctvVlanId: 500,
  hlsGatewayBase: 'http://127.0.0.1:8888',
};

const DEFAULT_CAMERAS: CctvCameraRecord[] = [
  {
    id: 'cam-1',
    name: 'HQ-NOC-RACK-01',
    brand: 'Hikvision',
    model: 'DS-2CD2143G2-I',
    branchName: 'HQ Core NOC',
    location: 'Core Server Rack Room',
    ip: '10.60.0.101',
    rtspPort: 554,
    onvifPort: 80,
    username: 'admin',
    mainPath: '/Streaming/Channels/101',
    subPath: '/Streaming/Channels/102',
    webStreamUrl: '',
    ftpEnabled: true,
    recordingMode: 'Continuous',
    status: 'Pending Check',
  },
  {
    id: 'cam-2',
    name: 'HQ-GATE-MAIN',
    brand: 'Dahua',
    model: 'IPC-HDW2431T',
    branchName: 'HQ Core NOC',
    location: 'Main Entrance Gate',
    ip: '10.60.0.102',
    rtspPort: 554,
    onvifPort: 80,
    username: 'admin',
    mainPath: '/cam/realmonitor?channel=1&subtype=0',
    subPath: '/cam/realmonitor?channel=1&subtype=1',
    webStreamUrl: '',
    ftpEnabled: true,
    recordingMode: 'Motion',
    status: 'Pending Check',
  },
  {
    id: 'cam-3',
    name: 'PKR-POP-OLT',
    brand: 'Uniview (UNV)',
    model: 'IPC3614LE',
    branchName: 'Pokhara Branch',
    location: 'POP OLT & Battery Room',
    ip: '10.60.1.101',
    rtspPort: 554,
    onvifPort: 80,
    username: 'admin',
    mainPath: '/unicast/c1/s0/live',
    subPath: '/unicast/c1/s1/live',
    webStreamUrl: '',
    ftpEnabled: true,
    recordingMode: 'Continuous',
    status: 'Pending Check',
  },
  {
    id: 'cam-4',
    name: 'STORE-FIBER-DRUMS',
    brand: 'TP-Link VIGI / Tapo',
    model: 'VIGI C340',
    branchName: 'HQ Core NOC',
    location: 'Warehouse Yard',
    ip: '10.60.0.104',
    rtspPort: 554,
    onvifPort: 2020,
    username: 'admin',
    mainPath: '/stream1',
    subPath: '/stream2',
    webStreamUrl: '',
    ftpEnabled: false,
    recordingMode: 'Motion',
    status: 'Pending Check',
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function isSafeHttpMediaUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function slug(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'cam';
}

interface IspCctvFtpManagerProps {
  branches: ResellerBranchRecord[];
  serverBearerToken?: string | null;
  onOpenLogin?: () => void;
}

export function IspCctvFtpManager({
  branches,
  serverBearerToken,
  onOpenLogin,
}: IspCctvFtpManagerProps) {
  const [ftpCfg, setFtpCfg] = useState<FtpServerConfig>(() => loadJson(FTP_CFG_KEY, DEFAULT_FTP_CFG));
  // Camera & FTP passwords remain strictly in active session memory (never localStorage or server)
  const [ftpPassword, setFtpPassword] = useState('');
  const [cameraPassword, setCameraPassword] = useState('');

  const [cameras, setCameras] = useState<CctvCameraRecord[]>(() => loadJson(CAM_LIST_KEY, DEFAULT_CAMERAS));
  const [syncState, setSyncState] = useState<'local' | 'synced' | 'error'>('local');
  const [syncNote, setSyncNote] = useState('');
  const [lanProbesEnabled, setLanProbesEnabled] = useState(false);

  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('All');
  const [selectedCamId, setSelectedCamId] = useState<string>(DEFAULT_CAMERAS[0].id);
  const [liveModalCam, setLiveModalCam] = useState<CctvCameraRecord | null>(null);
  const [streamQuality, setStreamQuality] = useState<'main' | 'sub'>('sub');
  const [configTab, setConfigTab] = useState<'rtsp' | 'ftp' | 'mediamtx' | 'vlan'>('rtsp');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showFtpSettings, setShowFtpSettings] = useState(false);

  // Live probe states
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [ftpProbe, setFtpProbe] = useState<ProbeResult | null>(null);
  const [camProbes, setCamProbes] = useState<Record<string, ProbeResult>>({});
  const [streamProbe, setStreamProbe] = useState<ProbeResult | null>(null);
  const [ftpSaving, setFtpSaving] = useState(false);
  const [ftpSavedMsg, setFtpSavedMsg] = useState('');

  // Optional local video/image preview file inside Watch Live (stays strictly in browser memory)
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [localPreviewIsImage, setLocalPreviewIsImage] = useState(false);
  const localFileInputRef = useRef<HTMLInputElement>(null);

  // Add Camera Form
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState(CAMERA_BRAND_PRESETS[0].brand);
  const [newModel, setNewModel] = useState('');
  const [newBranch, setNewBranch] = useState(branches[0]?.name ?? 'HQ Core NOC');
  const [newLocation, setNewLocation] = useState('');
  const [newIp, setNewIp] = useState('10.60.0.110');
  const [newUser, setNewUser] = useState('admin');
  const [newWebUrl, setNewWebUrl] = useState('');

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string> | null> => {
    if (serverBearerToken) {
      return { Authorization: `Bearer ${serverBearerToken}` };
    }
    if (auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        if (token) return { 'X-Firebase-Id-Token': token };
      } catch {
        return null;
      }
    }
    return null;
  }, [serverBearerToken]);

  const loadFromServer = useCallback(async () => {
    const headers = await getAuthHeaders();
    if (!headers) {
      setSyncState('local');
      setSyncNote('Sign in to sync cameras across devices and run live port/stream tests.');
      return;
    }
    try {
      const res = await fetch('/api/cctv/state', { headers });
      if (!res.ok) {
        setSyncState('local');
        setSyncNote('Sign in to enable live server sync and connectivity testing.');
        return;
      }
      const data = await res.json();
      if (Array.isArray(data.cameras) && data.cameras.length > 0) {
        setCameras(data.cameras as CctvCameraRecord[]);
      }
      if (data.ftpConfig && typeof data.ftpConfig === 'object') {
        setFtpCfg(data.ftpConfig as FtpServerConfig);
      }
      setLanProbesEnabled(Boolean(data.privateLanProbesEnabled));
      setSyncState('synced');
      setSyncNote(
        data.privateLanProbesEnabled
          ? 'Synced with local server · Real LAN camera & FTP TCP testing active'
          : 'Synced with server · Public HTTPS stream tests active (LAN IPs need local server)'
      );
    } catch {
      setSyncState('error');
      setSyncNote('Could not reach backend server.');
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void loadFromServer();
  }, [loadFromServer]);

  useEffect(() => {
    try { localStorage.setItem(FTP_CFG_KEY, JSON.stringify(ftpCfg)); } catch { /* ignore */ }
  }, [ftpCfg]);

  useEffect(() => {
    try { localStorage.setItem(CAM_LIST_KEY, JSON.stringify(cameras)); } catch { /* ignore */ }
  }, [cameras]);

  useEffect(() => {
    if (!liveModalCam) {
      setStreamProbe(null);
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
        setLocalPreviewUrl(null);
      }
      return;
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setLiveModalCam(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [liveModalCam, localPreviewUrl]);

  const filteredCameras = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cameras.filter((cam) => {
      if (brandFilter !== 'All' && cam.brand !== brandFilter) return false;
      if (!q) return true;
      return (
        cam.name.toLowerCase().includes(q) ||
        cam.brand.toLowerCase().includes(q) ||
        cam.model.toLowerCase().includes(q) ||
        cam.branchName.toLowerCase().includes(q) ||
        cam.location.toLowerCase().includes(q) ||
        cam.ip.toLowerCase().includes(q)
      );
    });
  }, [brandFilter, cameras, search]);

  const selectedCam = cameras.find((c) => c.id === selectedCamId) ?? cameras[0] ?? DEFAULT_CAMERAS[0];

  function buildRtspUrl(cam: CctvCameraRecord, quality: 'main' | 'sub', revealSecret = false): string {
    const path = quality === 'main' ? cam.mainPath : cam.subPath;
    const pwdPart = revealSecret && cameraPassword ? encodeURIComponent(cameraPassword) : '<CAM_PASSWORD>';
    return `rtsp://${encodeURIComponent(cam.username)}:${pwdPart}@${cam.ip}:${cam.rtspPort}${path}`;
  }

  async function saveCameraToServer(cam: CctvCameraRecord) {
    const headers = await getAuthHeaders();
    if (!headers) return;
    try {
      await fetch('/api/cctv/cameras', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(cam),
      });
    } catch {
      // keep local state if offline
    }
  }

  async function handleSaveFtpToServer() {
    setFtpSavedMsg('');
    const headers = await getAuthHeaders();
    if (!headers) {
      setFtpSavedMsg('Saved locally (sign in to sync to server).');
      return;
    }
    setFtpSaving(true);
    try {
      const res = await fetch('/api/cctv/ftp', {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(ftpCfg),
      });
      const data = await res.json();
      if (!res.ok) {
        setFtpSavedMsg(data?.error || 'Could not save storage settings.');
      } else {
        setFtpSavedMsg('Saved to server (password stays session-only).');
      }
    } catch {
      setFtpSavedMsg('Network error saving to server.');
    } finally {
      setFtpSaving(false);
    }
  }

  async function runProbe(
    key: string,
    payload: { targetType: 'camera' | 'ftp' | 'stream'; host?: string; port?: number; url?: string }
  ): Promise<ProbeResult | null> {
    const headers = await getAuthHeaders();
    if (!headers) {
      return {
        ok: false,
        reachable: false,
        latencyMs: 0,
        message: 'Sign in first so the server can run a real live connectivity test.',
      };
    }
    setTestingKey(key);
    try {
      const res = await fetch('/api/cctv/test', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          reachable: false,
          latencyMs: 0,
          message: data?.error || 'Probe rejected by server.',
        };
      }
      return data as ProbeResult;
    } catch {
      return {
        ok: false,
        reachable: false,
        latencyMs: 0,
        message: 'Could not reach server test endpoint.',
      };
    } finally {
      setTestingKey(null);
    }
  }

  async function handleTestFtp() {
    const result = await runProbe('ftp', {
      targetType: 'ftp',
      host: ftpCfg.host,
      port: ftpCfg.port,
    });
    if (result) setFtpProbe(result);
  }

  async function handleTestCamera(cam: CctvCameraRecord) {
    const result = await runProbe(`cam-${cam.id}`, {
      targetType: 'camera',
      host: cam.ip,
      port: cam.rtspPort,
    });
    if (!result) return;
    setCamProbes((prev) => ({ ...prev, [cam.id]: result }));
    if (result.reachable) {
      const updated: CctvCameraRecord = {
        ...cam,
        status: cam.ftpEnabled ? 'FTP Active' : 'Online',
      };
      setCameras((prev) => prev.map((c) => (c.id === cam.id ? updated : c)));
      void saveCameraToServer(updated);
    } else if (!result.cloudLimited) {
      const updated: CctvCameraRecord = { ...cam, status: 'Offline' };
      setCameras((prev) => prev.map((c) => (c.id === cam.id ? updated : c)));
      void saveCameraToServer(updated);
    }
  }

  async function handleTestStreamUrl(url: string) {
    const result = await runProbe('stream', { targetType: 'stream', url });
    if (result) setStreamProbe(result);
  }

  function handleAddCamera(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newIp.trim()) return;
    const preset = CAMERA_BRAND_PRESETS.find((p) => p.brand === newBrand) ?? CAMERA_BRAND_PRESETS[CAMERA_BRAND_PRESETS.length - 1];
    const cleanWebUrl = newWebUrl.trim();
    const record: CctvCameraRecord = {
      id: `cam-${Date.now()}`,
      name: newName.trim().toUpperCase(),
      brand: preset.brand,
      model: newModel.trim() || 'ONVIF IP Cam',
      branchName: newBranch,
      location: newLocation.trim() || 'Site Area',
      ip: newIp.trim(),
      rtspPort: preset.rtspPort,
      onvifPort: preset.onvifPort,
      username: newUser.trim() || 'admin',
      mainPath: preset.mainPath,
      subPath: preset.subPath,
      webStreamUrl: cleanWebUrl && isSafeHttpMediaUrl(cleanWebUrl) ? cleanWebUrl : '',
      ftpEnabled: true,
      recordingMode: 'Continuous',
      status: 'Pending Check',
    };
    setCameras((prev) => [record, ...prev]);
    setSelectedCamId(record.id);
    void saveCameraToServer(record);
    setNewName('');
    setNewModel('');
    setNewLocation('');
    setNewWebUrl('');
    setShowAddForm(false);
  }

  function toggleFtp(id: string) {
    setCameras((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const updated: CctvCameraRecord = {
          ...c,
          ftpEnabled: !c.ftpEnabled,
          status: !c.ftpEnabled ? 'FTP Active' : 'Pending Check',
        };
        void saveCameraToServer(updated);
        return updated;
      })
    );
  }

  async function removeCamera(id: string) {
    setCameras((prev) => prev.filter((c) => c.id !== id));
    if (liveModalCam?.id === id) setLiveModalCam(null);
    const headers = await getAuthHeaders();
    if (!headers) return;
    try {
      await fetch(`/api/cctv/cameras/${encodeURIComponent(id)}`, { method: 'DELETE', headers });
    } catch {
      // ignore
    }
  }

  const generatedConfig = useMemo(() => {
    if (configTab === 'ftp') {
      return [
        `# ${ftpCfg.protocol} CCTV Recording Server Configuration`,
        `# Target: ${ftpCfg.protocol.toLowerCase()}://${ftpCfg.username}:<FTP_PASSWORD>@${ftpCfg.host}:${ftpCfg.port}${ftpCfg.basePath}`,
        `# Retention: ${ftpCfg.retentionDays} days · Passive Mode: ${ftpCfg.passiveMode ? 'ON' : 'OFF'}`,
        '',
        '# Docker SFTP/FTP server (run on your local storage server)',
        'services:',
        '  cctv-storage:',
        ftpCfg.protocol === 'SFTP'
          ? '    image: atmoz/sftp:latest'
          : '    image: fauria/vsftpd:latest',
        '    container_name: optiroute-cctv-ftp',
        '    restart: unless-stopped',
        '    ports:',
        ftpCfg.protocol === 'SFTP'
          ? `      - "${ftpCfg.port}:22"`
          : `      - "${ftpCfg.port}:21"\n      - "21100-21110:21100-21110"`,
        '    volumes:',
        '      - ./cctv-recordings:/home/' + ftpCfg.username + '/recordings',
        '',
        '# Auto-prune recordings older than retention period (Linux cron)',
        `0 3 * * * find /srv/cctv-recordings -type f -mtime +${ftpCfg.retentionDays} -delete`,
      ].join('\n');
    }

    if (configTab === 'mediamtx') {
      return [
        '# MediaMTX RTSP -> Browser HLS/WebRTC Gateway (docker-compose snippet)',
        '# Converts ANY brand RTSP camera into a browser-playable URL for "Watch Live"',
        'paths:',
        ...cameras.slice(0, 6).map((c) =>
          [
            `  ${slug(c.name)}:`,
            `    source: ${buildRtspUrl(c, 'sub', false)}`,
            '    sourceOnDemand: yes',
          ].join('\n')
        ),
        '',
        '# After starting MediaMTX on your local server:',
        `# Paste this into a camera's Web Stream URL to watch live in browser:`,
        `# ${ftpCfg.hlsGatewayBase.replace(/\/+$/, '')}/${slug(selectedCam.name)}/index.m3u8`,
      ].join('\n');
    }

    if (configTab === 'vlan') {
      return [
        `# MikroTik RouterOS — Isolate CCTV VLAN ${ftpCfg.cctvVlanId} (Zero Public Internet Access)`,
        `/interface vlan add name=vlan-cctv-${ftpCfg.cctvVlanId} vlan-id=${ftpCfg.cctvVlanId} interface=bridge-lan`,
        `/ip address add address=10.60.0.1/24 interface=vlan-cctv-${ftpCfg.cctvVlanId}`,
        `/ip firewall filter add chain=forward in-interface=vlan-cctv-${ftpCfg.cctvVlanId} dst-address=${ftpCfg.host} protocol=tcp dst-port=${ftpCfg.port},21100-21110 action=accept comment="Allow CCTV -> Local FTP/SFTP"`,
        `/ip firewall filter add chain=forward in-interface=vlan-cctv-${ftpCfg.cctvVlanId} out-interface-list=WAN action=drop comment="Block CCTV Direct Internet Exposure"`,
        `/ip firewall filter add chain=forward in-interface=vlan-mgmt dst-address=10.60.0.0/24 protocol=tcp dst-port=554,80,443,2020,8000 action=accept comment="Allow NOC Viewing RTSP/ONVIF"`,
      ].join('\n');
    }

    return [
      `# All-Brand RTSP & ONVIF Endpoints — ${selectedCam.name} (${selectedCam.brand} ${selectedCam.model})`,
      `Main Stream (HD) : ${buildRtspUrl(selectedCam, 'main', false)}`,
      `Sub Stream (Live): ${buildRtspUrl(selectedCam, 'sub', false)}`,
      `ONVIF Endpoint   : http://${selectedCam.ip}:${selectedCam.onvifPort}/onvif/device_service`,
      `FTP Upload Path  : ${ftpCfg.protocol.toLowerCase()}://${ftpCfg.username}@${ftpCfg.host}:${ftpCfg.port}${ftpCfg.basePath.replace('{branch}', slug(selectedCam.branchName)).replace('{camera}', slug(selectedCam.name)).replace('{date}', new Date().toISOString().slice(0, 10))}`,
      '',
      '# Test live stream locally with VLC or ffplay:',
      `ffplay -rtsp_transport tcp "${buildRtspUrl(selectedCam, 'sub', false)}"`,
      '',
      '# Enable real LAN TCP testing on your local office server (.env):',
      'ALLOW_PRIVATE_LAN_PROBES=true',
    ].join('\n');
  }, [cameras, configTab, ftpCfg, selectedCam]);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleLocalFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    const url = URL.createObjectURL(file);
    setLocalPreviewIsImage(file.type.startsWith('image/'));
    setLocalPreviewUrl(url);
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Executive Dark Hero */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 md:p-7 flex flex-wrap items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-300">
            <Video className="w-3.5 h-3.5" />
            All-Brand Surveillance &amp; Storage
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            CCTV Camera Fleet, FTP Server &amp; Watch Live
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Supports 16+ brands (Hikvision, Dahua, Uniview, CP Plus, Axis, Hanwha, Reolink, TP-Link VIGI/Tapo, Ezviz, Imou, Bosch, Tiandy, UniFi, Amcrest, Generic ONVIF) with real server sync, live TCP/HTTPS connectivity checks, FTP/SFTP config export, and Watch Live player.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Camera
        </button>
      </div>

      {/* Live Server Sync & Honest Mode Status Banner */}
      <div className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
        syncState === 'synced'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-amber-50 border-amber-200 text-amber-950'
      }`}>
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="w-4 h-4 shrink-0" />
          <span className="truncate">
            <strong>{syncState === 'synced' ? 'Backend Connected:' : 'Local Mode:'}</strong>{' '}
            {syncNote || 'Loading backend status...'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {syncState !== 'synced' && onOpenLogin && (
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-3 py-1 bg-slate-900 text-white rounded-md font-medium hover:bg-slate-800 cursor-pointer"
            >
              Sign In to Sync &amp; Test
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadFromServer()}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded-md text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Refresh
          </button>
        </div>
      </div>

      {/* 3-Step Quick Guide */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-bold inline-flex items-center justify-center">1</span>
            <span>Pick brand &amp; <strong>Add Camera</strong></span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-bold inline-flex items-center justify-center">2</span>
            <span>Save &amp; <strong>Test FTP/SFTP</strong></span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-rose-700 text-white text-[10px] font-bold inline-flex items-center justify-center">3</span>
            <span>Click <strong>Watch Live</strong> or <strong>Test Port</strong></span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowFtpSettings((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-100 text-slate-800 cursor-pointer"
        >
          {showFtpSettings ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {showFtpSettings ? 'Hide Storage Setup' : 'Edit & Test FTP/SFTP'}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Registered Cameras</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">{cameras.length}</div>
          <div className="text-[11px] text-slate-500">{CAMERA_BRAND_PRESETS.length} brand templates</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">FTP / SFTP Active</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-emerald-700 tabular-nums">
            {cameras.filter((c) => c.ftpEnabled).length}
          </div>
          <div className="text-[11px] text-slate-500">{ftpCfg.protocol} · {ftpCfg.retentionDays}d retention</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Live Probe Mode</div>
          <div className="mt-1 text-lg font-semibold text-sky-700">
            {lanProbesEnabled ? 'LAN + HTTPS Live' : 'HTTPS Live (Cloud)'}
          </div>
          <div className="text-[11px] text-slate-500">
            {lanProbesEnabled ? 'Local server TCP ready' : 'Set ALLOW_PRIVATE_LAN_PROBES on local server'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">CCTV Security VLAN</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">VLAN {ftpCfg.cctvVlanId}</div>
          <div className="text-[11px] text-emerald-700 inline-flex items-center gap-1">
            <Lock className="w-3 h-3" /> Session-only passwords
          </div>
        </div>
      </div>

      {/* Add Camera Form */}
      {showAddForm && (
        <form onSubmit={handleAddCamera} className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs items-end">
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Camera Name *</span>
            <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="POP-TOWER-01" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Brand Preset (All Brands)</span>
            <select value={newBrand} onChange={(e) => setNewBrand(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
              {CAMERA_BRAND_PRESETS.map((p) => <option key={p.brand} value={p.brand}>{p.brand}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Model</span>
            <input value={newModel} onChange={(e) => setNewModel(e.target.value)} placeholder="DS-2CD2143G2" className="w-full px-3 py-2 border border-slate-300 rounded-md" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Branch</span>
            <select value={newBranch} onChange={(e) => setNewBranch(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
              {branches.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Camera IP / Host *</span>
            <input required value={newIp} onChange={(e) => setNewIp(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Location</span>
            <input value={newLocation} onChange={(e) => setNewLocation(e.target.value)} placeholder="Server Room / Gate" className="w-full px-3 py-2 border border-slate-300 rounded-md" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Camera Username</span>
            <input value={newUser} onChange={(e) => setNewUser(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Web Stream URL (Optional HTTP/S)</span>
            <input value={newWebUrl} onChange={(e) => setNewWebUrl(e.target.value)} placeholder="https://.../live.mp4 or MJPEG" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <div className="md:col-span-4 flex justify-end">
            <button type="submit" className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-md cursor-pointer">
              Save Camera
            </button>
          </div>
        </form>
      )}

      {/* FTP / SFTP Recording Server Config (Collapsible) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowFtpSettings((v) => !v)}
          className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <div className="flex flex-wrap items-center gap-2">
            <HardDrive className="w-4 h-4 text-slate-800" />
            <h2 className="text-sm font-semibold text-slate-900">FTP / SFTP Storage Server Access</h2>
            <span className="text-[11px] font-mono text-slate-500">
              {ftpCfg.protocol}://{ftpCfg.host}:{ftpCfg.port} · {ftpCfg.retentionDays}d
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Session-only passwords
            </span>
            {showFtpSettings ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </div>
        </button>

        {showFtpSettings && (
          <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Protocol</span>
                <select
                  value={ftpCfg.protocol}
                  onChange={(e) => {
                    const protocol = e.target.value as 'SFTP' | 'FTPS' | 'FTP';
                    setFtpCfg({ ...ftpCfg, protocol, port: protocol === 'SFTP' ? 22 : 21 });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
                >
                  <option value="SFTP">SFTP (Recommended · Encrypted)</option>
                  <option value="FTPS">FTPS (TLS)</option>
                  <option value="FTP">FTP (LAN VLAN Only)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Storage Server Host / IP</span>
                <input value={ftpCfg.host} onChange={(e) => setFtpCfg({ ...ftpCfg, host: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Port</span>
                <input type="number" value={ftpCfg.port} onChange={(e) => setFtpCfg({ ...ftpCfg, port: Number(e.target.value) || 22 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">FTP Username</span>
                <input value={ftpCfg.username} onChange={(e) => setFtpCfg({ ...ftpCfg, username: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">FTP Password (Session Only)</span>
                <input type="password" value={ftpPassword} onChange={(e) => setFtpPassword(e.target.value)} autoComplete="new-password" placeholder="Not stored on server" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Default Camera Password (Session Only)</span>
                <input type="password" value={cameraPassword} onChange={(e) => setCameraPassword(e.target.value)} autoComplete="new-password" placeholder="Used only on Copy" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Retention (Days)</span>
                <input type="number" value={ftpCfg.retentionDays} onChange={(e) => setFtpCfg({ ...ftpCfg, retentionDays: Number(e.target.value) || 30 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">HLS Gateway Base URL</span>
                <input value={ftpCfg.hlsGatewayBase} onChange={(e) => setFtpCfg({ ...ftpCfg, hlsGatewayBase: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => void handleSaveFtpToServer()}
                disabled={ftpSaving}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-md disabled:opacity-50 cursor-pointer"
              >
                {ftpSaving ? 'Saving...' : 'Save Storage Settings'}
              </button>
              <button
                type="button"
                onClick={() => void handleTestFtp()}
                disabled={testingKey === 'ftp'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-medium rounded-md disabled:opacity-50 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" />
                {testingKey === 'ftp' ? 'Testing Port...' : `Test ${ftpCfg.protocol} Connection`}
              </button>
              {ftpSavedMsg && <span className="text-[11px] text-slate-600">{ftpSavedMsg}</span>}
            </div>

            {ftpProbe && (
              <div className={`p-3 rounded-lg border text-xs ${
                ftpProbe.reachable
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : ftpProbe.cloudLimited
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-red-50 border-red-200 text-red-900'
              }`}>
                {ftpProbe.message}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Camera Grid + Export Config */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search camera, branch, brand..." className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white w-56" />
            </div>
            <select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white">
              <option value="All">All Brands ({CAMERA_BRAND_PRESETS.length})</option>
              {CAMERA_BRAND_PRESETS.map((p) => <option key={p.brand} value={p.brand}>{p.brand}</option>)}
            </select>
          </div>

          {filteredCameras.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-2">
              <div className="text-sm font-medium text-slate-800">No matching cameras</div>
              <p className="text-xs text-slate-500">Try clearing your search or selecting All Brands.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setBrandFilter('All');
                }}
                className="mt-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredCameras.map((cam) => {
                const selected = cam.id === selectedCam.id;
                const probe = camProbes[cam.id];
                return (
                  <article
                    key={cam.id}
                    onClick={() => setSelectedCamId(cam.id)}
                    className={`bg-white border rounded-xl p-4 space-y-3 cursor-pointer transition-colors ${
                      selected ? 'border-slate-900 ring-1 ring-slate-900/10' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-900">
                          <Camera className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                          <span className="truncate">{cam.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{cam.brand} · {cam.model}</div>
                      </div>
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold shrink-0 ${
                        cam.ftpEnabled
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        {cam.ftpEnabled ? 'FTP ON' : 'FTP OFF'}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-600 space-y-0.5">
                      <div><strong className="text-slate-800">{cam.branchName}</strong> — {cam.location}</div>
                      <div className="font-mono text-slate-500">{cam.ip}:{cam.rtspPort} · {cam.recordingMode}</div>
                    </div>

                    {probe && (
                      <div className={`px-2.5 py-1.5 rounded text-[11px] border ${
                        probe.reachable
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : probe.cloudLimited
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-red-50 border-red-200 text-red-800'
                      }`}>
                        {probe.message}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLiveModalCam(cam)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded-md cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          Watch Live
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTestCamera(cam)}
                          disabled={testingKey === `cam-${cam.id}`}
                          className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium border border-slate-300 rounded-md hover:bg-slate-50 text-slate-700 disabled:opacity-50 cursor-pointer"
                          title="Run real TCP port test on camera IP:port"
                        >
                          <Activity className="w-3 h-3" />
                          {testingKey === `cam-${cam.id}` ? 'Testing...' : 'Test'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyText(`rtsp-${cam.id}`, buildRtspUrl(cam, 'sub', true))}
                          className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium border border-slate-300 rounded-md hover:bg-slate-50 text-slate-700 cursor-pointer"
                          title="Copy RTSP URL for VLC or ffplay"
                        >
                          {copiedId === `rtsp-${cam.id}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          {copiedId === `rtsp-${cam.id}` ? 'Copied' : 'RTSP'}
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleFtp(cam.id)}
                          className="px-2 py-1 text-[11px] border border-slate-300 rounded hover:bg-slate-50 text-slate-700 cursor-pointer"
                        >
                          {cam.ftpEnabled ? 'Pause FTP' : 'Enable FTP'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeCamera(cam.id)}
                          className="p-1.5 border border-slate-200 rounded hover:bg-red-50 cursor-pointer"
                          title="Remove camera"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-600" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="bg-slate-900 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {([['rtsp', 'RTSP / ONVIF'], ['ftp', 'FTP Server'], ['mediamtx', 'RTSP→Web'], ['vlan', 'VLAN Rules']] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setConfigTab(id)} className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${configTab === id ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => void copyText('cctv', generatedConfig)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-200 border border-slate-700 rounded hover:text-white cursor-pointer">
                {copiedId === 'cctv' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedId === 'cctv' ? 'Copied' : 'Copy'}
              </button>
              <button type="button" onClick={() => downloadTextFile(`cctv-${configTab}-${slug(selectedCam.name)}.txt`, generatedConfig)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-white bg-rose-700 hover:bg-rose-600 rounded cursor-pointer">
                <Download className="w-3 h-3" />
                Download
              </button>
            </div>
          </div>

          <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 text-[11px] text-slate-600 flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-slate-500" />
            Selected: <strong className="font-mono text-slate-900">{selectedCam.name}</strong> ({selectedCam.brand})
          </div>

          <pre className="p-4 bg-slate-950 text-emerald-300 text-[11px] font-mono overflow-x-auto leading-relaxed flex-1 min-h-[360px]">
            {generatedConfig}
          </pre>
        </section>
      </div>

      {/* Watch Live Modal */}
      {liveModalCam && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          onClick={() => setLiveModalCam(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold flex items-center gap-2">
                  <Server className="w-4 h-4 text-rose-400" />
                  Watch Live — {liveModalCam.name}
                </div>
                <div className="text-[11px] text-slate-300">
                  {liveModalCam.brand} {liveModalCam.model} · {liveModalCam.branchName} · {liveModalCam.ip}
                </div>
              </div>
              <button type="button" onClick={() => setLiveModalCam(null)} className="p-1.5 rounded hover:bg-white/10 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {localPreviewUrl ? (
                <div className="rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center">
                  {localPreviewIsImage ? (
                    <img src={localPreviewUrl} alt={liveModalCam.name} className="w-full h-full object-contain" />
                  ) : (
                    <video src={localPreviewUrl} controls autoPlay muted playsInline className="w-full h-full" />
                  )}
                </div>
              ) : liveModalCam.webStreamUrl && isSafeHttpMediaUrl(liveModalCam.webStreamUrl) ? (
                <div className="rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center">
                  {/\.(mjpg|mjpeg|jpg|jpeg|png)(\?|$)/i.test(liveModalCam.webStreamUrl) ? (
                    <img src={liveModalCam.webStreamUrl} alt={liveModalCam.name} className="w-full h-full object-contain" />
                  ) : (
                    <video src={liveModalCam.webStreamUrl} controls autoPlay muted playsInline className="w-full h-full" />
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-slate-950 text-slate-200 p-6 space-y-3 text-xs border border-slate-800">
                  <div className="text-sm font-semibold text-white">Ready to Play — Choose How to Connect</div>
                  <p className="text-slate-300 leading-relaxed">
                    Browsers cannot open raw <code className="font-mono text-amber-300">rtsp://</code> sockets directly. You can:
                    (1) Paste an HTTP/HTTPS camera stream or <strong>MediaMTX</strong> gateway URL below,
                    (2) Copy the RTSP URL into VLC/ffplay, or
                    (3) Test playback immediately with a local recorded CCTV clip.
                  </p>
                  <div className="pt-1">
                    <input
                      ref={localFileInputRef}
                      type="file"
                      accept="video/*,image/*"
                      onChange={handleLocalFilePick}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => localFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white text-slate-900 font-medium hover:bg-slate-100 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Open Local Video / Snapshot to Test Player
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button type="button" onClick={() => setStreamQuality('sub')} className={`px-3 py-1 rounded border cursor-pointer ${streamQuality === 'sub' ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-300 text-slate-700'}`}>
                  Sub Stream (Fast)
                </button>
                <button type="button" onClick={() => setStreamQuality('main')} className={`px-3 py-1 rounded border cursor-pointer ${streamQuality === 'main' ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-300 text-slate-700'}`}>
                  Main Stream (HD)
                </button>
                <button
                  type="button"
                  onClick={() => void handleTestCamera(liveModalCam)}
                  disabled={testingKey === `cam-${liveModalCam.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 text-slate-800 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5" />
                  {testingKey === `cam-${liveModalCam.id}` ? 'Testing...' : 'Test Camera Port'}
                </button>
                <button
                  type="button"
                  onClick={() => void copyText('rtsp-live', buildRtspUrl(liveModalCam, streamQuality, true))}
                  className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-medium cursor-pointer"
                >
                  {copiedId === 'rtsp-live' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'rtsp-live' ? 'RTSP Copied' : 'Copy RTSP URL'}
                </button>
              </div>

              {camProbes[liveModalCam.id] && (
                <div className={`p-2.5 rounded-lg border text-[11px] ${
                  camProbes[liveModalCam.id].reachable
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : camProbes[liveModalCam.id].cloudLimited
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : 'bg-red-50 border-red-200 text-red-900'
                }`}>
                  {camProbes[liveModalCam.id].message}
                </div>
              )}

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-800 break-all">
                {buildRtspUrl(liveModalCam, streamQuality, false)}
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={liveModalCam.webStreamUrl}
                    onChange={(e) => {
                      const next = e.target.value;
                      const updated = { ...liveModalCam, webStreamUrl: next };
                      setLiveModalCam(updated);
                      setCameras((prev) => prev.map((c) => (c.id === liveModalCam.id ? updated : c)));
                      setStreamProbe(null);
                    }}
                    placeholder="Optional browser stream URL (https://.../stream.mp4 or MJPEG)"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const gatewayUrl = `${ftpCfg.hlsGatewayBase.replace(/\/+$/, '')}/${slug(liveModalCam.name)}/index.m3u8`;
                      const updated = { ...liveModalCam, webStreamUrl: gatewayUrl };
                      setLiveModalCam(updated);
                      setCameras((prev) => prev.map((c) => (c.id === liveModalCam.id ? updated : c)));
                      void saveCameraToServer(updated);
                    }}
                    className="px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    Use MediaMTX URL
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTestStreamUrl(liveModalCam.webStreamUrl)}
                    disabled={!liveModalCam.webStreamUrl.trim() || testingKey === 'stream'}
                    className="px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    {testingKey === 'stream' ? 'Probing...' : 'Test Stream'}
                  </button>
                </div>
                {liveModalCam.webStreamUrl.trim() && !isSafeHttpMediaUrl(liveModalCam.webStreamUrl) && (
                  <p className="text-[11px] text-amber-700">
                    Enter a valid <code className="font-mono">http://</code> or <code className="font-mono">https://</code> video stream URL to play inside the browser.
                  </p>
                )}
                {streamProbe && (
                  <div className={`p-2.5 rounded-lg border text-[11px] ${
                    streamProbe.reachable
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : streamProbe.cloudLimited
                        ? 'bg-amber-50 border-amber-200 text-amber-950'
                        : 'bg-red-50 border-red-200 text-red-900'
                  }`}>
                    {streamProbe.message}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
