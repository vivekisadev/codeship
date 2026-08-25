const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const staticTestimonials = [
  {
    name: "Julian Weber",
    handle: "@julian.codes",
    text: "Codeship completely automated my portfolio building. I just focus on solving LeetCode problems, and my GitHub gets perfectly formatted commits.",
    avatar: "👨‍💻",
  },
  {
    name: "Clara Vandenberg",
    handle: "@clara.builds",
    text: "I used to manually copy-paste my solutions. That's hours of work saved. It brings structure without feeling restrictive. Not magic, just solid.",
    avatar: "👩‍💻",
  },
  {
    name: "Sofia Romano",
    handle: "@sofia.designs",
    text: "The best part is how it runs completely in the background. I forget it's even there until I check my pristine GitHub graph. Fewer retries, zero friction.",
    avatar: "👩‍🎨",
  },
  {
    name: "Luca Bianchi",
    handle: "@luca.ui",
    text: "Interviewers love seeing my consistent commit history. This extension basically got me my last three interviews. Highly recommend.",
    avatar: "👨‍🎓",
  },
  {
    name: "Matteo Ricci",
    handle: "@matteo.dev",
    text: "It fits perfectly into my existing workflow. No extra tabs to open. Just code, submit, and it's saved reliably every single time.",
    avatar: "👨‍🚀",
  },
  {
    name: "Élodie Martin",
    handle: "@elodie.ui",
    text: "The codebase tracking is flawless. Even when I retry a problem, it updates the same file intelligently. Everything just stays consistent.",
    avatar: "👩‍🚀",
  },
];

async function main() {
  for (const t of staticTestimonials) {
    await prisma.testimonial.create({
      data: t,
    });
  }
  console.log("Seeded static testimonials into database.");
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
