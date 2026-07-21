const { PrismaClient } = require('@prisma/client');

async function main() {
  const prisma = new PrismaClient();
  const chats = await prisma.chat.findMany({
    where: { type: 'PRIVATE' },
    include: { members: true, messages: { select: { id: true } } },
    orderBy: { createdAt: 'asc' },
  });

  const groups = new Map();
  for (const chat of chats) {
    const userIds = chat.members.map((m) => m.userId).sort().join(':');
    if (!groups.has(userIds)) groups.set(userIds, []);
    groups.get(userIds).push(chat);
  }

  let deleted = 0;
  for (const [, list] of groups) {
    if (list.length < 2) continue;
    // Keep the chat with most messages, else the newest
    list.sort((a, b) => {
      const diff = b.messages.length - a.messages.length;
      if (diff !== 0) return diff;
      return +new Date(b.createdAt) - +new Date(a.createdAt);
    });
    const [, ...dupes] = list;
    for (const dupe of dupes) {
      await prisma.message.deleteMany({ where: { chatId: dupe.id } });
      await prisma.chatMember.deleteMany({ where: { chatId: dupe.id } });
      await prisma.chat.delete({ where: { id: dupe.id } });
      deleted += 1;
      console.log('Deleted duplicate chat', dupe.id);
    }
  }

  console.log('Done. Removed', deleted, 'duplicates');
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
