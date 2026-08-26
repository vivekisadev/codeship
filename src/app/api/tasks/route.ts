import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET() {
  try {
    const firstUser = await prisma.user.findFirst();
    if (!firstUser) return NextResponse.json([]);
    const tasks = await prisma.task.findMany({
      where: { userId: firstUser.id },
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json(tasks);
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const firstUser = await prisma.user.findFirst();
    if (!firstUser) return NextResponse.json({ error: 'No user found' }, { status: 401 });
    const { title, description, dueDate } = await req.json();
    const task = await prisma.task.create({
      data: {
        title,
        description,
        dueDate: dueDate ? new Date(dueDate) : null,
        userId: firstUser.id
      }
    });
    return NextResponse.json(task);
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
