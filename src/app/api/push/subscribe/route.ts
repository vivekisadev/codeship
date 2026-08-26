import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const firstUser = await prisma.user.findFirst();
    if (!firstUser) return NextResponse.json({ error: 'No user found' }, { status: 401 });
    const userId = firstUser.id;

    const subscription = await req.json();
    
    const existing = await prisma.pushSubscription.findUnique({ where: { endpoint: subscription.endpoint } });
    if (!existing) {
      await prisma.pushSubscription.create({
        data: {
          userId,
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        }
      });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
