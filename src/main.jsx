import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { addDays, dateKey, formatDate, formatShortDay, startOfWeek } from './lib/date';
import { initialState, normalizeState, storage } from './lib/storage';
import { calculateStreak, categories, dayEntries, getLog, heatLevel, summarizeEntries } from './lib/stats';

const titleByView = { today: '今日任务', progress: '进度浏览', tasks: '任务库', data: '数据管理' };

function App() {
  const [state, setState] = usePersistentState();
  const [selectedDate, setSelectedDate] = useState(dateKey(new Date()));
  const [activeView, setActiveView] = useState('today');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const todayEntries = useMemo(() => dayEntries(state, selectedDate), [state, selectedDate]);
  const todaySummary = useMemo(() => summarizeEntries(todayEntries), [todayEntries]);

  function updateLog(taskId, patch) {
    setState((current) => {
      const currentLog = getLog(current, selectedDate, taskId);
      return {
        ...current,
        logs: {
          ...current.logs,
          [selectedDate]: {
            ...(current.logs[selectedDate] || {}),
            [taskId]: { ...currentLog, ...patch },
          },
        },
      };
    });
  }

  function addTask(task) {
    setState((current) => ({
      ...current,
      tasks: [...current.tasks, { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...task }],
    }));
  }

  function deleteTask(taskId) {
    if (!confirm('删除这个任务？这个任务关联的本地打卡记录也会删除，建议先导出备份。')) return;
    setState((current) => {
      const logs = Object.fromEntries(Object.entries(current.logs).map(([day, dayLogs]) => {
        const nextDayLogs = { ...dayLogs };
        delete nextDayLogs[taskId];
        return [day, nextDayLogs];
      }));
      return { ...current, tasks: current.tasks.filter((task) => task.id !== taskId), logs };
    });
  }

  function seedDefaultTasks() {
    if (state.tasks.length && !confirm('任务库已有内容，仍然追加默认任务吗？')) return;
    [
      { title: '英语阅读', category: 'A', targetMinutes: 30 },
      { title: '专业课复习', category: 'B', targetMinutes: 45 },
      { title: '错题整理', category: 'C', targetMinutes: 25 },
    ].forEach(addTask);
  }

  function importData(file) {
    if (!file) return;
    file.text().then((text) => setState(normalizeState(JSON.parse(text))));
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'study-ledger-' + dateKey(new Date()) + '.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <p className="eyebrow">Study Ledger</p>
          <h1>学习进度台</h1>
          <nav className="nav-tabs" aria-label="主要视图">
            {Object.keys(titleByView).map((view) => (
              <button key={view} className={'nav-tab ' + (activeView === view ? 'active' : '')} onClick={() => setActiveView(view)}>
                {view === 'today' ? '今日' : view === 'progress' ? '进度' : view === 'tasks' ? '任务库' : '数据'}
              </button>
            ))}
          </nav>
        </div>
        <div className="sidebar-summary"><span>连续学习</span><strong>{calculateStreak(state)} 天</strong></div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div><p className="eyebrow">{formatDate(selectedDate)}</p><h2>{titleByView[activeView]}</h2></div>
          <div className="date-picker">
            <button title="前一天" aria-label="前一天" onClick={() => setSelectedDate(addDays(selectedDate, -1))}>‹</button>
            <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
            <button title="后一天" aria-label="后一天" onClick={() => setSelectedDate(addDays(selectedDate, 1))}>›</button>
          </div>
        </header>

        {activeView === 'today' && <TodayView entries={todayEntries} summary={todaySummary} onSeed={seedDefaultTasks} onUpdateLog={updateLog} />}
        {activeView === 'progress' && <ProgressView state={state} selectedDate={selectedDate} categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter} />}
        {activeView === 'tasks' && <TasksView tasks={state.tasks} onAddTask={addTask} onDeleteTask={deleteTask} />}
        {activeView === 'data' && <DataView onExport={exportData} onImport={importData} onClear={() => setState(structuredClone(initialState))} />}
      </main>
    </div>
  );
}

function usePersistentState() {
  const [state, setState] = useState(() => storage.load());
  useEffect(() => storage.save(state), [state]);
  return [state, setState];
}

function TodayView({ entries, summary, onSeed, onUpdateLog }) {
  return <section><div className="metrics-grid"><Metric label="完成率" value={summary.rate + '%'} /><Metric label="已打卡" value={summary.done + '/' + summary.total} /><Metric label="学习时长" value={summary.minutes + ' 分钟'} /><Metric label="完成数量" value={summary.completed} /></div><div className="section-head"><div><p className="eyebrow">Daily checklist</p><h3>每日打卡</h3></div><button className="secondary-button" onClick={onSeed}>生成默认任务</button></div><div className="task-list">{entries.length ? entries.map(({ task, log }) => <DailyTask key={task.id} task={task} log={log} onUpdateLog={onUpdateLog} />) : <p className="empty-state">还没有任务。可以先生成默认任务，或者去任务库添加自己的学习项。</p>}</div></section>;
}

function Metric({ label, value }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>;
}

function DailyTask({ task, log, onUpdateLog }) {
  return <article className={'task-card ' + (log.done ? 'done' : '')}><button className={'check-button ' + (log.done ? 'checked' : '')} title="切换打卡" onClick={() => onUpdateLog(task.id, { done: !log.done })}>{log.done ? '✓' : ''}</button><div className="task-title"><strong>{task.title}</strong><span>分钟 / 完成量可直接编辑</span></div><span className="category-pill">分类 {task.category}</span><input type="number" min="0" max="1440" value={log.minutes} aria-label="学习分钟" onChange={(event) => onUpdateLog(task.id, { minutes: Number(event.target.value || 0) })} /><input type="number" min="0" max="9999" value={log.completed} aria-label="完成数量" onChange={(event) => onUpdateLog(task.id, { completed: Number(event.target.value || 0) })} /></article>;
}

function ProgressView({ state, selectedDate, categoryFilter, setCategoryFilter }) {
  return <section><div className="section-head"><div><p className="eyebrow">Heatmap</p><h3>最近 12 周学习热力图</h3></div><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="分类筛选"><option value="all">全部分类</option>{categories.map((category) => <option key={category} value={category}>分类 {category}</option>)}</select></div><Heatmap state={state} selectedDate={selectedDate} categoryFilter={categoryFilter} /><div className="split-grid"><StatsPanel title="本周统计" rows={weeklyRows(state, selectedDate)} headers={['日期', '打卡', '时长']} /><StatsPanel title="分类统计" rows={categoryRows(state, selectedDate)} headers={['分类', '打卡', '时长']} /></div><DetailTable state={state} selectedDate={selectedDate} /></section>;
}

function Heatmap({ state, selectedDate, categoryFilter }) {
  const start = addDays(selectedDate, -83);
  const days = Array.from({ length: 84 }, (_, index) => addDays(start, index));
  return <div className="heatmap">{days.map((day) => { const summary = summarizeEntries(dayEntries(state, day, categoryFilter)); const title = day + '：' + summary.done + ' 项，' + summary.minutes + ' 分钟'; return <div key={day} className="heat-day" data-level={heatLevel(summary.minutes, summary.done)} title={title} aria-label={title} />; })}</div>;
}

function StatsPanel({ title, rows, headers }) {
  return <section><div className="section-head compact"><h3>{title}</h3></div><div className="stat-panel"><div className="stat-row row-head"><span>{headers[0]}</span><span>{headers[1]}</span><span>{headers[2]}</span></div>{rows.map((row) => <div className="stat-row" key={row.name}><div><strong>{row.name}</strong><div className="progress-track"><div className="progress-fill" style={{ width: row.rate + '%' }} /></div></div><span>{row.done}</span><span>{row.minutes}</span></div>)}</div></section>;
}

function weeklyRows(state, selectedDate) {
  const weekStart = startOfWeek(selectedDate);
  return Array.from({ length: 7 }, (_, index) => { const day = addDays(weekStart, index); const summary = summarizeEntries(dayEntries(state, day)); return { name: formatShortDay(day), done: summary.done + '/' + summary.total, minutes: summary.minutes + ' 分钟', rate: summary.rate }; });
}

function categoryRows(state, selectedDate) {
  return categories.map((category) => { const summary = summarizeEntries(dayEntries(state, selectedDate, category)); return { name: '分类 ' + category, done: summary.done + '/' + summary.total, minutes: summary.minutes + ' 分钟', rate: summary.rate }; });
}

function DetailTable({ state, selectedDate }) {
  const days = Array.from({ length: 14 }, (_, index) => addDays(selectedDate, -index));
  const rows = days.flatMap((day) => dayEntries(state, day).filter(({ log }) => log.done || log.minutes || log.completed).map(({ task, log }) => ({ day, task, log })));
  return <section><div className="section-head compact"><h3>明细记录</h3></div><div className="detail-table"><div className="detail-row row-head"><span>日期</span><span>任务</span><span>分类</span><span>时长</span><span>完成量</span></div>{rows.length ? rows.map(({ day, task, log }) => <div className="detail-row" key={day + '-' + task.id}><span>{day}</span><strong>{task.title}</strong><span>{task.category}</span><span>{log.minutes} 分钟</span><span>{log.completed}</span></div>) : <div className="detail-row"><span>暂无明细</span></div>}</div></section>;
}

function TasksView({ tasks, onAddTask, onDeleteTask }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('A');
  const [targetMinutes, setTargetMinutes] = useState(30);
  function submit(event) { event.preventDefault(); onAddTask({ title: title.trim(), category, targetMinutes: Number(targetMinutes || 30) }); setTitle(''); setCategory('A'); setTargetMinutes(30); }
  return <section><div className="section-head"><div><p className="eyebrow">Task library</p><h3>任务库</h3></div></div><form className="task-form" onSubmit={submit}><input required placeholder="任务名称，例如 背单词" value={title} onChange={(event) => setTitle(event.target.value)} /><select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="任务分类">{categories.map((item) => <option key={item} value={item}>分类 {item}</option>)}</select><input type="number" min="1" max="600" value={targetMinutes} aria-label="目标分钟" onChange={(event) => setTargetMinutes(event.target.value)} /><button type="submit">添加任务</button></form><div className="task-list">{tasks.length ? tasks.map((task) => <article className="task-card" key={task.id}><button className="danger-button" onClick={() => onDeleteTask(task.id)}>删除</button><div className="task-title"><strong>{task.title}</strong><span>目标学习时长</span></div><span className="category-pill">分类 {task.category}</span><span>{task.targetMinutes} 分钟/天</span><span /></article>) : <p className="empty-state">任务库为空。添加任务后，会自动出现在每天的打卡列表里。</p>}</div></section>;
}

function DataView({ onExport, onImport, onClear }) {
  function clear() { if (confirm('确定清空本地数据吗？建议先导出备份。')) onClear(); }
  return <section><div className="section-head"><div><p className="eyebrow">Local first</p><h3>数据管理</h3></div></div><div className="data-actions"><button onClick={onExport}>导出 JSON</button><label className="file-button">导入 JSON<input type="file" accept="application/json" onChange={(event) => onImport(event.target.files[0])} /></label><button className="danger-button" onClick={clear}>清空本地数据</button></div><p className="data-note">数据保存在当前浏览器的 localStorage 中。将来接数据库时，可以保留界面和统计逻辑，替换 src/lib/storage.js 里的适配器。</p></section>;
}

createRoot(document.getElementById('root')).render(<App />);
