import { useState } from 'react';
import GlassToast from './GlassToast';
import { dateKey, loadDayNotes, notesKey, writeStorage } from './data';
import { PageHeader, ToolLinks } from './Workspace';
import { FloatingDatePicker } from './DatePickers';

export default function Tools() {
  const [notes, setNotes] = useState(loadDayNotes);
  const [date, setDate] = useState(dateKey());
  const [message, setMessage] = useState('');
  function saveNote() {
    const note = notes[date]?.trim();
    const next = { ...notes };
    if (note) next[date] = note; else delete next[date];
    try {
      writeStorage(notesKey, next);
      setNotes(next);
      setMessage('这一天的备注已保存。');
    } catch {
      setMessage('备注未能保存，请稍后重试。');
    }
  }
  return <div className="workspace-page tools-page"><PageHeader title="学习工具" subtitle="题单、笔记、使用报告与数据管理" back="today"/>
    <section className="day-note"><div className="note-heading"><label htmlFor="day-note">每日备注</label><FloatingDatePicker value={date} onChange={setDate}/></div><textarea id="day-note" value={notes[date] ?? ''} rows={5} maxLength={2000} placeholder="给这一天留一句话…" onChange={event => setNotes({ ...notes, [date]: event.target.value })}/><button onClick={saveNote}>保存备注</button></section>
    <ToolLinks/>
    {message && <GlassToast message={message} onDismiss={() => setMessage('')}/>}
  </div>;
}
