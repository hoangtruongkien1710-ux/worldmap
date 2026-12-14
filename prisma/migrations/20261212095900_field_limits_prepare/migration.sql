-- Chuẩn bị cho migration giới hạn độ dài (20261212100000_field_limits).
-- Nếu database đang có giá trị dài hơn giới hạn mới (dữ liệu nhập trước đây),
-- bản đầy đủ được chép sang wm_backup.truncated_values rồi mới cắt cho vừa,
-- để migration sau không lỗi "value too long" và không mất dữ liệu gốc.
-- Chạy lại nhiều lần vẫn an toàn; với database đã đủ giới hạn thì không đổi gì.
CREATE SCHEMA IF NOT EXISTS wm_backup;
CREATE TABLE IF NOT EXISTS wm_backup.truncated_values (
  id         BIGSERIAL PRIMARY KEY,
  table_name TEXT NOT NULL,
  column_name TEXT NOT NULL,
  row_id     TEXT NOT NULL,
  max_length INT NOT NULL,
  original   TEXT NOT NULL,
  saved_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'User', 'username', "id"::text, 40, "username" FROM "User" WHERE char_length("username") > 40;
UPDATE "User" SET "username" = left("username", 40) WHERE char_length("username") > 40;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'User', 'fullName', "id"::text, 60, "fullName" FROM "User" WHERE char_length("fullName") > 60;
UPDATE "User" SET "fullName" = left("fullName", 60) WHERE char_length("fullName") > 60;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'User', 'phone', "id"::text, 15, "phone" FROM "User" WHERE char_length("phone") > 15;
UPDATE "User" SET "phone" = left("phone", 15) WHERE char_length("phone") > 15;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'User', 'shortName', "id"::text, 40, "shortName" FROM "User" WHERE char_length("shortName") > 40;
UPDATE "User" SET "shortName" = left("shortName", 40) WHERE char_length("shortName") > 40;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Room', 'name', "id"::text, 30, "name" FROM "Room" WHERE char_length("name") > 30;
UPDATE "Room" SET "name" = left("name", 30) WHERE char_length("name") > 30;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Program', 'code', "id"::text, 10, "code" FROM "Program" WHERE char_length("code") > 10;
UPDATE "Program" SET "code" = left("code", 10) WHERE char_length("code") > 10;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Program', 'name', "id"::text, 40, "name" FROM "Program" WHERE char_length("name") > 40;
UPDATE "Program" SET "name" = left("name", 40) WHERE char_length("name") > 40;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Subject', 'name', "id"::text, 40, "name" FROM "Subject" WHERE char_length("name") > 40;
UPDATE "Subject" SET "name" = left("name", 40) WHERE char_length("name") > 40;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Course', 'code', "id"::text, 30, "code" FROM "Course" WHERE char_length("code") > 30;
UPDATE "Course" SET "code" = left("code", 30) WHERE char_length("code") > 30;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Course', 'name', "id"::text, 100, "name" FROM "Course" WHERE char_length("name") > 100;
UPDATE "Course" SET "name" = left("name", 100) WHERE char_length("name") > 100;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'CourseMaterial', 'title', "id"::text, 120, "title" FROM "CourseMaterial" WHERE char_length("title") > 120;
UPDATE "CourseMaterial" SET "title" = left("title", 120) WHERE char_length("title") > 120;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'CourseMaterial', 'url', "id"::text, 500, "url" FROM "CourseMaterial" WHERE char_length("url") > 500;
UPDATE "CourseMaterial" SET "url" = left("url", 500) WHERE char_length("url") > 500;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Class', 'code', "id"::text, 30, "code" FROM "Class" WHERE char_length("code") > 30;
UPDATE "Class" SET "code" = left("code", 30) WHERE char_length("code") > 30;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Class', 'name', "id"::text, 100, "name" FROM "Class" WHERE char_length("name") > 100;
UPDATE "Class" SET "name" = left("name", 100) WHERE char_length("name") > 100;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Session', 'cancelReason', "id"::text, 200, "cancelReason" FROM "Session" WHERE char_length("cancelReason") > 200;
UPDATE "Session" SET "cancelReason" = left("cancelReason", 200) WHERE char_length("cancelReason") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Session', 'taughtContent', "id"::text, 500, "taughtContent" FROM "Session" WHERE char_length("taughtContent") > 500;
UPDATE "Session" SET "taughtContent" = left("taughtContent", 500) WHERE char_length("taughtContent") > 500;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Session', 'homework', "id"::text, 500, "homework" FROM "Session" WHERE char_length("homework") > 500;
UPDATE "Session" SET "homework" = left("homework", 500) WHERE char_length("homework") > 500;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Student', 'fullName', "id"::text, 40, "fullName" FROM "Student" WHERE char_length("fullName") > 40;
UPDATE "Student" SET "fullName" = left("fullName", 40) WHERE char_length("fullName") > 40;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Student', 'school', "id"::text, 100, "school" FROM "Student" WHERE char_length("school") > 100;
UPDATE "Student" SET "school" = left("school", 100) WHERE char_length("school") > 100;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Student', 'phone', "id"::text, 15, "phone" FROM "Student" WHERE char_length("phone") > 15;
UPDATE "Student" SET "phone" = left("phone", 15) WHERE char_length("phone") > 15;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Student', 'parentName', "id"::text, 40, "parentName" FROM "Student" WHERE char_length("parentName") > 40;
UPDATE "Student" SET "parentName" = left("parentName", 40) WHERE char_length("parentName") > 40;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Student', 'parentPhone', "id"::text, 15, "parentPhone" FROM "Student" WHERE char_length("parentPhone") > 15;
UPDATE "Student" SET "parentPhone" = left("parentPhone", 15) WHERE char_length("parentPhone") > 15;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Student', 'note', "id"::text, 1000, "note" FROM "Student" WHERE char_length("note") > 1000;
UPDATE "Student" SET "note" = left("note", 1000) WHERE char_length("note") > 1000;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Attendance', 'note', "id"::text, 200, "note" FROM "Attendance" WHERE char_length("note") > 200;
UPDATE "Attendance" SET "note" = left("note", 200) WHERE char_length("note") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Payment', 'txnRef', "id"::text, 50, "txnRef" FROM "Payment" WHERE char_length("txnRef") > 50;
UPDATE "Payment" SET "txnRef" = left("txnRef", 50) WHERE char_length("txnRef") > 50;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Payment', 'note', "id"::text, 200, "note" FROM "Payment" WHERE char_length("note") > 200;
UPDATE "Payment" SET "note" = left("note", 200) WHERE char_length("note") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Adjustment', 'reason', "id"::text, 200, "reason" FROM "Adjustment" WHERE char_length("reason") > 200;
UPDATE "Adjustment" SET "reason" = left("reason", 200) WHERE char_length("reason") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Supplier', 'name', "id"::text, 100, "name" FROM "Supplier" WHERE char_length("name") > 100;
UPDATE "Supplier" SET "name" = left("name", 100) WHERE char_length("name") > 100;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Supplier', 'phone', "id"::text, 15, "phone" FROM "Supplier" WHERE char_length("phone") > 15;
UPDATE "Supplier" SET "phone" = left("phone", 15) WHERE char_length("phone") > 15;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Supplier', 'taxCode', "id"::text, 20, "taxCode" FROM "Supplier" WHERE char_length("taxCode") > 20;
UPDATE "Supplier" SET "taxCode" = left("taxCode", 20) WHERE char_length("taxCode") > 20;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Supplier', 'note', "id"::text, 200, "note" FROM "Supplier" WHERE char_length("note") > 200;
UPDATE "Supplier" SET "note" = left("note", 200) WHERE char_length("note") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'CashTxn', 'description', "id"::text, 200, "description" FROM "CashTxn" WHERE char_length("description") > 200;
UPDATE "CashTxn" SET "description" = left("description", 200) WHERE char_length("description") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'CashTxn', 'counterparty', "id"::text, 100, "counterparty" FROM "CashTxn" WHERE char_length("counterparty") > 100;
UPDATE "CashTxn" SET "counterparty" = left("counterparty", 100) WHERE char_length("counterparty") > 100;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Payable', 'description', "id"::text, 200, "description" FROM "Payable" WHERE char_length("description") > 200;
UPDATE "Payable" SET "description" = left("description", 200) WHERE char_length("description") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Lead', 'studentName', "id"::text, 40, "studentName" FROM "Lead" WHERE char_length("studentName") > 40;
UPDATE "Lead" SET "studentName" = left("studentName", 40) WHERE char_length("studentName") > 40;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Lead', 'parentName', "id"::text, 40, "parentName" FROM "Lead" WHERE char_length("parentName") > 40;
UPDATE "Lead" SET "parentName" = left("parentName", 40) WHERE char_length("parentName") > 40;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Lead', 'studentPhone', "id"::text, 15, "studentPhone" FROM "Lead" WHERE char_length("studentPhone") > 15;
UPDATE "Lead" SET "studentPhone" = left("studentPhone", 15) WHERE char_length("studentPhone") > 15;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Lead', 'parentPhone', "id"::text, 15, "parentPhone" FROM "Lead" WHERE char_length("parentPhone") > 15;
UPDATE "Lead" SET "parentPhone" = left("parentPhone", 15) WHERE char_length("parentPhone") > 15;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Lead', 'school', "id"::text, 100, "school" FROM "Lead" WHERE char_length("school") > 100;
UPDATE "Lead" SET "school" = left("school", 100) WHERE char_length("school") > 100;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Lead', 'address', "id"::text, 200, "address" FROM "Lead" WHERE char_length("address") > 200;
UPDATE "Lead" SET "address" = left("address", 200) WHERE char_length("address") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Lead', 'interestText', "id"::text, 200, "interestText" FROM "Lead" WHERE char_length("interestText") > 200;
UPDATE "Lead" SET "interestText" = left("interestText", 200) WHERE char_length("interestText") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Lead', 'nextAction', "id"::text, 200, "nextAction" FROM "Lead" WHERE char_length("nextAction") > 200;
UPDATE "Lead" SET "nextAction" = left("nextAction", 200) WHERE char_length("nextAction") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'Lead', 'note', "id"::text, 1000, "note" FROM "Lead" WHERE char_length("note") > 1000;
UPDATE "Lead" SET "note" = left("note", 1000) WHERE char_length("note") > 1000;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'LeadContact', 'content', "id"::text, 1000, "content" FROM "LeadContact" WHERE char_length("content") > 1000;
UPDATE "LeadContact" SET "content" = left("content", 1000) WHERE char_length("content") > 1000;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'LeadContact', 'result', "id"::text, 200, "result" FROM "LeadContact" WHERE char_length("result") > 200;
UPDATE "LeadContact" SET "result" = left("result", 200) WHERE char_length("result") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'WaitlistEntry', 'preferredTime', "id"::text, 100, "preferredTime" FROM "WaitlistEntry" WHERE char_length("preferredTime") > 100;
UPDATE "WaitlistEntry" SET "preferredTime" = left("preferredTime", 100) WHERE char_length("preferredTime") > 100;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'WaitlistEntry', 'cancelReason', "id"::text, 200, "cancelReason" FROM "WaitlistEntry" WHERE char_length("cancelReason") > 200;
UPDATE "WaitlistEntry" SET "cancelReason" = left("cancelReason", 200) WHERE char_length("cancelReason") > 200;
INSERT INTO wm_backup.truncated_values (table_name, column_name, row_id, max_length, original)
  SELECT 'WaitlistEntry', 'note', "id"::text, 200, "note" FROM "WaitlistEntry" WHERE char_length("note") > 200;
UPDATE "WaitlistEntry" SET "note" = left("note", 200) WHERE char_length("note") > 200;
