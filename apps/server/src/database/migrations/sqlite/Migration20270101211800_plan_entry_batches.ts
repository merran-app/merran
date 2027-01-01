import { Migration } from '@mikro-orm/migrations';

export class Migration20270101211800_plan_entry_batches extends Migration {

  override name = 'Migration20270101211800_plan_entry_batches';

  override up(): void | Promise<void> {
    this.addSql(`alter table \`plan_entries\` add column \`batches\` double null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table \`plan_entries\` drop column \`batches\`;`);
  }

}
