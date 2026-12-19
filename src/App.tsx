import { useEffect, useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  CalendarDays,
  Check,
  ChevronDown,
  Circle,
  Clock3,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import type { Task, TaskPriority, TaskStatus } from './types'
import './App.css'

const columns: Array<{ id: TaskStatus; title: string; accent: string }> = [
  { id: 'todo', title: 'To Do', accent: '#94a3b8' },
  { id: 'in_progress', title: 'In Progress', accent: '#7c83f4' },
  { id: 'in_review', title: 'In Review', accent: '#f0a45b' },
  { id: 'done', title: 'Done', accent: '#58b89a' },
]

const demoUserId = 'local-guest'
const localTasksKey = 'next-play-local-tasks'

function readLocalTasks(): Task[] {
  try {
    return JSON.parse(localStorage.getItem(localTasksKey) ?? '[]') as Task[]
  } catch {
    return []
  }
}

function writeLocalTasks(tasks: Task[]) {
  localStorage.setItem(localTasksKey, JSON.stringify(tasks))
}

function dueTone(task: Task) {
  if (!task.due_date || task.status === 'done') return ''
  const due = new Date(`${task.due_date}T23:59:59`)
  const today = new Date()
  if (due < today) return 'overdue'
  if (due.getTime() - today.getTime() < 3 * 24 * 60 * 60 * 1000) return 'soon'
  return ''
}

function formatDue(date: string | null) {
  if (!date) return null
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(
    new Date(`${date}T12:00:00`),
  )
}

function TaskCard({
  task,
  onOpen,
  overlay = false,
}: {
  task: Task
  onOpen?: (task: Task) => void
  overlay?: boolean
}) {
  const sortable = useSortable({ id: task.id, disabled: overlay })
  const style = overlay
    ? undefined
    : { transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }

  return (
    <article
      ref={overlay ? undefined : sortable.setNodeRef}
      style={style}
      className={`task-card ${overlay ? 'drag-overlay' : ''}`}
      onClick={() => onOpen?.(task)}
      {...(overlay ? {} : sortable.attributes)}
      {...(overlay ? {} : sortable.listeners)}
    >
      <div className="card-top">
        <span className={`priority-dot ${task.priority}`} title={`${task.priority} priority`} />
        <span className="card-menu" aria-label="Task menu">•••</span>
      </div>
      <h3>{task.title}</h3>
      {task.description && <p className="card-description">{task.description}</p>}
      <div className="card-footer">
        {task.due_date ? (
          <span className={`due-badge ${dueTone(task)}`}>
            <CalendarDays size={13} />
            {formatDue(task.due_date)}
          </span>
        ) : (
          <span />
        )}
        <span className={`avatar priority-avatar ${task.priority}`}>
          {task.title.charAt(0).toUpperCase()}
        </span>
      </div>
    </article>
  )
}

function BoardColumn({
  column,
  tasks,
  onOpen,
  onAdd,
}: {
  column: (typeof columns)[number]
  tasks: Task[]
  onOpen: (task: Task) => void
  onAdd: (status: TaskStatus) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })

  return (
    <section className={`board-column ${isOver ? 'column-over' : ''}`} ref={setNodeRef}>
      <header className="column-header">
        <div className="column-name">
          <span className="status-dot" style={{ background: column.accent }} />
          <h2>{column.title}</h2>
          <span className="task-count">{tasks.length}</span>
        </div>
        <button className="icon-button" onClick={() => onAdd(column.id)} aria-label={`Add task to ${column.title}`}>
          <Plus size={16} />
        </button>
      </header>
      <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <div className="column-body">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} onOpen={onOpen} />
          ))}
          {tasks.length === 0 && (
            <button className="empty-column" onClick={() => onAdd(column.id)}>
              <Plus size={16} />
              Add a task
            </button>
          )}
        </div>
      </SortableContext>
    </section>
  )
}

function App() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all')
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [createStatus, setCreateStatus] = useState<TaskStatus | null>(null)
  const [userId, setUserId] = useState(demoUserId)
  const [saving, setSaving] = useState(false)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  useEffect(() => {
    async function initialise() {
      setLoading(true)
      setError('')

      if (!supabase) {
        setTasks(readLocalTasks())
        setLoading(false)
        return
      }

      try {
        let { data: authData, error: authError } = await supabase.auth.getSession()
        if (authError) throw authError

        if (!authData.session) {
          const anonymous = await supabase.auth.signInAnonymously()
          if (anonymous.error) throw anonymous.error
          authData = (await supabase.auth.getSession()).data
        }

        const guestId = authData.session?.user.id
        if (!guestId) throw new Error('Could not create a guest session.')
        setUserId(guestId)

        const { data, error: tasksError } = await supabase
          .from('tasks')
          .select('*')
          .order('created_at', { ascending: true })
        if (tasksError) throw tasksError
        setTasks((data ?? []) as Task[])
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Unable to load tasks.')
      } finally {
        setLoading(false)
      }
    }

    initialise()
  }, [])

  const visibleTasks = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return tasks.filter((task) => {
      const matchesSearch =
        !needle ||
        task.title.toLowerCase().includes(needle) ||
        task.description?.toLowerCase().includes(needle)
      const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter
      return matchesSearch && matchesPriority
    })
  }, [tasks, search, priorityFilter])

  const overdueCount = tasks.filter((task) => dueTone(task) === 'overdue').length
  const doneCount = tasks.filter((task) => task.status === 'done').length

  async function persistTask(task: Task) {
    if (!supabase) {
      const existing = readLocalTasks()
      const next = existing.some((item) => item.id === task.id)
        ? existing.map((item) => (item.id === task.id ? task : item))
        : [task, ...existing]
      writeLocalTasks(next)
      return
    }
    const { error: saveError } = await supabase.from('tasks').upsert(task)
    if (saveError) throw saveError
  }

  async function saveTask(form: {
    title: string
    description: string
    priority: TaskPriority
    due_date: string
  }) {
    if (!form.title.trim()) return
    setSaving(true)
    setError('')

    const status = editingTask?.status ?? createStatus ?? 'todo'
    const nextTask: Task = editingTask
      ? {
          ...editingTask,
          title: form.title.trim(),
          description: form.description.trim(),
          priority: form.priority,
          due_date: form.due_date || null,
        }
      : {
          id: crypto.randomUUID(),
          title: form.title.trim(),
          description: form.description.trim(),
          status,
          priority: form.priority,
          due_date: form.due_date || null,
          user_id: userId,
          created_at: new Date().toISOString(),
        }

    try {
      await persistTask(nextTask)
      setTasks((current) =>
        editingTask
          ? current.map((task) => (task.id === nextTask.id ? nextTask : task))
          : [nextTask, ...current],
      )
      setEditingTask(null)
      setCreateStatus(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the task.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteTask(task: Task) {
    setSaving(true)
    setError('')
    try {
      if (supabase) {
        const { error: deleteError } = await supabase.from('tasks').delete().eq('id', task.id)
        if (deleteError) throw deleteError
      } else {
        writeLocalTasks(readLocalTasks().filter((item) => item.id !== task.id))
      }
      setTasks((current) => current.filter((item) => item.id !== task.id))
      setEditingTask(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete the task.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDragStart(event: DragStartEvent) {
    const task = tasks.find((item) => item.id === event.active.id)
    if (task) setActiveTask(task)
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveTask(null)
    const { active, over } = event
    if (!over || active.id === over.id) return

    const task = tasks.find((item) => item.id === active.id)
    if (!task) return

    const overTask = tasks.find((item) => item.id === over.id)
    const nextStatus = overTask?.status ?? (columns.find((column) => column.id === over.id)?.id)
    if (!nextStatus || task.status === nextStatus) return

    const nextTask = { ...task, status: nextStatus }
    setTasks((current) => current.map((item) => (item.id === task.id ? nextTask : item)))

    try {
      await persistTask(nextTask)
    } catch (caught) {
      setTasks((current) => current.map((item) => (item.id === task.id ? task : item)))
      setError(caught instanceof Error ? caught.message : 'Could not update the task.')
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Sparkles size={17} /></div>
          <span>NextPlay</span>
        </div>
        <nav className="side-nav" aria-label="Main navigation">
          <button className="nav-item active"><LayoutDashboard size={17} /> Board</button>
          <button className="nav-item"><Check size={17} /> My tasks</button>
          <button className="nav-item"><Users size={17} /> Team</button>
        </nav>
        <div className="sidebar-summary">
          <p>Workspace</p>
          <div className="workspace-row">
            <span className="avatar workspace-avatar">N</span>
            <span>NextPlay Studio</span>
            <ChevronDown size={14} />
          </div>
        </div>
        <button className="settings-button"><Settings size={16} /> Settings</button>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">Workspace / Product</p>
            <h1>Task board</h1>
          </div>
          <button className="primary-button" onClick={() => setCreateStatus('todo')}>
            <Plus size={16} /> New task
          </button>
        </header>

        {!isSupabaseConfigured && (
          <div className="setup-banner">
            <Circle size={8} fill="currentColor" />
            Demo mode: tasks are saved locally until Supabase credentials are added.
          </div>
        )}

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button>
          </div>
        )}

        <section className="stats-row" aria-label="Board summary">
          <div className="stat-card"><span className="stat-icon lavender"><LayoutDashboard size={16} /></span><div><strong>{tasks.length}</strong><p>Total tasks</p></div></div>
          <div className="stat-card"><span className="stat-icon green"><Check size={16} /></span><div><strong>{doneCount}</strong><p>Completed</p></div></div>
          <div className="stat-card"><span className="stat-icon orange"><Clock3 size={16} /></span><div><strong>{overdueCount}</strong><p>Overdue</p></div></div>
        </section>

        <section className="board-toolbar">
          <label className="search-box">
            <Search size={16} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks..." />
          </label>
          <select
            className="filter-select"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value as 'all' | TaskPriority)}
            aria-label="Filter by priority"
          >
            <option value="all">All priorities</option>
            <option value="high">High priority</option>
            <option value="normal">Normal priority</option>
            <option value="low">Low priority</option>
          </select>
        </section>

        {loading ? (
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>Loading your board...</p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="board">
              {columns.map((column) => (
                <BoardColumn
                  key={column.id}
                  column={column}
                  tasks={visibleTasks.filter((task) => task.status === column.id)}
                  onOpen={setEditingTask}
                  onAdd={setCreateStatus}
                />
              ))}
            </div>
            <DragOverlay>{activeTask ? <TaskCard task={activeTask} overlay /> : null}</DragOverlay>
          </DndContext>
        )}
      </main>

      {(createStatus || editingTask) && (
        <TaskModal
          task={editingTask}
          status={createStatus}
          saving={saving}
          onClose={() => {
            setCreateStatus(null)
            setEditingTask(null)
          }}
          onSave={saveTask}
          onDelete={deleteTask}
        />
      )}
    </div>
  )
}

function TaskModal({
  task,
  status,
  saving,
  onClose,
  onSave,
  onDelete,
}: {
  task: Task | null
  status: TaskStatus | null
  saving: boolean
  onClose: () => void
  onSave: (form: { title: string; description: string; priority: TaskPriority; due_date: string }) => void
  onDelete: (task: Task) => void
}) {
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'normal')
  const [dueDate, setDueDate] = useState(task?.due_date ?? '')

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
        <header className="modal-header">
          <div>
            <p>{task ? 'Task details' : `New task · ${columns.find((column) => column.id === (status ?? 'todo'))?.title}`}</p>
            <h2 id="task-modal-title">{task ? 'Edit task' : 'Create a task'}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <form onSubmit={(event) => {
          event.preventDefault()
          onSave({ title, description, priority, due_date: dueDate })
        }}>
          <label>
            <span>Title</span>
            <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What needs to be done?" required />
          </label>
          <label>
            <span>Description</span>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add context, requirements, or notes..." rows={5} />
          </label>
          <div className="modal-fields">
            <label>
              <span>Priority</span>
              <select value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)}>
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </label>
            <label>
              <span>Due date</span>
              <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            </label>
          </div>
          <footer className="modal-footer">
            {task ? (
              <button type="button" className="delete-button" disabled={saving} onClick={() => onDelete(task)}>Delete</button>
            ) : <span />}
            <div>
              <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
              <button type="submit" className="primary-button" disabled={saving || !title.trim()}>
                {saving ? 'Saving...' : task ? 'Save changes' : 'Create task'}
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  )
}

export default App
