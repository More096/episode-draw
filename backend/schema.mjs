export const schema = [
  "CREATE TABLE IF NOT EXISTS `presence` (\n\t`client` text PRIMARY KEY NOT NULL,\n\t`seen` integer NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS `room` (\n\t`id` integer PRIMARY KEY NOT NULL,\n\t`revision` integer NOT NULL,\n\t`round` integer NOT NULL,\n\t`draws` text NOT NULL\n);"
];
