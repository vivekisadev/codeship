import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { sendPushNotification } from '@/lib/web-push';

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const { completed } = await req.json();
    const task = await prisma.task.update({
      where: { id: params.id },
      data: { completed }
    });
    
    // Remind or Notify on completion
    if (completed) {
      const subscriptions = await prisma.pushSubscription.findMany({
        where: { userId: task.userId }
      });
      const payload = JSON.stringify({
        title: 'Task Completed!',
        body: 'Great job completing: ' + task.title,
      });
      for (const sub of subscriptions) {
        await sendPushNotification(sub, payload).catch(console.error);
      }
    }

    return NextResponse.json(task);
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    await prisma.task.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
