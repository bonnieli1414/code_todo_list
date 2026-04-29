import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { createTodo, deleteTodo, markTodosNotified, signInWithGoogle, signOutUser, toggleTodoDone } from '@/app/actions';
import TodoApp, { type TodoView } from '@/components/todo-app';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await auth();

  if (!session?.user) {
    return (
      <main className="app-shell">
        <section className="login-panel">
          <p className="eyebrow">Todo Reminder</p>
          <h1>代辦事項提醒</h1>
          <p>使用 Google 帳號登入後，系統會替你保存每一筆代辦與提醒狀態。</p>
          <form action={signInWithGoogle}>
            <button className="notification-button" type="submit">
              使用 Google 登入
            </button>
          </form>
        </section>
      </main>
    );
  }

  if (!session.user.id) {
    redirect('/');
  }

  const todos = await prisma.todo.findMany({
    where: { userId: session.user.id },
    orderBy: [{ done: 'asc' }, { dueAt: 'asc' }, { createdAt: 'desc' }],
  });

  const todoViews: TodoView[] = todos.map((todo) => ({
    id: todo.id,
    title: todo.title,
    note: todo.note ?? '',
    dueAt: todo.dueAt?.toISOString() ?? '',
    priority: todo.priority,
    done: todo.done,
    notified: todo.notified,
    createdAt: todo.createdAt.toISOString(),
  }));

  return (
    <TodoApp
      initialTodos={todoViews}
      user={{
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      }}
      createTodoAction={createTodo}
      toggleTodoDoneAction={toggleTodoDone}
      deleteTodoAction={deleteTodo}
      markTodosNotifiedAction={markTodosNotified}
      signOutAction={signOutUser}
    />
  );
}
