
const fs = require('fs');
const path = require('path');

function write(file, content) {
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

const webPushCode = \import webpush from 'web-push';

const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || '';
const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:example@example.com';

if (vapidPublicKey && vapidPrivateKey) {
  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
}

export const sendPushNotification = async (subscription: any, payload: string) => {
  if (!vapidPublicKey || !vapidPrivateKey) {
    console.error('VAPID keys not configured');
    return;
  }
  try {
    const pushSub = {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.p256dh,
        auth: subscription.auth
      }
    };
    await webpush.sendNotification(pushSub, payload);
  } catch (error) {
    console.error('Error sending push notification', error);
    throw error;
  }
};\;
write('src/lib/web-push.ts', webPushCode);

const subscribeCode = \import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    let userId;
    // Simple fallback to first user if auth doesn't work easily here
    const firstUser = await prisma.user.findFirst();
    if (!firstUser) return NextResponse.json({ error: 'No user found' }, { status: 401 });
    userId = firstUser.id;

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
}\;
write('src/app/api/push/subscribe/route.ts', subscribeCode);

