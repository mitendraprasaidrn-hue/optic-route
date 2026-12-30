# OptiRoute Console — Ubuntu स्टेप-बाइ-स्टेप पूर्ण गाइड (नेपाली)

यो गाइड एउटा साधारण अपरेटरले पनि सानोभन्दा सानो चरण नछुटाई **Ubuntu 22.04 / 24.04 LTS** सर्भरमा पूरा ISP सिस्टम इन्स्टल गर्न, सर्भिस चलाउन, **TR-069 (GenieACS)** जोड्न र **FreeRADIUS** कनेक्ट गर्न बनाइएको हो।

---

## भाग १: सर्भर तयार गर्ने र इन्स्टलेसन

### चरण १: Ubuntu अपडेट गर्नुहोस्
```bash
sudo apt update && sudo apt upgrade -y
```

### चरण २: प्रोजेक्ट फोल्डर `/opt/optiroute` मा राख्नुहोस्
ZIP वा Git बाट प्रोजेक्ट `/opt/optiroute` भित्र राख्नुहोस्, अनि भित्र जानुहोस्:
```bash
cd /opt/optiroute
ls -la
```
त्यहाँ `install.sh`, `ubuntu-isp-stack.sh`, `server.ts`, `package.json` देखिनुपर्छ।

### चरण ३: एक कमान्डले पूरा ISP स्ट्याक इन्स्टल गर्नुहोस्
आफ्नो डोमेन र अफिस LAN रेन्ज राख्नुहोस् (उदाहरण: `192.168.10.0/24` वा `10.0.0.0/8`):
```bash
sudo bash ubuntu-isp-stack.sh noc.yourisp.com.np 10.0.0.0/8
```

### चरण ४: बनेका पासवर्डहरू सुरक्षित हेर्नुहोस्
```bash
sudo cat /opt/optiroute-stack/secrets/generated-credentials.env
```
यहाँ `RADIUS_DB_PASS`, `RADIUS_CLIENT_SECRET`, र `SFTP_PASS` सेभ भएको हुन्छ (अरूलाई नदेखाउनुहोस्)।

### चरण ५: OptiRoute को `.env` फाइल सेट गर्नुहोस्
```bash
sudo nano /opt/optiroute/.env
```
यी लाइनहरू थप्नुहोस्/मिलाउनुहोस् (Ctrl+O → Enter → Ctrl+X ले सेभ):
```env
ADMIN_USERNAME=admin
ADMIN_PASSWORD=तपाईंको_बलियो_पासवर्ड
TRUST_PROXY=true
ALLOW_PRIVATE_LAN_PROBES=true

RADIUS_HOST=127.0.0.1
RADIUS_AUTH_PORT=1812
RADIUS_ACCT_PORT=1813
MEDIAMTX_API_URL=http://127.0.0.1:9997
MEDIAMTX_HLS_URL=http://127.0.0.1:8888
GENIEACS_NBI_URL=http://127.0.0.1:7557
```
अनि सुरक्षित अनुमति दिनुहोस् र रिस्टार्ट गर्नुहोस्:
```bash
sudo chmod 600 /opt/optiroute/.env
sudo pm2 restart optiroute --update-env
```

---

## भाग २: सबै सर्भिस कसरी चलाउने र जाँच गर्ने?

### क) OptiRoute Console
```bash
sudo pm2 status
curl -s http://127.0.0.1:3000/api/admin-auth/status
```

### ख) Docker कन्टेनरहरू (MediaMTX, CCTV SFTP, GenieACS, MongoDB)
```bash
sudo docker ps
```
रिस्टार्ट गर्नुपरे:
```bash
sudo docker compose -f /opt/optiroute-stack/docker-compose.isp.yml restart
```

### ग) MediaMTX (CCTV RTSP → Browser Watch Live)
1. OptiRoute → **CCTV, FTP & Watch Live → RTSP→Web** बाट पाथ कपी गर्नुहोस्।
2. फाइल खोलेर पेस्ट गर्नुहोस्:
   ```bash
   sudo nano /opt/optiroute-stack/mediamtx/mediamtx.yml
   ```
3. रिस्टार्ट गर्नुहोस्:
   ```bash
   sudo docker compose -f /opt/optiroute-stack/docker-compose.isp.yml restart mediamtx
   ```
4. OptiRoute → **Docker UI Dashboard → Live Ubuntu ISP Services → Check Live Services** थिचेर **HLS** लिङ्क कपी गरी **Watch Live** भित्र पेस्ट गर्नुहोस्।

### घ) Firewall (UFW) अन गर्ने
पहिले SSH खुला छ कि पक्का गर्नुहोस्, अनि मात्र enable गर्नुहोस्:
```bash
sudo ufw status
sudo ufw allow OpenSSH
sudo ufw enable
```

---

## भाग ३: FreeRADIUS कसरी सेटअप र MikroTik/BNG सँग कनेक्ट गर्ने?

### चरण १: SQL पासवर्ड FreeRADIUS मा राख्नुहोस्
`generated-credentials.env` बाट `RADIUS_DB_PASS` कपी गर्नुहोस्, अनि:
```bash
sudo nano /etc/freeradius/3.0/mods-available/sql
```
यी मानहरू मिलाउनुहोस्:
* `driver = "rlm_sql_mysql"`
* `dialect = "mysql"`
* `server = "localhost"`
* `port = 3306`
* `login = "radius"`
* `password = "<RADIUS_DB_PASS>"`
* `radius_db = "radius"`

### चरण २: FreeRADIUS रिस्टार्ट र टेस्ट युजर थप्ने
```bash
sudo systemctl restart freeradius
sudo systemctl status freeradius
```
टेस्ट युजर थप्न MariaDB मा जानुहोस्:
```bash
sudo mysql -u root radius
```
```sql
INSERT INTO radcheck (username, attribute, op, value)
VALUES ('testuser1', 'Cleartext-Password', ':=', 'TestPass123');

INSERT INTO radreply (username, attribute, op, value)
VALUES ('testuser1', 'Mikrotik-Rate-Limit', '=', '100M/100M');
EXIT;
```
लोकल टेस्ट गर्नुहोस्:
```bash
radtest testuser1 TestPass123 127.0.0.1 0 <RADIUS_CLIENT_SECRET>
```
`Access-Accept` आयो भने FreeRADIUS १००% चल्यो!

### चरण ३: MikroTik (BNG/NAS) सँग कनेक्ट गर्ने
WinBox / SSH मा पेस्ट गर्नुहोस् (`<UBUNTU_IP>` = Ubuntu सर्भरको लोकल आईपी, `<SECRET>` = `RADIUS_CLIENT_SECRET`):
```text
/radius add service=ppp,hotspot,dhcp address=<UBUNTU_IP> secret=<SECRET> authentication-port=1812 accounting-port=1813 timeout=3000ms
/radius incoming set accept=yes port=3799
/ppp aaa set use-radius=yes accounting=yes interim-update=5m
```
अब `testuser1` ले PPPoE डायल गर्दा FreeRADIUS बाट Login र `100M/100M` स्पिड अटो लाग्छ!

---

## भाग ४: TR-069 (GenieACS) ONT/राउटरमा कसरी हाल्ने?

### चरण १: GenieACS Web UI खोल्नुहोस् (आफ्नो Windows PC बाट SSH Tunnel)
Windows Command Prompt / PowerShell मा चलाउनुहोस्:
```powershell
ssh -L 3001:127.0.0.1:3001 root@<UBUNTU_IP>
```
ब्राउजरमा **`http://localhost:3001`** खोल्नुहोस् (सुरुमा Admin Wizard पूरा गर्नुहोस्)।

### चरण २: ONT / राउटरमा TR-069 (CWMP) URL हाल्ने
कस्टमरको ONT (Huawei, ZTE, TP-Link, Tenda आदि) को Web Admin → **Application / Management → TR-069 / CWMP** मा:
* **Periodic Inform:** `Enable`
* **Inform Interval:** `300` (सेकेन्ड)
* **ACS URL:** `http://<UBUNTU_IP>:7547/`
* **ACS Username / Password:** खाली वा GenieACS मा सेट गरेको क्रेडेन्सियल
* **Connection Request Port:** `7547` वा डिफल्ट राखी **Save / Apply** गर्नुहोस्।

### चरण ३: OptiRoute भित्र हेर्ने र रिबुट गर्ने
1. ५–१० सेकेन्डमा ONT GenieACS मा *Online* देखिन्छ।
2. OptiRoute → **Docker UI Dashboard → Live Ubuntu ISP Services → Check Live Services** थिच्नुहोस्।
3. **GenieACS (TR-069)** कार्डमा ONT सूची र **`Reboot`** बटन तुरुन्तै चल्छ!

---

## भाग ५: IP Phone (Asterisk PBX) जोड्न
1. OptiRoute → **IP Phone & Branch PBX** बाट `pjsip.conf` र `extensions.conf` डाउनलोड गर्नुहोस्।
2. Ubuntu को `/etc/asterisk/` मा पेस्ट गर्नुहोस्।
3. रिलोड गर्नुहोस्:
   ```bash
   sudo asterisk -rx "core reload"
   sudo asterisk -rx "pjsip show endpoints"
   ```
4. IP Phone वा Zoiper/MicroSIP मा `<UBUNTU_IP>`, एक्सटेन्सन र पासवर्ड राखी कल टेस्ट गर्नुहोस्।

---

**स्वामित्व / Ownership:** यो सफ्टवेयर **मितेन्द्र प्रसाई (Mitendra Prasai)** ले डिजाइन गरेको हो र यसको सम्पूर्ण स्वामित्व तथा अधिकार **मितेन्द्र प्रसाई** मा निहित छ। (`© Mitendra Prasai — All Rights Reserved`)
