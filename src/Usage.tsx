import { useEffect, useState } from 'react';
import { BarChart3, Check, Clock3, Download, Info, Smartphone } from 'lucide-react';
import { dateKey, readStorage, usageKey, writeStorage } from './data';
import { exportJsonFile } from './exportFile';
import GlassToast from './GlassToast';
import { PageHeader } from './Workspace';

export type UsageApp = { packageName: string; label: string; minutes: number; category?: 'entertainment' | 'study' | 'mixed' | 'other' };
type UsageReport = { date: string; totalMinutes: number; apps: UsageApp[]; updatedAt: string };
type AndroidBridge = { getUsageReports?: () => string; requestUsageAccess?: () => void };
const labels = { entertainment: '娱乐', study: '学习', mixed: '混合', other: '其他' };
export default function Usage() {
  const [reports, setReports] = useState<Record<string, UsageReport>>(() => readStorage(usageKey, {}));
  const [selected, setSelected] = useState(dateKey());
  const [message, setMessage] = useState('');
  const report = reports[selected];
  const days = Array.from({ length: 7 }, (_, index) => { const date = new Date(); date.setDate(date.getDate() - 6 + index); return dateKey(date); });
  const bridge = (window as Window & { StudyAndroid?: AndroidBridge }).StudyAndroid;
  function loadNative() {
    if (!bridge?.getUsageReports) { setMessage('当前安装包暂未接入 Android 使用统计，仍可查看已有历史报告。'); return; }
    let nativeReports: Record<string, UsageReport>;
    try {
      nativeReports = JSON.parse(bridge.getUsageReports()) as Record<string, UsageReport>;
    } catch {
      setMessage('读取到的使用统计格式无法识别，请稍后再试。');
      return;
    }
    const merged = Object.fromEntries(Object.entries(nativeReports).map(([date, nativeReport]) => [date, {
      ...nativeReport,
      apps: nativeReport.apps.map(app => ({ ...app, category: reports[date]?.apps.find(saved => saved.packageName === app.packageName)?.category ?? app.category })),
    }]));
    // 按日期增量覆盖，保留历史日期；同日保留已手动分类的应用。
    const next = { ...reports, ...merged };
    try {
      writeStorage(usageKey, next);
    } catch {
      setMessage('使用报告未能保存，请检查浏览器存储空间后重试。');
      return;
    }
    setReports(next);
    setMessage('已读取手机使用记录。');
  }
  useEffect(() => { if (bridge?.getUsageReports) loadNative(); }, []);
  function categorize(packageName: string, category: UsageApp['category']) {
    if (!report) return;
    const next = { ...reports, [selected]: { ...report, apps: report.apps.map(app => app.packageName === packageName ? { ...app, category } : app) } };
    try {
      writeStorage(usageKey, next);
    } catch {
      setMessage('分类未能保存，请检查浏览器存储空间后重试。');
      return;
    }
    setReports(next);
  }
  const maxMinutes = report ? Math.max(...report.apps.map(item => item.minutes), 1) : 1;
  const entertainment = report?.apps.filter(app => app.category === 'entertainment').reduce((sum, app) => sum + app.minutes, 0) ?? 0;
  const study = report?.apps.filter(app => app.category === 'study').reduce((sum, app) => sum + app.minutes, 0) ?? 0;
  return <div className="workspace-page"><PageHeader title="手机使用报告" subtitle="看见时间去向，再决定如何安排" back="today"/>
    <div className="usage-days">{days.map(date => <button key={date} className={date === selected ? 'active' : ''} onClick={() => setSelected(date)}><span>{['日', '一', '二', '三', '四', '五', '六'][new Date(`${date}T12:00:00`).getDay()]}</span><strong>{Number(date.slice(8))}</strong></button>)}</div>
    {report ? <><section className="usage-total"><span>屏幕使用时长</span><strong>{Math.floor(report.totalMinutes / 60)}<small>小时</small>{report.totalMinutes % 60}<small>分钟</small></strong><p>{selected === dateKey() ? '今天' : selected} · {report.apps.length} 个应用</p><div className="usage-comparison"><span><i className="mint"/>学习 {study} 分钟</span><span><i className="amber"/>娱乐 {entertainment} 分钟</span></div></section>
      <section className="usage-insight"><h2><BarChart3 size={18}/>今日分析</h2><p>{entertainment > report.totalMinutes * .5 ? '娱乐应用占用超过一半的使用时间。可以先从单次最长使用时段开始调整。' : study > entertainment ? '学习类应用的使用时间高于娱乐应用，保持你现在的节奏。' : '娱乐与学习时长可进一步分类，完整标记后会得到更准确的分析。'}</p><span>使用时长只衡量屏幕时间，不直接代表学习效果。</span></section>
      <section className="usage-apps"><h2>应用使用排行</h2>{[...report.apps].sort((a, b) => b.minutes - a.minutes).map(app => <div className="usage-app" key={app.packageName}><div><span className="app-letter">{app.label.slice(0, 1)}</span><span><strong>{app.label}</strong><small>{app.minutes} 分钟</small></span><b>{report.totalMinutes > 0 ? Math.round(app.minutes / report.totalMinutes * 100) : 0}%</b></div><div className="usage-track"><i style={{ width: `${app.minutes / maxMinutes * 100}%` }}/></div><div className="usage-categories" aria-label={`${app.label}分类`}>{(['study', 'entertainment', 'mixed'] as const).map(category => <button key={category} className={app.category === category ? 'active' : ''} onClick={() => categorize(app.packageName, category)}>{app.category === category && <Check size={11}/>} {labels[category]}</button>)}</div></div>)}</section></> : <section className="usage-empty"><span><Smartphone size={30}/></span><h2>还没有这一天的使用数据</h2>{bridge?.getUsageReports || bridge?.requestUsageAccess ? <p>Android 端通过系统使用情况访问权限读取时长，无需 Root。授权后会显示总时长、应用排行和近 7 天趋势。</p> : <p>当前安装包暂未接入 Android 使用统计，仍可查看已有历史报告。</p>}{bridge?.requestUsageAccess && <button className="primary-button" onClick={() => bridge.requestUsageAccess?.()}>授予使用情况访问权限</button>}{bridge?.getUsageReports && <button className="text-button" onClick={loadNative}>读取已有报告</button>}<div className="permission-note"><Info size={16}/><span>系统设置路径通常是“设置 → 应用 → 特殊应用权限 → 使用情况访问”。具体名称可能因手机系统而异。</span></div></section>}
    <section className="usage-trend"><h2><Clock3 size={18}/>近 7 天趋势</h2><div role="img" aria-label={`近 7 天每天使用时长：${days.map(date => `${Number(date.slice(8))} 日 ${reports[date]?.totalMinutes ?? 0} 分钟`).join('，')}`}>{days.map(date => <span key={date}><em>{reports[date]?.totalMinutes ?? 0}</em><i style={{ height: `${Math.max(3, (reports[date]?.totalMinutes ?? 0) / Math.max(...days.map(day => reports[day]?.totalMinutes ?? 0), 1) * 90)}px` }}/><small>{Number(date.slice(8))} 日</small></span>)}</div></section>
    {message && <GlassToast message={message} onDismiss={() => setMessage('')}/>}
    {report && <button className="secondary-button" onClick={() => { void exportJsonFile(`手机使用报告-${selected}.json`, report).then(result => setMessage(result.message)); }}><Download size={16}/>导出这一天的报告</button>}
  </div>;
}
