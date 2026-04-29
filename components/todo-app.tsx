'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import {
  Bell,
  CalendarClock,
  Check,
  ClipboardList,
  Clock3,
  ListFilter,
  LogOut,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';

type Priority = 'HIGH' | 'MEDIUM' | 'LOW';

const Priority = {
  HIGH: 'HIGH',
  MEDIUM: 'MEDIUM',
  LOW: 'LOW',
} as const;

export type TodoView = {
  id: string;
  title: string;
  note: string;
  dueAt: string;
  priority: Priority;
  done: boolean;
  notified: boolean;
  createdAt: string;
};

type UserView = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
};

type TodoAppProps = {
  initialTodos: TodoView[];
  user: UserView;
  createTodoAction: (formData: FormData) => Promise<void>;
  toggleTodoDoneAction: (id: string) => Promise<void>;
  deleteTodoAction: (id: string) => Promise<void>;
  markTodosNotifiedAction: (ids: string[]) => Promise<void>;
  signOutAction: () => Promise<void>;
};

const priorityMeta = {
  [Priority.HIGH]: { label: '重要', tone: 'danger' },
  [Priority.MEDIUM]: { label: '一般', tone: 'warning' },
  [Priority.LOW]: { label: '稍後', tone: 'calm' },
};

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function toInputDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function formatDueLabel(value: string) {
  if (!value) return '未設定時間';
  return new Intl.DateTimeFormat('zh-TW', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function getDueState(todo: TodoView) {
  if (todo.done || !todo.dueAt) return 'idle';
  const diff = new Date(todo.dueAt).getTime() - Date.now();
  if (diff < 0) return 'overdue';
  if (diff <= 60 * 60 * 1000) return 'soon';
  return 'idle';
}

export default function TodoApp({
  initialTodos,
  user,
  createTodoAction,
  toggleTodoDoneAction,
  deleteTodoAction,
  markTodosNotifiedAction,
  signOutAction,
}: TodoAppProps) {
  const [todos, setTodos] = useState(initialTodos);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [dueAt, setDueAt] = useState(toInputDateTime(addMinutes(new Date(), 60)));
  const [priority, setPriority] = useState<Priority>(Priority.MEDIUM);
  const [filter, setFilter] = useState('active');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [notificationStatus, setNotificationStatus] = useState<'default' | 'denied' | 'granted' | 'unsupported'>(
    'unsupported',
  );

  useEffect(() => {
    setTodos(initialTodos);
  }, [initialTodos]);

  useEffect(() => {
    if ('Notification' in window) {
      setNotificationStatus(Notification.permission);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const dueTodos = todos.filter((todo) => {
        return (
          !todo.done &&
          !todo.notified &&
          todo.dueAt &&
          new Date(todo.dueAt).getTime() <= Date.now()
        );
      });

      if (dueTodos.length === 0) return;

      if ('Notification' in window && Notification.permission === 'granted') {
        dueTodos.forEach((todo) => {
          new Notification('代辦提醒', {
            body: todo.title,
            tag: todo.id,
          });
        });
      }

      const ids = dueTodos.map((todo) => todo.id);
      setTodos((current) =>
        current.map((todo) => (ids.includes(todo.id) ? { ...todo, notified: true } : todo)),
      );

      startTransition(async () => {
        try {
          await markTodosNotifiedAction(ids);
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : '更新提醒狀態失敗。');
        }
      });
    }, 15000);

    return () => window.clearInterval(timer);
  }, [markTodosNotifiedAction, todos]);

  const stats = useMemo(() => {
    const active = todos.filter((todo) => !todo.done);
    const overdue = active.filter((todo) => getDueState(todo) === 'overdue').length;
    return {
      total: todos.length,
      active: active.length,
      done: todos.length - active.length,
      overdue,
    };
  }, [todos]);

  const filteredTodos = useMemo(() => {
    return todos
      .filter((todo) => {
        if (filter === 'active') return !todo.done;
        if (filter === 'done') return todo.done;
        if (filter === 'overdue') return getDueState(todo) === 'overdue';
        return true;
      })
      .filter((todo) => `${todo.title} ${todo.note}`.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => {
        if (a.done !== b.done) return Number(a.done) - Number(b.done);
        return new Date(a.dueAt || '9999-12-31').getTime() - new Date(b.dueAt || '9999-12-31').getTime();
      });
  }, [filter, query, todos]);

  async function enableNotifications() {
    if (!('Notification' in window)) return;
    const permission = await Notification.requestPermission();
    setNotificationStatus(permission);
  }

  function addTodo(formData: FormData) {
    const nextTitle = String(formData.get('title') ?? '').trim();
    const nextNote = String(formData.get('note') ?? '').trim();
    const nextDueAt = String(formData.get('dueAt') ?? '');
    const nextPriority = (formData.get('priority') as Priority | null) ?? Priority.MEDIUM;

    if (!nextTitle) return;

    const optimisticTodo: TodoView = {
      id: `optimistic-${Date.now()}`,
      title: nextTitle,
      note: nextNote,
      dueAt: nextDueAt ? new Date(nextDueAt).toISOString() : '',
      priority: nextPriority,
      done: false,
      notified: false,
      createdAt: new Date().toISOString(),
    };

    setError('');
    setTodos((current) => [optimisticTodo, ...current]);
    setTitle('');
    setNote('');
    setDueAt(toInputDateTime(addMinutes(new Date(), 60)));
    setPriority(Priority.MEDIUM);

    startTransition(async () => {
      try {
        await createTodoAction(formData);
      } catch (caught) {
        setTodos((current) => current.filter((todo) => todo.id !== optimisticTodo.id));
        setError(caught instanceof Error ? caught.message : '新增待辦失敗。');
      }
    });
  }

  function toggleDone(todo: TodoView) {
    setError('');
    setTodos((current) =>
      current.map((item) => (item.id === todo.id ? { ...item, done: !item.done } : item)),
    );
    startTransition(async () => {
      try {
        await toggleTodoDoneAction(todo.id);
      } catch (caught) {
        setTodos((current) =>
          current.map((item) => (item.id === todo.id ? { ...item, done: todo.done } : item)),
        );
        setError(caught instanceof Error ? caught.message : '更新待辦狀態失敗。');
      }
    });
  }

  function removeTodo(todo: TodoView) {
    setError('');
    const previousTodos = todos;
    setTodos((current) => current.filter((item) => item.id !== todo.id));
    startTransition(async () => {
      try {
        await deleteTodoAction(todo.id);
      } catch (caught) {
        setTodos(previousTodos);
        setError(caught instanceof Error ? caught.message : '刪除待辦失敗。');
      }
    });
  }

  return (
    <main className="app-shell">
      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Todo Reminder</p>
            <h1>代辦事項提醒</h1>
            <p className="user-line">{user.name || user.email || '已登入使用者'}</p>
          </div>
          <div className="topbar-actions">
            <button
              className="notification-button"
              type="button"
              onClick={enableNotifications}
              disabled={notificationStatus === 'granted' || notificationStatus === 'unsupported'}
              title="啟用瀏覽器通知"
            >
              <Bell size={18} />
              {notificationStatus === 'granted'
                ? '通知已啟用'
                : notificationStatus === 'unsupported'
                  ? '不支援通知'
                  : '啟用提醒'}
            </button>
            <form action={signOutAction}>
              <button className="sign-out-button" type="submit" title="登出">
                <LogOut size={18} />
                登出
              </button>
            </form>
          </div>
        </header>

        <section className="summary-grid" aria-label="任務統計">
          <Stat icon={<ClipboardList size={19} />} label="全部" value={stats.total} />
          <Stat icon={<Clock3 size={19} />} label="待完成" value={stats.active} />
          <Stat icon={<CalendarClock size={19} />} label="逾期" value={stats.overdue} />
          <Stat icon={<Check size={19} />} label="已完成" value={stats.done} />
        </section>

        <form className="composer" action={addTodo}>
          <div className="field title-field">
            <label htmlFor="todo-title">事項</label>
            <input
              id="todo-title"
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="輸入要提醒的事情"
            />
          </div>
          <div className="field">
            <label htmlFor="todo-note">備註</label>
            <input
              id="todo-note"
              name="note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="補充細節"
            />
          </div>
          <div className="field">
            <label htmlFor="todo-due">提醒時間</label>
            <input
              id="todo-due"
              name="dueAt"
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
            />
          </div>
          <fieldset className="priority-group">
            <legend>優先順序</legend>
            {Object.entries(priorityMeta).map(([key, meta]) => (
              <label key={key} className={priority === key ? 'selected' : ''}>
                <input
                  type="radio"
                  name="priority"
                  value={key}
                  checked={priority === key}
                  onChange={(event) => setPriority(event.target.value as Priority)}
                />
                {meta.label}
              </label>
            ))}
          </fieldset>
          <button className="add-button" type="submit" disabled={isPending}>
            <Plus size={18} />
            新增
          </button>
        </form>

        {error && <p className="error-message">{error}</p>}

        <section className="task-panel">
          <div className="toolbar">
            <div className="search-box">
              <Search size={17} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜尋事項或備註"
              />
            </div>
            <div className="filter-group" aria-label="篩選任務">
              <ListFilter size={17} />
              {[
                ['all', '全部'],
                ['active', '待辦'],
                ['overdue', '逾期'],
                ['done', '完成'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={filter === key ? 'active' : ''}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="todo-list">
            {filteredTodos.length === 0 ? (
              <div className="empty-state">目前沒有符合條件的代辦事項</div>
            ) : (
              filteredTodos.map((todo) => (
                <TodoItem
                  key={todo.id}
                  todo={todo}
                  onToggle={() => toggleDone(todo)}
                  onRemove={() => removeTodo(todo)}
                />
              ))
            )}
          </div>
        </section>
      </section>
    </main>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="stat">
      <span>{icon}</span>
      <div>
        <strong>{value}</strong>
        <p>{label}</p>
      </div>
    </div>
  );
}

function TodoItem({
  todo,
  onToggle,
  onRemove,
}: {
  todo: TodoView;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const dueState = getDueState(todo);
  const priority = priorityMeta[todo.priority] ?? priorityMeta[Priority.MEDIUM];

  return (
    <article className={`todo-item ${todo.done ? 'is-done' : ''} ${dueState}`}>
      <button
        className="check-button"
        type="button"
        onClick={onToggle}
        aria-label={todo.done ? '標記為未完成' : '標記為完成'}
        title={todo.done ? '標記為未完成' : '標記為完成'}
      >
        {todo.done && <Check size={16} />}
      </button>
      <div className="todo-content">
        <div className="todo-title-row">
          <h2>{todo.title}</h2>
          <span className={`priority ${priority.tone}`}>{priority.label}</span>
        </div>
        {todo.note && <p>{todo.note}</p>}
        <span className="due-label">
          <CalendarClock size={15} />
          {formatDueLabel(todo.dueAt)}
        </span>
      </div>
      <button
        className="delete-button"
        type="button"
        onClick={onRemove}
        aria-label="刪除事項"
        title="刪除事項"
      >
        <Trash2 size={17} />
      </button>
    </article>
  );
}
