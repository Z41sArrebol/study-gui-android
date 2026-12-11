import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const port = Number(process.argv[2]) || 5178;
const intervalMs = 3000;

function findAdb() {
  const isWin = process.platform === 'win32';
  const exe = isWin ? 'adb.exe' : 'adb';
  const localProps = path.join(root, 'android/local.properties');
  if (fs.existsSync(localProps)) {
    const match = fs.readFileSync(localProps, 'utf8').match(/^sdk\.dir=(.+)$/m);
    if (match) {
      const sdkDir = match[1].trim().replace(/\\:/g, ':');
      const candidate = path.join(sdkDir, 'platform-tools', exe);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  const fallbacks = [
    process.env.ANDROID_HOME && path.join(process.env.ANDROID_HOME, 'platform-tools', exe),
    process.env.ANDROID_SDK_ROOT && path.join(process.env.ANDROID_SDK_ROOT, 'platform-tools', exe),
    isWin && 'C:\\Android\\Sdk\\platform-tools\\adb.exe',
  ].filter(Boolean);
  for (const candidate of fallbacks) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return exe;
}

const adb = findAdb();
let lastState = '';

function now() {
  return new Date().toTimeString().slice(0, 8);
}

function runAdb(args) {
  return execFileSync(adb, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function checkOnce() {
  try {
    const devicesOut = runAdb(['devices']);
    const online = devicesOut
      .split(/\r?\n/)
      .slice(1)
      .some(line => /\tdevice\s*$/.test(line));

    if (!online) {
      if (lastState !== 'offline') {
        console.log(`[${now()}] 未检测到已授权手机，等待数据线重连…`);
        lastState = 'offline';
      }
      return;
    }

    const reverseList = runAdb(['reverse', '--list']);
    if (!reverseList.includes(`tcp:${port}`)) {
      runAdb(['reverse', `tcp:${port}`, `tcp:${port}`]);
      console.log(`[${now()}] 隧道已自动恢复：手机 ${port} -> 电脑 ${port}`);
      lastState = 'connected';
      return;
    }

    if (lastState !== 'connected') {
      console.log(`[${now()}] 手机已连接，${port} 端口隧道正常。`);
      lastState = 'connected';
    }
  } catch (error) {
    if (lastState !== 'error') {
      console.log(`[${now()}] adb 检查异常，稍后自动重试：${error instanceof Error ? error.message.split('\n')[0] : '未知错误'}`);
      lastState = 'error';
    }
  }
}

console.log(`[live:watch] 开始守护 USB 端口映射（端口 ${port}，每 ${intervalMs / 1000} 秒检查，Ctrl+C 退出）`);
checkOnce();
if (process.argv.includes('--once')) process.exit(0);
setInterval(checkOnce, intervalMs);
