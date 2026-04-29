'use server';

import { Priority } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { auth, signIn, signOut } from '@/auth';
import prisma from '@/lib/prisma';

function normalizePriority(value: FormDataEntryValue | null): Priority {
  if (value === Priority.HIGH || value === Priority.LOW || value === Priority.MEDIUM) {
    return value;
  }
  return Priority.MEDIUM;
}

async function requireUserId() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('需要先登入才能操作待辦事項。');
  }
  return userId;
}

export async function signInWithGoogle() {
  await signIn('google', { redirectTo: '/' });
}

export async function signOutUser() {
  await signOut({ redirectTo: '/' });
}

export async function createTodo(formData: FormData) {
  const userId = await requireUserId();
  const title = String(formData.get('title') ?? '').trim();
  const note = String(formData.get('note') ?? '').trim();
  const dueAtValue = String(formData.get('dueAt') ?? '').trim();

  if (!title) {
    throw new Error('請輸入待辦事項。');
  }

  await prisma.todo.create({
    data: {
      title,
      note: note || null,
      dueAt: dueAtValue ? new Date(dueAtValue) : null,
      priority: normalizePriority(formData.get('priority')),
      userId,
    },
  });

  revalidatePath('/');
}

export async function toggleTodoDone(id: string) {
  const userId = await requireUserId();
  const todo = await prisma.todo.findFirst({
    where: { id, userId },
    select: { done: true },
  });

  if (!todo) {
    throw new Error('找不到這筆待辦事項。');
  }

  await prisma.todo.update({
    where: { id },
    data: { done: !todo.done },
  });

  revalidatePath('/');
}

export async function deleteTodo(id: string) {
  const userId = await requireUserId();
  await prisma.todo.deleteMany({
    where: {
      id,
      userId,
    },
  });

  revalidatePath('/');
}

export async function markTodosNotified(ids: string[]) {
  const userId = await requireUserId();
  if (ids.length === 0) return;

  await prisma.todo.updateMany({
    where: {
      id: { in: ids },
      userId,
      done: false,
    },
    data: { notified: true },
  });

  revalidatePath('/');
}
