import { sendTelemetryJob } from "../../modules/telemetry/send.ts"
import { invitationEmailJob } from "../../modules/email/invitations.ts"
import { passwordResetEmailJob } from "../../modules/email/password-resets.ts"
import { checkUpdatesJob } from "../../modules/updates/check.ts"
import { aiPhotoRunJob, makePhotoJob } from "../recipes/photos/runs.ts"
import { appImportJob } from "../recipes/import/apps/job.ts"
import { checkFileJob } from "../recipes/import/apps/check-job.ts"
import { purgeDeletedJob } from "../recipes/deleted.ts"
import { discoverJob } from "../recipes/discover/discover.ts"
import { linkImportJob } from "../recipes/import/import-links.ts"
import { importLinkJob, importVideoJob } from "../recipes/import/import-one.ts"
import { noteEditJob } from "../recipes/review/note-edits.ts"
import { tidyRunJob } from "../recipes/review/tidy-run.ts"
import { nutritionRunJob, workOutNutritionJob } from "../nutrition/runs.ts"
import { autoplanJob } from "../plan/autoplan.ts"
import { readSitesJob } from "../recipes/discover/sites/read-job.ts"
import { checkPricesJob } from "../stores/prices.ts"
import { readReceiptJob } from "../pantry/receipts/receipts.ts"
import { importJob } from "../transfer/import.ts"
import { clearBoughtJob } from "../list/clear-bought.ts"
import { rekeyFoodsJob } from "../list/rekey.ts"
import { webhookDeliveryJob } from "../webhooks/deliver.ts"
import { gatherJob } from "../webhooks/gathering/gather-job.ts"
import { headsUpJob } from "../webhooks/heads-ups/schedule.ts"
import { closeSessionJob } from "../cooking/sessions.ts"
import { endQuietSessionJob } from "../cooking/quiet.ts"
import { timerDoneJob } from "../cooking/timers.ts"
import { removeFilesJob } from "../storage/remove-job.ts"
import { cleanUpJobsJob } from "./clean-up.ts"
import type { JobHandler, JobSchedule } from "./runner.ts"

// Every kind of job Merran runs (docs/platform.md, "Jobs"). A new kind goes
// here, or the runner fails it as unknown.

export const JOB_HANDLERS: readonly JobHandler[] = [
  invitationEmailJob,
  passwordResetEmailJob,
  purgeDeletedJob,
  removeFilesJob,
  cleanUpJobsJob,
  sendTelemetryJob,
  importJob,
  appImportJob,
  checkFileJob,
  linkImportJob,
  importLinkJob,
  importVideoJob,
  autoplanJob,
  tidyRunJob,
  nutritionRunJob,
  workOutNutritionJob,
  makePhotoJob,
  noteEditJob,
  discoverJob,
  readSitesJob,
  aiPhotoRunJob,
  checkPricesJob,
  readReceiptJob,
  rekeyFoodsJob,
  clearBoughtJob,
  checkUpdatesJob,
  webhookDeliveryJob,
  gatherJob,
  headsUpJob,
  closeSessionJob,
  timerDoneJob,
  endQuietSessionJob,
]

/** Jobs that come round again, in the server's time. */
export const JOB_SCHEDULES: readonly JobSchedule[] = [
  { kind: purgeDeletedJob.kind, cron: "17 3 * * *" },
  { kind: cleanUpJobsJob.kind, cron: "27 3 * * *" },
  // Somewhere between 4:41 and 7:41, so servers don't all send at once.
  { kind: sendTelemetryJob.kind, cron: "41 4 * * *", spreadMinutes: 180 },
  // Merran's newest release, for the server admin's Update badge.
  { kind: checkUpdatesJob.kind, cron: "53 */6 * * *" },
  // Each site is read every 6 hours; this finds the ones that are due.
  { kind: readSitesJob.kind, cron: "*/30 * * * *" },
  // Each household's prices are checked each morning; this finds them.
  { kind: checkPricesJob.kind, cron: "7,37 * * * *" },
  // What each household bought before today comes off its lists overnight.
  { kind: clearBoughtJob.kind, cron: "11,41 * * * *" },
]
