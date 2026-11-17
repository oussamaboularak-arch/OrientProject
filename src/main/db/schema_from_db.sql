CREATE TABLE sqlite_sequence(name,seq);
CREATE TABLE IF NOT EXISTS "UserActionLog" (
	"id"	INTEGER NOT NULL,
	"user_id"	INTEGER NOT NULL,
	"action_type"	TEXT NOT NULL,
	"target_table"	TEXT NOT NULL,
	"details"	TEXT NOT NULL,
	"timestamp"	DATETIME NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("user_id") REFERENCES "Users"("ID")
);
CREATE TABLE IF NOT EXISTS "Drivers" (
	"id"	INTEGER NOT NULL,
	"driver_name"	TEXT NOT NULL,
	"license_number"	TEXT NOT NULL UNIQUE,
	"phone_number"	TEXT NOT NULL,
	"created_at"	DATETIME,
	"updated_at"	DATETIME,
	PRIMARY KEY("id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "Trucks" (
	"id"	INTEGER NOT NULL,
	"truck_number"	TEXT NOT NULL UNIQUE,
	"created_at"	DATETIME,
	"updated_at"	DATETIME,
	PRIMARY KEY("id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "Users" (
	"ID"	INTEGER NOT NULL,
	"username"	TEXT NOT NULL,
	"password"	TEXT NOT NULL,
	"role"	TEXT NOT NULL,
	"isActive"	BLOB NOT NULL,
	"created_at"	DATETIME,
	"updated_at"	DATETIME,
	PRIMARY KEY("ID" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "TransportExpenses" (
	"id"	INTEGER,
	"task_id"	INTEGER NOT NULL,
	"truck_id"	INTEGER,
	"date"	DATE NOT NULL,
	"weight"	REAL NOT NULL,
	"amount "	REAL NOT NULL,
	"description"	TEXT NOT NULL,
	"ownership"	TEXT NOT NULL,
	"created_at"	DATETIME,
	"updated_at"	DATETIME,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("task_id") REFERENCES "Tasks"("id"),
	FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
);
CREATE TABLE IF NOT EXISTS "Tasks" (
	"id"	INTEGER,
	"task_code"	TEXT NOT NULL UNIQUE,
	"task_name"	TEXT NOT NULL UNIQUE,
	"distance"	REAL NOT NULL,
	"task_price"	REAL NOT NULL,
	"driver_payment"	REAL NOT NULL,
	"description"	TEXT,
	"created_at"	DATETIME,
	"updated_at"	DATETIME,
	PRIMARY KEY("id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "WeeklyMissions" (
	"id"	INTEGER,
	"driver_id"	INTEGER NOT NULL,
	"truck_id"	INTEGER NOT NULL,
	"start_date"	DATE,
	"end_date"	DATE,
	"meillage"	REAL,
	"status"	TEXT NOT NULL,
	"created_at"	DATETIME,
	"updated_at"	DATETIME,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("driver_id") REFERENCES "Drivers"("id"),
	FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
);
CREATE TABLE IF NOT EXISTS "TaskTracking" (
	"id"	INTEGER,
	"weeklymission_id"	INTEGER NOT NULL,
	"task_id"	INTEGER NOT NULL,
	"driver_id"	INTEGER NOT NULL,
	"truck_id"	INTEGER NOT NULL,
	"date"	DATE NOT NULL,
	"weight"	REAL,
	"notes"	TEXT,
	"created_at"	DATETIME,
	"updated_at"	DATETIME,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("driver_id") REFERENCES "Drivers"("id"),
	FOREIGN KEY("task_id") REFERENCES "Tasks"("id"),
	FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
);
CREATE TABLE IF NOT EXISTS "DriverPayments " (
	"id"	INTEGER,
	"weeklymissions_id"	INTEGER NOT NULL,
	"driver_id"	INTEGER NOT NULL,
	"payment_type"	TEXT NOT NULL,
	"date"	DATE NOT NULL,
	"amount"	NUMERIC NOT NULL,
	"description "	TEXT,
	"created_at"	DATETIME,
	"updated_at"	DATETIME,
	PRIMARY KEY("id" AUTOINCREMENT),
	FOREIGN KEY("driver_id") REFERENCES "Drivers"("id")
);
