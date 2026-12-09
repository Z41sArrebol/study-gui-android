import { useEffect, useState, type FormEvent } from 'react';
import { Check, ExternalLink, Flame, Plus, RefreshCw } from 'lucide-react';
import { dailyKey, dateKey, loadDailyQuestions, shiftDate, writeStorage, type DailyQuestion, type DailyStatus } from './data';
import GlassToast from './GlassToast';
import { PageHeader } from './Workspace';
import { FloatingDatePicker } from './DatePickers';

const statuses: { value: DailyStatus; label: string }[] = [{ value: 'self', label: '自行完成' }, { value: 'solution', label: '辅助完成' }, { value: 'skipped', label: '题解跳过' }];
export default function Daily() {
  const [questions, setQuestions] = useState(loadDailyQuestions);
  const [selected, setSelected] = useState(dateKey);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [manual, setManual] = useState(false);
  const [formError, setFormError] = useState('');
  const [title, setTitle] = useState('');
  const [id, setId] = useState('');
  const [url, setUrl] = useState('');
  const record = questions[selected];
  const completed = Object.values(questions).filter(item => item.status);
  const todayDone = Boolean(questions[dateKey()]?.status);
  let streak = 0;
  let cursor = todayDone ? dateKey() : shiftDate(dateKey(), -1);
  while (questions[cursor]?.status) { streak += 1; cursor = shiftDate(cursor, -1); }

  function save(next: Record<string, DailyQuestion>) {
    try { writeStorage(dailyKey, next); setQuestions(next); setMessage(''); }
    catch { setMessage('打卡未能保存，请检查浏览器存储空间。'); }
  }
  function mark(status: DailyStatus) {
    if (!record) return;
    save({ ...questions, [selected]: { ...record, status: record.status === status ? null : status, updatedAt: new Date().toISOString() } });
  }
  async function refresh() {
    setLoading(true); setMessage('');
    try {
      const response = await fetch('https://leetcode.cn/graphql/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operationName: 'dailyQuestion', query: 'query dailyQuestion { todayRecord { question { questionFrontendId titleSlug title translatedTitle difficulty } } }', variables: {} }) });
      if (!response.ok) throw new Error();
      const body = await response.json();
      const question = body.data?.todayRecord?.[0]?.question;
      if (!question?.questionFrontendId) throw new Error();
      const today = dateKey();
      const next: DailyQuestion = { date: today, questionId: question.questionFrontendId, title: question.translatedTitle || question.title, slug: question.titleSlug, difficulty: question.difficulty, url: `https://leetcode.cn/problems/${question.titleSlug}/`, status: questions[today]?.status ?? null };
      save({ ...questions, [today]: next }); setSelected(today); setManual(false);
    } catch { setMessage('题目暂时未能获取。可在电脑端同步题目，或手动补录。'); }
    finally { setLoading(false); }
  }
  useEffect(() => { if (!questions[dateKey()]) void refresh(); }, []);
  function addManual(event: FormEvent) {
    event.preventDefault();
    if (!id.trim() || !title.trim()) {
      setFormError('题号和题目名称都要填写。');
      return;
    }
    if (url.trim() && !/^https?:\/\/\S+$/i.test(url.trim())) {
      setFormError('题目链接需要以 http:// 或 https:// 开头。');
      return;
    }
    save({ ...questions, [selected]: { date: selected, questionId: id.trim(), title: title.trim(), url: url.trim() || `https://leetcode.cn/problemset/?search=${encodeURIComponent(id.trim())}`, difficulty: 'Medium', status: record?.status ?? null } });
    setManual(false); setTitle(''); setId(''); setUrl(''); setFormError('');
  }
  return <div className="workspace-page">
    <PageHeader title="每日一题" subtitle="做一道，留下一道痕迹" back="today" action={<button className="round-button" aria-label="获取今日题目" disabled={loading} onClick={() => void refresh()}><RefreshCw size={18} className={loading ? 'spin' : ''}/></button>}/>
    <section className="daily-hero"><span className="eyebrow">{selected}</span>{record ? <><h2><small>{record.questionId}.</small> {record.title}</h2><span className={`difficulty ${record.difficulty.toLowerCase()}`}>{record.difficulty === 'Easy' ? '简单' : record.difficulty === 'Hard' ? '困难' : '中等'}</span><div className="daily-statuses">{statuses.map(status => <button className={record.status === status.value ? `active ${status.value}` : ''} key={status.value} onClick={() => mark(status.value)}>{record.status === status.value && <Check size={14}/>} {status.label}</button>)}</div><a className="question-link" href={record.url ?? `https://leetcode.cn/problems/${record.slug}/`} target="_blank" rel="noreferrer">去力扣做题 <ExternalLink size={15}/></a></> : <><h2>这一天还没有题目</h2><p>获取今日题目，或补录一道已经完成的题。</p><button className="primary-button" onClick={() => setManual(!manual)}><Plus size={16}/>补录题目</button></>}</section>
    {manual && <form className="manual-question" noValidate onSubmit={addManual}><h3>补录每日一题</h3><div className="manual-date-field"><span>日期</span><FloatingDatePicker value={selected} onChange={setSelected}/></div><label>题号<input value={id} onChange={event => { setId(event.target.value); setFormError(''); }} placeholder="如 1"/></label><label>题目名称<input value={title} onChange={event => { setTitle(event.target.value); setFormError(''); }} placeholder="如 两数之和"/></label><label>题目链接 <small>选填</small><input type="url" value={url} onChange={event => { setUrl(event.target.value); setFormError(''); }} placeholder="https://leetcode.cn/problems/…"/></label><button className="primary-button" type="submit">保存题目</button></form>}
    {formError && <GlassToast message={formError} tone="error" onDismiss={() => setFormError('')}/>}
    {message && <GlassToast message={message} tone="error" onDismiss={() => setMessage('')}/>}
    <div className="daily-metrics"><div><strong>{completed.length}</strong><span>累计打卡</span></div><div><strong>{streak}</strong><span>连续天数</span></div><div><strong>{completed.filter(item => item.status === 'self').length}</strong><span>自行完成</span></div><div><Flame size={23}/><span>{todayDone ? '今天已打卡' : '今天待打卡'}</span></div></div>
    <section className="daily-history"><h2>打卡记录</h2>{Object.values(questions).sort((a, b) => b.date.localeCompare(a.date)).map(item => <button key={item.date} onClick={() => { setSelected(item.date); setManual(false); }}><span>{item.date.slice(5)}</span><span><strong>{item.questionId}. {item.title}</strong><small>{item.status ? statuses.find(status => status.value === item.status)?.label : '未打卡'}</small></span><span className={item.status ? 'history-dot done' : 'history-dot'}/></button>)}</section>
  </div>;
}
