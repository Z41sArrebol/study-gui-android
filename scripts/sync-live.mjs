import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const configPath = path.join(root, 'capacitor.config.json');
const apkDir = path.join(root, 'android/app/build/outputs/apk/debug');

function detectLanIp() {
  const manual = process.argv[2]?.trim();
  if (manual) return manual;
  const interfaces = os.networkInterfaces();
  const candidates = [];
  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    if (/loopback|vethernet|wsl|vmware|virtualbox|docker|tailscale|clash|mihomo/i.test(name)) continue;
    for (const item of list) {
      if (item.family !== 'IPv4' || item.internal) continue;
      if (item.address.startsWith('169.254.') || item.address.startsWith('192.168.56.')) continue;
      const priority = /wi-fi|wlan|wireless/i.test(name) ? 0 : 1;
      candidates.push({ name, address: item.address, priority });
    }
  }
  candidates.sort((a, b) => a.priority - b.priority);
  if (!candidates.length) {
    throw new Error('未检测到可用局域网 IP，请手动传入，例如：npm.cmd run live:apk -- 192.168.1.8');
  }
  return candidates[0].address;
}

const ip = detectLanIp();
const url = `http://${ip}:5178`;
const originalText = fs.readFileSync(configPath, 'utf8');
const config = JSON.parse(originalText);
const liveConfig = { ...config, server: { url, cleartext: true } };

console.log(`[live:apk] 调试地址：${url}`);
fs.writeFileSync(configPath, JSON.stringify(liveConfig, null, 2) + '\n', 'utf8');

try {
  const isWin = process.platform === 'win32';
  const npxCmd = isWin ? 'npx.cmd' : 'npx';
  const gradleCmd = isWin ? path.join(root, 'android/gradlew.bat') : path.join(root, 'android/gradlew');

  execFileSync(npxCmd, ['cap', 'sync', 'android'], { cwd: root, stdio: 'inherit', shell: isWin });
  execFileSync(gradleCmd, ['-p', 'android', 'assembleDebug'], { cwd: root, stdio: 'inherit', shell: isWin });

  const apks = fs.readdirSync(apkDir).filter(file => /^studydesk-.*-debug\.apk$/.test(file) && file !== 'studydesk-live-debug.apk');
  if (apks.length) {
    const src = path.join(apkDir, apks[0]);
    const dst = path.join(apkDir, 'studydesk-live-debug.apk');
    fs.copyFileSync(src, dst);
    console.log(`\n[live:apk] 调试壳已生成：${dst}`);
    console.log(`[live:apk] 使用方式：运行 npm.cmd run dev，手机安装并打开该 APK 即可连上 ${url} 实时热更新。`);
  }
} finally {
  fs.writeFileSync(configPath, originalText, 'utf8');
  console.log('[live:apk] 已自动还原 capacitor.config.json，不污染正式配置。');
}
