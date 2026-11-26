-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "participantReadAt" TIMESTAMP(3),
ADD COLUMN     "teacherReadAt" TIMESTAMP(3);
