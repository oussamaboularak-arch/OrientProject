/*
 Navicat Premium Dump SQL

 Source Server         : Orient
 Source Server Type    : SQLite
 Source Server Version : 3045000 (3.45.0)
 Source Schema         : main

 Target Server Type    : SQLite
 Target Server Version : 3045000 (3.45.0)
 File Encoding         : 65001

 Date: 10/10/2025 16:12:50
*/

PRAGMA foreign_keys = false;

-- ----------------------------
-- Table structure for Distance
-- ----------------------------
DROP TABLE IF EXISTS "Distance";
CREATE TABLE "Distance" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "start_lat" REAL NOT NULL,
  "start_lng" REAL NOT NULL,
  "end_lat" REAL NOT NULL,
  "end_lng" REAL NOT NULL,
  "distance_km" REAL
);

-- ----------------------------
-- Table structure for DriverPayments 
-- ----------------------------
DROP TABLE IF EXISTS "DriverPayments ";
CREATE TABLE "DriverPayments " (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "weeklymissions_id" INTEGER NOT NULL,
  "driver_id" INTEGER NOT NULL,
  "payment_type" TEXT NOT NULL,
  "date" DATE NOT NULL,
  "amount" NUMERIC NOT NULL,
  "description " TEXT,
  "created_at" DATETIME,
  "updated_at" DATETIME,
  FOREIGN KEY ("driver_id") REFERENCES "Drivers" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
);

-- ----------------------------
-- Table structure for Drivers
-- ----------------------------
DROP TABLE IF EXISTS "Drivers";
CREATE TABLE "Drivers" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "driver_name" TEXT NOT NULL,
  "license_number" TEXT NOT NULL,
  "phone_number" TEXT NOT NULL,
  "created_at" DATETIME,
  "updated_at" DATETIME,
  UNIQUE ("license_number" ASC)
);

-- ----------------------------
-- Table structure for TaskTracking
-- ----------------------------
DROP TABLE IF EXISTS "TaskTracking";
CREATE TABLE "TaskTracking" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "task_id" INTEGER NOT NULL,
  "driver_id" INTEGER NOT NULL,
  "truck_id" INTEGER NOT NULL,
  "date" DATE NOT NULL,
  "weight" REAL,
  "notes" TEXT,
  "created_at" DATETIME,
  "updated_at" DATETIME,
  FOREIGN KEY ("driver_id") REFERENCES "Drivers" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
  FOREIGN KEY ("task_id") REFERENCES "Tasks" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
  FOREIGN KEY ("truck_id") REFERENCES "Trucks" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
);

-- ----------------------------
-- Table structure for Tasks
-- ----------------------------
DROP TABLE IF EXISTS "Tasks";
CREATE TABLE "Tasks" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "task_code" TEXT NOT NULL,
  "task_name" TEXT NOT NULL,
  "start_lat" REAL NOT NULL,
  "start_lng" REAL NOT NULL,
  "end_lat" REAL NOT NULL,
  "end_lng" REAL NOT NULL,
  "task_price" REAL NOT NULL,
  "driver_payment" REAL NOT NULL,
  "created_at" DATETIME,
  "updated_at" DATETIME,
  UNIQUE ("task_code" ASC),
  UNIQUE ("task_name" ASC)
);

-- ----------------------------
-- Table structure for TransportExpenses
-- ----------------------------
DROP TABLE IF EXISTS "TransportExpenses";
CREATE TABLE "TransportExpenses" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "task_id" INTEGER NOT NULL,
  "date" DATE NOT NULL,
  "weight" REAL NOT NULL,
  "amount " REAL NOT NULL,
  "description" TEXT NOT NULL,
  "created_at" DATETIME,
  "updated_ad" DATETIME,
  FOREIGN KEY ("task_id") REFERENCES "Tasks" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
);

-- ----------------------------
-- Table structure for TruckDistanceLog
-- ----------------------------
DROP TABLE IF EXISTS "TruckDistanceLog";
CREATE TABLE "TruckDistanceLog" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "truck_id" INTEGER NOT NULL,
  "distance_id" INTEGER NOT NULL,
  "distance_km" REAL,
  "is_working" BLOB NOT NULL,
  "created_at" DATETIME,
  "updated_at" DATETIME,
  FOREIGN KEY ("distance_id") REFERENCES "Distance" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
  FOREIGN KEY ("truck_id") REFERENCES "Trucks" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
);

-- ----------------------------
-- Table structure for Trucks
-- ----------------------------
DROP TABLE IF EXISTS "Trucks";
CREATE TABLE "Trucks" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "truck_number" TEXT NOT NULL,
  "created_at" DATETIME,
  "updated_at" DATETIME,
  UNIQUE ("truck_number" ASC)
);

-- ----------------------------
-- Table structure for UserActionLog
-- ----------------------------
DROP TABLE IF EXISTS "UserActionLog";
CREATE TABLE "UserActionLog" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "user_id" INTEGER NOT NULL,
  "action_type" TEXT NOT NULL,
  "target_table" TEXT NOT NULL,
  "details" TEXT NOT NULL,
  "timestamp" DATETIME NOT NULL,
  FOREIGN KEY ("user_id") REFERENCES "Users" ("ID") ON DELETE NO ACTION ON UPDATE NO ACTION
);

-- ----------------------------
-- Table structure for Users
-- ----------------------------
DROP TABLE IF EXISTS "Users";
CREATE TABLE "Users" (
  "ID" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "username" TEXT NOT NULL,
  "password" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "isActive" BLOB NOT NULL,
  "created_at" DATETIME,
  "updated_at" DATETIME
);

-- ----------------------------
-- Table structure for sqlite_sequence
-- ----------------------------
DROP TABLE IF EXISTS "sqlite_sequence";
CREATE TABLE "sqlite_sequence" (
  "name",
  "seq"
);

-- ----------------------------
-- Auto increment value for DriverPayments 
-- ----------------------------

-- ----------------------------
-- Auto increment value for Drivers
-- ----------------------------

-- ----------------------------
-- Auto increment value for TaskTracking
-- ----------------------------

-- ----------------------------
-- Auto increment value for Trucks
-- ----------------------------

-- ----------------------------
-- Auto increment value for UserActionLog
-- ----------------------------

-- ----------------------------
-- Auto increment value for Users
-- ----------------------------

PRAGMA foreign_keys = true;
