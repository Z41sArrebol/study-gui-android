import { useState } from 'react';
import { CloudOff, Download, Link2, ShieldCheck } from 'lucide-react';
import { isConfigured, loadSyncConfig, saveSyncConfig, type SyncConfig } from './api';
import { backupFilename, buildBackupPayload, restoreBackupAtomic, validateBackupPayload, type BackupPayload } from './backup';
import { exportJsonFile } from './exportFile';
import { PageHeader } from './Workspace';
import { GlassMenu } from './LongPress';
import GlassToast from './GlassToast';

export default function Settings() {
  const [sync, setSync] = useState<SyncConfig>(loadSyncConfig);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState('');
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  async function testConnection() {
    setTesting(true);
    setTestResult('');
    try {
      const endpoint = sync.endpoint.trim();
      if (!/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/.test(endpoint)) throw new Error('请先填写以 http:// 或 https:// 开头的服务地址');
      const url = endpoint.replace(/\/$/, '') + '/api/health';
      const response = await fetch(url);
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
    try {
      saveSyncConfig(sync);
      setMessage('云端凭据已保存。');
    } catch {
      setMessage('凭据未能保存，请检查浏览器存储空间后重试。');
    }
  }
  async function exportData() {
    const result = await exportJsonFile(backupFilename(), buildBackupPayload());
    setMessage(result.ok ? result.message : `备份导出失败：${result.message}`);
  }
  async function importData(file: File) {
    try {
      const data = JSON.parse(await file.text()) as unknown;
      if (!validateBackupPayload(data)) { setMessage('这个文件不是有效的学习台 v1 备份。'); return; }
      setPendingBackup(data);
    } catch {
      setMessage('备份文件读取失败，请选择有效的 JSON 备份。');
    }
  }
  function restoreBackup() {
    if (!pendingBackup) return;
    setPendingBackup(null);
    const result = restoreBackupAtomic(pendingBackup);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setMessage('备份已导入，即将刷新页面。');
    setTimeout(() => location.reload(), 600);
  }
  return <div className="workspace-page"><PageHeader title="同步与数据" subtitle="管理设备连接和本机备份" back="today"/>
    <section className="sync-status"><span className="sync-icon"><CloudOff size={27}/></span><div><h2>{isConfigured() ? '云端凭据已保存' : '本机数据已就绪'}</h2><p>当前修改仍保存在本机，双端自动同步尚未接入。</p></div><span>{isConfigured() ? '待接入' : '已迁移'}</span></section>
    <section className="settings-section"><h2><Link2 size={18}/>云端同步</h2><label>服务地址<input type="url" value={sync.endpoint} placeholder="https://z41sarrebol.cn/study-sync" onChange={event => setSync({ ...sync, endpoint: event.target.value })}/></label><label>访问凭据<input type="password" value={sync.token} placeholder="电脑端 identity token" onChange={event => setSync({ ...sync, token: event.target.value })}/></label><button className="primary-button" onClick={saveSync}>保存云端凭据</button><button className="secondary-button" onClick={testConnection} disabled={testing}>{testing ? '测试中…' : '检查服务状态'}</button></section>
    <section className="settings-section"><h2>同步状态</h2><p className="settings-note">自动同步与冲突处理尚未接入，当前所有数据仅保存在本机；请先通过下方备份功能手动迁移。</p></section>
    <section className="settings-section"><h2><ShieldCheck size={18}/>本机备份</h2><p>备份包含今日事项、课程进度、做题记录、账本和使用报告。笔记目前为内置只读内容，不重复打包。</p><button className="primary-button" onClick={exportData}><Download size={16}/>导出全部数据</button><button className="secondary-button" onClick={() => setImporting(!importing)}>从备份恢复</button>{importing && <input className="backup-file" type="file" accept=".json,application/json" aria-label="选择备份文件" onChange={event => { const file = event.target.files?.[0]; if (file) void importData(file); }}/>}</section>
    {message && <GlassToast message={message} onDismiss={() => setMessage('')}/>}
    {testResult && <GlassToast message={testResult} tone={testResult.startsWith('服务在线') ? 'success' : 'error'} onDismiss={() => setTestResult('')}/>}
    {pendingBackup && <GlassMenu title="从备份恢复数据？" description="导入会覆盖当前手机上的对应数据，原有数据请先导出备份。" onClose={() => setPendingBackup(null)} actions={[{ label: '取消', onSelect: () => {} }, { label: '确认覆盖并恢复', danger: true, onSelect: restoreBackup }]}/>}
  </div>;
}
