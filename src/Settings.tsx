import { useState } from 'react';
import { CloudOff, Download, Link2, RefreshCw, ShieldCheck } from 'lucide-react';
import { isConfigured, loadSyncConfig, saveSyncConfig, type SyncConfig } from './api';
import { dailyKey, dateKey, downloadJson, loadDailyQuestions, loadDayNotes, loadTasks, notesKey, problemsKey, readStorage, todayKey, usageKey, writeStorage } from './data';
import { progressKey, type CourseProgress } from './CourseDetail';
import { ledgerKey, type Ledger } from './ledger';
import { PageHeader } from './Workspace';
import { GlassSelect } from './GlassControls';
import { GlassMenu } from './LongPress';
import GlassToast from './GlassToast';

type SyncSettings = { endpoint: string; deviceName: string; conflict: 'newest' | 'ask' };
export default function Settings() {
  const [settings, setSettings] = useState<SyncSettings>(() => readStorage('study-mobile:sync-settings:v1', { endpoint: '', deviceName: '我的 Android 手机', conflict: 'ask' }));
  const [sync, setSync] = useState<SyncConfig>(loadSyncConfig);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState('');
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<Record<string, unknown> | null>(null);
  function save() { writeStorage('study-mobile:sync-settings:v1', settings); setMessage('设置已保存在本机。'); }
  async function testConnection() {
    setTesting(true);
    setTestResult('');
    try {
      const url = sync.endpoint.replace(/\/$/, '') + '/api/health';
      const response = await fetch(url, { headers: { 'x-parry-token': sync.token } });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      setTestResult('服务在线：' + data.mode + ' 模式。此检查不验证访问凭据。');
    } catch (error) {
      setTestResult('连接失败：' + (error instanceof Error ? error.message : '未知错误'));
    } finally {
      setTesting(false);
    }
  }
  function saveSync() {
    saveSyncConfig(sync);
    setMessage('云端凭据已保存。');
  }
  function exportData() {
    downloadJson(`学习台备份-${dateKey()}.json`, { version: 1, exportedAt: new Date().toISOString(), tasks: loadTasks(), dayNotes: loadDayNotes(), courseProgress: readStorage<CourseProgress>(progressKey, {}), dailyQuestions: loadDailyQuestions(), dsProgress: readStorage(problemsKey, {}), ledger: readStorage<Ledger | null>(ledgerKey, null), usageReports: readStorage(usageKey, {}), syncSettings: settings });
  }
  async function importData(file: File) {
    try {
      const data = JSON.parse(await file.text()) as Record<string, unknown>;
      if (data.version !== 1 || !Array.isArray(data.tasks)) { setMessage('这个文件不是学习台 v1 备份。'); return; }
      setPendingBackup(data);
    } catch {
      setMessage('备份文件读取失败，请选择有效的 JSON 备份。');
    }
  }
  function restoreBackup() {
    if (!pendingBackup) return;
    const keys: Record<string, string> = { tasks: todayKey, dayNotes: notesKey, courseProgress: progressKey, dailyQuestions: dailyKey, dsProgress: problemsKey, ledger: ledgerKey, usageReports: usageKey };
    for (const [field, key] of Object.entries(keys)) if (field in pendingBackup) writeStorage(key, pendingBackup[field]);
    setMessage('备份已导入，即将刷新页面。'); setTimeout(() => location.reload(), 600);
  }
  return <div className="workspace-page"><PageHeader title="同步与数据" subtitle="管理设备连接和本机备份" back="today"/>
    <section className="sync-status"><span className="sync-icon"><CloudOff size={27}/></span><div><h2>{isConfigured() ? '云端凭据已保存' : '本机数据已就绪'}</h2><p>当前修改仍保存在本机，双端自动同步尚未接入。</p></div><span>{isConfigured() ? '待接入' : '已迁移'}</span></section>
    <section className="settings-section"><h2><Link2 size={18}/>云端同步</h2><label>服务地址<input type="url" value={sync.endpoint} placeholder="https://z41sarrebol.cn/study-sync" onChange={event => setSync({ ...sync, endpoint: event.target.value })}/></label><label>访问凭据<input type="password" value={sync.token} placeholder="电脑端 identity token" onChange={event => setSync({ ...sync, token: event.target.value })}/></label><button className="primary-button" onClick={saveSync}>保存云端凭据</button><button className="secondary-button" onClick={testConnection} disabled={testing}>{testing ? '测试中…' : '检查服务状态'}</button></section>
    <section className="settings-section"><h2><RefreshCw size={18}/>同步偏好</h2><div className="setting-row"><span><strong>手动同步</strong><small>双端同步功能尚未接入</small></span><button disabled>立即同步</button></div><label>记录冲突时<GlassSelect label="记录冲突时" value={settings.conflict} options={[{ value: 'ask', label: '保留两端并让我选择' }, { value: 'newest', label: '采用最近修改的记录' }]} onChange={conflict => setSettings({ ...settings, conflict: conflict as SyncSettings['conflict'] })}/></label><button className="secondary-button" onClick={save}>保存同步偏好</button></section>
    <section className="settings-section"><h2><ShieldCheck size={18}/>本机备份</h2><p>备份包含今日事项、课程进度、做题记录、账本和使用报告。笔记目前为内置只读内容，不重复打包。</p><button className="primary-button" onClick={exportData}><Download size={16}/>导出全部数据</button><button className="secondary-button" onClick={() => setImporting(!importing)}>从备份恢复</button>{importing && <input className="backup-file" type="file" accept=".json,application/json" aria-label="选择备份文件" onChange={event => { const file = event.target.files?.[0]; if (file) void importData(file); }}/>}</section>
    {message && <GlassToast message={message} onDismiss={() => setMessage('')}/>}
    {testResult && <GlassToast message={testResult} tone={testResult.startsWith('服务在线') ? 'success' : 'error'} onDismiss={() => setTestResult('')}/>}
    {pendingBackup && <GlassMenu title="从备份恢复数据？" description="导入会覆盖当前手机上的对应数据，原有数据请先导出备份。" onClose={() => setPendingBackup(null)} actions={[{ label: '取消', onSelect: () => {} }, { label: '确认覆盖并恢复', danger: true, onSelect: restoreBackup }]}/>}
  </div>;
}
